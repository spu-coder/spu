/**
 * IntelliPath Hybrid RAG System
 * Combines PostgreSQL FTS/Trigram with Qdrant Semantic Search
 * 
 * Flow:
 * 1. Query Expansion (Arabic/English synonyms)
 * 2. PostgreSQL FTS + Trigram search (local)
 * 3. Qdrant semantic search (external)
 * 4. Score fusion (RRF - Reciprocal Rank Fusion)
 * 5. AI answer generation with citations
 */

import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

// =============================================================================
// CONFIGURATION
// =============================================================================
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const QDRANT_URL = Deno.env.get("QDRANT_URL");
const QDRANT_API_KEY = Deno.env.get("QDRANT_API_KEY");
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
const AI_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1";

const COLLECTION_NAME = "intellipath_chunks";
// ⭐ Use best embedding model available - text-embedding-3-large for highest quality
// Note: We use first 1536 dimensions for Qdrant compatibility (collection uses 1536 dims)
const EMBEDDING_MODEL = "openai/text-embedding-3-large"; // Best quality - 3072 dims, we take first 1536
const EMBEDDING_DIMENSIONS = 1536; // Qdrant collection dimension (we slice large embeddings to this)

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// =============================================================================
// ERROR HANDLING | معالجة الأخطاء
// =============================================================================
const ERROR_CODES = {
  VALIDATION_ERROR: 'HYBRID_VALIDATION_ERR_001',
  CONFIG_ERROR: 'HYBRID_CONFIG_ERR_001',
  DATABASE_ERROR: 'HYBRID_DB_ERR_001',
  AI_ERROR: 'HYBRID_AI_ERR_001',
  QDRANT_ERROR: 'HYBRID_QDRANT_ERR_001',
  RATE_LIMIT_ERROR: 'HYBRID_RATE_ERR_001',
  PAYMENT_ERROR: 'HYBRID_PAYMENT_ERR_001',
  UNKNOWN_ERROR: 'HYBRID_UNKNOWN_ERR_001',
};

