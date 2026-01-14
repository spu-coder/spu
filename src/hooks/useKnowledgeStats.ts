import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface KnowledgeStats {
  majors: number;
  courses: number;
  skills: number;
  tools: number;
  topics: number;
  careerPaths: number;
  courseSkillRelations: number;
  courseTopicRelations: number;
  courseToolRelations: number;
  courseCareerPathRelations: number;
}

export function useKnowledgeStats() {
  return useQuery({
    queryKey: ['knowledge-stats'],
    queryFn: async (): Promise<KnowledgeStats> => {
      // Fetch counts in parallel
      const [
        majorsResult,
        coursesResult,
        skillsResult,
        toolsResult,
        topicsResult,
        careerPathsResult,
        courseSkillsResult,
        courseTopicsResult,
        courseToolsResult,
        courseCareerPathsResult,
      ] = await Promise.all([
        supabase.from('majors').select('id', { count: 'exact', head: true }),
        supabase.from('courses').select('id', { count: 'exact', head: true }),
        supabase.from('skills').select('id', { count: 'exact', head: true }),
        supabase.from('tools').select('id', { count: 'exact', head: true }),
        supabase.from('topics').select('id', { count: 'exact', head: true }),
        supabase.from('career_paths').select('id', { count: 'exact', head: true }),
        supabase.from('course_skills').select('id', { count: 'exact', head: true }),
        supabase.from('course_topics').select('id', { count: 'exact', head: true }),
        supabase.from('course_tools').select('id', { count: 'exact', head: true }),
        supabase.from('course_career_paths').select('id', { count: 'exact', head: true }),
      ]);

      return {
        majors: majorsResult.count || 0,
        courses: coursesResult.count || 0,
        skills: skillsResult.count || 0,
        tools: toolsResult.count || 0,
        topics: topicsResult.count || 0,
        careerPaths: careerPathsResult.count || 0,
        courseSkillRelations: courseSkillsResult.count || 0,
        courseTopicRelations: courseTopicsResult.count || 0,
        courseToolRelations: courseToolsResult.count || 0,
        courseCareerPathRelations: courseCareerPathsResult.count || 0,
      };
    },
    staleTime: 1000 * 60 * 10, // Cache for 10 minutes
  });
}
