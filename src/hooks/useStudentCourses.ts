import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAcademicRecord, CourseRecord } from '@/hooks/useAcademicRecord';
import { useMemo } from 'react';

interface Major {
  id: string;
  name: string;
  name_en: string | null;
  total_credits: number | null;
  duration_years: number | null;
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
  category?: string;
  // Related entities
  skills?: { id: string; name: string; name_ar: string | null; category: string | null }[];
  topics?: { id: string; name: string; name_ar: string | null }[];
  tools?: { id: string; name: string; name_ar: string | null; category: string | null }[];
  career_paths?: { id: string; name: string; name_ar: string | null }[];
  objectives_ar?: string | null;
  objectives_en?: string | null;
}

interface CourseMajor {
  course_id: string;
  major_id: string;
  is_required: boolean | null;
}

export interface EnrichedCourse extends Course {
  // Student's record for this course
  myGrade: string | null;
  myFinalGrade: number | null;
  gradePoints: number;
  isPassed: boolean;
  isFailed: boolean;
  isWithdrawn: boolean;
  isEquivalent: boolean; // P grade
  isExcludedFromGPA: boolean;
  isTaken: boolean;
  academicYear?: string;
  semester_taken?: string;
  // Major relationship
  isRequired: boolean;
  belongsToMajors: string[]; // List of major names this course belongs to
  isSharedCourse: boolean; // Belongs to multiple majors
  majorCount: number;
  // Rich relationships from Neo4j
  relatedSkills: { id: string; name: string; name_ar: string | null; category: string | null; level: string | null }[];
  relatedTopics: { id: string; name: string; name_ar: string | null }[];
  relatedTools: { id: string; name: string; name_ar: string | null; category: string | null }[];
  relatedCareerPaths: { id: string; name: string; name_ar: string | null; importance: string | null }[];
}

export interface StudentCoursesStats {
  totalCourses: number;
  passedCourses: number;
  failedCourses: number;
  remainingCourses: number;
  conditionalCourses: number;
  equivalentCourses: number;
  completedCredits: number;
  remainingCredits: number;
  requiredCredits: number;
  progressPercentage: number;
}

// Mapping for major names from academic records to database majors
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