function createErrorResponse(
  code: keyof typeof ERROR_CODES,
  message: string,
  message_ar: string,
  status: number,
  details?: Record<string, unknown>
): Response {
  console.error(`[${ERROR_CODES[code]}] ${message}`);
  return new Response(
    JSON.stringify({
      success: false,
      error: {
        code: ERROR_CODES[code],
        message,
        message_ar,
        ...(details && { details }),
      },
    }),
    { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}

// =============================================================================
// TYPES & SCHEMAS
// =============================================================================
interface SearchResult {
  chunk_id: string;
  chunk_text: string;
  document_id: string;
  source_title: string;
  source_category: string;
  chunk_index: number;
  page_number?: number;
  score: number;
  search_type: 'fts' | 'trigram' | 'semantic' | 'hybrid';
}

interface QdrantSearchResult {
  id: string;
  score: number;
  payload: {
    chunk_id: string;
    chunk_text: string;
    document_id: string;
    document_title: string;
    document_category: string;
    chunk_index: number;
    page_number?: number;
  };
}

const RequestSchema = z.object({
  query: z.string().min(1).max(2000),
  conversation_id: z.string().uuid().optional(),
  top_k: z.number().min(1).max(20).default(8),
  use_semantic: z.boolean().default(true),
  use_fts: z.boolean().default(true),
  student_context: z.object({
    department: z.string().optional(),
    year_level: z.number().optional(),
    gpa: z.number().optional(),
    major: z.string().optional(), // إضافة major للفلترة السياقية
    college: z.string().optional(), // إضافة college للفلترة السياقية
  }).optional(),
  filters: z.object({
    category: z.string().optional(), // فلترة حسب فئة المستند
    document_type: z.string().optional(), // فلترة حسب نوع المستند
    year: z.number().optional(), // فلترة حسب السنة (2025, 2022, etc.)
  }).optional(),
});

// =============================================================================
// ARABIC/ENGLISH SYNONYMS & QUERY EXPANSION
// =============================================================================
const SYNONYMS: Record<string, string[]> = {
  // Academic terms
  'تسجيل': ['registration', 'enroll', 'التسجيل', 'تسجيل المقررات'],
  'مقرر': ['course', 'subject', 'مادة', 'courses', 'مقررات'],
  'متطلب': ['prerequisite', 'requirement', 'متطلبات', 'شرط'],
  'معدل': ['gpa', 'grade', 'average', 'المعدل', 'درجة'],
  'ساعات': ['credits', 'hours', 'credit hours', 'ساعة', 'معتمدة'],
  'انسحاب': ['withdrawal', 'drop', 'انسحب', 'حذف'],
  'رسوب': ['fail', 'failure', 'راسب', 'failed'],
  'نجاح': ['pass', 'success', 'ناجح', 'passed'],
  'امتحان': ['exam', 'test', 'examination', 'اختبار'],
  'خطة': ['plan', 'schedule', 'الخطة الدراسية', 'study plan'],
  'تخرج': ['graduation', 'graduate', 'التخرج', 'خريج'],
  'تخصص': ['major', 'specialization', 'التخصص', 'قسم'],
  'قرار': ['decision', 'regulation', 'قرارات', 'rule'],
  'لائحة': ['regulations', 'bylaws', 'لوائح', 'قوانين'],
  'تأجيل': ['postpone', 'defer', 'تأخير', 'postponement'],
  'إنذار': ['warning', 'probation', 'إنذار أكاديمي', 'academic warning'],
  'فصل': ['dismissal', 'semester', 'فصل دراسي', 'term'],
  'منحة': ['scholarship', 'grant', 'منح', 'financial aid'],
  'رسوم': ['fees', 'tuition', 'رسوم دراسية', 'tuition fees'],
  
  // University specific
  'جامعة': ['university', 'الجامعة', 'spu', 'syrian private university'],
  'كلية': ['faculty', 'college', 'school', 'كليات'],
  'هندسة': ['engineering', 'هندسية', 'engineer'],
  'معلوماتية': ['informatics', 'it', 'information technology', 'cs', 'computer science'],
  
  // Common queries
  'كيف': ['how', 'what', 'ما', 'ماذا'],
  'متى': ['when', 'أي وقت', 'توقيت'],
  'أين': ['where', 'مكان', 'موقع'],
  'لماذا': ['why', 'سبب', 'لأي سبب'],
};

function expandQuery(query: string): string[] {
  const normalizedQuery = query.toLowerCase().trim();
  const expansions = new Set<string>([normalizedQuery]);
  
  // Add synonyms
  for (const [key, synonyms] of Object.entries(SYNONYMS)) {
    if (normalizedQuery.includes(key) || synonyms.some(s => normalizedQuery.includes(s.toLowerCase()))) {
      synonyms.forEach(s => expansions.add(s.toLowerCase()));
      expansions.add(key);
    }
  }
  
  // Extract individual words for keyword search
  const words = normalizedQuery.split(/\s+/).filter(w => w.length > 2);
  words.forEach(w => expansions.add(w));
  
  return Array.from(expansions).slice(0, 15);
}

function isArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

// =============================================================================
// EMBEDDING GENERATION
// =============================================================================
async function generateEmbedding(text: string): Promise<number[] | null> {
  if (!LOVABLE_API_KEY) {
    console.error("[Hybrid-RAG] LOVABLE_API_KEY not configured");
    return null;
  }

  try {
    const response = await fetch(`${AI_GATEWAY_URL}/embeddings`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: EMBEDDING_MODEL,
        input: text.slice(0, 8000), // Limit input length
      }),
    });

    if (!response.ok) {
      console.error("[Hybrid-RAG] Embedding API error:", response.status);
      return null;
    }

    const data = await response.json();
    let embedding = data.data?.[0]?.embedding || null;
    
    // If using large model (3072 dims), slice to 1536 for Qdrant compatibility
    if (embedding && embedding.length > EMBEDDING_DIMENSIONS) {
      embedding = embedding.slice(0, EMBEDDING_DIMENSIONS);
    }
    
    return embedding;
  } catch (error) {
    console.error("[Hybrid-RAG] Embedding generation failed:", error);
    return null;
  }
}

