/**
 * Courses Page - Displays student's academic courses
 * 
 * Uses the SAME data source as Analytics page for accuracy:
 * - Data from useAcademicRecord hook (student_academic_records table)
 * - Exact same course list as Analytics page
 * - Consistent data across both pages
 */

import { useState, useMemo, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MainLayout } from '@/components/layout/MainLayout';
import { CardGlass, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useLanguageStore } from '@/stores/languageStore';
import { useThemeStore } from '@/stores/themeStore';
import { motion } from 'framer-motion';
import { useAcademicRecord, isPassingGrade, normalizeCourseName, isCourseNameMatch } from '@/hooks/useAcademicRecord';
import { supabase } from '@/integrations/supabase/client';
import { useNeo4jQuery } from '@/hooks/api/useNeo4jQuery';
import { localNeo4j } from '@/services/localNeo4j';
import { 
  Search, BookOpen, Clock, Calendar, TrendingUp, 
  Award, CheckCircle2, XCircle, AlertTriangle,
  GraduationCap, AlertCircle, BookMarked, ChevronRight,
  Info, Gauge, ThumbsUp, ThumbsDown, Lightbulb,
  Zap, Wrench, Tag, Briefcase, Lock, Unlock, ArrowRight,
  Target, Layers, Star, BarChart3, GitCompare, X
} from 'lucide-react';

