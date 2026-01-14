import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { toast } from 'sonner';
import { useAcademicRecord } from '@/hooks/useAcademicRecord';

export interface CareerPath {
  id: string;
  name: string;
  name_ar: string | null;
  description: string | null;
  description_ar: string | null;
  icon: string | null;
  color: string | null;
  demand: string | null;
  salary_range_min: number | null;
  salary_range_max: number | null;
  neo4j_id: number | null;
}

export interface Skill {
  id: string;
  name: string;
  name_ar: string | null;
  description: string | null;
  category: string | null;
}

export interface CareerResource {
  id: string;
  type: 'youtube' | 'course' | 'project';
  title: string;
  titleAr: string;
  description: string;
  descriptionAr: string;
  url: string;
  thumbnail?: string;
  platform?: string;
  duration?: string;
  difficulty?: 'beginner' | 'intermediate' | 'advanced';
  careerPathId?: string;
  skills: string[];
}

export interface SuccessStory {
  id: string;
  name: string;
  nameAr: string;
  role: string;
  roleAr: string;
  company: string;
  companyAr: string;
  story: string;
  storyAr: string;
  image?: string;
  graduationYear: number;
  careerPathId?: string;
  advice: string;
  adviceAr: string;
}

// Enhanced career path data with more details
const careerPathDetails: Record<string, {
  skills: string[];
  skillsAr: string[];
  courses: string[];
  salaryRange: string;
  description: string;
  descriptionAr: string;
}> = {
  'software_engineer': {
    skills: ['Programming', 'Data Structures', 'Algorithms', 'System Design', 'Git', 'Testing'],
    skillsAr: ['البرمجة', 'هياكل البيانات', 'الخوارزميات', 'تصميم الأنظمة', 'Git', 'الاختبار'],
    courses: ['CS101', 'CS102', 'CS201', 'CS301', 'CS302'],
    salaryRange: '$60,000 - $150,000',
    description: 'Build and maintain software applications and systems. Work with cutting-edge technologies.',
    descriptionAr: 'بناء وصيانة التطبيقات والأنظمة البرمجية. العمل مع أحدث التقنيات.',
  },
  'data_scientist': {
    skills: ['Python', 'Machine Learning', 'Statistics', 'SQL', 'Data Visualization', 'Deep Learning'],
    skillsAr: ['بايثون', 'تعلم الآلة', 'الإحصاء', 'SQL', 'تصور البيانات', 'التعلم العميق'],
    courses: ['CS401', 'CS402', 'MATH101', 'CS202'],
    salaryRange: '$70,000 - $160,000',
    description: 'Analyze complex data, build predictive models, and drive data-driven decisions.',
    descriptionAr: 'تحليل البيانات المعقدة وبناء النماذج التنبؤية واتخاذ القرارات المبنية على البيانات.',
  },
  'ai_engineer': {
    skills: ['Deep Learning', 'NLP', 'Computer Vision', 'TensorFlow', 'PyTorch', 'MLOps'],
    skillsAr: ['التعلم العميق', 'معالجة اللغة الطبيعية', 'الرؤية الحاسوبية', 'TensorFlow', 'PyTorch', 'MLOps'],
    courses: ['CS401', 'CS402', 'MATH201'],
    salaryRange: '$80,000 - $200,000',
    description: 'Develop cutting-edge AI and machine learning solutions that transform industries.',
    descriptionAr: 'تطوير حلول الذكاء الاصطناعي والتعلم الآلي المتقدمة التي تحول الصناعات.',
  },
  'cybersecurity_engineer': {
    skills: ['Security', 'Penetration Testing', 'Network Security', 'Cryptography', 'Incident Response'],
    skillsAr: ['الأمان', 'اختبار الاختراق', 'أمن الشبكات', 'التشفير', 'الاستجابة للحوادث'],
    courses: ['CS302', 'CS303', 'CS501'],
    salaryRange: '$65,000 - $160,000',
    description: 'Protect organizations from cyber threats and build secure systems.',
    descriptionAr: 'حماية المؤسسات من التهديدات السيبرانية وبناء أنظمة آمنة.',
  },
  'web_developer': {
    skills: ['HTML/CSS', 'JavaScript', 'React', 'Node.js', 'APIs', 'Responsive Design'],
    skillsAr: ['HTML/CSS', 'جافاسكريبت', 'React', 'Node.js', 'واجهات برمجة التطبيقات', 'التصميم المتجاوب'],
    courses: ['CS101', 'CS201', 'CS205'],
    salaryRange: '$50,000 - $130,000',
    description: 'Create beautiful, responsive websites and web applications.',
    descriptionAr: 'إنشاء مواقع ويب وتطبيقات جميلة ومتجاوبة.',
  },
  'network_engineer': {
    skills: ['Networking', 'Cisco', 'Cloud', 'Linux', 'TCP/IP', 'Troubleshooting'],
    skillsAr: ['الشبكات', 'سيسكو', 'السحابة', 'لينكس', 'TCP/IP', 'استكشاف الأخطاء'],
    courses: ['CS302', 'CS303'],
    salaryRange: '$55,000 - $130,000',
    description: 'Design, implement, and maintain computer networks and infrastructure.',
    descriptionAr: 'تصميم وتنفيذ وصيانة شبكات الحاسوب والبنية التحتية.',
  },
  'robotics_engineer': {
    skills: ['Robotics', 'Control Systems', 'C++', 'ROS', 'Embedded Systems', 'Sensors'],
    skillsAr: ['الروبوتات', 'أنظمة التحكم', 'C++', 'ROS', 'الأنظمة المضمنة', 'المستشعرات'],
    courses: ['EE301', 'EE302', 'CS301'],
    salaryRange: '$70,000 - $150,000',
    description: 'Design and build robots and automated systems for various applications.',
    descriptionAr: 'تصميم وبناء الروبوتات والأنظمة الآلية لتطبيقات متنوعة.',
  },
  'communications_engineer': {
    skills: ['Signal Processing', 'Wireless', '5G', 'RF Engineering', 'Telecommunications'],
    skillsAr: ['معالجة الإشارات', 'الاتصالات اللاسلكية', '5G', 'هندسة الترددات', 'الاتصالات'],
    courses: ['TE201', 'TE301', 'TE302'],
    salaryRange: '$60,000 - $140,000',
    description: 'Design and optimize communication systems and networks.',
    descriptionAr: 'تصميم وتحسين أنظمة وشبكات الاتصالات.',
  },
  'control_systems_engineer': {
    skills: ['Control Theory', 'MATLAB', 'Automation', 'PLC', 'Instrumentation'],
    skillsAr: ['نظرية التحكم', 'MATLAB', 'الأتمتة', 'PLC', 'الأجهزة'],
    courses: ['EE201', 'EE301', 'EE401'],
    salaryRange: '$65,000 - $140,000',
    description: 'Design and implement control systems for industrial and automated processes.',
    descriptionAr: 'تصميم وتنفيذ أنظمة التحكم للعمليات الصناعية والآلية.',
  },
};

