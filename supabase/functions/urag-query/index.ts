/**
 * IntelliPath URAG Query - Simplified Version with Enhanced Security
 */

import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

// =============================================================================
// ENVIRONMENT & CORS
// =============================================================================
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const AI_API_KEY = Deno.env.get("LOVABLE_API_KEY") || Deno.env.get("AI_API_KEY");
const AI_GATEWAY_URL = Deno.env.get("AI_GATEWAY_URL") || "https://ai.gateway.lovable.dev/v1";
const QDRANT_URL = Deno.env.get("QDRANT_URL");
const QDRANT_API_KEY = Deno.env.get("QDRANT_API_KEY");
const COLLECTION_NAME = "intellipath_chunks";
const EMBEDDING_MODEL = "openai/text-embedding-3-large";
const EMBEDDING_DIMENSIONS = 1536;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// =============================================================================
// ERROR HANDLING
// =============================================================================
const ERROR_CODES = {
  VALIDATION_ERR: 'VALIDATION_ERR_001',
  CONFIG_ERR: 'CONFIG_ERR_001',
  AI_ERR: 'AI_ERR_001',
  UNKNOWN_ERR: 'UNKNOWN_ERR_001',
};

function createErrorResponse(code: string, message: string, message_ar: string, status: number): Response {
  return new Response(
    JSON.stringify({ 
      error: true, 
      code,
      message,
      message_ar,
    }),
    { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}

// =============================================================================
// INPUT VALIDATION SCHEMAS
// =============================================================================
const StudentContextSchema = z.object({
  gpa: z.number().min(0).max(4).optional(),
  department: z.string().max(100).optional(),
  year_level: z.number().min(1).max(6).optional(),
}).optional();

const URAGRequestSchema = z.object({
  question: z.string().min(1).max(2000),
  student_context: StudentContextSchema,
  conversation_id: z.string().uuid().optional(),
  top_k: z.number().min(1).max(20).default(5),
});

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================
function isArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

function hashQuery(query: string): string {
  let hash = 0;
  for (let i = 0; i < query.length; i++) {
    hash = (hash << 5) - hash + query.charCodeAt(i);
    hash = hash & hash;
  }
  return hash.toString(36);
}

// =============================================================================
// MAIN HANDLER
// =============================================================================
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();

  try {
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
        console.log("[URAG] Could not get user from token:", err);
      }
    }

    // Parse and validate request
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return createErrorResponse(
        ERROR_CODES.VALIDATION_ERR,
        'Invalid JSON body',
        'صيغة الطلب غير صالحة',
        400
      );
    }

    const validationResult = URAGRequestSchema.safeParse(body);
    if (!validationResult.success) {
      console.log('[URAG] Validation error:', validationResult.error.issues);
      return createErrorResponse(
        ERROR_CODES.VALIDATION_ERR,
        'Invalid request format',
        'صيغة الطلب غير صالحة',
        400
      );
    }

    const { question, student_context, top_k, conversation_id } = validationResult.data;

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const sanitized = question.trim();
    const queryHash = hashQuery(sanitized);
    const isAr = isArabic(sanitized);

    // Check cache
    const { data: cached } = await supabase
      .from("query_cache")
      .select("*")
      .eq("query_hash", queryHash)
      .gt("expires_at", new Date().toISOString())
      .single() as any;

    if (cached) {
      console.log("[URAG] Cache HIT");
      
      // Log analytics for cache hits too
      await supabase.from("chat_analytics").insert({
        user_id: userId,
        conversation_id: conversation_id || null,
        query_text: sanitized,
        response_mode: "rag",
        cache_hit: true,
        faq_match: false,
        latency_ms: Date.now() - startTime,
        sources_count: cached.response?.sources?.length || 0,
        confidence: cached.response?.confidence || 0.85,
      } as any);
      
      return new Response(JSON.stringify({
        ...cached.response,
        cache_hit: true,
        latency_ms: Date.now() - startTime
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Check FAQs
    const { data: faqs } = await supabase
      .from("faqs")
      .select("*")
      .eq("is_active", true)
      .order("priority", { ascending: false }) as any;

    let faqMatch = null;
    if (faqs) {
      for (const faq of faqs) {
        const keywords = faq.keywords || [];
        const matches = keywords.filter((k: string) => 
          sanitized.toLowerCase().includes(k.toLowerCase())
        ).length;
        if (matches >= 2) {
          faqMatch = {
            answer: isAr ? (faq.answer_ar || faq.answer) : faq.answer,
            confidence: 0.9
          };
          break;
        }
      }
    }

    if (faqMatch) {
      const response = {
        answer: faqMatch.answer,
        sources: [],
        mode: "faq",
        confidence: faqMatch.confidence,
        cache_hit: false,
        faq_match: true,
        latency_ms: Date.now() - startTime
      };
      
      // Log analytics for FAQ matches
      await supabase.from("chat_analytics").insert({
        user_id: userId,
        conversation_id: conversation_id || null,
        query_text: sanitized,
        response_mode: "faq",
        cache_hit: false,
        faq_match: true,
        latency_ms: response.latency_ms,
        sources_count: 0,
        confidence: faqMatch.confidence
      } as any);
      
      return new Response(JSON.stringify(response), {
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    // ⭐ تحسين: البحث الدلالي في Qdrant أولاً (إذا كان متوفراً)
    let semanticContext = "";
    let semanticSources: any[] = [];
    
    if (QDRANT_URL && QDRANT_API_KEY && AI_API_KEY) {
      try {
        // توليد التضمين للاستعلام
        const embeddingResponse = await fetch(`${AI_GATEWAY_URL}/embeddings`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${AI_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: EMBEDDING_MODEL,
            input: sanitized.slice(0, 8000),
          }),
        });

        if (embeddingResponse.ok) {
          const embeddingData = await embeddingResponse.json();
          let embedding = embeddingData.data?.[0]?.embedding || null;
          
          if (embedding && embedding.length > EMBEDDING_DIMENSIONS) {
            embedding = embedding.slice(0, EMBEDDING_DIMENSIONS);
          }

          if (embedding) {
            // البحث في Qdrant
            const qdrantResponse = await fetch(`${QDRANT_URL}/collections/${COLLECTION_NAME}/points/search`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "api-key": QDRANT_API_KEY,
              },
              body: JSON.stringify({
                vector: embedding,
                limit: top_k * 2,
                with_payload: true,
                score_threshold: 0.3,
              }),
            });

            if (qdrantResponse.ok) {
              const qdrantData = await qdrantResponse.json();
              const qdrantResults = qdrantData.result || [];
              
              semanticSources = qdrantResults.map((r: any) => ({
                title: r.payload?.document_title || 'مستند',
                category: r.payload?.document_category || 'general',
                content: r.payload?.chunk_text || '',
                score: r.score,
                page_number: r.payload?.page_number,
              }));
              
              semanticContext = semanticSources
                .map((s: any, i: number) => 
                  `[${i + 1}] ${s.title} (${s.category})\n${s.content}`
                )
                .join("\n\n---\n\n");
              
              console.log(`[URAG] Found ${semanticSources.length} semantic results from Qdrant`);
            }
          }
        }
      } catch (error) {
        console.error("[URAG] Semantic search error:", error);
        // الاستمرار بدون البحث الدلالي
      }
    }

    // البحث في المقررات (كخطوة إضافية)
    const { data: courses } = await supabase
      .from("courses")
      .select("*")
      .eq("is_active", true)
      .limit(top_k) as any;

    const coursesContext = (courses || []).map((c: any) => 
      `${c.code}: ${isAr ? (c.name_ar || c.name) : c.name}\n${c.description || ""}`
    ).join("\n\n");

    // ⭐ تحسين: دمج السياق من Qdrant والمقررات
    const context = semanticContext 
      ? `${semanticContext}\n\n---\n\n### معلومات المقررات:\n${coursesContext}`
      : coursesContext;

    const studentCtx = student_context 
      ? `Department: ${student_context.department || "N/A"}, Year: ${student_context.year_level || "N/A"}, GPA: ${student_context.gpa || "N/A"}`
      : "";

    // Check if AI is configured
    if (!AI_API_KEY) {
      console.error("[URAG] AI API key not configured");
      return createErrorResponse(
        ERROR_CODES.CONFIG_ERR,
        'Service temporarily unavailable',
        'الخدمة غير متوفرة مؤقتاً',
        503
      );
    }

    // ⭐ تحسين: موجه نظام محسّن يشجع على استخدام المصادر
    const systemPrompt = isAr
      ? `أنت "إنتيليباث"، مستشار أكاديمي ذكي. أجب بناءً على السياق المقدم فقط بلغة عربية واضحة.

قواعد مهمة:
1. استخدم المعلومات من السياق المقدم فقط
2. إذا كانت المعلومة غير موجودة في السياق، قل بوضوح "لم أتمكن من العثور على هذه المعلومة"
3. اذكر المصادر عند الاستشهاد (مثل: "من اللائحة الداخلية 2025" أو "من توصيف المقررات")
4. إذا كان السياق يحتوي على معلومات من Qdrant (مستندات) ومقررات، استخدم كليهما
5. كن دقيقاً ومحدداً في الإجابة`
      : `You are "IntelliPath", an intelligent academic advisor. Answer based only on the provided context.

Important rules:
1. Use only information from the provided context
2. If information is not in context, clearly state "I couldn't find this information"
3. Cite sources when referencing (e.g., "from Internal Regulations 2025" or "from Course Descriptions")
4. If context contains both Qdrant documents and courses, use both
5. Be precise and specific in your answer`;

    const aiResponse = await fetch(`${AI_GATEWAY_URL}/chat/completions`, {
      method: "POST",
      headers: { 
        Authorization: `Bearer ${AI_API_KEY}`,
        "Content-Type": "application/json" 
      },
      body: JSON.stringify({
        // ⭐ تحسين: استخدام نموذج أقوى إذا كان متوفراً
        model: "anthropic/claude-3-5-sonnet-20241022", // أفضل جودة
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `${studentCtx ? `Student Context: ${studentCtx}\n\n` : ''}Context:\n${context}\n\nQuestion: ${sanitized}\n\nAnswer based on the context above and cite your sources clearly.` }
        ],
        max_tokens: 2000, // زيادة الحد الأقصى للرموز
        temperature: 0.2, // تقليل الحرارة لدقة أكبر
      }),
    });

    if (!aiResponse.ok) {
      console.error("[URAG] AI gateway error:", aiResponse.status);
      return createErrorResponse(
        ERROR_CODES.AI_ERR,
        'An error occurred while processing your request',
        'حدث خطأ في معالجة طلبك',
        500
      );
    }

    const aiData = await aiResponse.json();
    const answer = aiData.choices?.[0]?.message?.content || (isAr ? "عذراً، لم أتمكن من الإجابة." : "Sorry, I couldn't answer.");

    // ⭐ تحسين: دمج المصادر من Qdrant والمقررات
    const allSources = [
      ...semanticSources.slice(0, 5).map((s: any) => ({
        title: s.title,
        content: s.content?.substring(0, 150) || "",
        type: 'rag',
        score: s.score
      })),
      ...(courses || []).slice(0, 3).map((c: any) => ({
        title: isAr ? (c.name_ar || c.name) : c.name,
        content: c.description?.substring(0, 150) || "",
        type: 'course'
      }))
    ];

    const finalResponse = {
      answer,
      sources: allSources,
      mode: semanticSources.length > 0 ? "hybrid_rag" : "rag",
      confidence: semanticSources.length > 0 ? 0.9 : 0.85,
      cache_hit: false,
      faq_match: false,
      latency_ms: Date.now() - startTime,
      semantic_results_count: semanticSources.length,
      course_results_count: (courses || []).length
    };

    // Cache response
    await supabase.from("query_cache").insert({
      query_hash: queryHash,
      query_text: sanitized,
      response: finalResponse,
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    } as any);

    // Log analytics
    await supabase.from("chat_analytics").insert({
      user_id: userId,
      conversation_id: conversation_id || null,
      query_text: sanitized,
      response_mode: "rag",
      cache_hit: false,
      faq_match: false,
      latency_ms: finalResponse.latency_ms,
      sources_count: finalResponse.sources.length,
      confidence: finalResponse.confidence
    } as any);

    return new Response(JSON.stringify(finalResponse), {
      headers: { ...corsHeaders, "Content-Type": "application/json" }
    });

  } catch (error) {
    console.error("[URAG] Unexpected error:", error);
    return createErrorResponse(
      ERROR_CODES.UNKNOWN_ERR,
      'An unexpected error occurred',
      'حدث خطأ غير متوقع',
      500
    );
  }
});
