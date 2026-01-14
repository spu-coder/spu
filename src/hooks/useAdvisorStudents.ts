import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useAcademicRecord, selectBestRecordForCourse, isPassingGrade, isFailed } from './useAcademicRecord';
import { calculateYearLevel } from '@/utils/yearLevelCalculator';

export interface AdvisorStudent {
  id: string;
  user_id: string;
  student_id: string;
  name: string;
  nameAr: string;
  email: string;
  phone?: string;
  department: string;
  departmentAr: string;
  gpa: number;
  previousGpa: number;
  year_level: number;
  attendanceRate?: number;
  missedAssignments?: number;
  riskLevel: 'high' | 'medium' | 'low';
  riskFactors: string[];
  lastActivity?: string;
  enrolledCourses?: number;
  failingCourses?: number;
  total_credits?: number;
  streak_days?: number;
  xp_points?: number;
  gpaHistory?: { semester: string; gpa: number }[];
}

interface RiskAnalysis {
  level: 'high' | 'medium' | 'low';
  factors: string[];
}

function analyzeRisk(student: any, academicSummary: any): RiskAnalysis {
  const factors: string[] = [];
  let riskScore = 0; // Risk score (0 = low, 1-2 = medium, 3+ = high)
  // ✅ افتراضياً: جميع الطلبة على المسار الصحيح (low risk) ما لم توجد مؤشرات خطر واضحة
  let riskLevel: 'high' | 'medium' | 'low' = 'low';
  
  // استخدام البيانات من السجل الأكاديمي (نفس منطق صفحة Analytics)
  const gpa = academicSummary?.cumulativeGPA || 0;
  const completedHours = academicSummary?.totalCompletedHours || 0;
  const failedCourses = academicSummary?.failedCourses || 0;
  const passedCourses = academicSummary?.passedCourses || 0;
  const totalCourses = failedCourses + passedCourses;
  const failureRate = totalCourses > 0 ? (failedCourses / totalCourses) * 100 : 0;
  
  // ===== تحليل المعدل التراكمي (GPA) - معايير دقيقة =====
  if (gpa === 0) {
    // لا يوجد بيانات أكاديمية بعد - على المسار الصحيح افتراضياً
    factors.push('لا توجد بيانات أكاديمية مسجلة بعد');
    // لا نضيف نقاط خطر - الطالب على المسار الصحيح
  } else if (gpa > 0 && gpa < 0.8) {
    // فقط في حالات الخطر الشديدة جداً
    riskScore += 5;
    factors.push(`المعدل التراكمي منخفض جداً (${gpa.toFixed(2)}) - يحتاج متابعة عاجلة`);
  } else if (gpa >= 0.8 && gpa < 1.2) {
    // خطر عالي ولكن مع إمكانية التحسين
    riskScore += 3;
    factors.push(`المعدل التراكمي منخفض (${gpa.toFixed(2)}) - يحتاج دعم أكاديمي`);
  } else if (gpa >= 1.2 && gpa < 1.8) {
    // خطر متوسط - يحتاج انتباه
    riskScore += 2;
    factors.push(`المعدل التراكمي يحتاج تحسين (${gpa.toFixed(2)}) - مراقبة دورية`);
  } else if (gpa >= 1.8 && gpa < 2.0) {
    // قريب من الحد الأدنى - يحتاج انتباه بسيط
    riskScore += 1;
    factors.push(`المعدل التراكمي قريب من الحد الأدنى (${gpa.toFixed(2)}) - مراقبة`);
  } else if (gpa >= 2.0 && gpa < 2.3) {
    // ضمن النطاق المقبول - على المسار الصحيح مع تحسين مستمر
    factors.push(`المعدل التراكمي ضمن النطاق المقبول (${gpa.toFixed(2)}) - استمرار التحسين`);
  } else if (gpa >= 2.3 && gpa < 3.0) {
    // أداء جيد - على المسار الصحيح
    factors.push(`المعدل التراكمي جيد (${gpa.toFixed(2)}) - أداء مستقر`);
  } else if (gpa >= 3.0 && gpa < 3.5) {
    // أداء جيد جداً
    factors.push(`المعدل التراكمي جيد جداً (${gpa.toFixed(2)}) - أداء ممتاز`);
  } else if (gpa >= 3.5) {
    // أداء متميز
    factors.push(`المعدل التراكمي متميز (${gpa.toFixed(2)}) - أداء استثنائي`);
  }
  
  // ===== تحليل المقررات الراسبة - معايير دقيقة =====
  if (totalCourses > 0) {
    // فقط نعتبر المقررات الراسبة كمؤشر خطر إذا كانت كثيرة جداً أو نسبة الفشل عالية
    if (failedCourses >= 12 && failureRate >= 40) {
      riskScore += 3;
      factors.push(`${failedCourses} مقررات راسبة من أصل ${totalCourses} (معدل فشل ${failureRate.toFixed(1)}%) - يحتاج خطة إصلاح`);
    } else if (failedCourses >= 8 && failureRate >= 35) {
      riskScore += 2;
      factors.push(`${failedCourses} مقررات راسبة من أصل ${totalCourses} (معدل فشل ${failureRate.toFixed(1)}%) - مراقبة مكثفة`);
    } else if (failedCourses >= 5 && failureRate >= 30) {
      riskScore += 1;
      factors.push(`${failedCourses} مقررات راسبة من أصل ${totalCourses} (معدل فشل ${failureRate.toFixed(1)}%) - مراقبة`);
    } else if (failedCourses > 0 && failedCourses < 5) {
      // عدد قليل من المقررات الراسبة - ضمن النطاق الطبيعي
      factors.push(`${failedCourses} مقررات راسبة - يمكن التعويض والتحسين`);
    } else if (failedCourses === 0 && totalCourses >= 3) {
      // لا توجد مقررات راسبة - أداء ممتاز
      factors.push(`جميع المقررات (${totalCourses}) ناجحة - أداء ممتاز`);
    }
  }
  
  // ===== تحليل التقدم الأكاديمي - معايير دقيقة =====
  const calculatedYearLevel = student.year_level || 1;
  const expectedCreditsByYear: Record<number, number> = {
    1: 30,   // السنة الأولى: ~30 ساعة
    2: 60,   // السنة الثانية: ~60 ساعة
    3: 90,   // السنة الثالثة: ~90 ساعة
    4: 120,  // السنة الرابعة: ~120 ساعة
    5: 150,  // السنة الخامسة: ~150+ ساعة
  };
  
  const expectedCredits = expectedCreditsByYear[calculatedYearLevel] || (calculatedYearLevel * 30);
  const progressPercentage = expectedCredits > 0 ? (completedHours / expectedCredits) * 100 : 0;
  
  if (completedHours > 0) {
    // تحليل دقيق للتقدم بناءً على السنة الدراسية
    if (calculatedYearLevel >= 4 && progressPercentage < 60) {
      // سنة رابعة مع تأخر كبير
      riskScore += 2;
      factors.push(`تأخر كبير في التقدم الأكاديمي (${completedHours}/${expectedCredits} ساعة - ${progressPercentage.toFixed(1)}%) - سنة ${calculatedYearLevel}`);
    } else if (calculatedYearLevel >= 3 && progressPercentage < 55) {
      // سنة ثالثة مع تأخر كبير
      riskScore += 1.5;
      factors.push(`تأخر في التقدم الأكاديمي (${completedHours}/${expectedCredits} ساعة - ${progressPercentage.toFixed(1)}%) - سنة ${calculatedYearLevel}`);
    } else if (calculatedYearLevel >= 2 && progressPercentage < 50) {
      // سنة ثانية مع تأخر
      riskScore += 1;
      factors.push(`تأخر طفيف في التقدم (${completedHours}/${expectedCredits} ساعة - ${progressPercentage.toFixed(1)}%) - سنة ${calculatedYearLevel}`);
    } else if (progressPercentage >= 85 && completedHours > 0) {
      // تقدم جيد جداً
      factors.push(`التقدم الأكاديمي جيد (${completedHours}/${expectedCredits} ساعة - ${progressPercentage.toFixed(1)}%)`);
    } else if (progressPercentage >= 70 && completedHours > 0) {
      // تقدم ضمن النطاق الطبيعي
      factors.push(`التقدم الأكاديمي ضمن النطاق الطبيعي (${completedHours}/${expectedCredits} ساعة - ${progressPercentage.toFixed(1)}%)`);
    }
  } else if (calculatedYearLevel >= 2) {
    // سنة متقدمة بدون ساعات مكتملة - يحتاج متابعة
    riskScore += 1.5;
    factors.push(`سنة ${calculatedYearLevel} بدون ساعات مكتملة - يحتاج متابعة`);
  }
  
  // ===== تحليل مزيج السنة الدراسية + المعدل =====
  if (calculatedYearLevel >= 4 && gpa > 0 && gpa < 1.5) {
    // سنة رابعة مع معدل منخفض جداً
    riskScore += 2;
    factors.push(`سنة ${calculatedYearLevel} مع معدل منخفض (${gpa.toFixed(2)}) - يحتاج دعم عاجل`);
  } else if (calculatedYearLevel >= 3 && gpa > 0 && gpa < 1.3) {
    // سنة ثالثة مع معدل منخفض جداً
    riskScore += 1.5;
    factors.push(`سنة ${calculatedYearLevel} مع معدل يحتاج تحسين (${gpa.toFixed(2)})`);
  }
  
  // ===== تحليل الاتجاه الأكاديمي (التحسن/التراجع) - معايير دقيقة =====
  if (academicSummary?.semesters && academicSummary.semesters.length >= 2) {
    const recentSemesters = academicSummary.semesters.slice(-3); // آخر 3 فصول
    if (recentSemesters.length >= 2) {
      const latestGPA = recentSemesters[recentSemesters.length - 1]?.semesterGPA || 0;
      const previousGPA = recentSemesters[recentSemesters.length - 2]?.semesterGPA || 0;
      
      if (latestGPA > 0 && previousGPA > 0) {
        const gpaChange = latestGPA - previousGPA;
        const gpaDrop = previousGPA - latestGPA;
        
        // تحليل التراجع
        if (gpaDrop >= 1.2) {
          riskScore += 2;
          factors.push(`تراجع حاد في الأداء الأخير (انخفاض ${gpaDrop.toFixed(2)} نقطة) - من ${previousGPA.toFixed(2)} إلى ${latestGPA.toFixed(2)}`);
        } else if (gpaDrop >= 0.7) {
          riskScore += 1;
          factors.push(`تراجع في الأداء الأخير (انخفاض ${gpaDrop.toFixed(2)} نقطة) - من ${previousGPA.toFixed(2)} إلى ${latestGPA.toFixed(2)}`);
        } else if (gpaDrop >= 0.3) {
          riskScore += 0.5;
          factors.push(`تراجع طفيف في الأداء (انخفاض ${gpaDrop.toFixed(2)} نقطة) - مراقبة`);
        }
        
        // تحليل التحسن
        if (gpaChange >= 0.5) {
          factors.push(`تحسن واضح في الأداء (ارتفاع ${gpaChange.toFixed(2)} نقطة) - من ${previousGPA.toFixed(2)} إلى ${latestGPA.toFixed(2)}`);
        } else if (gpaChange >= 0.2) {
          factors.push(`تحسن في الأداء (ارتفاع ${gpaChange.toFixed(2)} نقطة) - استمرار التحسين`);
        }
        
        // تحليل الاتجاه المستمر
        if (recentSemesters.length >= 3) {
          const firstGPA = recentSemesters[0]?.semesterGPA || 0;
          const totalDrop = firstGPA - latestGPA;
          const totalRise = latestGPA - firstGPA;
          
          if (totalDrop >= 1.0 && firstGPA > latestGPA) {
            riskScore += 1;
            factors.push(`تراجع مستمر عبر عدة فصول (انخفاض إجمالي ${totalDrop.toFixed(2)} نقطة)`);
          } else if (totalRise >= 0.8 && latestGPA > firstGPA) {
            factors.push(`تحسن مستمر عبر عدة فصول (ارتفاع إجمالي ${totalRise.toFixed(2)} نقطة) - أداء ممتاز`);
          } else if (Math.abs(latestGPA - firstGPA) < 0.3) {
            factors.push(`استقرار في الأداء عبر الفصول - أداء مستقر`);
          }
        }
      }
    }
  }
  
  // ===== تحليل النشاط والتفاعل مع النظام =====
  if (student.streak_days !== undefined) {
    if (student.streak_days >= 14) {
      // نشاط عالي جداً
      factors.push(`نشاط عالي في النظام (${student.streak_days} يوم متتالي) - تفاعل ممتاز`);
    } else if (student.streak_days >= 7) {
      // نشاط جيد
      factors.push(`نشاط جيد في النظام (${student.streak_days} يوم متتالي) - تفاعل إيجابي`);
    } else if (student.streak_days >= 3) {
      // نشاط متوسط
      factors.push(`نشاط متوسط في النظام (${student.streak_days} يوم)`);
    } else if (student.streak_days > 0 && student.streak_days < 3) {
      // نشاط منخفض
      riskScore += 0.3;
      factors.push(`نشاط منخفض في النظام (${student.streak_days} يوم) - يُفضل زيادة التفاعل`);
    } else if (student.streak_days === 0) {
      // لا يوجد نشاط - لكن لا نعتبره خطر كبير
      riskScore += 0.5;
      factors.push('لا يوجد نشاط حديث في النظام - يُفضل تسجيل الدخول');
    }
  }
  
  // ===== تحليل نسبة النجاح مقابل الفشل =====
  if (totalCourses > 5) {
    const successRate = totalCourses > 0 ? (passedCourses / totalCourses) * 100 : 0;
    if (successRate >= 85) {
      factors.push(`معدل نجاح ممتاز (${successRate.toFixed(1)}%) - ${passedCourses} من ${totalCourses} مقرر`);
    } else if (successRate >= 70) {
      factors.push(`معدل نجاح جيد (${successRate.toFixed(1)}%) - ${passedCourses} من ${totalCourses} مقرر`);
    } else if (successRate >= 60) {
      factors.push(`معدل نجاح مقبول (${successRate.toFixed(1)}%) - ${passedCourses} من ${totalCourses} مقرر`);
    } else if (successRate < 50 && totalCourses >= 8) {
      riskScore += 1;
      factors.push(`معدل نجاح يحتاج تحسين (${successRate.toFixed(1)}%) - ${passedCourses} من ${totalCourses} مقرر`);
    }
  }
  
  // ===== تحديد مستوى الخطر النهائي - معايير دقيقة ومرنة =====
  // ✅ الافتراض: جميع الطلبة على المسار الصحيح (low) ما لم توجد مؤشرات خطر واضحة
  
  // خطر عالي: فقط في حالات الخطر الشديدة (score >= 4)
  // خطر متوسط: حالات تحتاج انتباه (score >= 2)
  // خطر منخفض (على المسار الصحيح): في جميع الحالات الأخرى (score < 2)
  
  if (riskScore >= 4) {
    riskLevel = 'high';
  } else if (riskScore >= 2) {
    riskLevel = 'medium';
  } else {
    riskLevel = 'low'; // ✅ افتراضياً: على المسار الصحيح
  }
  
  // حالات استثنائية - تحايد واضح
  // إذا كان المعدل أقل من 0.8، دائماً خطر عالي
  if (gpa > 0 && gpa < 0.8) {
    riskLevel = 'high';
  }
  
  // إذا كان المعدل جيد جداً (3.0+) ولا توجد مشاكل كبيرة، دائماً على المسار الصحيح
  if (gpa >= 3.0 && failedCourses <= 3 && riskScore < 2.5) {
    riskLevel = 'low';
  }
  
  // إذا كان المعدل جيد (2.5+) ولا توجد مؤشرات خطر قوية، على المسار الصحيح
  if (gpa >= 2.5 && failedCourses <= 5 && riskScore < 1.5) {
    riskLevel = 'low';
  }
  
  return { level: riskLevel, factors };
}

