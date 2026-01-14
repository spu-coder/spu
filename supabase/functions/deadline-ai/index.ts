import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

// =============================================================================
// CORS CONFIGURATION | إعدادات CORS
// =============================================================================
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// =============================================================================
// ERROR HANDLING | معالجة الأخطاء
// =============================================================================
const ERROR_CODES = {
  VALIDATION_ERROR: 'DEADLINE_VALIDATION_ERR_001',
  DATABASE_ERROR: 'DEADLINE_DB_ERR_001',
  AI_ERROR: 'DEADLINE_AI_ERR_001',
  CONFIG_ERROR: 'DEADLINE_CONFIG_ERR_001',
  UNKNOWN_ERROR: 'DEADLINE_UNKNOWN_ERR_001',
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

function createSuccessResponse(data: unknown): Response {
  return new Response(
    JSON.stringify({ success: true, ...(typeof data === 'object' ? data : { data }) }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}

// =============================================================================
// INPUT VALIDATION | التحقق من البيانات
// =============================================================================
const DeadlineRequestSchema = z.object({
  student_id: z.string().uuid(),
  action: z.enum(['analyze', 'prioritize', 'suggest_schedule', 'get_tips']),
  deadlines: z.array(z.unknown()).optional(),
});

const AI_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const requestId = crypto.randomUUID();
  const startTime = Date.now();
  console.log(`[${requestId}] [Deadline-AI] ${req.method} request received`);

  try {
    // Validate environment
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    
    if (!supabaseUrl || !supabaseKey) {
      return createErrorResponse(
        'CONFIG_ERROR',
        'Server configuration error: Missing environment variables',
        'خطأ في إعدادات الخادم: متغيرات البيئة مفقودة',
        500
      );
    }

    // Parse and validate request
    let body: unknown;
    try {
      body = await req.json();
    } catch (parseError) {
      console.error(`[${requestId}] [Deadline-AI] JSON parse error:`, parseError);
      return createErrorResponse(
        'VALIDATION_ERROR',
        'Invalid JSON body',
        'صيغة JSON غير صالحة',
        400
      );
    }

    const validation = DeadlineRequestSchema.safeParse(body);
    if (!validation.success) {
      console.error(`[${requestId}] [Deadline-AI] Validation error:`, validation.error.issues);
      return createErrorResponse(
        'VALIDATION_ERROR',
        `Invalid request: ${validation.error.errors.map(e => e.message).join(', ')}`,
        `طلب غير صالح: ${validation.error.errors.map(e => e.message).join(', ')}`,
        400,
        { validation_errors: validation.error.issues }
      );
    }

    const request = validation.data;
    const supabase = createClient(supabaseUrl, supabaseKey);


    const { data: deadlines, error: deadlinesError } = await supabase
      .from('deadlines')
      .select(`
        *,
        course:courses(code, name, name_ar)
      `)
      .eq('student_id', request.student_id)
      .eq('is_completed', false)
      .order('due_date', { ascending: true });

    if (deadlinesError) {
      console.error(`[${requestId}] [Deadline-AI] Database error fetching deadlines:`, deadlinesError);
      return createErrorResponse(
        'DATABASE_ERROR',
        'Failed to fetch deadlines',
        'فشل في جلب المواعيد النهائية',
        500,
        { database_error: deadlinesError.message }
      );
    }

    if (!deadlines || deadlines.length === 0) {
      return createSuccessResponse({
        action: request.action,
        data: {
          message_en: 'No pending deadlines found. Great job staying on top of things!',
          message_ar: 'لا توجد مواعيد نهائية معلقة. عمل رائع في إدارة وقتك!'
        }
      });
    }

    // Format deadlines for AI
    const now = new Date();
    const formattedDeadlines = deadlines.map(d => {
      const due = new Date(d.due_date);
      const daysLeft = Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      return {
        id: d.id,
        title: d.title,
        title_ar: d.title_ar,
        course: d.course?.code || 'General',
        due_date: d.due_date,
        days_left: daysLeft,
        priority: d.priority || 'medium',
        category: d.category || 'assignment',
        is_overdue: daysLeft < 0
      };
    });

    const deadlinesText = formattedDeadlines.map(d => 
      `- ${d.title} (${d.course}): ${d.days_left} days ${d.days_left < 0 ? 'OVERDUE' : 'left'}, Priority: ${d.priority}`
    ).join('\n');

    let prompt = '';
    const systemPrompt = `أنت مستشار أكاديمي ذكي متخصص في إدارة الوقت والمواعيد النهائية.
You are an intelligent academic advisor specializing in time management and deadlines.

Current Date: ${now.toISOString().split('T')[0]}

Student's Deadlines:
${deadlinesText}
`;

    if (request.action === 'analyze') {
      prompt = `Analyze the student's deadline situation and provide insights:

Provide analysis in JSON format:
{
  "workload_level": "high|medium|low",
  "workload_score": 75,
  "risk_assessment_en": "Overall assessment of deadline risk",
  "risk_assessment_ar": "تقييم شامل لمخاطر المواعيد",
  "critical_deadlines": [
    {
      "id": "uuid",
      "urgency": "critical|high|medium|low",
      "message_en": "Why this is urgent",
      "message_ar": "لماذا هذا عاجل"
    }
  ],
  "weekly_breakdown": {
    "this_week": 3,
    "next_week": 2,
    "later": 1
  },
  "stress_factors_en": ["List of potential stress factors"],
  "stress_factors_ar": ["قائمة عوامل الضغط المحتملة"],
  "encouragement_en": "Positive motivational message",
  "encouragement_ar": "رسالة تحفيزية إيجابية"
}`;

    } else if (request.action === 'prioritize') {
      prompt = `Create a priority ranking for all deadlines with justification:

Provide in JSON format:
{
  "priority_order": [
    {
      "id": "uuid",
      "rank": 1,
      "urgency_score": 95,
      "importance_score": 90,
      "recommendation_en": "What to do first and why",
      "recommendation_ar": "ماذا تفعل أولاً ولماذا"
    }
  ],
  "strategy_en": "Overall prioritization strategy explanation",
  "strategy_ar": "شرح استراتيجية تحديد الأولويات العامة"
}`;

    } else if (request.action === 'suggest_schedule') {
      prompt = `Create a suggested study schedule to complete all deadlines:

Provide in JSON format:
{
  "daily_schedule": [
    {
      "date": "2025-01-08",
      "day_name_en": "Wednesday",
      "day_name_ar": "الأربعاء",
      "tasks": [
        {
          "deadline_id": "uuid",
          "task_en": "Work on assignment section 1",
          "task_ar": "العمل على القسم الأول من الواجب",
          "estimated_hours": 2,
          "time_slot": "14:00-16:00"
        }
      ],
      "total_hours": 4,
      "break_reminders_en": ["Take a 15-min break after each task"],
      "break_reminders_ar": ["خذ استراحة 15 دقيقة بعد كل مهمة"]
    }
  ],
  "tips_en": ["General scheduling tips"],
  "tips_ar": ["نصائح عامة للجدولة"],
  "buffer_days": 1,
  "contingency_plan_en": "What to do if you fall behind",
  "contingency_plan_ar": "ماذا تفعل إذا تأخرت"
}`;

    } else if (request.action === 'get_tips') {
      prompt = `Provide personalized productivity tips based on the deadline situation:

Provide in JSON format:
{
  "productivity_tips": [
    {
      "category": "focus|time|energy|motivation",
      "tip_en": "Specific actionable tip",
      "tip_ar": "نصيحة قابلة للتنفيذ",
      "icon": "brain|clock|zap|star"
    }
  ],
  "motivational_quote_en": "Inspiring quote",
  "motivational_quote_ar": "اقتباس ملهم",
  "focus_technique_en": "A technique to try (e.g., Pomodoro)",
  "focus_technique_ar": "تقنية للتجربة",
  "warning_signs_en": ["Signs you need a break"],
  "warning_signs_ar": ["علامات تحتاج لاستراحة"],
  "reward_suggestions_en": ["Small rewards after completing tasks"],
  "reward_suggestions_ar": ["مكافآت صغيرة بعد إنجاز المهام"]
}`;
    }

    const response = await fetch(AI_GATEWAY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        // ⭐ UPGRADED: Use google/gemini-3-pro-preview for best deadline analysis
        model: 'google/gemini-3-pro-preview',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 5000, // ⭐ UPGRADED from 2500 to 5000 tokens
      }),
    });

    if (!response.ok) {
      throw new Error(`AI API error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';

    // Parse JSON from response
    let result;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      result = jsonMatch ? JSON.parse(jsonMatch[0]) : { raw: content };
    } catch {
      result = { raw: content };
    }

    const duration = Date.now() - startTime;
    console.log(`[${requestId}] [Deadline-AI] Operation completed in ${duration}ms`);
    
    return createSuccessResponse({
      action: request.action,
      data: result,
      deadlines_count: deadlines.length,
    });

  } catch (error: unknown) {
    const duration = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : undefined;
    console.error(`[${requestId}] [Deadline-AI] Unexpected error after ${duration}ms:`, errorMessage, errorStack?.split('\n').slice(0, 3));
    
    return createErrorResponse(
      'UNKNOWN_ERROR',
      `Unexpected error: ${errorMessage}`,
      `حدث خطأ غير متوقع: ${errorMessage}`,
      500,
      { technical_error: errorMessage }
    );
  }
});
