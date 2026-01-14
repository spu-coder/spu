/**
 * IntelliPath RAG Upload Edge Function
 * 
 * Features:
 * - Multi-file upload support (single, batch, ZIP)
 * - Large file handling (up to 1GB)
 * - Background processing queue
 * - OCR integration via Lovable AI Vision
 * - Text extraction and chunking
 * - Embedding generation
 * 
 * Admin-only endpoint for knowledge base management
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { encode as base64Encode } from "https://deno.land/std@0.168.0/encoding/base64.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { unzipSync, strFromU8 } from "https://esm.sh/fflate@0.8.2?target=deno";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
const AI_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1";

// Allowed origins for this admin-only endpoint
const ALLOWED_ORIGINS = [
  'https://exiinumslsvzssrmocmz.lovable.dev',
  'https://intellipath.spu.edu.sy',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
];

function isAllowedOrigin(origin: string): boolean {
  if (ALLOWED_ORIGINS.includes(origin)) return true;

  // Allow localhost on any port for development
  if (/^http:\/\/localhost:\d+$/i.test(origin)) return true;
  if (/^http:\/\/127\.0\.0\.1:\d+$/i.test(origin)) return true;

  // Lovable preview (per-project) + published lovable.dev
  if (/^https:\/\/[a-z0-9-]+\.lovableproject\.com$/i.test(origin)) return true;
  if (/^https:\/\/[a-z0-9-]+\.lovable\.dev$/i.test(origin)) return true;

  return false;
}

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  const allowedOrigin = isAllowedOrigin(origin) ? origin : ALLOWED_ORIGINS[0];

  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Credentials': 'true',
  };
}

async function ensureRagBucket(supabase: any) {
  const bucketName = 'rag-documents';

  try {
    const { data, error } = await supabase.storage.getBucket(bucketName);
    if (!error && data) return;

    const { error: createError } = await supabase.storage.createBucket(bucketName, { public: false });
    if (createError && !String(createError.message || '').toLowerCase().includes('already exists')) {
      console.error('Failed to create storage bucket:', createError);
    }
  } catch (e) {
    console.error('ensureRagBucket error:', e);
  }
}

// Supported file types with their MIME types
const SUPPORTED_TYPES: Record<string, string[]> = {
  document: [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ],
  text: [
    "text/plain", 
    "text/csv", 
    "text/markdown",
    "text/x-markdown",
    "application/json",
    "application/ld+json",
    "application/xml",
    "text/xml",
  ],
  image: ["image/png", "image/jpeg", "image/webp", "image/gif", "image/tiff"],
  archive: ["application/zip", "application/x-zip-compressed"],
};

const MAX_FILE_SIZE = 1024 * 1024 * 1024; // 1GB
const CHUNK_SIZE = 1000; // Characters per chunk
const CHUNK_OVERLAP = 200; // Overlap between chunks

interface UploadMetadata {
  title?: string;
  title_ar?: string;
  description?: string;
  description_ar?: string;
  category?: string;
  tags?: string[];
  is_public?: boolean;
  process_immediately?: boolean;
}

/**
 * Safely decode text from various encodings
 */
function safeDecodeText(data: Uint8Array, fileName: string): string {
  // List of encodings to try in order
  const encodings = ['utf-8', 'windows-1256', 'iso-8859-6', 'utf-16le', 'utf-16be'];
  
  for (const encoding of encodings) {
    try {
      const decoder = new TextDecoder(encoding, { fatal: false });
      const text = decoder.decode(data);
      // Check if result looks reasonable (has printable chars, not just replacement chars)
      const replacementCount = (text.match(/\uFFFD/g) || []).length;
      if (replacementCount < text.length * 0.1) { // Less than 10% replacement chars
        console.log(`[Decode] Successfully decoded ${fileName} using ${encoding}`);
        return text;
      }
    } catch (e) {
      continue;
    }
  }
  
  // Ultimate fallback - lossy UTF-8
  console.log(`[Decode] Using lossy UTF-8 fallback for ${fileName}`);
  return new TextDecoder('utf-8', { fatal: false }).decode(data);
}

/**
 * Sanitize text by removing problematic characters
 */
function sanitizeText(text: string): string {
  if (!text) return "";
  
  return text
    // Remove null bytes
    .replace(/\x00/g, '')
    // Remove other control characters except newlines and tabs
    .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    // Normalize line endings
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // Remove lone surrogate pairs (invalid Unicode)
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/g, '')
    .replace(/(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '')
    // Replace problematic escape sequences
    .replace(/\\u[0-9a-fA-F]{0,3}(?![0-9a-fA-F])/g, '')
    // Trim excessive whitespace
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();
}

/**
 * Split text into overlapping chunks for embedding
 */
function chunkText(text: string, chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP): string[] {
  if (!text || text.length === 0) return [];
  
  const chunks: string[] = [];
  let startIndex = 0;
  
  while (startIndex < text.length) {
    let endIndex = startIndex + chunkSize;
    
    // Try to break at sentence or paragraph boundary
    if (endIndex < text.length) {
      const segment = text.substring(startIndex, endIndex + 100);
      const lastPeriod = segment.lastIndexOf('.');
      const lastNewline = segment.lastIndexOf('\n');
      const breakPoint = Math.max(lastPeriod, lastNewline);
      
      if (breakPoint > chunkSize * 0.8) {
        endIndex = startIndex + breakPoint + 1;
      }
    }
    
    chunks.push(text.substring(startIndex, Math.min(endIndex, text.length)).trim());
    startIndex = endIndex - overlap;
    
    if (startIndex >= text.length) break;
  }
  
  return chunks.filter(c => c.length > 0);
}

/**
 * Extract and structure content from JSON files (especially Neo4j exports)
 */
function extractJSONContent(jsonText: string, fileName: string): string {
  try {
    const data = JSON.parse(jsonText);
    const extractedParts: string[] = [];
    
    // Add file info header
    extractedParts.push(`=== ملف JSON: ${fileName} ===\n`);
    
    // Handle Neo4j export format (array of nodes/objects)
    if (Array.isArray(data)) {
      extractedParts.push(`عدد العناصر: ${data.length}\n`);
      
      for (const item of data.slice(0, 200)) { // Limit to first 200 items
        const itemText = extractObjectAsText(item, 0);
        if (itemText) extractedParts.push(itemText);
      }
    } else if (typeof data === 'object' && data !== null) {
      // Handle single object or nested structure
      
      // Check for common Neo4j export patterns
      if (data.nodes && Array.isArray(data.nodes)) {
        extractedParts.push(`\n=== العُقد (Nodes) ===`);
        for (const node of data.nodes.slice(0, 100)) {
          extractedParts.push(extractNodeAsText(node));
        }
      }
      
      if (data.edges && Array.isArray(data.edges)) {
        extractedParts.push(`\n=== العلاقات (Edges) ===`);
        for (const edge of data.edges.slice(0, 100)) {
          extractedParts.push(extractEdgeAsText(edge));
        }
      }
      
      if (data.courses && Array.isArray(data.courses)) {
        extractedParts.push(`\n=== المقررات ===`);
        for (const course of data.courses) {
          extractedParts.push(extractCourseAsText(course));
        }
      }
      
      if (data.majors && Array.isArray(data.majors)) {
        extractedParts.push(`\n=== التخصصات ===`);
        for (const major of data.majors) {
          extractedParts.push(extractMajorAsText(major));
        }
      }
      
      if (data.prerequisites && Array.isArray(data.prerequisites)) {
        extractedParts.push(`\n=== المتطلبات السابقة ===`);
        for (const prereq of data.prerequisites) {
          extractedParts.push(`${prereq.from_code || prereq.prerequisite_code} ← ${prereq.to_code || prereq.course_code}`);
        }
      }
      
      // Generic object extraction if no special patterns matched
      if (extractedParts.length === 1) {
        extractedParts.push(extractObjectAsText(data, 0));
      }
    }
    
    return extractedParts.join('\n\n');
  } catch (error) {
    console.error("JSON parsing error:", error);
    // Return raw text if parsing fails
    return `=== محتوى JSON خام ===\n${jsonText.slice(0, 50000)}`;
  }
}