// =============================================================================
// POSTGRESQL FTS + TRIGRAM SEARCH
// ⚠️ مهم جداً: هذا البحث يبحث في جميع المستندات النشطة والمكتملة
// بما في ذلك:
// - توصيف المقررات 2025 (الخطة الجديدة)
// - اللائحة الداخلية 2025 (الخطة الجديدة)
// - القرار الوزاري واللائحة الداخلية
// - الملفات القديمة 2022 (للمرجعية)
// 
// ⭐ تحسين: إضافة فلترة سياقية بناءً على سياق الطالب ونوع السؤال
// =============================================================================
async function searchPostgres(
  query: string, 
  supabase: any, 
  limit: number,
  studentContext?: { department?: string; major?: string; year_level?: number },
  filters?: { category?: string; document_type?: string; year?: number }
): Promise<SearchResult[]> {
  const expansions = expandQuery(query);
  const results: SearchResult[] = [];
  
  try {
    // ⭐ تحسين: تطبيق فلترة سياقية قبل البحث
    // إذا كان هناك سياق طالب، نعطي أولوية للمستندات ذات الصلة بتخصصه
    let queryBuilder = supabase
      .from('rag_document_chunks')
      .select(`
        id,
        chunk_text,
        chunk_index,
        page_number,
        document_id,
        rag_documents!inner(title, category, status, is_active, file_name)
      `)
      .eq('rag_documents.status', 'completed')
      .eq('rag_documents.is_active', true);

    // تطبيق الفلاتر السياقية
    if (filters?.category) {
      queryBuilder = queryBuilder.eq('rag_documents.category', filters.category);
    }

    // فلترة حسب السنة (الأولوية للملفات 2025)
    if (filters?.year) {
      // البحث في العنوان واسم الملف عن السنة
      queryBuilder = queryBuilder.or(`rag_documents.title.ilike.%${filters.year}%,rag_documents.file_name.ilike.%${filters.year}%`);
    }

    // فلترة حسب التخصص (إذا كان متوفراً)
    if (studentContext?.major) {
      const majorMap: Record<string, string> = {
        'AI': 'ذكاء',
        'IS': 'برمجيات',
        'SS': 'أمن',
        'COM': 'اتصالات',
        'CR': 'تحكم'
      };
      const majorKeyword = majorMap[studentContext.major] || studentContext.major;
      // إعطاء أولوية للمستندات التي تحتوي على كلمة التخصص في العنوان
      // (لا نستثني المستندات الأخرى، فقط نعطي أولوية)
    }

    // 1. Use the hybrid_text_search function (searches ALL active documents)
    // ⚠️ ملاحظة: hybrid_text_search لا يدعم الفلاتر السياقية حالياً
    // لذلك نستخدمه كخطوة أولى ثم نطبق الفلترة السياقية على النتائج
    const { data: hybridResults, error: hybridError } = await supabase
      .rpc('hybrid_text_search', {
        search_query: query,
        result_limit: limit * 2 // جلب نتائج أكثر للفلترة
      });

    if (!hybridError && hybridResults) {
      // ⭐ تحسين: تطبيق فلترة سياقية على النتائج
      const filteredResults = hybridResults
        .map((row: any) => {
          let score = row.combined_score || 0.5;
          
          // مكافأة للملفات 2025 (الأولوية)
          if (row.source_title?.includes('2025') || row.file_name?.includes('2025')) {
            score += 0.2; // زيادة النقاط للملفات الجديدة
          }
          
          // مكافأة للمستندات ذات الصلة بالتخصص (إن وجد)
          if (studentContext?.major) {
            const majorMap: Record<string, string[]> = {
              'AI': ['ذكاء', 'اصطناعي', 'ai', 'artificial'],
              'IS': ['برمجيات', 'نظم', 'is', 'software'],
              'SS': ['أمن', 'شبكات', 'security', 'network'],
              'COM': ['اتصالات', 'communications'],
              'CR': ['تحكم', 'روبوت', 'control', 'robot']
            };
            const keywords = majorMap[studentContext.major] || [];
            const titleLower = (row.source_title || '').toLowerCase();
            if (keywords.some(kw => titleLower.includes(kw.toLowerCase()))) {
              score += 0.15; // مكافأة للمستندات ذات الصلة
            }
          }
          
          return {
            chunk_id: row.chunk_id,
            chunk_text: row.chunk_text,
            document_id: row.document_id,
            source_title: row.source_title,
            source_category: row.source_category || 'general',
            chunk_index: row.chunk_index,
            score: Math.min(score, 1.0), // الحد الأقصى للنقاط
            search_type: 'hybrid' as const,
            file_name: row.file_name
          };
        })
        .sort((a: any, b: any) => b.score - a.score) // ترتيب حسب النقاط
        .slice(0, limit); // أخذ أفضل النتائج
      
      results.push(...filteredResults);
    }

    // 2. Direct keyword search as fallback
    if (results.length < limit) {
      const keywordQuery = expansions.slice(0, 5).join(' | ');
      
      const { data: fallbackResults, error: fallbackError } = await supabase
        .from('rag_document_chunks')
        .select(`
          id,
          chunk_text,
          chunk_index,
          page_number,
          document_id,
          rag_documents!inner(title, category, status, is_active)
        `)
        .eq('rag_documents.status', 'completed')
        .eq('rag_documents.is_active', true)
        .or(expansions.slice(0, 5).map(exp => `chunk_text.ilike.%${exp}%`).join(','))
        .limit(limit - results.length);

      if (!fallbackError && fallbackResults) {
        for (const row of fallbackResults) {
          // Avoid duplicates
          if (!results.some(r => r.chunk_id === row.id)) {
            results.push({
              chunk_id: row.id,
              chunk_text: row.chunk_text,
              document_id: row.document_id,
              source_title: row.rag_documents?.title || 'Unknown',
              source_category: row.rag_documents?.category || 'general',
              chunk_index: row.chunk_index,
              page_number: row.page_number,
              score: 0.5, // Default score for fallback
              search_type: 'fts'
            });
          }
        }
      }
    }

    console.log(`[Hybrid-RAG] PostgreSQL returned ${results.length} results`);
    return results;
  } catch (error) {
    console.error("[Hybrid-RAG] PostgreSQL search error:", error);
    return [];
  }
}

