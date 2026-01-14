/**
 * Local Neo4j Data Service
 * خدمة بيانات Neo4j المحلية
 * 
 * Reads data from local JSON files instead of connecting to Neo4j database
 * يقرأ البيانات من ملفات JSON المحلية بدلاً من الاتصال بقاعدة بيانات Neo4j
 */

export interface LocalCourse {
  code: string;
  name: string;
  name_ar?: string;
  name_en?: string;
  description?: string;
  description_ar?: string;
  credits: number;
  department?: string;
  year?: number;
  year_level?: number;
  hours_theory?: number;
  hours_lab?: number;
  is_bottleneck?: boolean;
  critical_path_depth?: number;
  majors?: string[];
  skills?: string[];
  topics?: string[];
  tools?: string[];
  careers?: string[];
  [key: string]: any;
}

export interface LocalPrerequisite {
  from_code?: string;
  from?: string;
  to_code?: string;
  to?: string;
  type?: string;
  properties?: Record<string, any>;
}

export interface LocalMajor {
  name: string;
  name_en?: string;
  description?: string;
  total_credits?: number;
  duration_years?: number;
  courses?: string[];
}

export interface LocalSkill {
  name: string;
  name_en?: string;
  name_ar?: string;
  type?: string;
  category?: string;
  description?: string;
}

export interface LocalTopic {
  name: string;
  name_en?: string;
  name_ar?: string;
  description?: string;
}

export interface LocalTool {
  name: string;
  name_en?: string;
  name_ar?: string;
  category?: string;
  description?: string;
}

export interface LocalCareerPath {
  name: string;
  name_en?: string;
  name_ar?: string;
  description?: string;
  description_ar?: string;
  demand?: string;
  salary_min?: number;
  salary_max?: number;
}

export interface LocalKnowledgeGraph {
  export_timestamp: string;
  courses: LocalCourse[];
  prerequisites: LocalPrerequisite[];
  majors: LocalMajor[];
  skills: LocalSkill[];
  topics: LocalTopic[];
  tools: LocalTool[];
  career_paths: LocalCareerPath[];
  statistics?: {
    total_nodes: number;
    total_relationships: number;
  };
}

class LocalNeo4jService {
  private data: LocalKnowledgeGraph | null = null;
  private loadingPromise: Promise<void> | null = null;

  constructor() {
    // Data will be loaded lazily on first access
    // سيتم تحميل البيانات بشكل كسول عند أول استخدام
    // Try to load data immediately
    this.loadData().catch(err => {
      console.warn('Failed to preload Neo4j data:', err);
    });
  }

  /**
   * Load data from JSON file
   * تحميل البيانات من ملف JSON
   */
  private async loadData(): Promise<void> {
    if (this.data) {
      return; // Already loaded
    }

    if (this.loadingPromise) {
      return this.loadingPromise; // Already loading
    }

    this.loadingPromise = (async () => {
      try {
        const response = await fetch('/data/knowledge_graph.json');
        if (!response.ok) {
          throw new Error(`Failed to load knowledge_graph.json: ${response.status}`);
        }
        this.data = await response.json() as LocalKnowledgeGraph;
      } catch (error) {
        console.error('Failed to load local Neo4j data:', error);
        // Use empty data structure as fallback
        this.data = {
          export_timestamp: new Date().toISOString(),
          courses: [],
          prerequisites: [],
          majors: [],
          skills: [],
          topics: [],
          tools: [],
          career_paths: [],
        };
      }
    })();

    return this.loadingPromise;
  }

  /**
   * Ensure data is loaded before accessing
   * التأكد من تحميل البيانات قبل الوصول إليها
   */
  private async ensureDataLoaded(): Promise<void> {
    if (!this.data) {
      await this.loadData();
    }
  }

  /**
   * Reload data from JSON file (useful after updating files)
   * إعادة تحميل البيانات من ملف JSON (مفيد بعد تحديث الملفات)
   */
  async reload(): Promise<void> {
    this.data = null;
    this.loadingPromise = null;
    await this.loadData();
  }

  /**
   * Get all courses
   * الحصول على جميع المقررات
   */
  getAllCourses(): LocalCourse[] {
    if (!this.data) {
      console.warn('Local Neo4j data not loaded yet. Returning empty array.');
      return [];
    }
    return this.data.courses || [];
  }

