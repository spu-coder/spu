/**
 * Extract Course Information from PDF
 * 
 * Edge Function to extract structured course information from PDF course descriptions
 * يستخرج معلومات المقررات المنظمة من ملفات PDF لتوصيف المقررات
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { encode as base64Encode } from "https://deno.land/std@0.168.0/encoding/base64.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
const AI_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1";

const ALLOWED_ORIGINS = [
  'https://exiinumslsvzssrmocmz.lovable.dev',
  'https://intellipath.spu.edu.sy',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
];

function isAllowedOrigin(origin: string): boolean {
  if (!origin) return false;
  
  if (ALLOWED_ORIGINS.includes(origin)) return true;
  
  // Allow localhost on any port for development
  if (/^http:\/\/localhost:\d+$/i.test(origin)) return true;
  if (/^http:\/\/127\.0\.0\.1:\d+$/i.test(origin)) return true;
  
  // Lovable preview
  if (/^https:\/\/[a-z0-9-]+\.lovableproject\.com$/i.test(origin)) return true;
  if (/^https:\/\/[a-z0-9-]+\.lovable\.dev$/i.test(origin)) return true;

  return false;
}

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  const allowedOrigin = isAllowedOrigin(origin) ? origin : ALLOWED_ORIGINS[0];

  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Max-Age": "86400",
  };
}

interface CourseInfo {
  code?: string;
  name?: string;
  name_ar?: string;
  faculty?: string;
  department?: string;
  credits?: number;
  hours_theory?: number;
  hours_lab?: number;
  course_level?: number;
  prerequisite?: string;
  language?: string;
  semester?: string;
  objectives_ar?: string;
  objectives_en?: string;
  description_ar?: string;
  description_en?: string;
  learning_outcomes?: string[];
  teaching_methods?: string[];
  references?: string[];
  course_plan?: Array<{
    week: number;
    topic: string;
    pages?: string;
  }>;
  assessment?: Array<{
    assessment: string;
    week?: number;
    grade_percent: number;
  }>;
}

/**
 * Get MIME type from file name
 */
function getMimeType(fileName: string): string {
  const ext = fileName.toLowerCase().split('.').pop();
  switch (ext) {
    case 'pdf': return 'application/pdf';
    case 'docx': return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'doc': return 'application/msword';
    default: return 'application/pdf';
  }
}

/**
 * Try multiple AI models in order of power, fallback if one fails
 */