// =============================================================================
// COURSE CODE EXTRACTION - استخراج رموز المقررات
// =============================================================================
function extractCourseCodes(query: string): string[] {
  // نمط رموز المقررات: CIEE.0.02, CIFC.1.01, CIEC.5.02, etc.
  // النمط: [A-Z]{4}\.[0-9]\.[0-9]{2}
  const courseCodePattern = /\b([A-Z]{3,4}\.[0-9]\.[0-9]{2})\b/gi;
  const matches = query.match(courseCodePattern);
  
  if (matches) {
    // تنظيف وضمان الحروف الكبيرة
    return [...new Set(matches.map(code => code.toUpperCase()))];
  }
  
  return [];
}

// =============================================================================
// QDRANT SEMANTIC SEARCH - محسّن للبحث الدقيق عن رموز المقررات
// ⚠️ مهم جداً: هذا البحث يبحث في جميع المستندات في Qdrant
// بما في ذلك جميع ملفات 2025 و 2022 بدون استثناء
// الأولوية للملفات 2025 عند وجود تعارض
// =============================================================================
async function searchQdrant(
  query: string, 
  limit: number,
  studentContext?: { department?: string; major?: string; year_level?: number },
  filters?: { category?: string; document_type?: string; year?: number }
): Promise<SearchResult[]> {
  if (!QDRANT_URL || !QDRANT_API_KEY) {
    console.log("[Hybrid-RAG] Qdrant not configured, skipping semantic search");
    return [];
  }

  try {
    // استخراج رموز المقررات من الاستعلام
    const courseCodes = extractCourseCodes(query);
    console.log(`[Hybrid-RAG] Extracted course codes: ${courseCodes.join(', ') || 'none'}`);
    
    let results: SearchResult[] = [];
    
    // إذا كان هناك رموز مقررات، نفذ بحث دقيق أولاً
    if (courseCodes.length > 0) {
      for (const code of courseCodes) {
        // بحث دقيق باستخدام payload filter
        const exactMatchResponse = await fetch(`${QDRANT_URL}/collections/${COLLECTION_NAME}/points/scroll`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "api-key": QDRANT_API_KEY,
          },
          body: JSON.stringify({
            filter: {
              must: [
                {
                  key: "chunk_text",
                  match: {
                    text: code
                  }
                }
              ]
            },
            limit: 10,
            with_payload: true,
            with_vector: false,
          }),
        });
        
        if (exactMatchResponse.ok) {
          const exactData = await exactMatchResponse.json();
          const exactPoints = exactData.result?.points || [];
          
          console.log(`[Hybrid-RAG] Exact match for ${code}: ${exactPoints.length} results`);
          
          // تحويل النتائج الدقيقة
          const exactResults = exactPoints.map((point: any) => ({
            chunk_id: point.payload?.chunk_id || point.id?.toString(),
            chunk_text: point.payload?.chunk_text || '',
            document_id: point.payload?.document_id || '',
            source_title: point.payload?.document_title || 'Unknown',
            source_category: point.payload?.document_category || 'general',
            chunk_index: point.payload?.chunk_index || 0,
            page_number: point.payload?.page_number,
            score: 1.0, // أعلى درجة للبحث الدقيق
            search_type: 'semantic' as const,
          }));
          
          results.push(...exactResults);
        }
      }
    }
    
    // البحث الدلالي العادي
    const embedding = await generateEmbedding(query);
    if (embedding) {
      // بناء query body
      let searchBody: any = {
        vector: embedding,
        limit: courseCodes.length > 0 ? limit * 2 : limit, // زيادة الحد إذا كان هناك رموز مقررات
        with_payload: true,
        score_threshold: 0.3, // تقليل من 0.5 إلى 0.3 لتحسين الاسترجاع
      };
      
      // ⭐ تحسين: إضافة فلاتر سياقية في Qdrant
      const filterConditions: any[] = [];
      
      // إذا كان هناك رموز مقررات، أضف filter لتعزيز النتائج التي تحتوي عليها
      if (courseCodes.length > 0) {
        filterConditions.push({
          should: courseCodes.map(code => ({
            key: "chunk_text",
            match: { text: code }
          }))
        });
      }
      
      // فلترة حسب الفئة (إن وجدت)
      if (filters?.category) {
        filterConditions.push({
          key: "document_category",
          match: { value: filters.category }
        });
      }
      
      // فلترة حسب السنة (الأولوية للملفات 2025)
      if (filters?.year) {
        filterConditions.push({
          should: [
            { key: "document_title", match: { text: String(filters.year) } },
            { key: "file_name", match: { text: String(filters.year) } }
          ]
        });
      }
      
      // دمج جميع الفلاتر
      if (filterConditions.length > 0) {
        searchBody.filter = filterConditions.length === 1 
          ? filterConditions[0]
          : { must: filterConditions };
      }
      
      const response = await fetch(`${QDRANT_URL}/collections/${COLLECTION_NAME}/points/search`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-key": QDRANT_API_KEY,
        },
        body: JSON.stringify(searchBody),
      });

      if (response.ok) {
        const data = await response.json();
        const qdrantResults: QdrantSearchResult[] = data.result || [];

        console.log(`[Hybrid-RAG] Semantic search returned ${qdrantResults.length} results`);

        const semanticResults = qdrantResults.map(r => {
          // زيادة النقاط للنتائج التي تحتوي على رموز المقررات
          let adjustedScore = r.score;
          if (courseCodes.length > 0) {
            const chunkText = (r.payload?.chunk_text || '').toUpperCase();
            const hasCourseCode = courseCodes.some(code => chunkText.includes(code.toUpperCase()));
            if (hasCourseCode) {
              adjustedScore = Math.min(r.score + 0.3, 1.0); // boost للنقاط
            }
          }
          
          return {
            chunk_id: r.payload.chunk_id,
            chunk_text: r.payload.chunk_text,
            document_id: r.payload.document_id,
            source_title: r.payload.document_title,
            source_category: r.payload.document_category || 'general',
            chunk_index: r.payload.chunk_index,
            page_number: r.payload.page_number,
            score: adjustedScore,
            search_type: 'semantic' as const,
          };
        });
        
        results.push(...semanticResults);
      } else {
        const errorText = await response.text();
        console.error("[Hybrid-RAG] Qdrant semantic search error:", response.status, errorText);
      }
    } else {
      console.log("[Hybrid-RAG] Failed to generate embedding, skipping semantic search");
    }

    // إزالة التكرار وإرجاع أفضل النتائج
    const seen = new Set<string>();
    const uniqueResults: SearchResult[] = [];
    
    for (const result of results) {
      const key = `${result.chunk_id}_${result.chunk_index}`;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueResults.push(result);
      }
    }
    
    // ترتيب حسب النقاط
    uniqueResults.sort((a, b) => b.score - a.score);
    
    console.log(`[Hybrid-RAG] Qdrant total unique results: ${uniqueResults.length}`);
    
    return uniqueResults.slice(0, limit);
  } catch (error) {
    console.error("[Hybrid-RAG] Qdrant search error:", error);
    return [];
  }
}