  /**
   * Get course by code
   * الحصول على مقرر برمزه
   */
  getCourseByCode(code: string): LocalCourse | undefined {
    if (!this.data) {
      console.warn('Local Neo4j data not loaded yet. Returning undefined.');
      return undefined;
    }
    return this.data.courses?.find(c => c.code === code);
  }

  /**
   * Get all prerequisites
   * الحصول على جميع المتطلبات السابقة
   */
  getAllPrerequisites(): LocalPrerequisite[] {
    if (!this.data) {
      console.warn('Local Neo4j data not loaded yet. Returning empty array.');
      return [];
    }
    return (this.data.prerequisites || []).map(p => ({
      from_code: p.from_code || p.from || '',
      to_code: p.to_code || p.to || '',
      type: p.type,
      properties: p.properties,
    }));
  }

  /**
   * Get prerequisites for a course
   * الحصول على المتطلبات السابقة لمقرر
   */
  getPrerequisitesForCourse(courseCode: string): LocalCourse[] {
    if (!this.data) {
      return [];
    }
    const prereqCodes = (this.data.prerequisites || [])
      .filter(p => (p.from_code || p.from) === courseCode)
      .map(p => (p.to_code || p.to)) || [];
    
    return (this.data.courses || []).filter(c => prereqCodes.includes(c.code)) || [];
  }

  /**
   * Get courses that depend on a course (reverse prerequisites)
   * الحصول على المقررات التي تعتمد على مقرر معين
   */
  getDependentsOfCourse(courseCode: string): LocalCourse[] {
    if (!this.data) {
      return [];
    }
    const dependentCodes = (this.data.prerequisites || [])
      .filter(p => (p.to_code || p.to) === courseCode)
      .map(p => (p.from_code || p.from)) || [];
    
    return (this.data.courses || []).filter(c => dependentCodes.includes(c.code)) || [];
  }

  /**
   * Get all majors
   * الحصول على جميع التخصصات
   */
  getAllMajors(): LocalMajor[] {
    if (!this.data) {
      console.warn('Local Neo4j data not loaded yet. Returning empty array.');
      return [];
    }
    return this.data.majors || [];
  }

  /**
   * Get major by name
   * الحصول على تخصص بالاسم
   */
  getMajorByName(name: string): LocalMajor | undefined {
    if (!this.data) {
      return undefined;
    }
    
    // Try exact match first
    let major = this.data.majors?.find(m => 
      m.name === name || 
      m.name_en === name ||
      m.name_ar === name
    );
    
    if (major) return major;
    
    // Try normalized name
    const normalized = this.normalizeMajorName(name);
    major = this.data.majors?.find(m => 
      m.name === normalized || 
      m.name_en === normalized ||
      m.name_ar === normalized
    );
    
    if (major) return major;
    
    // Try partial matching
    return this.data.majors?.find(m => 
      (m.name && (m.name.includes(normalized) || normalized.includes(m.name))) ||
      (m.name_en && m.name_en.toLowerCase().includes(normalized.toLowerCase())) ||
      (m.name_ar && (m.name_ar.includes(normalized) || normalized.includes(m.name_ar)))
    );
  }

  /**
   * Get courses for a major
   * الحصول على مقررات تخصص
   */
  getCoursesForMajor(majorName: string): LocalCourse[] {
    if (!this.data) {
      return [];
    }
    
    // Normalize major name - remove prefixes and clean up
    const normalizedMajorName = this.normalizeMajorName(majorName);
    console.log(`🔍 Searching for major: "${majorName}" -> normalized: "${normalizedMajorName}"`);
    
    // Try exact match first
    let major = this.getMajorByName(majorName);
    if (!major) {
      // Try normalized name
      major = this.getMajorByName(normalizedMajorName);
    }
    
    // If still not found, try partial matching
    if (!major) {
      const allMajors = this.getAllMajors();
      major = allMajors.find(m => 
        m.name?.includes(normalizedMajorName) || 
        normalizedMajorName.includes(m.name || '') ||
        m.name_en?.toLowerCase().includes(normalizedMajorName.toLowerCase())
      );
      if (major) {
        console.log(`✅ Found major by partial match: "${major.name}"`);
      }
    }
    
    // If major found with courses list, use it
    if (major?.courses && major.courses.length > 0) {
      const courses = (this.data.courses || []).filter(c => major.courses?.includes(c.code));
      console.log(`📚 Found ${courses.length} courses from major.courses array`);
      return courses;
    }
    
    // Fallback: find courses that have this major in their majors array
    // Try exact match first
    let courses = (this.data.courses || []).filter(c => 
      (c.majors || []).some((m: string) => m === majorName || m === normalizedMajorName)
    );
    
    // If no exact match, try partial matching
    if (courses.length === 0) {
      courses = (this.data.courses || []).filter(c => 
        (c.majors || []).some((m: string) => 
          m.includes(normalizedMajorName) || 
          normalizedMajorName.includes(m) ||
          m.toLowerCase().includes(normalizedMajorName.toLowerCase())
        )
      );
    }
    
    console.log(`📚 Found ${courses.length} courses by majors array matching`);
    return courses;
  }
  
