import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const AI_GATEWAY_URL = 'https://ai.gateway.lovable.dev/v1/chat/completions';
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

interface MatchRequest {
  student_id: string;
  action: 'recommend_peers' | 'suggest_message' | 'analyze_compatibility' | 'recommend_groups';
  target_id?: string;
  context?: {
    current_courses?: string[];
    learning_style?: string;
    goals?: string[];
    availability?: string[];
  };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const request: MatchRequest = await req.json();
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get student data
    const { data: student } = await supabase
      .from('students')
      .select(`
        id, student_id, department, major, year_level, gpa, xp_points,
        profiles:user_id (full_name, full_name_ar)
      `)
      .eq('id', request.student_id)
      .single();

    if (!student) {
      return new Response(
        JSON.stringify({ error: 'Student not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const profile = Array.isArray(student.profiles) ? student.profiles[0] : student.profiles;
    const studentName = profile?.full_name || 'Student';

    // Get student's courses
    const { data: studentCourses } = await supabase
      .from('student_academic_records')
      .select('course_code, course_name, letter_grade')
      .eq('student_id', student.student_id)
      .not('letter_grade', 'eq', 'W');

    const coursesList = studentCourses?.map(c => c.course_code).join(', ') || 'Unknown';

    let prompt = '';
    let systemPrompt = `أنت مستشار ذكي لمطابقة الأقران في بيئة جامعية. تساعد الطلاب في إيجاد شركاء دراسة متوافقين.
You are an intelligent peer matching advisor in a university setting. You help students find compatible study partners.

Current Student Info:
- Name: ${studentName}
- Department: ${student.department}
- Major: ${student.major || 'Undeclared'}
- Year: ${student.year_level}
- GPA: ${student.gpa || 'N/A'}
- Current Courses: ${coursesList}
`;

    if (request.action === 'recommend_peers') {
      // Get potential peers
      const { data: potentialPeers } = await supabase
        .from('students')
        .select(`
          id, student_id, department, major, year_level, gpa,
          profiles:user_id (full_name, full_name_ar)
        `)
        .neq('id', request.student_id)
        .limit(20);

      const peersInfo = potentialPeers?.map(p => {
        const pProfile = Array.isArray(p.profiles) ? p.profiles[0] : p.profiles;
        return `ID: ${p.id}, Name: ${pProfile?.full_name || 'Unknown'}, Dept: ${p.department}, Major: ${p.major}, Year: ${p.year_level}, GPA: ${p.gpa || 'N/A'}`;
      }).join('\n');

      prompt = `Based on the student's profile and courses, recommend the top 5 most compatible study partners from this list:
${peersInfo}

Provide recommendations in JSON format:
{
  "recommendations": [
    {
      "peer_id": "uuid",
      "compatibility_score": 85,
      "reasons_en": ["Same major", "Similar GPA"],
      "reasons_ar": ["نفس التخصص", "معدل متقارب"],
      "suggested_activities": ["Study sessions", "Project collaboration"]
    }
  ],
  "summary_en": "Brief summary of why these peers are recommended",
  "summary_ar": "ملخص مختصر لسبب التوصية بهؤلاء الأقران"
}`;

    } else if (request.action === 'suggest_message') {
      prompt = `Suggest a friendly connection message for this student to send to a potential study partner. The message should be professional yet warm.

Provide in JSON format:
{
  "messages": [
    {
      "tone": "friendly",
      "message_en": "English message",
      "message_ar": "رسالة بالعربية"
    },
    {
      "tone": "professional",
      "message_en": "English message",
      "message_ar": "رسالة بالعربية"
    },
    {
      "tone": "casual",
      "message_en": "English message", 
      "message_ar": "رسالة بالعربية"
    }
  ]
}`;

    } else if (request.action === 'analyze_compatibility') {
      if (!request.target_id) {
        return new Response(
          JSON.stringify({ error: 'Target ID required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { data: target } = await supabase
        .from('students')
        .select(`
          id, student_id, department, major, year_level, gpa,
          profiles:user_id (full_name, full_name_ar)
        `)
        .eq('id', request.target_id)
        .single();

      if (!target) {
        return new Response(
          JSON.stringify({ error: 'Target not found' }),
          { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const targetProfile = Array.isArray(target.profiles) ? target.profiles[0] : target.profiles;

      // Get target's courses
      const { data: targetCourses } = await supabase
        .from('student_academic_records')
        .select('course_code')
        .eq('student_id', target.student_id)
        .not('letter_grade', 'eq', 'W');

      const sharedCourses = studentCourses?.filter(c => 
        targetCourses?.some(tc => tc.course_code === c.course_code)
      ) || [];

      prompt = `Analyze the compatibility between these two students for studying together:

Student 1: ${studentName}
- Department: ${student.department}
- Major: ${student.major}
- Year: ${student.year_level}
- GPA: ${student.gpa}
- Courses: ${coursesList}

Student 2: ${targetProfile?.full_name || 'Unknown'}
- Department: ${target.department}
- Major: ${target.major}
- Year: ${target.year_level}
- GPA: ${target.gpa}

Shared Courses: ${sharedCourses.map(c => c.course_code).join(', ') || 'None'}

Provide analysis in JSON format:
{
  "overall_score": 85,
  "breakdown": {
    "academic_match": 80,
    "course_overlap": 90,
    "level_compatibility": 85
  },
  "strengths_en": ["List of strengths"],
  "strengths_ar": ["قائمة نقاط القوة"],
  "potential_challenges_en": ["List of challenges"],
  "potential_challenges_ar": ["قائمة التحديات المحتملة"],
  "study_suggestions_en": ["Specific study activity suggestions"],
  "study_suggestions_ar": ["اقتراحات أنشطة دراسية محددة"],
  "summary_en": "Overall compatibility summary",
  "summary_ar": "ملخص التوافق العام"
}`;

    } else if (request.action === 'recommend_groups') {
      const { data: groups } = await supabase
        .from('study_groups')
        .select(`
          *,
          courses:course_id (code, name, name_ar)
        `)
        .eq('is_public', true)
        .limit(20);

      const groupsInfo = groups?.map(g => 
        `ID: ${g.id}, Name: ${g.name}, Course: ${g.courses?.code || 'General'}, Members: ${g.max_members}`
      ).join('\n');

      prompt = `Based on the student's profile and courses, recommend study groups that would be most beneficial:

Available Groups:
${groupsInfo}

Provide recommendations in JSON format:
{
  "recommendations": [
    {
      "group_id": "uuid",
      "match_score": 90,
      "reasons_en": ["Relevant to current courses"],
      "reasons_ar": ["مرتبط بالمقررات الحالية"]
    }
  ],
  "new_group_suggestions_en": ["Suggestions for new groups the student could create"],
  "new_group_suggestions_ar": ["اقتراحات لمجموعات جديدة يمكن للطالب إنشاؤها"]
}`;
    }

    const response = await fetch(AI_GATEWAY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        // ⭐ UPGRADED: Use google/gemini-3-pro-preview for best peer matching analysis
        model: 'google/gemini-3-pro-preview',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 4000, // ⭐ UPGRADED from 2000 to 4000 tokens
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

    return new Response(
      JSON.stringify({ success: true, action: request.action, data: result }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: unknown) {
    console.error('Error in peer-matching-ai:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
