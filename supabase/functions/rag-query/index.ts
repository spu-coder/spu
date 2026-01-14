import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// =============================================================================
// ERROR HANDLING | معالجة الأخطاء
// =============================================================================
const ERROR_CODES = {
  VALIDATION_ERROR: 'RAG_VALIDATION_ERR_001',
  CONFIG_ERROR: 'RAG_CONFIG_ERR_001',
  DATABASE_ERROR: 'RAG_DB_ERR_001',
  AI_ERROR: 'RAG_AI_ERR_001',
  RATE_LIMIT_ERROR: 'RAG_RATE_ERR_001',
  PAYMENT_ERROR: 'RAG_PAYMENT_ERR_001',
  UNKNOWN_ERROR: 'RAG_UNKNOWN_ERR_001',
};

function createErrorResponse(
  code: keyof typeof ERROR_CODES,
  message: string,
  message_ar: string,
  status: number,
  details?: Record<string, unknown>
) {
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

function createSuccessResponse(data: unknown): Response {
  return new Response(
    JSON.stringify({ success: true, data }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}

// =============================================================================
// INPUT VALIDATION
// =============================================================================
const StudentContextSchema = z.object({
  gpa: z.number().min(0).max(4).optional(),
  department: z.string().max(100).optional(),
  year_level: z.number().min(1).max(6).optional(),
}).optional();

const FiltersSchema = z.object({
  department: z.string().max(100).optional(),
  year_level: z.number().min(1).max(6).optional(),
}).optional();

const RequestSchema = z.object({
  query: z.string().min(1).max(2000).transform(s => s.trim()),
  conversation_id: z.string().uuid().optional(),
  filters: FiltersSchema,
  use_hybrid_search: z.boolean().default(true),
  top_k: z.number().min(1).max(20).default(5),
  student_context: StudentContextSchema,
});

// =============================================================================
// RAG SYSTEM PROMPT
// =============================================================================
const RAG_SYSTEM_PROMPT = `أنت "IntelliPath" - المرشد الأكاديمي الذكي للجامعة السورية الخاصة.

## مهمتك:
استخدم المعلومات المقدمة في السياق للإجابة على أسئلة الطالب بدقة.

## قواعد مهمة:
1. اعتمد فقط على المعلومات الموجودة في السياق
2. إذا لم تجد المعلومة في السياق، قل ذلك بوضوح
3. قدم إجابات منظمة وواضحة
4. استخدم التنسيق المناسب (قوائم، عناوين)
5. أضف نصائح عملية عند الإمكان

## السياق المتاح:
{context}

## ملاحظة:
إذا كان السؤال خارج نطاق المعلومات المتاحة، اعترف بذلك واقترح مصادر بديلة.`;

// =============================================================================
// SEARCH FUNCTIONS
// =============================================================================

// Sanitize search input to prevent injection
function sanitizeSearchInput(input: string): string {
  return input
    .trim()
    .slice(0, 200)
    .replace(/[%_\\'"]/g, '') // Remove SQL special chars
    .replace(/\s+/g, ' '); // Normalize whitespace
}

async function searchDocuments(query: string, supabase: any, filters?: z.infer<typeof FiltersSchema>, limit = 10) {
  const sanitized = sanitizeSearchInput(query);
  const keywords = sanitized.split(/\s+/).filter(k => k.length > 2);
  
  let queryBuilder = supabase
    .from('courses')
    .select('code, name, name_ar, description, description_ar, credits, year_level, department')
    .eq('is_active', true);
  
  // Apply text search
  if (keywords.length > 0) {
    const searchConditions = keywords.map(keyword => 
      `name.ilike.%${keyword}%,name_ar.ilike.%${keyword}%,description.ilike.%${keyword}%,description_ar.ilike.%${keyword}%,code.ilike.%${keyword}%`
    ).join(',');
    queryBuilder = queryBuilder.or(searchConditions);
  }
  
  // Apply filters
  if (filters?.department) {
    queryBuilder = queryBuilder.eq('department', sanitizeSearchInput(filters.department));
  }
  if (filters?.year_level) {
    queryBuilder = queryBuilder.eq('year_level', filters.year_level);
  }
  
  const { data, error } = await queryBuilder.limit(limit);
  
  if (error) {
    console.error("Search error:", error);
    return [];
  }
  
  return data || [];
}

function buildContext(documents: any[]): string {
  if (!documents || documents.length === 0) {
    return "لا توجد وثائق متاحة للسؤال المطروح.";
  }
  
  return documents.map((doc, index) => `
### المقرر ${index + 1}: ${doc.name_ar || doc.name} (${doc.code})
- القسم: ${doc.department}
- السنة: ${doc.year_level}
- الساعات المعتمدة: ${doc.credits}
- الوصف: ${doc.description_ar || doc.description || 'غير متوفر'}
`).join('\n');
}

// Query expansion for better search
function expandQuery(query: string): string[] {
  const expansions: string[] = [query];
  
  const courseKeywords: Record<string, string[]> = {
    'برمجة': ['programming', 'بايثون', 'جافا', 'coding'],
    'قواعد بيانات': ['database', 'sql', 'db'],
    'شبكات': ['networks', 'networking'],
    'ذكاء اصطناعي': ['ai', 'artificial intelligence', 'machine learning'],
    'رياضيات': ['math', 'mathematics', 'calculus'],
    'فيزياء': ['physics'],
    'متطلبات': ['prerequisites', 'requirements'],
    'خطة': ['plan', 'schedule'],
    'معدل': ['gpa', 'grade'],
  };
  
  for (const [key, values] of Object.entries(courseKeywords)) {
    if (query.includes(key)) {
      expansions.push(...values);
    }
  }
  
  return [...new Set(expansions)];
}

// =============================================================================
// MAIN HANDLER
// =============================================================================
serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const requestId = crypto.randomUUID();
  const startTime = Date.now();
  console.log(`[${requestId}] [RAG-Query] ${req.method} request received`);

  try {
    // Parse and validate request
    let body: unknown;
    try {
      body = await req.json();
    } catch (parseError) {
      console.error(`[${requestId}] [RAG-Query] JSON parse error:`, parseError);
      return createErrorResponse(
        'VALIDATION_ERROR',
        'Invalid JSON body',
        'صيغة JSON غير صالحة',
        400
      );
    }
    
    const parseResult = RequestSchema.safeParse(body);
    if (!parseResult.success) {
      const errors = parseResult.error.errors.map(e => `${e.path.join('.')}: ${e.message}`);
      console.error(`[${requestId}] [RAG-Query] Validation errors:`, errors);
      return createErrorResponse(
        'VALIDATION_ERROR',
        `Validation failed: ${errors.join(', ')}`,
        `فشل التحقق من البيانات: ${errors.join(', ')}`,
        400,
        { validation_errors: parseResult.error.errors }
      );
    }
    
    const { query, filters, use_hybrid_search, top_k, student_context } = parseResult.data;
    
    // Get AI API credentials | الحصول على بيانات اعتماد API للذكاء الاصطناعي
    const AI_API_KEY = Deno.env.get("LOVABLE_API_KEY") || Deno.env.get("AI_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const AI_GATEWAY_URL = Deno.env.get("AI_GATEWAY_URL") || "https://api.openai.com/v1";

    if (!AI_API_KEY) {
      console.error(`[${requestId}] [RAG-Query] Missing AI_API_KEY`);
      return createErrorResponse(
        'CONFIG_ERROR',
        'AI service not configured',
        'خدمة الذكاء الاصطناعي غير مكونة',
        500
      );
    }

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      console.error(`[${requestId}] [RAG-Query] Missing Supabase credentials`);
      return createErrorResponse(
        'CONFIG_ERROR',
        'Database service not configured',
        'خدمة قاعدة البيانات غير مكونة',
        500
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    
    console.log(`[${requestId}] [RAG-Query] Processing query: ${query.slice(0, 100)}`);
    
    // Expand query for better search
    const expandedQueries = use_hybrid_search ? expandQuery(query) : [query];
    
    // Search for relevant documents
    const allDocuments: any[] = [];
    for (const q of expandedQueries.slice(0, 5)) { // Limit expansions
      const docs = await searchDocuments(q, supabase, filters, top_k);
      allDocuments.push(...docs);
    }
    
    // Deduplicate by code
    const uniqueDocs = Array.from(
      new Map(allDocuments.map(doc => [doc.code, doc])).values()
    ).slice(0, top_k);
    
    // Build context
    const context = buildContext(uniqueDocs);
    
    // Add student context if available
    let studentInfo = "";
    if (student_context) {
      studentInfo = `
معلومات الطالب:
- القسم: ${student_context.department ?? 'غير محدد'}
- السنة: ${student_context.year_level ?? 'غير محدد'}
- المعدل: ${student_context.gpa ?? 'غير محدد'}
`;
    }
    
    // Build the prompt | بناء الـ prompt
    const systemPrompt = RAG_SYSTEM_PROMPT.replace('{context}', context + studentInfo);
    
    // Call AI with context | استدعاء الذكاء الاصطناعي مع السياق
    const response = await fetch(`${AI_GATEWAY_URL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${AI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        // ⭐ Use best models available on LOVABLE - Claude 3.5 Sonnet for best quality
        model: "anthropic/claude-3-5-sonnet-20241022",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: query },
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      const duration = Date.now() - startTime;
      console.error(`[${requestId}] [RAG-Query] AI gateway error (${duration}ms):`, response.status, errorText);
      
      if (response.status === 429) {
        return createErrorResponse(
          'RATE_LIMIT_ERROR',
          'Rate limit exceeded, please try again later',
          'تم تجاوز الحد المسموح من الطلبات، يرجى المحاولة لاحقاً',
          429
        );
      }
      
      if (response.status === 402) {
        return createErrorResponse(
          'PAYMENT_ERROR',
          'Payment required for AI service',
          'يرجى إضافة رصيد لاستخدام خدمة الذكاء الاصطناعي',
          402
        );
      }
      
      return createErrorResponse(
        'AI_ERROR',
        `AI service error: ${response.status}`,
        `خطأ في خدمة الذكاء الاصطناعي: ${response.status}`,
        response.status >= 500 ? 503 : 502,
        { status: response.status, error_text: errorText.substring(0, 200) }
      );
    }

    // Transform stream to include sources at end
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    
    const transformStream = new TransformStream({
      transform(chunk, controller) {
        controller.enqueue(chunk);
      },
      flush(controller) {
        // Send sources at the end
        const sourcesEvent = {
          type: 'sources',
          sources: uniqueDocs.map(doc => ({
            code: doc.code,
            name: doc.name_ar || doc.name,
            department: doc.department,
            score: 0.9
          }))
        };
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(sourcesEvent)}\n\n`));
      }
    });

    const duration = Date.now() - startTime;
    console.log(`[${requestId}] [RAG-Query] Streaming response started (${duration}ms)`);

    return new Response(response.body?.pipeThrough(transformStream), {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (error) {
    const duration = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : undefined;
    console.error(`[${requestId}] [RAG-Query] Unexpected error after ${duration}ms:`, errorMessage, errorStack?.split('\n').slice(0, 3));
    
    return createErrorResponse(
      'UNKNOWN_ERROR',
      `Unexpected error: ${errorMessage}`,
      `حدث خطأ غير متوقع: ${errorMessage}`,
      500,
      { technical_error: errorMessage }
    );
  }
});