  /**
   * Normalize major name for matching
   * تطبيع اسم التخصص للمطابقة
   */
  private normalizeMajorName(majorName: string): string {
    // Remove common prefixes
    let normalized = majorName
      .replace(/^الهندسة\s*المعلوماتية\s*\/?\s*/i, '') // Remove "الهندسة المعلوماتية/"
      .replace(/^الهندسة\s*/i, '') // Remove "الهندسة"
      .trim();
    
    // Common mappings
    const mappings: Record<string, string> = {
      'هندسة البرمجيات ونظم المعلومات': 'هندسة البرمجيات ونظم المعلومات',
      'هندسة البرمجيات': 'هندسة البرمجيات ونظم المعلومات',
      'البرمجيات ونظم المعلومات': 'هندسة البرمجيات ونظم المعلومات',
      'هندسة الذكاء الصنعي وعلوم البيانات': 'هندسة الذكاء الصنعي وعلوم البيانات',
      'هندسة أمن النظم والشبكات الحاسوبية': 'هندسة أمن النظم والشبكات الحاسوبية',
      'هندسة التحكم والروبوت': 'هندسة التحكم والروبوت',
      'هندسة الاتصالات': 'هندسة الاتصالات',
    };
    
    // Check if we have a direct mapping
    for (const [key, value] of Object.entries(mappings)) {
      if (normalized.includes(key) || majorName.includes(key)) {
        return value;
      }
    }
    
    return normalized || majorName;
  }

  /**
   * Get all skills
   * الحصول على جميع المهارات
   */
  getAllSkills(): LocalSkill[] {
    if (!this.data) {
      return [];
    }
    return this.data.skills || [];
  }

  /**
   * Get courses that teach a skill
   * الحصول على المقررات التي تدرس مهارة
   */
  getCoursesForSkill(skillName: string): LocalCourse[] {
    if (!this.data) {
      return [];
    }
    return this.data.courses?.filter(c => c.skills?.includes(skillName)) || [];
  }

  /**
   * Get all topics
   * الحصول على جميع المواضيع
   */
  getAllTopics(): LocalTopic[] {
    if (!this.data) {
      return [];
    }
    return this.data.topics || [];
  }

  /**
   * Get courses that cover a topic
   * الحصول على المقررات التي تغطي موضوعاً
   */
  getCoursesForTopic(topicName: string): LocalCourse[] {
    if (!this.data) {
      return [];
    }
    return this.data.courses?.filter(c => c.topics?.includes(topicName)) || [];
  }

  /**
   * Get all tools
   * الحصول على جميع الأدوات
   */
  getAllTools(): LocalTool[] {
    if (!this.data) {
      return [];
    }
    return this.data.tools || [];
  }

  /**
   * Get courses that teach a tool
   * الحصول على المقررات التي تدرس أداة
   */
  getCoursesForTool(toolName: string): LocalCourse[] {
    if (!this.data) {
      return [];
    }
    return this.data.courses?.filter(c => c.tools?.includes(toolName)) || [];
  }

  /**
   * Get all career paths
   * الحصول على جميع المسارات المهنية
   */
  getAllCareerPaths(): LocalCareerPath[] {
    if (!this.data) {
      return [];
    }
    return this.data.career_paths || [];
  }

  /**
   * Get courses for a career path
   * الحصول على مقررات مسار مهني
   */
  getCoursesForCareer(careerName: string): LocalCourse[] {
    if (!this.data) {
      return [];
    }
    return this.data.courses?.filter(c => c.careers?.includes(careerName)) || [];
  }