async function extractWithMultipleModels(
  base64: string,
  fileName: string,
  mimeType: string,
  prompt: string
): Promise<string> {
  // ⭐ UPGRADED: Use BEST OCR/Vision models available on LOVABLE in order of quality
  // google/gemini-2.5-pro = BEST for image+text with complex reasoning
  // google/gemini-3-pro-preview = BEST next-gen model
  // openai/gpt-5 = BEST overall accuracy
  const models = [
    "google/gemini-2.5-pro", // ⭐ BEST for document OCR - excellent at image+text understanding
    "google/gemini-3-pro-preview", // Next-gen for complex documents
    "openai/gpt-5", // Best overall quality
    "google/gemini-2.5-flash", // Fast fallback
  ];

  let lastError: any = null;

  for (const model of models) {
    try {
      console.log(`[Extract] Trying model: ${model}`);
      const response = await fetch(`${AI_GATEWAY_URL}/chat/completions`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: model,
          messages: [
            {
              role: "system",
              content: "You are an expert Data Extraction & Document Digitization Specialist with advanced Computer Vision capabilities. You analyze documents pixel-by-pixel to extract information with maximum accuracy. Always return valid JSON only, no markdown formatting, no explanations."
            },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: prompt
                },
                {
                  type: "file",
                  file: {
                    filename: fileName,
                    file_data: `data:${mimeType};base64,${base64}`
                  }
                }
              ]
            }
          ],
          max_tokens: 16000,
          temperature: 0, // Deterministic extraction
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[${model}] API error:`, response.status, errorText);
        lastError = new Error(`API error: ${response.status}`);
        continue;
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || "";
      
      if (content && content.length > 50) {
        console.log(`[Extract] Success with model: ${model}`);
        return content;
      }
    } catch (error) {
      console.error(`[${model}] Error:`, error);
      lastError = error;
      continue;
    }
  }

  throw lastError || new Error("All models failed");
}

/**
 * Extract structured course information from PDF/DOCX using AI with powerful vision model
 * Enhanced with multi-model fallback and advanced extraction techniques
 */
async function extractCourseInfo(
  fileBuffer: ArrayBuffer,
  fileName: string
): Promise<CourseInfo> {
  if (!LOVABLE_API_KEY) {
    throw new Error("LOVABLE_API_KEY not configured");
  }

  const base64 = base64Encode(new Uint8Array(fileBuffer));
  const mimeType = getMimeType(fileName);
  
  const prompt = `**Role:** You are an expert Data Extraction & Document Digitization Specialist with advanced Computer Vision capabilities.

**Task:** Analyze this university course description document (PDF/DOCX) pixel-by-pixel and extract ALL structured information with maximum precision.

**CRITICAL REQUIREMENTS:**
1. **Verbatim Transcription:** Extract text EXACTLY as it appears. Do not correct spelling unless it's an obvious OCR error.
2. **Bilingual Handling:** Preserve both English and Arabic text exactly as shown. Do not translate.
3. **Character-by-Character Precision:** Read every character, number, symbol, and code with maximum accuracy.
4. **Table Extraction:** For course plans and assessment tables, extract ALL rows and columns maintaining structure.
5. **Multi-line Text:** If text spans multiple lines, combine them into single coherent strings.

**Output Format:** Return ONLY a valid JSON object (no markdown, no code blocks) with this exact structure:

{
  "code": "Course code (e.g., CICC.8.02, CIEE.7.01) - EXACT as shown",
  "name": "Course name in English - EXACT as written",
  "name_ar": "Course name in Arabic - EXACT as written (no translation)",
  "faculty": "Faculty name",
  "department": "Department name",
  "credits": number (total credit hours),
  "hours_theory": number (theory/lecture hours),
  "hours_lab": number (lab/practical hours),
  "course_level": number (course level/year: 1-5),
  "prerequisite": "Prerequisite course code if exists (e.g., CICC.7.01)",
  "language": "Language of instruction (Arabic/English/Bilingual)",
  "semester": "Semester (الأول/First or الثاني/Second or صيفي/Summer)",
  "objectives_ar": "Full course objectives in Arabic - COMPLETE text",
  "objectives_en": "Course objectives in English - COMPLETE text if available",
  "description_ar": "Full course description in Arabic - COMPLETE text",
  "description_en": "Course description in English - COMPLETE text if available",
  "learning_outcomes": ["Outcome 1", "Outcome 2", ...],
  "teaching_methods": ["Method 1", "Method 2", ...],
  "references": ["Reference 1", "Reference 2", ...],
  "course_plan": [
    {"week": 1, "topic": "Topic name", "pages": "Page numbers"},
    {"week": 2, "topic": "Topic name", "pages": "Page numbers"}
  ],
  "assessment": [
    {"assessment": "Exam name", "week": 7, "grade_percent": 15}
  ]
}

**Extraction Rules:**
- If information is missing, use null for strings, [] for arrays, 0 for numbers
- Extract ALL visible text - nothing should be skipped
- For Arabic text: preserve exact spelling, diacritics, and formatting
- For course codes: copy EXACTLY including dots, dashes, numbers
- For tables: extract every cell value, maintain row/column relationships
- If text is unclear/illegible, mark as "[Unclear]" but try to read it first

**Begin extraction now. Return ONLY the JSON object, nothing else.**`;

  try {
    const content = await extractWithMultipleModels(base64, fileName, mimeType, prompt);

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[AI] API error:", response.status, errorText);
      throw new Error(`AI extraction failed: ${response.status}`);
    }

    // Extract JSON from response (handle markdown code blocks, explanations, etc.)
    let jsonText = content.trim();
    
    // Remove markdown code blocks
    if (jsonText.startsWith("```")) {
      jsonText = jsonText.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
    }
    
    // Extract JSON object if wrapped in text
    const jsonMatch = jsonText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      jsonText = jsonMatch[0];
    }
    
    const courseInfo = JSON.parse(jsonText) as CourseInfo;
    
    // Validate and clean extracted data
    if (!courseInfo.code) {
      throw new Error("Course code is required but was not extracted");
    }
    
    return courseInfo;
  } catch (error) {
    console.error("[Extract Course] Error:", error);
    throw error;
  }
}

/**
 * Save or update course in database
 */
