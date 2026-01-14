/**
 * Neo4j Query Edge Function
 * 
 * Uses Neo4j HTTP API (Cypher Transactional Endpoint) instead of driver
 * to avoid Deno compatibility issues with the neo4j-driver library.
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface Neo4jRequest {
  operation: 'query' | 'import_all' | 'get_courses' | 'get_prerequisites' | 'get_majors' | 'get_full_graph' | 'get_major_graph' | 'sync_to_supabase' | 'update_course';
  cypher?: string;
  params?: Record<string, any>;
  major_id?: string;
  course_code?: string;
  course_data?: {
    code: string;
    name?: string;
    name_ar?: string;
    credits?: number;
    department?: string;
    year_level?: number;
    semester?: number;
    hours_theory?: number;
    hours_lab?: number;
    description?: string;
    objectives?: string;
    is_bottleneck?: boolean;
    critical_path_depth?: number;
  };
}

interface Neo4jResponse {
  results: any[];
  errors?: string[];
}

/**
 * Execute a Cypher query via Neo4j HTTP Transactional API
 */
async function executeNeo4jQuery(cypher: string, params: Record<string, any> = {}): Promise<Neo4jResponse> {
  const neo4jUri = Deno.env.get('NEO4J_URI');
  const neo4jUsername = Deno.env.get('NEO4J_USERNAME') || 'neo4j';
  const neo4jPassword = Deno.env.get('NEO4J_PASSWORD');

  if (!neo4jUri || !neo4jPassword) {
    throw new Error('Neo4j connection details not configured');
  }

  // Convert neo4j/bolt URIs to an HTTP Transaction endpoint
  // - Aura/managed Neo4j usually supports HTTPS on 443 (no explicit port needed)
  // - Local Neo4j Browser defaults to http://localhost:7474
  const cleanedUri = neo4jUri.trim().replace(/\/+$/, '');

  let httpBase = cleanedUri;
  if (httpBase.startsWith('neo4j+s://') || httpBase.startsWith('bolt+s://')) {
    httpBase = 'https://' + httpBase.split('://')[1];
  } else if (httpBase.startsWith('neo4j://') || httpBase.startsWith('bolt://')) {
    httpBase = 'http://' + httpBase.split('://')[1];
  }

  try {
    const u = new URL(httpBase.includes('://') ? httpBase : `https://${httpBase}`);

    // Default local port if none provided
    if (!u.port && (u.hostname === 'localhost' || u.hostname === '127.0.0.1')) {
      u.port = '7474';
    }

    httpBase = u.toString().replace(/\/+$/, '');
  } catch {
    httpBase = httpBase.replace(/\/+$/, '');
  }

  const endpoint = `${httpBase}/db/neo4j/tx/commit`;
  console.log('Neo4j HTTP endpoint:', endpoint);

  const auth = btoa(`${neo4jUsername}:${neo4jPassword}`);

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${auth}`,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify({
      statements: [
        {
          statement: cypher,
          parameters: params,
          resultDataContents: ['row'],
        }
      ]
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('Neo4j HTTP error:', response.status, errorText);
    throw new Error(`Neo4j query failed: ${response.status} - ${errorText}`);
  }

  const data = await response.json();

  // Check for errors in the response
  if (data.errors && data.errors.length > 0) {
    console.error('Neo4j query errors:', data.errors);
    throw new Error(data.errors.map((e: any) => e.message).join('; '));
  }

  // Transform Neo4j response format to our expected format
  const results: any[] = [];
  if (data.results && data.results.length > 0) {
    const result = data.results[0];
    const columns = result.columns || [];
    
    for (const row of result.data || []) {
      const record: Record<string, any> = {};
      for (let i = 0; i < columns.length; i++) {
        let value = row.row[i];
        // Handle Neo4j integer values that come as plain numbers
        record[columns[i]] = value;
      }
      results.push(record);
    }
  }

  console.log(`Query returned ${results.length} records`);
  return { results };
}

/**
 * Sync Neo4j data to Supabase database
 */
async function syncToSupabase(data: any): Promise<{ success: boolean; stats: any; errors: string[] }> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  const errors: string[] = [];
  const stats = {
    courses: { inserted: 0, updated: 0 },
    majors: { inserted: 0, updated: 0 },
    skills: { inserted: 0, updated: 0 },
    prerequisites: { inserted: 0 },
    career_paths: { inserted: 0, updated: 0 },
  };

  try {
    // 1. Sync Majors
    if (data.majors && data.majors.length > 0) {
      for (const major of data.majors) {
        const { error } = await supabase.from('majors').upsert({
          name: major.name || major.name_ar || `Major ${major.id}`,
          name_en: major.name_en || major.name,
          description: major.description,
          total_credits: major.total_credits,
          duration_years: major.duration_years || 4,
        }, { onConflict: 'name' });

        if (error) {
          errors.push(`Major ${major.name}: ${error.message}`);
        } else {
          stats.majors.inserted++;
        }
      }
    }

    // 2. Sync Skills
    if (data.skills && data.skills.length > 0) {
      for (const skill of data.skills) {
        const { error } = await supabase.from('skills').upsert({
          name: skill.name,
          name_ar: skill.name_ar,
          description: skill.description,
          category: skill.category,
        }, { onConflict: 'name' });

        if (error) {
          errors.push(`Skill ${skill.name}: ${error.message}`);
        } else {
          stats.skills.inserted++;
        }
      }
    }

    // 3. Sync Career Paths
    if (data.career_paths && data.career_paths.length > 0) {
      for (const cp of data.career_paths) {
        const { error } = await supabase.from('career_paths').upsert({
          name: cp.name,
          name_ar: cp.name_ar || cp.name,
          description: cp.description,
        }, { onConflict: 'name' });

        if (error) {
          errors.push(`Career path ${cp.name}: ${error.message}`);
        } else {
          stats.career_paths.inserted++;
        }
      }
    }

    // 4. Sync Courses
    if (data.courses && data.courses.length > 0) {
      for (const course of data.courses) {
        const { error } = await supabase.from('courses').upsert({
          code: course.code,
          name: course.name || course.name_ar || `Course ${course.code}`,
          name_ar: course.name_ar || course.name,
          description: course.description,
          credits: course.credits || 3,
          year_level: course.year_level || 1,
          semester: course.semester?.toString(),
          department: course.department || 'CS',
          hours_theory: course.hours_theory,
          hours_lab: course.hours_lab,
          objectives_en: course.objectives,
          is_bottleneck: course.is_bottleneck,
          critical_path_depth: course.critical_path_depth,
        }, { onConflict: 'code' });

        if (error) {
          errors.push(`Course ${course.code}: ${error.message}`);
        } else {
          stats.courses.inserted++;
        }
      }
    }

    // 5. Sync Prerequisites
    if (data.prerequisites && data.prerequisites.length > 0) {
      // Get course IDs mapping
      const { data: coursesData } = await supabase.from('courses').select('id, code');
      const courseMap = new Map((coursesData || []).map(c => [c.code, c.id]));

      for (const prereq of data.prerequisites) {
        const courseId = courseMap.get(prereq.to_code || prereq.course_code);
        const prereqId = courseMap.get(prereq.from_code || prereq.prerequisite_code);

        if (courseId && prereqId) {
          const { error } = await supabase.from('course_prerequisites').upsert({
            course_id: courseId,
            prerequisite_id: prereqId,
          }, { onConflict: 'course_id,prerequisite_id', ignoreDuplicates: true });

          if (!error) {
            stats.prerequisites.inserted++;
          }
        }
      }
    }

    return { success: true, stats, errors };
  } catch (e) {
    console.error('Sync error:', e);
    return { 
      success: false, 
      stats, 
      errors: [...errors, e instanceof Error ? e.message : 'Sync failed'] 
    };
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const request: Neo4jRequest = await req.json();
    console.log('Neo4j operation:', request.operation);

    let result: any;

    switch (request.operation) {
      case 'query':
        if (!request.cypher) {
          throw new Error('Cypher query required');
        }
        result = await executeNeo4jQuery(request.cypher, request.params || {});
        break;

      case 'get_majors':
        result = await executeNeo4jQuery(`
          MATCH (m:Major)
          RETURN m.id as id, m.name as name, m.name_en as name_en, 
                 m.description as description, m.total_credits as total_credits
          ORDER BY m.name
        `);
        break;

      case 'get_courses':
        result = await executeNeo4jQuery(`
          MATCH (c:Course)
          OPTIONAL MATCH (c)-[:BELONGS_TO]->(m:Major)
          RETURN c.id as id, c.code as code, c.name as name, c.name_ar as name_ar,
                 c.credits as credits, c.department as department, c.year_level as year_level,
                 c.semester as semester, c.hours_theory as hours_theory, c.hours_lab as hours_lab,
                 c.description as description, c.objectives as objectives,
                 collect(DISTINCT m.name) as majors
          ORDER BY c.code
        `);
        break;

      case 'get_prerequisites':
        result = await executeNeo4jQuery(`
          MATCH (c1:Course)-[r:IS_PREREQUISITE_FOR]->(c2:Course)
          RETURN c1.code as prerequisite_code, c1.name as prerequisite_name,
                 c2.code as course_code, c2.name as course_name,
                 r.type as relationship_type
          ORDER BY c2.code, c1.code
        `);
        break;

      case 'get_full_graph':
        const courses = await executeNeo4jQuery(`
          MATCH (c:Course)
          OPTIONAL MATCH (c)-[:BELONGS_TO]->(m:Major)
          RETURN c.id as id, c.code as code, c.name as name, c.name_ar as name_ar,
                 c.credits as credits, c.department as department, c.year_level as year_level,
                 c.semester as semester, c.hours_theory as hours_theory, c.hours_lab as hours_lab,
                 collect(DISTINCT m.id) as major_ids
          ORDER BY c.year_level, c.semester, c.code
        `);

        const prerequisites = await executeNeo4jQuery(`
          MATCH (c1:Course)-[:IS_PREREQUISITE_FOR]->(c2:Course)
          RETURN c1.code as from_code, c2.code as to_code
        `);

        const majors = await executeNeo4jQuery(`
          MATCH (m:Major)
          RETURN m.id as id, m.name as name, m.name_en as name_en
        `);

        result = {
          results: [{
            nodes: courses.results,
            edges: prerequisites.results,
            majors: majors.results,
            total_nodes: courses.results.length,
            total_edges: prerequisites.results.length
          }]
        };
        break;

      case 'get_major_graph':
        if (!request.major_id) {
          throw new Error('major_id required');
        }

        const majorCourses = await executeNeo4jQuery(`
          MATCH (c:Course)-[:BELONGS_TO]->(m:Major {id: $major_id})
          RETURN c.id as id, c.code as code, c.name as name, c.name_ar as name_ar,
                 c.credits as credits, c.department as department, c.year_level as year_level,
                 c.semester as semester, c.hours_theory as hours_theory, c.hours_lab as hours_lab
          ORDER BY c.year_level, c.semester, c.code
        `, { major_id: request.major_id });

        const courseCodes = majorCourses.results.map((c: any) => c.code);

        const majorPrereqs = await executeNeo4jQuery(`
          MATCH (c1:Course)-[:IS_PREREQUISITE_FOR]->(c2:Course)
          WHERE c1.code IN $codes OR c2.code IN $codes
          RETURN c1.code as from_code, c2.code as to_code
        `, { codes: courseCodes });

        const majorInfo = await executeNeo4jQuery(`
          MATCH (m:Major {id: $major_id})
          RETURN m.id as id, m.name as name, m.name_en as name_en, 
                 m.description as description, m.total_credits as total_credits
        `, { major_id: request.major_id });

        result = {
          results: [{
            nodes: majorCourses.results,
            edges: majorPrereqs.results,
            major: majorInfo.results[0] || null,
            total_nodes: majorCourses.results.length,
            total_edges: majorPrereqs.results.length
          }]
        };
        break;

      case 'import_all':
        // Get all data from Neo4j for syncing to Supabase
        const allCourses = await executeNeo4jQuery(`
          MATCH (c:Course)
          OPTIONAL MATCH (c)-[:BELONGS_TO]->(m:Major)
          OPTIONAL MATCH (c)-[:TEACHES_SKILL]->(s:Skill)
          OPTIONAL MATCH (c)-[:COVERS_TOPIC]->(t:Topic)
          OPTIONAL MATCH (c)-[:TEACHES_TOOL]->(tool:Tool)
          OPTIONAL MATCH (c)-[:LEADS_TO_CAREER]->(cp:CareerPath)
          RETURN c.id as id, c.code as code, c.name as name, c.name_ar as name_ar,
                 c.credits as credits, c.department as department, c.year_level as year_level,
                 c.semester as semester, c.hours_theory as hours_theory, c.hours_lab as hours_lab,
                 c.description as description, c.objectives as objectives,
                 c.is_bottleneck as is_bottleneck, c.critical_path_depth as critical_path_depth,
                 collect(DISTINCT m.id) as major_ids,
                 collect(DISTINCT s.name) as skills,
                 collect(DISTINCT t.name) as topics,
                 collect(DISTINCT tool.name) as tools,
                 collect(DISTINCT cp.name) as career_paths
          ORDER BY c.code
        `);

        const allPrereqs = await executeNeo4jQuery(`
          MATCH (c1:Course)-[r:IS_PREREQUISITE_FOR]->(c2:Course)
          RETURN c1.code as from_code, c2.code as to_code, r.type as type
        `);

        const allMajors = await executeNeo4jQuery(`
          MATCH (m:Major)
          RETURN m.id as id, m.name as name, m.name_en as name_en,
                 m.description as description, m.total_credits as total_credits
        `);

        const allSkills = await executeNeo4jQuery(`
          MATCH (s:Skill)
          RETURN s.name as name, s.description as description, s.category as category
        `);

        const allTopics = await executeNeo4jQuery(`
          MATCH (t:Topic)
          RETURN t.name as name, t.description as description
        `);

        const allTools = await executeNeo4jQuery(`
          MATCH (t:Tool)
          RETURN t.name as name, t.description as description, t.category as category
        `);

        const allCareerPaths = await executeNeo4jQuery(`
          MATCH (cp:CareerPath)
          RETURN cp.name as name, cp.name_en as name_en, cp.description as description
        `);

        result = {
          results: [{
            courses: allCourses.results,
            prerequisites: allPrereqs.results,
            majors: allMajors.results,
            skills: allSkills.results,
            topics: allTopics.results,
            tools: allTools.results,
            career_paths: allCareerPaths.results,
            stats: {
              courses: allCourses.results.length,
              prerequisites: allPrereqs.results.length,
              majors: allMajors.results.length,
              skills: allSkills.results.length,
              topics: allTopics.results.length,
              tools: allTools.results.length,
              career_paths: allCareerPaths.results.length
            }
          }]
        };
        break;

      case 'sync_to_supabase':
        // First import all data from Neo4j
        const importData = await executeNeo4jQuery(`
          MATCH (c:Course)
          OPTIONAL MATCH (c)-[:BELONGS_TO]->(m:Major)
          RETURN c.id as id, c.code as code, c.name as name, c.name_ar as name_ar,
                 c.credits as credits, c.department as department, c.year_level as year_level,
                 c.semester as semester, c.hours_theory as hours_theory, c.hours_lab as hours_lab,
                 c.description as description, c.objectives as objectives,
                 c.is_bottleneck as is_bottleneck, c.critical_path_depth as critical_path_depth
          ORDER BY c.code
        `);

        const importMajors = await executeNeo4jQuery(`
          MATCH (m:Major)
          RETURN m.id as id, m.name as name, m.name_en as name_en,
                 m.description as description, m.total_credits as total_credits
        `);

        const importPrereqs = await executeNeo4jQuery(`
          MATCH (c1:Course)-[r:IS_PREREQUISITE_FOR]->(c2:Course)
          RETURN c1.code as from_code, c2.code as to_code
        `);

        const importSkills = await executeNeo4jQuery(`
          MATCH (s:Skill)
          RETURN s.name as name, s.description as description, s.category as category
        `);

        const importCareerPaths = await executeNeo4jQuery(`
          MATCH (cp:CareerPath)
          RETURN cp.name as name, cp.name_en as name_en, cp.description as description
        `);

        // Sync to Supabase
        const syncResult = await syncToSupabase({
          courses: importData.results,
          majors: importMajors.results,
          prerequisites: importPrereqs.results,
          skills: importSkills.results,
          career_paths: importCareerPaths.results,
        });

        result = {
          results: [syncResult]
        };
        break;

      case 'update_course':
        if (!request.course_data || !request.course_data.code) {
          throw new Error('Course code is required');
        }

        const courseData = request.course_data;
        
        // Build SET clause dynamically based on provided fields
        const setClauses: string[] = [];
        const params: Record<string, any> = { code: courseData.code };

        if (courseData.name !== undefined) {
          setClauses.push('c.name = $name');
          params.name = courseData.name;
        }
        if (courseData.name_ar !== undefined) {
          setClauses.push('c.name_ar = $name_ar');
          params.name_ar = courseData.name_ar;
        }
        if (courseData.credits !== undefined) {
          setClauses.push('c.credits = $credits');
          params.credits = courseData.credits;
        }
        if (courseData.department !== undefined) {
          setClauses.push('c.department = $department');
          params.department = courseData.department;
        }
        if (courseData.year_level !== undefined) {
          setClauses.push('c.year_level = $year_level');
          params.year_level = courseData.year_level;
        }
        if (courseData.semester !== undefined) {
          setClauses.push('c.semester = $semester');
          params.semester = courseData.semester;
        }
        if (courseData.hours_theory !== undefined) {
          setClauses.push('c.hours_theory = $hours_theory');
          params.hours_theory = courseData.hours_theory;
        }
        if (courseData.hours_lab !== undefined) {
          setClauses.push('c.hours_lab = $hours_lab');
          params.hours_lab = courseData.hours_lab;
        }
        if (courseData.description !== undefined) {
          setClauses.push('c.description = $description');
          params.description = courseData.description;
        }
        if (courseData.objectives !== undefined) {
          setClauses.push('c.objectives = $objectives');
          params.objectives = courseData.objectives;
        }
        if (courseData.is_bottleneck !== undefined) {
          setClauses.push('c.is_bottleneck = $is_bottleneck');
          params.is_bottleneck = courseData.is_bottleneck;
        }
        if (courseData.critical_path_depth !== undefined) {
          setClauses.push('c.critical_path_depth = $critical_path_depth');
          params.critical_path_depth = courseData.critical_path_depth;
        }

        if (setClauses.length === 0) {
          throw new Error('No fields to update');
        }

        const updateQuery = `
          MATCH (c:Course {code: $code})
          SET ${setClauses.join(', ')}
          RETURN c.code as code, c.name as name, c.name_ar as name_ar,
                 c.credits as credits, c.department as department, c.year_level as year_level,
                 c.semester as semester, c.hours_theory as hours_theory, c.hours_lab as hours_lab
        `;

        const updateResult = await executeNeo4jQuery(updateQuery, params);
        
        result = {
          results: [{
            success: true,
            updated: updateResult.results.length > 0,
            course: updateResult.results[0] || null
          }]
        };
        break;

      default:
        throw new Error(`Unknown operation: ${request.operation}`);
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Neo4j function error:', errorMessage);
    
    return new Response(JSON.stringify({ 
      error: true,
      message: errorMessage,
      message_ar: 'حدث خطأ في الاتصال بقاعدة البيانات'
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