  /**
   * Execute a Cypher-like query (simplified)
   * تنفيذ استعلام مشابه لـ Cypher (مبسط)
   */
  async query(operation: string, params?: Record<string, any>): Promise<any> {
    // Ensure data is loaded
    await this.ensureDataLoaded();
    
    if (!this.data) {
      console.error('Failed to load local Neo4j data');
      return null;
    }
    switch (operation) {
      case 'get_courses':
        return { results: this.getAllCourses() };
      
      case 'get_majors':
        return { results: this.getAllMajors() };
      
      case 'get_prerequisites':
        return { results: this.getAllPrerequisites() };
      
      case 'get_skills':
        return { results: this.getAllSkills() };
      
      case 'get_topics':
        return { results: this.getAllTopics() };
      
      case 'get_tools':
        return { results: this.getAllTools() };
      
      case 'get_career_paths':
        return { results: this.getAllCareerPaths() };
      
      case 'get_full_graph':
        return {
          nodes: this.getAllCourses().map(c => ({
            id: c.code,
            code: c.code,
            name: c.name,
            name_ar: c.name_ar,
            credits: c.credits,
            department: c.department,
            year_level: c.year_level || c.year,
            skills: c.skills || [],
            topics: c.topics || [],
            tools: c.tools || [],
            careers: c.careers || []
          })),
          edges: this.getAllPrerequisites().map(p => ({
            from: p.from_code || p.from || '',
            to: p.to_code || p.to || '',
            type: p.type || 'REQUIRES'
          })),
          majors: this.getAllMajors(),
          total_nodes: this.data.statistics?.total_nodes || this.getAllCourses().length,
          total_edges: this.data.statistics?.total_relationships || this.getAllPrerequisites().length
        };
      
      case 'get_major_graph':
        if (!params?.major_id && !params?.major_name) {
          return null;
        }
        // This would need major name mapping - simplified version
        return this.getFullGraphForMajor(params.major_name || params.major_id);
      
      case 'import_all':
        return {
          courses: this.getAllCourses(),
          prerequisites: this.getAllPrerequisites(),
          majors: this.getAllMajors(),
          skills: this.getAllSkills(),
          topics: this.getAllTopics(),
          tools: this.getAllTools(),
          career_paths: this.getAllCareerPaths(),
          stats: {
            courses: this.getAllCourses().length,
            prerequisites: this.getAllPrerequisites().length,
            majors: this.getAllMajors().length,
            skills: this.getAllSkills().length,
            topics: this.getAllTopics().length,
            tools: this.getAllTools().length,
            career_paths: this.getAllCareerPaths().length
          }
        };
      
      default:
        console.warn(`Unknown operation: ${operation}`);
        return { results: [] };
    }
  }

  /**
   * Get full graph for a specific major
   * الحصول على الرسم البياني الكامل لتخصص محدد
   */
  private getFullGraphForMajor(majorName: string): any {
    if (!this.data) {
      return { nodes: [], edges: [], major: null, total_nodes: 0, total_edges: 0 };
    }
    const courses = this.getCoursesForMajor(majorName);
    const courseCodes = courses.map(c => c.code);
    
    const allPrereqs = this.getAllPrerequisites();
    const edges = allPrereqs.filter(
      p => {
        const fromCode = p.from_code || p.from || '';
        const toCode = p.to_code || p.to || '';
        return courseCodes.includes(fromCode) && courseCodes.includes(toCode);
      }
    );
    
    return {
      nodes: courses.map(c => ({
        id: c.code,
        code: c.code,
        name: c.name,
        name_ar: c.name_ar,
        credits: c.credits,
        department: c.department,
        year_level: c.year_level || c.year,
        skills: c.skills || [],
        topics: c.topics || [],
        tools: c.tools || [],
        careers: c.careers || []
      })),
      edges: edges.map(e => ({
        from: e.from_code || e.from || '',
        to: e.to_code || e.to || '',
        type: e.type || 'REQUIRES'
      })),
      major: this.getMajorByName(majorName) || null,
      total_nodes: courses.length,
      total_edges: edges.length
    };
  }
}

// Export singleton instance
export const localNeo4j = new LocalNeo4jService();