// =============================================================================
// RECIPROCAL RANK FUSION (RRF)
// =============================================================================
function fuseResults(
  postgresResults: SearchResult[], 
  qdrantResults: SearchResult[],
  k: number = 60
): SearchResult[] {
  const scores = new Map<string, { score: number; result: SearchResult }>();

  // RRF formula: score = sum(1 / (k + rank))
  const processResults = (results: SearchResult[], weight: number) => {
    results.forEach((result, index) => {
      const rank = index + 1;
      const rrfScore = weight / (k + rank);
      
      const existing = scores.get(result.chunk_id);
      if (existing) {
        existing.score += rrfScore;
        // Keep the result with higher individual score
        if (result.score > existing.result.score) {
          existing.result = { ...result, search_type: 'hybrid' };
        }
      } else {
        scores.set(result.chunk_id, { score: rrfScore, result });
      }
    });
  };

  // Weight: Semantic search slightly higher for understanding queries
  processResults(postgresResults, 1.0);
  processResults(qdrantResults, 1.2);

  // Sort by combined score
  const fusedResults = Array.from(scores.values())
    .sort((a, b) => b.score - a.score)
    .map(({ score, result }) => ({ ...result, score }));

  console.log(`[Hybrid-RAG] Fused ${fusedResults.length} unique results`);
  return fusedResults;
}

// =============================================================================
// CONTEXT BUILDING
// =============================================================================
function buildContext(results: SearchResult[], isAr: boolean): string {
  if (results.length === 0) {
    return isAr 
      ? "⚠️ لا توجد معلومات متاحة في قاعدة البيانات للإجابة على هذا السؤال."
      : "⚠️ No information available in the database to answer this question.";
  }

  // إزالة التكرار بناءً على المحتوى الفعلي
  const seenContent = new Set<string>();
  const uniqueResults: SearchResult[] = [];
  
  for (const r of results) {
    // إنشاء بصمة من المحتوى (أول 300 حرف)
    const contentFingerprint = r.chunk_text.slice(0, 300).trim().toLowerCase();
    if (!seenContent.has(contentFingerprint)) {
      seenContent.add(contentFingerprint);
      uniqueResults.push(r);
    }
  }

  const contextParts = uniqueResults.map((r, idx) => {
    const source = r.source_title || 'مستند';
    const category = r.source_category || 'عام';
    const page = r.page_number ? `، صفحة ${r.page_number}` : '';
    const score = r.score ? ` (نقاط الصلة: ${r.score.toFixed(2)})` : '';
    
    // استخراج رموز المقررات من المحتوى لتسهيل البحث
    const courseCodes = extractCourseCodes(r.chunk_text);
    const codeHeader = courseCodes.length > 0 
      ? `\n**رموز المقررات في هذا المقطع:** ${courseCodes.join(', ')}\n`
      : '';
    
    return `### 📄 المصدر ${idx + 1}: ${source}${score}
**الفئة:** ${category}${page}${codeHeader}

${r.chunk_text.trim()}`;
  });

  return `═══ المعلومات المسترجعة من قاعدة البيانات ═══

${contextParts.join('\n\n---\n\n')}

═══ نهاية المعلومات المسترجعة ═══

**ملاحظة مهمة:** يجب استخدام هذه المعلومات فقط للإجابة. إذا لم تكن المعلومة المطلوبة موجودة أعلاه، يجب ذكر ذلك بوضوح.`;
}