export function useStudentCourses() {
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

  // Fetch all majors
  const { data: majors = [], isLoading: majorsLoading } = useQuery({
    queryKey: ['majors'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('majors')
        .select('*')
        .order('name');
      if (error) throw error;
      return data as Major[];
    },
  });

  // Fetch all courses
  const { data: allCourses = [], isLoading: coursesLoading } = useQuery({
    queryKey: ['all-courses'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .eq('is_active', true)
        .order('year_level', { ascending: true })
        .order('code', { ascending: true });
      if (error) throw error;
      return data as Course[];
    },
  });

  // Fetch course-major relationships
  const { data: courseMajors = [], isLoading: courseMajorsLoading } = useQuery({
    queryKey: ['course-majors'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('course_majors')
        .select('course_id, major_id, is_required');
      if (error) throw error;
      return data as CourseMajor[];
    },
  });

  // Fetch course-skills relationships
  const { data: courseSkills = [] } = useQuery({
    queryKey: ['course-skills-all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('course_skills')
        .select('course_id, skill_id, level, skills:skill_id (id, name, name_ar, category)');
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch course-topics relationships
  const { data: courseTopics = [] } = useQuery({
    queryKey: ['course-topics-all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('course_topics')
        .select('course_id, topic_id, topics:topic_id (id, name, name_ar)');
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch course-tools relationships
  const { data: courseTools = [] } = useQuery({
    queryKey: ['course-tools-all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('course_tools')
        .select('course_id, tool_id, tools:tool_id (id, name, name_ar, category)');
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch course-career paths relationships
  const { data: courseCareerPaths = [] } = useQuery({
    queryKey: ['course-career-paths-all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('course_career_paths')
        .select('course_id, career_path_id, importance, career_paths:career_path_id (id, name, name_ar)');
      if (error) throw error;
      return data || [];
    },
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

  // Build course-to-majors map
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

  // Build course relations maps
  const courseSkillsMap = useMemo(() => {
    const map = new Map<string, any[]>();
    courseSkills.forEach((cs: any) => {
      if (!map.has(cs.course_id)) map.set(cs.course_id, []);
      if (cs.skills) {
        map.get(cs.course_id)!.push({ ...cs.skills, level: cs.level });
      }
    });
    return map;
  }, [courseSkills]);

  const courseTopicsMap = useMemo(() => {
    const map = new Map<string, any[]>();
    courseTopics.forEach((ct: any) => {
      if (!map.has(ct.course_id)) map.set(ct.course_id, []);
      if (ct.topics) {
        map.get(ct.course_id)!.push(ct.topics);
      }
    });
    return map;
  }, [courseTopics]);

  const courseToolsMap = useMemo(() => {
    const map = new Map<string, any[]>();
    courseTools.forEach((ct: any) => {
      if (!map.has(ct.course_id)) map.set(ct.course_id, []);
      if (ct.tools) {
        map.get(ct.course_id)!.push(ct.tools);
      }
    });
    return map;
  }, [courseTools]);

  const courseCareerPathsMap = useMemo(() => {
    const map = new Map<string, any[]>();
    courseCareerPaths.forEach((ccp: any) => {
      if (!map.has(ccp.course_id)) map.set(ccp.course_id, []);
      if (ccp.career_paths) {
        map.get(ccp.course_id)!.push({ ...ccp.career_paths, importance: ccp.importance });
      }
    });
    return map;
  }, [courseCareerPaths]);

  // Build academic record map (normalized course_code -> CourseRecord)
  // Store both normalized and original keys for flexible lookup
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

  // Filter and enrich courses for student's major
  const enrichedCourses = useMemo((): EnrichedCourse[] => {
    if (!allCourses.length) return [];

    return allCourses.map(course => {
      const majorInfo = courseMajorMap.get(course.id);
      const majorIds = majorInfo?.majorIds || [];
      const majorNames = majorIds.map(id => 
        majors.find(m => m.id === id)?.name || ''
      ).filter(Boolean);

      // Check if course belongs to student's major
      const belongsToStudentMajor = studentMajorId 
        ? majorIds.includes(studentMajorId)
        : true; // Show all if no major detected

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

      // Get related entities
      const relatedSkills = courseSkillsMap.get(course.id) || [];
      const relatedTopics = courseTopicsMap.get(course.id) || [];
      const relatedTools = courseToolsMap.get(course.id) || [];
      const relatedCareerPaths = courseCareerPathsMap.get(course.id) || [];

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
        isExcludedFromGPA: academicRecord?.isExcludedFromGPA || false,
        isTaken: !!academicRecord,
        academicYear: academicRecord?.academic_year,
        semester_taken: academicRecord?.semester,
        // Major info
        isRequired: majorInfo?.isRequired ?? true,
        belongsToMajors: majorNames,
        isSharedCourse: majorIds.length > 1,
        majorCount: majorIds.length,
        // Rich relationships from Neo4j
        relatedSkills,
        relatedTopics,
        relatedTools,
        relatedCareerPaths,
        // Hide courses not in student's major
        _belongsToStudentMajor: belongsToStudentMajor,
      } as EnrichedCourse & { _belongsToStudentMajor: boolean };
    }).filter((c: any) => c._belongsToStudentMajor || c.majorCount === 0 || c.majorCount >= 3);
    // Show courses that: belong to student major, have no major (legacy), or are shared (3+ majors)
  }, [allCourses, courseMajorMap, majors, studentMajorId, academicRecordMap, courseSkillsMap, courseTopicsMap, courseToolsMap, courseCareerPathsMap]);

  // Calculate statistics
  const stats = useMemo((): StudentCoursesStats => {
    const majorCourses = enrichedCourses.filter(c => 
      studentMajorId ? c.belongsToMajors.length > 0 : true
    );

    const passed = majorCourses.filter(c => c.isPassed);
    const failed = majorCourses.filter(c => c.isFailed);
    const remaining = majorCourses.filter(c => !c.isTaken);
    const conditional = majorCourses.filter(c => 
      c.myGrade === 'D' || c.myGrade === 'D+'
    );
    const equivalent = majorCourses.filter(c => c.isEquivalent);

    const completedCredits = passed.reduce((sum, c) => sum + c.credits, 0);
    const totalCredits = majorCourses.reduce((sum, c) => sum + c.credits, 0);
    const requiredCredits = majors.find(m => m.id === studentMajorId)?.total_credits || academicSummary?.requiredHours || 180;

    return {
      totalCourses: majorCourses.length,
      passedCourses: passed.length,
      failedCourses: failed.length,
      remainingCourses: remaining.length,
      conditionalCourses: conditional.length,
      equivalentCourses: equivalent.length,
      completedCredits,
      remainingCredits: Math.max(requiredCredits - completedCredits, 0),
      requiredCredits,
      progressPercentage: Math.min((completedCredits / requiredCredits) * 100, 100),
    };
  }, [enrichedCourses, studentMajorId, majors]);

  // Get current major info
  const currentMajor = useMemo(() => {
    if (!studentMajorId) return null;
    return majors.find(m => m.id === studentMajorId) || null;
  }, [studentMajorId, majors]);

  return {
    courses: enrichedCourses,
    allMajors: majors,
    currentMajor,
    studentMajor,
    stats,
    academicSummary,
    isLoading: academicLoading || majorsLoading || coursesLoading || courseMajorsLoading,
  };
}