// Learning resources data
const learningResources: CareerResource[] = [
  // YouTube Channels
  {
    id: 'yt-1',
    type: 'youtube',
    title: 'Traversy Media',
    titleAr: 'Traversy Media',
    description: 'Web development tutorials from beginner to advanced',
    descriptionAr: 'دروس تطوير الويب من المبتدئ إلى المتقدم',
    url: 'https://youtube.com/@TraversyMedia',
    thumbnail: 'https://yt3.googleusercontent.com/ytc/APkrFKZWqKGaYrPnLl_WwP1HByVsLPbRJZwQxU_1uPbA=s176-c-k-c0x00ffffff-no-rj',
    platform: 'YouTube',
    skills: ['web_development', 'programming'],
  },
  {
    id: 'yt-2',
    type: 'youtube',
    title: 'Fireship',
    titleAr: 'Fireship',
    description: 'Quick, no-BS tutorials on modern dev topics',
    descriptionAr: 'دروس سريعة ومباشرة حول مواضيع التطوير الحديثة',
    url: 'https://youtube.com/@Fireship',
    thumbnail: 'https://yt3.googleusercontent.com/ytc/APkrFKb--NH6RwAGHYsD3KfxX-SAgWgIHrjR5E4Jb5SAQQ=s176-c-k-c0x00ffffff-no-rj',
    platform: 'YouTube',
    skills: ['programming', 'web_development', 'ai_ml'],
  },
  {
    id: 'yt-3',
    type: 'youtube',
    title: '3Blue1Brown',
    titleAr: '3Blue1Brown',
    description: 'Beautiful math and ML visualizations',
    descriptionAr: 'تصورات جميلة للرياضيات والتعلم الآلي',
    url: 'https://youtube.com/@3blue1brown',
    thumbnail: 'https://yt3.googleusercontent.com/ytc/APkrFKZkCZ1vfA-vn0qB7-Y0y5-HYvQB5JKoq-f_BRO5=s176-c-k-c0x00ffffff-no-rj',
    platform: 'YouTube',
    skills: ['mathematics', 'ai_ml', 'data_analysis'],
  },
  {
    id: 'yt-4',
    type: 'youtube',
    title: 'NetworkChuck',
    titleAr: 'NetworkChuck',
    description: 'Networking and cybersecurity tutorials',
    descriptionAr: 'دروس الشبكات والأمن السيبراني',
    url: 'https://youtube.com/@NetworkChuck',
    thumbnail: 'https://yt3.googleusercontent.com/ytc/APkrFKYcYswt_UhD7D0j6ddiQz6Gb8Q_vSJOjhYI0CoXSw=s176-c-k-c0x00ffffff-no-rj',
    platform: 'YouTube',
    skills: ['networking', 'security'],
  },
  {
    id: 'yt-5',
    type: 'youtube',
    title: 'Sentdex',
    titleAr: 'Sentdex',
    description: 'Python, ML, and AI tutorials',
    descriptionAr: 'دروس بايثون والتعلم الآلي والذكاء الاصطناعي',
    url: 'https://youtube.com/@sentdex',
    thumbnail: 'https://yt3.googleusercontent.com/ytc/APkrFKb_U4Mxt9E7Q6K6qvGq8aCu4J8wk9T_TZPfIf8=s176-c-k-c0x00ffffff-no-rj',
    platform: 'YouTube',
    skills: ['programming', 'ai_ml', 'data_analysis'],
  },
  // Online Courses
  {
    id: 'course-1',
    type: 'course',
    title: 'CS50: Introduction to Computer Science',
    titleAr: 'CS50: مقدمة في علوم الحاسوب',
    description: 'Harvard\'s legendary intro to CS course',
    descriptionAr: 'مقرر هارفارد الأسطوري في علوم الحاسوب',
    url: 'https://cs50.harvard.edu/x/',
    platform: 'edX',
    duration: '12 weeks',
    difficulty: 'beginner',
    skills: ['programming', 'algorithms', 'data_structures'],
  },
  {
    id: 'course-2',
    type: 'course',
    title: 'Machine Learning Specialization',
    titleAr: 'تخصص التعلم الآلي',
    description: 'Andrew Ng\'s comprehensive ML course',
    descriptionAr: 'مقرر أندرو نغ الشامل في التعلم الآلي',
    url: 'https://www.coursera.org/specializations/machine-learning-introduction',
    platform: 'Coursera',
    duration: '3 months',
    difficulty: 'intermediate',
    skills: ['ai_ml', 'data_analysis', 'programming'],
  },
  {
    id: 'course-3',
    type: 'course',
    title: 'The Web Developer Bootcamp',
    titleAr: 'معسكر تطوير الويب',
    description: 'Full-stack web development from scratch',
    descriptionAr: 'تطوير الويب الكامل من الصفر',
    url: 'https://www.udemy.com/course/the-web-developer-bootcamp/',
    platform: 'Udemy',
    duration: '63 hours',
    difficulty: 'beginner',
    skills: ['web_development', 'programming'],
  },
  {
    id: 'course-4',
    type: 'course',
    title: 'Google Cybersecurity Certificate',
    titleAr: 'شهادة جوجل للأمن السيبراني',
    description: 'Professional cybersecurity skills',
    descriptionAr: 'مهارات الأمن السيبراني الاحترافية',
    url: 'https://www.coursera.org/professional-certificates/google-cybersecurity',
    platform: 'Coursera',
    duration: '6 months',
    difficulty: 'beginner',
    skills: ['security', 'networking'],
  },
  {
    id: 'course-5',
    type: 'course',
    title: 'Deep Learning Specialization',
    titleAr: 'تخصص التعلم العميق',
    description: 'Master deep learning with neural networks',
    descriptionAr: 'إتقان التعلم العميق مع الشبكات العصبية',
    url: 'https://www.coursera.org/specializations/deep-learning',
    platform: 'Coursera',
    duration: '5 months',
    difficulty: 'advanced',
    skills: ['ai_ml', 'programming'],
  },
  // Projects
  {
    id: 'proj-1',
    type: 'project',
    title: 'Build a Personal Portfolio Website',
    titleAr: 'بناء موقع محفظة شخصية',
    description: 'Create a responsive portfolio to showcase your work',
    descriptionAr: 'إنشاء محفظة متجاوبة لعرض أعمالك',
    url: 'https://github.com/topics/portfolio-website',
    difficulty: 'beginner',
    skills: ['web_development'],
  },
  {
    id: 'proj-2',
    type: 'project',
    title: 'Machine Learning Price Predictor',
    titleAr: 'متنبئ الأسعار بالتعلم الآلي',
    description: 'Build a house price prediction model',
    descriptionAr: 'بناء نموذج للتنبؤ بأسعار المنازل',
    url: 'https://github.com/topics/house-price-prediction',
    difficulty: 'intermediate',
    skills: ['ai_ml', 'data_analysis', 'programming'],
  },
  {
    id: 'proj-3',
    type: 'project',
    title: 'Full-Stack E-commerce App',
    titleAr: 'تطبيق متجر إلكتروني كامل',
    description: 'Build a complete online store with payment integration',
    descriptionAr: 'بناء متجر إلكتروني كامل مع دمج الدفع',
    url: 'https://github.com/topics/ecommerce',
    difficulty: 'advanced',
    skills: ['web_development', 'database_design', 'programming'],
  },
  {
    id: 'proj-4',
    type: 'project',
    title: 'Network Monitoring Dashboard',
    titleAr: 'لوحة مراقبة الشبكة',
    description: 'Build a real-time network monitoring tool',
    descriptionAr: 'بناء أداة مراقبة الشبكة في الوقت الفعلي',
    url: 'https://github.com/topics/network-monitoring',
    difficulty: 'intermediate',
    skills: ['networking', 'programming'],
  },
  {
    id: 'proj-5',
    type: 'project',
    title: 'Chatbot with NLP',
    titleAr: 'روبوت دردشة بمعالجة اللغة الطبيعية',
    description: 'Create an intelligent chatbot using NLP',
    descriptionAr: 'إنشاء روبوت دردشة ذكي باستخدام معالجة اللغة الطبيعية',
    url: 'https://github.com/topics/chatbot-nlp',
    difficulty: 'advanced',
    skills: ['ai_ml', 'programming'],
  },
];

