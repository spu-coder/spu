/**
 * Extract Study Plan (Flowchart) from PDF/Image
 * 
 * Advanced extraction system for academic study plan flowcharts
 * Extracts courses, semesters, prerequisites from visual diagrams
 * 
 * نظام استخراج متقدم للخطط الدراسية (مخططات انسيابية)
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
];

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  const allowedOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}

interface StudyPlanCourse {
  semester_id: number;
  course_name_en: string;
  course_name_ar: string;
  course_code?: string;
  prerequisites: string[];
  type?: string; // University Requirement, Faculty Requirement, etc.
  credits?: number;
  position?: { x: number; y: number }; // Visual position for validation
}

interface StudyPlanResult {
  university_meta: {
    faculty_name: string;
    total_credit_hours?: number;
    program_name?: string;
  };
  courses: StudyPlanCourse[];
  extraction_metadata: {
    model_used: string;
    extraction_method: string;
    confidence: string;
  };
}

/**
 * Extract study plan using multiple powerful models
 */
async function extractStudyPlanWithAI(
  fileBuffer: ArrayBuffer,
  fileName: string
): Promise<StudyPlanResult> {
  if (!LOVABLE_API_KEY) {
    throw new Error("LOVABLE_API_KEY not configured");
  }

  const base64 = base64Encode(new Uint8Array(fileBuffer));
  const mimeType = fileName.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/png';

  const prompt = `**Role:** You are an expert Data Extraction & Document Digitization Specialist with advanced Computer Vision capabilities.

**Task:** Analyze this university study plan document (flowchart/diagram) pixel-by-pixel. These documents represent a curriculum flowchart where:
- Columns represent semesters (usually numbered 1-10 at the top)
- Boxes represent courses
- Arrows indicate prerequisite relationships

**CRITICAL REQUIREMENTS:**
1. **Verbatim Transcription:** Extract text EXACTLY as it appears in the boxes. Do not correct spelling unless it's an obvious OCR error.
2. **Bilingual Handling:** Preserve both English and Arabic text exactly as shown. Do not translate.
3. **Structure Recognition:**
   - Identify which "Semester" column each course belongs to (usually numbered 1-10 at the top)
   - Identify "Prerequisites" by tracing arrows visually. If an arrow points FROM "Course A" TO "Course B", then Course A is a prerequisite for Course B.
4. **Visual Analysis:**
   - Trace ALL arrows to identify prerequisite chains
   - Identify course boxes even if text is small or unclear
   - Recognize semester columns by their position and labels

**Output Format:** Return ONLY a valid JSON object (no markdown, no code blocks) with this structure:

{
  "university_meta": {
    "faculty_name": "Faculty name",
    "total_credit_hours": 173,
    "program_name": "Program name if visible"
  },
  "courses": [
    {
      "semester_id": 1,
      "course_name_en": "Course name in English - EXACT as shown",
      "course_name_ar": "اسم المقرر بالعربي - كما هو بالضبط",
      "course_code": "Course code if visible (e.g., CS101)",
      "prerequisites": ["Prerequisite course name 1", "Prerequisite course name 2"],
      "type": "University Requirement" or "Faculty Requirement" (based on color/legend if visible, otherwise null),
      "credits": 3
    }
  ]
}

**Extraction Rules:**
- If a course spans multiple lines inside a box, combine them into a single string
- If text is illegible, mark course_name_en as "[Unclear]" and course_name_ar as "[غير واضح]"
- Ensure row order follows logical flow (Semester 1, then Semester 2, etc.)
- If no prerequisites, use empty array []
- Extract ALL courses visible in the diagram - nothing should be skipped
- For courses in the same semester, maintain their relative positions

**Begin analysis now. Return ONLY the JSON object, nothing else.**`;

  const models = [
    "openai/gpt-4o",
    "anthropic/claude-3-5-sonnet-20241022",
    "google/gemini-2.0-flash-exp",
  ];

  for (const model of models) {
    try {
      console.log(`[Study Plan] Trying model: ${model}`);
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
              content: "You are a specialist in visual document analysis and flowchart extraction. You analyze diagrams pixel-by-pixel to extract structured data with maximum accuracy. Always return valid JSON only."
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
          max_tokens: 32000,
          temperature: 0,
        }),
      });

      if (!response.ok) continue;

      const data = await response.json();
      let content = data.choices?.[0]?.message?.content || "";
      
      // Extract JSON
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        content = jsonMatch[0];
      }
      
      if (content.startsWith("```")) {
        content = content.replace(/^```(?:json)?\n?/, "").replace(/\n?```$/, "");
      }

      const result = JSON.parse(content) as StudyPlanResult;
      
      // Validate
      if (result.courses && result.courses.length > 0) {
        result.extraction_metadata = {
          model_used: model,
          extraction_method: "pixel-by-pixel-visual-analysis",
          confidence: "high"
        };
        console.log(`[Study Plan] Success with ${model}: ${result.courses.length} courses extracted`);
        return result;
      }
    } catch (error) {
      console.error(`[${model}] Error:`, error);
      continue;
    }
  }

  throw new Error("All models failed to extract study plan");
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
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
      .maybeSingle();

    if (!profile || profile.role !== 'admin') {
      return new Response(
        JSON.stringify({ error: true, message: "Admin access required" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse form data
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return new Response(
        JSON.stringify({ error: true, message: "No file provided" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Read file
    const fileBuffer = await file.arrayBuffer();

    // Extract study plan
    const studyPlan = await extractStudyPlanWithAI(fileBuffer, file.name);

    return new Response(
      JSON.stringify({
        success: true,
        message: "Study plan extracted successfully",
        study_plan: studyPlan,
        courses_count: studyPlan.courses.length,
        ...studyPlan.extraction_metadata
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("[Extract Study Plan] Error:", error);
    return new Response(
      JSON.stringify({
        error: true,
        message: error.message || "Internal server error"
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
