import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

// =============================================================================
// CORS CONFIGURATION | إعدادات CORS
// =============================================================================
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

// =============================================================================
// ERROR HANDLING | معالجة الأخطاء
// =============================================================================
const ERROR_CODES = {
  VALIDATION_ERROR: 'GRAPH_VALIDATION_ERR_001',
  COURSE_NOT_FOUND: 'GRAPH_DATA_ERR_001',
  MAJOR_NOT_FOUND: 'GRAPH_DATA_ERR_002',
  FILE_PARSE_ERROR: 'GRAPH_FILE_ERR_001',
  DATABASE_ERROR: 'GRAPH_DB_ERR_001',
  UNKNOWN_ERROR: 'GRAPH_UNKNOWN_ERR_001',
};

interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    message_ar: string;
    details?: Record<string, unknown>;
  };
}

function createErrorResponse(
  code: keyof typeof ERROR_CODES,
  message: string,
  message_ar: string,
  status: number,
  details?: Record<string, unknown>
): Response {
  console.error(`[${ERROR_CODES[code]}] ${message}`);
  const body: ErrorResponse = {
    success: false,
    error: {
      code: ERROR_CODES[code],
      message,
      message_ar,
      ...(details && { details }),
    },
  };
  return new Response(
    JSON.stringify(body),
    { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}

function createSuccessResponse(data: unknown): Response {
  return new Response(
    JSON.stringify({ success: true, ...(typeof data === 'object' ? data : { data }) }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface GraphNode {
  id: string;
  code: string;
  name: string;
  name_ar?: string;
  credits: number;
  department: string;
  year_level: number;
  semester?: number;
  hours_theory?: number;
  hours_lab?: number;
}

interface GraphEdge {
  from: string;
  to: string;
  type: 'REQUIRES';
}

interface Major {
  id: string;
  name: string;
  name_en: string;
}

// =============================================================================
// INPUT VALIDATION SCHEMAS | مخططات التحقق من البيانات
// =============================================================================
const GraphQueryRequestSchema = z.object({
  operation: z.enum([
    'prerequisites', 
    'dependents', 
    'path', 
    'full_graph', 
    'critical_path', 
    'major_graph', 
    'majors_list', 
    'upload_plan_file', 
    'parse_plan_2025', 
    'parse_plan_old'
  ]),
  course_code: z.string().max(50).optional(),
  target_code: z.string().max(50).optional(),
  department: z.string().max(100).optional(),
  major_id: z.string().uuid().optional(),
  file_content: z.string().max(10_000_000).optional(), // 10MB limit
  file_name: z.string().max(500).optional(),
  file_type: z.enum(['txt', 'csv', 'json']).optional(),
  plan_year: z.number().int().min(2000).max(2100).optional(),
  major_code: z.string().max(20).optional(),
});

interface GraphQueryRequest {
  operation: 'prerequisites' | 'dependents' | 'path' | 'full_graph' | 'critical_path' | 'major_graph' | 'majors_list' | 'upload_plan_file' | 'parse_plan_2025' | 'parse_plan_old';
  course_code?: string;
  target_code?: string;
  department?: string;
  major_id?: string;
  file_content?: string;
  file_name?: string;
  file_type?: 'txt' | 'csv' | 'json';
  plan_year?: number;
  major_code?: string;
}

interface ParsedCourse {
  code: string;
  name: string;
  name_ar?: string;
  credits: number;
  semester?: number;
  year_level?: number;
  prerequisites?: string[];
  course_type?: string;
  hours_theory?: number;
  hours_lab?: number;
  description_ar?: string;
  description_en?: string;
  department?: string;
  major_code?: string;
  requirement_type?: 'university' | 'faculty' | 'department';
  is_elective?: boolean;
}

interface ParsedFileData {
  courses: ParsedCourse[];
  regulations?: {
    sections: Array<{
      title: string;
      content: string;
    }>;
  };
  metadata?: {
    college_name: string;
    year: number;
    total_credits: number;
  };
}

// =============================================================================
// Parsers for Study Plan Files
// =============================================================================

/**
 * Clean text from extra characters (----, |, etc.)
 */
function cleanText(text: string): string {
  if (!text) return '';
  
  // Remove separator lines (multiple dashes, equals, pipes)
  text = text.replace(/^[=\-|]{3,}$/gm, '');
  
  // Remove leading/trailing pipes and dashes
  text = text.replace(/^[\s|]+|[\s|]+$/g, '');
  
  // Remove excessive whitespace but keep single spaces
  text = text.replace(/[ \t]+/g, ' ');
  text = text.replace(/\n{3,}/g, '\n\n');
  
  // Remove tab-only lines
  text = text.replace(/^\t+$/gm, '');
  
  return text.trim();
}

/**
 * Extract course code from text (supports all formats)
 */
function extractCourseCode(text: string): string | null {
  // Match course codes: AIFC.1.01, AIEC.2.01, UR-2-03, CI.1.01, etc.
  const patterns = [
    /([A-Z]{2,4}[C|E|R|S|I|M|F]{0,2}\.[0-9]+\.[0-9]{2,3})/,
    /(UR-[0-9]+-[0-9]+)/,
    /(CI[A-Z]{0,2}\.[0-9]+\.[0-9]{2,3})/,
  ];
  
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match[1];
  }
  
  return null;
}

/**
 * Extract prerequisites from text
 */
function extractPrerequisites(text: string): string[] {
  const prerequisites: string[] = [];
  
  if (!text || text === 'لا يوجد' || text.toLowerCase() === 'none') {
    return prerequisites;
  }
  
  // Match all course codes in the text
  const codePattern = /([A-Z]{2,4}[C|E|R|S|I|M|F]{0,2}\.[0-9]+\.[0-9]{2,3}|UR-[0-9]+-[0-9]+|CI[A-Z]{0,2}\.[0-9]+\.[0-9]{2,3})/g;
  const matches = text.matchAll(codePattern);
  
  for (const match of matches) {
    prerequisites.push(match[1]);
  }
  
  // Also check for "إنجاز X س.م" (completion of X credits) - note this separately
  const creditReq = text.match(/إنجاز\s+(\d+)\s+س\.م/);
  if (creditReq) {
    // This is a credit requirement, not a course prerequisite
    // We can store it in a different field if needed
  }
  
  return [...new Set(prerequisites)]; // Remove duplicates
}

/**
 * Determine course type from code
 */
function getCourseType(code: string): { requirement_type: 'university' | 'faculty' | 'department', major_code?: string, is_elective: boolean } {
  if (code.startsWith('UR-')) {
    return { requirement_type: 'university', is_elective: code.includes('.10') || code.includes('-10') };
  }
  
  if (code.startsWith('AIFC.') || code.startsWith('AIFE.')) {
    return { requirement_type: 'faculty', is_elective: code.startsWith('AIFE.') };
  }
  
  // Department codes
  if (code.startsWith('AIEC.') || code.startsWith('AIEE.')) {
    return { requirement_type: 'department', major_code: 'SE', is_elective: code.startsWith('AIEE.') };
  }
  if (code.startsWith('AIAC.') || code.startsWith('AIAE.')) {
    return { requirement_type: 'department', major_code: 'AI', is_elective: code.startsWith('AIAE.') };
  }
  if (code.startsWith('AISC.') || code.startsWith('AISE.')) {
    return { requirement_type: 'department', major_code: 'SC', is_elective: code.startsWith('AISE.') };
  }
  if (code.startsWith('AIRC.') || code.startsWith('AIRE.')) {
    return { requirement_type: 'department', major_code: 'RO', is_elective: code.startsWith('AIRE.') };
  }
  if (code.startsWith('AICC.') || code.startsWith('AICE.')) {
    return { requirement_type: 'department', major_code: 'TL', is_elective: code.startsWith('AICE.') };
  }
  if (code.startsWith('AIMC.') || code.startsWith('AIME.')) {
    return { requirement_type: 'department', major_code: 'MD', is_elective: code.startsWith('AIME.') };
  }
  
  return { requirement_type: 'department', is_elective: false };
}

/**
 * Extract year level and semester from course code
 */
function extractYearLevelAndSemester(code: string): { year_level: number, semester: number } {
  // Format: AIFC.X.YY where X is level (1-9, 0=10), YY is sequence
  const match = code.match(/\.[0-9]+\./);
  if (match) {
    const level = parseInt(match[0].replace(/\./g, ''));
    const yearLevel = level === 0 ? 5 : Math.ceil(level / 2);
    const semester = level === 0 ? 10 : ((level - 1) % 2) + 1;
    return { year_level: yearLevel, semester: level };
  }
  
  // For UR codes: UR-X-YY
  const urMatch = code.match(/UR-([0-9]+)-/);
  if (urMatch) {
    const level = parseInt(urMatch[1]);
    return { year_level: Math.ceil(level / 2), semester: level };
  }
  
  return { year_level: 1, semester: 1 };
}

/**
 * Parse course description from توصيف المقررات file
 */
function parseCourseDescription(content: string): Map<string, { description_ar: string, description_en: string }> {
  const descriptions = new Map<string, { description_ar: string, description_en: string }>();
  const lines = content.split('\n');
  
  let currentCode: string | null = null;
  let currentDescAr: string[] = [];
  let currentDescEn: string[] = [];
  let foundFirstLine = false;
  
  for (let i = 0; i < lines.length; i++) {
    const line = cleanText(lines[i]);
    if (!line) {
      // Empty line might separate Arabic and English sections
      if (currentCode && foundFirstLine) {
        // Continue collecting
      }
      continue;
    }
    
    // Detect course code with bullet point (• or other bullets)
    const bulletPatterns = [
      /[•·▪▫]\s*([A-Z]{2,4}[C|E|R|S|I|M|F]{0,2}\.[0-9]+\.[0-9]{2,3}|UR-[0-9]+-[0-9]+)/,
      /^([A-Z]{2,4}[C|E|R|S|I|M|F]{0,2}\.[0-9]+\.[0-9]{2,3}|UR-[0-9]+-[0-9]+)\s+/, // Code at start
    ];
    
    let codeMatch: string | null = null;
    for (const pattern of bulletPatterns) {
      const match = line.match(pattern);
      if (match) {
        codeMatch = match[1];
        break;
      }
    }
    
    if (codeMatch) {
      // Save previous course description if exists
      if (currentCode && (currentDescAr.length > 0 || currentDescEn.length > 0)) {
        descriptions.set(currentCode, {
          description_ar: currentDescAr.join(' ').trim(),
          description_en: currentDescEn.join(' ').trim()
        });
      }
      
      // Start new course
      currentCode = codeMatch;
      currentDescAr = [];
      currentDescEn = [];
      foundFirstLine = false;
      continue;
    }
    
    // Check if line contains course code without bullet (fallback)
    if (!currentCode) {
      const codeMatch2 = extractCourseCode(line);
      if (codeMatch2 && line.length < 100) { // Short line with code = likely header
        currentCode = codeMatch2;
        currentDescAr = [];
        currentDescEn = [];
        foundFirstLine = false;
        continue;
      }
    }
    
    if (currentCode) {
      // Skip metadata lines (credits, prerequisites info in parentheses)
      if (line.match(/\(.*ساعة.*معتمدة|\(.*credits|المتطلب السابق|Prerequisite/)) {
        continue;
      }
      
      // Skip section headers
      if (line.match(/^(13-|13-1|13-2|متطلبات|المتطلبات)/)) {
        if (foundFirstLine) {
          // End of current course, save it
          if (currentCode && (currentDescAr.length > 0 || currentDescEn.length > 0)) {
            descriptions.set(currentCode, {
              description_ar: currentDescAr.join(' ').trim(),
              description_en: currentDescEn.join(' ').trim()
            });
          }
          currentCode = null;
          currentDescAr = [];
          currentDescEn = [];
          foundFirstLine = false;
        }
        continue;
      }
      
      // Determine if Arabic or English text
      const hasArabic = /[\u0600-\u06FF]/.test(line);
      const hasEnglish = /[A-Za-z]{5,}/.test(line); // At least 5 letters to avoid false positives
      
      if (hasArabic && !hasEnglish) {
        // Pure Arabic text
        if (!line.match(/^[0-9]+[\-\.]/) && line.length > 10) { // Skip section numbers and short lines
          currentDescAr.push(line);
          foundFirstLine = true;
        }
      } else if (hasEnglish && !hasArabic) {
        // Pure English text
        if (line.length > 10) { // Skip short lines
          currentDescEn.push(line);
          foundFirstLine = true;
        }
      } else if (hasArabic && hasEnglish) {
        // Mixed line - usually Arabic name then English name
        // Try to separate them
        const words = line.split(/\s+/);
        const arWords: string[] = [];
        const enWords: string[] = [];
        
        for (const word of words) {
          if (/[\u0600-\u06FF]/.test(word)) {
            arWords.push(word);
          } else if (/[A-Za-z]{3,}/.test(word)) {
            enWords.push(word);
          }
        }
        
        if (arWords.length > 0) currentDescAr.push(arWords.join(' '));
        if (enWords.length > 0) currentDescEn.push(enWords.join(' '));
        
        if (arWords.length > 0 || enWords.length > 0) {
          foundFirstLine = true;
        }
      }
      
      // Stop collecting if we hit another course code
      const otherCode = extractCourseCode(line);
      if (otherCode && otherCode !== currentCode && line.length < 50) {
        // This is likely the next course header
        if (currentCode && (currentDescAr.length > 0 || currentDescEn.length > 0)) {
          descriptions.set(currentCode, {
            description_ar: currentDescAr.join(' ').trim(),
            description_en: currentDescEn.join(' ').trim()
          });
        }
        currentCode = otherCode;
        currentDescAr = [];
        currentDescEn = [];
        foundFirstLine = false;
      }
    }
  }
  
  // Save last course description
  if (currentCode && (currentDescAr.length > 0 || currentDescEn.length > 0)) {
    descriptions.set(currentCode, {
      description_ar: currentDescAr.join(' ').trim(),
      description_en: currentDescEn.join(' ').trim()
    });
  }
  
  return descriptions;
}

/**
 * Parse TXT file for 2025 regulations (اللائحة الداخلية + توصيف المقررات)
 */
function parsePlan2025TXT(content: string): ParsedCourse[] {
  const courses: ParsedCourse[] = [];
  const courseMap = new Map<string, ParsedCourse>();
  const lines = cleanText(content).split('\n');
  
  let currentSection = '';
  let inCourseTable = false;
  let tableColumns: string[] = [];
  
  // First pass: Parse course tables
  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim();
    if (!line) continue;
    
    // Detect section headers
    if (line.includes('الفصل') || line.includes('المادة') || line.includes('متطلبات')) {
      currentSection = line;
      inCourseTable = false;
      continue;
    }
    
    // Detect course table headers
    if (line.includes('اسم المقرر') || line.includes('Subject Name') || line.includes('Code') || 
        (line.includes('س.م') && line.includes('CH'))) {
      inCourseTable = true;
      // Extract column names
      tableColumns = line.split(/\s+/).filter(c => c.trim());
      continue;
    }
    
    // Skip summary lines
    if (line.includes('المجموع') || line.startsWith('---') || 
        line.match(/^[=\-|]{3,}$/) || line === '|') {
      inCourseTable = false;
      continue;
    }
    
    // Extract course code
    const code = extractCourseCode(line);
    if (code && inCourseTable) {
      // Split line by tabs or multiple spaces
      const parts = line.split(/\t+/).filter(p => p.trim());
      if (parts.length === 0) {
        parts.push(...line.split(/\s{2,}/).filter(p => p.trim()));
      }
      
      // Find code position
      const codeIndex = parts.findIndex(p => p.includes(code));
      if (codeIndex === -1) continue;
      
      // Extract credits (usually 2-3 columns before prerequisites)
      let credits = 3;
      let hoursTheory = 0;
      let hoursLab = 0;
      
      for (let j = codeIndex; j < parts.length; j++) {
        const part = parts[j].trim();
        
        // Extract numeric values
        const numMatch = part.match(/^(\d+)$/);
        if (numMatch) {
          const num = parseInt(numMatch[1]);
          
          // Credits are usually the largest number (3, 4, 5) in the row
          if (num >= 2 && num <= 5) {
            if (num > credits) credits = num;
          }
          
          // Hours (usually 1-3)
          if (num >= 1 && num <= 3) {
            if (hoursTheory === 0) hoursTheory = num;
            else if (hoursLab === 0) hoursLab = num;
          }
        }
        
        // Credits might be written as "3 س.م" or "3 ساعة معتمدة"
        if (part.includes('س.م') || part.includes('ساعة')) {
          const crMatch = part.match(/(\d+)/);
          if (crMatch) credits = parseInt(crMatch[1]);
        }
      }
      
      // Extract Arabic name (usually the line before code, or first Arabic text)
      let nameAr = '';
      let nameEn = '';
      
      // Check previous line for Arabic name
      if (i > 0) {
        const prevLine = cleanText(lines[i - 1]);
        if (/[\u0600-\u06FF]/.test(prevLine) && !extractCourseCode(prevLine) && 
            !prevLine.match(/^(اسم|Subject|Code|المجموع)/)) {
          nameAr = prevLine;
        }
      }
      
      // Extract from current line
      for (let j = 0; j < codeIndex; j++) {
        const part = parts[j].trim();
        if (/[\u0600-\u06FF]/.test(part) && part.length > 3) {
          if (!nameAr) nameAr = part;
        } else if (/^[A-Z][a-z]/.test(part) && part.length > 3) {
          if (!nameEn) nameEn = part;
        }
      }
      
      // Check next line for English name
      if (i < lines.length - 1 && !nameEn) {
        const nextLine = cleanText(lines[i + 1]);
        if (/^[A-Z][a-z]/.test(nextLine) && !extractCourseCode(nextLine) && 
            nextLine.length > 5 && !nextLine.match(/^(\d+|Subject|Code)/)) {
          nameEn = nextLine;
        }
      }
      
      // Extract prerequisites
      const prereqText = parts.slice(codeIndex + 1).join(' ');
      const prerequisites = extractPrerequisites(prereqText);
      
      // Get course type info
      const typeInfo = getCourseType(code);
      const { year_level, semester } = extractYearLevelAndSemester(code);
      
      // Create or update course
      if (!courseMap.has(code)) {
        courseMap.set(code, {
          code,
          name: nameEn || code,
          name_ar: nameAr || undefined,
          credits,
          semester,
          year_level,
          prerequisites: prerequisites.length > 0 ? prerequisites : undefined,
          hours_theory: hoursTheory || undefined,
          hours_lab: hoursLab || undefined,
          requirement_type: typeInfo.requirement_type,
          major_code: typeInfo.major_code,
          is_elective: typeInfo.is_elective,
        });
      } else {
        // Update existing course with missing info
        const existing = courseMap.get(code)!;
        if (!existing.name_ar && nameAr) existing.name_ar = nameAr;
        if (!existing.name || existing.name === code) existing.name = nameEn || existing.name;
        if (!existing.hours_theory && hoursTheory) existing.hours_theory = hoursTheory;
        if (!existing.hours_lab && hoursLab) existing.hours_lab = hoursLab;
        if (!existing.prerequisites && prerequisites.length > 0) {
          existing.prerequisites = prerequisites;
        }
      }
    }
  }
  
  return Array.from(courseMap.values());
}

/**
 * Parse old plan TXT file (Untitled.txt - 2022 and before)
 */
function parsePlanOldTXT(content: string): ParsedCourse[] {
  const courses: ParsedCourse[] = [];
  const lines = content.split('\n');
  
  // Similar parsing logic but for old format
  // The old format might have different structure
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    
    // Look for course codes (CI format for old plans)
    const courseMatch = line.match(/(CI[A-Z]{0,2}\.[0-9]+\.[0-9]{2,3})/);
    if (courseMatch) {
      const parts = line.split('\t').filter(p => p.trim());
      if (parts.length >= 3) {
        const code = courseMatch[1];
        const credits = parseInt(parts[parts.length - 2] || parts[parts.length - 3] || '3');
        
        courses.push({
          code,
          name: parts[1] || code,
          credits: credits || 3,
        });
      }
    }
  }
  
  return courses;
}

/**
 * Parse JSON file
 */
function parsePlanJSON(content: string): ParsedCourse[] {
  try {
    const data = JSON.parse(content);
    
    // Support multiple JSON formats
    if (Array.isArray(data)) {
      return data.map(item => ({
        code: item.code || item.course_code,
        name: item.name || item.name_en,
        name_ar: item.name_ar,
        credits: item.credits || item.credit_hours || 3,
        semester: item.semester || item.semester_number,
        prerequisites: item.prerequisites || item.prereqs,
        course_type: item.type || item.course_type,
      }));
    }
    
    if (data.courses && Array.isArray(data.courses)) {
      return data.courses.map((item: any) => ({
        code: item.code || item.course_code,
        name: item.name || item.name_en,
        name_ar: item.name_ar,
        credits: item.credits || item.credit_hours || 3,
        semester: item.semester || item.semester_number,
        prerequisites: item.prerequisites || item.prereqs,
      }));
    }
    
    return [];
  } catch (error) {
    console.error('JSON parse error:', error);
    return [];
  }
}

/**
 * Parse CSV file
 */
function parsePlanCSV(content: string): ParsedCourse[] {
  const lines = content.split('\n').filter(l => l.trim());
  if (lines.length < 2) return [];
  
  const courses: ParsedCourse[] = [];
  const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
  
  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',').map(v => v.trim());
    const course: any = {};
    
    headers.forEach((header, index) => {
      const value = values[index];
      if (header.includes('code')) course.code = value;
      else if (header.includes('name') && !header.includes('arabic')) course.name = value;
      else if (header.includes('name') && header.includes('arabic')) course.name_ar = value;
      else if (header.includes('credit')) course.credits = parseInt(value) || 3;
      else if (header.includes('semester')) course.semester = parseInt(value);
      else if (header.includes('prereq')) {
        course.prerequisites = value.split(';').filter((p: string) => p.trim());
      }
    });
    
    if (course.code) {
      courses.push({
        code: course.code,
        name: course.name || course.code,
        name_ar: course.name_ar,
        credits: course.credits || 3,
        semester: course.semester,
        prerequisites: course.prerequisites,
      });
    }
  }
  
  return courses;
}

// =============================================================================
// MAIN HANDLER | المعالج الرئيسي
// =============================================================================
serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Log request
  const requestId = crypto.randomUUID();
  const startTime = Date.now();
  console.log(`[${requestId}] ${req.method} ${new URL(req.url).pathname}`);

  try {
    // Validate environment variables
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return createErrorResponse(
        'UNKNOWN_ERROR',
        'Server configuration error: Missing environment variables',
        'خطأ في إعدادات الخادم: متغيرات البيئة مفقودة',
        500
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    
    // Check if this is a file upload request
    const contentType = req.headers.get('content-type') || '';
    
    if (contentType.includes('multipart/form-data')) {
      // Handle file upload
      const formData = await req.formData();
      const file = formData.get('file') as File | null;
      const file2 = formData.get('file2') as File | null; // Second file (descriptions)
      const operation = formData.get('operation') as string;
      const plan_year = formData.get('plan_year') ? parseInt(formData.get('plan_year') as string) : null;
      const major_code = formData.get('major_code') as string;
      
      if (!file) {
        return createErrorResponse(
          'VALIDATION_ERROR',
          'No file provided in request',
          'لم يتم توفير ملف في الطلب',
          400
        );
      }
      
      const fileContent = await file.text();
      const fileName = file.name;
      const fileNameLower = fileName.toLowerCase();
      let fileType: 'txt' | 'csv' | 'json' = 'txt';
      
      if (fileNameLower.endsWith('.csv')) fileType = 'csv';
      else if (fileNameLower.endsWith('.json')) fileType = 'json';
      
      // Check if second file is provided (usually course descriptions)
      let descriptionsFileContent: string | null = null;
      let descriptionsFileName: string | null = null;
      if (file2) {
        descriptionsFileContent = await file2.text();
        descriptionsFileName = file2.name;
      }
      
      // Parse based on file type and plan year
      let parsedCourses: ParsedCourse[] = [];
      let courseDescriptions = new Map<string, { description_ar: string, description_en: string }>();
      
      if (operation === 'parse_plan_2025' || (plan_year && plan_year >= 2025)) {
        if (fileType === 'json') {
          parsedCourses = parsePlanJSON(fileContent);
        } else if (fileType === 'csv') {
          parsedCourses = parsePlanCSV(fileContent);
        } else {
          // Check if this is course descriptions file or regulations file
          const isDescriptionFile = fileContent.includes('13- توصيف مقررات') || 
                                   fileName.includes('توصيف') ||
                                   fileContent.includes('•\t') ||
                                   fileContent.includes('Introduction to');
          
          if (isDescriptionFile) {
            // This file contains course descriptions
            courseDescriptions = parseCourseDescription(fileContent);
            
            // Also try to extract courses from description file (might have some course info)
            parsedCourses = parsePlan2025TXT(fileContent);
            
            // Merge descriptions with courses
            parsedCourses = parsedCourses.map(course => {
              const desc = courseDescriptions.get(course.code);
              if (desc) {
                return {
                  ...course,
                  description_ar: desc.description_ar,
                  description_en: desc.description_en,
                };
              }
              return course;
            });
            
            // Add courses that have descriptions but weren't in the table
            courseDescriptions.forEach((desc, code) => {
              if (!parsedCourses.find(c => c.code === code)) {
                const typeInfo = getCourseType(code);
                const { year_level, semester } = extractYearLevelAndSemester(code);
                parsedCourses.push({
                  code,
                  name: code,
                  credits: 3, // Default
                  semester,
                  year_level,
                  description_ar: desc.description_ar,
                  description_en: desc.description_en,
                  requirement_type: typeInfo.requirement_type,
                  major_code: typeInfo.major_code,
                  is_elective: typeInfo.is_elective,
                });
              }
            });
          } else {
            // Regular regulations file - parse courses
            parsedCourses = parsePlan2025TXT(fileContent);
            
            // If second file exists and contains descriptions, parse and merge
            if (descriptionsFileContent) {
              const descriptions = parseCourseDescription(descriptionsFileContent);
              courseDescriptions = descriptions;
              
              // Merge descriptions with parsed courses
              parsedCourses = parsedCourses.map(course => {
                const desc = descriptions.get(course.code);
                if (desc) {
                  return {
                    ...course,
                    description_ar: desc.description_ar,
                    description_en: desc.description_en,
                  };
                }
                return course;
              });
            }
          }
        }
      } else {
        // Old plan
        if (fileType === 'json') {
          parsedCourses = parsePlanJSON(fileContent);
        } else if (fileType === 'csv') {
          parsedCourses = parsePlanCSV(fileContent);
        } else {
          parsedCourses = parsePlanOldTXT(fileContent);
        }
      }
      
      // Prepare response data
      const responseData: any = {
        success: true,
        message: 'File processed successfully',
        file_name: fileName,
        file_type: fileType,
        courses_parsed: parsedCourses.length,
        courses_sample: parsedCourses.slice(0, 5),
      };
      
      if (descriptionsFileName) {
        responseData.descriptions_file_name = descriptionsFileName;
        responseData.descriptions_count = courseDescriptions.size;
      }
      
      // Save to study_plans table if major_code provided
      if (major_code && parsedCourses.length > 0) {
        // Create or update study plan
        const { data: existingPlan } = await supabase
          .from('study_plans')
          .select('id')
          .eq('major_code', major_code)
          .eq('valid_from_year', plan_year || null)
          .maybeSingle();
        
        const planData = {
          major_code,
          valid_from_year: plan_year || null,
          version: plan_year ? `1.0` : 'legacy',
          plan_data: parsedCourses,
          is_active: true,
        };
        
        let planId;
        if (existingPlan) {
          const { data, error } = await supabase
            .from('study_plans')
            .update(planData)
            .eq('id', existingPlan.id)
            .select('id')
            .single();
          
          if (error) throw error;
          planId = data.id;
        } else {
          const { data, error } = await supabase
            .from('study_plans')
            .insert(planData)
            .select('id')
            .single();
          
          if (error) throw error;
          planId = data.id;
        }
        
        // Prepare courses data with all fields
        const coursesToInsert = parsedCourses.map(course => ({
          study_plan_id: planId,
          course_code: course.code,
          course_name: course.name,
          course_name_ar: course.name_ar,
          semester_number: course.semester || course.year_level ? Math.ceil((course.semester || 1) / 2) : 1,
          credits: course.credits,
          prerequisites: course.prerequisites ? JSON.parse(JSON.stringify(course.prerequisites)) : [],
          course_type: course.course_type,
          hours_theory: course.hours_theory,
          hours_lab: course.hours_lab,
          year_level: course.year_level,
          requirement_type: course.requirement_type,
          major_code: course.major_code,
          is_elective: course.is_elective,
        }));
        
        // Batch insert courses (upsert)
        const { error: insertError } = await supabase
          .from('study_plan_courses')
          .upsert(coursesToInsert, {
            onConflict: 'study_plan_id,course_code',
            ignoreDuplicates: false
          });
        
        if (insertError) {
          console.error('Error inserting courses:', insertError);
          // Continue anyway - partial success
        }
        
        // Also update courses table with descriptions if available
        for (const course of parsedCourses) {
          if (course.description_ar || course.description_en) {
            // Update course description in courses table
            const { error: updateError } = await supabase
              .from('courses')
              .update({
                description_ar: course.description_ar,
                description_en: course.description_en,
              })
              .eq('code', course.code);
            
            if (updateError) {
              console.warn(`Could not update course ${course.code}:`, updateError.message);
            }
          }
        }
        
        responseData.plan_id = planId;
        responseData.message = 'Study plan uploaded and parsed successfully';
      } else {
        // Just return parsed data without saving
        responseData.parsed_courses = parsedCourses;
      }
      
      // Add statistics
      responseData.statistics = {
        total_courses: parsedCourses.length,
        with_descriptions: parsedCourses.filter(c => c.description_ar || c.description_en).length,
        with_prerequisites: parsedCourses.filter(c => c.prerequisites && c.prerequisites.length > 0).length,
        by_type: {
          university: parsedCourses.filter(c => c.requirement_type === 'university').length,
          faculty: parsedCourses.filter(c => c.requirement_type === 'faculty').length,
          department: parsedCourses.filter(c => c.requirement_type === 'department').length,
        },
        by_elective: {
          mandatory: parsedCourses.filter(c => !c.is_elective).length,
          elective: parsedCourses.filter(c => c.is_elective).length,
        },
      };
      
      const duration = Date.now() - startTime;
      console.log(`[${requestId}] File upload processed in ${duration}ms, ${parsedCourses.length} courses parsed`);
      return createSuccessResponse(responseData);
    }
    
    // Original JSON request handling
    let requestData: GraphQueryRequest;
    try {
      const rawData = await req.json();
      const validated = GraphQueryRequestSchema.parse(rawData);
      requestData = validated;
    } catch (validationError) {
      if (validationError instanceof z.ZodError) {
        return createErrorResponse(
          'VALIDATION_ERROR',
          `Invalid request data: ${validationError.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`,
          `بيانات طلب غير صحيحة: ${validationError.errors.map(e => e.message).join(', ')}`,
          400,
          { validation_errors: validationError.errors }
        );
      }
      return createErrorResponse(
        'VALIDATION_ERROR',
        'Failed to parse request JSON',
        'فشل في تحليل بيانات الطلب',
        400
      );
    }

    const { operation, course_code, target_code, department, major_id } = requestData;
    console.log(`[${requestId}] Graph query: ${operation}, course: ${course_code}, major: ${major_id}`);

    // Handle majors_list operation first
    if (operation === 'majors_list') {
      const { data: majors, error: majorsError } = await supabase
        .from('majors')
        .select('id, name, name_en, description, total_credits, duration_years')
        .order('name_en');

      if (majorsError) {
        console.error(`[${requestId}] Database error fetching majors:`, majorsError);
        return createErrorResponse(
          'DATABASE_ERROR',
          'Failed to fetch majors from database',
          'فشل في جلب التخصصات من قاعدة البيانات',
          500,
          { database_error: majorsError.message }
        );
      }

      const duration = Date.now() - startTime;
      console.log(`[${requestId}] Operation completed in ${duration}ms`);
      return createSuccessResponse({ majors });
    }

    // Get all courses - optionally filtered by major
    let coursesQuery = supabase
      .from('courses')
      .select('id, code, name, name_ar, credits, department, year_level, semester, hours_theory, hours_lab')
      .eq('is_active', true);

    if (department) {
      coursesQuery = coursesQuery.eq('department', department);
    }

    const { data: courses, error: coursesError } = await coursesQuery;
    if (coursesError) {
      console.error(`[${requestId}] Database error fetching courses:`, coursesError);
      return createErrorResponse(
        'DATABASE_ERROR',
        'Failed to fetch courses from database',
        'فشل في جلب المقررات من قاعدة البيانات',
        500,
        { database_error: coursesError.message }
      );
    }

    // Get courses for specific major if major_id is provided
    let majorCourseIds: Set<string> | null = null;
    if (major_id && operation === 'major_graph') {
      const { data: courseMajors, error: cmError } = await supabase
        .from('course_majors')
        .select('course_id')
        .eq('major_id', major_id);

      if (cmError) {
        console.error(`[${requestId}] Database error fetching major courses:`, cmError);
        return createErrorResponse(
          'DATABASE_ERROR',
          'Failed to fetch major courses from database',
          'فشل في جلب مقررات التخصص من قاعدة البيانات',
          500,
          { database_error: cmError.message }
        );
      }
      majorCourseIds = new Set(courseMajors?.map(cm => cm.course_id) || []);
    }

    // Get all prerequisites
    const { data: prerequisites, error: prereqError } = await supabase
      .from('course_prerequisites')
      .select(`
        course_id,
        prerequisite_id,
        course:courses!course_prerequisites_course_id_fkey(code, name),
        prerequisite:courses!course_prerequisites_prerequisite_id_fkey(code, name)
      `);

    if (prereqError) {
      console.error(`[${requestId}] Database error fetching prerequisites:`, prereqError);
      return createErrorResponse(
        'DATABASE_ERROR',
        'Failed to fetch prerequisites from database',
        'فشل في جلب المتطلبات السابقة من قاعدة البيانات',
        500,
        { database_error: prereqError.message }
      );
    }

    // Build course map
    const courseMap = new Map<string, GraphNode>();
    const codeToId = new Map<string, string>();
    const idToCode = new Map<string, string>();

    if (courses) {
      for (const course of courses) {
        // If major filter is active, only include courses from that major
        if (majorCourseIds && !majorCourseIds.has(course.id)) {
          continue;
        }

        const node: GraphNode = {
          id: course.id,
          code: course.code,
          name: course.name,
          name_ar: course.name_ar,
          credits: course.credits,
          department: course.department,
          year_level: course.year_level,
          semester: course.semester,
          hours_theory: course.hours_theory,
          hours_lab: course.hours_lab
        };
        courseMap.set(course.id, node);
        codeToId.set(course.code, course.id);
        idToCode.set(course.id, course.code);
      }
    }

    // Build adjacency lists
    const prerequisitesOf = new Map<string, Set<string>>(); // course -> its prerequisites
    const dependentsOf = new Map<string, Set<string>>(); // course -> courses that require it

    if (prerequisites) {
      for (const prereq of prerequisites) {
        const courseId = prereq.course_id;
        const prereqId = prereq.prerequisite_id;

        // Only include edges where both nodes are in the filtered set
        if (!courseMap.has(courseId) && !majorCourseIds) continue;

        if (!prerequisitesOf.has(courseId)) {
          prerequisitesOf.set(courseId, new Set());
        }
        prerequisitesOf.get(courseId)!.add(prereqId);

        if (!dependentsOf.has(prereqId)) {
          dependentsOf.set(prereqId, new Set());
        }
        dependentsOf.get(prereqId)!.add(courseId);
      }
    }

    // Helper: Get all prerequisites recursively (DFS)
    const getAllPrerequisites = (courseId: string, visited = new Set<string>()): string[] => {
      if (visited.has(courseId)) return [];
      visited.add(courseId);

      const directPrereqs = prerequisitesOf.get(courseId) || new Set();
      const allPrereqs: string[] = [];

      for (const prereqId of directPrereqs) {
        allPrereqs.push(prereqId);
        allPrereqs.push(...getAllPrerequisites(prereqId, visited));
      }

      return [...new Set(allPrereqs)];
    };

    // Helper: Get all dependents recursively
    const getAllDependents = (courseId: string, visited = new Set<string>()): string[] => {
      if (visited.has(courseId)) return [];
      visited.add(courseId);

      const directDeps = dependentsOf.get(courseId) || new Set();
      const allDeps: string[] = [];

      for (const depId of directDeps) {
        allDeps.push(depId);
        allDeps.push(...getAllDependents(depId, visited));
      }

      return [...new Set(allDeps)];
    };

    // Helper: Find shortest path (BFS)
    const findPath = (startId: string, endId: string): string[] => {
      const queue: { id: string; path: string[] }[] = [{ id: startId, path: [startId] }];
      const visited = new Set<string>();

      while (queue.length > 0) {
        const { id, path } = queue.shift()!;
        
        if (id === endId) {
          return path;
        }

        if (visited.has(id)) continue;
        visited.add(id);

        const prereqs = prerequisitesOf.get(id) || new Set();
        for (const prereqId of prereqs) {
          if (!visited.has(prereqId)) {
            queue.push({ id: prereqId, path: [...path, prereqId] });
          }
        }
      }

      return [];
    };

    // Helper: Find critical path (longest path to course with no prerequisites)
    const findCriticalPath = (courseId: string): string[] => {
      const prereqs = getAllPrerequisites(courseId);
      if (prereqs.length === 0) return [courseId];

      // Find course with no prerequisites
      let longestPath: string[] = [];
      
      const dfs = (current: string, path: string[]): void => {
        const currentPrereqs = prerequisitesOf.get(current) || new Set();
        
        if (currentPrereqs.size === 0) {
          if (path.length > longestPath.length) {
            longestPath = [...path];
          }
          return;
        }

        for (const prereqId of currentPrereqs) {
          if (!path.includes(prereqId)) {
            dfs(prereqId, [...path, prereqId]);
          }
        }
      };

      dfs(courseId, [courseId]);
      return longestPath.reverse();
    };

    let result: any;

    switch (operation) {
      case 'prerequisites': {
        if (!course_code) {
          return createErrorResponse(
            'VALIDATION_ERROR',
            'course_code is required for prerequisites operation',
            'رمز المقرر مطلوب لعميلة المتطلبات السابقة',
            400
          );
        }

        const courseId = codeToId.get(course_code);
        if (!courseId) {
          return createErrorResponse(
            'COURSE_NOT_FOUND',
            `Course ${course_code} not found`,
            `المقرر ${course_code} غير موجود`,
            404,
            { course_code }
          );
        }

        const prereqIds = getAllPrerequisites(courseId);
        const prereqNodes = prereqIds
          .map(id => courseMap.get(id))
          .filter(Boolean)
          .sort((a, b) => (a?.year_level || 0) - (b?.year_level || 0));

        result = {
          course: courseMap.get(courseId),
          prerequisites: prereqNodes,
          total: prereqNodes.length
        };
        break;
      }

      case 'dependents': {
        if (!course_code) {
          return createErrorResponse(
            'VALIDATION_ERROR',
            'course_code is required for dependents operation',
            'رمز المقرر مطلوب لعميلة المقررات المعتمدة',
            400
          );
        }

        const courseId = codeToId.get(course_code);
        if (!courseId) {
          return createErrorResponse(
            'COURSE_NOT_FOUND',
            `Course ${course_code} not found`,
            `المقرر ${course_code} غير موجود`,
            404,
            { course_code }
          );
        }

        const depIds = getAllDependents(courseId);
        const depNodes = depIds
          .map(id => courseMap.get(id))
          .filter(Boolean)
          .sort((a, b) => (a?.year_level || 0) - (b?.year_level || 0));

        result = {
          course: courseMap.get(courseId),
          dependents: depNodes,
          total: depNodes.length
        };
        break;
      }

      case 'path': {
        if (!course_code || !target_code) {
          return createErrorResponse(
            'VALIDATION_ERROR',
            'course_code and target_code are required for path operation',
            'رمز المقرر والهدف مطلوبان لعميلة المسار',
            400
          );
        }

        const startId = codeToId.get(course_code);
        const endId = codeToId.get(target_code);

        if (!startId || !endId) {
          const missing = !startId ? course_code : target_code;
          return createErrorResponse(
            'COURSE_NOT_FOUND',
            `Course not found: ${missing}`,
            `المقرر غير موجود: ${missing}`,
            404,
            { course_code: !startId ? course_code : undefined, target_code: !endId ? target_code : undefined }
          );
        }

        const pathIds = findPath(startId, endId);
        const pathNodes = pathIds.map(id => courseMap.get(id)).filter(Boolean);

        result = {
          from: courseMap.get(startId),
          to: courseMap.get(endId),
          path: pathNodes,
          exists: pathIds.length > 0
        };
        break;
      }

      case 'critical_path': {
        if (!course_code) {
          return createErrorResponse(
            'VALIDATION_ERROR',
            'course_code is required for critical_path operation',
            'رمز المقرر مطلوب لعميلة المسار الحرج',
            400
          );
        }

        const courseId = codeToId.get(course_code);
        if (!courseId) {
          return createErrorResponse(
            'COURSE_NOT_FOUND',
            `Course ${course_code} not found`,
            `المقرر ${course_code} غير موجود`,
            404,
            { course_code }
          );
        }

        const pathIds = findCriticalPath(courseId);
        const pathNodes = pathIds.map(id => courseMap.get(id)).filter(Boolean);

        result = {
          course: courseMap.get(courseId),
          critical_path: pathNodes,
          length: pathNodes.length,
          total_credits: pathNodes.reduce((sum, n) => sum + (n?.credits || 0), 0)
        };
        break;
      }

      case 'major_graph':
      case 'full_graph': {
        // For major_graph, we already filtered courses above
        // Build nodes from the filtered courseMap
        const nodes: GraphNode[] = Array.from(courseMap.values())
          .sort((a, b) => {
            if (a.year_level !== b.year_level) return a.year_level - b.year_level;
            return a.code.localeCompare(b.code);
          });

        const edges: GraphEdge[] = [];
        const nodeIds = new Set(nodes.map(n => n.id));

        if (prerequisites) {
          for (const prereq of prerequisites) {
            // For major_graph, include edges where EITHER course is in the major
            // This shows the full prerequisite context
            if (operation === 'major_graph') {
              // Include edge if the main course is in the major
              if (!nodeIds.has(prereq.course_id)) continue;
            }

            edges.push({
              from: prereq.course_id,
              to: prereq.prerequisite_id,
              type: 'REQUIRES'
            });
          }
        }

        // Get major info if major_id is provided
        let majorInfo = null;
        if (major_id) {
          const { data: major } = await supabase
            .from('majors')
            .select('id, name, name_en, description, total_credits, duration_years')
            .eq('id', major_id)
            .single();
          majorInfo = major;
        }

        result = {
          nodes,
          edges,
          total_nodes: nodes.length,
          total_edges: edges.length,
          major: majorInfo
        };
        break;
      }

      default:
        return createErrorResponse(
          'VALIDATION_ERROR',
          `Unknown operation: ${operation}`,
          `عملية غير معروفة: ${operation}`,
          400,
          { operation }
        );
    }

    const duration = Date.now() - startTime;
    console.log(`[${requestId}] Operation completed in ${duration}ms`);
    return createSuccessResponse(result);

  } catch (error) {
    const duration = Date.now() - startTime;
    console.error(`[${requestId}] Graph query error after ${duration}ms:`, error);
    
    const errorMessage = error instanceof Error ? error.message : "Query failed";
    const errorStack = error instanceof Error ? error.stack : undefined;
    
    return createErrorResponse(
      'UNKNOWN_ERROR',
      `Unexpected error: ${errorMessage}`,
      `خطأ غير متوقع: ${errorMessage}`,
      500,
      { 
        technical_error: errorMessage,
        ...(errorStack && { stack: errorStack.split('\n').slice(0, 5) }) // Only first 5 lines
      }
    );
  }
});
