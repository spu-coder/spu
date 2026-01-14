import { useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { calculateYearLevel } from '@/utils/yearLevelCalculator';

export interface AcademicRecord {
  id: string;
  student_id: string;
  college: string | null;
  major: string | null;
  academic_year: string;
  semester: string;
  course_code: string;
  course_name: string;
  course_credits: number | null;
  final_grade: number | null;
  letter_grade: string | null;
  grade_points: number | null;
  total_completed_hours: number | null;
  cumulative_gpa_percent: number | null;
  cumulative_gpa_points: number | null;
  academic_warning: string | null;
  permanent_status: string | null;
  study_mode: string | null;
  baccalaureate_type: string | null;
  baccalaureate_country: string | null;
  certificate_score: number | null;
  certificate_average: number | null;
  has_ministry_scholarship: boolean;
}

export interface CourseRecord {
  course_code: string;
  course_name: string;
  credits: number;
  final_grade: number | null;
  letter_grade: string | null;
  grade_points: number;
  academic_year: string;
  semester: string;
  isExcludedFromGPA: boolean; // P or 60 grade
  isFailed: boolean;
  isWithdrawn: boolean;
  isPassed: boolean;
  isEquivalent: boolean; // معادلة - P grade
}

export interface SemesterSummary {
  academic_year: string;
  semester: string;
  courses: CourseRecord[];
  semesterGPA: number;
  semesterCredits: number;
  earnedCredits: number;
  isEquivalencySemester: boolean; // This semester contains P grades
}

export interface AcademicSummary {
  studentId: string;
  college: string;
  major: string;
  planYear?: number | null; // سنة الخطة الدراسية
  planId?: string | null; // رابط للخطة الدراسية
  // VALID earned hours (after equivalency reset, excluding failed)
  totalCompletedHours: number;
  // Hours from P grades (equivalency base)
  equivalencyHours: number;
  // Hours earned AFTER equivalency
  postEquivalencyHours: number;
  requiredHours: number; // 180 ساعة (الخطة الجديدة 2025/2026)
  remainingHours: number;
  // GPA (ONLY from post-equivalency courses, excluding P)
  cumulativeGPA: number;
  cumulativePercentage: number;
  // Counts
  coursesCount: number;
  passedCourses: number;
  failedCourses: number;
  withdrawnCourses: number;
  equivalentCourses: number; // P grades (معادلة)
  // Status
  academicWarning: string | null;
  permanentStatus: string | null;
  isGraduationEligible: boolean; // GPA >= 2.0 and hours >= 180
  progressPercentage: number;
  // Semesters breakdown
  semesters: SemesterSummary[];
  // Equivalency info
  equivalencySemester: string | null; // "2022/2023|الفصل الأول"
  hasEquivalency: boolean;
}

// Grade points mapping - Syrian Private University Scale
// Based on official grading scale:
// A+ (98-100): 4.0, A (95-<98): 3.75, A- (90-<95): 3.50
// B+ (85-<90): 3.25, B (80-<85): 3.0, B- (75-<80): 2.75
// C+ (70-<75): 2.50, C (65-<70): 2.25, C- (60-<65): 2.00
// D+ (55-<60): 1.75 (conditional pass), D (50-<55): 1.50 (conditional pass)
// F (<50): 0, Z (barred): 0, W (withdrawn): excluded, I (incomplete): excluded
const GRADE_POINTS: Record<string, number> = {
  'A+': 4.0,
  'A': 3.75,
  'A-': 3.50,
  'B+': 3.25,
  'B': 3.0,
  'B-': 2.75,
  'C+': 2.50,
  'C': 2.25,
  'C-': 2.00,
  'D+': 1.75, // نجاح مشروط
  'D': 1.50,  // نجاح مشروط
  'F': 0.0,
  'Z': 0.0,   // محروم
  'W': 0,     // منسحب - لا يحتسب
  'I': 0,     // غير مكتمل - لا يحتسب
  'P': 0,     // معادلة - لا يحتسب في المعدل
};

/**
 * CRITICAL RULES - EQUIVALENCY RESET LOGIC:
 * 
 * 1. P grade (60) = Equivalency courses (معادلة من الخطة القديمة)
 *    - NOT counted in GPA calculation
 *    - Hours ARE counted towards graduation
 *    - Represents a "reset point" - previous semesters are IGNORED
 * 
 * 2. When a semester has P grades:
 *    - ALL courses from PREVIOUS semesters are IGNORED
 *    - The P grades become the new "base" completed hours
 *    - Only courses AFTER the equivalency semester contribute to GPA
 * 
 * 3. Failed courses (F or <50) = NOT counted in earned hours
 * 4. W (Withdrawn) = NOT counted in GPA or earned hours
 * 5. Passing grade = D (50) or above
 */

const MINIMUM_PASSING_GRADE = 50;
const MINIMUM_CONDITIONAL_GRADE = 50; // نجاح مشروط
const MINIMUM_FULL_PASSING_GRADE = 60; // نجاح كامل

function isPassingGrade(letterGrade: string | null, finalGrade: number | null): boolean {
  if (!letterGrade) {
    // إذا لم يكن هناك letter grade، نعتمد على final grade
    if (finalGrade !== null) {
      return finalGrade >= MINIMUM_PASSING_GRADE;
    }
    return false;
  }
  
  // المنسحبة (W) ليست ناجحة
  if (letterGrade === 'W') return false;
  
  // الراسبة (F) ليست ناجحة
  if (letterGrade === 'F') return false;
  
  // المعادلة (P) ناجحة
  if (letterGrade === 'P') return true;
  
  // إذا كانت العلامة الرقمية موجودة، نتحقق منها
  if (finalGrade !== null) {
    // إذا كانت العلامة >= 50، المقرر ناجح (شرطي أو كامل)
    return finalGrade >= MINIMUM_PASSING_GRADE;
  }
  
  // إذا كانت العلامة الرقمية غير موجودة، نعتمد على letter grade
  // أي letter grade غير F أو W يعتبر ناجح
  return true;
}

function isExcludedFromGPA(letterGrade: string | null, finalGrade: number | null): boolean {
  if (!letterGrade) return true;
  if (letterGrade === 'P') return true;
  if (letterGrade === 'W') return true;
  if (finalGrade === 60) return true; // 60 exactly is treated as P
  return false;
}

function isFailed(letterGrade: string | null, finalGrade: number | null): boolean {
  // إذا كان المقرر ناجحاً (شرطي أو كامل)، لا يمكن أن يكون راسباً
  if (isPassingGrade(letterGrade, finalGrade)) {
    return false;
  }
  
  // إذا كان letter grade هو F، المقرر راسب
  if (letterGrade === 'F') return true;
  
  // إذا كانت العلامة الرقمية < 50، المقرر راسب
  if (finalGrade !== null && finalGrade < MINIMUM_PASSING_GRADE) {
    return true;
  }
  
  // إذا لم يكن هناك letter grade أو final grade، لا نعتبره راسباً
  return false;
}

function isWithdrawn(letterGrade: string | null, finalGrade: number | null = null): boolean {
  // إذا كان المقرر ناجحاً (شرطي أو كامل)، لا يمكن أن يكون منسحباً
  if (isPassingGrade(letterGrade, finalGrade)) {
    return false;
  }
  
  // فقط إذا كان letter grade هو W، المقرر منسحب
  return letterGrade === 'W';
}

function isPGrade(letterGrade: string | null, finalGrade: number | null): boolean {
  if (letterGrade === 'P') return true;
  if (finalGrade === 60) return true;
  return false;
}

// Sort semesters chronologically
function sortSemesters(a: { academic_year: string; semester: string }, b: { academic_year: string; semester: string }): number {
  // Compare years first
  if (a.academic_year !== b.academic_year) {
    return a.academic_year.localeCompare(b.academic_year);
  }
  // Then compare semesters (الأول < الثاني < الصيفي)
  const semesterOrder: Record<string, number> = {
    'الفصل الأول': 1,
    'الفصل الثاني': 2,
    'الفصل الصيفي': 3,
  };
  return (semesterOrder[a.semester] || 0) - (semesterOrder[b.semester] || 0);
}

/**
 * تطبيع اسم المقرر للمطابقة الدقيقة
 * يزيل المسافات الزائدة والأحرف الخاصة ويحول إلى حروف صغيرة
 */
function normalizeCourseName(name: string | null | undefined): string {
  if (!name) return '';
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ') // استبدال المسافات المتعددة بمسافة واحدة
    .replace(/[^\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFFa-z0-9\s]/g, '') // إزالة الأحرف الخاصة
    .replace(/^(مقرر|course|مادة|subject)\s*/i, '') // إزالة البادئات الشائعة
    .trim();
}

/**
 * التحقق من تطابق أسماء المقررات
 * يستخدم تطبيع الأسماء للمقارنة الدقيقة
 */
function isCourseNameMatch(name1: string | null | undefined, name2: string | null | undefined): boolean {
  if (!name1 || !name2) return false;
  const norm1 = normalizeCourseName(name1);
  const norm2 = normalizeCourseName(name2);
  
  // مطابقة دقيقة بعد التطبيع
  if (norm1 === norm2) return true;
  
  // مطابقة جزئية (إذا كان أحد الأسماء يحتوي على الآخر)
  if (norm1.length >= 5 && norm2.length >= 5) {
    if (norm1.includes(norm2) || norm2.includes(norm1)) {
      return true;
    }
  }
  
  return false;
}

/**
 * اختيار أفضل سجل لكل مقرر بناءً على العلامة الأعلى
 * 
 * القواعد:
 * 1. إذا كان هناك سجل ناجح وآخر راسب، نختار الناجح
 * 2. إذا كانت جميعها ناجحة، نختار الأعلى علامة
 * 3. إذا كانت جميعها راسبة، نختار الأعلى علامة (حالة إعادة)
 * 4. في حالة التساوي، نختار الأحدث
 * 5. المنسحبة (W) لا تُعتبر إلا إذا لم يكن هناك سجلات أخرى
 */
function selectBestRecordForCourse(records: AcademicRecord[]): AcademicRecord {
  if (records.length === 0) {
    throw new Error('Cannot select best record from empty array');
  }
  if (records.length === 1) {
    return records[0];
  }

  // فصل السجلات حسب الحالة
  const passedRecords: AcademicRecord[] = [];
  const failedRecords: AcademicRecord[] = [];
  const withdrawnRecords: AcademicRecord[] = [];
  const equivalentRecords: AcademicRecord[] = [];

  records.forEach(r => {
    if (r.course_code === '__SUMMARY__') return;
    
    if (isWithdrawn(r.letter_grade, r.final_grade)) {
      withdrawnRecords.push(r);
    } else if (isPGrade(r.letter_grade, r.final_grade)) {
      equivalentRecords.push(r);
    } else if (isFailed(r.letter_grade, r.final_grade)) {
      failedRecords.push(r);
    } else if (isPassingGrade(r.letter_grade, r.final_grade)) {
      passedRecords.push(r);
    } else {
      // حالة غير معروفة - نضيفها للسجلات الراسبة كحالة افتراضية
      failedRecords.push(r);
    }
  });

  // إذا كان هناك سجلات ناجحة، نختار الأعلى منها
  if (passedRecords.length > 0) {
    return passedRecords.reduce((best, current) => {
      const bestGrade = best.final_grade ?? 0;
      const currentGrade = current.final_grade ?? 0;
      
      if (currentGrade > bestGrade) {
        return current;
      } else if (currentGrade === bestGrade) {
        // في حالة التساوي، نختار الأحدث
        const bestSemester = sortSemesters(
          { academic_year: best.academic_year, semester: best.semester },
          { academic_year: current.academic_year, semester: current.semester }
        );
        return bestSemester < 0 ? current : best;
      }
      return best;
    });
  }

  // إذا كانت هناك سجلات معادلة (P) وليست هناك سجلات ناجحة، نختار المعادلة (الأحدث)
  // المعادلة تعني أن المقرر تم بنجاح من خطة سابقة
  if (equivalentRecords.length > 0 && passedRecords.length === 0) {
    return equivalentRecords.reduce((latest, current) => {
      const comparison = sortSemesters(
        { academic_year: latest.academic_year, semester: latest.semester },
        { academic_year: current.academic_year, semester: current.semester }
      );
      return comparison < 0 ? current : latest;
    });
  }

  // إذا كانت جميعها راسبة، نختار الأعلى علامة (حالة إعادة)
  // هذا يغطي حالة أن الطالب راسب في المرة الأولى ثم أعد المقرر وحصل على علامة أعلى
  if (failedRecords.length > 0) {
    return failedRecords.reduce((best, current) => {
      const bestGrade = best.final_grade ?? 0;
      const currentGrade = current.final_grade ?? 0;
      
      if (currentGrade > bestGrade) {
        return current;
      } else if (currentGrade === bestGrade) {
        // في حالة التساوي، نختار الأحدث
        const bestSemester = sortSemesters(
          { academic_year: best.academic_year, semester: best.semester },
          { academic_year: current.academic_year, semester: current.semester }
        );
        return bestSemester < 0 ? current : best;
      }
      return best;
    });
  }

  // إذا كانت جميعها منسحبة، نختار الأحدث
  if (withdrawnRecords.length > 0) {
    return withdrawnRecords.reduce((latest, current) => {
      const comparison = sortSemesters(
        { academic_year: latest.academic_year, semester: latest.semester },
        { academic_year: current.academic_year, semester: current.semester }
      );
      return comparison < 0 ? current : latest;
    });
  }

  // في حالة عدم وجود أي شيء، نرجع الأول
  return records[0];
}

export function useAcademicRecord() {
  const { user } = useAuthStore();

  // First get the student_id from the students table
  const {
    data: studentData,
    isLoading: studentLoading,
    refetch: refetchStudent,
  } = useQuery({
    queryKey: ['student-link', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      
      // First try to get by user_id
      let { data, error } = await supabase
        .from('students')
        .select('id, student_id, department, major, gpa, total_credits, year_level, plan_year, plan_id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) throw error;
      
      // If no data and user email exists, try to find by email match
      if (!data && user.email) {
        const { data: emailMatch } = await supabase
          .from('students')
          .select('id, student_id, department, major, gpa, total_credits, year_level, plan_year, plan_id')
          .eq('email', user.email)
          .maybeSingle();
        
        if (emailMatch) {
          data = emailMatch;
          // Update the user_id link
          await supabase
            .from('students')
            .update({ user_id: user.id })
            .eq('id', emailMatch.id);
        }
      }
      
      return data;
    },
    enabled: !!user?.id,
    staleTime: 1000 * 60 * 5,
  });

  // Fetch academic records from student_academic_records table
  // 🚨 SILENT & MANDATORY: This loads data automatically without user intervention
  // Used by both Analytics and Chat to ensure data consistency
  const {
    data: records,
    isLoading: recordsLoading,
    error,
    refetch: refetchRecords,
  } = useQuery({
    queryKey: ['academic-records', studentData?.student_id],
    queryFn: async () => {
      if (!studentData?.student_id) return [];

      // Silent fetch - no notifications, no blocking
      const { data, error } = await supabase
        .from('student_academic_records')
        .select('*')
        .eq('student_id', studentData.student_id)
        .order('academic_year', { ascending: true })
        .order('semester', { ascending: true });

      if (error) {
        // Silent error handling - no toast notifications
        console.debug('[useAcademicRecord] Silent fetch error:', error);
        throw error;
      }
      return data as AcademicRecord[];
    },
    enabled: !!studentData?.student_id,
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes
    retry: 1, // Retry once on failure
    retryOnMount: true, // Retry when component remounts
  });

  // Track previous summary to avoid unnecessary logging
  const prevSummaryRef = useRef<AcademicSummary | null>(null);
  const prevRecordsLengthRef = useRef<number>(0);

  // Calculate academic summary with EQUIVALENCY RESET LOGIC
  // Use useMemo to prevent recalculation on every render
  const summary: AcademicSummary | null = useMemo(() => {
    if (!records || records.length === 0) return null;
    
    // Only log in development mode when records actually change
    const recordsChanged = records.length !== prevRecordsLengthRef.current;
    if (import.meta.env.DEV && recordsChanged && records.length > 0) {
      console.debug('📊 [useAcademicRecord] Calculating summary from', records.length, 'records');
      prevRecordsLengthRef.current = records.length;
    }
    // تحديد الساعات المطلوبة بناءً على plan_year من قاعدة البيانات
    // خطة 2025 = 180 ساعة معتمدة
    // خطة 2022 وما قبل = 173 ساعة معتمدة
    const planYear = studentData?.plan_year;
    const REQUIRED_HOURS = (planYear && planYear >= 2025) ? 180 : 173;
    
    // Group records by semester
    const semesterMap = new Map<string, AcademicRecord[]>();
    records.forEach(r => {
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
      return sortSemesters({ academic_year: yearA, semester: semA }, { academic_year: yearB, semester: semB });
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

    // Calculate equivalency hours (from P grades in equivalency semester)
    const equivalencyHours = maxEquivalencyCredits;
    let equivalentCoursesCount = 0;
    if (equivalencySemesterKey) {
      const equivalencySemesterRecords = semesterMap.get(equivalencySemesterKey)!;
      equivalentCoursesCount = equivalencySemesterRecords.filter(r => isPGrade(r.letter_grade, r.final_grade)).length;
    }

    // Determine which semesters to include in calculations
    const semestersToInclude = equivalencySemesterKey
      ? sortedSemesters.slice(sortedSemesters.indexOf(equivalencySemesterKey))
      : sortedSemesters;

    // Pick the most reliable "latest summary" record for cumulative values
    const latestSemesterKey = sortedSemesters[sortedSemesters.length - 1] || null;
    const latestSemesterRecords = latestSemesterKey ? semesterMap.get(latestSemesterKey)! : [];
    const latestSummaryRecord =
      latestSemesterRecords.find(r => r.course_code === '__SUMMARY__') ||
      latestSemesterRecords.find(
        r => r.total_completed_hours !== null || r.cumulative_gpa_points !== null || r.cumulative_gpa_percent !== null
      ) ||
      records[records.length - 1];

    // Get unique courses - choose the BEST record (highest grade) for each course
    // Skip synthetic __SUMMARY__ rows
    // ✅ FIX: Use course_name instead of course_code for matching
    // First, collect all records for each course from included semesters
    // Group by normalized course name to handle duplicates with different codes
    const courseRecordsMap = new Map<string, AcademicRecord[]>();
    
    for (const key of semestersToInclude) {
      const semesterRecords = semesterMap.get(key)!;
      semesterRecords.forEach(r => {
        if (r.course_code === '__SUMMARY__') return;
        
        // Use normalized course name as key for matching
        const normalizedName = normalizeCourseName(r.course_name);
        if (!normalizedName) {
          // Fallback to course_code if name is empty
          const fallbackKey = r.course_code;
          if (!courseRecordsMap.has(fallbackKey)) {
            courseRecordsMap.set(fallbackKey, []);
          }
          courseRecordsMap.get(fallbackKey)!.push(r);
          return;
        }
        
        // Check if we already have a record with similar name
        let matchingKey: string | null = null;
        for (const existingKey of courseRecordsMap.keys()) {
          if (isCourseNameMatch(existingKey, normalizedName)) {
            matchingKey = existingKey;
            break;
          }
        }
        
        if (matchingKey) {
          // Add to existing group
          courseRecordsMap.get(matchingKey)!.push(r);
        } else {
          // Create new group
          courseRecordsMap.set(normalizedName, [r]);
        }
      });
    }

    // Select the best record for each course (highest grade) based on course name
    const courseMap = new Map<string, AcademicRecord>();
    courseRecordsMap.forEach((records, courseKey) => {
      const bestRecord = selectBestRecordForCourse(records);
      // Use normalized name as key, but keep original course_code and course_name
      courseMap.set(courseKey, bestRecord);
    });

    const uniqueCourses = Array.from(courseMap.values());

    // Process each course
    const processedCourses: CourseRecord[] = uniqueCourses.map(c => ({
      course_code: c.course_code,
      course_name: c.course_name,
      credits: c.course_credits || 0,
      final_grade: c.final_grade,
      letter_grade: c.letter_grade,
      grade_points: GRADE_POINTS[c.letter_grade || ''] ?? 0,
      academic_year: c.academic_year,
      semester: c.semester,
      isExcludedFromGPA: isExcludedFromGPA(c.letter_grade, c.final_grade),
      isFailed: isFailed(c.letter_grade, c.final_grade),
      isWithdrawn: isWithdrawn(c.letter_grade, c.final_grade),
      isPassed: isPassingGrade(c.letter_grade, c.final_grade),
      isEquivalent: isPGrade(c.letter_grade, c.final_grade),
    }));

    // Separate categories
    // ✅ FIX: Only count courses as failed if they don't have a passing record
    // This ensures that retaken courses that were passed are not counted as failed
    const passedCourses = processedCourses.filter(c => c.isPassed && !c.isWithdrawn);
    // Only count as failed if the course is actually failed (not passed)
    const failedCourses = processedCourses.filter(c => c.isFailed && !c.isPassed);
    const withdrawnCourses = processedCourses.filter(c => c.isWithdrawn);

    // Courses that count towards GPA (passed, NOT P grades, NOT withdrawn)
    const gpaEligibleCourses = passedCourses.filter(c => !c.isExcludedFromGPA);

    // Calculate post-equivalency earned hours (passed courses that are NOT P grades)
    const postEquivalencyHours = passedCourses
      .filter(c => !c.isEquivalent)
      .reduce((sum, c) => sum + c.credits, 0);

    // Total completed hours = equivalency hours + post-equivalency passed hours
    let totalCompletedHours = equivalencyHours + postEquivalencyHours;

    // Calculate GPA (ONLY from post-equivalency courses that are not P grades)
    let totalGradePoints = 0;
    let totalCreditsForGPA = 0;

    gpaEligibleCourses.forEach(c => {
      const points = GRADE_POINTS[c.letter_grade || ''] ?? 0;
      totalGradePoints += points * c.credits;
      totalCreditsForGPA += c.credits;
    });

    let cumulativeGPA = totalCreditsForGPA > 0
      ? totalGradePoints / totalCreditsForGPA
      : 0;

    // Prefer official cumulative values from the latest summary (when available)
    // ✅ FIX: Only use official values if they are reasonable (not significantly different from calculated)
    // This prevents using outdated or incorrect official values
    const officialTotalHours = latestSummaryRecord?.total_completed_hours ?? null;
    const officialCumulativeGpa = latestSummaryRecord?.cumulative_gpa_points ?? null;
    const officialCumulativePercent = latestSummaryRecord?.cumulative_gpa_percent ?? null;

    // Use official total hours only if it's within 10% of calculated value (to catch major discrepancies)
    // This allows for small differences but prevents using clearly wrong values
    const calculatedTotalHours = totalCompletedHours;
    const hoursDifference = officialTotalHours !== null 
      ? Math.abs(officialTotalHours - calculatedTotalHours) 
      : Infinity;
    const hoursDifferencePercent = calculatedTotalHours > 0 
      ? (hoursDifference / calculatedTotalHours) * 100 
      : 100;

    // Only use official hours if difference is less than 10% (reasonable tolerance)
    if (typeof officialTotalHours === 'number' && officialTotalHours > 0 && hoursDifferencePercent < 10) {
      totalCompletedHours = officialTotalHours;
    } else if (calculatedTotalHours > 0) {
      // Use calculated value if official value is significantly different or missing
      totalCompletedHours = calculatedTotalHours;
      // Only log in development mode and when this is a new issue
      if (import.meta.env.DEV && recordsChanged) {
        console.debug('⚠️ [useAcademicRecord] Using calculated hours instead of official:', {
          calculated: calculatedTotalHours,
          official: officialTotalHours,
          difference: hoursDifferencePercent.toFixed(1) + '%'
        });
      }
    }

    if (typeof officialCumulativeGpa === 'number' && officialCumulativeGpa > 0) {
      cumulativeGPA = officialCumulativeGpa;
    }

    // Build semester summaries - use official cumulative_gpa_points from records
    // First, collect all summary records with cumulative_gpa_points for each semester
    const semesterSummaryRecords = new Map<string, AcademicRecord>();
    records.forEach(r => {
      if (r.course_code === '__SUMMARY__' && r.cumulative_gpa_points !== null) {
        const key = `${r.academic_year}|${r.semester}`;
        // Keep the latest record if there are duplicates
        const existing = semesterSummaryRecords.get(key);
        if (!existing || (existing.academic_year < r.academic_year) || 
            (existing.academic_year === r.academic_year && 
             (existing.semester === 'الفصل الأول' && r.semester !== 'الفصل الأول') ||
             (existing.semester === 'الفصل الثاني' && r.semester === 'الفصل الصيفي'))) {
          semesterSummaryRecords.set(key, r);
        }
      }
    });

    // Calculate semester GPA from cumulative GPA difference
    const semesters: SemesterSummary[] = semestersToInclude.map((key, index) => {
      const [academic_year, semester] = key.split('|');
      const semesterRecords = semesterMap.get(key)!;

      const courses: CourseRecord[] = semesterRecords
        .filter(c => c.course_code !== '__SUMMARY__')
        .map(c => ({
          course_code: c.course_code,
          course_name: c.course_name,
          credits: c.course_credits || 0,
          final_grade: c.final_grade,
          letter_grade: c.letter_grade,
          grade_points: GRADE_POINTS[c.letter_grade || ''] ?? 0,
          academic_year: c.academic_year,
          semester: c.semester,
          isExcludedFromGPA: isExcludedFromGPA(c.letter_grade, c.final_grade),
          isFailed: isFailed(c.letter_grade, c.final_grade),
          isWithdrawn: isWithdrawn(c.letter_grade, c.final_grade),
          isPassed: isPassingGrade(c.letter_grade, c.final_grade),
          isEquivalent: isPGrade(c.letter_grade, c.final_grade),
        }));

      // Calculate semester GPA directly from course records (most accurate method)
      // This ensures we use the actual grades from the official records
      const gpaEligible = courses.filter(c => {
        // Include only courses that:
        // 1. Are passed (grade >= 50 or letter grade indicates pass)
        // 2. Are NOT excluded from GPA (not P, W, I)
        // 3. Have a valid grade
        return c.isPassed && !c.isExcludedFromGPA && c.final_grade !== null;
      });
      
      const semesterGPAPoints = gpaEligible.reduce((sum, c) => {
        // Use grade_points if available, otherwise calculate from letter_grade
        const points = c.grade_points > 0 ? c.grade_points : (GRADE_POINTS[c.letter_grade || ''] ?? 0);
        return sum + (points * c.credits);
      }, 0);
      
      const semesterGPACredits = gpaEligible.reduce((sum, c) => sum + c.credits, 0);
      
      // Calculate semester GPA from courses
      let semesterGPA = semesterGPACredits > 0 ? semesterGPAPoints / semesterGPACredits : 0;
      
      // If we have an official summary record, verify or use it as fallback
      const summaryRecord = semesterSummaryRecords.get(key);
      const currentCumulativeGPA = summaryRecord?.cumulative_gpa_points ?? null;
      
      // Only use cumulative GPA if we have no courses to calculate from
      if (semesterGPACredits === 0 && currentCumulativeGPA !== null) {
        // If this is the first semester, use cumulative GPA directly
        if (index === 0) {
          semesterGPA = currentCumulativeGPA;
        } else {
          // For later semesters with no courses, try to calculate from difference
          const previousKey = semestersToInclude[index - 1];
          const previousSummaryRecord = semesterSummaryRecords.get(previousKey);
          const previousCumulativeGPA = previousSummaryRecord?.cumulative_gpa_points ?? null;
          
          if (previousCumulativeGPA !== null) {
            const previousTotalCredits = previousSummaryRecord?.total_completed_hours ?? 0;
            const currentTotalCredits = summaryRecord?.total_completed_hours ?? 0;
            
            if (previousTotalCredits > 0 && currentTotalCredits > previousTotalCredits) {
              semesterGPA = ((currentCumulativeGPA * currentTotalCredits) - 
                            (previousCumulativeGPA * previousTotalCredits)) / (currentTotalCredits - previousTotalCredits);
            }
          }
        }
      }

      return {
        academic_year,
        semester,
        courses,
        semesterGPA: Math.max(0, Math.min(4, semesterGPA)), // Clamp between 0 and 4
        semesterCredits: courses.reduce((sum, c) => sum + c.credits, 0),
        earnedCredits: courses.filter(c => c.isPassed)
          .reduce((sum, c) => sum + c.credits, 0),
        isEquivalencySemester: key === equivalencySemesterKey,
      };
    });

    // Progress based on total completed hours
    const progressPercentage = Math.min((totalCompletedHours / REQUIRED_HOURS) * 100, 100);

    const calculatedSummary = {
      studentId: studentData!.student_id,
      college: latestSummaryRecord?.college || 'كلية الهندسة',
      major: latestSummaryRecord?.major || studentData?.major || 'غير محدد',
      totalCompletedHours,
      equivalencyHours,
      postEquivalencyHours,
      requiredHours: REQUIRED_HOURS,
      remainingHours: Math.max(REQUIRED_HOURS - totalCompletedHours, 0),
      cumulativeGPA: Math.round(cumulativeGPA * 100) / 100,
      cumulativePercentage: typeof officialCumulativePercent === 'number'
        ? officialCumulativePercent
        : (cumulativeGPA / 4.0) * 100,
      coursesCount: uniqueCourses.length,
      passedCourses: passedCourses.length,
      failedCourses: failedCourses.length,
      withdrawnCourses: withdrawnCourses.length,
      equivalentCourses: equivalentCoursesCount,
      academicWarning: latestSummaryRecord?.academic_warning ?? null,
      permanentStatus: latestSummaryRecord?.permanent_status ?? null,
      isGraduationEligible: cumulativeGPA >= 2.0 && totalCompletedHours >= REQUIRED_HOURS,
      progressPercentage,
      semesters,
      equivalencySemester: equivalencySemesterKey,
      hasEquivalency: !!equivalencySemesterKey,
    };
    
    // Only log when summary actually changes (not on every render)
    const summaryChanged = !prevSummaryRef.current || 
      prevSummaryRef.current.cumulativeGPA !== calculatedSummary.cumulativeGPA ||
      prevSummaryRef.current.totalCompletedHours !== calculatedSummary.totalCompletedHours ||
      prevSummaryRef.current.passedCourses !== calculatedSummary.passedCourses ||
      prevSummaryRef.current.failedCourses !== calculatedSummary.failedCourses;
    
    if (import.meta.env.DEV && summaryChanged) {
      console.debug('✅ [useAcademicRecord] Summary calculated:', {
        gpa: calculatedSummary.cumulativeGPA,
        credits: calculatedSummary.totalCompletedHours,
        passed: calculatedSummary.passedCourses,
        failed: calculatedSummary.failedCourses,
      });
      prevSummaryRef.current = calculatedSummary;
    }
    
    return calculatedSummary;
  }, [records, studentData?.student_id, studentData?.major]);

  // Get all processed courses for other components
  // Use useMemo to prevent recalculation on every render
  const allCourses: CourseRecord[] = useMemo(() => {
    if (!records || records.length === 0) return [];
    // Only return courses from the included semesters (post-equivalency)
    const courseMap = new Map<string, AcademicRecord>();
    
    // Group by semester first
    const semesterMap = new Map<string, AcademicRecord[]>();
    records.forEach(r => {
      const key = `${r.academic_year}|${r.semester}`;
      if (!semesterMap.has(key)) {
        semesterMap.set(key, []);
      }
      semesterMap.get(key)!.push(r);
    });

    // Sort and filter semesters
    const sortedSemesters = Array.from(semesterMap.keys()).sort((a, b) => {
      const [yearA, semA] = a.split('|');
      const [yearB, semB] = b.split('|');
      return sortSemesters({ academic_year: yearA, semester: semA }, { academic_year: yearB, semester: semB });
    });

    // Find equivalency semester (the one with max P credits)
    let equivalencySemesterKey: string | null = null;
    let maxPCredits = 0;
    for (const key of sortedSemesters) {
      const semesterRecords = semesterMap.get(key)!;
      const pCredits = semesterRecords
        .filter(r => isPGrade(r.letter_grade, r.final_grade))
        .reduce((sum, r) => sum + (r.course_credits || 0), 0);
      if (pCredits > maxPCredits) {
        equivalencySemesterKey = key;
        maxPCredits = pCredits;
      }
    }

    // Include only from equivalency semester onward
    const semestersToInclude = equivalencySemesterKey
      ? sortedSemesters.slice(sortedSemesters.indexOf(equivalencySemesterKey))
      : sortedSemesters;

    // ✅ FIX: Use course_name instead of course_code for matching
    // First, collect all records for each course from included semesters
    // Group by normalized course name to handle duplicates with different codes
    const courseRecordsMap = new Map<string, AcademicRecord[]>();
    
    for (const key of semestersToInclude) {
      const semesterRecords = semesterMap.get(key)!;
      semesterRecords.forEach(r => {
        if (r.course_code === '__SUMMARY__') return;
        
        // Use normalized course name as key for matching
        const normalizedName = normalizeCourseName(r.course_name);
        if (!normalizedName) {
          // Fallback to course_code if name is empty
          const fallbackKey = r.course_code;
          if (!courseRecordsMap.has(fallbackKey)) {
            courseRecordsMap.set(fallbackKey, []);
          }
          courseRecordsMap.get(fallbackKey)!.push(r);
          return;
        }
        
        // Check if we already have a record with similar name
        let matchingKey: string | null = null;
        for (const existingKey of courseRecordsMap.keys()) {
          if (isCourseNameMatch(existingKey, normalizedName)) {
            matchingKey = existingKey;
            break;
          }
        }
        
        if (matchingKey) {
          // Add to existing group
          courseRecordsMap.get(matchingKey)!.push(r);
        } else {
          // Create new group
          courseRecordsMap.set(normalizedName, [r]);
        }
      });
    }

    // Select the best record for each course (highest grade) based on course name
    courseRecordsMap.forEach((records, courseKey) => {
      const bestRecord = selectBestRecordForCourse(records);
      // Use normalized name as key, but keep original course_code and course_name
      courseMap.set(courseKey, bestRecord);
    });

    return Array.from(courseMap.values()).map(c => ({
      course_code: c.course_code,
      course_name: c.course_name,
      credits: c.course_credits || 0,
      final_grade: c.final_grade,
      letter_grade: c.letter_grade,
      grade_points: GRADE_POINTS[c.letter_grade || ''] ?? 0,
      academic_year: c.academic_year,
      semester: c.semester,
      isExcludedFromGPA: isExcludedFromGPA(c.letter_grade, c.final_grade),
      isFailed: isFailed(c.letter_grade, c.final_grade),
      isWithdrawn: isWithdrawn(c.letter_grade, c.final_grade),
      isPassed: isPassingGrade(c.letter_grade, c.final_grade),
      isEquivalent: isPGrade(c.letter_grade, c.final_grade),
    }));
  }, [records]);

  const refetchAll = async (): Promise<void> => {
    await Promise.all([refetchStudent(), refetchRecords()]);
  };

  // Calculate year level based on completed hours (from summary if available, otherwise from student record)
  const calculatedYearLevel = summary 
    ? calculateYearLevel(summary.totalCompletedHours)
    : (studentData?.year_level || calculateYearLevel(studentData?.total_credits || 0) || 1);

  return {
    // Student data
    studentId: studentData?.student_id || null,
    studentDbId: studentData?.id || null,
    department: studentData?.department || null,
    planYear: studentData?.plan_year || null,
    planId: studentData?.plan_id || null,
    yearLevel: calculatedYearLevel, // Use calculated year level
    // Raw records
    records: records || [],
    // Processed data
    allCourses,
    summary,
    // Status
    isLoading: studentLoading || recordsLoading,
    error,
    refetch: refetchAll,
    hasAcademicRecord: records && records.length > 0,
    // Helper functions for other components
    isExcludedFromGPA,
    isFailed,
    isWithdrawn,
    isPGrade,
    isPassingGrade,
    GRADE_POINTS,
  };
}

// Export helper functions for use in other components
export { 
  isExcludedFromGPA, 
  isFailed, 
  isWithdrawn, 
  isPGrade, 
  isPassingGrade, 
  GRADE_POINTS,
  selectBestRecordForCourse,
  sortSemesters,
  normalizeCourseName,
  isCourseNameMatch
};
