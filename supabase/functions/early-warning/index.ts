import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// =============================================================================
// CORS CONFIGURATION | إعدادات CORS
// =============================================================================
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

// =============================================================================
// ERROR HANDLING | معالجة الأخطاء
// =============================================================================
const ERROR_CODES = {
  VALIDATION_ERROR: 'EARLY_WARNING_VALIDATION_ERR_001',
  DATABASE_ERROR: 'EARLY_WARNING_DB_ERR_001',
  CONFIG_ERROR: 'EARLY_WARNING_CONFIG_ERR_001',
  UNKNOWN_ERROR: 'EARLY_WARNING_UNKNOWN_ERR_001',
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
    JSON.stringify({ success: true, data }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}

interface StudentRisk {
  studentId: string;
  studentName: string;
  userId: string;
  gpa: number;
  riskLevel: 'high' | 'medium' | 'low';
  riskFactors: string[];
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const requestId = crypto.randomUUID();
  const startTime = Date.now();
  console.log(`[${requestId}] [Early-Warning] ${req.method} request received`);

  try {
    // Validate environment
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    
    if (!supabaseUrl || !supabaseServiceKey) {
      return createErrorResponse(
        'CONFIG_ERROR',
        'Server configuration error: Missing environment variables',
        'خطأ في إعدادات الخادم: متغيرات البيئة مفقودة',
        500
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    console.log(`[${requestId}] Starting early warning check...`);

    // Get all users with advisor/admin roles to exclude them from students list
    const { data: nonStudents, error: rolesError } = await supabase
      .from('user_roles')
      .select('user_id')
      .in('role', ['advisor', 'admin']);

    if (rolesError) {
      console.error(`[${requestId}] Database error fetching roles:`, rolesError);
      return createErrorResponse(
        'DATABASE_ERROR',
        'Failed to fetch user roles',
        'فشل في جلب أدوار المستخدمين',
        500,
        { database_error: rolesError.message }
      );
    }

    const nonStudentUserIds = new Set(nonStudents?.map(r => r.user_id) || []);
    console.log(`Found ${nonStudentUserIds.size} non-student users (advisors/admins) to exclude`);

    // Get all students with their profiles
    const { data: allStudents, error: studentsError } = await supabase
      .from('students')
      .select(`
        id,
        user_id,
        student_id,
        gpa,
        year_level,
        department,
        streak_days,
        total_credits
      `);

    if (studentsError) {
      console.error(`[${requestId}] Database error fetching students:`, studentsError);
      return createErrorResponse(
        'DATABASE_ERROR',
        'Failed to fetch students',
        'فشل في جلب بيانات الطلاب',
        500,
        { database_error: studentsError.message }
      );
    }

    console.log(`Found ${allStudents?.length || 0} total records in students table`);

    // Filter out advisors and admins - only keep real students
    const students = (allStudents || []).filter(s => {
      // If user_id is null, it's a student without account - include it
      if (!s.user_id) return true;
      // If user_id exists and is NOT in non-student list, include it
      return !nonStudentUserIds.has(s.user_id);
    });

    console.log(`Found ${students.length} actual students after filtering (excluded ${(allStudents?.length || 0) - students.length} advisors/admins)`);

    // Get all advisors for notifications
    const advisorIds = Array.from(nonStudentUserIds).filter(id => {
      // Only include advisors (not admins if needed, but we'll include both)
      return true;
    });
    console.log(`Found ${advisorIds.length} advisors/admins for notifications`);

    // Get profiles for student names (only for students who have accounts)
    const studentUserIds = students
      .map(s => s.user_id)
      .filter((id): id is string => id !== null && id !== undefined);
    
    let profileMap = new Map();
    if (studentUserIds.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name, full_name_ar')
        .in('user_id', studentUserIds);

      profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);
    }

    // Get latest GPA for each student from academic records
    const studentIds = students.map(s => s.student_id);
    let gpaMap = new Map<string, number>();
    
    if (studentIds.length > 0) {
      // Get latest cumulative GPA from academic records for each student
      const { data: latestGPAs } = await supabase
        .from('student_academic_records')
        .select('student_id, cumulative_gpa_points, academic_year, semester')
        .in('student_id', studentIds)
        .not('cumulative_gpa_points', 'is', null)
        .order('academic_year', { ascending: false })
        .order('semester', { ascending: false });

      // Get the latest GPA for each student
      if (latestGPAs) {
        const seen = new Set<string>();
        for (const record of latestGPAs) {
          if (!seen.has(record.student_id)) {
            gpaMap.set(record.student_id, Number(record.cumulative_gpa_points) || 0);
            seen.add(record.student_id);
          }
        }
      }
    }

    // Analyze each student for risk factors
    const atRiskStudents: StudentRisk[] = [];

    for (const student of students || []) {
      // Get GPA: prefer from academic records, fallback to students table, default to 0
      const academicGPA = gpaMap.get(student.student_id);
      const gpa = academicGPA !== undefined ? academicGPA : (Number(student.gpa) || 0);
      
      const riskFactors: string[] = [];
      
      // Determine risk level based on GPA
      let riskLevel: 'high' | 'medium' | 'low';
      
      if (gpa < 1.5 && gpa > 0) { // Only if GPA > 0 (has actual data)
        riskFactors.push('المعدل التراكمي أقل من 1.5 - خطر الفصل');
        riskLevel = 'high';
      } else if (gpa < 2.0 && gpa > 0) {
        riskFactors.push('المعدل التراكمي أقل من 2.0 - إنذار أكاديمي');
        riskLevel = 'medium';
      } else if (gpa < 2.5 && gpa > 0) {
        riskFactors.push('المعدل التراكمي يحتاج للتحسين');
        riskLevel = 'medium';
      } else {
        // If GPA is 0 or null, skip this student (no academic data yet)
        if (gpa === 0) continue;
        riskLevel = 'low';
      }

      // Check activity streak (only if student has account)
      if (student.user_id && student.streak_days === 0) {
        riskFactors.push('لم يسجل دخول منذ فترة');
      }

      // Only include students with risk factors and actual GPA data
      if (riskFactors.length > 0 && (riskLevel === 'high' || riskLevel === 'medium') && gpa > 0) {
        // Get student name: if has profile (opened account), show name, otherwise show student_id
        let studentName = student.student_id; // Default: show student ID
        if (student.user_id) {
          const profile = profileMap.get(student.user_id);
          if (profile) {
            studentName = profile.full_name_ar || profile.full_name || student.student_id;
          }
        }
        
        atRiskStudents.push({
          studentId: student.id,
          studentName: studentName,
          userId: student.user_id || '',
          gpa,
          riskLevel,
          riskFactors,
        });
      }
    }

    console.log(`Found ${atRiskStudents.length} at-risk students`);

    // Create notifications for advisors about high-risk students
    const notifications: any[] = [];
    const highRiskStudents = atRiskStudents.filter(s => s.riskLevel === 'high');

    if (highRiskStudents.length > 0) {
      for (const advisorId of advisorIds) {
        for (const student of highRiskStudents) {
          notifications.push({
            user_id: advisorId,
            title: 'تنبيه: طالب معرض للخطر',
            title_ar: 'تنبيه: طالب معرض للخطر',
            message: `الطالب ${student.studentName} بمعدل ${student.gpa.toFixed(2)} يحتاج تدخل عاجل`,
            message_ar: `الطالب ${student.studentName} بمعدل ${student.gpa.toFixed(2)} يحتاج تدخل عاجل`,
            type: 'warning',
            link: '/advisor-dashboard',
          });
        }
      }
    }

    // Insert notifications if any
    if (notifications.length > 0) {
      const { error: notifyError } = await supabase
        .from('notifications')
        .insert(notifications);

      if (notifyError) {
        console.error('Error creating notifications:', notifyError);
      } else {
        console.log(`Created ${notifications.length} notifications`);
      }
    }

    const duration = Date.now() - startTime;
    console.log(`[${requestId}] Early warning check completed in ${duration}ms`);
    
    return createSuccessResponse({
      totalStudents: students.length,
      atRiskCount: atRiskStudents.length,
      highRiskCount: highRiskStudents.length,
      notificationsCreated: notifications.length,
      atRiskStudents: atRiskStudents.map(s => ({
        name: s.studentName,
        gpa: s.gpa,
        riskLevel: s.riskLevel,
        factors: s.riskFactors,
      })),
    });

  } catch (error) {
    const duration = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : undefined;
    console.error(`[${requestId}] Early warning check failed after ${duration}ms:`, errorMessage, errorStack?.split('\n').slice(0, 3));
    
    return createErrorResponse(
      'UNKNOWN_ERROR',
      `Unexpected error: ${errorMessage}`,
      `حدث خطأ غير متوقع: ${errorMessage}`,
      500,
      { technical_error: errorMessage }
    );
  }
});
