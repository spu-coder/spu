/**
 * usePersonalizedCourses - Personalized Academic Path System
 * 
 * This hook provides strict specialization-based course filtering:
 * - Student sees ONLY courses from their major (~54-60 courses)
 * - Cross-references with 110k academic records for real statistics
 * - Neo4j-synced data: skills, tools, topics, career paths
 * - Prerequisites and dependents from graph relationships
 */

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAcademicRecord, CourseRecord } from '@/hooks/useAcademicRecord';
import { useMemo } from 'react';

// ============= Interfaces =============

interface Major {
  id: string;
  name: string;
  name_en: string | null;
  total_credits: number | null;
  duration_years: number | null;
  description: string | null;
}

interface Course {
  id: string;
  code: string;
  name: string;
  name_ar: string | null;
  description: string | null;
  description_ar: string | null;
  credits: number;
  department: string;
  year_level: number;
  semester: string | null;
  difficulty_rating: number | null;
  hours_theory: number | null;
  hours_lab: number | null;
  is_active: boolean;
  objectives_ar: string | null;
  objectives_en: string | null;
  is_bottleneck: boolean | null;
  critical_path_depth: number | null;
}

interface Skill {
  id: string;
  name: string;
  name_ar: string | null;
  category: string | null;
  level?: string | null;
}

interface Topic {
  id: string;
  name: string;
  name_ar: string | null;
}

interface Tool {
  id: string;
  name: string;
  name_ar: string | null;
  category: string | null;
}

interface CareerPath {
  id: string;
  name: string;
  name_ar: string | null;
  importance?: string | null;
}

export interface CourseStatisticsData {
  course_code: string;
  course_name: string;
  total_enrollments: number;
  pass_count: number;
  fail_count: number;
  withdraw_count: number;
  conditional_count: number;
  average_grade: number | null;
  pass_rate: number | null;
  fail_rate: number | null;
  difficulty_rating: number | null;
}

export interface PersonalizedCourse extends Course {
  // Student's personal record
  myGrade: string | null;
  myFinalGrade: number | null;
  gradePoints: number;
  isPassed: boolean;
  isFailed: boolean;
  isWithdrawn: boolean;
  isEquivalent: boolean;
  isTaken: boolean;
  academicYear?: string;
  semesterTaken?: string;
  
  // Major relationship
  isRequired: boolean;
  belongsToMajors: string[];
  isInStudentMajor: boolean;
  majorCount: number;
  
  // Course category
  courseCategory: 'core' | 'elective' | 'university' | 'shared';
  
  // Real statistics from 110k records
  statistics: CourseStatisticsData | null;
  
  // Neo4j relationships
  skills: Skill[];
  topics: Topic[];
  tools: Tool[];
  careerPaths: CareerPath[];
  
  // Prerequisites
  prerequisiteCodes: string[];
  dependentCodes: string[];
  canTake: boolean;
  prerequisitesMet: string[];
  prerequisitesMissing: string[];
}

export interface PersonalizedCoursesStats {
  totalInMajor: number;
  passedCourses: number;
  failedCourses: number;
  remainingCourses: number;
  conditionalCourses: number;
  equivalentCourses: number;
  completedCredits: number;
  remainingCredits: number;
  requiredCredits: number;
  progressPercentage: number;
  averageGPA: number;
}

// ============= Major Name Normalization =============

const MAJOR_NAME_MAPPING: Record<string, string> = {
  'الهندسة المعلوماتية/هندسة أمن النظم والشبكات الحاسوبية': 'هندسة أمن النظم والشبكات الحاسوبية',
  'الهندسة المعلوماتية/هندسة البرمجيات ونظم المعلومات': 'هندسة البرمجيات ونظم المعلومات',
  'الهندسة المعلوماتية/هندسة الذكاء الصنعي وعلوم البيانات': 'هندسة الذكاء الصنعي وعلوم البيانات',
  'هندسة الاتصالات و الشبكات': 'هندسة الاتصالات',
  'هندسة الحاسوب و التحكم': 'هندسة التحكم والروبوت',
  'هندسة الحاسوب و المعلوماتية': 'هندسة البرمجيات ونظم المعلومات',
  'هندسة الذكاء الصنعي': 'هندسة الذكاء الصنعي وعلوم البيانات',
  'هندسة حاسوب (اختصاص عام)': 'هندسة البرمجيات ونظم المعلومات',
};

function normalizeMajorName(majorName: string | null): string | null {
  if (!majorName) return null;
  return MAJOR_NAME_MAPPING[majorName] || majorName;
}

