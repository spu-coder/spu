import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { getRestrictedCorsHeaders, createErrorResponse, ERROR_CODES } from "../_shared/cors.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface CheckAchievementsRequest {
  student_id?: string;
  user_id?: string;
  trigger_event?: 'chat' | 'login' | 'course_view' | 'study_group' | 'deadline_completed' | 'gpa_updated' | 'level_up';
  metadata?: Record<string, any>;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    const corsHeaders = getRestrictedCorsHeaders(req);
    return new Response(null, { headers: corsHeaders });
  }

  const corsHeaders = getRestrictedCorsHeaders(req);

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return createErrorResponse(
        ERROR_CODES.AUTH_REQUIRED,
        "Authentication required",
        "مطلوب تسجيل الدخول",
        401,
        corsHeaders
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return createErrorResponse(
        ERROR_CODES.AUTH_REQUIRED,
        "Invalid authentication",
        "مصادقة غير صحيحة",
        401,
        corsHeaders
      );
    }

    const request: CheckAchievementsRequest = await req.json();
    let studentId = request.student_id;

    // If no student_id provided, find it from user_id
    if (!studentId) {
      const { data: student, error: studentError } = await supabase
        .from('students')
        .select('id')
        .eq('user_id', request.user_id || user.id)
        .single();

      if (studentError || !student) {
        return createErrorResponse(
          ERROR_CODES.NOT_FOUND,
          "Student not found",
          "لم يتم العثور على الطالب",
          404,
          corsHeaders
        );
      }
      studentId = student.id;
    }

    // Get all active achievements
    const { data: achievements, error: achievementsError } = await supabase
      .from('achievements')
      .select('*')
      .eq('is_active', true);

    if (achievementsError) throw achievementsError;

    // Get student data
    const { data: student, error: studentDataError } = await supabase
      .from('students')
      .select('*')
      .eq('id', studentId)
      .single();

    if (studentDataError || !student) {
      return createErrorResponse(
        ERROR_CODES.NOT_FOUND,
        "Student data not found",
        "لم يتم العثور على بيانات الطالب",
        404,
        corsHeaders
      );
    }

    // Get already earned achievements
    const { data: earnedAchievements, error: earnedError } = await supabase
      .from('student_achievements')
      .select('achievement_id')
      .eq('student_id', studentId);

    if (earnedError) throw earnedError;

    const earnedIds = new Set(earnedAchievements?.map(e => e.achievement_id) || []);

    // Check each achievement condition
    const newlyUnlocked: string[] = [];
    let totalXpAdded = 0;

    for (const achievement of achievements || []) {
      // Skip if already earned
      if (earnedIds.has(achievement.id)) continue;

      // Check condition based on condition_type
      let conditionMet = false;

      switch (achievement.condition_type) {
        case 'xp_points':
          const xpTarget = (achievement.condition_value as any)?.target || 0;
          conditionMet = (student.xp_points || 0) >= xpTarget;
          break;

        case 'level':
          const levelTarget = (achievement.condition_value as any)?.target || 0;
          conditionMet = (student.level || 1) >= levelTarget;
          break;

        case 'streak_days':
          const streakTarget = (achievement.condition_value as any)?.target || 0;
          conditionMet = (student.streak_days || 0) >= streakTarget;
          break;

        case 'chat_messages':
          const chatTarget = (achievement.condition_value as any)?.count || 0;
          // Count chat messages - this is a simplified version
          // You might want to track this in a separate table
          const { count: chatCount } = await supabase
            .from('chat_messages')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', student.user_id);
          conditionMet = (chatCount || 0) >= chatTarget;
          break;

        case 'course_enrollments':
          const courseTarget = (achievement.condition_value as any)?.count || 0;
          const { count: courseCount } = await supabase
            .from('student_course_enrollments')
            .select('*', { count: 'exact', head: true })
            .eq('student_id', studentId);
          conditionMet = (courseCount || 0) >= courseTarget;
          break;

        case 'gpa':
          const gpaTarget = (achievement.condition_value as any)?.target || 0;
          conditionMet = (student.gpa || 0) >= gpaTarget;
          break;

        case 'event_trigger':
          const triggerEvent = (achievement.condition_value as any)?.event;
          // Only check event_trigger if trigger_event is provided, otherwise skip
          if (request.trigger_event) {
            conditionMet = request.trigger_event === triggerEvent;
          } else {
            // If no trigger_event provided, skip event_trigger achievements
            continue;
          }
          break;

        case 'deadline_completed':
          const deadlineTarget = (achievement.condition_value as any)?.count || 0;
          const { count: deadlineCount } = await supabase
            .from('deadlines')
            .select('*', { count: 'exact', head: true })
            .eq('student_id', studentId)
            .eq('is_completed', true);
          conditionMet = (deadlineCount || 0) >= deadlineTarget;
          break;

        default:
          // Unknown condition type, skip
          continue;
      }

      if (conditionMet) {
        // Award achievement
        const { error: insertError } = await supabase
          .from('student_achievements')
          .insert({
            student_id: studentId,
            achievement_id: achievement.id,
            earned_at: new Date().toISOString(),
          });

        if (!insertError) {
          newlyUnlocked.push(achievement.id);

          // Add XP points
          const xpReward = achievement.xp_reward || 0;
          totalXpAdded += xpReward;

          // Update student XP and level
          const newXp = (student.xp_points || 0) + xpReward;
          const newLevel = Math.floor(newXp / 500) + 1;

          await supabase
            .from('students')
            .update({
              xp_points: newXp,
              level: newLevel,
            })
            .eq('id', studentId);
        }
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        newly_unlocked: newlyUnlocked,
        xp_added: totalXpAdded,
        message: newlyUnlocked.length > 0 
          ? `Unlocked ${newlyUnlocked.length} achievement(s)!`
          : "No new achievements unlocked",
        message_ar: newlyUnlocked.length > 0
          ? `تم فتح ${newlyUnlocked.length} إنجاز(ات)!`
          : "لم يتم فتح إنجازات جديدة",
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );

  } catch (error) {
    console.error('Error checking achievements:', error);
    return createErrorResponse(
      ERROR_CODES.UNKNOWN_ERR,
      error instanceof Error ? error.message : "Unknown error occurred",
      "حدث خطأ غير معروف",
      500,
      corsHeaders
    );
  }
});