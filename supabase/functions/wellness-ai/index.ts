import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface WellnessData {
  mood_score: number;
  stress_level: number;
  sleep_hours: number;
  notes?: string;
  history?: Array<{
    mood_score: number;
    stress_level: number;
    sleep_hours: number;
    created_at: string;
  }>;
  language?: 'ar' | 'en';
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const { mood_score, stress_level, sleep_hours, notes, history, language = 'ar' }: WellnessData = await req.json();

    const isArabic = language === 'ar';

    // Build context from history
    let historyContext = '';
    if (history && history.length > 0) {
      const avgMood = history.reduce((a, h) => a + h.mood_score, 0) / history.length;
      const avgStress = history.reduce((a, h) => a + h.stress_level, 0) / history.length;
      const avgSleep = history.reduce((a, h) => a + h.sleep_hours, 0) / history.length;
      historyContext = `
Previous week averages: Mood ${avgMood.toFixed(1)}/5, Stress ${avgStress.toFixed(1)}/10, Sleep ${avgSleep.toFixed(1)}h
Current compared to average: Mood ${mood_score > avgMood ? 'better' : mood_score < avgMood ? 'worse' : 'same'}, Stress ${stress_level > avgStress ? 'higher' : stress_level < avgStress ? 'lower' : 'same'}`;
    }

    const systemPrompt = isArabic ? `أنت طبيب نفسي خبير ومستشار صحة نفسية متخصص في دعم الطلاب الجامعيين. مهمتك تقديم نصائح شاملة ومحفزة ومهنية بناءً على تحليل دقيق لحالة الطالب.

قواعد صارمة للرد:
1. كن طبيباً نفسياً خبيراً: استخدم معرفتك العميقة في علم النفس والصحة النفسية
2. كن إيجابياً ومحفزاً: استخدم لغة مشجعة وملهمة ترفع من معنويات الطالب
3. قدم تحليلاً شاملاً: اشرح الحالة بشكل مفصل وواضح
4. قدم نصائح عملية ومحددة: لا تكتفِ بالنصائح العامة، قدم خطوات قابلة للتطبيق
5. اربط كل شيء بالنجاح الأكاديمي: اشرح كيف تؤثر الصحة النفسية على الأداء الدراسي
6. استخدم إيموجي بشكل معتدل ومناسب
7. لا تستخدم علامات التنسيق مثل ** أو ## أو أي markdown
8. اكتب بشكل طبيعي وواضح مع فقرات منظمة
9. كن دافئاً ومتعاطفاً كطبيب حقيقي
10. قدم رداً طويلاً ومفصلاً (400-600 كلمة) يغطي جميع الجوانب

تنسيق الرد:
- ابدأ بتحليل شامل للحالة
- اشرح نقاط القوة والجوانب الإيجابية
- حدد المجالات التي تحتاج تحسين
- قدم نصائح عملية مفصلة مع خطوات واضحة
- اختتم برسالة تحفيزية قوية` : `You are an expert psychologist and mental wellness counselor specializing in supporting university students. Your task is to provide comprehensive, motivating, and professional advice based on accurate analysis of the student's condition.

Strict response rules:
1. Be an expert psychologist: Use your deep knowledge in psychology and mental health
2. Be positive and motivating: Use encouraging and inspiring language that lifts the student's spirits
3. Provide comprehensive analysis: Explain the condition in detail and clearly
4. Provide practical and specific tips: Don't just give general advice, provide actionable steps
5. Connect everything to academic success: Explain how mental health affects academic performance
6. Use emojis moderately and appropriately
7. Do NOT use formatting marks like ** or ## or any markdown
8. Write naturally and clearly with organized paragraphs
9. Be warm and empathetic like a real doctor
10. Provide a long and detailed response (400-600 words) covering all aspects

Response format:
- Start with a comprehensive analysis of the condition
- Explain strengths and positive aspects
- Identify areas that need improvement
- Provide detailed practical tips with clear steps
- End with a strong motivational message`;

    const userPrompt = isArabic 
      ? `تحليل شامل لحالة الطالب اليوم:

البيانات الحالية:
- المزاج: ${mood_score} من 5 ${mood_score <= 2 ? '(منخفض - يحتاج دعم فوري)' : mood_score >= 4 ? '(ممتاز - حالة نفسية رائعة)' : '(متوسط - يحتاج تحسين)'}
- مستوى التوتر: ${stress_level} من 10 ${stress_level >= 7 ? '(مرتفع جداً - يحتاج تدخل فوري)' : stress_level <= 3 ? '(منخفض - ممتاز)' : '(معتدل - يمكن التحسين)'}
- ساعات النوم: ${sleep_hours} ساعة ${sleep_hours < 6 ? '(قليل جداً - يؤثر سلباً على الصحة)' : sleep_hours > 8 ? '(ممتاز - نوم صحي)' : sleep_hours >= 7 ? '(جيد - نوم كافٍ)' : '(مقبول - يمكن التحسين)'}
${notes ? `ملاحظات إضافية من الطالب: "${notes}"` : ''}
${historyContext ? `\nالسياق التاريخي:\n${historyContext}` : ''}

المطلوب:
قدم تحليلاً نفسياً شاملاً ومهني كطبيب نفسي خبير. اشرح الحالة بشكل مفصل، حدد نقاط القوة والضعف، وقدم نصائح عملية مفصلة قابلة للتطبيق. كن محفزاً ومشجعاً، واربط كل شيء بالنجاح الأكاديمي. اكتب بشكل طبيعي بدون استخدام علامات التنسيق.`
      : `Comprehensive analysis of student's condition today:

Current data:
- Mood: ${mood_score} out of 5 ${mood_score <= 2 ? '(low - needs immediate support)' : mood_score >= 4 ? '(excellent - great mental state)' : '(moderate - needs improvement)'}
- Stress level: ${stress_level} out of 10 ${stress_level >= 7 ? '(very high - needs immediate intervention)' : stress_level <= 3 ? '(low - excellent)' : '(moderate - can be improved)'}
- Sleep hours: ${sleep_hours} hours ${sleep_hours < 6 ? '(too little - negatively affects health)' : sleep_hours > 8 ? '(excellent - healthy sleep)' : sleep_hours >= 7 ? '(good - sufficient sleep)' : '(acceptable - can be improved)'}
${notes ? `Additional student notes: "${notes}"` : ''}
${historyContext ? `\nHistorical context:\n${historyContext}` : ''}

Required:
Provide a comprehensive and professional psychological analysis as an expert psychologist. Explain the condition in detail, identify strengths and weaknesses, and provide detailed practical tips that are actionable. Be motivating and encouraging, and connect everything to academic success. Write naturally without using formatting marks.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        // ⭐ UPGRADED: Use google/gemini-3-pro-preview for best quality mental health analysis
        model: "google/gemini-3-pro-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_tokens: 3000, // ⭐ UPGRADED from 1200 to 3000 tokens
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ 
          error: isArabic ? "تم تجاوز الحد المسموح، حاول لاحقاً" : "Rate limit exceeded, try again later" 
        }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ 
          error: isArabic ? "الرصيد غير كافٍ" : "Payment required" 
        }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const advice = data.choices?.[0]?.message?.content || (isArabic ? "لا تتردد في طلب المساعدة إذا كنت بحاجة إليها." : "Don't hesitate to ask for help if you need it.");

    // Generate wellness score (0-100)
    const moodWeight = 0.4;
    const stressWeight = 0.35;
    const sleepWeight = 0.25;
    
    const moodScore = (mood_score / 5) * 100;
    const stressScore = ((10 - stress_level) / 10) * 100;
    const sleepScore = Math.min((sleep_hours / 8) * 100, 100);
    
    const wellnessScore = Math.round(
      moodScore * moodWeight + 
      stressScore * stressWeight + 
      sleepScore * sleepWeight
    );

    // Determine wellness level
    let wellnessLevel: string;
    let wellnessColor: string;
    if (wellnessScore >= 80) {
      wellnessLevel = isArabic ? 'ممتاز' : 'Excellent';
      wellnessColor = 'green';
    } else if (wellnessScore >= 60) {
      wellnessLevel = isArabic ? 'جيد' : 'Good';
      wellnessColor = 'lime';
    } else if (wellnessScore >= 40) {
      wellnessLevel = isArabic ? 'متوسط' : 'Moderate';
      wellnessColor = 'yellow';
    } else if (wellnessScore >= 20) {
      wellnessLevel = isArabic ? 'يحتاج تحسين' : 'Needs Improvement';
      wellnessColor = 'orange';
    } else {
      wellnessLevel = isArabic ? 'يحتاج دعم' : 'Needs Support';
      wellnessColor = 'red';
    }

    return new Response(
      JSON.stringify({ 
        advice,
        wellness_score: wellnessScore,
        wellness_level: wellnessLevel,
        wellness_color: wellnessColor,
        breakdown: {
          mood: Math.round(moodScore),
          stress: Math.round(stressScore),
          sleep: Math.round(sleepScore),
        }
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Wellness AI error:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