// Normalize course code for comparison (handle . vs - differences and case)
// This handles both CIFC.2.02 and CIFC-2-02 as the same
function normalizeCourseCode(code: string): string {
  if (!code) return '';
  // Normalize: convert to uppercase and replace dots with dashes
  return code.toUpperCase().replace(/\./g, '-');
}

// ============= Main Hook =============

export function usePersonalizedCourses() {
  const { 
    allCourses: academicRecordCourses, 
    summary: academicSummary, 
    isLoading: academicLoading,
    department,
  } = useAcademicRecord();

  // Get student's major from academic record
  const studentMajor = useMemo(() => {
    const rawMajor = academicSummary?.major || department || null;
    return normalizeMajorName(rawMajor);
  }, [academicSummary?.major, department]);

  // ============= Data Fetching =============

  // Fetch all majors
  const { data: majors = [], isLoading: majorsLoading } = useQuery({
    queryKey: ['majors-list'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('majors')
        .select('*')
        .order('name');
      if (error) throw error;
      return data as Major[];
    },
    staleTime: 1000 * 60 * 30,
  });

  // Fetch course-major relationships
  const { data: courseMajors = [], isLoading: courseMajorsLoading } = useQuery({
    queryKey: ['course-majors-relations'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('course_majors')
        .select('course_id, major_id, is_required');
      if (error) throw error;
      return data;
    },
    staleTime: 1000 * 60 * 30,
  });

  // Get student's major ID
  const studentMajorId = useMemo(() => {
    if (!studentMajor || !majors.length) return null;
    const found = majors.find(m => 
      m.name === studentMajor || 
      m.name_en === studentMajor ||
      m.name.includes(studentMajor) ||
      studentMajor.includes(m.name)
    );
    return found?.id || null;
  }, [studentMajor, majors]);

  // Build course IDs for student's major
  const majorCourseIds = useMemo(() => {
    if (!studentMajorId) return new Set<string>();
    return new Set(
      courseMajors
        .filter(cm => cm.major_id === studentMajorId)
        .map(cm => cm.course_id)
    );
  }, [studentMajorId, courseMajors]);

  // Fetch ONLY courses in student's major (strict filtering)
  const { data: allCourses = [], isLoading: coursesLoading } = useQuery({
    queryKey: ['major-courses', studentMajorId],
    queryFn: async () => {
      if (!studentMajorId || majorCourseIds.size === 0) {
        // Fallback: fetch all courses if no major detected
        const { data, error } = await supabase
          .from('courses')
          .select('*')
          .eq('is_active', true)
          .order('year_level')
          .order('code');
        if (error) throw error;
        return data as Course[];
      }

      // Fetch only courses in the student's major
      const courseIdArray = Array.from(majorCourseIds);
      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .in('id', courseIdArray)
        .eq('is_active', true)
        .order('year_level')
        .order('code');
      if (error) throw error;
      return data as Course[];
    },
    enabled: majors.length > 0 && courseMajors.length > 0,
    staleTime: 1000 * 60 * 30,
  });

  // Fetch real statistics from 110k academic records
  const { data: courseStatistics = [], isLoading: statsLoading } = useQuery({
    queryKey: ['course-statistics-real'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_course_statistics');
      if (error) throw error;
      return (data || []).map((row: any) => ({
        course_code: String(row.course_code),
        course_name: String(row.course_name ?? row.course_code),
        total_enrollments: Number(row.total_enrollments ?? 0),
        pass_count: Number(row.pass_count ?? 0),
        fail_count: Number(row.fail_count ?? 0),
        withdraw_count: Number(row.withdraw_count ?? 0),
        conditional_count: Number(row.conditional_count ?? 0),
        average_grade: row.average_grade != null ? Math.round(Number(row.average_grade) * 10) / 10 : null,
        pass_rate: row.pass_rate != null ? Number(row.pass_rate) : null,
        fail_rate: row.fail_rate != null ? Number(row.fail_rate) : null,
        difficulty_rating: row.difficulty_rating != null ? Number(row.difficulty_rating) : null,
      })) as CourseStatisticsData[];
    },
    staleTime: 1000 * 60 * 30,
  });

  // Fetch Neo4j relationships: Skills
  const { data: courseSkills = [] } = useQuery({
    queryKey: ['course-skills-relations'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('course_skills')
        .select('course_id, level, skills:skill_id (id, name, name_ar, category)');
      if (error) throw error;
      return data || [];
    },
    staleTime: 1000 * 60 * 30,
  });

  // Fetch Neo4j relationships: Topics
  const { data: courseTopics = [] } = useQuery({
    queryKey: ['course-topics-relations'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('course_topics')
        .select('course_id, topics:topic_id (id, name, name_ar)');
      if (error) throw error;
      return data || [];
    },
    staleTime: 1000 * 60 * 30,
  });

  // Fetch Neo4j relationships: Tools
  const { data: courseTools = [] } = useQuery({
    queryKey: ['course-tools-relations'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('course_tools')
        .select('course_id, tools:tool_id (id, name, name_ar, category)');
      if (error) throw error;
      return data || [];
    },
    staleTime: 1000 * 60 * 30,
  });

  // Fetch Neo4j relationships: Career Paths
  const { data: courseCareerPaths = [] } = useQuery({
    queryKey: ['course-career-paths-relations'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('course_career_paths')
        .select('course_id, importance, career_paths:career_path_id (id, name, name_ar)');
      if (error) throw error;
      return data || [];
    },
    staleTime: 1000 * 60 * 30,
  });

  // Fetch prerequisites
  const { data: prerequisites = [] } = useQuery({
    queryKey: ['course-prerequisites-relations'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('course_prerequisites')
        .select(`
          course_id,
          prerequisite_id,
          courses!course_prerequisites_prerequisite_id_fkey (code)
        `);
      if (error) throw error;
      return data || [];
    },
    staleTime: 1000 * 60 * 30,
  });

  // ============= Build Maps =============

  const statisticsMap = useMemo(() => {
    const map = new Map<string, CourseStatisticsData>();
    courseStatistics.forEach(stat => map.set(stat.course_code, stat));
    return map;
  }, [courseStatistics]);

  const courseMajorMap = useMemo(() => {
    const map = new Map<string, { majorIds: string[]; isRequired: boolean }>();
    courseMajors.forEach(cm => {
      if (!map.has(cm.course_id)) {
        map.set(cm.course_id, { majorIds: [], isRequired: true });
      }
      const entry = map.get(cm.course_id)!;
      entry.majorIds.push(cm.major_id);
      if (cm.is_required === false) entry.isRequired = false;
    });
    return map;
  }, [courseMajors]);

  const courseSkillsMap = useMemo(() => {
    const map = new Map<string, Skill[]>();
    courseSkills.forEach((cs: any) => {
      if (!map.has(cs.course_id)) map.set(cs.course_id, []);
      if (cs.skills) {
        map.get(cs.course_id)!.push({ ...cs.skills, level: cs.level });
      }
    });
    return map;
  }, [courseSkills]);

  const courseTopicsMap = useMemo(() => {
    const map = new Map<string, Topic[]>();
    courseTopics.forEach((ct: any) => {
      if (!map.has(ct.course_id)) map.set(ct.course_id, []);
      if (ct.topics) map.get(ct.course_id)!.push(ct.topics);
    });
    return map;
  }, [courseTopics]);

  const courseToolsMap = useMemo(() => {
    const map = new Map<string, Tool[]>();
    courseTools.forEach((ct: any) => {
      if (!map.has(ct.course_id)) map.set(ct.course_id, []);
      if (ct.tools) map.get(ct.course_id)!.push(ct.tools);
    });
    return map;
  }, [courseTools]);

  const courseCareerPathsMap = useMemo(() => {
    const map = new Map<string, CareerPath[]>();
    courseCareerPaths.forEach((ccp: any) => {
      if (!map.has(ccp.course_id)) map.set(ccp.course_id, []);
      if (ccp.career_paths) {
        map.get(ccp.course_id)!.push({ ...ccp.career_paths, importance: ccp.importance });
      }
    });
    return map;
  }, [courseCareerPaths]);

  const prerequisitesMap = useMemo(() => {
    const map = new Map<string, string[]>(); // course_id -> prerequisite codes
    prerequisites.forEach((p: any) => {
      if (!map.has(p.course_id)) map.set(p.course_id, []);
      if (p.courses?.code) {
        map.get(p.course_id)!.push(p.courses.code);
      }
    });
    return map;
  }, [prerequisites]);

  const dependentsMap = useMemo(() => {
    const map = new Map<string, string[]>(); // prerequisite_id -> dependent course codes
    const courseCodeMap = new Map<string, string>();
    allCourses.forEach(c => courseCodeMap.set(c.id, c.code));
    
    prerequisites.forEach((p: any) => {
      if (!map.has(p.prerequisite_id)) map.set(p.prerequisite_id, []);
      const courseCode = courseCodeMap.get(p.course_id);
      if (courseCode) {
        map.get(p.prerequisite_id)!.push(courseCode);
      }
    });
    return map;
  }, [prerequisites, allCourses]);

  // Build academic record map
  const academicRecordMap = useMemo(() => {
    const map = new Map<string, CourseRecord>();
    academicRecordCourses.forEach(c => {
      if (!c.course_code) return;
      // Store by normalized code for flexible matching
      const normalizedCode = normalizeCourseCode(c.course_code);
      // Only keep the latest record for each course
      if (!map.has(normalizedCode)) {
        map.set(normalizedCode, c);
      } else {
        // If we have multiple records, keep the one with better data (non-null grade)
        const existing = map.get(normalizedCode)!;
        if (!existing.final_grade && c.final_grade) {
          map.set(normalizedCode, c);
        } else if (existing.final_grade && c.final_grade) {
          // Keep the one with higher grade or more recent
          map.set(normalizedCode, c);
        }
      }
    });
    return map;
  }, [academicRecordCourses]);

  // Passed course codes for prerequisite checking (normalized)
  const passedCourseCodes = useMemo(() => {
    return new Set(
      academicRecordCourses
        .filter(c => c.isPassed)
        .map(c => normalizeCourseCode(c.course_code))
    );
  }, [academicRecordCourses]);

  // ============= Enrich Courses =============

  const personalizedCourses = useMemo((): PersonalizedCourse[] => {
    if (!allCourses.length) return [];

    return allCourses.map(course => {
      const majorInfo = courseMajorMap.get(course.id);
      const majorIds = majorInfo?.majorIds || [];
      const majorNames = majorIds.map(id => 
        majors.find(m => m.id === id)?.name || ''
      ).filter(Boolean);

      const isInStudentMajor = studentMajorId ? majorIds.includes(studentMajorId) : true;
      
      // Try to find academic record using normalized code matching
      // This handles variations like CIFC.2.02 vs CIFC-2-02
      const normalizedCourseCode = normalizeCourseCode(course.code);
      let academicRecord = academicRecordMap.get(normalizedCourseCode);
      
      // If not found, try original code format
      if (!academicRecord) {
        academicRecord = academicRecordMap.get(course.code.toUpperCase()) || 
                        academicRecordMap.get(course.code);
      }
      
      // Try variations: with dots and with dashes
      if (!academicRecord) {
        const dotVariation = course.code.replace(/-/g, '.');
        const dashVariation = course.code.replace(/\./g, '-');
        academicRecord = academicRecordMap.get(normalizeCourseCode(dotVariation)) ||
                        academicRecordMap.get(normalizeCourseCode(dashVariation));
      }
      
      const statistics = statisticsMap.get(course.code) || null;

      // Prerequisite analysis (using normalized codes)
      const prereqCodes = prerequisitesMap.get(course.id) || [];
      const dependentCodes = dependentsMap.get(course.id) || [];
      const prerequisitesMet = prereqCodes.filter(code => 
        passedCourseCodes.has(normalizeCourseCode(code))
      );
      const prerequisitesMissing = prereqCodes.filter(code => 
        !passedCourseCodes.has(normalizeCourseCode(code))
      );
      const canTake = prerequisitesMissing.length === 0 || academicRecord?.isPassed;

      // Determine course category
      let courseCategory: 'core' | 'elective' | 'university' | 'shared' = 'core';
      if (majorIds.length >= 3) {
        courseCategory = 'shared';
      } else if (course.code.startsWith('REQU') || course.code.startsWith('UNIV')) {
        courseCategory = 'university';
      } else if (majorInfo?.isRequired === false) {
        courseCategory = 'elective';
      }

      return {
        ...course,
        // Academic record
        myGrade: academicRecord?.letter_grade || null,
        myFinalGrade: academicRecord?.final_grade || null,
        gradePoints: academicRecord?.grade_points || 0,
        isPassed: academicRecord?.isPassed || false,
        isFailed: academicRecord?.isFailed || false,
        isWithdrawn: academicRecord?.isWithdrawn || false,
        isEquivalent: academicRecord?.isEquivalent || false,
        isTaken: !!academicRecord,
        academicYear: academicRecord?.academic_year,
        semesterTaken: academicRecord?.semester,
        
        // Major relationship
        isRequired: majorInfo?.isRequired ?? true,
        belongsToMajors: majorNames,
        isInStudentMajor,
        majorCount: majorIds.length,
        courseCategory,
        
        // Real statistics
        statistics,
        
        // Neo4j relationships
        skills: courseSkillsMap.get(course.id) || [],
        topics: courseTopicsMap.get(course.id) || [],
        tools: courseToolsMap.get(course.id) || [],
        careerPaths: courseCareerPathsMap.get(course.id) || [],
        
        // Prerequisites
        prerequisiteCodes: prereqCodes,
        dependentCodes,
        canTake,
        prerequisitesMet,
        prerequisitesMissing,
      };
    });
  }, [
    allCourses, courseMajorMap, majors, studentMajorId, academicRecordMap,
    statisticsMap, courseSkillsMap, courseTopicsMap, courseToolsMap,
    courseCareerPathsMap, prerequisitesMap, dependentsMap, passedCourseCodes
  ]);

  // ============= Calculate Statistics =============

  const stats = useMemo((): PersonalizedCoursesStats => {
    const courses = personalizedCourses;
    
    const passed = courses.filter(c => c.isPassed);
    const failed = courses.filter(c => c.isFailed);
    const remaining = courses.filter(c => !c.isTaken);
    const conditional = courses.filter(c => c.myGrade === 'D' || c.myGrade === 'D+');
    const equivalent = courses.filter(c => c.isEquivalent);

    const completedCredits = passed.reduce((sum, c) => sum + c.credits, 0);
    const totalCredits = courses.reduce((sum, c) => sum + c.credits, 0);
    const requiredCredits = majors.find(m => m.id === studentMajorId)?.total_credits || 171;

    // Calculate GPA from non-equivalent passed courses
    const gpaEligible = passed.filter(c => !c.isEquivalent && c.gradePoints > 0);
    const totalGradePoints = gpaEligible.reduce((sum, c) => sum + (c.gradePoints * c.credits), 0);
    const totalGpaCredits = gpaEligible.reduce((sum, c) => sum + c.credits, 0);
    const averageGPA = totalGpaCredits > 0 ? totalGradePoints / totalGpaCredits : 0;

    return {
      totalInMajor: courses.length,
      passedCourses: passed.length,
      failedCourses: failed.length,
      remainingCourses: remaining.length,
      conditionalCourses: conditional.length,
      equivalentCourses: equivalent.length,
      completedCredits,
      remainingCredits: Math.max(requiredCredits - completedCredits, 0),
      requiredCredits,
      progressPercentage: Math.min((completedCredits / requiredCredits) * 100, 100),
      averageGPA: Math.round(averageGPA * 100) / 100,
    };
  }, [personalizedCourses, majors, studentMajorId]);

  // ============= Helper Functions =============

  const getStatisticsForCourse = (courseCode: string) => statisticsMap.get(courseCode) || null;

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

  const getRecommendation = (course: PersonalizedCourse, isRTL: boolean): string => {
    const stats = course.statistics;
    if (!stats) return isRTL ? 'لا توجد بيانات كافية' : 'Insufficient data';
    
    if (stats.total_enrollments < 30) {
      return isRTL ? 'بيانات محدودة - عدد المسجلين قليل' : 'Limited data - few enrollments';
    }
    
    if (stats.fail_rate !== null && stats.fail_rate >= 35) {
      return isRTL ? '⚠️ مقرر صعب جداً - نسبة رسوب عالية، يحتاج تركيز كبير' : '⚠️ Very hard - high fail rate, needs focus';
    }
    if (stats.fail_rate !== null && stats.fail_rate >= 25) {
      return isRTL ? '⚠️ مقرر صعب - خصص وقتاً إضافياً للدراسة' : '⚠️ Hard - allocate extra study time';
    }
    if (stats.pass_rate !== null && stats.pass_rate >= 85) {
      return isRTL ? '✅ مقرر سهل - يمكن دراسته مع مقررات صعبة' : '✅ Easy - can combine with harder courses';
    }
    
    return isRTL ? 'مقرر عادي - التزم بالمحاضرات والواجبات' : 'Normal - attend lectures and do assignments';
  };

  // ============= Return =============

  const currentMajor = majors.find(m => m.id === studentMajorId) || null;

  return {
    // Data
    courses: personalizedCourses,
    allMajors: majors,
    currentMajor,
    studentMajor,
    studentMajorId,
    stats,
    academicSummary,
    
    // Helpers
    getStatisticsForCourse,
    getDifficultyLabel,
    getDifficultyColor,
    getPassRateColor,
    getRecommendation,
    
    // Loading state
    isLoading: academicLoading || majorsLoading || coursesLoading || courseMajorsLoading || statsLoading,
    isStatsLoading: statsLoading,
  };
}