function extractObjectAsText(obj: any, depth: number): string {
  if (depth > 5) return '[...تداخل عميق...]';
  
  const lines: string[] = [];
  
  for (const [key, value] of Object.entries(obj)) {
    if (value === null || value === undefined) continue;
    
    const arabicKey = getArabicKeyName(key);
    
    if (typeof value === 'object') {
      if (Array.isArray(value)) {
        if (value.length > 0 && typeof value[0] !== 'object') {
          lines.push(`${arabicKey}: ${value.join('، ')}`);
        } else if (value.length > 0) {
          lines.push(`${arabicKey}:`);
          for (const item of value.slice(0, 10)) {
            lines.push(`  - ${extractObjectAsText(item, depth + 1)}`);
          }
        }
      } else {
        lines.push(`${arabicKey}: ${extractObjectAsText(value, depth + 1)}`);
      }
    } else {
      lines.push(`${arabicKey}: ${value}`);
    }
  }
  
  return lines.join('\n');
}

function getArabicKeyName(key: string): string {
  const translations: Record<string, string> = {
    'code': 'الرمز',
    'name': 'الاسم',
    'name_ar': 'الاسم بالعربي',
    'name_en': 'الاسم بالإنجليزي',
    'description': 'الوصف',
    'credits': 'الساعات المعتمدة',
    'year_level': 'السنة الدراسية',
    'semester': 'الفصل',
    'department': 'القسم',
    'prerequisites': 'المتطلبات السابقة',
    'hours_theory': 'ساعات النظري',
    'hours_lab': 'ساعات العملي',
    'objectives': 'الأهداف',
    'skills': 'المهارات',
    'topics': 'المواضيع',
    'tools': 'الأدوات',
    'major': 'التخصص',
    'total_credits': 'إجمالي الساعات',
    'duration_years': 'مدة الدراسة',
    'id': 'المعرف',
    'type': 'النوع',
    'label': 'التسمية',
    'properties': 'الخصائص',
  };
  return translations[key] || key;
}

function extractNodeAsText(node: any): string {
  const label = node.label || node.labels?.[0] || 'عنصر';
  const props = node.properties || node;
  
  const lines = [`[${label}]`];
  
  if (props.code) lines.push(`الرمز: ${props.code}`);
  if (props.name || props.name_ar) lines.push(`الاسم: ${props.name_ar || props.name}`);
  if (props.credits) lines.push(`الساعات: ${props.credits}`);
  if (props.year_level) lines.push(`السنة: ${props.year_level}`);
  if (props.description) lines.push(`الوصف: ${props.description}`);
  
  return lines.join(' | ');
}

function extractEdgeAsText(edge: any): string {
  const type = edge.type || edge.label || 'علاقة';
  const from = edge.from || edge.source || edge.from_code;
  const to = edge.to || edge.target || edge.to_code;
  
  return `${from} --[${type}]--> ${to}`;
}

function extractCourseAsText(course: any): string {
  const lines = [
    `▸ ${course.code || course.id}: ${course.name_ar || course.name}`,
  ];
  
  if (course.credits) lines.push(`  الساعات: ${course.credits}`);
  if (course.year_level) lines.push(`  السنة: ${course.year_level}`);
  if (course.semester) lines.push(`  الفصل: ${course.semester}`);
  if (course.description) lines.push(`  الوصف: ${course.description.slice(0, 200)}`);
  if (course.objectives) lines.push(`  الأهداف: ${course.objectives.slice(0, 200)}`);
  if (course.skills?.length) lines.push(`  المهارات: ${course.skills.join('، ')}`);
  if (course.topics?.length) lines.push(`  المواضيع: ${course.topics.join('، ')}`);
  if (course.tools?.length) lines.push(`  الأدوات: ${course.tools.join('، ')}`);
  
  return lines.join('\n');
}

function extractMajorAsText(major: any): string {
  return [
    `◆ ${major.name || major.name_ar} (${major.name_en || major.id})`,
    major.description ? `  الوصف: ${major.description}` : '',
    major.total_credits ? `  الساعات الكلية: ${major.total_credits}` : '',
    major.duration_years ? `  مدة الدراسة: ${major.duration_years} سنوات` : '',
  ].filter(Boolean).join('\n');
}

/**
 * Automatically sync Neo4j JSON export data to Supabase tables
 */
