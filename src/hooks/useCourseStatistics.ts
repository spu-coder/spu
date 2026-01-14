import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface CourseStatistics {
  course_code: string;
  course_name: string;
  total_enrollments: number;
  pass_count: number;
  fail_count: number;
  withdraw_count: number;
  conditional_count: number;
  average_grade: number | null;
  average_gpa: number | null;
  difficulty_rating: number | null;
  pass_rate: number | null;
  fail_rate: number | null;
  recommended_semester: string | null;
}

// Grade to GPA mapping based on the official scale
const GRADE_TO_GPA: Record<string, number> = {
  'A+': 4.0, 'A': 3.75, 
  'B+': 3.50, 'B': 3.25, 
  'C+': 3.0, 'C': 2.75, 
  'D+': 2.5, 'D': 2.25,
  'E': 2.0,
  'F': 0.0, 'Z': 0.0,
};

// Passing grades
const PASSING_GRADES = new Set(['A+', 'A', 'B+', 'B', 'C+', 'C', 'D+', 'D', 'E', 'P', 'ناجح']);
const CONDITIONAL_GRADES = new Set(['D', 'D+', 'E']);
const FAILING_GRADES = new Set(['F', 'Z', 'راسب']);
const WITHDRAW_GRADES = new Set(['W', 'انسحاب', 'منسحب']);

export function useCourseStatistics(enabled: boolean = true) {
  // Fetch aggregated statistics from the database (across ALL students)
  const { data: statistics = [], isLoading, refetch } = useQuery({
    queryKey: ['course-statistics-v3'],
    queryFn: async () => {
      try {
        const { data, error } = await supabase.rpc('get_course_statistics');
        if (error) {
          console.error('Error fetching course statistics:', error);
          // Return empty array instead of throwing to prevent crashes
          return [];
        }

      return (data || []).map((row: any) => {
        const averageGradeRaw = row.average_grade;
        const averageGrade = averageGradeRaw == null ? null : Number(averageGradeRaw);
        const averageGpa = null; // not provided by this aggregate RPC

        return {
          course_code: String(row.course_code),
          course_name: String(row.course_name ?? row.course_code),
          total_enrollments: Number(row.total_enrollments ?? 0),
          pass_count: Number(row.pass_count ?? 0),
          fail_count: Number(row.fail_count ?? 0),
          withdraw_count: Number(row.withdraw_count ?? 0),
          conditional_count: Number(row.conditional_count ?? 0),
          average_grade: averageGrade !== null && Number.isFinite(averageGrade) ? Math.round(averageGrade * 10) / 10 : null,
          average_gpa: averageGpa,
          difficulty_rating: row.difficulty_rating == null ? null : Number(row.difficulty_rating),
          pass_rate: row.pass_rate == null ? null : Number(row.pass_rate),
          fail_rate: row.fail_rate == null ? null : Number(row.fail_rate),
          recommended_semester: null,
        } satisfies CourseStatistics;
      }).sort((a: CourseStatistics, b: CourseStatistics) => b.total_enrollments - a.total_enrollments);
      } catch (err) {
        console.error('Error in course statistics query:', err);
        return [];
      }
    },
    enabled, // Only fetch if enabled
    staleTime: 1000 * 60 * 30, // Cache for 30 minutes
    gcTime: 1000 * 60 * 60, // Keep in cache for 1 hour
    retry: 1, // Only retry once on failure
  });

  // Create a map for easy lookup
  const statisticsMap = new Map<string, CourseStatistics>();
  statistics?.forEach(stat => {
    statisticsMap.set(stat.course_code, stat);
  });

  const getStatisticsForCourse = (courseCode: string): CourseStatistics | null => {
    return statisticsMap.get(courseCode) || null;
  };

  const getDifficultyLabel = (rating: number | null, isRTL: boolean): string => {
    if (rating === null) return isRTL ? 'غير محدد' : 'Unknown';
    if (rating <= 1.5) return isRTL ? 'سهل جداً' : 'Very Easy';
    if (rating <= 2.5) return isRTL ? 'سهل' : 'Easy';
    if (rating <= 3.5) return isRTL ? 'متوسط' : 'Medium';
    if (rating <= 4.5) return isRTL ? 'صعب' : 'Hard';
    return isRTL ? 'صعب جداً' : 'Very Hard';
  };

  const getDifficultyColor = (rating: number | null): string => {
    if (rating === null) return 'bg-muted text-muted-foreground';
    if (rating <= 1.5) return 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400';
    if (rating <= 2.5) return 'bg-green-500/20 text-green-600 dark:text-green-400';
    if (rating <= 3.5) return 'bg-yellow-500/20 text-yellow-600 dark:text-yellow-400';
    if (rating <= 4.5) return 'bg-orange-500/20 text-orange-600 dark:text-orange-400';
    return 'bg-red-500/20 text-red-600 dark:text-red-400';
  };

  const getPassRateColor = (rate: number | null): string => {
    if (rate === null) return 'text-muted-foreground';
    if (rate >= 80) return 'text-emerald-600 dark:text-emerald-400';
    if (rate >= 65) return 'text-green-600 dark:text-green-400';
    if (rate >= 50) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-red-600 dark:text-red-400';
  };

  const getRecommendation = (stats: CourseStatistics | null, isRTL: boolean): string => {
    if (!stats) return isRTL ? 'لا توجد بيانات كافية' : 'Insufficient data';
    
    const { pass_rate, fail_rate, difficulty_rating, total_enrollments } = stats;
    
    if (total_enrollments < 30) {
      return isRTL ? 'بيانات محدودة - عدد المسجلين قليل' : 'Limited data - few enrollments';
    }
    
    if (fail_rate !== null && fail_rate >= 35) {
      return isRTL ? '⚠️ مقرر صعب جداً - نسبة رسوب عالية جداً، يحتاج تركيز كبير ووقت إضافي' : '⚠️ Very hard - very high fail rate, needs significant focus';
    }
    if (fail_rate !== null && fail_rate >= 25) {
      return isRTL ? '⚠️ مقرر صعب - خصص وقتاً إضافياً للدراسة والتمارين' : '⚠️ Hard course - allocate extra study time';
    }
    if (fail_rate !== null && fail_rate >= 15) {
      return isRTL ? 'مقرر متوسط الصعوبة - دراسة منتظمة مطلوبة' : 'Moderate difficulty - regular study needed';
    }
    if (pass_rate !== null && pass_rate >= 85) {
      return isRTL ? '✅ مقرر سهل - يمكن دراسته مع مقررات صعبة' : '✅ Easy - can combine with harder courses';
    }
    
    return isRTL ? 'مقرر عادي - التزم بالمحاضرات والواجبات' : 'Normal - attend lectures and do assignments';
  };

  return {
    statistics,
    statisticsMap,
    isLoading,
    refetch,
    getStatisticsForCourse,
    getDifficultyLabel,
    getDifficultyColor,
    getPassRateColor,
    getRecommendation,
  };
}