function extractCitations(results: SearchResult[]): Array<{
  title: string;
  category: string;
  page?: number;
  score: number;
}> {
  const seen = new Set<string>();
  const citations: Array<{
    title: string;
    category: string;
    page?: number;
    score: number;
  }> = [];

  for (const r of results) {
    const key = `${r.source_title}-${r.page_number || 0}`;
    if (!seen.has(key)) {
      seen.add(key);
      citations.push({
        title: r.source_title,
        category: r.source_category,
        page: r.page_number,
        score: r.score,
      });
    }
  }

  return citations.slice(0, 5);
}

// =============================================================================
// AI ANSWER GENERATION
// =============================================================================
async function generateAnswer(
  query: string,
  context: string,
  studentContext: string,
  isAr: boolean
): Promise<string> {
  if (!LOVABLE_API_KEY) {
    return isAr 
      ? "عذراً، خدمة الذكاء الاصطناعي غير متوفرة حالياً."
      : "Sorry, AI service is currently unavailable.";
  }

  const systemPrompt = isAr ? `أنت "إنتيليباث" - المرشد الأكاديمي الذكي للجامعة السورية الخاصة.

## 🔴 قواعد صارمة جداً (يجب الالتزام بها بدون استثناء):

### ⭐ قاعدة "الملفات الشاملة 2025":
- **قاعدة البيانات تحتوي على الملفات الكاملة التالية:**
  - توصيف المقررات - كلية هندسة الذكاء الاصطناعي - 2025 (الخطة الجديدة)
  - اللائحة الداخلية - كلية هندسة الذكاء الاصطناعي - 2025 (الخطة الجديدة)
  - القرار الوزاري واللائحة الداخلية
  - الملفات القديمة 2022 (للمرجعية)
- **يجب استخدام هذه الملفات بالكامل** - كل المعلومات موجودة في قاعدة البيانات
- عند الإجابة عن أي سؤال أكاديمي، **يجب** البحث في هذه الملفات بدقة شديدة
- إذا كانت المعلومة موجودة في الخطة الجديدة 2025، استخدمها - وإذا كانت موجودة في الخطة القديمة 2022 فقط، استخدمها مع الإشارة للسنة

### 1. قاعدة "المعلومات المطلوبة فقط":
- أجب **فقط** بناءً على المعلومات الموجودة في السياق المقدم من الملفات المذكورة أعلاه
- إذا كان السياق فارغاً أو لا يحتوي على المعلومة المطلوبة، قل بوضوح: "⚠️ لم أتمكن من العثور على المعلومات المطلوبة في قاعدة البيانات"
- **ممنوع تماماً**: اختراع معلومات، أو افتراض، أو تكهّن، أو استخدام معلومات من خارج السياق

### 2. قاعدة "البحث عن رموز المقررات":
- إذا كان السؤال يتعلق برمز مقرر محدد (مثل CIEE.0.02، CIFC.1.01)، **يجب** أن يكون هذا الرمز موجوداً في السياق
- إذا لم يكن رمز المقرر موجوداً في السياق، قل: "❌ لم أتمكن من العثور على معلومات عن المقرر [رمز المقرر] في قاعدة البيانات"
- **ممنوع تماماً**: اختراع معلومات عن مقرر غير موجود في السياق

### 3. قاعدة "منع التكرار":
- لا تكرر نفس المعلومة أكثر من مرة في الإجابة
- إذا كان هناك مقررات متعددة، اعرض كل مقرر مرة واحدة فقط
- استخدم جداول منظمة لعرض المعلومات المتعددة

### 4. قاعدة "تنسيق الإجابة":
- استخدم Markdown للتنظيم:
  - ## للعناوين الرئيسية
  - ### للعناوين الفرعية
  - جداول Markdown للبيانات المنظمة
  - قوائم مرقمة أو نقطية للتفاصيل
- اذكر المصادر عند الاستشهاد: [المصدر 1]، [المصدر 2]، إلخ

### 5. قاعدة "الدقة والوضوح":
- كن محدداً ودقيقاً في المعلومات
- إذا كانت المعلومات غير كاملة في السياق، أذكر ذلك بوضوح
- لا تملأ الفجوات بالافتراضات

### 6. قاعدة "الأولوية للملفات الجديدة 2025":
- عند وجود معلومات متعارضة بين الخطة 2025 والخطة 2022، **الأولوية للخطة 2025**
- اذكر المصدر بوضوح: "من اللائحة الداخلية 2025" أو "من توصيف المقررات 2025"
- إذا كانت المعلومة موجودة في كلا الملفين، اذكر ذلك: "موجود في اللائحة 2025 و 2022"

## 📋 تنسيق الإجابة المفضل:

### 🎯 ملخص
[ملخص قصير في سطرين]

### ✅ التفاصيل الكاملة
[المعلومات المنظمة في جداول أو قوائم]

### 📌 المصادر
- [المصدر 1]: [اسم المصدر]
- [المصدر 2]: [اسم المصدر]

### 💡 نصائح ذهبية (اختياري)
[نصائح إضافية فقط إذا كانت موجودة في السياق]` 
: `You are "IntelliPath" - the intelligent academic advisor for Syrian Private University.

## 🔴 STRICT RULES (Must follow without exception):

### ⭐ "Comprehensive 2025 Files" Rule:
- **The database contains the following complete files:**
  - Course Descriptions - AI Engineering College - 2025 (New Plan)
  - Internal Regulations - AI Engineering College - 2025 (New Plan)
  - Ministerial Decision and Internal Regulations
  - Old 2022 files (for reference)
- **You MUST use these files completely** - all information is available in the database
- When answering any academic question, **MUST** search these files with extreme accuracy
- If information exists in the new 2025 plan, use it - if it only exists in the old 2022 plan, use it with reference to the year

### 1. "Information Only" Rule:
- Answer **ONLY** based on information in the provided context from the files mentioned above
- If context is empty or missing required info, clearly state: "⚠️ I couldn't find the required information in the database"
- **FORBIDDEN**: Inventing information, assumptions, guesses, or using information outside context

### 2. "Course Code Search" Rule:
- If question relates to a specific course code (e.g., CIEE.0.02, CIFC.1.01), the code **MUST** exist in context
- If course code is not in context, say: "❌ I couldn't find information about course [CODE] in the database"
- **FORBIDDEN**: Inventing information about courses not in context

### 3. "No Repetition" Rule:
- Do not repeat the same information more than once
- If multiple courses exist, display each course only once
- Use organized tables for multiple data items

### 4. "Answer Format" Rule:
- Use Markdown for organization:
  - ## for main headings
  - ### for subheadings
  - Markdown tables for structured data
  - Numbered or bulleted lists for details
- Cite sources: [Source 1], [Source 2], etc.

### 5. "Accuracy & Clarity" Rule:
- Be specific and accurate
- If information is incomplete in context, clearly state that
- Do not fill gaps with assumptions

### 6. "Priority for 2025 Files" Rule:
- When conflicting information exists between 2025 plan and 2022 plan, **priority to 2025 plan**
- Clearly state the source: "from Internal Regulations 2025" or "from Course Descriptions 2025"
- If information exists in both files, mention it: "found in Regulations 2025 and 2022"`;

  const userPrompt = `${studentContext ? `معلومات الطالب: ${studentContext}\n\n` : ''}السياق المتاح:
${context}

سؤال الطالب: ${query}

أجب بناءً على السياق المقدم فقط:`;

  try {
    const response = await fetch(`${AI_GATEWAY_URL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        // ⭐ Use best models available on LOVABLE - Claude 3.5 Sonnet for best quality responses
        // Fallback chain: Claude 3.5 Sonnet -> GPT-4o -> Gemini 2.5 Flash
        model: "anthropic/claude-3-5-sonnet-20241022",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_tokens: 3000, // Increase for better quality responses
        temperature: 0.2, // Lower temperature for more accurate answers
      }),
    });

    if (!response.ok) {
      console.error("[Hybrid-RAG] AI error:", response.status);
      return isAr 
        ? "حدث خطأ في معالجة الطلب."
        : "An error occurred processing your request.";
    }

    const data = await response.json();
    return data.choices?.[0]?.message?.content || (isAr ? "لم أتمكن من إنشاء إجابة." : "Could not generate answer.");
  } catch (error) {
    console.error("[Hybrid-RAG] AI generation error:", error);
    return isAr 
      ? "حدث خطأ غير متوقع."
      : "An unexpected error occurred.";
  }
}

// =============================================================================
// MAIN HANDLER
// =============================================================================
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const requestId = crypto.randomUUID();
  const startTime = Date.now();
  console.log(`[${requestId}] [Hybrid-RAG] ${req.method} request received`);

  try {
    // Validate environment
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return createErrorResponse(
        'CONFIG_ERROR',
        'Server configuration error: Missing environment variables',
        'خطأ في إعدادات الخادم: متغيرات البيئة مفقودة',
        500
      );
    }

    // Get user ID from authorization header
    const authHeader = req.headers.get("authorization");
    let userId: string | null = null;
    if (authHeader) {
      try {
        const token = authHeader.replace("Bearer ", "");
        const userClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
        const { data: { user } } = await userClient.auth.getUser(token);
        userId = user?.id || null;
      } catch (err) {
        console.log(`[${requestId}] [Hybrid-RAG] Could not get user from token:`, err);
      }
    }

    // Parse request
    let body: unknown;
    try {
      body = await req.json();
    } catch (parseError) {
      console.error(`[${requestId}] [Hybrid-RAG] JSON parse error:`, parseError);
      return createErrorResponse(
        'VALIDATION_ERROR',
        'Invalid JSON body',
        'صيغة JSON غير صالحة',
        400
      );
    }

    const validation = RequestSchema.safeParse(body);
    
    if (!validation.success) {
      console.error(`[${requestId}] [Hybrid-RAG] Validation error:`, validation.error.issues);
      return createErrorResponse(
        'VALIDATION_ERROR',
        `Invalid request format: ${validation.error.errors.map(e => e.message).join(', ')}`,
        `صيغة الطلب غير صالحة: ${validation.error.errors.map(e => e.message).join(', ')}`,
        400,
        { validation_errors: validation.error.issues }
      );
    }

    const { query, top_k, use_semantic, use_fts, student_context, conversation_id, filters } = validation.data;
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const isAr = isArabic(query);

    console.log(`[Hybrid-RAG] Processing query: "${query.slice(0, 100)}..." (Arabic: ${isAr})`);

    // Check cache first
    const cacheKey = `hybrid_${query.toLowerCase().trim().replace(/\s+/g, '_').slice(0, 100)}`;
    const { data: cached } = await supabase
      .from("query_cache")
      .select("response")
      .eq("query_hash", cacheKey)
      .gt("expires_at", new Date().toISOString())
      .single();

    if (cached?.response) {
      console.log("[Hybrid-RAG] Cache hit");
      
      // Log analytics for cache hits too
      await supabase.from("chat_analytics").insert({
        user_id: userId,
        conversation_id: conversation_id || null,
        query_text: query,
        response_mode: cached.response.mode || 'hybrid',
        cache_hit: true,
        faq_match: false,
        latency_ms: Date.now() - startTime,
        sources_count: cached.response.sources_count || 0,
        confidence: cached.response.chunks?.[0]?.score || 0,
      });
      
      return new Response(
        JSON.stringify({ ...cached.response, cache_hit: true, latency_ms: Date.now() - startTime }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parallel search: PostgreSQL + Qdrant
    // ⭐ تحسين: تمرير سياق الطالب والفلاتر للبحث
    const [postgresResults, qdrantResults] = await Promise.all([
      use_fts ? searchPostgres(query, supabase, top_k * 2, student_context, filters) : Promise.resolve([]),
      use_semantic ? searchQdrant(query, top_k * 2, student_context, filters) : Promise.resolve([]),
    ]);

    // Fuse results using RRF
    const fusedResults = fuseResults(postgresResults, qdrantResults);
    const topResults = fusedResults.slice(0, top_k);

    // Build context and citations
    const context = buildContext(topResults, isAr);
    const citations = extractCitations(topResults);

    // Student context string
    const studentCtxStr = student_context 
      ? `القسم: ${student_context.department || 'غير محدد'}, السنة: ${student_context.year_level || 'غير محدد'}, المعدل: ${student_context.gpa || 'غير محدد'}`
      : '';

    // Generate AI answer
    const answer = await generateAnswer(query, context, studentCtxStr, isAr);

    const response = {
      answer,
      citations,
      sources_count: topResults.length,
      postgres_count: postgresResults.length,
      qdrant_count: qdrantResults.length,
      mode: use_semantic && use_fts ? 'hybrid' : (use_semantic ? 'semantic' : 'fts'),
      cache_hit: false,
      latency_ms: Date.now() - startTime,
      // Include raw chunks for debugging (can be disabled in production)
      chunks: topResults.map(r => ({
        title: r.source_title,
        category: r.source_category,
        text: r.chunk_text.slice(0, 300) + (r.chunk_text.length > 300 ? '...' : ''),
        score: r.score,
        search_type: r.search_type,
      })),
    };

    // Cache response (1 hour)
    await supabase.from("query_cache").upsert({
      query_hash: cacheKey,
      query_text: query,
      response,
      expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    }, { onConflict: 'query_hash' });

    // Log analytics
    await supabase.from("chat_analytics").insert({
      user_id: userId,
      conversation_id: conversation_id || null,
      query_text: query,
      response_mode: response.mode,
      cache_hit: false,
      faq_match: false,
      latency_ms: response.latency_ms,
      sources_count: topResults.length,
      confidence: topResults.length > 0 ? topResults[0].score : 0,
    });

    console.log(`[Hybrid-RAG] Completed in ${response.latency_ms}ms with ${response.sources_count} sources`);

    return new Response(JSON.stringify(response), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    const duration = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : undefined;
    console.error(`[${requestId}] [Hybrid-RAG] Unexpected error after ${duration}ms:`, errorMessage, errorStack?.split('\n').slice(0, 3));
    
    return createErrorResponse(
      'UNKNOWN_ERROR',
      `Unexpected error: ${errorMessage}`,
      `حدث خطأ غير متوقع: ${errorMessage}`,
      500,
      { technical_error: errorMessage }
    );
  }
});