async function saveCourse(
  supabase: any,
  courseInfo: CourseInfo,
  updateExisting: boolean = true
): Promise<{ success: boolean; courseId?: string; message?: string }> {
  if (!courseInfo.code) {
    return { success: false, message: "Course code is required" };
  }

  try {
    // Check if course exists
    const { data: existingCourse } = await supabase
      .from('courses')
      .select('id')
      .eq('code', courseInfo.code)
      .single();

    if (existingCourse && !updateExisting) {
      return { 
        success: false, 
        message: `Course ${courseInfo.code} already exists. Enable update to overwrite.` 
      };
    }

    // Prepare course data
    const courseData: any = {
      code: courseInfo.code,
      name: courseInfo.name || courseInfo.name_ar || 'Unknown',
      name_ar: courseInfo.name_ar || null,
      description: courseInfo.description_en || null,
      description_ar: courseInfo.description_ar || courseInfo.objectives_ar || null,
      credits: courseInfo.credits || (courseInfo.hours_theory || 0) + (courseInfo.hours_lab || 0) || 3,
      department: courseInfo.department || 'غير محدد',
      year_level: courseInfo.course_level || 1,
      semester: courseInfo.semester || null,
      hours_theory: courseInfo.hours_theory || 2,
      hours_lab: courseInfo.hours_lab || 2,
      objectives_en: courseInfo.objectives_en || null,
      objectives_ar: courseInfo.objectives_ar || null,
      is_active: true,
    };

    // Upsert course
    const { data: course, error: courseError } = await supabase
      .from('courses')
      .upsert(courseData, { onConflict: 'code' })
      .select('id')
      .single();

    if (courseError) {
      console.error("[Save Course] Error:", courseError);
      return { success: false, message: courseError.message };
    }

    // Save prerequisite if exists
    if (courseInfo.prerequisite && course?.id) {
      // Get prerequisite course ID
      const { data: prereqCourse } = await supabase
        .from('courses')
        .select('id')
        .eq('code', courseInfo.prerequisite)
        .single();

      if (prereqCourse) {
        // Upsert prerequisite relationship
        await supabase
          .from('course_prerequisites')
          .upsert({
            course_id: course.id,
            prerequisite_id: prereqCourse.id
          }, { onConflict: 'course_id,prerequisite_id' });
      }
    }

    return { success: true, courseId: course.id };
  } catch (error: any) {
    console.error("[Save Course] Exception:", error);
    return { success: false, message: error.message };
  }
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response(null, { 
      status: 200,
      headers: corsHeaders 
    });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    // Authenticate
    const authHeader = req.headers.get("authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: true, message: "Authentication required" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: true, message: "Invalid token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check admin role
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!profile || profile.role !== 'admin') {
      return new Response(
        JSON.stringify({ error: true, message: "Admin access required" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse form data
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const updateExisting = formData.get("update_existing") === "true";

    if (!file) {
      return new Response(
        JSON.stringify({ error: true, message: "No file provided" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Validate file type - support PDF, DOCX, DOC
    const validExtensions = ['.pdf', '.docx', '.doc'];
    const validMimeTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword'
    ];
    
    const fileName = file.name.toLowerCase();
    const hasValidExtension = validExtensions.some(ext => fileName.endsWith(ext));
    const hasValidMimeType = validMimeTypes.includes(file.type);
    
    if (!hasValidExtension && !hasValidMimeType) {
      return new Response(
        JSON.stringify({ error: true, message: "File must be PDF, DOCX, or DOC" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Read file
    const fileBuffer = await file.arrayBuffer();

    // Extract course information
    const courseInfo = await extractCourseInfo(fileBuffer, file.name);

    // Save to database
    const saveResult = await saveCourse(supabase, courseInfo, updateExisting);

    if (!saveResult.success) {
      return new Response(
        JSON.stringify({ 
          error: true, 
          message: saveResult.message || "Failed to save course",
          course_info: courseInfo 
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Course extracted and saved successfully",
        course: {
          code: courseInfo.code,
          name: courseInfo.name_ar || courseInfo.name,
          ...courseInfo
        },
        course_id: saveResult.courseId,
        updated: !!updateExisting,
        model: "gpt-4o", // Vision model used
        extraction_accuracy: "high" // High accuracy extraction
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("[Extract Course PDF] Error:", error);
    return new Response(
      JSON.stringify({
        error: true,
        message: error.message || "Internal server error"
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