// Course Statistics from 110k records
interface CourseStatistics {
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

// Neo4j relationships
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

// Extended Course Display with all data
interface CourseDisplay {
  course_code: string;
  course_name: string;
  credits: number;
  final_grade: number | null;
  letter_grade: string | null;
  academic_year: string;
  semester: string;
  semesterOrder: number;
  isEquivalent: boolean;
  isPassed: boolean;
  isFailed: boolean;
  isWithdrawn: boolean;
  // Course details from courses table
  description?: string | null;
  description_ar?: string | null;
  objectives_en?: string | null;
  objectives_ar?: string | null;
  hours_theory?: number | null;
  hours_lab?: number | null;
  department?: string;
  year_level?: number;
  // Statistics
  statistics?: CourseStatistics | null;
  // Neo4j relationships
  skills: Skill[];
  topics: Topic[];
  tools: Tool[];
  careerPaths: CareerPath[];
  // Prerequisites
  prerequisiteCodes: string[];
  dependentCodes: string[];
  prerequisitesMet: string[];
  prerequisitesMissing: string[];
  canTake: boolean;
  // Major relationships
  belongsToMajors: string[];
  courseCategory: 'core' | 'elective' | 'university' | 'shared';
}

function getGradeColor(grade: string | null, isDark: boolean, isEquivalent: boolean = false): string {
  if (!grade) return isDark ? 'bg-gray-700 text-gray-300' : 'bg-gray-200 text-gray-700';
  if (isEquivalent) return isDark ? 'bg-blue-600 text-white' : 'bg-blue-500 text-white';
  
  const gradeUpper = grade.toUpperCase();
  if (gradeUpper.includes('A+') || gradeUpper === 'A+') return isDark ? 'bg-emerald-600 text-white' : 'bg-emerald-500 text-white';
  if (gradeUpper.includes('A-') || gradeUpper === 'A-') return isDark ? 'bg-emerald-700 text-white' : 'bg-emerald-400 text-white';
  if (gradeUpper === 'A') return isDark ? 'bg-green-600 text-white' : 'bg-green-500 text-white';
  if (gradeUpper.includes('B+') || gradeUpper === 'B+') return isDark ? 'bg-lime-600 text-white' : 'bg-lime-500 text-white';
  if (gradeUpper.includes('B-') || gradeUpper === 'B-') return isDark ? 'bg-yellow-600 text-white' : 'bg-yellow-500 text-white';
  if (gradeUpper === 'B') return isDark ? 'bg-yellow-700 text-white' : 'bg-yellow-400 text-white';
  if (gradeUpper.includes('C+') || gradeUpper === 'C+') return isDark ? 'bg-orange-600 text-white' : 'bg-orange-500 text-white';
  if (gradeUpper === 'C') return isDark ? 'bg-orange-700 text-white' : 'bg-orange-400 text-white';
  if (gradeUpper === 'D' || gradeUpper === 'D+') return isDark ? 'bg-orange-600 text-white' : 'bg-orange-500 text-white';
  if (gradeUpper === 'F') return isDark ? 'bg-red-800 text-white' : 'bg-red-600 text-white';
  return isDark ? 'bg-gray-700 text-gray-300' : 'bg-gray-200 text-gray-700';
}

export default function Courses() {
  const { language } = useLanguageStore();
  const { theme } = useThemeStore();
  const isRTL = language === 'ar';
  const isDark = theme === 'dark';
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<string>('all');
  const [selectedCourse, setSelectedCourse] = useState<CourseDisplay | null>(null);
  const [selectedForCompare, setSelectedForCompare] = useState<Set<string>>(new Set());
  const [showCompareDialog, setShowCompareDialog] = useState(false);

  const { summary, allCourses, records, isLoading, hasAcademicRecord } = useAcademicRecord();
  
  // Use local Neo4j data
  const { getCourses: getNeo4jCourses } = useNeo4jQuery();
  
  // Load local Neo4j data on mount
  const [neo4jDataLoaded, setNeo4jDataLoaded] = useState(false);
  useEffect(() => {
    const loadData = async () => {
      try {
        // Ensure data is loaded
        await localNeo4j.reload();
        // Check if data is actually loaded
        const courses = localNeo4j.getAllCourses();
        if (courses.length > 0) {
          console.log(`✅ Local Neo4j data loaded: ${courses.length} courses`);
          setNeo4jDataLoaded(true);
        } else {
          console.warn('⚠️ Local Neo4j data loaded but empty. Retrying...');
          // Retry after a delay
          setTimeout(async () => {
            await localNeo4j.reload();
            const retryCourses = localNeo4j.getAllCourses();
            if (retryCourses.length > 0) {
              console.log(`✅ Local Neo4j data loaded on retry: ${retryCourses.length} courses`);
              setNeo4jDataLoaded(true);
            } else {
              console.error('❌ Failed to load local Neo4j data after retry');
            }
          }, 500);
        }
      } catch (error) {
        console.error('Failed to load local Neo4j data:', error);
      }
    };
    loadData();
  }, []);

  // Fetch course statistics from 110k records
  const { data: courseStatistics = [], isLoading: statsLoading } = useQuery({
    queryKey: ['course-statistics'],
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
      })) as CourseStatistics[];
    },
    staleTime: 1000 * 60 * 30,
  });

  // Fetch course details - use local Neo4j data first, fallback to Supabase
  const { data: courseDetails = [] } = useQuery({
    queryKey: ['course-details-local'],
    queryFn: async () => {
      try {
        // Try to get from local Neo4j data first
        const neo4jCourses = await getNeo4jCourses();
        if (neo4jCourses && neo4jCourses.length > 0) {
          // Transform Neo4j format to expected format
          return neo4jCourses.map((c: any) => ({
            id: c.id || c.code,
            code: c.code,
            description: c.description,
            description_ar: c.description_ar,
            objectives_en: c.objectives_en,
            objectives_ar: c.objectives_ar,
            hours_theory: c.hours_theory,
            hours_lab: c.hours_lab,
            department: c.department,
            year_level: c.year_level,
            // Include Neo4j relationships
            skills: c.skills || [],
            topics: c.topics || [],
            tools: c.tools || [],
            careers: c.career_paths || [],
            majors: c.major_ids || [],
          }));
        }
      } catch (error) {
        console.warn('Failed to load from local Neo4j, falling back to Supabase:', error);
      }
      
      // Fallback to Supabase
      const { data, error } = await supabase
        .from('courses')
        .select('id, code, description, description_ar, objectives_en, objectives_ar, hours_theory, hours_lab, department, year_level')
        .eq('is_active', true);
      if (error) throw error;
      return data || [];
    },
    staleTime: 1000 * 60 * 30,
  });

  // Use local Neo4j data for relationships
  const neo4jCoursesData = useMemo(() => {
    if (!neo4jDataLoaded) {
      return { courseMap: new Map(), prereqMap: new Map(), dependentsMap: new Map(), majors: [], courses: [] };
    }
    
    const courses = localNeo4j.getAllCourses();
    const prerequisites = localNeo4j.getAllPrerequisites();
    const majors = localNeo4j.getAllMajors();
    
    // Build course code to course map
    const courseMap = new Map<string, any>();
    courses.forEach(c => courseMap.set(c.code, c));
    
    // Build prerequisites map by course code
    const prereqMap = new Map<string, string[]>();
    prerequisites.forEach(p => {
      const fromCode = p.from_code || p.from || '';
      const toCode = p.to_code || p.to || '';
      if (fromCode && toCode) {
        if (!prereqMap.has(fromCode)) {
          prereqMap.set(fromCode, []);
        }
        prereqMap.get(fromCode)!.push(toCode);
      }
    });
    
    // Build dependents map (reverse prerequisites)
    const dependentsMap = new Map<string, string[]>();
    prerequisites.forEach(p => {
      const fromCode = p.from_code || p.from || '';
      const toCode = p.to_code || p.to || '';
      if (fromCode && toCode) {
        if (!dependentsMap.has(toCode)) {
          dependentsMap.set(toCode, []);
        }
        dependentsMap.get(toCode)!.push(fromCode);
      }
    });
    
    return { courseMap, prereqMap, dependentsMap, majors, courses };
  }, [neo4jDataLoaded]);

  // Build relationship maps from local Neo4j data
  const courseSkills = useMemo(() => {
    const result: any[] = [];
    neo4jCoursesData.courses.forEach(course => {
      if (course.skills && course.skills.length > 0) {
        course.skills.forEach((skillName: string) => {
          result.push({
            course_id: course.code,
            course_code: course.code,
            skills: { name: skillName, name_ar: skillName }
          });
        });
      }
    });
    return result;
  }, [neo4jCoursesData]);

  const courseTopics = useMemo(() => {
    const result: any[] = [];
    neo4jCoursesData.courses.forEach(course => {
      if (course.topics && course.topics.length > 0) {
        course.topics.forEach((topicName: string) => {
          result.push({
            course_id: course.code,
            course_code: course.code,
            topics: { name: topicName, name_ar: topicName }
          });
        });
      }
    });
    return result;
  }, [neo4jCoursesData]);

  const courseTools = useMemo(() => {
    const result: any[] = [];
    neo4jCoursesData.courses.forEach(course => {
      if (course.tools && course.tools.length > 0) {
        course.tools.forEach((toolName: string) => {
          result.push({
            course_id: course.code,
            course_code: course.code,
            tools: { name: toolName, name_ar: toolName }
          });
        });
      }
    });
    return result;
  }, [neo4jCoursesData]);

  const courseCareerPaths = useMemo(() => {
    const result: any[] = [];
    neo4jCoursesData.courses.forEach(course => {
      if (course.careers && course.careers.length > 0) {
        course.careers.forEach((careerName: string) => {
          result.push({
            course_id: course.code,
            course_code: course.code,
            career_paths: { name: careerName, name_ar: careerName }
          });
        });
      }
    });
    return result;
  }, [neo4jCoursesData]);

  const prerequisites = useMemo(() => {
    const result: any[] = [];
    neo4jCoursesData.prereqMap.forEach((prereqCodes, courseCode) => {
      prereqCodes.forEach(prereqCode => {
        result.push({
          course_id: courseCode,
          course_code: courseCode,
          courses: { code: prereqCode }
        });
      });
    });
    return result;
  }, [neo4jCoursesData]);

  const courseMajors = useMemo(() => {
    const result: any[] = [];
    neo4jCoursesData.courses.forEach(course => {
      if (course.majors && course.majors.length > 0) {
        course.majors.forEach((majorName: string) => {
          result.push({
            course_id: course.code,
            course_code: course.code,
            majors: { name: majorName }
          });
        });
      }
    });
    return result;
  }, [neo4jCoursesData]);

  // Build maps for fast lookup
  const statisticsMap = useMemo(() => {
    const map = new Map<string, CourseStatistics>();
    courseStatistics.forEach(stat => map.set(stat.course_code, stat));
    return map;
  }, [courseStatistics]);

  const detailsMap = useMemo(() => {
    const map = new Map<string, any>();
    courseDetails.forEach(detail => map.set(detail.code, detail));
    return map;
  }, [courseDetails]);

  const skillsMap = useMemo(() => {
    const map = new Map<string, Skill[]>();
    // Use local Neo4j data
    courseSkills.forEach((cs: any) => {
      const courseCode = cs.course_code || cs.course_id;
      if (!map.has(courseCode)) map.set(courseCode, []);
      if (cs.skills) {
        map.get(courseCode)!.push({ 
          id: cs.skills.name, 
          name: cs.skills.name, 
          name_ar: cs.skills.name_ar || cs.skills.name,
          category: cs.skills.category,
          level: cs.level 
        });
      }
    });
    // Also check course details
    courseDetails.forEach((c: any) => {
      if (c.skills && Array.isArray(c.skills)) {
        if (!map.has(c.code)) map.set(c.code, []);
        c.skills.forEach((skillName: string) => {
          map.get(c.code)!.push({
            id: skillName,
            name: skillName,
            name_ar: skillName,
            category: null,
          });
        });
      }
    });
    return map;
  }, [courseSkills, courseDetails]);

  const topicsMap = useMemo(() => {
    const map = new Map<string, Topic[]>();
    courseTopics.forEach((ct: any) => {
      const courseCode = ct.course_code || ct.course_id;
      if (!map.has(courseCode)) map.set(courseCode, []);
      if (ct.topics) {
        map.get(courseCode)!.push({
          id: ct.topics.name,
          name: ct.topics.name,
          name_ar: ct.topics.name_ar || ct.topics.name,
        });
      }
    });
    // Also check course details
    courseDetails.forEach((c: any) => {
      if (c.topics && Array.isArray(c.topics)) {
        if (!map.has(c.code)) map.set(c.code, []);
        c.topics.forEach((topicName: string) => {
          map.get(c.code)!.push({
            id: topicName,
            name: topicName,
            name_ar: topicName,
          });
        });
      }
    });
    return map;
  }, [courseTopics, courseDetails]);

  const toolsMap = useMemo(() => {
    const map = new Map<string, Tool[]>();
    courseTools.forEach((ct: any) => {
      const courseCode = ct.course_code || ct.course_id;
      if (!map.has(courseCode)) map.set(courseCode, []);
      if (ct.tools) {
        map.get(courseCode)!.push({
          id: ct.tools.name,
          name: ct.tools.name,
          name_ar: ct.tools.name_ar || ct.tools.name,
          category: ct.tools.category,
        });
      }
    });
    // Also check course details
    courseDetails.forEach((c: any) => {
      if (c.tools && Array.isArray(c.tools)) {
        if (!map.has(c.code)) map.set(c.code, []);
        c.tools.forEach((toolName: string) => {
          map.get(c.code)!.push({
            id: toolName,
            name: toolName,
            name_ar: toolName,
            category: null,
          });
        });
      }
    });
    return map;
  }, [courseTools, courseDetails]);

  const careerPathsMap = useMemo(() => {
    const map = new Map<string, CareerPath[]>();
    courseCareerPaths.forEach((ccp: any) => {
      const courseCode = ccp.course_code || ccp.course_id;
      if (!map.has(courseCode)) map.set(courseCode, []);
      if (ccp.career_paths) {
        map.get(courseCode)!.push({
          id: ccp.career_paths.name,
          name: ccp.career_paths.name,
          name_ar: ccp.career_paths.name_ar || ccp.career_paths.name,
          importance: ccp.importance,
        });
      }
    });
    // Also check course details
    courseDetails.forEach((c: any) => {
      if (c.careers && Array.isArray(c.careers)) {
        if (!map.has(c.code)) map.set(c.code, []);
        c.careers.forEach((careerName: string) => {
          map.get(c.code)!.push({
            id: careerName,
            name: careerName,
            name_ar: careerName,
            importance: null,
          });
        });
      }
    });
    return map;
  }, [courseCareerPaths, courseDetails]);

  const prerequisitesMap = useMemo(() => {
    // Use local Neo4j data directly
    return neo4jCoursesData.prereqMap;
  }, [neo4jCoursesData]);

  const dependentsMap = useMemo(() => {
    // Use local Neo4j data directly
    return neo4jCoursesData.dependentsMap;
  }, [neo4jCoursesData]);

  const courseMajorMap = useMemo(() => {
    const map = new Map<string, { majorIds: string[]; majors: string[]; isRequired: boolean }>();
    courseMajors.forEach((cm: any) => {
      const courseCode = cm.course_code || cm.course_id;
      if (!map.has(courseCode)) {
        map.set(courseCode, { majorIds: [], majors: [], isRequired: true });
      }
      const entry = map.get(courseCode)!;
      entry.majors.push(cm.majors?.name || cm.majors);
      entry.isRequired = true;
    });
    // Also check course details
    courseDetails.forEach((c: any) => {
      if (c.majors && Array.isArray(c.majors)) {
        if (!map.has(c.code)) {
          map.set(c.code, { majorIds: [], majors: [], isRequired: true });
        }
        const entry = map.get(c.code)!;
        c.majors.forEach((majorName: string) => {
          if (!entry.majors.includes(majorName)) {
            entry.majors.push(majorName);
          }
        });
      }
    });
    return map;
  }, [courseMajors, courseDetails]);

  // Normalize course code for comparison (handle . vs - differences)
  const normalizeCourseCode = (code: string): string => {
    if (!code) return '';
    // Normalize: convert to uppercase and replace dots with dashes
    // This handles both REQU.1.01 and REQU-1-01 as the same
    return code.toUpperCase().replace(/\./g, '-');
  };

  // Helper function to normalize course name for matching
  const normalizeCourseName = (name: string | null | undefined | any): string => {
    // Convert to string and handle null/undefined
    if (name == null) return '';
    const nameStr = typeof name === 'string' ? name : String(name);
    if (!nameStr || nameStr.trim === undefined) return '';
    // Remove extra spaces, convert to lowercase, remove common prefixes/suffixes
    return nameStr
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .replace(/^(مقرر|course|مادة|subject)\s*/i, '')
      .replace(/\s*$/g, '');
  };

  // Helper function to check if course names are similar (fuzzy match)
  const isCourseNameSimilar = (name1: string | null | undefined | any, name2: string | null | undefined | any): boolean => {
    if (name1 == null || name2 == null) return false;
    const norm1 = normalizeCourseName(name1);
    const norm2 = normalizeCourseName(name2);
    
    // Exact match after normalization
    if (norm1 === norm2) return true;
    
    // Check if one contains the other (for partial matches)
    if (norm1.includes(norm2) || norm2.includes(norm1)) {
      // Ensure minimum length to avoid false positives
      const minLength = Math.min(norm1.length, norm2.length);
      return minLength >= 5; // At least 5 characters for partial match
    }
    
    return false;
  };

  // Build comprehensive map of completed courses from all academic records
  // This includes all courses from records, not just those in allCourses
  const completedCoursesMap = useMemo(() => {
    const map = new Map<string, { code: string; name: string; passed: boolean }>();
    
    if (!records || records.length === 0) {
      // Fallback to allCourses if records not available
      allCourses.forEach(c => {
        if (c.isPassed || c.isEquivalent) {
          const normalizedCode = normalizeCourseCode(c.course_code);
          map.set(normalizedCode, {
            code: c.course_code,
            name: c.course_name ? String(c.course_name) : '',
            passed: true
          });
        }
      });
      return map;
    }

    // Process all records - CHECK ALL RECORDS, not just latest
    // If student passed a course in ANY semester, consider it completed
    // This handles cases where student passed with D, then failed or withdrew later
    // IMPORTANT: Even if student withdrew (W) or failed later, if they passed in ANY semester, 
    // the course is considered completed
    const coursePassedMap = new Map<string, { code: string; name: string; passed: boolean; grade: string | null }>();
    
    records.forEach(record => {
      if (record.course_code === '__SUMMARY__') return; // Skip summary rows
      
      const courseCode = record.course_code;
      const letterGrade = record.letter_grade;
      const finalGrade = record.final_grade;
      
      // Skip withdrawn records (W) - they don't count as passed
      // But if we later find a passing grade for the same course, we'll mark it as passed
      if (letterGrade === 'W') {
        // Don't add withdrawn records, but don't prevent adding passed records later
        return;
      }
      
      // Check if this record shows the student passed
      const passed = isPassingGrade 
        ? isPassingGrade(letterGrade, finalGrade)
        : (finalGrade !== null && finalGrade >= 50);
      
      const isEquivalent = letterGrade === 'P' || finalGrade === 60;
      
      // Debug logging for specific courses (CIFC.2.02 and CIFC.2.05)
      const isTargetCourse = courseCode === 'CIFC.2.02' || courseCode === 'CIFC.2.05';
      if (isTargetCourse) {
        console.log(`🔍 [${record.academic_year} ${record.semester}] ${courseCode}: grade=${letterGrade}, final=${finalGrade}, passed=${passed}, equiv=${isEquivalent}`);
      }
      
      // If student passed in this record (D, D+, C, B, A, etc.), mark as completed
      // This will override any later failures or withdrawals
      // IMPORTANT: D grade (50) is passing, so it should be marked as completed
      if (passed || isEquivalent) {
        const normalizedCode = normalizeCourseCode(courseCode);
        const existing = coursePassedMap.get(normalizedCode);
        
        // Always mark as passed if this record shows passing
        // This ensures that if student passed with D in semester 1, then withdrew in semester 2,
        // the course is still marked as completed
        if (!existing || !existing.passed) {
          coursePassedMap.set(normalizedCode, {
            code: courseCode,
            name: record.course_name ? String(record.course_name) : '',
            passed: true,
            grade: letterGrade || null
          });
          if (isTargetCourse) {
            console.log(`✅✅✅ COMPLETED: ${courseCode} (${record.course_name}) grade ${letterGrade || finalGrade} from ${record.academic_year} ${record.semester}`);
          } else {
            console.log(`✅ Marking course ${courseCode} (${record.course_name}) as completed with grade ${letterGrade || finalGrade}`);
          }
        } else if (existing && isTargetCourse) {
          console.log(`ℹ️ ${courseCode} already marked as completed (grade: ${existing.grade})`);
        }
      } else if (isTargetCourse) {
        console.log(`❌ ${courseCode} NOT passed: letterGrade=${letterGrade}, finalGrade=${finalGrade}`);
      }
    });

    // Add all passed courses to the map with variations
    coursePassedMap.forEach((courseData, normalizedCode) => {
      if (courseData.passed) {
        map.set(normalizedCode, {
          code: courseData.code,
          name: courseData.name,
          passed: true
        });
        
        // Also store by original code variations
        const variations = [
          courseData.code.toUpperCase(),
          courseData.code.toUpperCase().replace(/\./g, '-'),
          courseData.code.toUpperCase().replace(/-/g, '.'),
        ];
        variations.forEach(variation => {
          const normalizedVariation = normalizeCourseCode(variation);
          if (!map.has(normalizedVariation)) {
            map.set(normalizedVariation, {
              code: courseData.code,
              name: courseData.name,
              passed: true
            });
          }
        });
      }
    });

    // Also add from allCourses as backup (for courses that might be in equivalency reset)
    allCourses.forEach(c => {
      if (c.isPassed || c.isEquivalent) {
        const normalizedCode = normalizeCourseCode(c.course_code);
        if (!map.has(normalizedCode)) {
          map.set(normalizedCode, {
            code: c.course_code,
            name: c.course_name ? String(c.course_name) : '',
            passed: true
          });
        }
      }
    });

    return map;
  }, [records, allCourses]);

  // Passed course codes for prerequisite checking (using comprehensive map)
  const passedCourseCodes = useMemo(() => {
    const codes = new Set<string>();
    completedCoursesMap.forEach((value, normalizedCode) => {
      codes.add(normalizedCode);
      // Also add variations
      codes.add(normalizeCourseCode(value.code));
      codes.add(normalizeCourseCode(value.code.toUpperCase()));
    });
    return codes;
  }, [completedCoursesMap]);

  // Get course ID from code (we'll need this)
  const courseCodeToIdMap = useMemo(() => {
    const map = new Map<string, string>();
    courseDetails.forEach((c: any) => {
      map.set(c.code, c.id || c.code);
    });
    return map;
  }, [courseDetails]);
  
  // Check if a course is completed (by code or name matching)
  const isCoursePassed = (courseCode: string, courseName?: string, passedCodes?: Set<string>): boolean => {
    if (!courseCode) return false;
    
    const codesToCheck = passedCodes || passedCourseCodes;
    
    // Normalize the course code
    const normalized = normalizeCourseCode(courseCode);
    
    // Check exact match by code
    if (codesToCheck.has(normalized)) return true;
    if (completedCoursesMap.has(normalized)) return true;
    
    // Check variations (with dots and dashes)
    const variations = [
      courseCode,
      courseCode.replace(/\./g, '-'),
      courseCode.replace(/-/g, '.'),
      normalized,
      normalized.replace(/-/g, '.'),
    ];
    
    // Check if any variation exists in passed codes
    for (const variation of variations) {
      const normalizedVariation = normalizeCourseCode(variation);
      if (codesToCheck.has(normalizedVariation)) {
        return true;
      }
      if (completedCoursesMap.has(normalizedVariation)) {
        return true;
      }
    }
    
    // If code matching failed and we have course name, try name matching
    if (courseName) {
      for (const [normalizedCode, courseData] of completedCoursesMap) {
        if (isCourseNameSimilar(courseName, courseData.name)) {
          return true;
        }
      }
    }
    
    return false;
  };

  // Convert remaining course to CourseDisplay format
  const convertRemainingToDisplay = (course: any): CourseDisplay | null => {
    if (!course || !course.code) return null;
    
    const courseCode = course.code;
    const details = detailsMap.get(courseCode);
    const localCourse = neo4jCoursesData.courseMap.get(courseCode);
    const statistics = statisticsMap.get(courseCode) || null;
    
    // Get Neo4j relationships
    const skills = skillsMap.get(courseCode) || [];
    const topics = topicsMap.get(courseCode) || [];
    const tools = toolsMap.get(courseCode) || [];
    const careerPaths = careerPathsMap.get(courseCode) || [];
    
    // Get prerequisites
    const prereqCodes = prerequisitesMap.get(courseCode) || [];
    const dependentCodes = dependentsMap.get(courseCode) || [];
    const prerequisitesMet = prereqCodes.filter(code => isCoursePassed(code, passedCourseCodes));
    const prerequisitesMissing = prereqCodes.filter(code => !isCoursePassed(code, passedCourseCodes));
    const canTake = prerequisitesMissing.length === 0;
    
    // Get major info
    const majorInfo = courseMajorMap.get(courseCode);
    const belongsToMajors = majorInfo?.majors || [];
    let courseCategory: 'core' | 'elective' | 'university' | 'shared' = 'core';
    if (majorInfo?.majorIds && majorInfo.majorIds.length >= 3) {
      courseCategory = 'shared';
    } else if (courseCode.startsWith('REQU') || courseCode.startsWith('UNIV')) {
      courseCategory = 'university';
    } else if (majorInfo?.isRequired === false) {
      courseCategory = 'elective';
    }
    
    return {
      course_code: courseCode,
      course_name: course.name_ar || course.name || courseCode,
      credits: course.credits || 3,
      final_grade: null,
      letter_grade: null,
      academic_year: '',
      semester: '',
      semesterOrder: 0,
      isEquivalent: false,
      isPassed: false,
      isFailed: false,
      isWithdrawn: false,
      description: localCourse?.description || localCourse?.description_en || details?.description || null,
      description_ar: localCourse?.description_ar || details?.description_ar || null,
      objectives_en: localCourse?.objectives_en || details?.objectives_en || null,
      objectives_ar: localCourse?.objectives_ar || details?.objectives_ar || null,
      hours_theory: localCourse?.hours_theory || details?.hours_theory || null,
      hours_lab: localCourse?.hours_lab || details?.hours_lab || null,
      department: localCourse?.department || details?.department || null,
      year_level: localCourse?.year_level || localCourse?.year || details?.year_level || course.year_level || null,
      statistics,
      skills,
      topics,
      tools,
      careerPaths,
      prerequisiteCodes: prereqCodes,
      dependentCodes,
      prerequisitesMet,
      prerequisitesMissing,
      canTake,
      belongsToMajors,
      courseCategory,
    };
  };

  // Check if student has completed any elective course
  // An elective is a course that's completed but not in the required courses list for the major
  const hasCompletedElective = useMemo(() => {
    if (!summary?.major || !neo4jDataLoaded) return false;
    
    // Get all required courses for the major
    const requiredCourses = localNeo4j.getCoursesForMajor(summary.major);
    const requiredCodes = new Set(
      requiredCourses
        .map(c => normalizeCourseCode(c.code))
        .filter(code => code && code !== '-' && code !== '')
    );
    
    // Check if any completed course is NOT in the required list (meaning it's an elective)
    for (const [normalizedCode, courseData] of completedCoursesMap) {
      const courseCode = courseData.code;
      // Skip placeholder
      if (!courseCode || courseCode === '-' || courseCode === '') continue;
      
      const normalized = normalizeCourseCode(courseCode);
      
      // If completed course is not in required courses, it's an elective
      if (!requiredCodes.has(normalized)) {
        // Double check by name matching
        const completedCourseName = (courseData.name || '').toLowerCase();
        const isPlaceholder = completedCourseName.includes('متطلب قسم') || 
                             completedCourseName.includes('department course elective');
        
        if (!isPlaceholder) {
          console.log(`✅ Found completed elective: ${courseCode} (${courseData.name})`);
          return true;
        }
      }
    }
    
    return false;
  }, [completedCoursesMap, summary?.major, neo4jDataLoaded]);

  // Calculate remaining courses for student's major
  const remainingCourses = useMemo(() => {
    if (!summary?.major) {
      return [];
    }
    
    if (!neo4jDataLoaded) {
      return [];
    }
    
    // Get all courses for the student's major from local Neo4j data
    const majorCourses = localNeo4j.getCoursesForMajor(summary.major);
    
    // Use completedCoursesMap for accurate matching
    const passedCodes = passedCourseCodes;
    
    // Find courses that belong to major but haven't been passed
    const remaining = majorCourses
      .filter(course => {
        const courseCode = course.code;
        if (!courseCode) return false;
        
        // Special handling for elective requirement placeholder
        // If student has completed any elective course, exclude the placeholder
        if (courseCode === '-' || courseCode === '' || 
            course.name_ar === 'متطلب قسم/تخصص اختياري' ||
            course.name === 'Department Course Elective') {
          // If student has completed at least one elective, don't show this placeholder
          if (hasCompletedElective) {
            console.log(`✅ Elective requirement fulfilled (student has completed elective courses), excluding placeholder`);
            return false;
          }
          // Otherwise show it as remaining
          return true;
        }
        
        // Get course name for matching (prefer Arabic name)
        const courseName = course.name_ar || course.name || '';
        
        // Check if already passed (using both code and name matching with completedCoursesMap)
        const isPassed = isCoursePassed(courseCode, courseName, passedCodes);
        
        if (isPassed) {
          console.log(`✅ Course ${courseCode} (${courseName}) is already completed, excluding from remaining`);
        }
        
        return !isPassed;
      })
      .map(course => {
        const courseCode = course.code;
        // Check prerequisites
        const prerequisites = localNeo4j.getPrerequisitesForCourse(courseCode);
        const hasPrerequisites = prerequisites.length > 0;
        
        // Check if prerequisites are met (using normalized comparison)
        const allPrereqsMet = prerequisites.every(prereq => 
          isCoursePassed(prereq.code, passedCodes)
        );
        
        return {
          ...course,
          canTake: !hasPrerequisites || allPrereqsMet,
          prerequisitesMet: prerequisites.filter(p => isCoursePassed(p.code, passedCodes)),
          prerequisitesMissing: prerequisites.filter(p => !isCoursePassed(p.code, passedCodes)),
          prerequisites: prerequisites.map(p => p.code),
        };
      });
    
    // Sort by year level, then by code
    return remaining.sort((a, b) => {
      if ((a.year_level || a.year || 0) !== (b.year_level || b.year || 0)) {
        return (a.year_level || a.year || 0) - (b.year_level || b.year || 0);
      }
      return a.code.localeCompare(b.code);
    });
  }, [summary?.major, allCourses, neo4jDataLoaded, detailsMap, neo4jCoursesData, statisticsMap, skillsMap, topicsMap, toolsMap, careerPathsMap, prerequisitesMap, dependentsMap, courseMajorMap, passedCourseCodes, completedCoursesMap, hasCompletedElective]);

  // Convert remaining courses to CourseDisplay format
  const remainingCoursesDisplay = useMemo(() => {
    return remainingCourses
      .map(course => convertRemainingToDisplay(course))
      .filter((course): course is CourseDisplay => course !== null);
  }, [remainingCourses, detailsMap, neo4jCoursesData, statisticsMap, skillsMap, topicsMap, toolsMap, careerPathsMap, prerequisitesMap, dependentsMap, courseMajorMap, passedCourseCodes]);

  // Get all courses using allCourses from useAcademicRecord (which already selects best record per course)
  // This ensures we only show the best grade for each course (by name matching, not code)
  const allSemestersCourses = useMemo(() => {
    if (!allCourses || allCourses.length === 0) return [];
    
    // Use a Map to deduplicate courses by normalized name
    // This ensures we only show one record per course (the best one from allCourses)
    const coursesMap = new Map<string, CourseDisplay>();
    
    allCourses.forEach(course => {
      // Normalize course name for matching
      const normalizedName = normalizeCourseName(course.course_name);
      
      // Check if we already have a course with similar name
      let matchingKey: string | null = null;
      if (normalizedName) {
        // Check by normalized name
        for (const existingKey of coursesMap.keys()) {
          const existingCourse = coursesMap.get(existingKey);
          if (existingCourse && isCourseNameMatch(existingCourse.course_name, course.course_name)) {
            matchingKey = existingKey;
            break;
          }
        }
      } else {
        // Fallback to course code if name is empty
        const fallbackKey = course.course_code;
        if (coursesMap.has(fallbackKey)) {
          // Skip duplicate
          return;
        }
      }
      
      if (matchingKey) {
        // Skip duplicate - allCourses already selected the best record
        return;
      }
      
      const isEquivalent = course.letter_grade === 'P' || course.final_grade === 60;
      
      // Get course details - try by code first, then by name matching
      const courseCode = course.course_code;
      let details = detailsMap.get(courseCode);
      let localCourse = neo4jCoursesData.courseMap.get(courseCode);
      
      // If not found by code, try to find by name matching
      if (!localCourse && course.course_name) {
        for (const [code, local] of neo4jCoursesData.courseMap.entries()) {
          if (isCourseNameMatch(local.name_ar || local.name || '', course.course_name)) {
            localCourse = local;
            break;
          }
        }
      }
      
      // Get statistics - try by code first, then by name
      let statistics = statisticsMap.get(courseCode) || null;
      if (!statistics && course.course_name) {
        for (const [code, stats] of statisticsMap.entries()) {
          if (isCourseNameMatch(stats.course_name, course.course_name)) {
            statistics = stats;
            break;
          }
        }
      }
      
      // Get Neo4j relationships - try by code first, then by name matching with local courses
      let skills = skillsMap.get(courseCode) || [];
      let topics = topicsMap.get(courseCode) || [];
      let tools = toolsMap.get(courseCode) || [];
      let careerPaths = careerPathsMap.get(courseCode) || [];
      
      // If not found by code, try to find by matching course name with local Neo4j courses
      if ((skills.length === 0 || topics.length === 0 || tools.length === 0 || careerPaths.length === 0) && course.course_name) {
        // Find matching course in local Neo4j data by name
        let matchingLocalCourse: any = null;
        for (const [code, local] of neo4jCoursesData.courseMap.entries()) {
          if (isCourseNameMatch(local.name_ar || local.name || '', course.course_name)) {
            matchingLocalCourse = { code, ...local };
            break;
          }
        }
        
        if (matchingLocalCourse) {
          // Use the matching course code to get relationships
          const matchingCode = matchingLocalCourse.code;
          if (skills.length === 0) {
            skills = skillsMap.get(matchingCode) || [];
          }
          if (topics.length === 0) {
            topics = topicsMap.get(matchingCode) || [];
          }
          if (tools.length === 0) {
            tools = toolsMap.get(matchingCode) || [];
          }
          if (careerPaths.length === 0) {
            careerPaths = careerPathsMap.get(matchingCode) || [];
          }
        }
      }
      
      // Get prerequisites from local Neo4j data - try by code first, then by name matching
      let prereqCodes = prerequisitesMap.get(courseCode) || [];
      if (prereqCodes.length === 0 && course.course_name) {
        // Find matching course in local Neo4j data by name
        for (const [code, local] of neo4jCoursesData.courseMap.entries()) {
          if (isCourseNameMatch(local.name_ar || local.name || '', course.course_name)) {
            prereqCodes = prerequisitesMap.get(code) || [];
            break;
          }
        }
      }
      
      // Dependents: courses that have this course as a prerequisite
      let dependentCodes = dependentsMap.get(courseCode) || [];
      if (dependentCodes.length === 0 && course.course_name) {
        // Find matching course in local Neo4j data by name
        for (const [code, local] of neo4jCoursesData.courseMap.entries()) {
          if (isCourseNameMatch(local.name_ar || local.name || '', course.course_name)) {
            dependentCodes = dependentsMap.get(code) || [];
            break;
          }
        }
      }
      
      const prerequisitesMet = prereqCodes.filter(code => isCoursePassed(code, passedCourseCodes));
      const prerequisitesMissing = prereqCodes.filter(code => !isCoursePassed(code, passedCourseCodes));
      const canTake = prerequisitesMissing.length === 0 || course.isPassed;
      
      // Get major info - try by code first, then by name matching
      let majorInfo = courseMajorMap.get(courseCode);
      if (!majorInfo && course.course_name) {
        // Find matching course in local Neo4j data by name
        for (const [code, local] of neo4jCoursesData.courseMap.entries()) {
          if (isCourseNameMatch(local.name_ar || local.name || '', course.course_name)) {
            majorInfo = courseMajorMap.get(code);
            break;
          }
        }
      }
      
      const belongsToMajors = majorInfo?.majors || [];
      let courseCategory: 'core' | 'elective' | 'university' | 'shared' = 'core';
      if (majorInfo?.majorIds && majorInfo.majorIds.length >= 3) {
        courseCategory = 'shared';
      } else if (course.course_code.startsWith('REQU') || course.course_code.startsWith('UNIV')) {
        courseCategory = 'university';
      } else if (majorInfo?.isRequired === false) {
        courseCategory = 'elective';
      }
      
      const semOrder: Record<string, number> = {
        'الفصل الأول': 1,
        'الفصل الثاني': 2,
        'الفصل الصيفي': 3,
      };
      
      const courseDisplay: CourseDisplay = {
        course_code: course.course_code,
        course_name: course.course_name,
        credits: course.credits,
        final_grade: course.final_grade,
        letter_grade: course.letter_grade,
        academic_year: course.academic_year,
        semester: course.semester,
        semesterOrder: semOrder[course.semester] || 0,
        isEquivalent,
        isPassed: course.isPassed,
        isFailed: course.isFailed,
        isWithdrawn: course.isWithdrawn,
        // Course details - prefer local Neo4j data, fallback to Supabase
        description: localCourse?.description || localCourse?.description_en || details?.description || null,
        description_ar: localCourse?.description_ar || details?.description_ar || null,
        objectives_en: localCourse?.objectives_en || details?.objectives_en || null,
        objectives_ar: localCourse?.objectives_ar || details?.objectives_ar || null,
        hours_theory: localCourse?.hours_theory || details?.hours_theory || null,
        hours_lab: localCourse?.hours_lab || details?.hours_lab || null,
        department: localCourse?.department || details?.department || null,
        year_level: localCourse?.year_level || localCourse?.year || details?.year_level || null,
        // Statistics
        statistics,
        // Neo4j relationships
        skills,
        topics,
        tools,
        careerPaths,
        // Prerequisites
        prerequisiteCodes: prereqCodes,
        dependentCodes,
        prerequisitesMet,
        prerequisitesMissing,
        canTake,
        // Major relationships
        belongsToMajors,
        courseCategory,
      };
      
      // Use normalized name as key to prevent duplicates
      const key = normalizedName || course.course_code;
      coursesMap.set(key, courseDisplay);
    });
    
    // Convert map to array and sort
    return Array.from(coursesMap.values()).sort((a, b) => {
      if (a.academic_year !== b.academic_year) {
        return b.academic_year.localeCompare(a.academic_year);
      }
      return b.semesterOrder - a.semesterOrder;
    });
  }, [
    allCourses, statisticsMap, detailsMap, skillsMap, topicsMap, toolsMap,
    careerPathsMap, prerequisitesMap, dependentsMap, courseMajorMap,
    passedCourseCodes, courseCodeToIdMap, neo4jCoursesData, isCoursePassed
  ]);

  // Get unique academic years from courses
  const years = useMemo(() => {
    const uniqueYears = [...new Set(allSemestersCourses.map(c => c.academic_year))].sort();
    return uniqueYears;
  }, [allSemestersCourses]);

  // Filter courses based on search, year, and tab
  const filteredCourses = useMemo(() => {
    return allSemestersCourses.filter(course => {
      const matchesSearch = course.course_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                           course.course_code.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesYear = selectedYear === 'all' || course.academic_year === selectedYear;
      
      switch (activeTab) {
        case 'passed':
          return matchesSearch && matchesYear && course.isPassed;
        case 'failed':
          return matchesSearch && matchesYear && course.isFailed;
        case 'conditional':
          return matchesSearch && matchesYear && (course.letter_grade === 'D' || course.letter_grade === 'D+');
        case 'equivalent':
          return matchesSearch && matchesYear && course.isEquivalent;
        case 'withdrawn':
          return matchesSearch && matchesYear && course.isWithdrawn;
        default:
          return matchesSearch && matchesYear;
      }
    });
  }, [allSemestersCourses, searchQuery, selectedYear, activeTab]);

  // Get all courses (from all tabs) for comparison
  const allCoursesForCompare = useMemo(() => {
    return filteredCourses;
  }, [filteredCourses]);

  // Get courses selected for comparison (from all tabs)
  const coursesToCompare = useMemo(() => {
    const allAvailableCourses = activeTab === 'remaining' ? remainingCoursesDisplay : allCoursesForCompare;
    return Array.from(selectedForCompare)
      .map(code => allAvailableCourses.find(c => c.course_code === code))
      .filter((course): course is CourseDisplay => course !== null);
  }, [selectedForCompare, activeTab, remainingCoursesDisplay, allCoursesForCompare]);

  // Toggle course selection for comparison
  const toggleCourseForCompare = (courseCode: string) => {
    const newSet = new Set(selectedForCompare);
    if (newSet.has(courseCode)) {
      newSet.delete(courseCode);
    } else {
      newSet.add(courseCode);
    }
    setSelectedForCompare(newSet);
  };

  // Clear all selections
  const clearCompareSelection = () => {
    setSelectedForCompare(new Set());
  };

  // Group courses by academic year
  const coursesByYear = useMemo(() => {
    const grouped: Record<string, CourseDisplay[]> = {};
    filteredCourses.forEach(course => {
      if (!grouped[course.academic_year]) {
        grouped[course.academic_year] = [];
      }
      grouped[course.academic_year].push(course);
    });
    return grouped;
  }, [filteredCourses]);

  const getStatusIcon = (course: CourseDisplay) => {
    if (course.isEquivalent) return <Award className="h-4 w-4 text-blue-400" />;
    if (course.isPassed) return <CheckCircle2 className="h-4 w-4 text-emerald-400" />;
    if (course.isFailed) return <XCircle className="h-4 w-4 text-red-400" />;
    if (course.letter_grade === 'D' || course.letter_grade === 'D+') return <AlertTriangle className="h-4 w-4 text-orange-400" />;
    if (course.isWithdrawn) return <AlertCircle className="h-4 w-4 text-gray-400" />;
    return <BookMarked className="h-4 w-4 text-muted-foreground" />;
  };

  const getStatusText = (course: CourseDisplay) => {
    if (course.isEquivalent) return isRTL ? 'معادلة' : 'Equivalent';
    if (course.isPassed) return isRTL ? 'ناجح' : 'Passed';
    if (course.isFailed) return isRTL ? 'راسب' : 'Failed';
    if (course.letter_grade === 'D' || course.letter_grade === 'D+') return isRTL ? 'شرطي' : 'Conditional';
    if (course.isWithdrawn) return isRTL ? 'منسحب' : 'Withdrawn';
    return isRTL ? 'غير معروف' : 'Unknown';
  };

  // Calculate stats from actual courses
  const stats = useMemo(() => {
    const passed = allSemestersCourses.filter(c => c.isPassed).length;
    const failed = allSemestersCourses.filter(c => c.isFailed).length;
    const equivalent = allSemestersCourses.filter(c => c.isEquivalent).length;
    const withdrawn = allSemestersCourses.filter(c => c.isWithdrawn).length;
    const conditional = allSemestersCourses.filter(c => c.letter_grade === 'D' || c.letter_grade === 'D+').length;
    
    return {
      totalCourses: allSemestersCourses.length,
      passedCourses: passed,
      failedCourses: failed,
      equivalentCourses: equivalent,
      withdrawnCourses: withdrawn,
      conditionalCourses: conditional,
    };
  }, [allSemestersCourses]);

  // Helper functions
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

  const getRecommendation = (course: CourseDisplay, isRTL: boolean): string => {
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

  const texts = {
    title: isRTL ? 'المقررات الأكاديمية' : 'Academic Courses',
    subtitle: isRTL ? 'جميع مقرراتك الأكاديمية من السجلات الرسمية' : 'All your academic courses from official records',
    search: isRTL ? 'ابحث عن مقرر...' : 'Search courses...',
    allYears: isRTL ? 'جميع السنوات' : 'All Years',
    year: isRTL ? 'السنة الأكاديمية' : 'Academic Year',
    credits: isRTL ? 'ساعة' : 'Credits',
    noResults: isRTL ? 'لا توجد مقررات' : 'No courses found',
    noData: isRTL ? 'لا توجد بيانات أكاديمية' : 'No academic data available',
    all: isRTL ? 'الكل' : 'All',
    passed: isRTL ? 'ناجح' : 'Passed',
    failed: isRTL ? 'راسب' : 'Failed',
    conditional: isRTL ? 'شرطي' : 'Conditional',
    equivalent: isRTL ? 'معادلة' : 'Equivalent',
    withdrawn: isRTL ? 'منسحب' : 'Withdrawn',
    remaining: isRTL ? 'المتبقية' : 'Remaining',
    grade: isRTL ? 'التقدير' : 'Grade',
    finalGrade: isRTL ? 'العلامة' : 'Final Grade',
    semester: isRTL ? 'الفصل' : 'Semester',
    courseCode: isRTL ? 'رمز المقرر' : 'Course Code',
    courseName: isRTL ? 'اسم المقرر' : 'Course Name',
    description: isRTL ? 'الوصف' : 'Description',
    objectives: isRTL ? 'الأهداف' : 'Objectives',
    hoursTheory: isRTL ? 'ساعات نظري' : 'Theory Hours',
    hoursLab: isRTL ? 'ساعات عملي' : 'Lab Hours',
    difficulty: isRTL ? 'الصعوبة' : 'Difficulty',
    passRate: isRTL ? 'نسبة النجاح' : 'Pass Rate',
    failRate: isRTL ? 'نسبة الرسوب' : 'Fail Rate',
    avgGrade: isRTL ? 'متوسط العلامة' : 'Avg Grade',
    enrollments: isRTL ? 'مسجل' : 'Enrolled',
    recommendation: isRTL ? 'التوصية' : 'Recommendation',
    courseStats: isRTL ? 'إحصائيات حقيقية' : 'Real Statistics',
    skills: isRTL ? 'المهارات المكتسبة' : 'Skills You\'ll Learn',
    topics: isRTL ? 'المواضيع' : 'Topics Covered',
    tools: isRTL ? 'الأدوات والتقنيات' : 'Tools & Technologies',
    careers: isRTL ? 'المسارات المهنية' : 'Career Paths',
    prerequisites: isRTL ? 'المتطلبات السابقة' : 'Prerequisites',
    dependents: isRTL ? 'المقررات اللاحقة' : 'Unlocks Courses',
    fromRecords: isRTL ? 'من السجلات الأكاديمية' : 'from academic records',
    belongsTo: isRTL ? 'ينتمي إلى' : 'Belongs to',
  };

  if (isLoading || statsLoading) {
    return (
      <MainLayout>
        <div className="p-4 md:p-6 space-y-6">
          <Skeleton className="h-40 w-full rounded-2xl" />
          <Skeleton className="h-12 w-full rounded-lg" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <Skeleton key={i} className="h-48 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </MainLayout>
    );
  }

  if (!hasAcademicRecord) {
    return (
      <MainLayout>
        <div className="p-4 md:p-6">
          <CardGlass className="p-12 text-center">
            <AlertTriangle className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold mb-2">{texts.noData}</h2>
            <p className="text-muted-foreground">
              {isRTL ? 'يرجى رفع سجلاتك الأكاديمية أولاً' : 'Please upload your academic records first'}
            </p>
          </CardGlass>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="p-4 md:p-6 space-y-6">
        {/* Header with Stats */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/10 via-purple-500/10 to-cyan-500/10 p-6"
        >
          <div className="absolute inset-0 bg-grid-white/5" />
          <div className="relative">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
                  {texts.title}
                </h1>
                <p className="text-muted-foreground mt-1 text-sm">{texts.subtitle}</p>
                
                {summary && (
                  <div className="flex items-center gap-2 mt-3">
                    <div className="h-10 w-10 rounded-xl bg-primary/20 flex items-center justify-center">
                      <GraduationCap className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <span className="text-lg font-bold text-primary">{summary.major}</span>
                      <p className="text-xs text-muted-foreground">
                        {stats.totalCourses} {isRTL ? 'مقرر' : 'courses'}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Stats Cards */}
              <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
                <div className="bg-background/50 backdrop-blur rounded-xl p-3 border">
                  <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
                    <BookOpen className="h-3 w-3" />
                    {isRTL ? 'المقررات' : 'Courses'}
                  </div>
                  <div className="text-xl font-bold">{stats.totalCourses}</div>
                </div>
                <div className="bg-emerald-500/10 backdrop-blur rounded-xl p-3 border border-emerald-500/20">
                  <div className="flex items-center gap-2 text-emerald-400 text-xs mb-1">
                    <CheckCircle2 className="h-3 w-3" />
                    {texts.passed}
                  </div>
                  <div className="text-xl font-bold text-emerald-400">{stats.passedCourses}</div>
                </div>
                <div className="bg-red-500/10 backdrop-blur rounded-xl p-3 border border-red-500/20">
                  <div className="flex items-center gap-2 text-red-400 text-xs mb-1">
                    <XCircle className="h-3 w-3" />
                    {texts.failed}
                  </div>
                  <div className="text-xl font-bold text-red-400">{stats.failedCourses}</div>
                </div>
                <div className="bg-blue-500/10 backdrop-blur rounded-xl p-3 border border-blue-500/20">
                  <div className="flex items-center gap-2 text-blue-400 text-xs mb-1">
                    <Award className="h-3 w-3" />
                    {texts.equivalent}
                  </div>
                  <div className="text-xl font-bold text-blue-400">{stats.equivalentCourses}</div>
                </div>
                <div className="bg-orange-500/10 backdrop-blur rounded-xl p-3 border border-orange-500/20">
                  <div className="flex items-center gap-2 text-orange-400 text-xs mb-1">
                    <TrendingUp className="h-3 w-3" />
                    {isRTL ? 'المعدل' : 'GPA'}
                  </div>
                  <div className="text-xl font-bold text-orange-400">
                    {summary?.cumulativeGPA.toFixed(2) || '0.00'}
                  </div>
                </div>
                {summary?.major && (
                  <div className="bg-purple-500/10 backdrop-blur rounded-xl p-3 border border-purple-500/20">
                    <div className="flex items-center gap-2 text-purple-400 text-xs mb-1">
                      <Target className="h-3 w-3" />
                      {isRTL ? 'متبقي' : 'Remaining'}
                    </div>
                    <div className="text-xl font-bold text-purple-400">
                      {remainingCourses.length}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Progress Bar */}
            {summary && (
              <div className="mt-4">
                <div className="flex items-center justify-between text-sm mb-2">
                  <span className="text-muted-foreground">
                    {isRTL ? 'التقدم الأكاديمي' : 'Academic Progress'}
                  </span>
                  <span className="font-medium">
                    {summary.totalCompletedHours}/{summary.requiredHours || 180} {texts.credits} ({summary.progressPercentage.toFixed(0)}%)
                  </span>
                </div>
                <Progress value={summary.progressPercentage} className="h-2" />
              </div>
            )}
          </div>
        </motion.div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="glass grid w-full grid-cols-3 md:grid-cols-7 mb-4">
            <TabsTrigger value="all" className="gap-1">
              <BookOpen className="h-3 w-3" />
              <span className="hidden md:inline">{texts.all}</span>
              <Badge variant="secondary" className="ml-1 text-xs">{allSemestersCourses.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="passed" className="gap-1 text-emerald-600">
              <CheckCircle2 className="h-3 w-3" />
              <span className="hidden md:inline">{texts.passed}</span>
              <Badge className="ml-1 text-xs bg-emerald-500/20 text-emerald-400">{stats.passedCourses}</Badge>
            </TabsTrigger>
            <TabsTrigger value="failed" className="gap-1 text-red-600">
              <XCircle className="h-3 w-3" />
              <span className="hidden md:inline">{texts.failed}</span>
              <Badge className="ml-1 text-xs bg-red-500/20 text-red-400">{stats.failedCourses}</Badge>
            </TabsTrigger>
            <TabsTrigger value="conditional" className="gap-1 text-orange-600">
              <AlertTriangle className="h-3 w-3" />
              <span className="hidden md:inline">{texts.conditional}</span>
              <Badge className="ml-1 text-xs bg-orange-500/20 text-orange-400">{stats.conditionalCourses}</Badge>
            </TabsTrigger>
            <TabsTrigger value="equivalent" className="gap-1 text-blue-600">
              <Award className="h-3 w-3" />
              <span className="hidden md:inline">{texts.equivalent}</span>
              <Badge className="ml-1 text-xs bg-blue-500/20 text-blue-400">{stats.equivalentCourses}</Badge>
            </TabsTrigger>
            <TabsTrigger value="withdrawn" className="gap-1 text-gray-600">
              <AlertCircle className="h-3 w-3" />
              <span className="hidden md:inline">{texts.withdrawn}</span>
              <Badge className="ml-1 text-xs bg-gray-500/20 text-gray-400">{stats.withdrawnCourses}</Badge>
            </TabsTrigger>
            {summary?.major && (
              <TabsTrigger value="remaining" className="gap-1 text-purple-600">
                <Target className="h-3 w-3" />
                <span className="hidden md:inline">{isRTL ? 'المتبقية' : 'Remaining'}</span>
                <Badge className="ml-1 text-xs bg-purple-500/20 text-purple-400">{remainingCourses.length}</Badge>
              </TabsTrigger>
            )}
          </TabsList>
        </Tabs>

        {/* Filters - Show for all tabs except remaining */}
        {activeTab !== 'remaining' && (
          <CardGlass>
            <CardContent className="p-4">
              <div className="flex flex-col md:flex-row gap-4 items-center">
                <div className="relative flex-1">
                  <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder={texts.search}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="ps-9 bg-background/50"
                  />
                </div>
                <Select value={selectedYear} onValueChange={setSelectedYear}>
                  <SelectTrigger className="w-full md:w-[180px] bg-background/50">
                    <SelectValue placeholder={texts.allYears} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{texts.allYears}</SelectItem>
                    {years.map(year => (
                      <SelectItem key={year} value={year.toString()}>
                        {texts.year} {year}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedForCompare.size > 0 && (
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-sm">
                      {selectedForCompare.size} {isRTL ? 'محدد للمقارنة' : 'selected'}
                    </Badge>
                    <Button
                      variant="default"
                      size="sm"
                      onClick={() => setShowCompareDialog(true)}
                      className="gap-2"
                    >
                      <GitCompare className="h-4 w-4" />
                      {isRTL ? 'مقارنة' : 'Compare'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={clearCompareSelection}
                      className="gap-2"
                    >
                      <X className="h-4 w-4" />
                      {isRTL ? 'إلغاء' : 'Clear'}
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </CardGlass>
        )}

        {/* Remaining Courses Grid - Show when remaining tab is active */}
        {activeTab === 'remaining' && summary?.major ? (
          <>
            {remainingCourses.length === 0 ? (
              <CardGlass>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Target className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">
                    {!neo4jDataLoaded 
                      ? (isRTL ? 'جاري تحميل البيانات...' : 'Loading data...')
                      : (isRTL ? 'لا توجد مقررات متبقية' : 'No remaining courses')
                    }
                  </p>
                  {summary?.major && (
                    <p className="text-sm text-muted-foreground mt-2">
                      {isRTL 
                        ? `المقررات المتبقية لتخصصك "${summary.major}" من قاعدة البيانات المحلية`
                        : `Remaining courses for your major "${summary.major}" from local database`
                      }
                    </p>
                  )}
                </CardContent>
              </CardGlass>
            ) : (
              <>
                {/* Filter and Compare Actions */}
                <CardGlass>
                  <CardContent className="p-4">
                    <div className="flex flex-col md:flex-row gap-4 items-center">
                      <div className="relative flex-1">
                        <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder={texts.search}
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="ps-9 bg-background/50"
                        />
                      </div>
                      {selectedForCompare.size > 0 && (
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-sm">
                            {selectedForCompare.size} {isRTL ? 'محدد للمقارنة' : 'selected'}
                          </Badge>
                          <Button
                            variant="default"
                            size="sm"
                            onClick={() => setShowCompareDialog(true)}
                            className="gap-2"
                          >
                            <GitCompare className="h-4 w-4" />
                            {isRTL ? 'مقارنة' : 'Compare'}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={clearCompareSelection}
                            className="gap-2"
                          >
                            <X className="h-4 w-4" />
                            {isRTL ? 'إلغاء' : 'Clear'}
                          </Button>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </CardGlass>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {remainingCoursesDisplay
                    .filter(course => {
                      const matchesSearch = course.course_name
                        .toLowerCase()
                        .includes(searchQuery.toLowerCase()) ||
                        course.course_code.toLowerCase().includes(searchQuery.toLowerCase());
                      return matchesSearch;
                    })
                    .map((course, index) => (
                      <div key={course.course_code} className="relative">
                        <Checkbox
                          checked={selectedForCompare.has(course.course_code)}
                          onCheckedChange={() => toggleCourseForCompare(course.course_code)}
                          className="absolute top-2 start-2 z-10 bg-background/90 border-2"
                        />
                        <CourseCard 
                          course={course}
                          index={index}
                          isRTL={isRTL}
                          isDark={isDark}
                          getGradeColor={getGradeColor}
                          getStatusIcon={getStatusIcon}
                          getStatusText={getStatusText}
                          getDifficultyColor={getDifficultyColor}
                          getDifficultyLabel={getDifficultyLabel}
                          texts={texts}
                          onSelect={setSelectedCourse}
                        />
                      </div>
                    ))}
                </div>
              </>
            )}
          </>
        ) : (
          <>
            {/* Courses Grid by Year */}
            {filteredCourses.length === 0 ? (
          <CardGlass>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <BookOpen className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">{texts.noResults}</p>
            </CardContent>
          </CardGlass>
        ) : selectedYear === 'all' ? (
          <div className="space-y-6">
            {Object.entries(coursesByYear).sort(([a], [b]) => b.localeCompare(a)).map(([year, yearCourses]) => (
              <div key={year}>
                <div className="flex items-center gap-2 mb-4">
                  <div className="h-8 w-8 rounded-lg bg-primary/20 flex items-center justify-center">
                    <GraduationCap className="h-4 w-4 text-primary" />
                  </div>
                  <h2 className="text-lg font-semibold">
                    {year}
                  </h2>
                  <Badge variant="outline" className="ml-2">
                    {yearCourses.length} {isRTL ? 'مقرر' : 'courses'}
                  </Badge>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {yearCourses.map((course, index) => (
                    <div key={`${course.course_code}-${index}`} className="relative">
                      <Checkbox
                        checked={selectedForCompare.has(course.course_code)}
                        onCheckedChange={() => toggleCourseForCompare(course.course_code)}
                        className="absolute top-2 start-2 z-10 bg-background/90 border-2"
                      />
                      <CourseCard 
                        course={course}
                        index={index}
                        isRTL={isRTL}
                        isDark={isDark}
                        getGradeColor={getGradeColor}
                        getStatusIcon={getStatusIcon}
                        getStatusText={getStatusText}
                        getDifficultyColor={getDifficultyColor}
                        getDifficultyLabel={getDifficultyLabel}
                        texts={texts}
                        onSelect={setSelectedCourse}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredCourses.map((course, index) => (
              <div key={`${course.course_code}-${index}`} className="relative">
                <Checkbox
                  checked={selectedForCompare.has(course.course_code)}
                  onCheckedChange={() => toggleCourseForCompare(course.course_code)}
                  className="absolute top-2 start-2 z-10 bg-background/90 border-2"
                />
                <CourseCard 
                  course={course}
                  index={index}
                  isRTL={isRTL}
                  isDark={isDark}
                  getGradeColor={getGradeColor}
                  getStatusIcon={getStatusIcon}
                  getStatusText={getStatusText}
                  getDifficultyColor={getDifficultyColor}
                  getDifficultyLabel={getDifficultyLabel}
                  texts={texts}
                  onSelect={setSelectedCourse}
                />
              </div>
            ))}
          </div>
        )}
          </>
        )}

        {/* Compare Courses Dialog */}
        <Dialog open={showCompareDialog} onOpenChange={setShowCompareDialog}>
          <DialogContent className="max-w-7xl max-h-[90vh] overflow-hidden">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <GitCompare className="h-5 w-5" />
                {isRTL ? 'مقارنة المقررات' : 'Compare Courses'}
              </DialogTitle>
              <DialogDescription>
                {isRTL 
                  ? `مقارنة ${coursesToCompare.length} مقررات`
                  : `Comparing ${coursesToCompare.length} courses`
                }
              </DialogDescription>
            </DialogHeader>
            <ScrollArea className="max-h-[75vh]">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4">
                {coursesToCompare.map((course) => (
                  <CardGlass key={course.course_code} className="h-full">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <Badge variant="outline" className="text-sm font-mono">
                          {course.course_code}
                        </Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleCourseForCompare(course.course_code)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                      <CardTitle className="text-lg">{course.course_name}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {/* Basic Info */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-muted/30 rounded-lg p-3">
                          <div className="text-xs text-muted-foreground mb-1">{texts.credits}</div>
                          <div className="text-xl font-bold flex items-center gap-1">
                            <Clock className="h-4 w-4" />
                            {course.credits}
                          </div>
                        </div>
                        {course.year_level && (
                          <div className="bg-muted/30 rounded-lg p-3">
                            <div className="text-xs text-muted-foreground mb-1">{isRTL ? 'السنة' : 'Year'}</div>
                            <div className="text-xl font-bold">{course.year_level}</div>
                          </div>
                        )}
                      </div>
                      {course.department && (
                        <div className="bg-muted/30 rounded-lg p-3">
                          <div className="text-xs text-muted-foreground mb-1">{isRTL ? 'القسم' : 'Department'}</div>
                          <div className="text-sm font-medium">{course.department}</div>
                        </div>
                      )}

                      {/* Hours */}
                      {(course.hours_theory || course.hours_lab) && (
                        <div className="grid grid-cols-2 gap-3">
                          {course.hours_theory !== null && (
                            <div className="bg-muted/30 rounded-lg p-3">
                              <div className="text-xs text-muted-foreground mb-1">{texts.hoursTheory}</div>
                              <div className="text-lg font-bold">{course.hours_theory}</div>
                            </div>
                          )}
                          {course.hours_lab !== null && (
                            <div className="bg-muted/30 rounded-lg p-3">
                              <div className="text-xs text-muted-foreground mb-1">{texts.hoursLab}</div>
                              <div className="text-lg font-bold">{course.hours_lab}</div>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Statistics */}
                      {course.statistics && course.statistics.total_enrollments >= 5 && (
                        <div className="bg-gradient-to-r from-blue-500/10 via-purple-500/10 to-cyan-500/10 rounded-xl p-4 border border-primary/20">
                          <h4 className="font-semibold mb-3 flex items-center gap-2 text-sm">
                            <BarChart3 className="h-4 w-4" />
                            {texts.courseStats}
                          </h4>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="bg-background/50 rounded-lg p-2">
                              <div className="text-xs text-muted-foreground mb-1">{texts.passRate}</div>
                              <div className={`text-lg font-bold ${getPassRateColor(course.statistics.pass_rate)}`}>
                                {(course.statistics.pass_rate ?? 0).toFixed(0)}%
                              </div>
                            </div>
                            <div className="bg-background/50 rounded-lg p-2">
                              <div className="text-xs text-muted-foreground mb-1">{texts.failRate}</div>
                              <div className="text-lg font-bold text-red-400">
                                {(course.statistics.fail_rate ?? 0).toFixed(0)}%
                              </div>
                            </div>
                            <div className="bg-background/50 rounded-lg p-2">
                              <div className="text-xs text-muted-foreground mb-1">{texts.avgGrade}</div>
                              <div className="text-lg font-bold">{course.statistics.average_grade?.toFixed(0) || '-'}</div>
                            </div>
                            <div className="bg-background/50 rounded-lg p-2">
                              <div className="text-xs text-muted-foreground mb-1">{texts.difficulty}</div>
                              <Badge className={getDifficultyColor(course.statistics.difficulty_rating)}>
                                {getDifficultyLabel(course.statistics.difficulty_rating, isRTL)}
                              </Badge>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Prerequisites */}
                      {course.prerequisiteCodes.length > 0 && (
                        <div className="bg-amber-500/10 rounded-lg p-3 border border-amber-500/20">
                          <h4 className="font-semibold mb-2 text-sm flex items-center gap-2">
                            <Lock className="h-3 w-3" />
                            {texts.prerequisites}
                          </h4>
                          <div className="flex flex-wrap gap-1">
                            {course.prerequisiteCodes.map((code, i) => (
                              <Badge 
                                key={i} 
                                variant="outline" 
                                className={`text-xs ${
                                  course.prerequisitesMet.includes(code)
                                    ? 'bg-emerald-500/20 text-emerald-500'
                                    : 'bg-red-500/20 text-red-500'
                                }`}
                              >
                                {code}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Description */}
                      {(course.description_ar || course.description) && (
                        <div>
                          <h4 className="font-semibold mb-2 text-sm flex items-center gap-2">
                            <Info className="h-3 w-3" />
                            {texts.description}
                          </h4>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {isRTL && course.description_ar 
                              ? course.description_ar 
                              : course.description}
                          </p>
                        </div>
                      )}

                      {/* Statistics Details */}
                      {course.statistics && course.statistics.total_enrollments >= 5 && (
                        <div className="flex flex-wrap gap-2">
                          <Badge variant="secondary" className="text-xs">
                            {isRTL ? 'رسوب' : 'Failed'}: {course.statistics.fail_count}
                          </Badge>
                          <Badge variant="secondary" className="text-xs">
                            {isRTL ? 'انسحاب' : 'Withdraw'}: {course.statistics.withdraw_count}
                          </Badge>
                          <Badge variant="secondary" className="text-xs">
                            {isRTL ? 'شرطي' : 'Conditional'}: {course.statistics.conditional_count}
                          </Badge>
                          <Badge variant="secondary" className="text-xs">
                            {course.statistics.total_enrollments.toLocaleString()} {texts.enrollments}
                          </Badge>
                        </div>
                      )}

                      {/* Recommendation */}
                      {course.statistics && course.statistics.total_enrollments >= 5 && (
                        <div className="bg-amber-500/10 rounded-lg p-3 flex items-start gap-2">
                          <Lightbulb className="h-4 w-4 text-amber-500 flex-shrink-0 mt-0.5" />
                          <div>
                            <div className="text-xs text-amber-400 font-medium mb-1">{texts.recommendation}</div>
                            <p className="text-xs">{getRecommendation(course, isRTL)}</p>
                          </div>
                        </div>
                      )}

                      {/* Objectives */}
                      {(course.objectives_ar || course.objectives_en) && (
                        <div>
                          <h4 className="font-semibold mb-2 text-sm flex items-center gap-2">
                            <Target className="h-3 w-3" />
                            {texts.objectives}
                          </h4>
                          <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-line">
                            {isRTL && course.objectives_ar 
                              ? course.objectives_ar 
                              : course.objectives_en}
                          </p>
                        </div>
                      )}

                      {/* Skills */}
                      {course.skills.length > 0 && (
                        <div>
                          <h4 className="font-semibold mb-2 text-sm flex items-center gap-2">
                            <Zap className="h-3 w-3 text-emerald-500" />
                            {texts.skills}
                            <Badge variant="secondary" className="text-xs">{course.skills.length}</Badge>
                          </h4>
                          <div className="flex flex-wrap gap-1">
                            {course.skills.map((skill, i) => (
                              <Badge key={i} variant="secondary" className="text-xs bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                                {isRTL && skill.name_ar ? skill.name_ar : skill.name}
                                {skill.level && (
                                  <span className="ml-1 text-[10px] opacity-70">({skill.level})</span>
                                )}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Topics */}
                      {course.topics.length > 0 && (
                        <div>
                          <h4 className="font-semibold mb-2 text-sm flex items-center gap-2">
                            <Tag className="h-3 w-3 text-blue-500" />
                            {texts.topics}
                            <Badge variant="secondary" className="text-xs">{course.topics.length}</Badge>
                          </h4>
                          <div className="flex flex-wrap gap-1">
                            {course.topics.map((topic, i) => (
                              <Badge key={i} variant="outline" className="text-xs border-blue-500/20 bg-blue-500/5">
                                {isRTL && topic.name_ar ? topic.name_ar : topic.name}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Career Paths */}
                      {course.careerPaths.length > 0 && (
                        <div>
                          <h4 className="font-semibold mb-2 text-sm flex items-center gap-2">
                            <Briefcase className="h-3 w-3 text-amber-500" />
                            {texts.careers}
                            <Badge variant="secondary" className="text-xs">{course.careerPaths.length}</Badge>
                          </h4>
                          <div className="flex flex-wrap gap-1">
                            {course.careerPaths.map((career, i) => (
                              <Badge key={i} variant="secondary" className="text-xs bg-amber-500/10 text-amber-600 border-amber-500/20">
                                {isRTL && career.name_ar ? career.name_ar : career.name}
                                {career.importance && (
                                  <span className="ml-1 text-[10px] opacity-70">
                                    • {career.importance === 'core' ? (isRTL ? 'أساسي' : 'Core') : (isRTL ? 'داعم' : 'Supporting')}
                                  </span>
                                )}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Dependents (Unlocks Courses) */}
                      {course.dependentCodes.length > 0 && (
                        <div className="bg-cyan-500/10 rounded-lg p-3 border border-cyan-500/20">
                          <h4 className="font-semibold mb-2 text-sm flex items-center gap-2">
                            <Unlock className="h-3 w-3 text-cyan-500" />
                            {texts.dependents}
                          </h4>
                          <div className="flex flex-wrap gap-1">
                            {course.dependentCodes.map((code, i) => (
                              <Badge key={i} variant="outline" className="text-xs border-cyan-500/30">
                                <ArrowRight className="h-3 w-3 mr-1" />
                                {code}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Belongs to Majors */}
                      {course.belongsToMajors.length > 0 && (
                        <div>
                          <h4 className="font-semibold mb-2 text-sm flex items-center gap-2">
                            <Layers className="h-3 w-3" />
                            {texts.belongsTo}
                          </h4>
                          <div className="flex flex-wrap gap-1">
                            {course.belongsToMajors.map((major, i) => (
                              <Badge key={i} variant="outline" className="text-xs">
                                <GraduationCap className="h-3 w-3 mr-1" />
                                {major}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Department */}
                      {course.department && (
                        <div className="bg-muted/30 rounded-lg p-2">
                          <div className="text-xs text-muted-foreground mb-1">{isRTL ? 'القسم' : 'Department'}</div>
                          <div className="text-sm font-medium">{course.department}</div>
                        </div>
                      )}

                      {/* Semester Info (if taken) */}
                      {course.semester && (
                        <div className="bg-muted/30 rounded-lg p-2">
                          <div className="text-xs text-muted-foreground mb-1">{texts.semester}</div>
                          <div className="text-sm font-medium">
                            {course.academic_year} • {course.semester}
                          </div>
                        </div>
                      )}

                      {/* Grade Info (if taken) */}
                      {(course.letter_grade || course.final_grade !== null) && (
                        <div className="grid grid-cols-2 gap-2">
                          {course.letter_grade && (
                            <div className="bg-muted/30 rounded-lg p-2">
                              <div className="text-xs text-muted-foreground mb-1">{texts.grade}</div>
                              <div className={`text-lg font-bold ${course.isPassed ? 'text-emerald-400' : course.isFailed ? 'text-red-400' : ''}`}>
                                {course.letter_grade}
                              </div>
                            </div>
                          )}
                          {course.final_grade !== null && (
                            <div className="bg-muted/30 rounded-lg p-2">
                              <div className="text-xs text-muted-foreground mb-1">{texts.finalGrade}</div>
                              <div className="text-lg font-bold">{course.final_grade.toFixed(1)}</div>
                            </div>
                          )}
                        </div>
                      )}
                    </CardContent>
                  </CardGlass>
                ))}
              </div>
            </ScrollArea>
          </DialogContent>
        </Dialog>

        {/* Course Detail Dialog */}
        <Dialog open={!!selectedCourse} onOpenChange={() => setSelectedCourse(null)}>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden">
            {selectedCourse && (
              <ScrollArea className="max-h-[80vh]">
                <DialogHeader>
                  <div className="flex items-center gap-3 flex-wrap">
                    <Badge variant="outline" className="text-sm font-mono">
                      {selectedCourse.course_code}
                    </Badge>
                    <Badge className={getGradeColor(selectedCourse.letter_grade, isDark, selectedCourse.isEquivalent)}>
                      {getStatusIcon(selectedCourse)}
                      <span className="ml-1">{getStatusText(selectedCourse)}</span>
                    </Badge>
                  </div>
                  <DialogTitle className="text-xl">
                    {selectedCourse.course_name}
                  </DialogTitle>
                  <DialogDescription>
                    {selectedCourse.academic_year} • {selectedCourse.semester}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-6 mt-4 pe-4">
                  {/* Course Grade Info */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-muted/30 rounded-lg p-3">
                      <div className="text-xs text-muted-foreground mb-1">{texts.grade}</div>
                      <div className={`text-2xl font-bold ${selectedCourse.isPassed ? 'text-emerald-400' : selectedCourse.isFailed ? 'text-red-400' : ''}`}>
                        {selectedCourse.letter_grade || '-'}
                      </div>
                    </div>
                    <div className="bg-muted/30 rounded-lg p-3">
                      <div className="text-xs text-muted-foreground mb-1">{texts.finalGrade}</div>
                      <div className="text-2xl font-bold">
                        {selectedCourse.final_grade !== null ? selectedCourse.final_grade.toFixed(1) : '-'}
                      </div>
                    </div>
                    <div className="bg-muted/30 rounded-lg p-3">
                      <div className="text-xs text-muted-foreground mb-1">{texts.credits}</div>
                      <div className="text-2xl font-bold flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        {selectedCourse.credits}
                      </div>
                    </div>
                    <div className="bg-muted/30 rounded-lg p-3">
                      <div className="text-xs text-muted-foreground mb-1">{texts.semester}</div>
                      <div className="text-sm font-medium">
                        {selectedCourse.academic_year} • {selectedCourse.semester}
                      </div>
                    </div>
                  </div>

                  {/* Course Credit Info */}
                  {(selectedCourse.hours_theory || selectedCourse.hours_lab) && (
                    <div className="grid grid-cols-3 gap-4">
                      {selectedCourse.hours_theory !== null && (
                        <div className="bg-muted/30 rounded-lg p-3">
                          <div className="text-xs text-muted-foreground mb-1">{texts.hoursTheory}</div>
                          <div className="text-lg font-bold">{selectedCourse.hours_theory}</div>
                        </div>
                      )}
                      {selectedCourse.hours_lab !== null && (
                        <div className="bg-muted/30 rounded-lg p-3">
                          <div className="text-xs text-muted-foreground mb-1">{texts.hoursLab}</div>
                          <div className="text-lg font-bold">{selectedCourse.hours_lab}</div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Prerequisites */}
                  {selectedCourse.prerequisiteCodes.length > 0 && (
                    <div className="bg-amber-500/10 rounded-xl p-4 border border-amber-500/20">
                      <h4 className="font-semibold mb-3 flex items-center gap-2">
                        <Lock className="h-4 w-4 text-amber-500" />
                        {texts.prerequisites}
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {selectedCourse.prerequisiteCodes.map((code, i) => (
                          <Badge 
                            key={i} 
                            variant="outline" 
                            className={`text-xs ${
                              selectedCourse.prerequisitesMet.includes(code)
                                ? 'bg-emerald-500/20 text-emerald-500 border-emerald-500/30'
                                : 'bg-red-500/20 text-red-500 border-red-500/30'
                            }`}
                          >
                            {selectedCourse.prerequisitesMet.includes(code) 
                              ? <CheckCircle2 className="h-3 w-3 mr-1" />
                              : <XCircle className="h-3 w-3 mr-1" />
                            }
                            {code}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Dependents (Unlocks) */}
                  {selectedCourse.dependentCodes.length > 0 && (
                    <div className="bg-cyan-500/10 rounded-xl p-4 border border-cyan-500/20">
                      <h4 className="font-semibold mb-3 flex items-center gap-2">
                        <Unlock className="h-4 w-4 text-cyan-500" />
                        {texts.dependents}
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {selectedCourse.dependentCodes.map((code, i) => (
                          <Badge key={i} variant="outline" className="text-xs border-cyan-500/30">
                            <ArrowRight className="h-3 w-3 mr-1" />
                            {code}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Real Statistics from 110k Records */}
                  {selectedCourse.statistics && selectedCourse.statistics.total_enrollments >= 5 && (
                    <div className="bg-gradient-to-r from-blue-500/10 via-purple-500/10 to-cyan-500/10 rounded-xl p-4 border border-primary/20">
                      <h4 className="font-semibold mb-3 flex items-center gap-2 flex-wrap">
                        <BarChart3 className="h-4 w-4 text-primary" />
                        {texts.courseStats}
                        <Badge variant="secondary" className="text-xs">
                          {selectedCourse.statistics.total_enrollments.toLocaleString()} {texts.enrollments}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {texts.fromRecords}
                        </span>
                      </h4>

                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
                        {/* Pass Rate */}
                        <div className="bg-background/50 rounded-lg p-3">
                          <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
                            <ThumbsUp className="h-3 w-3" />
                            {texts.passRate}
                          </div>
                          <div className={`text-xl font-bold ${getPassRateColor(selectedCourse.statistics.pass_rate)}`}>
                            {(selectedCourse.statistics.pass_rate ?? 0).toFixed(0)}%
                          </div>
                        </div>

                        {/* Fail Rate */}
                        <div className="bg-background/50 rounded-lg p-3">
                          <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
                            <ThumbsDown className="h-3 w-3" />
                            {texts.failRate}
                          </div>
                          <div className="text-xl font-bold text-red-400">
                            {(selectedCourse.statistics.fail_rate ?? 0).toFixed(0)}%
                          </div>
                        </div>

                        {/* Average Grade */}
                        <div className="bg-background/50 rounded-lg p-3">
                          <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
                            <Star className="h-3 w-3" />
                            {texts.avgGrade}
                          </div>
                          <div className="text-xl font-bold">{selectedCourse.statistics.average_grade?.toFixed(0) || '-'}</div>
                        </div>

                        {/* Difficulty */}
                        <div className="bg-background/50 rounded-lg p-3">
                          <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
                            <Gauge className="h-3 w-3" />
                            {texts.difficulty}
                          </div>
                          <Badge className={getDifficultyColor(selectedCourse.statistics.difficulty_rating)}>
                            {getDifficultyLabel(selectedCourse.statistics.difficulty_rating, isRTL)}
                          </Badge>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 mb-4">
                        <Badge variant="secondary" className="text-xs">
                          {isRTL ? 'رسوب' : 'Failed'}: {selectedCourse.statistics.fail_count}
                        </Badge>
                        <Badge variant="secondary" className="text-xs">
                          {isRTL ? 'انسحاب' : 'Withdraw'}: {selectedCourse.statistics.withdraw_count}
                        </Badge>
                        <Badge variant="secondary" className="text-xs">
                          {isRTL ? 'شرطي' : 'Conditional'}: {selectedCourse.statistics.conditional_count}
                        </Badge>
                      </div>

                      {/* Recommendation */}
                      <div className="bg-amber-500/10 rounded-lg p-3 flex items-start gap-2">
                        <Lightbulb className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
                        <div>
                          <div className="text-xs text-amber-400 font-medium mb-1">{texts.recommendation}</div>
                          <p className="text-sm">{getRecommendation(selectedCourse, isRTL)}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Description */}
                  {(selectedCourse.description_ar || selectedCourse.description) && (
                    <div>
                      <h4 className="font-semibold mb-2 flex items-center gap-2">
                        <Info className="h-4 w-4" />
                        {texts.description}
                      </h4>
                      <p className="text-muted-foreground text-sm leading-relaxed">
                        {isRTL && selectedCourse.description_ar 
                          ? selectedCourse.description_ar 
                          : selectedCourse.description}
                      </p>
                    </div>
                  )}

                  {/* Objectives */}
                  {(selectedCourse.objectives_ar || selectedCourse.objectives_en) && (
                    <div>
                      <h4 className="font-semibold mb-2 flex items-center gap-2">
                        <Target className="h-4 w-4" />
                        {texts.objectives}
                      </h4>
                      <p className="text-muted-foreground text-sm leading-relaxed whitespace-pre-line">
                        {isRTL && selectedCourse.objectives_ar 
                          ? selectedCourse.objectives_ar 
                          : selectedCourse.objectives_en}
                      </p>
                    </div>
                  )}

                  {/* Skills */}
                  {selectedCourse.skills.length > 0 && (
                    <div>
                      <h4 className="font-semibold mb-2 flex items-center gap-2">
                        <Zap className="h-4 w-4 text-emerald-500" />
                        {texts.skills}
                        <Badge variant="secondary" className="text-xs">{selectedCourse.skills.length}</Badge>
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {selectedCourse.skills.map((skill, i) => (
                          <Badge key={i} variant="secondary" className="text-xs bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
                            {isRTL && skill.name_ar ? skill.name_ar : skill.name}
                            {skill.level && (
                              <span className="ml-1 text-[10px] opacity-70">({skill.level})</span>
                            )}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Topics */}
                  {selectedCourse.topics.length > 0 && (
                    <div>
                      <h4 className="font-semibold mb-2 flex items-center gap-2">
                        <Tag className="h-4 w-4 text-blue-500" />
                        {texts.topics}
                        <Badge variant="secondary" className="text-xs">{selectedCourse.topics.length}</Badge>
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {selectedCourse.topics.map((topic, i) => (
                          <Badge key={i} variant="outline" className="text-xs border-blue-500/20 bg-blue-500/5">
                            {isRTL && topic.name_ar ? topic.name_ar : topic.name}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Career Paths */}
                  {selectedCourse.careerPaths.length > 0 && (
                    <div>
                      <h4 className="font-semibold mb-2 flex items-center gap-2">
                        <Briefcase className="h-4 w-4 text-amber-500" />
                        {texts.careers}
                        <Badge variant="secondary" className="text-xs">{selectedCourse.careerPaths.length}</Badge>
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {selectedCourse.careerPaths.map((career, i) => (
                          <Badge key={i} variant="secondary" className="text-xs bg-amber-500/10 text-amber-600 border-amber-500/20">
                            {isRTL && career.name_ar ? career.name_ar : career.name}
                            {career.importance && (
                              <span className="ml-1 text-[10px] opacity-70">
                                • {career.importance === 'core' ? (isRTL ? 'أساسي' : 'Core') : (isRTL ? 'داعم' : 'Supporting')}
                              </span>
                            )}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Belongs to Majors */}
                  {selectedCourse.belongsToMajors.length > 0 && (
                    <div>
                      <h4 className="font-semibold mb-2 flex items-center gap-2">
                        <Layers className="h-4 w-4" />
                        {texts.belongsTo}
                      </h4>
                      <div className="flex flex-wrap gap-2">
                        {selectedCourse.belongsToMajors.map((major, i) => (
                          <Badge key={i} variant="outline" className="text-xs">
                            <GraduationCap className="h-3 w-3 mr-1" />
                            {major}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Status Badge */}
                  <div className="bg-primary/10 rounded-xl p-4 border border-primary/20">
                    <div className="flex items-center gap-2">
                      {getStatusIcon(selectedCourse)}
                      <div>
                        <div className="text-sm font-semibold">{getStatusText(selectedCourse)}</div>
                        {selectedCourse.isEquivalent && (
                          <div className="text-xs text-muted-foreground mt-1">
                            {isRTL ? 'مقرر معادل - لا يحتسب في المعدل' : 'Equivalent course - not counted in GPA'}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </ScrollArea>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}

// ============= Course Card Component =============

interface CourseCardProps {
  course: CourseDisplay;
  index: number;
  isRTL: boolean;
  isDark: boolean;
  getGradeColor: (grade: string | null, isDark: boolean, isEquivalent?: boolean) => string;
  getStatusIcon: (course: CourseDisplay) => React.ReactNode;
  getStatusText: (course: CourseDisplay) => string;
  getDifficultyColor: (rating: number | null) => string;
  getDifficultyLabel: (rating: number | null, isRTL: boolean) => string;
  texts: Record<string, string>;
  onSelect: (course: CourseDisplay) => void;
}

function CourseCard({ 
  course, 
  index, 
  isRTL, 
  isDark,
  getGradeColor, 
  getStatusIcon, 
  getStatusText,
  getDifficultyColor,
  getDifficultyLabel,
  texts,
  onSelect,
}: CourseCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.02 }}
    >
      <CardGlass 
        className="cursor-pointer hover:shadow-lg transition-all hover:scale-[1.02] h-full group"
        onClick={() => onSelect(course)}
      >
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-2">
            <Badge variant="outline" className="text-xs font-mono shrink-0">
              {course.course_code}
            </Badge>
            <div className="flex gap-1 flex-wrap justify-end">
              {course.statistics && course.statistics.total_enrollments >= 10 && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Badge className={`text-[10px] ${getDifficultyColor(course.statistics.difficulty_rating)}`}>
                      <Gauge className="h-2.5 w-2.5 mr-0.5" />
                      {course.statistics.pass_rate?.toFixed(0)}%
                    </Badge>
                  </TooltipTrigger>
                  <TooltipContent>
                    <div className="text-xs space-y-1">
                      <p>{isRTL ? 'نسبة النجاح' : 'Pass Rate'}: {course.statistics.pass_rate?.toFixed(0)}%</p>
                      <p>{isRTL ? 'الصعوبة' : 'Difficulty'}: {getDifficultyLabel(course.statistics.difficulty_rating, isRTL)}</p>
                      <p>{isRTL ? 'متوسط العلامة' : 'Avg Grade'}: {course.statistics.average_grade?.toFixed(0)}</p>
                      <p className="text-muted-foreground">{course.statistics.total_enrollments.toLocaleString()} {isRTL ? 'مسجل' : 'enrolled'}</p>
                    </div>
                  </TooltipContent>
                </Tooltip>
              )}
              {!course.letter_grade ? (
                course.canTake ? (
                  <Badge className="bg-emerald-500/20 text-emerald-400 border-emerald-500/30 text-xs">
                    <Unlock className="h-3 w-3 mr-1" />
                    {isRTL ? 'متاح' : 'Available'}
                  </Badge>
                ) : (
                  <Badge className="bg-amber-500/20 text-amber-400 border-amber-500/30 text-xs">
                    <Lock className="h-3 w-3 mr-1" />
                    {isRTL ? 'يحتاج متطلبات' : 'Prerequisites'}
                  </Badge>
                )
              ) : (
                <Badge className={`text-xs ${getGradeColor(course.letter_grade, isDark, course.isEquivalent)}`}>
                  {getStatusIcon(course)}
                  <span className="ml-1">{getStatusText(course)}</span>
                </Badge>
              )}
            </div>
          </div>
          <CardTitle className="text-sm font-semibold group-hover:text-primary transition-colors line-clamp-2">
            {course.course_name}
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {/* Grade Info */}
          <div className="flex items-center justify-between mb-3">
            {course.letter_grade && (
              <span className={`text-lg font-bold ${getGradeColor(course.letter_grade, isDark, course.isEquivalent)} px-2 py-1 rounded`}>
                {course.letter_grade}
              </span>
            )}
            {course.final_grade !== null && (
              <span className={`text-lg font-bold ${
                course.final_grade >= 90 ? 'text-emerald-400' :
                course.final_grade >= 75 ? 'text-green-400' :
                course.final_grade >= 60 ? 'text-yellow-400' :
                course.final_grade >= 50 ? 'text-orange-400' :
                'text-red-400'
              }`}>
                {course.final_grade.toFixed(1)}
              </span>
            )}
          </div>

          {/* Course Info */}
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {course.credits} {texts.credits}
              </div>
              {course.skills.length > 0 && (
                <div className="flex items-center gap-1 text-emerald-500">
                  <Zap className="h-3 w-3" />
                  {course.skills.length}
                </div>
              )}
            </div>
            <ChevronRight className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>

          {/* Semester */}
          <div className="mt-2 pt-2 border-t border-border/50">
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <BookOpen className="h-3 w-3" />
              <span>{course.semester}</span>
            </div>
          </div>
        </CardContent>
      </CardGlass>
    </motion.div>
  );
}
