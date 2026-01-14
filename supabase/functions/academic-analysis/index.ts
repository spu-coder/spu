import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// =============================================================================
// ERROR HANDLING
// =============================================================================
const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERR_001',
  ACTION_NOT_FOUND: 'ACTION_ERR_001',
  COURSE_NOT_FOUND: 'DATA_ERR_001',
  CALCULATION_ERROR: 'CALC_ERR_001',
  DATABASE_ERROR: 'DB_ERR_001',
  UNKNOWN_ERROR: 'UNKNOWN_ERR_001',
};

function createErrorResponse(code: string, message: string, message_ar: string, status: number, details?: Record<string, unknown>) {
  return new Response(
    JSON.stringify({
      success: false,
      error: { code, message, message_ar, ...(details && { details }) }
    }),
    { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}

function createSuccessResponse(data: unknown) {
  return new Response(
    JSON.stringify({ success: true, data }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}

// =============================================================================
// INPUT VALIDATION SCHEMAS
// =============================================================================
const GradeEntrySchema = z.object({
  course_code: z.string().max(20).optional(),
  grade: z.union([z.number().min(0).max(100), z.string().max(3)]),
  credits: z.number().min(1).max(10),
});

const CalculateGPASchema = z.object({
  grades: z.array(GradeEntrySchema).min(1).max(100),
});

const AnalyzePlanSchema = z.object({
  student_id: z.string().uuid(),
  department: z.string().min(1).max(100),
});

const SimulateDropSchema = z.object({
  student_id: z.string().uuid(),
  course_code: z.string().min(1).max(20),
  current_gpa: z.number().min(0).max(4),
  current_credits: z.number().min(0).max(500),
});

const SimulateRetakeSchema = z.object({
  current_gpa: z.number().min(0).max(4),
  current_credits: z.number().min(1).max(500),
  course_credits: z.number().min(1).max(10),
  old_grade: z.union([z.number().min(0).max(100), z.string().max(3)]),
  target_grade: z.union([z.number().min(0).max(100), z.string().max(3)]),
});

const ProjectGradesSchema = z.object({
  current_gpa: z.number().min(0).max(4),
  current_credits: z.number().min(0).max(500),
  scenarios: z.array(z.object({
    name: z.string().min(1).max(100),
    courses: z.array(z.object({
      code: z.string().max(20),
      expected_grade: z.number().min(0).max(4),
      credits: z.number().min(1).max(10),
    })).min(1).max(20),
  })).min(1).max(5),
});

const RiskAssessmentSchema = z.object({
  gpa: z.number().min(0).max(4),
  credits_completed: z.number().min(0).max(500).optional(),
  year_level: z.number().min(1).max(6).optional(),
  failed_courses: z.number().min(0).max(50).optional(),
});

const CriticalPathSchema = z.object({
  target_course: z.string().min(1).max(20),
  completed_courses: z.array(z.string().max(20)).max(100).optional(),
});

const AnalyzeTrendsSchema = z.object({
  student_id: z.string().uuid().optional(),
  gpa_history: z.array(z.object({
    semester: z.string(),
    gpa: z.number().min(0).max(4),
    credits: z.number().optional(),
  })).optional(),
  courses: z.array(z.object({
    code: z.string(),
    name: z.string(),
    grade: z.number().nullable().optional(),
    letter_grade: z.string().nullable().optional(),
    credits: z.number(),
    semester: z.string(),
  })).optional(),
  summary: z.object({
    cumulativeGPA: z.number().min(0).max(4),
    totalHours: z.number(),
    passedCourses: z.number(),
    failedCourses: z.number(),
  }).optional(),
  language: z.enum(['ar', 'en']).optional(),
});

const RequestSchema = z.object({
  action: z.enum([
    'calculate_gpa',
    'analyze_plan',
    'simulate_drop',
    'simulate_retake',
    'project_grades',
    'get_risk_assessment',
    'get_critical_path',
    'analyze_trends'
  ]),
  data: z.record(z.unknown()),
});

// =============================================================================
// GRADE CONVERSION UTILITIES - النظام السوري (القرار 300)
// =============================================================================
const GRADE_POINTS: Record<string, number> = {
  'A+': 4.00, 'A': 3.75, 'A-': 3.50,
  'B+': 3.25, 'B': 3.00, 'B-': 2.75,
  'C+': 2.50, 'C': 2.25, 'C-': 2.00,
  'D+': 1.75, 'D': 1.50,
  'F': 0.00, 'W': -1, 'I': -1, 'Z': -1,
};

function letterToPoints(letter: string): number {
  return GRADE_POINTS[letter.toUpperCase().trim()] ?? 0;
}

function numberToPoints(grade: number): number {
  // النظام السوري - القرار 300 (2011/2012)
  if (grade >= 98) return 4.00;   // A+
  if (grade >= 95) return 3.75;   // A
  if (grade >= 90) return 3.50;   // A-
  if (grade >= 85) return 3.25;   // B+
  if (grade >= 80) return 3.00;   // B
  if (grade >= 75) return 2.75;   // B-
  if (grade >= 70) return 2.50;   // C+
  if (grade >= 65) return 2.25;   // C
  if (grade >= 60) return 2.00;   // C-
  if (grade >= 55) return 1.75;   // D+
  if (grade >= 50) return 1.50;   // D (حد النجاح الأدنى)
  return 0.00;                     // F (راسب)
}

function pointsToLetter(points: number): string {
  // النظام السوري - القرار 300
  // تحويل من النقاط إلى التقدير الحرفي بناءً على القيم النقطية الدقيقة
  if (points >= 3.875) return 'A+';  // 3.875 = (4.00 + 3.75) / 2
  if (points >= 3.625) return 'A';   // 3.625 = (3.75 + 3.50) / 2
  if (points >= 3.375) return 'A-';  // 3.375 = (3.50 + 3.25) / 2
  if (points >= 3.125) return 'B+';  // 3.125 = (3.25 + 3.00) / 2
  if (points >= 2.875) return 'B';   // 2.875 = (3.00 + 2.75) / 2
  if (points >= 2.625) return 'B-';  // 2.625 = (2.75 + 2.50) / 2
  if (points >= 2.375) return 'C+';  // 2.375 = (2.50 + 2.25) / 2
  if (points >= 2.125) return 'C';   // 2.125 = (2.25 + 2.00) / 2
  if (points >= 1.875) return 'C-';  // 1.875 = (2.00 + 1.75) / 2
  if (points >= 1.625) return 'D+';  // 1.625 = (1.75 + 1.50) / 2
  if (points >= 0.75) return 'D';    // 0.75 = (1.50 + 0.00) / 2
  return 'F';                         // أقل من 0.75
}

// =============================================================================
// CALCULATION FUNCTIONS
// =============================================================================
function calculateGPA(data: z.infer<typeof CalculateGPASchema>) {
  const { grades } = data;
  
  let totalPoints = 0;
  let totalCredits = 0;
  const distribution: Record<string, number> = {};
  
  for (const g of grades) {
    const points = typeof g.grade === 'string' 
      ? letterToPoints(g.grade) 
      : numberToPoints(g.grade);
    
    // تجاهل التقديرات الخاصة (W, I, Z) التي تعيد -1
    if (points >= 0) {
      totalPoints += points * g.credits;
      totalCredits += g.credits;
      
      const letter = typeof g.grade === 'string' 
        ? g.grade.toUpperCase().trim()
        : pointsToLetter(points);
      distribution[letter] = (distribution[letter] || 0) + 1;
    }
  }
  
  const gpa = totalCredits > 0 ? totalPoints / totalCredits : 0;
  
  return {
    gpa: Math.round(gpa * 100) / 100,
    totalCredits,
    totalPoints: Math.round(totalPoints * 100) / 100,
    letterGrade: pointsToLetter(gpa),
    gradeDistribution: distribution
  };
}

async function analyzePlan(data: z.infer<typeof AnalyzePlanSchema>, supabase: any) {
  const { student_id, department } = data;
  
  const { data: enrollments, error: enrollError } = await supabase
    .from('enrollments')
    .select(`course:courses(code, name, name_ar, credits, year_level), grade, status`)
    .eq('student_id', student_id)
    .eq('status', 'completed');
  
  if (enrollError) {
    throw new Error(`Database error: ${enrollError.message}`);
  }
  
  const { data: requiredCourses, error: courseError } = await supabase
    .from('courses')
    .select('code, name, name_ar, credits, year_level')
    .eq('department', department)
    .eq('is_active', true);
  
  if (courseError) {
    throw new Error(`Database error: ${courseError.message}`);
  }
  
  const completedCodes = new Set((enrollments || []).map((e: any) => e.course?.code).filter(Boolean));
  const remainingCourses = (requiredCourses || []).filter((c: any) => !completedCodes.has(c.code));
  
  const completedCredits = (enrollments || []).reduce((sum: number, e: any) => 
    sum + (e.course?.credits || 0), 0);
  const totalRequiredCredits = (requiredCourses || []).reduce((sum: number, c: any) => 
    sum + c.credits, 0);
  
  const recommendations: string[] = [];
  const warnings: string[] = [];
  
  if (remainingCourses.length > 0) {
    const nextCourses = remainingCourses.sort((a: any, b: any) => a.year_level - b.year_level).slice(0, 3);
    recommendations.push(`المقررات المقترحة: ${nextCourses.map((c: any) => c.name_ar || c.name).join('، ')}`);
  }
  
  // النظام السوري: حد النجاح الأدنى هو 50
  const failedEnrollments = (enrollments || []).filter((e: any) => 
    (typeof e.grade === 'number' && e.grade < 50) || e.grade === 'F'
  );
  
  if (failedEnrollments.length > 0) {
    warnings.push(`لديك ${failedEnrollments.length} مقرر(ات) يجب إعادتها`);
  }
  
  return {
    completedCourses: enrollments?.length || 0,
    remainingCourses: remainingCourses.length,
    completedCredits,
    remainingCredits: Math.max(0, totalRequiredCredits - completedCredits),
    progressPercentage: totalRequiredCredits > 0 ? Math.round((completedCredits / totalRequiredCredits) * 100) : 0,
    recommendations,
    warnings
  };
}

async function simulateDrop(data: z.infer<typeof SimulateDropSchema>, supabase: any) {
  const { course_code } = data;
  
  const { data: course, error } = await supabase
    .from('courses')
    .select('id, code, name, name_ar, credits')
    .eq('code', course_code.toUpperCase())
    .single();
  
  if (error || !course) {
    throw new Error(`Course not found: ${course_code}`);
  }
  
  const { data: dependents } = await supabase
    .from('course_prerequisites')
    .select('course:courses(code, name, name_ar)')
    .eq('prerequisite_id', course.id);
  
  const affectedCourses = (dependents || []).map((d: any) => d.course?.code).filter(Boolean);
  const graduationDelay = affectedCourses.length > 0 ? 1 : 0;
  
  return {
    impact: {
      gpaChange: 0,
      graduationDelay,
      affectedCourses,
      creditLoss: course.credits
    },
    recommendations: [
      graduationDelay > 0 ? 'الانسحاب سيؤثر على المقررات التالية' : 'الانسحاب لن يسبب تأخيراً',
      'راجع المرشد الأكاديمي قبل اتخاذ القرار'
    ],
    warnings: affectedCourses.length > 0 ? [`متطلب سابق لـ ${affectedCourses.length} مقرر(ات)`] : []
  };
}

function simulateRetake(data: z.infer<typeof SimulateRetakeSchema>) {
  const { current_gpa, current_credits, course_credits, old_grade, target_grade } = data;
  
  const oldPoints = typeof old_grade === 'string' ? letterToPoints(old_grade) : numberToPoints(old_grade);
  const targetPoints = typeof target_grade === 'string' ? letterToPoints(target_grade) : numberToPoints(target_grade);
  
  const totalOldPoints = current_gpa * current_credits;
  const gradeImprovement = (targetPoints - oldPoints) * course_credits;
  const newGPA = (totalOldPoints + gradeImprovement) / current_credits;
  
  return {
    impact: {
      newGpa: Math.round(Math.max(0, Math.min(4, newGPA)) * 100) / 100,
      gpaImprovement: Math.round((newGPA - current_gpa) * 100) / 100
    },
    recommendations: [
      targetPoints > oldPoints ? 'إعادة المقرر ستحسن معدلك' : 'تأكد من استعدادك قبل الإعادة'
    ]
  };
}

function projectGrades(data: z.infer<typeof ProjectGradesSchema>) {
  const { current_gpa, current_credits, scenarios } = data;
  
  const results = scenarios.map((scenario) => {
    let scenarioPoints = 0;
    let scenarioCredits = 0;
    
    for (const course of scenario.courses) {
      scenarioPoints += course.expected_grade * course.credits;
      scenarioCredits += course.credits;
    }
    
    const totalPoints = (current_gpa * current_credits) + scenarioPoints;
    const totalCredits = current_credits + scenarioCredits;
    const projectedGPA = totalCredits > 0 ? totalPoints / totalCredits : 0;
    
    return {
      name: scenario.name,
      projectedGpa: Math.round(projectedGPA * 100) / 100,
      gpaChange: Math.round((projectedGPA - current_gpa) * 100) / 100,
      letterGrade: pointsToLetter(projectedGPA)
    };
  });
  
  results.sort((a, b) => b.projectedGpa - a.projectedGpa);
  
  return {
    scenarios: results,
    bestScenario: results[0]?.name,
    worstScenario: results[results.length - 1]?.name
  };
}

function assessRisk(data: z.infer<typeof RiskAssessmentSchema>) {
  const { gpa, credits_completed = 0, year_level = 1, failed_courses = 0 } = data;
  
  let riskScore = 0;
  let riskLevel: 'low' | 'medium' | 'high' | 'critical' = 'low';
  const factors: Array<{ name: string; name_en: string; weight: number; description: string }> = [];
  const recommendations: string[] = [];
  
  // GPA Risk
  if (gpa < 2.0) {
    riskScore += 40;
    factors.push({ name: 'معدل منخفض جداً', name_en: 'Very Low GPA', weight: 40, description: 'المعدل أقل من الحد الأدنى' });
    recommendations.push('التواصل مع المرشد الأكاديمي فوراً');
  } else if (gpa < 2.5) {
    riskScore += 25;
    factors.push({ name: 'معدل منخفض', name_en: 'Low GPA', weight: 25, description: 'المعدل يحتاج تحسين' });
    recommendations.push('التركيز على تحسين الأداء');
  }
  
  // Credit Progress
  const expectedCredits = year_level * 30;
  if (credits_completed < expectedCredits * 0.7) {
    riskScore += 20;
    factors.push({ name: 'تأخر في الساعات', name_en: 'Behind on Credits', weight: 20, description: 'الساعات أقل من المتوقع' });
    recommendations.push('زيادة الساعات المسجلة');
  }
  
  // Failed Courses
  if (failed_courses > 0) {
    riskScore += Math.min(30, failed_courses * 10);
    factors.push({ name: 'مقررات راسبة', name_en: 'Failed Courses', weight: failed_courses * 10, description: `${failed_courses} مقرر(ات)` });
    recommendations.push('إعادة المقررات الراسبة');
  }
  
  riskScore = Math.min(100, riskScore);
  if (riskScore >= 50) riskLevel = 'critical';
  else if (riskScore >= 35) riskLevel = 'high';
  else if (riskScore >= 20) riskLevel = 'medium';
  
  return {
    riskLevel,
    riskScore,
    factors,
    recommendations,
    predictedGpa: Math.max(0, Math.min(4, gpa + (riskScore > 30 ? -0.2 : 0.1)))
  };
}

async function getCriticalPath(data: z.infer<typeof CriticalPathSchema>, supabase: any) {
  const { target_course, completed_courses = [] } = data;
  
  const { data: course, error } = await supabase
    .from('courses')
    .select(`*, prerequisites:course_prerequisites(prerequisite:courses!course_prerequisites_prerequisite_id_fkey(code, name, name_ar, credits, year_level))`)
    .eq('code', target_course.toUpperCase())
    .single();
  
  if (error || !course) {
    throw new Error(`Course not found: ${target_course}`);
  }
  
  const completedSet = new Set(completed_courses.map(c => c.toUpperCase()));
  const path: any[] = [];
  
  for (const prereq of course.prerequisites || []) {
    if (prereq.prerequisite && !completedSet.has(prereq.prerequisite.code)) {
      path.push({
        code: prereq.prerequisite.code,
        name: prereq.prerequisite.name,
        name_ar: prereq.prerequisite.name_ar,
        credits: prereq.prerequisite.credits,
        semester: prereq.prerequisite.year_level
      });
    }
  }
  
  path.push({
    code: course.code,
    name: course.name,
    name_ar: course.name_ar,
    credits: course.credits,
    semester: path.length > 0 ? Math.max(...path.map(p => p.semester)) + 1 : 1
  });
  
  return {
    path,
    totalSemesters: Math.ceil(path.length / 4),
    totalCredits: path.reduce((sum, p) => sum + p.credits, 0)
  };
}

function analyzeTrends(data: z.infer<typeof AnalyzeTrendsSchema>) {
  const { gpa_history = [], courses = [], summary, language = 'en' } = data;
  const isRTL = language === 'ar';

  if (!gpa_history.length && !summary) {
    return {
      overallTrend: isRTL ? 'لا توجد بيانات كافية' : 'Insufficient data',
      strengths: [],
      weaknesses: [],
      recommendations: [],
      trendAnalysis: '',
      semesterComparison: '',
      performanceInsights: '',
    };
  }

  const recentGPA = gpa_history.length > 0 ? gpa_history[gpa_history.length - 1]?.gpa || 0 : (summary?.cumulativeGPA || 0);
  const previousGPA = gpa_history.length > 1 ? gpa_history[gpa_history.length - 2]?.gpa : recentGPA;
  const trend = recentGPA > previousGPA ? 'improving' : recentGPA < previousGPA ? 'declining' : 'stable';
  
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const recommendations: string[] = [];

  const cumulativeGPA = summary?.cumulativeGPA || recentGPA;
  const totalHours = summary?.totalHours || 0;
  const passedCourses = summary?.passedCourses || 0;
  const failedCourses = summary?.failedCourses || 0;

  if (cumulativeGPA >= 3.5) {
    strengths.push(isRTL ? 'معدل تراكمي ممتاز' : 'Excellent cumulative GPA');
  }
  if (passedCourses > failedCourses * 2) {
    strengths.push(isRTL ? 'نسبة نجاح عالية' : 'High pass rate');
  }
  if (trend === 'improving') {
    strengths.push(isRTL ? 'تحسن في الأداء الأخير' : 'Recent performance improvement');
  }

  if (cumulativeGPA < 2.5) {
    weaknesses.push(isRTL ? 'المعدل التراكمي يحتاج تحسين' : 'Cumulative GPA needs improvement');
  }
  if (failedCourses > 0) {
    weaknesses.push(isRTL ? `هناك ${failedCourses} مقرر راسب` : `${failedCourses} failed course(s)`);
  }
  if (trend === 'declining') {
    weaknesses.push(isRTL ? 'تراجع في الأداء' : 'Performance decline');
  }

  if (cumulativeGPA < 2.0) {
    recommendations.push(isRTL ? 'ركز على تحسين المعدل قبل التفكير في مقررات جديدة' : 'Focus on improving GPA before taking new courses');
  }
  const remainingHours = 173 - totalHours;
  if (remainingHours > 50) {
    recommendations.push(isRTL ? 'خطة واضحة لإكمال الساعات المتبقية' : 'Plan clearly to complete remaining hours');
  }
  if (trend === 'declining') {
    recommendations.push(isRTL ? 'راجع استراتيجيات الدراسة' : 'Review study strategies');
  }

  const semesterComparisonText = isRTL
    ? `الفصل الحالي: ${recentGPA.toFixed(2)} | الفصل السابق: ${previousGPA.toFixed(2)}`
    : `Current Semester: ${recentGPA.toFixed(2)} | Previous Semester: ${previousGPA.toFixed(2)}`;

  const progressPercentage = (totalHours / 173) * 100;

  return {
    overallTrend: isRTL 
      ? (trend === 'improving' ? 'تحسن' : trend === 'declining' ? 'تراجع' : 'مستقر')
      : (trend === 'improving' ? 'Improving' : trend === 'declining' ? 'Declining' : 'Stable'),
    strengths,
    weaknesses,
    recommendations,
    trendAnalysis: isRTL
      ? `الاتجاهات حسب الفصل الحالي والماضي: ${semesterComparisonText}`
      : `Trends based on current and previous semesters: ${semesterComparisonText}`,
    semesterComparison: isRTL
      ? `أكملت ${totalHours} ساعة من أصل 173 ساعة مطلوبة`
      : `Completed ${totalHours} hours out of 173 required`,
    performanceInsights: isRTL
      ? `نسبة الإنجاز ${progressPercentage.toFixed(1)}%`
      : `Progress ${progressPercentage.toFixed(1)}%`,
    currentSemesterGPA: recentGPA,
    previousSemesterGPA: previousGPA,
    semesterTrend: trend,
  };
}

// =============================================================================
// MAIN HANDLER
// =============================================================================
serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return createErrorResponse(ERROR_CODES.VALIDATION_ERROR, 'Invalid JSON', 'JSON غير صالح', 400);
    }
    
    const parseResult = RequestSchema.safeParse(body);
    if (!parseResult.success) {
      const errors = parseResult.error.errors.map(e => `${e.path.join('.')}: ${e.message}`);
      return createErrorResponse(ERROR_CODES.VALIDATION_ERROR, 'Validation failed', 'فشل التحقق', 400, { errors });
    }
    
    const { action, data } = parseResult.data;
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);

    console.log(`Processing action: ${action}`);

    let result: unknown;

    switch (action) {
      case 'calculate_gpa': {
        const validated = CalculateGPASchema.safeParse(data);
        if (!validated.success) {
          return createErrorResponse(ERROR_CODES.VALIDATION_ERROR, 'Invalid grades data', 'بيانات الدرجات غير صالحة', 400);
        }
        result = calculateGPA(validated.data);
        break;
      }
      case 'analyze_plan': {
        const validated = AnalyzePlanSchema.safeParse(data);
        if (!validated.success) {
          return createErrorResponse(ERROR_CODES.VALIDATION_ERROR, 'Invalid plan data', 'بيانات الخطة غير صالحة', 400);
        }
        result = await analyzePlan(validated.data, supabase);
        break;
      }
      case 'simulate_drop': {
        const validated = SimulateDropSchema.safeParse(data);
        if (!validated.success) {
          return createErrorResponse(ERROR_CODES.VALIDATION_ERROR, 'Invalid simulation data', 'بيانات المحاكاة غير صالحة', 400);
        }
        result = await simulateDrop(validated.data, supabase);
        break;
      }
      case 'simulate_retake': {
        const validated = SimulateRetakeSchema.safeParse(data);
        if (!validated.success) {
          return createErrorResponse(ERROR_CODES.VALIDATION_ERROR, 'Invalid retake data', 'بيانات الإعادة غير صالحة', 400);
        }
        result = simulateRetake(validated.data);
        break;
      }
      case 'project_grades': {
        const validated = ProjectGradesSchema.safeParse(data);
        if (!validated.success) {
          return createErrorResponse(ERROR_CODES.VALIDATION_ERROR, 'Invalid projection data', 'بيانات التوقعات غير صالحة', 400);
        }
        result = projectGrades(validated.data);
        break;
      }
      case 'get_risk_assessment': {
        const validated = RiskAssessmentSchema.safeParse(data);
        if (!validated.success) {
          return createErrorResponse(ERROR_CODES.VALIDATION_ERROR, 'Invalid risk data', 'بيانات المخاطر غير صالحة', 400);
        }
        result = assessRisk(validated.data);
        break;
      }
      case 'get_critical_path': {
        const validated = CriticalPathSchema.safeParse(data);
        if (!validated.success) {
          return createErrorResponse(ERROR_CODES.VALIDATION_ERROR, 'Invalid path data', 'بيانات المسار غير صالحة', 400);
        }
        result = await getCriticalPath(validated.data, supabase);
        break;
      }
      case 'analyze_trends': {
        const validated = AnalyzeTrendsSchema.safeParse(data);
        if (!validated.success) {
          return createErrorResponse(ERROR_CODES.VALIDATION_ERROR, 'Invalid trends data', 'بيانات الاتجاهات غير صالحة', 400);
        }
        result = analyzeTrends(validated.data);
        break;
      }
    }

    return createSuccessResponse(result);
  } catch (error) {
    console.error("Academic analysis error:", error);
    return createErrorResponse(
      ERROR_CODES.UNKNOWN_ERROR,
      error instanceof Error ? error.message : 'Unknown error',
      'حدث خطأ غير متوقع',
      500
    );
  }
});