async function syncNeo4jDataToSupabase(supabase: any, jsonData: any): Promise<{ success: boolean; stats: any; errors: string[] }> {
  const errors: string[] = [];
  const stats = {
    courses: { inserted: 0, updated: 0 },
    majors: { inserted: 0 },
    skills: { inserted: 0 },
    prerequisites: { inserted: 0 },
    career_paths: { inserted: 0 },
  };

  try {
    // Handle array of items (nodes export format) - Enhanced parsing
    let data = jsonData;
    if (Array.isArray(jsonData)) {
      // Try to categorize items by their structure
      const items = jsonData;
      
      // Check if it's an array of Neo4j node objects with labels
      const hasNeo4jStructure = items.some((i: any) => i.labels || i.label || i.type);
      
      data = {
        courses: items.filter((i: any) => {
          const props = i.properties || i.data?.properties || i;
          const labels = i.labels || i.label || (Array.isArray(i.label) ? i.label : [i.label]).filter(Boolean);
          return props.code || props.course_code || 
                 labels.includes('Course') || 
                 labels.includes('course') ||
                 i.type === 'Course' ||
                 (props.credits && props.code) ||
                 (props.year_level && props.code);
        }),
        majors: items.filter((i: any) => {
          const props = i.properties || i.data?.properties || i;
          const labels = i.labels || i.label || [];
          return props.total_credits || 
                 labels.includes('Major') || 
                 labels.includes('major') ||
                 i.type === 'Major' ||
                 props.duration_years;
        }),
        skills: items.filter((i: any) => {
          const labels = i.labels || i.label || [];
          return labels.includes('Skill') || 
                 labels.includes('skill') ||
                 i.type === 'Skill';
        }),
        career_paths: items.filter((i: any) => {
          const labels = i.labels || i.label || [];
          return labels.includes('CareerPath') || 
                 labels.includes('career_path') ||
                 labels.includes('Career') ||
                 i.type === 'CareerPath';
        }),
        prerequisites: items.filter((i: any) => {
          const props = i.properties || i.data?.properties || i;
          return (props.from_code && props.to_code) ||
                 (props.from && props.to) ||
                 (props.source && props.target) ||
                 (props.course_code && props.prerequisite_code) ||
                 (i.type === 'IS_PREREQUISITE_FOR' || i.type === 'REQUIRES');
        }),
        edges: items.filter((i: any) => {
          const props = i.properties || i.data?.properties || i;
          const relType = i.type || props.type || i.rel_type;
          return (props.from || props.source || props.from_code) &&
                 (props.to || props.target || props.to_code) &&
                 (relType === 'IS_PREREQUISITE_FOR' || relType === 'REQUIRES' || relType === 'IS_PREREQUISITE');
        }),
        nodes: hasNeo4jStructure ? items : undefined,
      };
    }

    // 1. Sync Majors
    if (data.majors && Array.isArray(data.majors) && data.majors.length > 0) {
      for (const major of data.majors) {
        const props = major.properties || major;
        const { error } = await supabase.from('majors').upsert({
          name: props.name || props.name_ar || `Major ${props.id}`,
          name_en: props.name_en || props.name,
          description: props.description,
          total_credits: props.total_credits,
          duration_years: props.duration_years || 4,
        }, { onConflict: 'name' });

        if (!error) stats.majors.inserted++;
        else errors.push(`Major: ${error.message}`);
      }
    }

    // 2. Sync Skills
    if (data.skills && Array.isArray(data.skills) && data.skills.length > 0) {
      for (const skill of data.skills) {
        const props = skill.properties || skill;
        const { error } = await supabase.from('skills').upsert({
          name: props.name,
          name_ar: props.name_ar,
          description: props.description,
          category: props.category,
        }, { onConflict: 'name' });

        if (!error) stats.skills.inserted++;
        else errors.push(`Skill: ${error.message}`);
      }
    }

    // 3. Sync Career Paths
    if (data.career_paths && Array.isArray(data.career_paths) && data.career_paths.length > 0) {
      for (const cp of data.career_paths) {
        const props = cp.properties || cp;
        const { error } = await supabase.from('career_paths').upsert({
          name: props.name,
          name_ar: props.name_ar || props.name,
          description: props.description,
        }, { onConflict: 'name' });

        if (!error) stats.career_paths.inserted++;
        else errors.push(`CareerPath: ${error.message}`);
      }
    }

    // 4. Sync Courses - Enhanced parsing for all Neo4j export formats
    if (data.courses && Array.isArray(data.courses) && data.courses.length > 0) {
      for (const course of data.courses) {
        // Handle different Neo4j export formats
        let props = course.properties || course;
        
        // If course is wrapped in a node structure
        if (course.data && course.data.properties) {
          props = course.data.properties;
        }
        
        // Handle different field name variations
        const courseData: any = {
          code: props.code || props.course_code || props.id,
          name: props.name || props.name_en || props.title,
          name_ar: props.name_ar || props.name_arabic || props.title_ar,
          description: props.description || props.desc,
          description_ar: props.description_ar || props.desc_ar,
          credits: parseInt(props.credits) || parseInt(props.credit_hours) || parseInt(props.hours) || 3,
          year_level: parseInt(props.year_level) || parseInt(props.year) || parseInt(props.level) || 1,
          semester: props.semester ? parseInt(props.semester) : null,
          department: props.department || props.dept || props.faculty || 'CS',
          hours_theory: props.hours_theory ? parseInt(props.hours_theory) : (props.theory_hours ? parseInt(props.theory_hours) : null),
          hours_lab: props.hours_lab ? parseInt(props.hours_lab) : (props.lab_hours ? parseInt(props.lab_hours) : null),
          objectives_en: props.objectives || props.objectives_en || props.learning_objectives,
          objectives_ar: props.objectives_ar || props.learning_objectives_ar,
          is_bottleneck: props.is_bottleneck === true || props.is_bottleneck === 'True' || props.is_bottleneck === 'true' || props.bottleneck === true,
          critical_path_depth: props.critical_path_depth ? parseInt(props.critical_path_depth) : (props.path_depth ? parseInt(props.path_depth) : 0),
        };

        if (!courseData.code) {
          errors.push(`Course missing code field: ${JSON.stringify(props).substring(0, 100)}`);
          continue;
        }
        
        const { error } = await supabase.from('courses').upsert({
          code: courseData.code,
          name: courseData.name || courseData.name_ar || `Course ${courseData.code}`,
          name_ar: courseData.name_ar || courseData.name || null,
          description: courseData.description || null,
          description_ar: courseData.description_ar || null,
          credits: courseData.credits,
          year_level: courseData.year_level,
          semester: courseData.semester?.toString() || null,
          department: courseData.department,
          hours_theory: courseData.hours_theory,
          hours_lab: courseData.hours_lab,
          objectives_en: courseData.objectives_en || null,
          objectives_ar: courseData.objectives_ar || null,
          is_bottleneck: courseData.is_bottleneck || false,
          critical_path_depth: courseData.critical_path_depth || 0,
        }, { onConflict: 'code' });

        if (!error) {
          stats.courses.inserted++;
        } else {
          errors.push(`Course ${courseData.code}: ${error.message}`);
        }
      }
    }

    // 5. Sync Prerequisites
    if (data.prerequisites && Array.isArray(data.prerequisites) && data.prerequisites.length > 0) {
      // Get course IDs mapping
      const { data: coursesData } = await supabase.from('courses').select('id, code');
      const courseMap = new Map((coursesData || []).map((c: any) => [c.code, c.id]));

      for (const prereq of data.prerequisites) {
        const courseId = courseMap.get(prereq.to_code || prereq.course_code);
        const prereqId = courseMap.get(prereq.from_code || prereq.prerequisite_code);

        if (courseId && prereqId) {
          const { error } = await supabase.from('course_prerequisites').upsert({
            course_id: courseId,
            prerequisite_id: prereqId,
          }, { onConflict: 'course_id,prerequisite_id', ignoreDuplicates: true });

          if (!error) stats.prerequisites.inserted++;
        }
      }
    }

    // Handle edges array (relationships export)
    if (data.edges && Array.isArray(data.edges) && data.edges.length > 0) {
      const { data: coursesData } = await supabase.from('courses').select('id, code');
      const courseMap = new Map((coursesData || []).map((c: any) => [c.code, c.id]));

      for (const edge of data.edges) {
        if (edge.type === 'IS_PREREQUISITE_FOR' || edge.type === 'REQUIRES') {
          const courseId = courseMap.get(edge.to || edge.target || edge.to_code);
          const prereqId = courseMap.get(edge.from || edge.source || edge.from_code);

          if (courseId && prereqId) {
            const { error } = await supabase.from('course_prerequisites').upsert({
              course_id: courseId,
              prerequisite_id: prereqId,
            }, { onConflict: 'course_id,prerequisite_id', ignoreDuplicates: true });

            if (!error) stats.prerequisites.inserted++;
          }
        }
      }
    }

    // Handle nodes array (generic node export)
    if (data.nodes && Array.isArray(data.nodes) && data.nodes.length > 0) {
      for (const node of data.nodes) {
        const label = node.label || node.labels?.[0];
        const props = node.properties || node;

        if (label === 'Course' && props.code) {
          const { error } = await supabase.from('courses').upsert({
            code: props.code,
            name: props.name || props.name_ar || `Course ${props.code}`,
            name_ar: props.name_ar,
            description: props.description,
            credits: props.credits || 3,
            year_level: props.year_level || 1,
            department: props.department || 'CS',
          }, { onConflict: 'code' });

          if (!error) stats.courses.inserted++;
        } else if (label === 'Major') {
          const { error } = await supabase.from('majors').upsert({
            name: props.name || props.name_ar,
            name_en: props.name_en,
            description: props.description,
          }, { onConflict: 'name' });

          if (!error) stats.majors.inserted++;
        } else if (label === 'Skill') {
          const { error } = await supabase.from('skills').upsert({
            name: props.name,
            description: props.description,
            category: props.category,
          }, { onConflict: 'name' });

          if (!error) stats.skills.inserted++;
        }
      }
    }

    console.log('Neo4j data sync completed:', stats);
    return { success: true, stats, errors };
  } catch (e) {
    console.error('Neo4j sync error:', e);
    return { 
      success: false, 
      stats, 
      errors: [...errors, e instanceof Error ? e.message : 'Sync failed'] 
    };
  }
}

/**
 * Extract and structure content from Markdown files (especially Neo4j exports)
 */
function extractMarkdownContent(mdText: string, fileName: string): string {
  // Check if this is a Neo4j export markdown file
  if (fileName.includes('neo4j') || fileName.includes('complete_export')) {
    // Try to extract structured data from markdown
    // Neo4j export markdown often contains JSON blocks or structured tables
    const jsonBlocks = mdText.match(/```json\s*([\s\S]*?)\s*```/g);
    if (jsonBlocks && jsonBlocks.length > 0) {
      console.log(`Found ${jsonBlocks.length} JSON blocks in Markdown file`);
    }
    
    // Also look for code blocks without language specifier
    const codeBlocks = mdText.match(/```\s*([\s\S]*?)\s*```/g);
    if (codeBlocks) {
      console.log(`Found ${codeBlocks.length} code blocks in Markdown file`);
    }
  }
  const lines: string[] = [];
  lines.push(`=== مستند Markdown: ${fileName} ===\n`);
  
  // Keep the structure but enhance readability
  const enhanced = mdText
    // Convert headers to clear sections
    .replace(/^#{1,6}\s+(.+)$/gm, '\n【$1】\n')
    // Convert bullet points
    .replace(/^[-*]\s+/gm, '• ')
    // Convert numbered lists
    .replace(/^\d+\.\s+/gm, (match, offset, str) => {
      const num = parseInt(match);
      return `${num}. `;
    })
    // Keep code blocks but mark them
    .replace(/```(\w*)\n([\s\S]*?)```/g, '\n[كود $1]\n$2\n[/كود]\n')
    // Convert inline code
    .replace(/`([^`]+)`/g, '«$1»')
    // Keep tables readable
    .replace(/\|/g, ' │ ')
    // Clean up multiple newlines
    .replace(/\n{3,}/g, '\n\n');
  
  lines.push(enhanced);
  
  return lines.join('\n');
}

/**
 * Extract text from image using Lovable AI Vision (OCR)
 * Works with all image types and scanned documents
 */
async function extractTextFromImage(imageBase64: string, mimeType: string): Promise<string> {
  if (!LOVABLE_API_KEY) {
    console.log("No API key for OCR, skipping image text extraction");
    return "";
  }

  try {
    console.log(`[OCR] Processing image of type: ${mimeType}`);
    
    const response = await fetch(`${AI_GATEWAY_URL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        // ⭐ UPGRADED: Use google/gemini-2.5-pro for BEST image+text OCR quality
        model: "google/gemini-2.5-pro",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Extract ALL text from this image with extreme precision. This is for a university knowledge base.

CRITICAL REQUIREMENTS:
1. Extract EVERY piece of text visible in the image
2. Preserve the exact structure and formatting
3. For tables: maintain the table structure using | separators
4. For Arabic text: extract it accurately without translation
5. For mixed Arabic/English: extract both languages correctly
6. For course codes, numbers, symbols: copy them EXACTLY as shown
7. If there are multiple columns/sections, indicate their separation clearly
8. For headers and titles: mark them clearly
9. For lists: preserve numbering and bullet points
10. Include any footer/header text

Return ONLY the extracted text, no explanations or summaries.`
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:${mimeType};base64,${imageBase64}`
                }
              }
            ]
          }
        ],
        max_tokens: 16000,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("OCR API error:", response.status, errText);
      return "";
    }

    const data = await response.json();
    const extractedText = data.choices?.[0]?.message?.content || "";
    console.log(`[OCR] Extracted ${extractedText.length} characters`);
    return extractedText;
  } catch (error) {
    console.error("OCR extraction error:", error);
    return "";
  }
}

