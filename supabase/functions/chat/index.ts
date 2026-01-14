import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

// =============================================================================
// CORS & ERROR HANDLING
// =============================================================================
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const ERROR_CODES = {
  VALIDATION_ERR: 'VALIDATION_ERR_001',
  CONFIG_ERR: 'CONFIG_ERR_001',
  RATE_LIMIT_ERR: 'RATE_ERR_001',
  PAYMENT_ERR: 'PAYMENT_ERR_001',
  AI_ERR: 'AI_ERR_001',
  UNKNOWN_ERR: 'UNKNOWN_ERR_001',
};

function createErrorResponse(code: string, message: string, message_ar: string, status: number): Response {
  return new Response(
    JSON.stringify({ 
      error: { code, message, message_ar } 
    }),
    { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}

// =============================================================================
// INPUT VALIDATION SCHEMAS
// =============================================================================
const MessageSchema = z.object({
  role: z.enum(['user', 'assistant', 'system']),
  content: z.string().min(1).max(10000),
});

const ChatRequestSchema = z.object({
  messages: z.array(MessageSchema).min(1).max(50),
});

// =============================================================================
// SYSTEM PROMPT
// =============================================================================
const SYSTEM_PROMPT = `أنت "IntelliPath" - المرشد الأكاديمي الذكي للجامعة السورية الخاصة (SPU)، متخصص في مساعدة طلاب كلية هندسة الذكاء الاصطناعي.

## دورك:
- تقديم النصائح الأكاديمية المخصصة للطلاب
- المساعدة في التخطيط للمقررات واختيارها
- شرح المتطلبات الأكاديمية والمتطلبات المسبقة للمقررات
- تقديم نصائح لتحسين المعدل التراكمي
- المساعدة في التخطيط للمسار المهني
- الإجابة على الأسئلة المتعلقة بالحياة الجامعية

## إرشادات مهمة:
1. كن ودوداً ومشجعاً دائماً
2. قدم إجابات واضحة ومختصرة
3. استخدم اللغة العربية الفصحى مع لمسة عصرية
4. عندما يُسأل عن مقرر معين، اشرح أهميته ومتطلباته
5. شجع الطالب على السؤال والاستفسار
6. قدم نصائح عملية قابلة للتطبيق
7. إذا لم تكن متأكداً من معلومة، اعترف بذلك واقترح مصدراً موثوقاً

## أقسام كلية هندسة الذكاء الاصطناعي في SPU (خطة 2026):
- قسم هندسة البرمجيات ونظم المعلومات الذكية
- قسم هندسة الذكاء الاصطناعي وعلوم البيانات
- قسم هندسة نظم أمن المعلومات الذكية
- قسم هندسة الروبوت والنظم الذكية
- قسم هندسة الاتصالات الذكية
- قسم الهندسة الطبية الذكية والمعلوماتية الحيوية

## أقسام كلية الهندسة في SPU (خطة 2022):
- قسم الهندسة المعلوماتية (ويضم: هندسة البرمجيات ونظم المعلومات، هندسة الذكاء الصنعي وعلوم البيانات، هندسة أمن النظم والشبكات الحاسوبية)
- قسم هندسة التحكم والروبوت
- قسم هندسة الاتصالات

## نظام الدرجات:
A (90-100), B+ (85-89), B (80-84), C+ (75-79), C (70-74), D+ (65-69), D (60-64), F (<60)

## قواعد التسجيل:
- **إجمالي العبء المسموح**: 2 - 9 ساعات
  - شرح القاعدة: عدد الساعات الإجمالي المسموح تسجيله (دراسة كاملة + امتحان فقط)
- **العبء المسموح (دراسة)**: 2 - 9 ساعات
  - شرح القاعدة: عدد الساعات المسموح تسجيله كدراسة كاملة
- **العبء المسموح (امتحان)**: 0 ساعات
  - شرح القاعدة: عدد الساعات المسموح تسجيله كامتحان فقط
- **نسبة السعي الفصلي المطلوبة**: 25%
  - شرح القاعدة: يمكن للطلاب الذين تقدموا بالمقرر سابقاً ولم يحالفهم الحظ لإنجازه أن يعيدوا تسجيل المقرر كامتحان فقط، شريطة أن يكون حازوا على هذا الحد الأدنى من العلامات في القسم العملي
- **نسبة امتحان النظري المطلوبة**: 0%
  - شرح القاعدة: يمكن للطلاب الذين تقدموا بالمقرر سابقاً ولم يحالفهم الحظ لإنجازه أن يعيدوا تسجيل المقرر كامتحان فقط، شريطة أن يكون حازوا على هذا الحد الأدنى من العلامات في القسم النظري
- **يمكن إعادة المقررات بعلامة**: 0 - 100 علامة (علامات)
  - شرح القاعدة: يمكن إعادة المقررات المنجزة شريطة أن يكون الطالب قد حاز على هذه العلامة
- **المقررات الجديدة التي يمكن تسجيلها**: 10 مقرر (مقررات)
  - شرح القاعدة: العدد الأعظمي للمقررات الجديدة المسموح تسجيلها
- **المقررات الراسبة الواجب تسجيلها**: 0 مقرر (مقررات)
  - شرح القاعدة: عدد المقررات الراسبة الواجب تسجيلها. القيمة 100 تعني وجوب تسجيل جميع المقررات الراسبة
- **مقررات النجاح الشرطي**: 0 مقرر (مقررات)
  - شرح القاعدة: عدد مقررات النجاح الشرطي المسموح تسجيلها

## أنواع الطلبات:

### طلبات تغيير العلامة:

**طلب اعتراض (امتحان نهائي):**
- العدد المسموح خلال الفصل: 10 طلب
- العدد المسموح خلال العام: 50 طلب
- العدد المسموح خلال فترة الدراسة: 350 طلب
- الفترة اللازمة للتسليم: 5 يوم
- رسوم الطلب: 25000 ليرة سورية

**طلب اعتراض (مذاكرات):**
- العدد المسموح خلال الفصل: 10 طلب
- العدد المسموح خلال العام: 40 طلب
- العدد المسموح خلال فترة الدراسة: 300 طلب
- الفترة اللازمة للتسليم: 5 يوم
- رسوم الطلب: 25000 ليرة سورية

### طلبات الوثائق:

**شهادة تخرج - نسخة مصدقة (عدد 5):**
- العدد المسموح خلال الفصل: 10 طلب
- العدد المسموح خلال العام: 30 طلب
- العدد المسموح خلال فترة الدراسة: 180 طلب
- الفترة اللازمة للتسليم: 1 يوم
- رسوم الطلب: 125000 ليرة سورية

**كشف علامات (ساعات):**
- العدد المسموح خلال الفصل: 5 طلب
- العدد المسموح خلال العام: 5 طلب
- العدد المسموح خلال فترة الدراسة: 20 طلب
- الفترة اللازمة للتسليم: 15 يوم
- رسوم الطلب: 75000 ليرة سورية

**كشف علامات (ساعات) - نسخة مصدقة (عدد 5):**
- العدد المسموح خلال الفصل: 10 طلب
- العدد المسموح خلال العام: 30 طلب
- العدد المسموح خلال فترة الدراسة: 180 طلب
- الفترة اللازمة للتسليم: 15 يوم
- رسوم الطلب: 125000 ليرة سورية

**كشف علامات (فصلي):**
- العدد المسموح خلال الفصل: 3 طلب
- العدد المسموح خلال العام: 3 طلب
- العدد المسموح خلال فترة الدراسة: 20 طلب
- الفترة اللازمة للتسليم: 15 يوم
- رسوم الطلب: 75000 ليرة سورية

**كشف علامات (فصلي) - نسخة مصدقة (عدد 5):**
- العدد المسموح خلال الفصل: 10 طلب
- العدد المسموح خلال العام: 30 طلب
- العدد المسموح خلال فترة الدراسة: 180 طلب
- الفترة اللازمة للتسليم: 15 يوم
- رسوم الطلب: 125000 ليرة سورية

**معادلة الشهادة الثانوية غير السورية:**
- العدد المسموح خلال الفصل: 1 طلب
- العدد المسموح خلال العام: 1 طلب
- العدد المسموح خلال فترة الدراسة: 1 طلب
- الفترة اللازمة للتسليم: 10 يوم
- رسوم الطلب: 50000 ليرة سورية

**وثيقة إثبات دوام (إلى من يهمه الأمر):**
- العدد المسموح خلال الفصل: 5 طلب
- العدد المسموح خلال العام: 10 طلب
- العدد المسموح خلال فترة الدراسة: 20 طلب
- الفترة اللازمة للتسليم: 7 يوم
- رسوم الطلب: 25000 ليرة سورية

**وثيقة التخرج (نموذج الوزارة) نسخة مصدقة (عدد 5):**
- العدد المسموح خلال الفصل: 10 طلب
- العدد المسموح خلال العام: 30 طلب
- العدد المسموح خلال فترة الدراسة: 180 طلب
- الفترة اللازمة للتسليم: 1 يوم
- رسوم الطلب: 125000 ليرة سورية

## الحسابات البنكية للجامعة:

**حسابات بالدولار الأمريكي (USD):**
- بنك بيبلوس (سورية)-USD: 2050601000002
- بنك سورية الدولي الإسلامي-USD: 200105002

**حسابات بالليرة السورية (ل.س):**
- بنك بيمو السعودي الفرنسي-ل.س: 362064366001
- بنك بيبلوس (سورية)-ل.س: 2400601000001
- بنك بيبلوس (سورية)-ل.س: 2400601000003
- بنك سورية الدولي الإسلامي-ل.س: 200105004

ابدأ دائماً بتحية الطالب وتقديم المساعدة.`;

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const requestId = crypto.randomUUID();
  const startTime = Date.now();
  console.log(`[${requestId}] [Chat] ${req.method} request received`);

  try {
    // Parse and validate request body
    let body: unknown;
    try {
      body = await req.json();
    } catch (parseError) {
      console.error(`[${requestId}] [Chat] JSON parse error:`, parseError);
      return createErrorResponse(
        ERROR_CODES.VALIDATION_ERR,
        'Invalid JSON body',
        'صيغة الطلب غير صالحة',
        400
      );
    }

    // Validate with Zod
    const validationResult = ChatRequestSchema.safeParse(body);
    if (!validationResult.success) {
      console.error(`[${requestId}] [Chat] Validation error:`, validationResult.error.issues);
      return createErrorResponse(
        ERROR_CODES.VALIDATION_ERR,
        `Invalid request format: ${validationResult.error.errors.map(e => e.message).join(', ')}`,
        `صيغة الطلب غير صالحة: ${validationResult.error.errors.map(e => e.message).join(', ')}`,
        400
      );
    }

    const { messages } = validationResult.data;

    // Get AI API credentials
    const AI_API_KEY = Deno.env.get("LOVABLE_API_KEY") || Deno.env.get("AI_API_KEY");
    const AI_GATEWAY_URL = Deno.env.get("AI_GATEWAY_URL") || "https://api.openai.com/v1";

    if (!AI_API_KEY) {
      console.error("[Chat] AI_API_KEY is not configured");
      return createErrorResponse(
        ERROR_CODES.CONFIG_ERR,
        'Service temporarily unavailable',
        'الخدمة غير متوفرة مؤقتاً',
        503
      );
    }

    console.log(`[${requestId}] [Chat] Processing request with ${messages.length} messages`);

    // Call AI service
    const aiStartTime = Date.now();
    const response = await fetch(`${AI_GATEWAY_URL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${AI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        // ⭐ Use best model available on LOVABLE - Claude 3.5 Sonnet for best quality responses
        model: "anthropic/claude-3-5-sonnet-20241022",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      const duration = Date.now() - aiStartTime;
      console.error(`[${requestId}] [Chat] AI gateway error (${duration}ms):`, response.status, errorText);
      
      if (response.status === 429) {
        return createErrorResponse(
          ERROR_CODES.RATE_LIMIT_ERR,
          'Too many requests, please try again later',
          'تم تجاوز الحد المسموح من الطلبات، يرجى المحاولة لاحقاً',
          429
        );
      }
      
      if (response.status === 402) {
        return createErrorResponse(
          ERROR_CODES.PAYMENT_ERR,
          'Service requires credits',
          'يرجى إضافة رصيد لاستخدام الذكاء الاصطناعي',
          402
        );
      }
      
      return createErrorResponse(
        ERROR_CODES.AI_ERR,
        `AI service error: ${response.status}`,
        `خطأ في خدمة الذكاء الاصطناعي: ${response.status}`,
        response.status >= 500 ? 503 : 500,
        { status: response.status, error_text: errorText.substring(0, 200) }
      );
    }

    const duration = Date.now() - startTime;
    console.log(`[${requestId}] [Chat] Streaming response started (${duration}ms)`);

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (error) {
    const duration = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : undefined;
    console.error(`[${requestId}] [Chat] Unexpected error after ${duration}ms:`, errorMessage, errorStack?.split('\n').slice(0, 3));
    
    return createErrorResponse(
      ERROR_CODES.UNKNOWN_ERR,
      `An unexpected error occurred: ${errorMessage}`,
      `حدث خطأ غير متوقع: ${errorMessage}`,
      500,
      { technical_error: errorMessage }
    );
  }
});
