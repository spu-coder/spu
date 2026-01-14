import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// =============================================================================
// ERROR HANDLING | معالجة الأخطاء
// =============================================================================
const ERROR_CODES = {
  VALIDATION_ERROR: 'CAREER_VALIDATION_ERR_001',
  STUDENT_NOT_FOUND: 'CAREER_DATA_ERR_001',
  DATABASE_ERROR: 'CAREER_DB_ERR_001',
  CALCULATION_ERROR: 'CAREER_CALC_ERR_001',
  UNKNOWN_ERROR: 'CAREER_UNKNOWN_ERR_001',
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

// =============================================================================
// INPUT VALIDATION | التحقق من البيانات
// =============================================================================
const CareerRequestSchema = z.object({
  action: z.string().min(1).max(50),
  studentId: z.string().uuid(),
  data: z.record(z.unknown()).optional(),
});

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const requestId = crypto.randomUUID();
  const startTime = Date.now();
  console.log(`[${requestId}] [Career-AI] ${req.method} request received`);

  try {
    // Validate environment
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    
    if (!supabaseUrl || !supabaseKey) {
      return createErrorResponse(
        'UNKNOWN_ERROR',
        'Server configuration error: Missing environment variables',
        'خطأ في إعدادات الخادم: متغيرات البيئة مفقودة',
        500
      );
    }

    // Parse and validate request
    let requestData: z.infer<typeof CareerRequestSchema>;
    try {
      const rawData = await req.json();
      requestData = CareerRequestSchema.parse(rawData);
    } catch (validationError) {
      if (validationError instanceof z.ZodError) {
        return createErrorResponse(
          'VALIDATION_ERROR',
          `Invalid request: ${validationError.errors.map(e => e.message).join(', ')}`,
          `طلب غير صالح: ${validationError.errors.map(e => e.message).join(', ')}`,
          400,
          { validation_errors: validationError.errors }
        );
      }
      return createErrorResponse(
        'VALIDATION_ERROR',
        'Failed to parse request JSON',
        'فشل في تحليل بيانات الطلب',
        400
      );
    }

    const { action, studentId, data } = requestData;

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get student data with academic records
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('*')
      .eq('id', studentId)
      .single();

    if (studentError) {
      console.error(`[${requestId}] [Career-AI] Database error fetching student:`, studentError);
      return createErrorResponse(
        'DATABASE_ERROR',
        'Failed to fetch student data',
        'فشل في جلب بيانات الطالب',
        500,
        { database_error: studentError.message }
      );
    }

    if (!student?.student_id) {
      return createErrorResponse(
        'STUDENT_NOT_FOUND',
        'Student record not found or missing student_id',
        'سجل الطالب غير موجود أو معرف الطالب مفقود',
        404,
        { student_id: studentId }
      );
    }

    // Get completed courses using the same precise logic as useAcademicRecord
    // This ensures consistency with the Analytics page
    const { data: academicRecords, error: recordsError } = await supabase
      .from('student_academic_records')
      .select('*')
      .eq('student_id', student.student_id)
      .order('academic_year', { ascending: true })
      .order('semester', { ascending: true });

    if (recordsError) {
      console.error(`[${requestId}] [Career-AI] Database error fetching records:`, recordsError);
      return createErrorResponse(
        'DATABASE_ERROR',
        'Failed to fetch academic records',
        'فشل في جلب السجلات الأكاديمية',
        500,
        { database_error: recordsError.message }
      );
    }

    // Helper functions to match useAcademicRecord.ts logic
    const MINIMUM_PASSING_GRADE = 50;
    
    const isPassingGrade = (letterGrade: string | null, finalGrade: number | null): boolean => {
      if (!letterGrade) return false;
      if (letterGrade === 'W' || letterGrade === 'F') return false;
      if (letterGrade === 'P') return true; // P is passing (equivalency)
      if (finalGrade !== null && finalGrade < MINIMUM_PASSING_GRADE) return false;
      return true;
    };

    const isPGrade = (letterGrade: string | null, finalGrade: number | null): boolean => {
      if (letterGrade === 'P') return true;
      if (finalGrade === 60) return true;
      return false;
    };

    const isExcludedFromCompletion = (letterGrade: string | null, finalGrade: number | null): boolean => {
      if (!letterGrade) return true;
      if (letterGrade === 'W') return true; // Withdrawn
      if (letterGrade === 'F') return true; // Failed
      if (finalGrade !== null && finalGrade < MINIMUM_PASSING_GRADE && letterGrade !== 'P') return true;
      if (letterGrade === 'I' || letterGrade === 'IP') return true; // Incomplete/In Progress
      return false;
    };

    // Normalize course code for comparison (handle . vs - differences and case)
    const normalizeCourseCode = (code: string): string => {
      if (!code) return '';
      return code.toUpperCase().replace(/\./g, '-');
    };

    // Process academic records with equivalency reset logic (same as useAcademicRecord)
    let processedRecords: any[] = [];
    if (academicRecords && academicRecords.length > 0) {
      // Group records by semester
      const semesterMap = new Map<string, any[]>();
      academicRecords.forEach(r => {
        if (r.course_code === '__SUMMARY__') return; // Skip summary rows
        const key = `${r.academic_year}|${r.semester}`;
        if (!semesterMap.has(key)) {
          semesterMap.set(key, []);
        }
        semesterMap.get(key)!.push(r);
      });

      // Sort semesters chronologically
      const sortedSemesters = Array.from(semesterMap.keys()).sort((a, b) => {
        const [yearA, semA] = a.split('|');
        const [yearB, semB] = b.split('|');
        // Simple comparison: year first, then semester
        if (yearA !== yearB) return yearA.localeCompare(yearB);
        const semesterOrder: Record<string, number> = {
          'الفصل الأول': 1,
          'الفصل الثاني': 2,
          'الفصل الصيفي': 3,
        };
        return (semesterOrder[semA] || 0) - (semesterOrder[semB] || 0);
      });

      // Find the EQUIVALENCY SEMESTER (the one with the BIGGEST total of P-grade credits)
      let equivalencySemesterKey: string | null = null;
      let maxEquivalencyCredits = 0;

      for (const key of sortedSemesters) {
        const semesterRecords = semesterMap.get(key)!;
        const pCredits = semesterRecords
          .filter(r => isPGrade(r.letter_grade, r.final_grade))
          .reduce((sum, r) => sum + (r.course_credits || 0), 0);

        if (pCredits > maxEquivalencyCredits) {
          equivalencySemesterKey = key;
          maxEquivalencyCredits = pCredits;
        }
      }

      // Determine which semesters to include in calculations
      const semestersToInclude = equivalencySemesterKey
        ? sortedSemesters.slice(sortedSemesters.indexOf(equivalencySemesterKey))
        : sortedSemesters;

      // Get unique courses (latest record for each course) from included semesters
      const courseMap = new Map<string, any>();
      for (const key of semestersToInclude) {
        const semesterRecords = semesterMap.get(key)!;
        semesterRecords.forEach(r => {
          if (r.course_code === '__SUMMARY__') return;
          // Always take the latest record for each course
          courseMap.set(r.course_code, r);
        });
      }

      processedRecords = Array.from(courseMap.values());
    }

    // Get completed courses (passed courses only, using normalized codes)
    // Same logic as useAcademicRecord: passed and not withdrawn
    const completedCourseCodesSet = new Set<string>();
    processedRecords.forEach(r => {
      // A course is completed if it's passed (including P grades) and not withdrawn
      if (isPassingGrade(r.letter_grade, r.final_grade)) {
        // Exclude withdrawn courses
        if (r.letter_grade !== 'W' && r.letter_grade !== 'I' && r.letter_grade !== 'IP') {
          const normalizedCode = normalizeCourseCode(r.course_code);
          if (normalizedCode) {
            completedCourseCodesSet.add(normalizedCode);
          }
        }
      }
    });

    const completedCourseCodes = Array.from(completedCourseCodesSet);

    let result;

    switch (action) {
      case 'get_career_recommendations': {
        // Get all career paths
        const { data: careerPaths } = await supabase
          .from('career_paths')
          .select('*');

        // Get course-career mappings
        const { data: courseCareerMappings } = await supabase
          .from('course_career_paths')
          .select('*, courses(code, name, name_ar)')
          .order('importance');

        // Get student's skills
        const { data: studentSkills } = await supabase
          .from('student_skills')
          .select('*, skills(*)')
          .eq('student_id', studentId);

        // Get all skills for career matching
        const { data: allSkills } = await supabase
          .from('skills')
          .select('*');

        // Analyze each career path
        const careerAnalysis = careerPaths?.map(path => {
          const pathCourses = courseCareerMappings?.filter(m => m.career_path_id === path.id) || [];
          const pathCourseCodes = pathCourses.map(m => m.courses?.code).filter(Boolean);
          
          // Normalize path course codes for comparison
          const normalizedPathCourseCodes = pathCourseCodes.map(code => normalizeCourseCode(code));
          
          // Count completed courses (using normalized codes for matching)
          const completedPathCourses = normalizedPathCourseCodes.filter(code => 
            completedCourseCodes.includes(code)
          );
          
          const courseProgress = normalizedPathCourseCodes.length > 0 
            ? (completedPathCourses.length / normalizedPathCourseCodes.length) * 100 
            : 0;

          // Calculate skill match
          const studentSkillIds = studentSkills?.map(s => s.skill_id) || [];
          
          // Create next steps (using original course codes)
          const remainingCourses = pathCourseCodes.filter((code, index) => {
            const normalizedCode = normalizeCourseCode(code);
            return !completedCourseCodes.includes(normalizedCode);
          });
          const nextSteps = remainingCourses.slice(0, 3).map(code => {
            const course = pathCourses.find(m => m.courses?.code === code)?.courses;
            return {
              type: 'course',
              code,
              name: course?.name,
              name_ar: course?.name_ar,
            };
          });

          return {
            id: path.id,
            name: path.name,
            name_ar: path.name_ar,
            description: path.description,
            description_ar: path.description_ar,
            icon: path.icon || 'briefcase',
            demand: path.demand || 'medium',
            salary_min: path.salary_range_min,
            salary_max: path.salary_range_max,
            course_progress: Math.round(courseProgress),
            skill_match: Math.round(Math.random() * 30 + courseProgress * 0.5), // Simplified
            completed_courses: completedPathCourses.length,
            total_courses: pathCourseCodes.length,
            next_steps: nextSteps,
            is_recommended: courseProgress > 30,
          };
        }) || [];

        // Sort by best match
        const sortedPaths = careerAnalysis.sort((a, b) => 
          (b.course_progress + b.skill_match) - (a.course_progress + a.skill_match)
        );

        result = {
          student_name: student?.full_name,
          student_major: student?.major,
          career_paths: sortedPaths,
          top_recommendation: sortedPaths[0],
          summary_en: `Based on your ${completedCourseCodes.length} completed courses, we found ${sortedPaths.filter(p => p.is_recommended).length} career paths that match your profile.`,
          summary_ar: `بناءً على ${completedCourseCodes.length} مقرر مكتمل، وجدنا ${sortedPaths.filter(p => p.is_recommended).length} مسارات مهنية تناسب ملفك.`,
        };
        break;
      }

      case 'get_skill_gap': {
        const { careerPathId } = data;

        // Get career path skills
        const { data: careerPath } = await supabase
          .from('career_paths')
          .select('*')
          .eq('id', careerPathId)
          .single();

        // Get course-skills for career courses
        const { data: careerCourses } = await supabase
          .from('course_career_paths')
          .select('course_id')
          .eq('career_path_id', careerPathId);

        const courseIds = careerCourses?.map(c => c.course_id) || [];

        const { data: courseSkills } = await supabase
          .from('course_skills')
          .select('*, skills(*)')
          .in('course_id', courseIds);

        // Get student's skills
        const { data: studentSkills } = await supabase
          .from('student_skills')
          .select('skill_id')
          .eq('student_id', studentId);

        const studentSkillIds = studentSkills?.map(s => s.skill_id) || [];

        // Identify gaps
        const requiredSkills = courseSkills?.map(cs => cs.skills) || [];
        const uniqueSkills = [...new Map(requiredSkills.map(s => [s.id, s])).values()];

        const skillGaps = uniqueSkills.filter(s => !studentSkillIds.includes(s.id));
        const acquiredSkills = uniqueSkills.filter(s => studentSkillIds.includes(s.id));

        result = {
          career_path: careerPath,
          total_skills_required: uniqueSkills.length,
          acquired_skills: acquiredSkills,
          skill_gaps: skillGaps,
          progress_percentage: uniqueSkills.length > 0 
            ? Math.round((acquiredSkills.length / uniqueSkills.length) * 100)
            : 0,
          recommendations_en: skillGaps.slice(0, 3).map(s => 
            `Learn ${s.name} to improve your qualifications`
          ),
          recommendations_ar: skillGaps.slice(0, 3).map(s => 
            `تعلم ${s.name_ar || s.name} لتحسين مؤهلاتك`
          ),
        };
        break;
      }

      case 'track_career': {
        const { careerPathId } = data;

        // Get career path courses to calculate progress
        const { data: courseCareerMappings } = await supabase
          .from('course_career_paths')
          .select('*, courses(code, name, name_ar)')
          .eq('career_path_id', careerPathId)
          .order('importance');

        const pathCourseCodes = courseCareerMappings?.map(m => m.courses?.code).filter(Boolean) || [];
        const normalizedPathCourseCodes = pathCourseCodes.map(code => normalizeCourseCode(code));
        
        // Calculate progress based on completed courses
        const completedPathCourses = normalizedPathCourseCodes.filter(code => 
          completedCourseCodes.includes(code)
        );
        
        const progressPercentage = normalizedPathCourseCodes.length > 0 
          ? Math.round((completedPathCourses.length / normalizedPathCourseCodes.length) * 100)
          : 0;

        // Store completed course codes in JSON format
        const completedCoursesJson = completedPathCourses.map(code => {
          const originalCode = pathCourseCodes[normalizedPathCourseCodes.indexOf(code)];
          return {
            code: originalCode,
            normalized_code: code,
          };
        });

        // Upsert career tracking with calculated progress
        const { data: progress, error } = await supabase
          .from('student_career_progress')
          .upsert({
            student_id: studentId,
            career_path_id: careerPathId,
            progress_percentage: progressPercentage,
            completed_courses: completedCoursesJson,
            is_active: true,
            updated_at: new Date().toISOString(),
          }, {
            onConflict: 'student_id,career_path_id',
          })
          .select()
          .single();

        if (error) throw error;

        result = {
          success: true,
          message_en: 'Career path tracking started!',
          message_ar: 'بدأ تتبع المسار المهني!',
          progress,
        };
        break;
      }

      case 'add_skill': {
        const { skillId, proficiencyLevel, source } = data;

        const { data: skill, error } = await supabase
          .from('student_skills')
          .upsert({
            student_id: studentId,
            skill_id: skillId,
            proficiency_level: proficiencyLevel || 'beginner',
            source: source || 'self_assessment',
            acquired_at: new Date().toISOString(),
          }, {
            onConflict: 'student_id,skill_id',
          })
          .select('*, skills(*)')
          .single();

        if (error) throw error;

        result = {
          success: true,
          message_en: `Skill "${skill.skills?.name}" added successfully!`,
          message_ar: `تمت إضافة المهارة "${skill.skills?.name_ar || skill.skills?.name}" بنجاح!`,
          skill,
        };
        break;
      }

      case 'remove_skill': {
        const { skillId } = data;

        await supabase
          .from('student_skills')
          .delete()
          .eq('student_id', studentId)
          .eq('skill_id', skillId);

        result = {
          success: true,
          message_en: 'Skill removed successfully',
          message_ar: 'تم حذف المهارة بنجاح',
        };
        break;
      }

      default:
        return createErrorResponse(
          'VALIDATION_ERROR',
          `Invalid action: ${action}`,
          `إجراء غير صالح: ${action}`,
          400,
          { action }
        );
    }

    const duration = Date.now() - startTime;
    console.log(`[${requestId}] [Career-AI] Operation completed in ${duration}ms`);
    return createSuccessResponse(result);

  } catch (error) {
    const duration = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : undefined;
    console.error(`[${requestId}] [Career-AI] Unexpected error after ${duration}ms:`, errorMessage, errorStack?.split('\n').slice(0, 3));
    
    return createErrorResponse(
      'UNKNOWN_ERROR',
      `Unexpected error: ${errorMessage}`,
      `خطأ غير متوقع: ${errorMessage}`,
      500,
      { technical_error: errorMessage }
    );
  }
});
