import { useState, useCallback } from 'react';
import { localNeo4j, LocalCourse, LocalPrerequisite, LocalMajor } from '@/services/localNeo4j';

interface Neo4jNode {
  id: string;
  code: string;
  name: string;
  name_ar?: string;
  credits: number;
  department: string;
  year_level: number;
  semester?: number;
  hours_theory?: number;
  hours_lab?: number;
  description?: string;
  objectives?: string[];
  major_ids?: string[];
  skills?: string[];
  topics?: string[];
  tools?: string[];
  career_paths?: string[];
}

interface Neo4jEdge {
  from_code: string;
  to_code: string;
  type?: string;
}

interface Neo4jMajor {
  id: string;
  name: string;
  name_en: string;
  description?: string;
  total_credits?: number;
}

interface FullGraphResponse {
  nodes: Neo4jNode[];
  edges: Neo4jEdge[];
  majors: Neo4jMajor[];
  total_nodes: number;
  total_edges: number;
}

interface MajorGraphResponse {
  nodes: Neo4jNode[];
  edges: Neo4jEdge[];
  major: Neo4jMajor | null;
  total_nodes: number;
  total_edges: number;
}

interface ImportAllResponse {
  courses: Neo4jNode[];
  prerequisites: Neo4jEdge[];
  majors: Neo4jMajor[];
  skills: { name: string; description?: string; category?: string }[];
  topics: { name: string; description?: string }[];
  tools: { name: string; description?: string; category?: string }[];
  career_paths: { name: string; name_en?: string; description?: string }[];
  stats: {
    courses: number;
    prerequisites: number;
    majors: number;
    skills: number;
    topics: number;
    tools: number;
    career_paths: number;
  };
}

/**
 * Helper function to convert LocalCourse to Neo4jNode
 */
function localCourseToNeo4jNode(course: LocalCourse): Neo4jNode {
  return {
    id: course.code,
    code: course.code,
    name: course.name || course.name_en || '',
    name_ar: course.name_ar,
    credits: course.credits || 3,
    department: course.department || '',
    year_level: course.year_level || course.year || 1,
    semester: course.semester,
    hours_theory: course.hours_theory,
    hours_lab: course.hours_lab,
    description: course.description,
    skills: course.skills,
    topics: course.topics,
    tools: course.tools,
    career_paths: course.careers,
    major_ids: course.majors,
  };
}

/**
 * Hook for local Neo4j data queries
 * Uses local JSON files instead of connecting to Neo4j database
 * يُستخدم ملفات JSON المحلية بدلاً من الاتصال بقاعدة بيانات Neo4j
 */
export function useNeo4jQuery() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const executeQuery = useCallback(async <T>(
    operation: string,
    params?: Record<string, any>
  ): Promise<T | null> => {
    setIsLoading(true);
    setError(null);

    try {
      // Use local data service instead of Edge Function
      // استخدام خدمة البيانات المحلية بدلاً من Edge Function
      const result = await localNeo4j.query(operation, params);

      if (!result) {
        return null;
      }

      // Transform result to expected format
      if (result.results) {
        return result.results as T;
      }
      
      return result as T;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Neo4j query failed';
      setError(message);
      console.error('Neo4j query error:', err);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Execute raw Cypher query (not supported in local mode, returns empty result)
   * تنفيذ استعلام Cypher (غير مدعوم في الوضع المحلي)
   */
  const query = useCallback(async (cypher: string, params?: Record<string, any>) => {
    console.warn('Raw Cypher queries are not supported in local mode. Use specific operations instead.');
    return { results: [] };
  }, []);

  /**
   * Get list of all majors
   */
  const getMajors = useCallback(async (): Promise<Neo4jMajor[] | null> => {
    const majors = localNeo4j.getAllMajors();
    return majors.map(m => ({
      id: m.name,
      name: m.name,
      name_en: m.name_en || m.name,
      description: m.description,
      total_credits: m.total_credits,
    }));
  }, []);

  /**
   * Get all courses
   */
  const getCourses = useCallback(async (): Promise<Neo4jNode[] | null> => {
    const courses = localNeo4j.getAllCourses();
    return courses.map(localCourseToNeo4jNode);
  }, []);

  /**
   * Get all prerequisites relationships
   */
  const getPrerequisites = useCallback(async (): Promise<Neo4jEdge[] | null> => {
    const prerequisites = localNeo4j.getAllPrerequisites();
    return prerequisites.map(p => ({
      from_code: p.from_code,
      to_code: p.to_code,
      type: p.type,
    }));
  }, []);

  /**
   * Get full graph with all courses and relationships
   */
  const getFullGraph = useCallback(async (): Promise<FullGraphResponse | null> => {
    const result = await localNeo4j.query('get_full_graph');
    return result as FullGraphResponse;
  }, []);

  /**
   * Get graph for a specific major
   */
  const getMajorGraph = useCallback(async (major_id: string): Promise<MajorGraphResponse | null> => {
    // Try to find major by name or ID
    const majors = localNeo4j.getAllMajors();
    const major = majors.find(m => m.name === major_id || m.name_en === major_id);
    
    if (!major) {
      return null;
    }
    
    const result = await localNeo4j.query('get_major_graph', { major_name: major.name });
    return result as MajorGraphResponse;
  }, []);

  /**
   * Import all data from local files (for syncing to Supabase)
   */
  const importAll = useCallback(async (): Promise<ImportAllResponse | null> => {
    const result = await localNeo4j.query('import_all');
    if (!result) return null;
    
    // Transform to expected format
    return {
      courses: result.courses?.map(localCourseToNeo4jNode) || [],
      prerequisites: result.prerequisites || [],
      majors: result.majors?.map(m => ({
        id: m.name,
        name: m.name,
        name_en: m.name_en,
        description: m.description,
        total_credits: m.total_credits,
      })) || [],
      skills: result.skills || [],
      topics: result.topics || [],
      tools: result.tools || [],
      career_paths: result.career_paths || [],
      stats: result.stats || {
        courses: 0,
        prerequisites: 0,
        majors: 0,
        skills: 0,
        topics: 0,
        tools: 0,
        career_paths: 0,
      },
    };
  }, []);

  return {
    query,
    getMajors,
    getCourses,
    getPrerequisites,
    getFullGraph,
    getMajorGraph,
    importAll,
    isLoading,
    error
  };
}