/**
 * Extract text from PDF using AI Vision (OCR-based)
 * This method works for all PDFs including scanned documents
 */
/**
 * Try multiple powerful OCR models with fallback
 */
async function extractTextWithMultipleModels(
  base64: string,
  fileName: string,
  mimeType: string,
  prompt: string
): Promise<{ text: string; pages: number; model_used?: string }> {
  // ⭐ UPGRADED: Use BEST OCR/Vision models available on LOVABLE
  // google/gemini-2.5-pro = BEST for image+text with complex reasoning
  // google/gemini-3-pro-preview = Next-gen for complex documents
  const models = [
    { name: "google/gemini-2.5-pro", maxTokens: 32000 }, // ⭐ BEST for document OCR
    { name: "google/gemini-3-pro-preview", maxTokens: 32000 }, // Next-gen model
    { name: "openai/gpt-5", maxTokens: 32000 }, // Best overall quality
    { name: "google/gemini-2.5-flash", maxTokens: 32000 }, // Fast fallback
  ];

  for (const { name: model, maxTokens } of models) {
    try {
      console.log(`[PDF OCR] Trying model: ${model}`);
      const response = await fetch(`${AI_GATEWAY_URL}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: model,
          messages: [
            {
              role: "system",
              content: "You are an expert OCR system with advanced Computer Vision capabilities. You extract text pixel-by-pixel with maximum precision. Preserve exact formatting, structure, and all languages. Return ONLY extracted text, no summaries."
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
          max_tokens: maxTokens,
          temperature: 0, // Deterministic
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[${model}] API error:`, response.status, errorText);
        continue;
      }

      const data = await response.json();
      const extractedText = data.choices?.[0]?.message?.content || "";
      
      if (extractedText && extractedText.length > 100) {
        const pageMarkers = extractedText.match(/---\s*Page\s*\d+\s*---/gi) || [];
        const estimatedPages = pageMarkers.length > 0 ? pageMarkers.length : Math.max(1, Math.ceil(extractedText.length / 3000));
        console.log(`[PDF OCR] Success with ${model}: ${extractedText.length} chars, ~${estimatedPages} pages`);
        return { text: extractedText, pages: estimatedPages, model_used: model };
      }
    } catch (error) {
      console.error(`[${model}] Error:`, error);
      continue;
    }
  }

  return { text: "", pages: 0 };
}

async function extractTextFromPdfWithAI(
  fileBuffer: ArrayBuffer,
  fileName: string
): Promise<{ text: string; pages: number }> {
  console.log(`[PDF OCR] Processing PDF: ${fileName}`);
  
  if (!LOVABLE_API_KEY) {
    console.log("No API key for PDF OCR");
    return { text: "", pages: 0 };
  }
  
  try {
    // Convert PDF to base64 for AI processing
    const base64 = base64Encode(fileBuffer);
    
    const enhancedPrompt = `**Role:** You are a precise document OCR system with advanced Computer Vision for a university knowledge base.

**Task:** Extract ALL text from this PDF document pixel-by-pixel with maximum precision.

**CRITICAL REQUIREMENTS:**
1. Extract EVERY piece of text from ALL pages - nothing should be skipped
2. Preserve exact structure, formatting, and hierarchy (titles, subtitles, sections)
3. For tables: maintain structure using | separators or clear markdown table format
4. For Arabic text: extract it accurately character-by-character without translation
5. For mixed Arabic/English: extract both languages correctly preserving each language's text
6. For course codes (like CS101, IS201, CICC.8.02): copy them EXACTLY as shown
7. For numbers, dates, and special symbols: copy them precisely with exact formatting
8. Mark page breaks clearly with "--- Page X ---" at the start of each page
9. Preserve headers, footers, titles, and section headings with their formatting
10. For lists: preserve numbering, bullet points, and indentation
11. For multi-column layouts: process left-to-right, top-to-bottom maintaining column order
12. For diagrams/flowcharts: describe text within boxes and arrows if any
13. For mathematical formulas: preserve notation as accurately as possible
14. For handwritten text: attempt to read and extract if legible

**This is a university document - accuracy is critical for academic advising and knowledge base queries.**

Return ONLY the extracted text with clear structure. No summaries, interpretations, or explanations.`;

    const result = await extractTextWithMultipleModels(
      base64,
      fileName,
      "application/pdf",
      enhancedPrompt
    );
    
    return { text: result.text, pages: result.pages };
  } catch (error) {
    console.error("[PDF OCR] Error:", error);
    return { text: "", pages: 0 };
  }
}

// Keep old function as fallback - commented for reference
/*
    const response = await fetch(`${AI_GATEWAY_URL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `You are a precise document OCR system for a university knowledge base. Extract ALL text from this PDF document.

CRITICAL REQUIREMENTS:
1. Extract EVERY piece of text from ALL pages
2. Preserve exact structure, formatting, and hierarchy
3. For tables: maintain structure using | separators or clear formatting
4. For Arabic text: extract it accurately without translation
5. For mixed Arabic/English: extract both languages correctly  
6. For course codes (like CS101, IS201): copy them EXACTLY
7. For numbers, dates, and special symbols: copy them precisely
8. Mark page breaks clearly with "--- Page X ---"
9. Preserve headers, footers, titles, and section headings
10. For lists: preserve numbering and bullet points
11. For multi-column layouts: process left-to-right, top-to-bottom

This is a university document - accuracy is critical for academic advising.

Return ONLY the extracted text with clear structure. No summaries or interpretations.`
              },
              {
                type: "file",
                file: {
                  filename: fileName,
                  file_data: `data:application/pdf;base64,${base64}`
                }
              }
            ]
          }
        ],
        max_tokens: 32000,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error(`[PDF OCR] API error:`, response.status, errText);
      
      // Fallback: Try as an image URL approach for simpler PDFs
      console.log(`[PDF OCR] Trying fallback image approach...`);
      return await extractPdfAsImage(base64, fileName);
    }

    const data = await response.json();
    const extractedText = data.choices?.[0]?.message?.content || "";
    
    // Estimate page count from text
    const pageMarkers = extractedText.match(/---\s*Page\s*\d+\s*---/gi) || [];
    const estimatedPages = pageMarkers.length > 0 ? pageMarkers.length : Math.max(1, Math.ceil(extractedText.length / 3000));
    
    console.log(`[PDF OCR] Extracted ${extractedText.length} chars, ~${estimatedPages} pages`);
    return { text: extractedText, pages: estimatedPages };
  } catch (error) {
    console.error("[PDF OCR] Error:", error);
    return { text: "", pages: 0 };
  }
}

/**
 * Fallback: Process PDF as image for OCR
 */