// Success stories
const successStories: SuccessStory[] = [
  {
    id: 'story-1',
    name: 'Ahmad Hassan',
    nameAr: 'أحمد حسن',
    role: 'Senior Software Engineer',
    roleAr: 'مهندس برمجيات أول',
    company: 'Google',
    companyAr: 'جوجل',
    story: 'Started as a CS student with no coding experience. Through dedication and continuous learning, I landed my dream job at Google. The key was building real projects and never stopping learning.',
    storyAr: 'بدأت كطالب علوم حاسوب بدون أي خبرة برمجية. من خلال التفاني والتعلم المستمر، حصلت على وظيفة أحلامي في جوجل. المفتاح كان بناء مشاريع حقيقية وعدم التوقف عن التعلم.',
    graduationYear: 2019,
    careerPathId: 'software_engineer',
    advice: 'Build projects, contribute to open source, and never stop learning.',
    adviceAr: 'ابنِ مشاريع، ساهم في المصادر المفتوحة، ولا تتوقف عن التعلم.',
  },
  {
    id: 'story-2',
    name: 'Sara Al-Mahmoud',
    nameAr: 'سارة المحمود',
    role: 'Data Scientist',
    roleAr: 'عالمة بيانات',
    company: 'Microsoft',
    companyAr: 'مايكروسوفت',
    story: 'My journey into data science started with curiosity about patterns in data. I combined my math background with programming skills and now I work on AI models that impact millions of users.',
    storyAr: 'بدأت رحلتي في علم البيانات بفضول حول الأنماط في البيانات. جمعت خلفيتي الرياضية مع مهارات البرمجة والآن أعمل على نماذج ذكاء اصطناعي تؤثر على ملايين المستخدمين.',
    graduationYear: 2020,
    careerPathId: 'data_scientist',
    advice: 'Master statistics and learn to tell stories with data.',
    adviceAr: 'أتقن الإحصاء وتعلم كيف تحكي قصصاً بالبيانات.',
  },
  {
    id: 'story-3',
    name: 'Omar Khalil',
    nameAr: 'عمر خليل',
    role: 'Cybersecurity Lead',
    roleAr: 'قائد الأمن السيبراني',
    company: 'Deloitte',
    companyAr: 'ديلويت',
    story: 'Security was always my passion. I started with CTF competitions and got certifications. Now I lead a team protecting Fortune 500 companies from cyber threats.',
    storyAr: 'كان الأمان شغفي دائماً. بدأت بمسابقات CTF وحصلت على شهادات. الآن أقود فريقاً يحمي شركات فورتشن 500 من التهديدات السيبرانية.',
    graduationYear: 2018,
    careerPathId: 'cybersecurity_engineer',
    advice: 'Get hands-on experience with CTFs and stay updated on threats.',
    adviceAr: 'احصل على خبرة عملية مع CTFs وابقَ محدثاً على التهديدات.',
  },
  {
    id: 'story-4',
    name: 'Lina Nasser',
    nameAr: 'لينا ناصر',
    role: 'AI Research Engineer',
    roleAr: 'مهندسة أبحاث ذكاء اصطناعي',
    company: 'OpenAI',
    companyAr: 'OpenAI',
    story: 'From a curious student to working on cutting-edge AI at OpenAI. The journey was challenging but incredibly rewarding. Research papers and open-source contributions opened doors I never imagined.',
    storyAr: 'من طالبة فضولية إلى العمل على أحدث تقنيات الذكاء الاصطناعي في OpenAI. كانت الرحلة صعبة لكنها مجزية بشكل لا يصدق. الأوراق البحثية والمساهمات مفتوحة المصدر فتحت أبواباً لم أتخيلها.',
    graduationYear: 2021,
    careerPathId: 'ai_engineer',
    advice: 'Read papers, implement them, and share your work publicly.',
    adviceAr: 'اقرأ الأوراق البحثية، نفذها، وشارك عملك علناً.',
  },
  {
    id: 'story-5',
    name: 'Khalid Mansour',
    nameAr: 'خالد منصور',
    role: 'Full Stack Developer',
    roleAr: 'مطور ويب شامل',
    company: 'Startup Founder',
    companyAr: 'مؤسس شركة ناشئة',
    story: 'I started freelancing while studying, built my portfolio, and eventually founded my own tech startup. Web development gave me the freedom to create and innovate.',
    storyAr: 'بدأت العمل الحر أثناء الدراسة، بنيت محفظتي، وأسست في النهاية شركتي التقنية الناشئة. تطوير الويب أعطاني الحرية للإبداع والابتكار.',
    graduationYear: 2017,
    careerPathId: 'web_developer',
    advice: 'Start freelancing early and build a strong online presence.',
    adviceAr: 'ابدأ العمل الحر مبكراً وابنِ حضوراً قوياً على الإنترنت.',
  },
];

