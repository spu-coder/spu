import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { action, studentId, data } = await req.json();

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get student data
    const { data: student } = await supabase
      .from('students')
      .select('*, enrollments(*, courses(*))')
      .eq('id', studentId)
      .single();

    // Get academic records for accurate GPA
    const { data: academicRecords } = await supabase
      .from('student_academic_records')
      .select('*')
      .eq('student_id', studentId)
      .order('academic_year', { ascending: false });

    // Calculate current stats from real data
    const completedCourses = academicRecords?.filter(r => 
      r.letter_grade && !['W', 'IP', 'I'].includes(r.letter_grade)
    ) || [];

    const gradePoints: Record<string, number> = {
      'A+': 4.0, 'A': 3.75, 'A-': 3.50,
      'B+': 3.25, 'B': 3.0, 'B-': 2.75,
      'C+': 2.50, 'C': 2.25, 'C-': 2.00,
      'D+': 1.75, 'D': 1.50, 'F': 0.0, 'P': -1
    };

    // Calculate current GPA (excluding P grades)
    let totalPoints = 0;
    let totalCredits = 0;
    let equivalencyHours = 0;

    completedCourses.forEach(record => {
      const credits = record.course_credits || 3;
      const points = gradePoints[record.letter_grade] ?? 0;
      
      if (record.letter_grade === 'P') {
        equivalencyHours += credits;
      } else if (points >= 0) {
        totalPoints += points * credits;
        totalCredits += credits;
      }
    });

    const currentGpa = totalCredits > 0 ? totalPoints / totalCredits : 0;

    let result;

    switch (action) {
      case 'analyze_simulation': {
        const { courses: simulatedCourses, scenarioType } = data;
        
        // Calculate new GPA with simulated courses
        let newPoints = totalPoints;
        let newCredits = totalCredits;
        let riskFactors: Array<{ course: string; risk_en: string; risk_ar: string; severity: string }> = [];
        let recommendations_en = [];
        let recommendations_ar = [];
        
        simulatedCourses.forEach((course: any) => {
          const points = course.expectedGrade * course.credits;
          newPoints += points;
          newCredits += course.credits;
          
          // Analyze risk for each course
          if (course.expectedGrade < 2.0) {
            riskFactors.push({
              course: course.code,
              risk_en: `Low expected grade in ${course.name}`,
              risk_ar: `درجة متوقعة منخفضة في ${course.name_ar || course.name}`,
              severity: course.expectedGrade < 1.5 ? 'high' : 'medium'
            });
          }
        });

        const newGpa = newCredits > 0 ? newPoints / newCredits : 0;
        const gpaChange = newGpa - currentGpa;
        
        // Determine risk level
        let riskLevel = 'low';
        let riskColor = 'green';
        if (newGpa < 2.0) {
          riskLevel = 'critical';
          riskColor = 'red';
          recommendations_en.push('Your GPA will fall below minimum. Consider reducing course load.');
          recommendations_ar.push('معدلك سينخفض تحت الحد الأدنى. فكر بتخفيف العبء الدراسي.');
        } else if (newGpa < 2.5) {
          riskLevel = 'high';
          riskColor = 'orange';
          recommendations_en.push('GPA is at risk. Focus on core courses and seek tutoring.');
          recommendations_ar.push('المعدل في خطر. ركز على المقررات الأساسية واطلب المساعدة.');
        } else if (newGpa < 3.0) {
          riskLevel = 'medium';
          riskColor = 'yellow';
          recommendations_en.push('Aim higher to improve career opportunities.');
          recommendations_ar.push('اسعَ لأعلى لتحسين فرصك المهنية.');
        }

        // Course-specific recommendations
        if (simulatedCourses.length > 6) {
          recommendations_en.push('Heavy course load detected. Consider dropping one course.');
          recommendations_ar.push('عبء دراسي ثقيل. فكر بإسقاط مقرر واحد.');
        }

        const totalRequiredCredits = 173;
        const newTotalCredits = totalCredits + equivalencyHours + simulatedCourses.reduce((s: number, c: any) => s + c.credits, 0);
        const remainingSemesters = Math.ceil((totalRequiredCredits - newTotalCredits) / 15);

        result = {
          current_gpa: Number(currentGpa.toFixed(2)),
          projected_gpa: Number(newGpa.toFixed(2)),
          gpa_change: Number(gpaChange.toFixed(2)),
          current_credits: totalCredits + equivalencyHours,
          projected_credits: newTotalCredits,
          remaining_credits: totalRequiredCredits - newTotalCredits,
          graduation_progress: Math.min(100, (newTotalCredits / totalRequiredCredits) * 100),
          estimated_graduation_semesters: remainingSemesters,
          risk_level: riskLevel,
          risk_color: riskColor,
          risk_factors: riskFactors,
          recommendations_en,
          recommendations_ar,
          summary_en: gpaChange >= 0 
            ? `Great plan! Your GPA will ${gpaChange > 0 ? 'increase' : 'stay the same'} to ${newGpa.toFixed(2)}.`
            : `Warning: Your GPA will decrease by ${Math.abs(gpaChange).toFixed(2)} points.`,
          summary_ar: gpaChange >= 0
            ? `خطة جيدة! معدلك ${gpaChange > 0 ? 'سيرتفع' : 'سيبقى كما هو'} إلى ${newGpa.toFixed(2)}.`
            : `تحذير: معدلك سينخفض بمقدار ${Math.abs(gpaChange).toFixed(2)} نقطة.`,
          encouragement_en: gpaChange >= 0 ? 'Keep up the excellent work! 🌟' : 'You can do better! Focus and work hard 💪',
          encouragement_ar: gpaChange >= 0 ? 'استمر بالعمل الممتاز! 🌟' : 'يمكنك أن تفعل أفضل! ركز واعمل بجد 💪',
        };
        break;
      }

      case 'analyze_drop': {
        const { courseCode } = data;
        
        // Find the course in current enrollments
        const courseEnrollment = student?.enrollments?.find((e: any) => e.courses?.code === courseCode);
        
        let impact_en = [];
        let impact_ar = [];
        let recommendation = 'neutral';

        if (courseEnrollment) {
          // Check if course is prerequisite for others
          const { data: dependentCourses } = await supabase
            .from('course_prerequisites')
            .select('course_id, courses(*)')
            .eq('prerequisite_id', courseEnrollment.course_id);

          if (dependentCourses && dependentCourses.length > 0) {
            impact_en.push(`Dropping this will delay ${dependentCourses.length} courses that require it`);
            impact_ar.push(`إسقاط هذا المقرر سيؤخر ${dependentCourses.length} مقررات تعتمد عليه`);
            recommendation = 'not_recommended';
          }

          // Check graduation impact
          const credits = courseEnrollment.courses?.credits || 3;
          const newTotal = totalCredits + equivalencyHours - credits;
          const remainingSemesters = Math.ceil((173 - newTotal) / 15);

          impact_en.push(`You will need ${remainingSemesters} more semesters to graduate`);
          impact_ar.push(`ستحتاج ${remainingSemesters} فصول إضافية للتخرج`);
        }

        result = {
          course_code: courseCode,
          can_drop: true,
          impact_en,
          impact_ar,
          recommendation,
          recommendation_en: recommendation === 'not_recommended' 
            ? 'Not recommended - this course is a prerequisite for other courses'
            : 'You can drop this course without major impact',
          recommendation_ar: recommendation === 'not_recommended'
            ? 'غير موصى به - هذا المقرر متطلب لمقررات أخرى'
            : 'يمكنك إسقاط هذا المقرر بدون تأثير كبير',
          gpa_impact: 'GPA will not change (W grade)',
          gpa_impact_ar: 'المعدل لن يتغير (علامة W)',
        };
        break;
      }

      case 'analyze_retake': {
        const { courseCode, targetGrade } = data;
        
        // Find original grade
        const originalRecord = academicRecords?.find(r => r.course_code === courseCode);
        const originalGrade = originalRecord ? gradePoints[originalRecord.letter_grade] || 0 : 0;
        const credits = originalRecord?.course_credits || 3;

        // Calculate new GPA if retake succeeds
        const newPoints = totalPoints - (originalGrade * credits) + (targetGrade * credits);
        const newGpa = newPoints / totalCredits;
        const improvement = newGpa - currentGpa;

        result = {
          course_code: courseCode,
          original_grade: originalRecord?.letter_grade || 'F',
          original_points: originalGrade,
          target_grade: targetGrade,
          current_gpa: Number(currentGpa.toFixed(2)),
          projected_gpa: Number(newGpa.toFixed(2)),
          gpa_improvement: Number(improvement.toFixed(2)),
          recommendation_en: improvement > 0.1 
            ? `Retaking this course will significantly improve your GPA by ${improvement.toFixed(2)} points!`
            : 'The improvement will be minimal. Consider focusing on new courses instead.',
          recommendation_ar: improvement > 0.1
            ? `إعادة هذا المقرر ستحسن معدلك بشكل ملحوظ بمقدار ${improvement.toFixed(2)} نقطة!`
            : 'التحسن سيكون بسيطاً. فكر بالتركيز على مقررات جديدة بدلاً من ذلك.',
          worth_retaking: improvement > 0.1,
        };
        break;
      }

      case 'get_career_analysis': {
        // Get student's completed courses and skills
        const completedCourseCodes = completedCourses.map(r => r.course_code);
        
        // Get career paths
        const { data: careerPaths } = await supabase
          .from('career_paths')
          .select('*');

        // Get all course-career mappings
        const { data: courseCareerMappings } = await supabase
          .from('course_career_paths')
          .select('*, courses(*), career_paths(*)');

        // Get student's acquired skills
        const { data: studentSkills } = await supabase
          .from('student_skills')
          .select('*, skills(*)')
          .eq('student_id', studentId);

        // Calculate match for each career path
        const careerAnalysis = careerPaths?.map(path => {
          const relevantCourses = courseCareerMappings?.filter(m => m.career_path_id === path.id) || [];
          const relevantCourseCodes = relevantCourses.map(m => m.courses?.code).filter(Boolean);
          const completedRelevant = completedCourseCodes.filter(c => relevantCourseCodes.includes(c));
          
          const courseProgress = relevantCourseCodes.length > 0 
            ? (completedRelevant.length / relevantCourseCodes.length) * 100 
            : 0;

          return {
            career_path_id: path.id,
            name: path.name,
            name_ar: path.name_ar,
            course_progress: Math.round(courseProgress),
            completed_courses: completedRelevant,
            remaining_courses: relevantCourseCodes.filter(c => !completedRelevant.includes(c)),
            skill_match: studentSkills?.length || 0,
            recommendation_en: courseProgress > 50 
              ? 'You are well on track for this career path!'
              : 'Consider taking more relevant courses.',
            recommendation_ar: courseProgress > 50
              ? 'أنت في المسار الصحيح لهذا المسار المهني!'
              : 'فكر بأخذ مقررات أكثر ذات صلة.',
          };
        });

        result = {
          student_gpa: Number(currentGpa.toFixed(2)),
          completed_credits: totalCredits + equivalencyHours,
          career_paths: careerAnalysis,
          top_recommendation: careerAnalysis?.sort((a, b) => b.course_progress - a.course_progress)[0],
        };
        break;
      }

      default:
        throw new Error('Invalid action');
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: any) {
    console.error('Simulator AI error:', error);
    return new Response(JSON.stringify({ error: error?.message || 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