async function extractPdfAsImage(base64: string, fileName: string): Promise<{ text: string; pages: number }> {
  try {
    const response = await fetch(`${AI_GATEWAY_URL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Extract ALL text from this document image. This is a university document.

Requirements:
1. Extract every piece of text visible
2. Preserve structure and formatting
3. For tables: use | separators
4. Handle Arabic and English text correctly
5. Copy course codes, numbers, and dates exactly

Return only the extracted text.`
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:application/pdf;base64,${base64}`
                }
              }
            ]
          }
        ],
        max_tokens: 16000,
      }),
    });

    if (!response.ok) {
      console.error("[PDF Fallback] Failed:", response.status);
      return { text: "", pages: 0 };
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || "";
    return { text, pages: Math.max(1, Math.ceil(text.length / 3000)) };
  } catch (error) {
    console.error("[PDF Fallback] Error:", error);
    return { text: "", pages: 0 };
  }
}

/**
 * Extract text from DOCX files
 */
function extractTextFromDocx(fileBuffer: ArrayBuffer): { text: string; pages: number } {
  try {
    const zipped = unzipSync(new Uint8Array(fileBuffer));
    const docXml = zipped["word/document.xml"];
    if (!docXml) return { text: "", pages: 0 };

    const xml = strFromU8(docXml);

    const withBreaks = xml
      .replaceAll(/<w:tab\s*\/>/g, "\t")
      .replaceAll(/<w:br\s*\/>/g, "\n")
      .replaceAll(/<\/w:p>/g, "\n")
      .replaceAll(/<\/w:tr>/g, "\n")
      .replaceAll(/<\/w:tc>/g, "\t");

    const stripped = withBreaks.replaceAll(/<[^>]+>/g, "");
    const decoded = decodeXmlEntities(stripped);

    // Heuristic page estimate
    const estimatedPages = Math.max(1, Math.ceil(decoded.length / 3000));

    return { text: decoded.trim(), pages: estimatedPages };
  } catch (error) {
    console.error("DOCX extraction error:", error);
    return { text: "", pages: 0 };
  }
}

function decodeXmlEntities(input: string): string {
  return input
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", "\"")
    .replaceAll("&apos;", "'");
}

/**
 * Extract text from Excel files using AI
 */
async function extractTextFromExcel(
  fileBuffer: ArrayBuffer,
  fileName: string
): Promise<{ text: string; pages: number }> {
  if (!LOVABLE_API_KEY) {
    console.log("No API key for Excel extraction");
    return { text: "", pages: 0 };
  }
  
  try {
    const base64 = base64Encode(fileBuffer);
    
    const response = await fetch(`${AI_GATEWAY_URL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        // ⭐ UPGRADED: Use google/gemini-2.5-pro for BEST structured data extraction
        model: "google/gemini-2.5-pro",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Extract ALL data from this Excel spreadsheet. Format each sheet clearly.

Requirements:
1. List each sheet name as a header
2. Format tables with | column | separators |
3. Include all data, headers, and values
4. Handle Arabic and English text correctly
5. Preserve number formats and dates

Return structured text representation of all sheets.`
              },
              {
                type: "file",
                file: {
                  filename: fileName,
                  file_data: `data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${base64}`
                }
              }
            ]
          }
        ],
        max_tokens: 32000,
      }),
    });

    if (!response.ok) {
      console.error("[Excel] API error:", response.status);
      return { text: "", pages: 0 };
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || "";
    return { text, pages: 1 };
  } catch (error) {
    console.error("[Excel] Error:", error);
    return { text: "", pages: 0 };
  }
}

/**
 * Extract text from PowerPoint files using AI
 */
async function extractTextFromPowerPoint(
  fileBuffer: ArrayBuffer,
  fileName: string
): Promise<{ text: string; pages: number }> {
  if (!LOVABLE_API_KEY) {
    console.log("No API key for PowerPoint extraction");
    return { text: "", pages: 0 };
  }
  
  try {
    const base64 = base64Encode(fileBuffer);
    
    const response = await fetch(`${AI_GATEWAY_URL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Extract ALL text from this PowerPoint presentation.

Requirements:
1. Mark each slide: "--- Slide X ---"
2. Include titles, bullet points, and body text
3. Describe charts/diagrams briefly
4. Handle Arabic and English text correctly
5. Preserve structure and hierarchy

Return the complete text content of all slides.`
              },
              {
                type: "file",
                file: {
                  filename: fileName,
                  file_data: `data:application/vnd.openxmlformats-officedocument.presentationml.presentation;base64,${base64}`
                }
              }
            ]
          }
        ],
        max_tokens: 32000,
      }),
    });

    if (!response.ok) {
      console.error("[PowerPoint] API error:", response.status);
      return { text: "", pages: 0 };
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || "";
    const slideCount = (text.match(/---\s*Slide\s*\d+\s*---/gi) || []).length;
    return { text, pages: slideCount || 1 };
  } catch (error) {
    console.error("[PowerPoint] Error:", error);
    return { text: "", pages: 0 };
  }
}

/**
 * Main document extraction router
 */
async function extractTextFromDocument(
  fileBuffer: ArrayBuffer,
  mimeType: string,
  fileName: string
): Promise<{ text: string; pages: number }> {
  console.log(`[Extract] Processing: ${fileName} (${mimeType})`);
  
  // PDF - use AI Vision OCR
  if (mimeType === "application/pdf") {
    return await extractTextFromPdfWithAI(fileBuffer, fileName);
  }

  // DOCX - use zip extraction
  if (mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    const result = extractTextFromDocx(fileBuffer);
    // If DOCX extraction failed or got little text, try AI
    if (!result.text || result.text.length < 100) {
      console.log("[DOCX] Text extraction minimal, trying AI...");
      return await extractDocWithAI(fileBuffer, fileName, mimeType);
    }
    return result;
  }

  // Excel
  if (mimeType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") {
    return await extractTextFromExcel(fileBuffer, fileName);
  }

  // PowerPoint
  if (mimeType === "application/vnd.openxmlformats-officedocument.presentationml.presentation") {
    return await extractTextFromPowerPoint(fileBuffer, fileName);
  }

  // Old Word format (.doc)
  if (mimeType === "application/msword") {
    return await extractDocWithAI(fileBuffer, fileName, mimeType);
  }

  console.warn("Unsupported document type:", mimeType, fileName);
  return { text: "", pages: 0 };
}

/**
 * Generic document extraction using AI
 */
async function extractDocWithAI(
  fileBuffer: ArrayBuffer,
  fileName: string,
  mimeType: string
): Promise<{ text: string; pages: number }> {
  if (!LOVABLE_API_KEY) {
    return { text: "", pages: 0 };
  }
  
  try {
    const base64 = base64Encode(fileBuffer);
    
    const response = await fetch(`${AI_GATEWAY_URL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Extract ALL text from this document. Preserve structure, handle Arabic/English, copy codes and numbers exactly.`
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
      }),
    });

    if (!response.ok) {
      return { text: "", pages: 0 };
    }

    const data = await response.json();
    const text = data.choices?.[0]?.message?.content || "";
    return { text, pages: Math.max(1, Math.ceil(text.length / 3000)) };
  } catch {
    return { text: "", pages: 0 };
  }
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const url = new URL(req.url);
  const action = url.searchParams.get("action") || "upload";

  try {
    // Authenticate user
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
    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .single();

    if (!roleData) {
      return new Response(
        JSON.stringify({ 
          error: true, 
          message: "Admin access required",
          message_ar: "مطلوب صلاحيات المدير" 
        }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Handle different actions
    if (action === "list" && req.method === "GET") {
      // List documents with filtering
      const page = parseInt(url.searchParams.get("page") || "1");
      const pageSize = parseInt(url.searchParams.get("page_size") || "20");
      const status = url.searchParams.get("status");
      const category = url.searchParams.get("category");
      const search = url.searchParams.get("search");

      let query = supabase
        .from("rag_documents")
        .select("*", { count: "exact" });

      if (status) query = query.eq("status", status);
      if (category) query = query.eq("category", category);
      if (search) {
        query = query.or(`title.ilike.%${search}%,title_ar.ilike.%${search}%,file_name.ilike.%${search}%`);
      }

      const { data: documents, count, error } = await query
        .order("created_at", { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1);

      if (error) throw error;

      return new Response(
        JSON.stringify({
          documents,
          total: count,
          page,
          page_size: pageSize,
          total_pages: Math.ceil((count || 0) / pageSize),
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "upload" && req.method === "POST") {
      // Handle file upload
      const formData = await req.formData();
      const files = formData.getAll("files") as File[];
      const metadataStr = formData.get("metadata") as string;
      
      let metadata: UploadMetadata = {};
      try {
        metadata = JSON.parse(metadataStr || "{}");
      } catch {
        metadata = {};
      }

      if (!files || files.length === 0) {
        return new Response(
          JSON.stringify({ error: true, message: "No files provided" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Create upload log
      const { data: uploadLog, error: logError } = await supabase
        .from("rag_upload_logs")
        .insert({
          user_id: user.id,
          upload_type: files.length > 1 ? "batch" : "single",
          total_files: files.length,
          status: "processing",
          started_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (logError) {
        console.error("Failed to create upload log:", logError);
      }

      const results: any[] = [];
      const errors: any[] = [];
      let processedCount = 0;

      await ensureRagBucket(supabase);

      for (const file of files) {
        try {
          // Validate file size
          if (file.size > MAX_FILE_SIZE) {
            errors.push({
              file: file.name,
              error: `File size exceeds 1GB limit`,
            });
            continue;
          }

          // Check if file type is supported
          const isSupported = Object.values(SUPPORTED_TYPES)
            .flat()
            .includes(file.type);

          if (!isSupported) {
            errors.push({
              file: file.name,
              error: `Unsupported file type: ${file.type}`,
            });
            continue;
          }

          // Generate unique file path
          const fileExt = file.name.split(".").pop() || "bin";
          const fileName = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${fileExt}`;
          const filePath = `${user.id}/${fileName}`;

          // Upload to storage
          const fileBuffer = await file.arrayBuffer();
          const { error: uploadError } = await supabase.storage
            .from("rag-documents")
            .upload(filePath, fileBuffer, {
              contentType: file.type,
              upsert: false,
            });

          if (uploadError) {
            errors.push({ file: file.name, error: uploadError.message });
            continue;
          }

          // Extract text content based on file type
          let contentText = "";
          let ocrApplied = false;
          let pagesCount = null;

          if (SUPPORTED_TYPES.text.includes(file.type)) {
            // Text-based files - handle JSON and Markdown specially with robust encoding
            let rawText = "";
            try {
              // Try reading as text first
              rawText = await file.text();
            } catch (textError) {
              console.warn(`[Text Read] Error reading file as text: ${file.name}`, textError);
              // Fallback: Read as ArrayBuffer and decode with various encodings
              try {
                const buffer = await file.arrayBuffer();
                rawText = safeDecodeText(new Uint8Array(buffer), file.name);
              } catch (bufferError) {
                console.error(`[Text Read] Failed all attempts for: ${file.name}`, bufferError);
                rawText = "";
              }
            }
            
            // Clean text from problematic characters
            rawText = sanitizeText(rawText);
            
            if (file.type === 'application/json' || file.type === 'application/ld+json' || file.name.endsWith('.json')) {
              // Parse JSON and extract meaningful content
              try {
                contentText = extractJSONContent(rawText, file.name);
              } catch (jsonError) {
                console.warn(`[JSON] Parse error, using raw text: ${file.name}`);
                contentText = rawText;
              }
            } else if (file.type === 'text/markdown' || file.type === 'text/x-markdown' || file.name.endsWith('.md')) {
              // Markdown - preserve structure with enhanced parsing
              contentText = extractMarkdownContent(rawText, file.name);
            } else {
              contentText = rawText;
            }
          } else if (SUPPORTED_TYPES.image.includes(file.type)) {
            // Images - use OCR
            const base64 = base64Encode(fileBuffer);
            contentText = await extractTextFromImage(base64, file.type);
            ocrApplied = true;
          } else if (SUPPORTED_TYPES.document.includes(file.type)) {
            // PDFs and Office documents - extract text with AI
            console.log(`Processing document: ${file.name}`);
            const docResult = await extractTextFromDocument(fileBuffer, file.type, file.name);
            contentText = docResult.text;
            pagesCount = docResult.pages;
            ocrApplied = true;
          }

      // Create document chunks
          const chunks = chunkText(contentText);
          const contentChunks = chunks.map((text, index) => ({
            index,
            text,
            size: text.length,
          }));

          // Auto-sync Neo4j JSON data to Supabase if applicable
          let syncResult = null;
          if ((file.type === 'application/json' || file.name.endsWith('.json')) && 
              (metadata.category === 'neo4j_export' || metadata.category === 'prerequisites' || 
               metadata.auto_sync === true || file.name.includes('neo4j') || file.name.includes('complete_export'))) {
            try {
              const fileText = await file.text();
              let jsonData;
              
              // Try to parse as JSON
              try {
                jsonData = JSON.parse(fileText);
              } catch (parseError) {
                // If parsing fails, try to extract JSON from markdown-like structure
                console.log('Direct JSON parse failed, trying alternative parsing...');
                // Look for JSON blocks in the text
                const jsonMatch = fileText.match(/\{[\s\S]*\}/);
                if (jsonMatch) {
                  jsonData = JSON.parse(jsonMatch[0]);
                } else {
                  throw new Error('Could not parse JSON from file');
                }
              }
              
              console.log(`Processing Neo4j export file: ${file.name} (${Object.keys(jsonData).length} top-level keys)`);
              syncResult = await syncNeo4jDataToSupabase(supabase, jsonData);
              console.log('Auto-sync result:', syncResult);
              
              // Update stats with sync result
              if (syncResult?.stats) {
                stats.courses.inserted += syncResult.stats.courses?.inserted || 0;
                stats.courses.updated += syncResult.stats.courses?.updated || 0;
              }
            } catch (syncError: any) {
              console.error('Auto-sync error:', syncError);
              fileErrors.push(`Sync error for ${file.name}: ${syncError.message}`);
            }
          }
          
          // Handle Markdown files from Neo4j exports
          if ((file.type === 'text/markdown' || file.name.endsWith('.md')) && 
              (metadata.category === 'neo4j_export' || file.name.includes('neo4j') || file.name.includes('complete_export'))) {
            try {
              const mdText = await file.text();
              // Markdown files from Neo4j exports might contain structured data
              // We'll store it for context but rely on JSON for actual sync
              console.log(`Processing Neo4j Markdown file: ${file.name} (${mdText.length} chars)`);
              // Markdown is already extracted as text above, so it will be chunked and stored
            } catch (mdError: any) {
              console.error('Markdown processing error:', mdError);
            }
          }

          // Create database record
          const { data: document, error: dbError } = await supabase
            .from("rag_documents")
            .insert({
              user_id: user.id,
              file_name: file.name,
              file_path: filePath,
              file_type: file.type,
              file_size: file.size,
              original_name: file.name,
              title: metadata.title || file.name.replace(/\.[^/.]+$/, ""),
              title_ar: metadata.title_ar,
              description: metadata.description,
              description_ar: metadata.description_ar,
              category: metadata.category || "general",
              tags: metadata.tags || [],
              status: contentText ? "completed" : "pending",
              content_text: contentText || null,
              content_chunks: contentChunks,
              chunk_count: chunks.length,
              ocr_applied: ocrApplied,
              pages_count: pagesCount,
              is_public: metadata.is_public ?? true,
              processing_completed_at: contentText ? new Date().toISOString() : null,
            })
            .select()
            .single();

          if (dbError) {
            // Clean up uploaded file
            await supabase.storage.from("rag-documents").remove([filePath]);
            errors.push({ file: file.name, error: dbError.message });
            continue;
          }

          // Store chunks in database if we have content
          if (contentText && chunks.length > 0) {
            const chunkInserts = chunks.map((text, idx) => ({
              document_id: document.id,
              chunk_index: idx,
              chunk_text: text,
              chunk_size: text.length,
              metadata: { source: file.name, page: Math.floor(idx / 3) + 1 },
            }));
            
            // Insert in batches of 50
            for (let i = 0; i < chunkInserts.length; i += 50) {
              const batch = chunkInserts.slice(i, i + 50);
              await supabase.from("rag_document_chunks").insert(batch);
            }
            
            // Trigger embedding generation asynchronously
            console.log(`[RAG Upload] Triggering embedding generation for document ${document.id}`);
            fetch(`${SUPABASE_URL}/functions/v1/generate-embeddings`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
              },
              body: JSON.stringify({ document_id: document.id }),
            }).catch(err => console.error('Failed to trigger embeddings:', err));
          }

          results.push({
            id: document.id,
            file_name: file.name,
            status: document.status,
            chunks: chunks.length,
            size: file.size,
            sync_result: syncResult,
          });

          processedCount++;
        } catch (fileError: any) {
          console.error(`Error processing file ${file.name}:`, fileError);
          // Handle common errors gracefully
          let errorMessage = "Processing failed";
          if (fileError instanceof Error) {
            errorMessage = fileError.message;
            // Specific error handling
            if (errorMessage.includes("Unicode") || errorMessage.includes("encoding")) {
              errorMessage = "Encoding error - trying alternate processing";
              // Try to salvage what we can
              try {
                const buffer = await file.arrayBuffer();
                const recoveredText = safeDecodeText(new Uint8Array(buffer), file.name);
                if (recoveredText && recoveredText.length > 0) {
                  const sanitizedText = sanitizeText(recoveredText);
                  // Try to save with salvaged content
                  const recoveredChunks = chunkText(sanitizedText);
                  const recoveredContentChunks = recoveredChunks.map((t, index) => ({
                    index,
                    text: t,
                    size: t.length,
                  }));
                  
                  const fileExt = file.name.split(".").pop() || "bin";
                  const recoveredFileName = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}.${fileExt}`;
                  const recoveredFilePath = `${user.id}/${recoveredFileName}`;
                  
                  const { error: uploadError } = await supabase.storage
                    .from("rag-documents")
                    .upload(recoveredFilePath, buffer, {
                      contentType: file.type || "text/plain",
                      upsert: false,
                    });
                  
                  if (!uploadError) {
                    const { data: recoveredDocument } = await supabase
                      .from("rag_documents")
                      .insert({
                        user_id: user.id,
                        file_name: file.name,
                        file_path: recoveredFilePath,
                        file_type: file.type || "text/plain",
                        file_size: file.size,
                        original_name: file.name,
                        title: metadata.title || file.name.replace(/\.[^/.]+$/, ""),
                        title_ar: metadata.title_ar,
                        category: metadata.category || "general",
                        status: "completed",
                        content_text: sanitizedText,
                        content_chunks: recoveredContentChunks,
                        chunk_count: recoveredChunks.length,
                        is_public: metadata.is_public ?? true,
                        processing_completed_at: new Date().toISOString(),
                      })
                      .select()
                      .single();
                    
                    if (recoveredDocument) {
                      // Store chunks
                      if (recoveredChunks.length > 0) {
                        const recoveredChunkInserts = recoveredChunks.map((t: string, idx: number) => ({
                          document_id: recoveredDocument.id,
                          chunk_index: idx,
                          chunk_text: t,
                          chunk_size: t.length,
                          metadata: { source: file.name, page: Math.floor(idx / 3) + 1 },
                        }));
                        
                        for (let i = 0; i < recoveredChunkInserts.length; i += 50) {
                          const batch = recoveredChunkInserts.slice(i, i + 50);
                          await supabase.from("rag_document_chunks").insert(batch);
                        }
                      }
                      
                      results.push({
                        id: recoveredDocument.id,
                        file_name: file.name,
                        status: "completed",
                        chunks: recoveredChunks.length,
                        size: file.size,
                        note: "Recovered from encoding error",
                      });
                      processedCount++;
                      continue; // Skip adding to errors
                    }
                  }
                }
              } catch (recoveryError) {
                console.error(`Recovery failed for ${file.name}:`, recoveryError);
              }
            }
          }
          errors.push({
            file: file.name,
            error: errorMessage,
          });
        }
      }

      // Update upload log
      if (uploadLog) {
        await supabase
          .from("rag_upload_logs")
          .update({
            processed_files: processedCount,
            failed_files: errors.length,
            status: errors.length === files.length ? "failed" : 
                    errors.length > 0 ? "partial" : "completed",
            errors: errors,
            completed_at: new Date().toISOString(),
          })
          .eq("id", uploadLog.id);
      }

      return new Response(
        JSON.stringify({
          success: true,
          message: `Processed ${processedCount} of ${files.length} files`,
          message_ar: `تمت معالجة ${processedCount} من ${files.length} ملفات`,
          results,
          errors: errors.length > 0 ? errors : undefined,
          upload_log_id: uploadLog?.id,
        }),
        { 
          status: errors.length === files.length ? 400 : 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        }
      );
    }

    // Reprocess document - delete old data and reprocess
    if (action === "reprocess" && req.method === "POST") {
      const { document_id } = await req.json();
      
      if (!document_id) {
        return new Response(
          JSON.stringify({ error: true, message: "document_id required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Get document
      const { data: document, error: docError } = await supabase
        .from("rag_documents")
        .select("file_path, file_type, file_name")
        .eq("id", document_id)
        .single();

      if (docError || !document) {
        return new Response(
          JSON.stringify({ error: true, message: "Document not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Delete old chunks and embeddings
      await supabase
        .from("rag_document_chunks")
        .delete()
        .eq("document_id", document_id);

      // Update document status
      await supabase
        .from("rag_documents")
        .update({
          status: "processing",
          processing_started_at: new Date().toISOString(),
          chunk_count: null,
          has_embeddings: false,
          error_message: null,
        })
        .eq("id", document_id);

      // Re-extract text from file
      const { data: fileData, error: fileError } = await supabase.storage
        .from("rag-documents")
        .download(document.file_path);

      if (fileError || !fileData) {
        await supabase
          .from("rag_documents")
          .update({
            status: "failed",
            error_message: "File not found in storage",
          })
          .eq("id", document_id);
        
        return new Response(
          JSON.stringify({ error: true, message: "File not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const fileBuffer = await fileData.arrayBuffer();
      
      // Re-extract with improved OCR
      let contentText = "";
      let pagesCount = null;
      
      if (SUPPORTED_TYPES.document.includes(document.file_type)) {
        const docResult = await extractTextFromDocument(fileBuffer, document.file_type, document.file_name);
        contentText = docResult.text;
        pagesCount = docResult.pages;
      } else if (SUPPORTED_TYPES.image.includes(document.file_type)) {
        const base64 = base64Encode(new Uint8Array(fileBuffer));
        contentText = await extractTextFromImage(base64, document.file_type);
      } else {
        contentText = await fileData.text();
      }

      // Re-chunk
      const chunks = chunkText(contentText);
      
      if (chunks.length > 0) {
        const chunkInserts = chunks.map((text, idx) => ({
          document_id: document_id,
          chunk_index: idx,
          chunk_text: text,
          chunk_size: text.length,
          metadata: { source: document.file_name, page: Math.floor(idx / 3) + 1 },
        }));

        // Insert in batches
        for (let i = 0; i < chunkInserts.length; i += 50) {
          const batch = chunkInserts.slice(i, i + 50);
          await supabase.from("rag_document_chunks").insert(batch);
        }

        // Update document
        await supabase
          .from("rag_documents")
          .update({
            status: "completed",
            chunk_count: chunks.length,
            pages_count: pagesCount,
            processing_completed_at: new Date().toISOString(),
            ocr_applied: SUPPORTED_TYPES.document.includes(document.file_type) || SUPPORTED_TYPES.image.includes(document.file_type),
          })
          .eq("id", document_id);

        // Trigger embedding generation
        fetch(`${SUPABASE_URL}/functions/v1/generate-embeddings`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          },
          body: JSON.stringify({ document_id: document_id }),
        }).catch(err => console.error('Failed to trigger embeddings:', err));
      }

      return new Response(
        JSON.stringify({
          success: true,
          message: "Document reprocessed successfully",
          document_id: document_id,
          chunks_count: chunks.length,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "process" && req.method === "POST") {
      // Manually trigger processing for a document
      const body = await req.json();
      const { document_id } = body;

      if (!document_id) {
        return new Response(
          JSON.stringify({ error: true, message: "Document ID required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Get document
      const { data: document, error: docError } = await supabase
        .from("rag_documents")
        .select("*")
        .eq("id", document_id)
        .single();

      if (docError || !document) {
        return new Response(
          JSON.stringify({ error: true, message: "Document not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Update status to processing
      await supabase
        .from("rag_documents")
        .update({ 
          status: "processing",
          processing_started_at: new Date().toISOString()
        })
        .eq("id", document_id);

      // Download file
      const { data: fileData, error: downloadError } = await supabase.storage
        .from("rag-documents")
        .download(document.file_path);

      if (downloadError) {
        await supabase
          .from("rag_documents")
          .update({ status: "failed", error_message: downloadError.message })
          .eq("id", document_id);
        throw downloadError;
      }

      const arrayBuffer = await fileData.arrayBuffer();
      let contentText = "";
      let pagesCount = 0;

      // Process based on file type
      if (SUPPORTED_TYPES.image.includes(document.file_type)) {
        const base64 = base64Encode(arrayBuffer);
        contentText = await extractTextFromImage(base64, document.file_type);
      } else if (SUPPORTED_TYPES.document.includes(document.file_type)) {
        const result = await extractTextFromDocument(arrayBuffer, document.file_type, document.file_name);
        contentText = result.text;
        pagesCount = result.pages;
      } else if (SUPPORTED_TYPES.text.includes(document.file_type)) {
        contentText = new TextDecoder().decode(arrayBuffer);
      }

      if (!contentText) {
        await supabase
          .from("rag_documents")
          .update({ status: "failed", error_message: "Could not extract text - AI processing unavailable or document is empty" })
          .eq("id", document_id);
        
        return new Response(
          JSON.stringify({ 
            error: true, 
            message: "Could not extract text from document. Please ensure LOVABLE_API_KEY is configured.",
            message_ar: "تعذر استخراج النص من المستند. تأكد من تكوين مفتاح API."
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const chunks = chunkText(contentText);
      const contentChunks = chunks.map((text, index) => ({
        index,
        text,
        size: text.length,
      }));

      // Delete old chunks
      await supabase
        .from("rag_document_chunks")
        .delete()
        .eq("document_id", document_id);

      // Insert new chunks
      if (chunks.length > 0) {
        const chunkInserts = chunks.map((text, idx) => ({
          document_id: document.id,
          chunk_index: idx,
          chunk_text: text,
          chunk_size: text.length,
          metadata: { source: document.file_name, page: Math.floor(idx / 3) + 1 },
        }));
        
        for (let i = 0; i < chunkInserts.length; i += 50) {
          const batch = chunkInserts.slice(i, i + 50);
          await supabase.from("rag_document_chunks").insert(batch);
        }
        
        // Trigger embedding generation
        fetch(`${SUPABASE_URL}/functions/v1/generate-embeddings`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          },
          body: JSON.stringify({ document_id: document.id }),
        }).catch(err => console.error('Failed to trigger embeddings:', err));
      }

      // Update document
      await supabase
        .from("rag_documents")
        .update({
          content_text: contentText,
          content_chunks: contentChunks,
          chunk_count: chunks.length,
          pages_count: pagesCount || null,
          status: "completed",
          ocr_applied: true,
          processing_completed_at: new Date().toISOString(),
          error_message: null,
        })
        .eq("id", document_id);

      return new Response(
        JSON.stringify({
          success: true,
          message: "Document processed successfully",
          message_ar: "تمت معالجة المستند بنجاح",
          chunks: chunks.length,
          pages: pagesCount,
          text_length: contentText.length,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "delete" && req.method === "DELETE") {
      const documentId = url.searchParams.get("id");

      if (!documentId) {
        return new Response(
          JSON.stringify({ error: true, message: "Document ID required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Get document
      const { data: document, error: fetchError } = await supabase
        .from("rag_documents")
        .select("file_path")
        .eq("id", documentId)
        .single();

      if (fetchError || !document) {
        return new Response(
          JSON.stringify({ error: true, message: "Document not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Delete from storage
      await supabase.storage.from("rag-documents").remove([document.file_path]);

      // Delete from database (cascades to chunks and queue)
      const { error: deleteError } = await supabase
        .from("rag_documents")
        .delete()
        .eq("id", documentId);

      if (deleteError) throw deleteError;

      return new Response(
        JSON.stringify({
          success: true,
          message: "Document deleted",
          message_ar: "تم حذف المستند",
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "stats" && req.method === "GET") {
      // Get document statistics
      const { data: stats, error } = await supabase
        .from("rag_documents")
        .select("status, category, file_type");

      if (error) throw error;

      const summary = {
        total: stats?.length || 0,
        by_status: {} as Record<string, number>,
        by_category: {} as Record<string, number>,
        by_type: {} as Record<string, number>,
      };

      stats?.forEach(doc => {
        summary.by_status[doc.status] = (summary.by_status[doc.status] || 0) + 1;
        summary.by_category[doc.category] = (summary.by_category[doc.category] || 0) + 1;
        
        const typeKey = doc.file_type.split("/")[1] || doc.file_type;
        summary.by_type[typeKey] = (summary.by_type[typeKey] || 0) + 1;
      });

      return new Response(
        JSON.stringify(summary),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "process-all" && req.method === "POST") {
      // Get count and process ONE document at a time to avoid timeout
      const body = await req.json().catch(() => ({}));
      const batchSize = Math.min(body.batch_size || 1, 3); // Max 3 documents per request
      
      const { data: pendingDocs, error: fetchError } = await supabase
        .from("rag_documents")
        .select("id, file_name, file_path, file_type")
        .eq("status", "pending")
        .order("created_at", { ascending: true })
        .limit(batchSize);

      if (fetchError) throw fetchError;

      // Get total pending count
      const { count: totalPending } = await supabase
        .from("rag_documents")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending");

      if (!pendingDocs || pendingDocs.length === 0) {
        return new Response(
          JSON.stringify({
            success: true,
            message: "No pending documents to process",
            message_ar: "لا توجد مستندات قيد الانتظار للمعالجة",
            processed: 0,
            failed: 0,
            remaining: 0,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      let processed = 0;
      let failed = 0;
      const results: { id: string; file_name: string; status: string; chunks?: number; error?: string }[] = [];

      for (const doc of pendingDocs) {
        try {
          console.log(`Processing: ${doc.file_name}`);
          
          // Update status to processing
          await supabase
            .from("rag_documents")
            .update({ 
              status: "processing",
              processing_started_at: new Date().toISOString()
            })
            .eq("id", doc.id);

          // Download file
          const { data: fileData, error: downloadError } = await supabase.storage
            .from("rag-documents")
            .download(doc.file_path);

          if (downloadError) {
            await supabase
              .from("rag_documents")
              .update({ status: "failed", error_message: downloadError.message })
              .eq("id", doc.id);
            failed++;
            results.push({ id: doc.id, file_name: doc.file_name, status: "failed", error: downloadError.message });
            continue;
          }

          const arrayBuffer = await fileData.arrayBuffer();
          let contentText = "";
          let pagesCount = 0;

          // Process based on file type
          if (SUPPORTED_TYPES.image.includes(doc.file_type)) {
            const base64 = base64Encode(arrayBuffer);
            contentText = await extractTextFromImage(base64, doc.file_type);
          } else if (SUPPORTED_TYPES.document.includes(doc.file_type)) {
            const result = await extractTextFromDocument(arrayBuffer, doc.file_type, doc.file_name);
            contentText = result.text;
            pagesCount = result.pages;
          } else if (SUPPORTED_TYPES.text.includes(doc.file_type)) {
            contentText = new TextDecoder().decode(arrayBuffer);
          }

          if (!contentText) {
            await supabase
              .from("rag_documents")
              .update({ status: "failed", error_message: "Could not extract text" })
              .eq("id", doc.id);
            failed++;
            results.push({ id: doc.id, file_name: doc.file_name, status: "failed", error: "Could not extract text" });
            continue;
          }

          const chunks = chunkText(contentText);
          const contentChunks = chunks.map((text, index) => ({
            index,
            text,
            size: text.length,
          }));

          // Delete old chunks if any
          await supabase
            .from("rag_document_chunks")
            .delete()
            .eq("document_id", doc.id);

          // Insert new chunks
          if (chunks.length > 0) {
            const chunkInserts = chunks.map((text, idx) => ({
              document_id: doc.id,
              chunk_index: idx,
              chunk_text: text,
              chunk_size: text.length,
              metadata: { source: doc.file_name, page: Math.floor(idx / 3) + 1 },
            }));
            
            for (let i = 0; i < chunkInserts.length; i += 50) {
              const batch = chunkInserts.slice(i, i + 50);
              await supabase.from("rag_document_chunks").insert(batch);
            }
            
            // Trigger embeddings
            fetch(`${SUPABASE_URL}/functions/v1/generate-embeddings`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
              },
              body: JSON.stringify({ document_id: doc.id }),
            }).catch(() => {});
          }

          // Update document
          await supabase
            .from("rag_documents")
            .update({
              content_text: contentText,
              content_chunks: contentChunks,
              chunk_count: chunks.length,
              pages_count: pagesCount || null,
              status: "completed",
              ocr_applied: true,
              processing_completed_at: new Date().toISOString(),
              error_message: null,
            })
            .eq("id", doc.id);

          processed++;
          results.push({ id: doc.id, file_name: doc.file_name, status: "completed", chunks: chunks.length });
          console.log(`Completed ${doc.file_name}: ${chunks.length} chunks`);
        } catch (err) {
          console.error(`Error processing ${doc.file_name}:`, err);
          await supabase
            .from("rag_documents")
            .update({ 
              status: "failed", 
              error_message: err instanceof Error ? err.message : "Processing failed" 
            })
            .eq("id", doc.id);
          failed++;
          results.push({ id: doc.id, file_name: doc.file_name, status: "failed", error: err instanceof Error ? err.message : "Unknown error" });
        }
      }

      const remaining = (totalPending || 0) - processed;

      return new Response(
        JSON.stringify({
          success: true,
          message: `Processed ${processed} document(s), ${failed} failed, ${remaining} remaining`,
          message_ar: `تمت معالجة ${processed} مستند، فشل ${failed}، متبقي ${remaining}`,
          processed,
          failed,
          remaining,
          total: totalPending || 0,
          results,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ error: true, message: "Invalid action" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("RAG Upload error:", error);
    return new Response(
      JSON.stringify({
        error: true,
        message: error instanceof Error ? error.message : "An error occurred",
        message_ar: "حدث خطأ",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