// Icon mapping for career paths
export const careerIconMap: Record<string, string> = {
  'Code': 'code',
  'Brain': 'brain',
  'BarChart': 'database',
  'Shield': 'shield',
  'Network': 'network',
  'Globe': 'globe',
  'Bot': 'cpu',
  'Radio': 'radio',
  'Settings': 'settings',
};

export function useCareerPaths() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  // Use academic record for accurate course completion data (same as Analytics page)
  const { allCourses: academicRecordCourses, isLoading: academicLoading } = useAcademicRecord();

  // Fetch career paths from database
  const { data: dbCareerPaths, isLoading: pathsLoading } = useQuery({
    queryKey: ['career-paths-db'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('career_paths')
        .select('*')
        .order('name');

      if (error) throw error;
      return data as CareerPath[];
    },
  });

  // Fetch skills from database
  const { data: dbSkills, isLoading: skillsLoading } = useQuery({
    queryKey: ['skills-db'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('skills')
        .select('*')
        .order('name');

      if (error) throw error;
      return data as Skill[];
    },
  });

  // Fetch student data
  const { data: studentData, isLoading: studentLoading } = useQuery({
    queryKey: ['career-student', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;

      const { data, error } = await supabase
        .from('students')
        .select('id, department, year_level, gpa, major')
        .eq('user_id', user.id)
        .maybeSingle();

      if (error) return null;
      return data;
    },
    enabled: !!user?.id,
  });

  // Fetch course-skill relationships
  const { data: courseSkills } = useQuery({
    queryKey: ['course-skills'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('course_skills')
        .select(`
          course_id,
          skill_id,
          skills:skill_id (name, name_ar)
        `);

      if (error) return [];
      return data;
    },
  });

  // Normalize course code for comparison (same logic as useStudentCourses)
  const normalizeCourseCode = (code: string): string => {
    if (!code) return '';
    return code.toUpperCase().replace(/\./g, '-');
  };

  // Get completed course codes from academic records (passed courses only)
  const completedCourseCodesSet = new Set<string>();
  academicRecordCourses.forEach(course => {
    if (course.isPassed && !course.isWithdrawn) {
      const normalizedCode = normalizeCourseCode(course.course_code);
      if (normalizedCode) {
        completedCourseCodesSet.add(normalizedCode);
      }
    }
  });
  const completedCourseCodes = Array.from(completedCourseCodesSet);

  // Fetch all courses to map codes to IDs
  const { data: allCourses } = useQuery({
    queryKey: ['all-courses-for-career'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('courses')
        .select('id, code')
        .eq('is_active', true);
      if (error) return [];
      return data;
    },
  });

  // Map course codes to IDs for skill matching
  const completedCourseIds = allCourses
    ?.filter(c => {
      const normalizedCode = normalizeCourseCode(c.code);
      return completedCourseCodes.includes(normalizedCode);
    })
    .map(c => c.id) || [];

  // Calculate acquired skills from completed courses
  const acquiredSkillIds = courseSkills
    ?.filter((cs: any) => completedCourseIds.includes(cs.course_id))
    .map((cs: any) => cs.skill_id) || [];
  
  const acquiredSkills = dbSkills?.filter(s => acquiredSkillIds.includes(s.id)) || [];

  // Fetch course-career path relationships
  const { data: courseCareerPaths } = useQuery({
    queryKey: ['course-career-paths'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('course_career_paths')
        .select(`
          course_id,
          career_path_id,
          importance,
          courses:course_id (code, name)
        `);

      if (error) return [];
      return data;
    },
  });

  // Enhance career paths with details and progress
  const careerPathsWithProgress = (dbCareerPaths || []).map(path => {
    // Get courses for this career path from database
    const pathCourses = courseCareerPaths?.filter((ccp: any) => ccp.career_path_id === path.id) || [];
    const pathCourseCodes = pathCourses.map((ccp: any) => ccp.courses?.code).filter(Boolean);
    
    // Get skills for this career path from completed courses
    const pathSkillsFromCourses = courseSkills
      ?.filter((cs: any) => pathCourses.some((pc: any) => pc.course_id === cs.course_id))
      .map((cs: any) => cs.skills) || [];
    
    const uniqueSkills = Array.from(new Set(pathSkillsFromCourses.map((s: any) => s?.name).filter(Boolean)));
    const uniqueSkillsAr = Array.from(new Set(pathSkillsFromCourses.map((s: any) => s?.name_ar).filter(Boolean)));
    
    const details = careerPathDetails[path.name] || {
      skills: uniqueSkills,
      skillsAr: uniqueSkillsAr,
      courses: pathCourseCodes,
      salaryRange: path.salary_range_min && path.salary_range_max 
        ? `$${path.salary_range_min.toLocaleString()} - $${path.salary_range_max.toLocaleString()}`
        : 'Varies',
      description: path.description || '',
      descriptionAr: path.description_ar || '',
    };

    // Override with database courses if available
    const coursesToUse = pathCourseCodes.length > 0 ? pathCourseCodes : details.courses;
    const skillsToUse = uniqueSkills.length > 0 ? uniqueSkills : details.skills;
    const skillsArToUse = uniqueSkillsAr.length > 0 ? uniqueSkillsAr : details.skillsAr;

    // Use normalized codes for accurate matching (same as career-ai function)
    const normalizedPathCourseCodes = coursesToUse.map(code => normalizeCourseCode(code));
    const matchingCourses = normalizedPathCourseCodes.filter(code => 
      completedCourseCodes.includes(code)
    );
    const progress = normalizedPathCourseCodes.length > 0 
      ? Math.round((matchingCourses.length / normalizedPathCourseCodes.length) * 100)
      : 0;

    // Calculate skill match
    const pathSkillNames = (skillsToUse as string[]).map(s => s.toLowerCase());
    const acquiredSkillNames = acquiredSkills.map(s => s.name.toLowerCase());
    const matchingSkillsCount = pathSkillNames.filter(s => 
      acquiredSkillNames.some(as => as.includes(s) || s.includes(as))
    );
    const skillMatch = pathSkillNames.length > 0 
      ? Math.round((matchingSkillsCount.length / pathSkillNames.length) * 100)
      : 0;

    return {
      ...path,
      skills: skillsToUse,
      skillsAr: skillsArToUse,
      courses: coursesToUse,
      salaryRange: details.salaryRange,
      description: details.description,
      descriptionAr: details.descriptionAr,
      title: path.name.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
      titleAr: path.name_ar || path.name,
      progress,
      skillMatch,
      completedCourses: matchingCourses.map(code => {
        const originalIndex = normalizedPathCourseCodes.indexOf(code);
        return coursesToUse[originalIndex] || code;
      }),
      totalCourses: coursesToUse.length,
      icon: careerIconMap[path.icon || 'Code'] || 'code',
      color: path.color || 'bg-primary',
      demand: (path.demand === 'مرتفع' || path.demand === 'high') ? 'high' : 
              (path.demand === 'منخفض' || path.demand === 'low') ? 'low' : 'medium',
    };
  });

  // Get relevant resources based on acquired skills
  const relevantResources = learningResources.filter(resource => {
    const skillNames = acquiredSkills.map(s => s.name.toLowerCase());
    return resource.skills.some(rs => 
      skillNames.some(sn => sn.includes(rs) || rs.includes(sn))
    );
  });

  return {
    careerPaths: careerPathsWithProgress,
    skills: dbSkills || [],
    acquiredSkills,
    resources: learningResources,
    relevantResources,
    successStories,
    studentData,
    isLoading: pathsLoading || skillsLoading || studentLoading || academicLoading,
  };
}