export function useAdvisorStudents() {
  const { user, userRole } = useAuthStore();

  return useQuery({
    queryKey: ['advisor-students', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];

      // Check if user is admin - admins see all students
      const isAdmin = userRole === 'admin';

      // Get assigned students (if not admin)
      let studentIds: string[] = [];
      
      if (!isAdmin) {
        const { data: assignments, error: assignmentsError } = await supabase
          .from('advisor_student_assignments')
          .select('student_id')
          .eq('advisor_id', user.id);

        if (assignmentsError) throw assignmentsError;
        
        // If no assignments, get all students (fallback for advisors without assignments)
        if (assignments && assignments.length > 0) {
          studentIds = assignments.map(a => a.student_id);
        }
      }

      // Get all users with advisor/admin roles to exclude them (safety check)
      const { data: nonStudents } = await supabase
        .from('user_roles')
        .select('user_id')
        .in('role', ['advisor', 'admin']);

      const nonStudentUserIds = new Set(nonStudents?.map(r => r.user_id) || []);

      // Get students data - if admin or no assignments, get all students
      let studentsQuery = supabase
        .from('students')
        .select(`
          id,
          user_id,
          student_id,
          department,
          gpa,
          year_level,
          total_credits,
          streak_days,
          xp_points
        `);
      
      // If we have specific student IDs and not admin, filter by them
      if (studentIds.length > 0 && !isAdmin) {
        studentsQuery = studentsQuery.in('id', studentIds);
      }
      // Otherwise, get all students (admin or advisor without assignments)
      
      const { data: allStudents, error: studentsError } = await studentsQuery;

      if (studentsError) throw studentsError;
      if (!allStudents) return [];

      // Filter out advisors and admins - only keep real students (safety check)
      const students = allStudents.filter(s => {
        // If user_id is null, it's a student without account - include it
        if (!s.user_id) return true;
        // If user_id exists and is NOT in non-student list, include it
        return !nonStudentUserIds.has(s.user_id);
      });

      // Get profiles for names
      const userIds = students.map(s => s.user_id);
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, full_name, full_name_ar, email')
        .in('user_id', userIds);

      if (profilesError) throw profilesError;
      const profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);

      // Get academic records for GPA history and risk analysis
      const studentStudentIds = students.map(s => s.student_id);
      const { data: academicRecords, error: recordsError } = await supabase
        .from('student_academic_records')
        .select(`
          student_id,
          course_code,
          academic_year,
          semester,
          final_grade,
          letter_grade,
          course_credits,
          cumulative_gpa_points,
          total_completed_hours,
          major,
          college
        `)
        .in('student_id', studentStudentIds)
        .order('academic_year', { ascending: true })
        .order('semester', { ascending: true });

      if (recordsError) throw recordsError;

      // Get latest summary records for each student (official GPA and hours)
      // Get all summary records with cumulative_gpa_points, then find latest for each student
      const { data: summaryRecords } = await supabase
        .from('student_academic_records')
        .select('student_id, cumulative_gpa_points, total_completed_hours, major, college, academic_year, semester')
        .in('student_id', studentStudentIds)
        .not('cumulative_gpa_points', 'is', null)
        .eq('course_code', '__SUMMARY__') // Only get summary records
        .order('academic_year', { ascending: false })
        .order('semester', { ascending: false });

      const latestSummaryMap = new Map<string, {
        gpa: number;
        totalHours: number;
        major: string | null;
        college: string | null;
      }>();

      // Group by student_id and take the first (latest) record for each
      if (summaryRecords) {
        const seen = new Set<string>();
        summaryRecords.forEach(record => {
          if (!seen.has(record.student_id)) {
            seen.add(record.student_id);
            latestSummaryMap.set(record.student_id, {
              gpa: record.cumulative_gpa_points || 0,
              totalHours: record.total_completed_hours || 0,
              major: record.major || null,
              college: record.college || null,
            });
          }
        });
      }

      // Process GPA history for each student
      const gpaHistoryMap = new Map<string, { semester: string; gpa: number }[]>();
      const academicSummaryMap = new Map<string, any>();

      studentStudentIds.forEach(studentId => {
        const records = academicRecords?.filter(r => r.student_id === studentId && r.course_code !== '__SUMMARY__') || [];
        
        // Group by semester
        const semesterMap = new Map<string, { year: string; semester: string; gpa: number }>();
        
        // Get all records with cumulative_gpa_points for history
        const summaryRecords = academicRecords?.filter(r => 
          r.student_id === studentId && 
          r.cumulative_gpa_points !== null &&
          r.course_code === '__SUMMARY__'
        ) || [];

        summaryRecords.forEach(record => {
          const key = `${record.academic_year}|${record.semester}`;
          semesterMap.set(key, {
            year: record.academic_year,
            semester: record.semester,
            gpa: record.cumulative_gpa_points!
          });
        });

        // Convert to history array (sorted chronologically)
        const history: { semester: string; gpa: number }[] = Array.from(semesterMap.entries())
          .map(([key, value]) => ({
            semester: `${value.year} - ${value.semester}`,
            gpa: value.gpa
          }))
          .sort((a, b) => a.semester.localeCompare(b.semester));
        
        if (history.length > 0) {
          gpaHistoryMap.set(studentId, history);
        }

        // Calculate academic summary - use same logic as Analytics page
        // ✅ FIX: Select best record for each course first (to handle retaken courses)
        // Group records by course code
        const courseRecordsMap = new Map<string, typeof records>();
        records.forEach(r => {
          if (!courseRecordsMap.has(r.course_code)) {
            courseRecordsMap.set(r.course_code, []);
          }
          courseRecordsMap.get(r.course_code)!.push(r);
        });

        // Select the best record for each course (highest grade, handles retakes)
        const bestRecords = Array.from(courseRecordsMap.values()).map(courseRecords => 
          selectBestRecordForCourse(courseRecords)
        );

        // Filter out P, W grades (equivalency/withdrawn)
        const validRecords = bestRecords.filter(r => {
          const letterGrade = r.letter_grade;
          const finalGrade = r.final_grade;
          // Exclude P (equivalency), W (withdrawn), and 60 (P equivalent)
          if (letterGrade === 'P' || letterGrade === 'W' || finalGrade === 60) return false;
          return true;
        });

        // ✅ FIX: Only count as failed if the course is actually failed (not passed)
        // This ensures that retaken courses that were passed are not counted as failed
        const failedCourses = validRecords.filter(r => 
          isFailed(r.letter_grade, r.final_grade) && !isPassingGrade(r.letter_grade, r.final_grade)
        ).length;

        const passedCourses = validRecords.filter(r => 
          isPassingGrade(r.letter_grade, r.final_grade)
        ).length;

        // Get official values from latest summary record (same as Analytics page)
        const latestSummary = latestSummaryMap.get(studentId);

        academicSummaryMap.set(studentId, {
          failedCourses,
          passedCourses,
          cumulativeGPA: latestSummary?.gpa || 0, // Use official GPA from latest summary
          totalCompletedHours: latestSummary?.totalHours || 0, // Use official hours
          major: latestSummary?.major || null,
          college: latestSummary?.college || null,
          semesters: Array.from(semesterMap.values()).map(v => ({
            semesterGPA: v.gpa,
            academic_year: v.year,
            semester: v.semester
          }))
        });
      });

      // Map departments - خطة 2026 و 2022 وما قبل 2022
      const departmentMap: Record<string, { en: string; ar: string }> = {
        // خطة 2026 - كلية هندسة الذكاء الاصطناعي
        'هندسة البرمجيات ونظم المعلومات الذكية': { en: 'Software Engineering and Intelligent Information Systems', ar: 'هندسة البرمجيات ونظم المعلومات الذكية' },
        'هندسة الذكاء الاصطناعي وعلوم البيانات': { en: 'Artificial Intelligence Engineering and Data Science', ar: 'هندسة الذكاء الاصطناعي وعلوم البيانات' },
        'هندسة نظم أمن المعلومات الذكية': { en: 'Intelligent Information Security Systems Engineering', ar: 'هندسة نظم أمن المعلومات الذكية' },
        'هندسة الروبوت والنظم الذكية': { en: 'Robotics and Intelligent Systems Engineering', ar: 'هندسة الروبوت والنظم الذكية' },
        'هندسة الاتصالات الذكية': { en: 'Smart Communications Engineering', ar: 'هندسة الاتصالات الذكية' },
        'الهندسة الطبية الذكية والمعلوماتية الحيوية': { en: 'Smart Medical Engineering and Bioinformatics', ar: 'الهندسة الطبية الذكية والمعلوماتية الحيوية' },
        // خطة 2022 - كلية الهندسة
        'هندسة البرمجيات ونظم المعلومات': { en: 'Software Engineering and Information Systems', ar: 'هندسة البرمجيات ونظم المعلومات' },
        'هندسة الذكاء الصنعي وعلوم البيانات': { en: 'Artificial Intelligence Engineering and Data Science', ar: 'هندسة الذكاء الصنعي وعلوم البيانات' },
        'هندسة أمن النظم والشبكات الحاسوبية': { en: 'Network and Systems Security Engineering', ar: 'هندسة أمن النظم والشبكات الحاسوبية' },
        'هندسة التحكم والروبوت': { en: 'Control and Robotics Engineering', ar: 'هندسة التحكم والروبوت' },
        'هندسة الاتصالات': { en: 'Communications Engineering', ar: 'هندسة الاتصالات' },
        // خطة قديمة - قبل 2022
        'هندسة المعلوماتية': { en: 'Information Engineering', ar: 'هندسة المعلوماتية' },
        // أسماء قديمة باللغة الإنجليزية للتوافق
        'Information Engineering': { en: 'Information Engineering', ar: 'هندسة المعلوماتية' },
        'Telecom Engineering': { en: 'Telecom Engineering', ar: 'هندسة الاتصالات' },
        'Biomedical Engineering': { en: 'Biomedical Engineering', ar: 'الهندسة الطبية' },
        'Computer Engineering': { en: 'Computer Engineering', ar: 'هندسة الحاسوب' },
      };

      // Build advisor students list
      const advisorStudents: AdvisorStudent[] = students.map(student => {
        const profile = profileMap.get(student.user_id);
        const dept = departmentMap[student.department] || { en: student.department, ar: student.department };
        const history = gpaHistoryMap.get(student.student_id) || [];
        const academicSummary = academicSummaryMap.get(student.student_id);
        
        // Use official GPA from latest summary record (same as Analytics page)
        const officialGPA = academicSummary?.cumulativeGPA || 0;

        // Calculate previous GPA from history (same logic as Analytics page)
        let previousGpa = officialGPA;
        if (history.length >= 2) {
          previousGpa = history[history.length - 2].gpa;
        } else if (history.length === 1) {
          previousGpa = history[0].gpa;
        }

        // Analyze risk
        const riskAnalysis = analyzeRisk(student, academicSummary);

        // Calculate year level based on completed hours (use academic summary - same as Analytics page)
        const completedHours = academicSummary?.totalCompletedHours ?? 0;
        const calculatedYearLevel = calculateYearLevel(completedHours);
        
        // Update department/major from academic records if available
        const actualMajor = academicSummary?.major || student.major || student.department;
        const actualDept = academicSummary?.college || student.department;
        
        // Map major to department
        let finalDept = dept;
        if (actualMajor) {
          // Try to find department from major
          const majorToDeptMap: Record<string, { en: string; ar: string }> = {
            'هندسة البرمجيات ونظم المعلومات الذكية': { en: 'Information Engineering', ar: 'هندسة المعلوماتية' },
            'هندسة نظم أمن المعلومات الذكية': { en: 'Information Engineering', ar: 'هندسة المعلوماتية' },
            'هندسة الذكاء الاصطناعي وعلوم البيانات': { en: 'Information Engineering', ar: 'هندسة المعلوماتية' },
          };
          
          if (majorToDeptMap[actualMajor]) {
            finalDept = majorToDeptMap[actualMajor];
          }
        }

        return {
          id: student.id,
          user_id: student.user_id,
          student_id: student.student_id,
          name: profile?.full_name || 'Unknown',
          nameAr: profile?.full_name_ar || profile?.full_name || 'غير معروف',
          email: profile?.email || '',
          department: finalDept.en,
          departmentAr: finalDept.ar,
          gpa: officialGPA, // Use official GPA from latest summary (same as Analytics page)
          previousGpa,
          year_level: calculatedYearLevel, // Use calculated year level based on completed hours
          riskLevel: riskAnalysis.level,
          riskFactors: riskAnalysis.factors,
          enrolledCourses: (academicSummary?.passedCourses || 0) + (academicSummary?.failedCourses || 0),
          failingCourses: academicSummary?.failedCourses || 0,
          total_credits: academicSummary?.totalCompletedHours || 0, // Use official hours from summary
          streak_days: student.streak_days || 0,
          xp_points: student.xp_points || 0,
          gpaHistory: history,
          lastActivity: student.streak_days 
            ? `${student.streak_days} ${student.streak_days === 1 ? 'يوم' : 'أيام'}`
            : 'غير نشط',
          attendanceRate: 85, // TODO: Calculate from actual attendance data if available
          missedAssignments: academicSummary?.failedCourses || 0,
        };
      });

      return advisorStudents;
    },
    enabled: !!user?.id,
    refetchOnWindowFocus: true,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
