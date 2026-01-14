/**
 * Unified Knowledge Query - Enhanced RAG Search
 * 
 * يبحث في جميع مصادر المعرفة:
 * 1. RAG Documents (المستندات المرفوعة - بحث نصي مباشر)
 * 2. Courses (المقررات الدراسية)
 * 3. FAQs (الأسئلة الشائعة)
 * 4. Majors/Graph (بيانات التخصصات)
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface KnowledgeSource {
  type: 'rag' | 'graph' | 'course' | 'faq';
  content: string;
  title?: string;
  metadata?: Record<string, any>;
  score?: number;
}

interface UnifiedQueryRequest {
  query: string;
  sources?: ('rag' | 'graph' | 'course' | 'faq')[];
  top_k?: number;
  filters?: {
    department?: string;
    major?: string;
    year_level?: number;
    category?: string;
  };
}

// =============================================================================
// KEYWORD EXTRACTION & EXPANSION - محسّن للغة العربية
// =============================================================================

// كلمات التوقف العربية والإنجليزية
const STOP_WORDS = new Set([
  // العربية
  'ما', 'هو', 'هي', 'من', 'في', 'على', 'إلى', 'عن', 'هل', 'كيف', 'أين', 'متى', 'لماذا',
  'أريد', 'أبغى', 'بدي', 'عايز', 'محتاج', 'لو', 'سمحت', 'فضلك', 'يا', 'و', 'أو', 'ان', 'أن',
  'التي', 'الذي', 'هذا', 'هذه', 'ذلك', 'تلك', 'كل', 'بعض', 'أي', 'لا', 'نعم', 'لكن', 'مع',
  // الإنجليزية
  'the', 'is', 'are', 'what', 'how', 'where', 'when', 'why', 'can', 'do', 'does',
  'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by'
]);

// مرادفات وتوسيعات للمصطلحات الأكاديمية - موسّعة بشكل كبير
const TERM_EXPANSIONS: Record<string, string[]> = {
  // الامتحانات والتقييم
  'امتحان': ['امتحانات', 'اختبار', 'اختبارات', 'تعليمات', 'نظام', 'قواعد', 'فحص', 'تقييم'],
  'تعليمات': ['قواعد', 'لوائح', 'أنظمة', 'قرارات', 'نظام', 'قانون', 'شروط', 'ضوابط', 'تنظيم'],
  'امتحانات': ['امتحان', 'اختبارات', 'تعليمات', 'قواعد', 'نظام'],
  'قرار': ['قرارات', 'تعميم', 'لائحة', 'نظام', 'مادة', 'بند', 'حكم'],
  'مادة': ['مواد', 'مقرر', 'مقررات', 'قانون', 'بند', 'فقرة'],
  'غياب': ['غيابات', 'حضور', 'حرمان', 'دوام', 'انقطاع'],
  'حرمان': ['غياب', 'منع', 'حضور', 'فصل', 'طرد'],
  'رسوب': ['راسب', 'فشل', 'إعادة', 'راسبين', 'سقوط'],
  'نجاح': ['ناجح', 'تخرج', 'اجتياز', 'ناجحين', 'عبور'],
  'درجة': ['درجات', 'علامة', 'علامات', 'نتيجة', 'معدل', 'تقدير'],
  'معدل': ['معدلات', 'درجة', 'درجات', 'تراكمي', 'gpa', 'متوسط'],
  'مقرر': ['مقررات', 'مادة', 'مواد', 'كورس', 'منهج', 'مساق'],
  'تخصص': ['تخصصات', 'قسم', 'أقسام', 'شعبة', 'فرع', 'اختصاص'],
  'خطة': ['خطط', 'برنامج', 'منهج', 'دراسية', 'هيكلية'],
  'لائحة': ['لوائح', 'نظام', 'قانون', 'تعليمات', 'داخلية', 'قواعد'],
  'داخلية': ['لائحة', 'نظام', 'قانون', 'داخلي'],
  'طالب': ['طلاب', 'طالبة', 'طالبات', 'دارس', 'الطلاب', 'متعلم'],
  'متطلب': ['متطلبات', 'شرط', 'شروط', 'سابق', 'متطلبات سابقة', 'لازم'],
  'غش': ['غشاش', 'تزوير', 'انتحال', 'تحايل', 'احتيال'],
  'اعتراض': ['اعتراضات', 'طعن', 'تظلم', 'شكوى', 'استئناف'],
  'تأجيل': ['تأخير', 'انسحاب', 'تجميد', 'انقطاع', 'إرجاء'],
  'تحويل': ['نقل', 'انتقال', 'تغيير', 'تبديل'],
  'تخرج': ['تخريج', 'graduation', 'شهادة', 'متطلبات التخرج', 'إنهاء'],
  'مشروع': ['مشاريع', 'بحث', 'تخرج', 'project', 'رسالة'],
  'ساعات': ['ساعة', 'معتمدة', 'credits', 'وحدات', 'معتمد'],
  // التخصصات والمجالات
  'برمجة': ['programming', 'برنامج', 'كود', 'code', 'بايثون', 'جافا'],
  'ذكاء': ['ذكاء صنعي', 'ai', 'artificial', 'intelligence', 'اصطناعي'],
  'اتصالات': ['communications', 'شبكات', 'networks', 'اتصال'],
  'أمن': ['security', 'حماية', 'شبكات', 'سيبراني', 'cybersecurity'],
  'روبوت': ['robot', 'تحكم', 'control', 'آلي', 'robotics'],
  'بيانات': ['data', 'database', 'قواعد بيانات', 'معلومات', 'تخزين'],
  // الإجراءات والعمليات
  'تسجيل': ['التسجيل', 'سجل', 'تسجيلات', 'قبول'],
  'سحب': ['انسحاب', 'حذف', 'إلغاء', 'withdrawal'],
  'إضافة': ['اضافة', 'add', 'زيادة', 'تحميل'],
  'فصل': ['فصول', 'semester', 'ترم', 'دراسي'],
  'عام': ['سنة', 'عام دراسي', 'أكاديمي', 'دراسية'],
};

function extractKeywords(query: string): string[] {
  // تنظيف وتقسيم
  const words = query
    .replace(/[^\u0600-\u06FF\u0750-\u077Fa-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .map(w => w.trim().toLowerCase())
    .filter(w => w.length > 1 && !STOP_WORDS.has(w));
  
  // إزالة التكرار
  const unique = [...new Set(words)];
  
  // توسيع المصطلحات - أكثر شمولية
  const expanded: string[] = [...unique];
  for (const word of unique) {
    for (const [term, synonyms] of Object.entries(TERM_EXPANSIONS)) {
      // مطابقة أكثر مرونة
      if (word.includes(term) || term.includes(word) || word === term) {
        expanded.push(term); // أضف المصطلح الأصلي
        expanded.push(...synonyms); // أضف جميع المرادفات
      }
    }
  }
  
  // إزالة التكرار والحد الأقصى
  return [...new Set(expanded)].slice(0, 30); // رفع الحد إلى 30 كلمة
}

// =============================================================================
// DIRECT RAG DOCUMENT SEARCH - بحث مباشر في المستندات
// =============================================================================
async function searchRAGDocuments(
  supabase: any,
  query: string,
  keywords: string[],
  topK: number,
  filters?: { category?: string }
): Promise<KnowledgeSource[]> {
  console.log("[RAG-Search] Searching with keywords:", keywords.slice(0, 10));
  
  try {
    // استراتيجية 1: البحث بالكلمات المفتاحية الفردية
    let queryBuilder = supabase
      .from('rag_document_chunks')
      .select(`
        id,
        chunk_text,
        chunk_index,
        metadata,
        document_id,
        rag_documents!inner (
          id, title, title_ar, category, file_name, status, is_active
        )
      `)
      .eq('rag_documents.status', 'completed')
      .eq('rag_documents.is_active', true);
    
    // تطبيق فلتر الفئة
    if (filters?.category) {
      queryBuilder = queryBuilder.eq('rag_documents.category', filters.category);
    }
    
    // بناء شروط البحث - استخدم أهم الكلمات فقط
    const searchKeywords = keywords.slice(0, 8);
    if (searchKeywords.length > 0) {
      const searchConditions = searchKeywords
        .map(k => `chunk_text.ilike.%${k}%`)
        .join(',');
      queryBuilder = queryBuilder.or(searchConditions);
    }
    
    // جلب نتائج أكثر للتصفية
    const { data: chunks, error } = await queryBuilder.limit(topK * 8);
    
    if (error) {
      console.error("[RAG-Search] Query error:", error);
      // استراتيجية احتياطية: جلب كل المستندات والبحث يدوياً
      return await fallbackRAGSearch(supabase, query, keywords, topK, filters);
    }
    
    if (!chunks || chunks.length === 0) {
      console.log("[RAG-Search] No chunks found, trying fallback");
      return await fallbackRAGSearch(supabase, query, keywords, topK, filters);
    }
    
    console.log(`[RAG-Search] Found ${chunks.length} raw chunks`);
    
    // تسجيل نقاط محسّن
    const queryLower = query.toLowerCase();
    const queryWords = queryLower.split(/\s+/).filter(w => w.length > 2);
    
    const scoredChunks = chunks.map((chunk: any) => {
      const text = (chunk.chunk_text || '').toLowerCase();
      let score = 0;
      
      // مطابقة العبارة الكاملة (أعلى درجة)
      if (text.includes(queryLower)) {
        score += 15;
      }
      
      // مطابقة كلمات السؤال الأصلية
      for (const word of queryWords) {
        if (text.includes(word)) {
          score += 3;
        }
      }
      
      // مطابقة الكلمات المفتاحية الموسّعة
      for (const keyword of keywords) {
        const keywordLower = keyword.toLowerCase();
        if (text.includes(keywordLower)) {
          score += 2;
          // عد التكرارات (حد أقصى 5 نقاط)
          const regex = new RegExp(keywordLower, 'gi');
          const matches = text.match(regex);
          if (matches) {
            score += Math.min(matches.length * 0.3, 5);
          }
        }
      }
      
      // مكافأة لطول المحتوى المفيد
      if (text.length > 200 && text.length < 2000) {
        score += 2;
      }
      
      // مكافأة للفئات ذات الصلة
      const category = (chunk.rag_documents?.category || '').toLowerCase();
      const title = (chunk.rag_documents?.title || '').toLowerCase();
      const fileName = (chunk.rag_documents?.file_name || '').toLowerCase();
      
      // مكافأة إضافية للملفات الجديدة 2025
      if (title.includes('2025') || fileName.includes('2025') || title.includes('الحديثة')) {
        score += 5; // أولوية عالية للملفات 2025
      }
      
      // مكافأة للفئات ذات الصلة
      if (category.includes('regulation') || category.includes('academic') ||
          title.includes('لائحة') || title.includes('قرار') || title.includes('تعليمات') ||
          title.includes('توصيف') || title.includes('مقرر')) {
        score += 3;
      }
      
      // مكافأة خاصة لتوصيف المقررات واللائحة الداخلية 2025
      if ((title.includes('توصيف') || title.includes('لائحة')) && 
          (title.includes('2025') || fileName.includes('2025'))) {
        score += 4; // مكافأة إضافية للملفات الشاملة 2025
      }
      
      return {
        type: 'rag' as const,
        content: chunk.chunk_text,
        title: chunk.rag_documents?.title_ar || chunk.rag_documents?.title || 'مستند أكاديمي',
        metadata: {
          document_id: chunk.document_id,
          chunk_index: chunk.chunk_index,
          file_name: chunk.rag_documents?.file_name,
          category: chunk.rag_documents?.category,
        },
        score,
      };
    });
    
    // فلترة وترتيب وإرجاع أفضل النتائج
    const results = scoredChunks
      .filter((c: any) => c.score > 0)
      .sort((a: any, b: any) => b.score - a.score)
      .slice(0, topK);
    
    console.log(`[RAG-Search] Returning ${results.length} scored results`);
    return results;
    
  } catch (error) {
    console.error("[RAG-Search] Exception:", error);
    return await fallbackRAGSearch(supabase, query, keywords, topK, filters);
  }
}

// بحث احتياطي محسّن - جلب كل المستندات والبحث يدوياً بذكاء
async function fallbackRAGSearch(
  supabase: any,
  query: string,
  keywords: string[],
  topK: number,
  filters?: { category?: string }
): Promise<KnowledgeSource[]> {
  console.log("[RAG-Fallback] Starting enhanced fallback search with query:", query);
  console.log("[RAG-Fallback] Keywords:", keywords);
  
  try {
    // جلب جميع المقاطع من المستندات النشطة
    const { data: allChunks, error } = await supabase
      .from('rag_document_chunks')
      .select(`
        id,
        chunk_text,
        chunk_index,
        document_id,
        rag_documents!inner (
          id, title, title_ar, category, file_name, status, is_active
        )
      `)
      .eq('rag_documents.status', 'completed')
      .eq('rag_documents.is_active', true)
      .limit(1000);
    
    if (error || !allChunks) {
      console.error("[RAG-Fallback] Error fetching chunks:", error);
      return [];
    }
    
    console.log(`[RAG-Fallback] Loaded ${allChunks.length} chunks for scoring`);
    
    const queryLower = query.toLowerCase();
    const queryWords = queryLower.split(/\s+/).filter(w => w.length > 2);
    const results: KnowledgeSource[] = [];
    
    for (const chunk of allChunks) {
      const text = (chunk.chunk_text || '').toLowerCase();
      const title = (chunk.rag_documents?.title || '').toLowerCase();
      const titleAr = (chunk.rag_documents?.title_ar || '').toLowerCase();
      const category = (chunk.rag_documents?.category || '').toLowerCase();
      let score = 0;
      
      // 1. مطابقة العبارة الكاملة (أعلى درجة)
      if (text.includes(queryLower)) {
        score += 20;
      }
      
      // 2. مطابقة كلمات السؤال الأصلية
      for (const word of queryWords) {
        if (text.includes(word)) {
          score += 4;
          // عد التكرارات
          const regex = new RegExp(word, 'gi');
          const matches = text.match(regex);
          if (matches && matches.length > 1) {
            score += Math.min(matches.length * 0.5, 3);
          }
        }
      }
      
      // 3. مطابقة الكلمات المفتاحية الموسّعة
      for (const keyword of keywords) {
        const keywordLower = keyword.toLowerCase();
        if (text.includes(keywordLower)) {
          score += 2;
        }
        // مطابقة في العنوان (أهم)
        if (title.includes(keywordLower) || titleAr.includes(keywordLower)) {
          score += 5;
        }
      }
      
      // 4. مكافأة للفئات ذات الصلة
      if (category.includes('regulation') || category.includes('academic') ||
          title.includes('لائحة') || title.includes('قرار') || 
          title.includes('تعليمات') || titleAr.includes('لائحة') ||
          titleAr.includes('قرار') || titleAr.includes('تعليمات')) {
        score += 4;
      }
      
      // 5. مكافأة لـ اللائحة الداخلية (مستند مهم جداً)
      if (title.includes('لائحة داخلية') || titleAr.includes('لائحة داخلية') ||
          title.includes('اللائحة الداخلية') || chunk.rag_documents?.file_name?.includes('اللائحة')) {
        score += 6;
      }
      
      // 6. مكافأة للمحتوى المناسب الطول
      if (text.length > 100 && text.length < 3000) {
        score += 1;
      }
      
      if (score > 0) {
        results.push({
          type: 'rag',
          content: chunk.chunk_text,
          title: chunk.rag_documents?.title_ar || chunk.rag_documents?.title || 'مستند أكاديمي',
          metadata: {
            document_id: chunk.document_id,
            chunk_index: chunk.chunk_index,
            file_name: chunk.rag_documents?.file_name,
            category: chunk.rag_documents?.category,
          },
          score,
        });
      }
    }
    
    // ترتيب وإرجاع أفضل النتائج
    const sorted = results
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, topK * 2); // نأخذ ضعف المطلوب للتنويع
    
    console.log(`[RAG-Fallback] Found ${results.length} matching, returning top ${sorted.length}`);
    
    // إذا لم نجد شيء، نعيد أي مستندات من فئة regulations
    if (sorted.length === 0 && !filters?.category) {
      console.log("[RAG-Fallback] No matches, returning regulations documents");
      const regulationsChunks = allChunks
        .filter((c: any) => c.rag_documents?.category === 'regulations' || 
                           c.rag_documents?.category === 'academic_plan')
        .slice(0, topK);
      
      return regulationsChunks.map((chunk: any) => ({
        type: 'rag' as const,
        content: chunk.chunk_text,
        title: chunk.rag_documents?.title_ar || chunk.rag_documents?.title || 'مستند',
        metadata: {
          document_id: chunk.document_id,
          file_name: chunk.rag_documents?.file_name,
          category: chunk.rag_documents?.category,
        },
        score: 1,
      }));
    }
    
    return sorted.slice(0, topK);
      
  } catch (error) {
    console.error("[RAG-Fallback] Exception:", error);
    return [];
  }
}

// =============================================================================
// COURSE CODE EXTRACTION - استخراج رموز المقررات
// =============================================================================
function extractCourseCodes(query: string): string[] {
  // نمط رموز المقررات: CIEE.0.02, CIFC.1.01, CIEC.5.02, etc.
  const courseCodePattern = /\b([A-Z]{3,4}\.[0-9]\.[0-9]{2})\b/gi;
  const matches = query.match(courseCodePattern);
  
  if (matches) {
    return [...new Set(matches.map(code => code.toUpperCase()))];
  }
  
  return [];
}

// =============================================================================
// COURSE SEARCH - البحث في المقررات (محسّن للبحث الدقيق عن رموز المقررات)
// =============================================================================
async function searchCourses(
  supabase: any,
  query: string,
  keywords: string[],
  topK: number,
  filters?: { department?: string; year_level?: number; major?: string }
): Promise<KnowledgeSource[]> {
  try {
    // استخراج رموز المقررات من الاستعلام
    const courseCodes = extractCourseCodes(query);
    
    let queryBuilder = supabase
      .from('courses')
      .select(`
        id, code, name, name_ar, credits, year_level, department,
        description, description_ar, hours_theory, hours_lab,
        objectives_en, objectives_ar
      `)
      .eq('is_active', true);
    
    // إذا كان هناك رموز مقررات، ابحث عنها أولاً بدقة
    if (courseCodes.length > 0) {
      // بحث دقيق عن رموز المقررات (الأولوية)
      const exactCodeConditions = courseCodes.map(code => `code.eq.${code}`).join(',');
      
      // إذا كان هناك keywords أيضاً، ندمج البحثين
      if (keywords.length > 0) {
        const searchConditions = keywords.map(k => 
          `name.ilike.%${k}%,name_ar.ilike.%${k}%,code.ilike.%${k}%,description.ilike.%${k}%,description_ar.ilike.%${k}%`
        ).join(',');
        queryBuilder = queryBuilder.or(`${exactCodeConditions},${searchConditions}`);
      } else {
        queryBuilder = queryBuilder.or(exactCodeConditions);
      }
      
      console.log(`[Course-Search] Searching for exact course codes: ${courseCodes.join(', ')}`);
    } else if (keywords.length > 0) {
      // بحث نصي فقط بالكلمات المفتاحية
      const searchConditions = keywords.map(k => 
        `name.ilike.%${k}%,name_ar.ilike.%${k}%,code.ilike.%${k}%,description.ilike.%${k}%,description_ar.ilike.%${k}%`
      ).join(',');
      queryBuilder = queryBuilder.or(searchConditions);
    }
    
    // تطبيق الفلاتر
    if (filters?.department) {
      queryBuilder = queryBuilder.eq('department', filters.department);
    }
    if (filters?.year_level) {
      queryBuilder = queryBuilder.eq('year_level', filters.year_level);
    }
    
    const { data: courses, error } = await queryBuilder.limit(topK * 2); // زيادة الحد للحصول على نتائج أكثر
    
    if (error) {
      console.error("[Course-Search] Error:", error);
      return [];
    }
    
    // جلب المتطلبات السابقة
    const courseIds = (courses || []).map((c: any) => c.id);
    let prereqMap: Record<string, any[]> = {};
    
    if (courseIds.length > 0) {
      const { data: prereqs } = await supabase
        .from('course_prerequisites')
        .select(`
          course_id,
          prerequisite:courses!course_prerequisites_prerequisite_id_fkey(
            code, name, name_ar
          )
        `)
        .in('course_id', courseIds);
      
      if (prereqs) {
        for (const p of prereqs) {
          if (!prereqMap[p.course_id]) prereqMap[p.course_id] = [];
          prereqMap[p.course_id].push(p.prerequisite);
        }
      }
    }
    
    return (courses || []).map((course: any) => {
      const prereqs = prereqMap[course.id] || [];
      const prereqText = prereqs.length > 0 
        ? `\nالمتطلبات السابقة: ${prereqs.map((p: any) => `${p.code} (${p.name_ar || p.name})`).join('، ')}`
        : '';
      
      return {
        type: 'course' as const,
        content: `رمز المقرر: ${course.code}
اسم المقرر: ${course.name_ar || course.name}
الوصف: ${course.description_ar || course.description || 'غير متوفر'}
الأهداف: ${course.objectives_ar || course.objectives_en || 'غير متوفر'}
الساعات المعتمدة: ${course.credits}
السنة الدراسية: ${course.year_level}
ساعات نظري: ${course.hours_theory || 0}، ساعات عملي: ${course.hours_lab || 0}${prereqText}`,
        title: `${course.code}: ${course.name_ar || course.name}`,
        metadata: {
          course_id: course.id,
          code: course.code,
          credits: course.credits,
          year_level: course.year_level,
          prerequisites: prereqs,
        },
        score: 2,
      };
    });
    
  } catch (error) {
    console.error("[Course-Search] Exception:", error);
    return [];
  }
}

// =============================================================================
// FAQ SEARCH - البحث في الأسئلة الشائعة
// =============================================================================
async function searchFAQs(
  supabase: any,
  query: string,
  keywords: string[],
  topK: number
): Promise<KnowledgeSource[]> {
  try {
    const { data: faqs, error } = await supabase
      .from('faqs')
      .select('*')
      .eq('is_active', true)
      .order('priority', { ascending: false });
    
    if (error || !faqs || faqs.length === 0) {
      console.log("[FAQ-Search] No FAQs found or error:", error);
      return [];
    }
    
    // تسجيل نقاط بناءً على مطابقة الكلمات
    const scoredFaqs = faqs.map((faq: any) => {
      let score = 0;
      const questionText = `${faq.question || ''} ${faq.question_ar || ''} ${(faq.keywords || []).join(' ')}`.toLowerCase();
      
      for (const keyword of keywords) {
        if (questionText.includes(keyword)) {
          score += 1;
        }
        if (faq.keywords?.some((k: string) => k.toLowerCase().includes(keyword))) {
          score += 2;
        }
      }
      
      return {
        type: 'faq' as const,
        content: `السؤال: ${faq.question_ar || faq.question}\nالجواب: ${faq.answer_ar || faq.answer}`,
        title: faq.question_ar || faq.question,
        metadata: {
          faq_id: faq.id,
          category: faq.category,
          keywords: faq.keywords,
        },
        score,
      };
    });
    
    return scoredFaqs
      .filter((f: any) => f.score > 0)
      .sort((a: any, b: any) => b.score - a.score)
      .slice(0, topK);
    
  } catch (error) {
    console.error("[FAQ-Search] Exception:", error);
    return [];
  }
}

// =============================================================================
// MAJORS/GRAPH SEARCH - البحث في التخصصات
// =============================================================================
async function searchMajors(
  supabase: any,
  keywords: string[]
): Promise<KnowledgeSource[]> {
  try {
    const { data: majors, error } = await supabase
      .from('majors')
      .select('id, name, name_en, description, total_credits, duration_years');
    
    if (error || !majors) {
      return [];
    }
    
    const results: KnowledgeSource[] = [];
    
    for (const major of majors) {
      const matchScore = keywords.some(k => 
        major.name?.toLowerCase().includes(k) ||
        major.name_en?.toLowerCase().includes(k) ||
        major.description?.toLowerCase().includes(k)
      ) ? 1 : 0;
      
      if (matchScore > 0) {
        results.push({
          type: 'graph' as const,
          content: `التخصص: ${major.name} (${major.name_en || ''})
الوصف: ${major.description || 'غير متوفر'}
إجمالي الساعات المعتمدة: ${major.total_credits || 'غير محدد'}
مدة الدراسة: ${major.duration_years || 5} سنوات`,
          title: major.name,
          metadata: { major_id: major.id },
          score: matchScore,
        });
      }
    }
    
    return results;
  } catch (error) {
    console.error("[Major-Search] Exception:", error);
    return [];
  }
}

// =============================================================================
// QDRANT SEARCH VIA HYBRID-RAG - البحث في Qdrant عبر hybrid-rag
// =============================================================================
async function searchQdrantViaHybridRAG(
  query: string,
  topK: number
): Promise<KnowledgeSource[]> {
  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    
    const response = await fetch(`${SUPABASE_URL}/functions/v1/hybrid-rag`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      },
      body: JSON.stringify({
        query,
        top_k: topK,
        use_semantic: true,
        use_fts: false, // نستخدم Qdrant فقط هنا
      }),
    });
    
    if (!response.ok) {
      console.error("[Unified-Search] Hybrid-RAG error:", response.status);
      return [];
    }
    
    const data = await response.json();
    const chunks = data.chunks || [];
    
    return chunks.map((chunk: any) => ({
      type: 'rag' as const,
      content: chunk.text || '',
      title: chunk.title || 'مستند من Qdrant',
      metadata: {
        category: chunk.category,
        score: chunk.score,
        search_type: chunk.search_type,
      },
      score: chunk.score || 0.5,
    }));
  } catch (error) {
    console.error("[Unified-Search] Qdrant search error:", error);
    return [];
  }
}

// =============================================================================
// UNIFIED SEARCH - جمع كل المصادر
// =============================================================================
async function unifiedSearch(
  supabase: any,
  request: UnifiedQueryRequest
): Promise<{ results: KnowledgeSource[]; context: string }> {
  const { query, sources = ['rag', 'course', 'faq', 'graph'], top_k = 15, filters } = request;
  
  // استخراج الكلمات المفتاحية مع التوسيع
  const keywords = extractKeywords(query);
  
  // استخراج رموز المقررات من الاستعلام
  const courseCodes = extractCourseCodes(query);
  const hasCourseCodes = courseCodes.length > 0;
  
  console.log("[Unified-Search] Starting search:", { 
    query, 
    keywords: keywords.slice(0, 10), 
    courseCodes,
    sources 
  });
  
  // تشغيل جميع عمليات البحث بالتوازي
  const searchPromises: Promise<KnowledgeSource[]>[] = [];
  
  // ⚠️ بحث محسّن: نبحث دائماً في Qdrant عند البحث في RAG (وليس فقط عند وجود رموز مقررات)
  // لأن المستخدمين يرفعون ملفات مباشرة إلى Qdrant
  if (sources.includes('rag')) {
    console.log("[Unified-Search] Searching in Qdrant via hybrid-rag for comprehensive results");
    searchPromises.push(searchQdrantViaHybridRAG(query, top_k * 3));
    
    // جلب نتائج أكثر من RAG (Supabase) للأهمية - البحث في كلا المصدرين
    searchPromises.push(searchRAGDocuments(supabase, query, keywords, top_k * 2, filters));
  }
  if (sources.includes('course')) {
    searchPromises.push(searchCourses(supabase, query, keywords, top_k, filters));
  }
  if (sources.includes('faq')) {
    searchPromises.push(searchFAQs(supabase, query, keywords, top_k));
  }
  if (sources.includes('graph')) {
    searchPromises.push(searchMajors(supabase, keywords));
  }
  
  const allResults = await Promise.all(searchPromises);
  
  // دمج النتائج وإزالة التكرار
  const flatResults = allResults.flat();
  const seen = new Set<string>();
  const deduped: KnowledgeSource[] = [];
  
  for (const result of flatResults) {
    // إنشاء بصمة من أول 200 حرف
    const fingerprint = (result.content || '').slice(0, 200).toLowerCase().replace(/\s+/g, ' ').trim();
    if (fingerprint && !seen.has(fingerprint)) {
      seen.add(fingerprint);
      deduped.push(result);
    }
  }
  
  // ترتيب حسب النقاط وأخذ الأفضل
  const combined = deduped
    .sort((a, b) => (b.score || 0) - (a.score || 0))
    .slice(0, top_k);
  
  console.log(`[Unified-Search] Combined ${flatResults.length} results → ${deduped.length} unique → returning ${combined.length}`);
  
  // بناء سياق غني للذكاء الاصطناعي - بدون اقتطاع المحتوى!
  const context = combined.length > 0
    ? combined.map((r, i) => {
        const sourceLabel = getSourceLabel(r.type);
        const title = r.title ? `${r.title}` : 'مستند';
        const fileName = r.metadata?.file_name ? ` (${r.metadata.file_name})` : '';
        // DON'T TRUNCATE! Keep full content for accurate AI responses
        return `### 📄 [${i + 1}] ${title}${fileName}${sourceLabel}

${r.content}`;
      }).join('\n\n---\n\n')
    : '⚠️ لم يتم العثور على نتائج مطابقة. يرجى إعادة صياغة السؤال بكلمات مختلفة.';
  
  return { results: combined, context };
}

function getSourceLabel(type: string): string {
  const labels: Record<string, string> = {
    'rag': ' (مستند أكاديمي)',
    'course': ' (مقرر دراسي)',
    'faq': ' (سؤال شائع)',
    'graph': ' (تخصص)',
  };
  return labels[type] || '';
}

// =============================================================================
// HTTP HANDLER
// =============================================================================
serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const request: UnifiedQueryRequest = await req.json();
    
    if (!request.query || request.query.trim().length === 0) {
      return new Response(
        JSON.stringify({ error: 'Query is required', error_ar: 'النص مطلوب' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const { results, context } = await unifiedSearch(supabase, request);
    
    return new Response(
      JSON.stringify({
        success: true,
        results,
        context,
        total: results.length,
        sources_searched: request.sources || ['rag', 'course', 'faq', 'graph'],
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    console.error("[Unified-Query] Error:", error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Query failed',
        error_ar: 'فشل البحث'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
