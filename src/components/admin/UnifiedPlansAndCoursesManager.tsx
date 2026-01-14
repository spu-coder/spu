import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { 
  Upload, FileText, BookOpen, GraduationCap, Settings, 
  RefreshCw, Eye, Edit, Trash2, Plus, CheckCircle, 
  AlertCircle, Loader2, FileSpreadsheet, FileJson, 
  FileCode, Image as ImageIcon, Sparkles, Wand2
} from 'lucide-react';
import { useLanguageStore } from '@/stores/languageStore';

interface StudyPlan {
  id: string;
  major_code: string;
  major_name: string;
  major_name_ar: string | null;
  description: string | null;
  description_ar: string | null;
  total_semesters: number;
  total_credits: number | null;
  plan_data: any;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface Course {
  id: string;
  code: string;
  name: string;
  name_ar: string | null;
  department: string;
  credits: number;
  year_level: number | null;
  semester: string | null;
  hours_theory: number;
  hours_lab: number;
  description: string | null;
  description_ar: string | null;
  is_active: boolean;
}

interface PlanCourse {
  id?: string;
  course_code: string;
  course_name: string;
  course_name_ar?: string;
  semester_number: number;
  year_number: number;
  credits: number;
  prerequisites: string[];
  is_core: boolean;
  is_optional: boolean;
  difficulty_level: 'easy' | 'medium' | 'hard' | 'very_hard';
  min_grade_required: number;
  order_in_semester: number;
  course_id?: string;
}

interface AnalysisResult {
  plans: StudyPlan[];
  courses: Course[];
  planCourses: { [planId: string]: PlanCourse[] };
  stats: {
    plansFound: number;
    coursesFound: number;
    planCoursesFound: number;
    errors: string[];
  };
}

export function UnifiedPlansAndCoursesManager() {
  const { language, t } = useLanguageStore();
  const isRTL = language === 'ar';
  
  // State Management
  const [studyPlans, setStudyPlans] = useState<StudyPlan[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<StudyPlan | null>(null);
  const [planCourses, setPlanCourses] = useState<PlanCourse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  // Search and Filters
  const [planSearchQuery, setPlanSearchQuery] = useState('');
  const [courseSearchQuery, setCourseSearchQuery] = useState('');
  const [planCourseSearchQuery, setPlanCourseSearchQuery] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedSemester, setSelectedSemester] = useState<string>('all');
  
  // Statistics
  const [stats, setStats] = useState({
    totalPlans: 0,
    activePlans: 0,
    totalCourses: 0,
    activeCourses: 0,
    totalPlanCourses: 0,
  });
  
  // File Upload
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [customPrompt, setCustomPrompt] = useState('');
  const [useOCR, setUseOCR] = useState(true);
  const [autoUpdate, setAutoUpdate] = useState(true);
  
  // Dialogs
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [isPlanDialogOpen, setIsPlanDialogOpen] = useState(false);
  const [isCourseDialogOpen, setIsCourseDialogOpen] = useState(false);
  const [isPlanCourseDialogOpen, setIsPlanCourseDialogOpen] = useState(false);
  
  // Forms
  const [planForm, setPlanForm] = useState({
    major_code: '',
    major_name: '',
    major_name_ar: '',
    description: '',
    description_ar: '',
    total_semesters: 10,
    total_credits: 180,
    is_active: true,
  });
  
  const [courseForm, setCourseForm] = useState({
    code: '',
    name: '',
    name_ar: '',
    department: '',
    credits: 3,
    year_level: 1,
    semester: '',
    hours_theory: 2,
    hours_lab: 0,
    description: '',
    description_ar: '',
    is_active: true,
  });
  
  const [planCourseForm, setPlanCourseForm] = useState<PlanCourse>({
    course_code: '',
    course_name: '',
    course_name_ar: '',
    semester_number: 1,
    year_number: 1,
    credits: 3,
    prerequisites: [],
    is_core: true,
    is_optional: false,
    difficulty_level: 'medium',
    min_grade_required: 60,
    order_in_semester: 0,
  });
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  useEffect(() => {
    fetchAllData();
  }, []);
  
  useEffect(() => {
    if (selectedPlan) {
      fetchPlanCourses(selectedPlan.id);
    }
  }, [selectedPlan]);
  
  const fetchAllData = async () => {
    setIsLoading(true);
    try {
      await Promise.all([fetchStudyPlans(), fetchCourses()]);
      updateStats();
    } finally {
      setIsLoading(false);
    }
  };
  
  const updateStats = () => {
    setStats({
      totalPlans: studyPlans.length,
      activePlans: studyPlans.filter(p => p.is_active).length,
      totalCourses: courses.length,
      activeCourses: courses.filter(c => c.is_active).length,
      totalPlanCourses: planCourses.length,
    });
  };
  
  useEffect(() => {
    updateStats();
  }, [studyPlans, courses, planCourses]);
  
  const fetchStudyPlans = async () => {
    try {
      const { data, error } = await (supabase
        .from('study_plans' as any)
        .select('*')
        .order('major_code') as any);
      
      if (error) throw error;
      setStudyPlans((data || []) as StudyPlan[]);
    } catch (error: any) {
      console.error('Error fetching study plans:', error);
      toast.error(t('فشل في جلب الخطط الدراسية', 'Failed to fetch study plans'));
    }
  };
  
  const fetchCourses = async () => {
    try {
      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .order('code');
      
      if (error) throw error;
      setCourses(data || []);
    } catch (error: any) {
      console.error('Error fetching courses:', error);
      toast.error(t('فشل في جلب المقررات', 'Failed to fetch courses'));
    }
  };
  
  const fetchPlanCourses = async (planId: string) => {
    try {
      const { data, error } = await (supabase
        .from('study_plan_courses' as any)
        .select('*')
        .eq('study_plan_id', planId)
        .order('year_number')
        .order('semester_number')
        .order('order_in_semester') as any);
      
      if (error) throw error;
      setPlanCourses((data || []) as PlanCourse[]);
    } catch (error: any) {
      console.error('Error fetching plan courses:', error);
      toast.error(t('فشل في جلب مقررات الخطة', 'Failed to fetch plan courses'));
    }
  };
  
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setUploadFile(e.target.files[0]);
    }
  };
  
  const analyzeFile = async () => {
    if (!uploadFile) {
      toast.error(t('الرجاء اختيار ملف', 'Please select a file'));
      return;
    }
    
    setIsAnalyzing(true);
    setAnalysisProgress(0);
    
    try {
      const formData = new FormData();
      formData.append('file', uploadFile);
      formData.append('useOCR', String(useOCR));
      formData.append('autoUpdate', String(autoUpdate));
      if (customPrompt) {
        formData.append('customPrompt', customPrompt);
      }
      
      setAnalysisProgress(20);
      
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Not authenticated');
      }
      
      setAnalysisProgress(40);
      
      const response = await supabase.functions.invoke('unified-plans-courses-analyzer', {
        body: formData,
      });
      
      setAnalysisProgress(80);
      
      if (response.error) {
        throw new Error(response.error.message);
      }
      
      const result = response.data as AnalysisResult;
      setAnalysisResult(result);
      setAnalysisProgress(100);
      
      toast.success(
        t(
          `تم تحليل الملف بنجاح: ${result.stats.plansFound} خطة، ${result.stats.coursesFound} مقرر`,
          `File analyzed successfully: ${result.stats.plansFound} plans, ${result.stats.coursesFound} courses`
        )
      );
      
      if (autoUpdate) {
        await applyAnalysisResult(result);
      }
      
      setIsUploadDialogOpen(false);
      setUploadFile(null);
    } catch (error: any) {
      console.error('Error analyzing file:', error);
      toast.error(
        t('فشل في تحليل الملف', 'Failed to analyze file') + ': ' + error.message
      );
    } finally {
      setIsAnalyzing(false);
      setTimeout(() => setAnalysisProgress(0), 2000);
    }
  };
  
  const applyAnalysisResult = async (result: AnalysisResult) => {
    try {
      // Update or create study plans
      for (const plan of result.plans) {
        const { data: existing } = await (supabase
          .from('study_plans' as any)
          .select('id')
          .eq('major_code', plan.major_code)
          .maybeSingle() as any);
        
        if (existing) {
          await (supabase
            .from('study_plans' as any)
            .update(plan)
            .eq('id', existing.id) as any);
        } else {
          await (supabase
            .from('study_plans' as any)
            .insert(plan) as any);
        }
      }
      
      // Update or create courses
      for (const course of result.courses) {
        const { data: existing } = await supabase
          .from('courses')
          .select('id')
          .eq('code', course.code)
          .maybeSingle();
        
        if (existing) {
          await supabase
            .from('courses')
            .update(course)
            .eq('id', existing.id);
        } else {
          await supabase
            .from('courses')
            .insert(course);
        }
      }
      
      // Update plan courses
      for (const [planId, courses] of Object.entries(result.planCourses)) {
        // Get actual plan ID from major_code
        const { data: plan } = await (supabase
          .from('study_plans' as any)
          .select('id')
          .eq('major_code', planId)
          .maybeSingle() as any);
        
        if (plan) {
          // Delete existing plan courses
          await (supabase
            .from('study_plan_courses' as any)
            .delete()
            .eq('study_plan_id', plan.id) as any);
          
          // Insert new plan courses
          const coursesWithPlanId = courses.map(c => ({
            ...c,
            study_plan_id: plan.id,
          }));
          
          await (supabase
            .from('study_plan_courses' as any)
            .insert(coursesWithPlanId) as any);
        }
      }
      
      toast.success(t('تم تطبيق التحديثات بنجاح', 'Updates applied successfully'));
      await fetchAllData();
    } catch (error: any) {
      console.error('Error applying analysis result:', error);
      toast.error(t('فشل في تطبيق التحديثات', 'Failed to apply updates'));
    }
  };
  
  const handleSavePlan = async () => {
    try {
      if (!planForm.major_code || !planForm.major_name) {
        toast.error(t('يرجى ملء جميع الحقول المطلوبة', 'Please fill all required fields'));
        return;
      }
      
      const planData = {
        ...planForm,
        plan_data: {},
      };
      
      const { data: existing } = await (supabase
        .from('study_plans' as any)
        .select('id')
        .eq('major_code', planForm.major_code)
        .maybeSingle() as any);
      
      if (existing) {
        await (supabase
          .from('study_plans' as any)
          .update(planData)
          .eq('id', existing.id) as any);
        toast.success(t('تم تحديث الخطة بنجاح', 'Plan updated successfully'));
      } else {
        await (supabase
          .from('study_plans' as any)
          .insert(planData) as any);
        toast.success(t('تم إضافة الخطة بنجاح', 'Plan added successfully'));
      }
      
      setIsPlanDialogOpen(false);
      setPlanForm({
        major_code: '',
        major_name: '',
        major_name_ar: '',
        description: '',
        description_ar: '',
        total_semesters: 10,
        total_credits: 180,
        is_active: true,
      });
      await fetchStudyPlans();
    } catch (error: any) {
      console.error('Error saving plan:', error);
      toast.error(t('فشل في حفظ الخطة', 'Failed to save plan'));
    }
  };
  
  const handleSaveCourse = async () => {
    try {
      if (!courseForm.code || !courseForm.name || !courseForm.department) {
        toast.error(t('يرجى ملء جميع الحقول المطلوبة', 'Please fill all required fields'));
        return;
      }
      
      const { data: existing } = await supabase
        .from('courses')
        .select('id')
        .eq('code', courseForm.code)
        .maybeSingle();
      
      if (existing) {
        await supabase
          .from('courses')
          .update(courseForm)
          .eq('id', existing.id);
        toast.success(t('تم تحديث المقرر بنجاح', 'Course updated successfully'));
      } else {
        await supabase
          .from('courses')
          .insert(courseForm);
        toast.success(t('تم إضافة المقرر بنجاح', 'Course added successfully'));
      }
      
      setIsCourseDialogOpen(false);
      setCourseForm({
        code: '',
        name: '',
        name_ar: '',
        department: '',
        credits: 3,
        year_level: 1,
        semester: '',
        hours_theory: 2,
        hours_lab: 0,
        description: '',
        description_ar: '',
        is_active: true,
      });
      await fetchCourses();
    } catch (error: any) {
      console.error('Error saving course:', error);
      toast.error(t('فشل في حفظ المقرر', 'Failed to save course'));
    }
  };
  
  const handleSavePlanCourse = async () => {
    if (!selectedPlan) {
      toast.error(t('الرجاء اختيار خطة دراسية', 'Please select a study plan'));
      return;
    }
    
    try {
      const planCourseData = {
        ...planCourseForm,
        study_plan_id: selectedPlan.id,
      };
      
      if (planCourseForm.id) {
        await (supabase
          .from('study_plan_courses' as any)
          .update(planCourseData)
          .eq('id', planCourseForm.id) as any);
        toast.success(t('تم تحديث مقرر الخطة بنجاح', 'Plan course updated successfully'));
      } else {
        await (supabase
          .from('study_plan_courses' as any)
          .insert(planCourseData) as any);
        toast.success(t('تم إضافة مقرر الخطة بنجاح', 'Plan course added successfully'));
      }
      
      setIsPlanCourseDialogOpen(false);
      setPlanCourseForm({
        course_code: '',
        course_name: '',
        course_name_ar: '',
        semester_number: 1,
        year_number: 1,
        credits: 3,
        prerequisites: [],
        is_core: true,
        is_optional: false,
        difficulty_level: 'medium',
        min_grade_required: 60,
        order_in_semester: 0,
      });
      await fetchPlanCourses(selectedPlan.id);
    } catch (error: any) {
      console.error('Error saving plan course:', error);
      toast.error(t('فشل في حفظ مقرر الخطة', 'Failed to save plan course'));
    }
  };
  
  const handleDeletePlan = async (id: string) => {
    if (!confirm(t('هل أنت متأكد من حذف هذه الخطة؟', 'Are you sure you want to delete this plan?'))) {
      return;
    }
    
    try {
      await (supabase
        .from('study_plans' as any)
        .delete()
        .eq('id', id) as any);
      toast.success(t('تم حذف الخطة بنجاح', 'Plan deleted successfully'));
      await fetchStudyPlans();
    } catch (error: any) {
      console.error('Error deleting plan:', error);
      toast.error(t('فشل في حذف الخطة', 'Failed to delete plan'));
    }
  };
  
  const handleDeleteCourse = async (id: string) => {
    if (!confirm(t('هل أنت متأكد من حذف هذا المقرر؟', 'Are you sure you want to delete this course?'))) {
      return;
    }
    
    try {
      await supabase
        .from('courses')
        .delete()
        .eq('id', id);
      toast.success(t('تم حذف المقرر بنجاح', 'Course deleted successfully'));
      await fetchCourses();
    } catch (error: any) {
      console.error('Error deleting course:', error);
      toast.error(t('فشل في حذف المقرر', 'Failed to delete course'));
    }
  };
  
  const handleEditPlan = (plan: StudyPlan) => {
    setPlanForm({
      major_code: plan.major_code,
      major_name: plan.major_name,
      major_name_ar: plan.major_name_ar || '',
      description: plan.description || '',
      description_ar: plan.description_ar || '',
      total_semesters: plan.total_semesters,
      total_credits: plan.total_credits || 180,
      is_active: plan.is_active,
    });
    setIsPlanDialogOpen(true);
  };
  
  const handleEditCourse = (course: Course) => {
    setCourseForm({
      code: course.code,
      name: course.name,
      name_ar: course.name_ar || '',
      department: course.department,
      credits: course.credits,
      year_level: course.year_level || 1,
      semester: course.semester || '',
      hours_theory: course.hours_theory,
      hours_lab: course.hours_lab,
      description: course.description || '',
      description_ar: course.description_ar || '',
      is_active: course.is_active,
    });
    setIsCourseDialogOpen(true);
  };
  
  const handleEditPlanCourse = (planCourse: PlanCourse) => {
    setPlanCourseForm(planCourse);
    setIsPlanCourseDialogOpen(true);
  };
  
  const getFileIcon = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'doc':
      case 'docx':
        return <FileText className="w-5 h-5" />;
      case 'xls':
      case 'xlsx':
        return <FileSpreadsheet className="w-5 h-5" />;
      case 'json':
        return <FileJson className="w-5 h-5" />;
      case 'md':
        return <FileCode className="w-5 h-5" />;
      case 'pdf':
      case 'png':
      case 'jpg':
      case 'jpeg':
        return <ImageIcon className="w-5 h-5" />;
      default:
        return <FileText className="w-5 h-5" />;
    }
  };
  
  // Filter functions
  const filteredPlans = studyPlans.filter(plan => {
    if (planSearchQuery) {
      const query = planSearchQuery.toLowerCase();
      return (
        plan.major_code.toLowerCase().includes(query) ||
        plan.major_name.toLowerCase().includes(query) ||
        (plan.major_name_ar && plan.major_name_ar.toLowerCase().includes(query))
      );
    }
    return true;
  });
  
  const filteredCourses = courses.filter(course => {
    if (courseSearchQuery) {
      const query = courseSearchQuery.toLowerCase();
      if (
        !course.code.toLowerCase().includes(query) &&
        !course.name.toLowerCase().includes(query) &&
        !(course.name_ar && course.name_ar.toLowerCase().includes(query))
      ) {
        return false;
      }
    }
    if (selectedDepartment !== 'all' && course.department !== selectedDepartment) {
      return false;
    }
    return true;
  });
  
  const filteredPlanCourses = planCourses.filter(pc => {
    if (planCourseSearchQuery) {
      const query = planCourseSearchQuery.toLowerCase();
      if (
        !pc.course_code.toLowerCase().includes(query) &&
        !pc.course_name.toLowerCase().includes(query) &&
        !(pc.course_name_ar && pc.course_name_ar.toLowerCase().includes(query))
      ) {
        return false;
      }
    }
    if (selectedYear !== 'all' && pc.year_number.toString() !== selectedYear) {
      return false;
    }
    if (selectedSemester !== 'all' && pc.semester_number.toString() !== selectedSemester) {
      return false;
    }
    return true;
  });
  
  const departments = Array.from(new Set(courses.map(c => c.department))).sort();
  
  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="w-8 h-8 animate-spin" />
      </div>
    );
  }
  
  return (
    <div className="space-y-6">
      {/* Header with Upload Button */}
      <Card>
        <CardHeader>
          <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
            <div>
              <CardTitle className="flex items-center gap-2">
                <GraduationCap className="w-6 h-6" />
                {t('إدارة الخطط الدراسية والمقررات', 'Study Plans & Courses Management')}
              </CardTitle>
              <CardDescription className="mt-2">
                {t(
                  'واجهة موحدة لإدارة الخطط الدراسية والمقررات مع تحليل تلقائي للملفات',
                  'Unified interface for managing study plans and courses with automatic file analysis'
                )}
              </CardDescription>
            </div>
            <Button
              onClick={() => setIsUploadDialogOpen(true)}
              className="flex items-center gap-2"
            >
              <Upload className="w-4 h-4" />
              {t('تحليل ملف', 'Analyze File')}
            </Button>
          </div>
        </CardHeader>
      </Card>
      
      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{t('إجمالي الخطط', 'Total Plans')}</p>
                <p className="text-2xl font-bold">{stats.totalPlans}</p>
              </div>
              <GraduationCap className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{t('الخطط النشطة', 'Active Plans')}</p>
                <p className="text-2xl font-bold">{stats.activePlans}</p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{t('إجمالي المقررات', 'Total Courses')}</p>
                <p className="text-2xl font-bold">{stats.totalCourses}</p>
              </div>
              <BookOpen className="w-8 h-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{t('المقررات النشطة', 'Active Courses')}</p>
                <p className="text-2xl font-bold">{stats.activeCourses}</p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{t('مقررات الخطط', 'Plan Courses')}</p>
                <p className="text-2xl font-bold">{stats.totalPlanCourses}</p>
              </div>
              <Settings className="w-8 h-8 text-orange-500" />
            </div>
          </CardContent>
        </Card>
      </div>
      
      {/* Analysis Results */}
      {analysisResult && (
        <Alert>
          <CheckCircle className="w-4 h-4" />
          <AlertDescription>
            <div className="space-y-2">
              <p>
                {t('تم العثور على:', 'Found:')} {analysisResult.stats.plansFound} {t('خطة', 'plans')}, {' '}
                {analysisResult.stats.coursesFound} {t('مقرر', 'courses')}, {' '}
                {analysisResult.stats.planCoursesFound} {t('مقرر في الخطط', 'plan courses')}
              </p>
              {analysisResult.stats.errors.length > 0 && (
                <div className="mt-2">
                  <p className="text-sm font-semibold text-red-500">{t('أخطاء:', 'Errors:')}</p>
                  <ul className="list-disc list-inside text-sm text-red-400">
                    {analysisResult.stats.errors.map((error, idx) => (
                      <li key={idx}>{error}</li>
                    ))}
                  </ul>
                </div>
              )}
              {!autoUpdate && (
                <Button
                  size="sm"
                  onClick={() => applyAnalysisResult(analysisResult)}
                  className="mt-2"
                >
                  {t('تطبيق التحديثات', 'Apply Updates')}
                </Button>
              )}
            </div>
          </AlertDescription>
        </Alert>
      )}
      
      {/* Main Tabs */}
      <Tabs defaultValue="plans" className="space-y-4">
        <TabsList>
          <TabsTrigger value="plans">
            <GraduationCap className="w-4 h-4 mr-2" />
            {t('الخطط الدراسية', 'Study Plans')}
          </TabsTrigger>
          <TabsTrigger value="courses">
            <BookOpen className="w-4 h-4 mr-2" />
            {t('المقررات', 'Courses')}
          </TabsTrigger>
          <TabsTrigger value="plan-courses">
            <Settings className="w-4 h-4 mr-2" />
            {t('مقررات الخطة', 'Plan Courses')}
          </TabsTrigger>
        </TabsList>
        
        {/* Study Plans Tab */}
        <TabsContent value="plans" className="space-y-4">
          <Card>
            <CardHeader>
              <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                <CardTitle>{t('الخطط الدراسية', 'Study Plans')}</CardTitle>
                <div className="flex items-center gap-2">
                  <Input
                    placeholder={t('بحث...', 'Search...')}
                    value={planSearchQuery}
                    onChange={(e) => setPlanSearchQuery(e.target.value)}
                    className="w-64"
                  />
                  <Button
                    onClick={() => {
                      setPlanForm({
                        major_code: '',
                        major_name: '',
                        major_name_ar: '',
                        description: '',
                        description_ar: '',
                        total_semesters: 10,
                        total_credits: 180,
                        is_active: true,
                      });
                      setIsPlanDialogOpen(true);
                    }}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    {t('إضافة خطة', 'Add Plan')}
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('رمز التخصص', 'Major Code')}</TableHead>
                      <TableHead>{t('اسم التخصص', 'Major Name')}</TableHead>
                      <TableHead>{t('الفصول', 'Semesters')}</TableHead>
                      <TableHead>{t('الساعات', 'Credits')}</TableHead>
                      <TableHead>{t('الحالة', 'Status')}</TableHead>
                      <TableHead>{t('الإجراءات', 'Actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPlans.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                          {t('لا توجد خطط دراسية', 'No study plans found')}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredPlans.map((plan) => (
                      <TableRow key={plan.id}>
                        <TableCell>{plan.major_code}</TableCell>
                        <TableCell>
                          {isRTL && plan.major_name_ar ? plan.major_name_ar : plan.major_name}
                        </TableCell>
                        <TableCell>{plan.total_semesters}</TableCell>
                        <TableCell>{plan.total_credits || '-'}</TableCell>
                        <TableCell>
                          <Badge variant={plan.is_active ? 'default' : 'secondary'}>
                            {plan.is_active ? t('نشط', 'Active') : t('غير نشط', 'Inactive')}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedPlan(plan);
                                // Switch to plan-courses tab
                                const tab = document.querySelector('[value="plan-courses"]') as HTMLElement;
                                if (tab) tab.click();
                              }}
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEditPlan(plan)}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeletePlan(plan.id)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Courses Tab */}
        <TabsContent value="courses" className="space-y-4">
          <Card>
            <CardHeader>
              <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                <CardTitle>{t('المقررات', 'Courses')}</CardTitle>
                <div className="flex items-center gap-2">
                  <Input
                    placeholder={t('بحث...', 'Search...')}
                    value={courseSearchQuery}
                    onChange={(e) => setCourseSearchQuery(e.target.value)}
                    className="w-64"
                  />
                  <Select value={selectedDepartment} onValueChange={setSelectedDepartment}>
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder={t('جميع الأقسام', 'All Departments')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t('جميع الأقسام', 'All Departments')}</SelectItem>
                      {departments.map(dept => (
                        <SelectItem key={dept} value={dept}>{dept}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={() => {
                      setCourseForm({
                        code: '',
                        name: '',
                        name_ar: '',
                        department: '',
                        credits: 3,
                        year_level: 1,
                        semester: '',
                        hours_theory: 2,
                        hours_lab: 0,
                        description: '',
                        description_ar: '',
                        is_active: true,
                      });
                      setIsCourseDialogOpen(true);
                    }}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    {t('إضافة مقرر', 'Add Course')}
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('رمز المقرر', 'Code')}</TableHead>
                      <TableHead>{t('اسم المقرر', 'Name')}</TableHead>
                      <TableHead>{t('القسم', 'Department')}</TableHead>
                      <TableHead>{t('الساعات', 'Credits')}</TableHead>
                      <TableHead>{t('الحالة', 'Status')}</TableHead>
                      <TableHead>{t('الإجراءات', 'Actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredCourses.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                          {t('لا توجد مقررات', 'No courses found')}
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredCourses.map((course) => (
                      <TableRow key={course.id}>
                        <TableCell>{course.code}</TableCell>
                        <TableCell>
                          {isRTL && course.name_ar ? course.name_ar : course.name}
                        </TableCell>
                        <TableCell>{course.department}</TableCell>
                        <TableCell>{course.credits}</TableCell>
                        <TableCell>
                          <Badge variant={course.is_active ? 'default' : 'secondary'}>
                            {course.is_active ? t('نشط', 'Active') : t('غير نشط', 'Inactive')}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEditCourse(course)}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeleteCourse(course.id)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        {/* Plan Courses Tab */}
        <TabsContent value="plan-courses" className="space-y-4">
          {!selectedPlan ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                {t('الرجاء اختيار خطة دراسية لعرض مقرراتها', 'Please select a study plan to view its courses')}
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                    <div>
                      <CardTitle>
                        {t('مقررات خطة', 'Plan Courses')}: {isRTL && selectedPlan.major_name_ar ? selectedPlan.major_name_ar : selectedPlan.major_name}
                      </CardTitle>
                      <CardDescription>
                        {selectedPlan.major_code}
                      </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        placeholder={t('بحث...', 'Search...')}
                        value={planCourseSearchQuery}
                        onChange={(e) => setPlanCourseSearchQuery(e.target.value)}
                        className="w-64"
                      />
                      <Select value={selectedYear} onValueChange={setSelectedYear}>
                        <SelectTrigger className="w-32">
                          <SelectValue placeholder={t('السنة', 'Year')} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">{t('الكل', 'All')}</SelectItem>
                          {[1, 2, 3, 4, 5].map(year => (
                            <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select value={selectedSemester} onValueChange={setSelectedSemester}>
                        <SelectTrigger className="w-32">
                          <SelectValue placeholder={t('الفصل', 'Semester')} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">{t('الكل', 'All')}</SelectItem>
                          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(sem => (
                            <SelectItem key={sem} value={sem.toString()}>{sem}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        onClick={() => {
                          setPlanCourseForm({
                            course_code: '',
                            course_name: '',
                            course_name_ar: '',
                            semester_number: 1,
                            year_number: 1,
                            credits: 3,
                            prerequisites: [],
                            is_core: true,
                            is_optional: false,
                            difficulty_level: 'medium',
                            min_grade_required: 60,
                            order_in_semester: 0,
                          });
                          setIsPlanCourseDialogOpen(true);
                        }}
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        {t('إضافة مقرر', 'Add Course')}
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t('رمز المقرر', 'Code')}</TableHead>
                          <TableHead>{t('اسم المقرر', 'Name')}</TableHead>
                          <TableHead>{t('السنة', 'Year')}</TableHead>
                          <TableHead>{t('الفصل', 'Semester')}</TableHead>
                          <TableHead>{t('الساعات', 'Credits')}</TableHead>
                          <TableHead>{t('النوع', 'Type')}</TableHead>
                          <TableHead>{t('الإجراءات', 'Actions')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredPlanCourses.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                              {t('لا توجد مقررات', 'No courses found')}
                            </TableCell>
                          </TableRow>
                        ) : (
                          filteredPlanCourses.map((pc) => (
                          <TableRow key={pc.id}>
                            <TableCell>{pc.course_code}</TableCell>
                            <TableCell>
                              {isRTL && pc.course_name_ar ? pc.course_name_ar : pc.course_name}
                            </TableCell>
                            <TableCell>{pc.year_number}</TableCell>
                            <TableCell>{pc.semester_number}</TableCell>
                            <TableCell>{pc.credits}</TableCell>
                            <TableCell>
                              <Badge variant={pc.is_core ? 'default' : 'secondary'}>
                                {pc.is_core ? t('إجباري', 'Core') : t('اختياري', 'Optional')}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleEditPlanCourse(pc)}
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={async () => {
                                    if (!confirm(t('هل أنت متأكد من الحذف؟', 'Are you sure?'))) return;
                                    await (supabase
                                      .from('study_plan_courses' as any)
                                      .delete()
                                      .eq('id', pc.id) as any);
                                    await fetchPlanCourses(selectedPlan.id);
                                  }}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>
      </Tabs>
      
      {/* Upload Dialog */}
      <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="w-5 h-5" />
              {t('تحليل ملف شامل', 'Comprehensive File Analysis')}
            </DialogTitle>
            <DialogDescription>
              {t(
                'قم برفع ملف (Word, Markdown, Excel, JSON, PDF) لتحليل الخطط والمقررات تلقائياً',
                'Upload a file (Word, Markdown, Excel, JSON, PDF) to automatically analyze plans and courses'
              )}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label>{t('اختر الملف', 'Select File')}</Label>
              <div className="mt-2">
                <Input
                  ref={fileInputRef}
                  type="file"
                  accept=".doc,.docx,.md,.xls,.xlsx,.json,.pdf,.png,.jpg,.jpeg"
                  onChange={handleFileSelect}
                />
                {uploadFile && (
                  <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                    {getFileIcon(uploadFile.name)}
                    <span>{uploadFile.name}</span>
                    <span className="text-xs">({(uploadFile.size / 1024).toFixed(2)} KB)</span>
                  </div>
                )}
              </div>
            </div>
            
            <div className="flex items-center space-x-2">
              <Switch
                id="useOCR"
                checked={useOCR}
                onCheckedChange={setUseOCR}
              />
              <Label htmlFor="useOCR" className="cursor-pointer">
                {t('استخدام OCR للملفات المصورة', 'Use OCR for image files')}
              </Label>
            </div>
            
            <div className="flex items-center space-x-2">
              <Switch
                id="autoUpdate"
                checked={autoUpdate}
                onCheckedChange={setAutoUpdate}
              />
              <Label htmlFor="autoUpdate" className="cursor-pointer">
                {t('تحديث تلقائي بعد التحليل', 'Auto-update after analysis')}
              </Label>
            </div>
            
            <div>
              <Label>{t('برومبت مخصص (اختياري)', 'Custom Prompt (Optional)')}</Label>
              <Textarea
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder={t('أدخل تعليمات إضافية للتحليل...', 'Enter additional analysis instructions...')}
                rows={3}
              />
            </div>
            
            {isAnalyzing && (
              <div className="space-y-2">
                <Progress value={analysisProgress} />
                <p className="text-sm text-muted-foreground text-center">
                  {t('جاري التحليل...', 'Analyzing...')} {analysisProgress}%
                </p>
              </div>
            )}
          </div>
          
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsUploadDialogOpen(false)}
              disabled={isAnalyzing}
            >
              {t('إلغاء', 'Cancel')}
            </Button>
            <Button
              onClick={analyzeFile}
              disabled={!uploadFile || isAnalyzing}
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t('جاري التحليل...', 'Analyzing...')}
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4 mr-2" />
                  {t('بدء التحليل', 'Start Analysis')}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Plan Dialog */}
      <Dialog open={isPlanDialogOpen} onOpenChange={setIsPlanDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t('إضافة/تعديل خطة دراسية', 'Add/Edit Study Plan')}</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>{t('رمز التخصص', 'Major Code')} *</Label>
                <Input
                  value={planForm.major_code}
                  onChange={(e) => setPlanForm({ ...planForm, major_code: e.target.value })}
                />
              </div>
              <div>
                <Label>{t('اسم التخصص (EN)', 'Major Name (EN)')} *</Label>
                <Input
                  value={planForm.major_name}
                  onChange={(e) => setPlanForm({ ...planForm, major_name: e.target.value })}
                />
              </div>
            </div>
            
            <div>
              <Label>{t('اسم التخصص (AR)', 'Major Name (AR)')}</Label>
              <Input
                value={planForm.major_name_ar}
                onChange={(e) => setPlanForm({ ...planForm, major_name_ar: e.target.value })}
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>{t('عدد الفصول', 'Total Semesters')}</Label>
                <Input
                  type="number"
                  value={planForm.total_semesters}
                  onChange={(e) => setPlanForm({ ...planForm, total_semesters: parseInt(e.target.value) || 10 })}
                />
              </div>
              <div>
                <Label>{t('إجمالي الساعات', 'Total Credits')}</Label>
                <Input
                  type="number"
                  value={planForm.total_credits}
                  onChange={(e) => setPlanForm({ ...planForm, total_credits: parseInt(e.target.value) || 180 })}
                />
              </div>
            </div>
            
            <div>
              <Label>{t('الوصف (EN)', 'Description (EN)')}</Label>
              <Textarea
                value={planForm.description}
                onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                rows={3}
              />
            </div>
            
            <div>
              <Label>{t('الوصف (AR)', 'Description (AR)')}</Label>
              <Textarea
                value={planForm.description_ar}
                onChange={(e) => setPlanForm({ ...planForm, description_ar: e.target.value })}
                rows={3}
              />
            </div>
            
            <div className="flex items-center space-x-2">
              <Switch
                id="plan-active"
                checked={planForm.is_active}
                onCheckedChange={(checked) => setPlanForm({ ...planForm, is_active: checked })}
              />
              <Label htmlFor="plan-active" className="cursor-pointer">
                {t('نشط', 'Active')}
              </Label>
            </div>
          </div>
          
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsPlanDialogOpen(false)}
            >
              {t('إلغاء', 'Cancel')}
            </Button>
            <Button onClick={handleSavePlan}>
              {t('حفظ', 'Save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Course Dialog */}
      <Dialog open={isCourseDialogOpen} onOpenChange={setIsCourseDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('إضافة/تعديل مقرر', 'Add/Edit Course')}</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>{t('رمز المقرر', 'Course Code')} *</Label>
                <Input
                  value={courseForm.code}
                  onChange={(e) => setCourseForm({ ...courseForm, code: e.target.value.toUpperCase() })}
                  placeholder="AIFC.1.01"
                />
              </div>
              <div>
                <Label>{t('اسم المقرر (EN)', 'Course Name (EN)')} *</Label>
                <Input
                  value={courseForm.name}
                  onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })}
                />
              </div>
            </div>
            
            <div>
              <Label>{t('اسم المقرر (AR)', 'Course Name (AR)')}</Label>
              <Input
                value={courseForm.name_ar}
                onChange={(e) => setCourseForm({ ...courseForm, name_ar: e.target.value })}
              />
            </div>
            
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label>{t('القسم', 'Department')} *</Label>
                <Input
                  value={courseForm.department}
                  onChange={(e) => setCourseForm({ ...courseForm, department: e.target.value })}
                />
              </div>
              <div>
                <Label>{t('الساعات المعتمدة', 'Credits')}</Label>
                <Input
                  type="number"
                  value={courseForm.credits}
                  onChange={(e) => setCourseForm({ ...courseForm, credits: parseInt(e.target.value) || 3 })}
                />
              </div>
              <div>
                <Label>{t('السنة', 'Year Level')}</Label>
                <Input
                  type="number"
                  min="1"
                  max="5"
                  value={courseForm.year_level}
                  onChange={(e) => setCourseForm({ ...courseForm, year_level: parseInt(e.target.value) || 1 })}
                />
              </div>
            </div>
            
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label>{t('الفصل', 'Semester')}</Label>
                <Select
                  value={courseForm.semester}
                  onValueChange={(value) => setCourseForm({ ...courseForm, semester: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t('اختر الفصل', 'Select Semester')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fall">{t('خريف', 'Fall')}</SelectItem>
                    <SelectItem value="spring">{t('ربيع', 'Spring')}</SelectItem>
                    <SelectItem value="summer">{t('صيف', 'Summer')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t('ساعات نظرية', 'Theory Hours')}</Label>
                <Input
                  type="number"
                  value={courseForm.hours_theory}
                  onChange={(e) => setCourseForm({ ...courseForm, hours_theory: parseInt(e.target.value) || 2 })}
                />
              </div>
              <div>
                <Label>{t('ساعات عملية', 'Lab Hours')}</Label>
                <Input
                  type="number"
                  value={courseForm.hours_lab}
                  onChange={(e) => setCourseForm({ ...courseForm, hours_lab: parseInt(e.target.value) || 0 })}
                />
              </div>
            </div>
            
            <div>
              <Label>{t('الوصف (EN)', 'Description (EN)')}</Label>
              <Textarea
                value={courseForm.description}
                onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
                rows={3}
              />
            </div>
            
            <div>
              <Label>{t('الوصف (AR)', 'Description (AR)')}</Label>
              <Textarea
                value={courseForm.description_ar}
                onChange={(e) => setCourseForm({ ...courseForm, description_ar: e.target.value })}
                rows={3}
              />
            </div>
            
            <div className="flex items-center space-x-2">
              <Switch
                id="course-active"
                checked={courseForm.is_active}
                onCheckedChange={(checked) => setCourseForm({ ...courseForm, is_active: checked })}
              />
              <Label htmlFor="course-active" className="cursor-pointer">
                {t('نشط', 'Active')}
              </Label>
            </div>
          </div>
          
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsCourseDialogOpen(false)}
            >
              {t('إلغاء', 'Cancel')}
            </Button>
            <Button onClick={handleSaveCourse}>
              {t('حفظ', 'Save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Plan Course Dialog */}
      <Dialog open={isPlanCourseDialogOpen} onOpenChange={setIsPlanCourseDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('إضافة/تعديل مقرر في الخطة', 'Add/Edit Plan Course')}</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>{t('رمز المقرر', 'Course Code')} *</Label>
                <Input
                  value={planCourseForm.course_code}
                  onChange={(e) => setPlanCourseForm({ ...planCourseForm, course_code: e.target.value.toUpperCase() })}
                  placeholder="AIFC.1.01"
                />
              </div>
              <div>
                <Label>{t('اسم المقرر (EN)', 'Course Name (EN)')} *</Label>
                <Input
                  value={planCourseForm.course_name}
                  onChange={(e) => setPlanCourseForm({ ...planCourseForm, course_name: e.target.value })}
                />
              </div>
            </div>
            
            <div>
              <Label>{t('اسم المقرر (AR)', 'Course Name (AR)')}</Label>
              <Input
                value={planCourseForm.course_name_ar}
                onChange={(e) => setPlanCourseForm({ ...planCourseForm, course_name_ar: e.target.value })}
              />
            </div>
            
            <div className="grid grid-cols-4 gap-4">
              <div>
                <Label>{t('السنة', 'Year')}</Label>
                <Input
                  type="number"
                  min="1"
                  max="5"
                  value={planCourseForm.year_number}
                  onChange={(e) => setPlanCourseForm({ ...planCourseForm, year_number: parseInt(e.target.value) || 1 })}
                />
              </div>
              <div>
                <Label>{t('الفصل', 'Semester')}</Label>
                <Input
                  type="number"
                  min="1"
                  max="10"
                  value={planCourseForm.semester_number}
                  onChange={(e) => setPlanCourseForm({ ...planCourseForm, semester_number: parseInt(e.target.value) || 1 })}
                />
              </div>
              <div>
                <Label>{t('الساعات', 'Credits')}</Label>
                <Input
                  type="number"
                  value={planCourseForm.credits}
                  onChange={(e) => setPlanCourseForm({ ...planCourseForm, credits: parseInt(e.target.value) || 3 })}
                />
              </div>
              <div>
                <Label>{t('الترتيب في الفصل', 'Order in Semester')}</Label>
                <Input
                  type="number"
                  value={planCourseForm.order_in_semester}
                  onChange={(e) => setPlanCourseForm({ ...planCourseForm, order_in_semester: parseInt(e.target.value) || 0 })}
                />
              </div>
            </div>
            
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label>{t('مستوى الصعوبة', 'Difficulty Level')}</Label>
                <Select
                  value={planCourseForm.difficulty_level}
                  onValueChange={(value: 'easy' | 'medium' | 'hard' | 'very_hard') => 
                    setPlanCourseForm({ ...planCourseForm, difficulty_level: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="easy">{t('سهل', 'Easy')}</SelectItem>
                    <SelectItem value="medium">{t('متوسط', 'Medium')}</SelectItem>
                    <SelectItem value="hard">{t('صعب', 'Hard')}</SelectItem>
                    <SelectItem value="very_hard">{t('صعب جداً', 'Very Hard')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t('الحد الأدنى للدرجة', 'Min Grade Required')}</Label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={planCourseForm.min_grade_required}
                  onChange={(e) => setPlanCourseForm({ ...planCourseForm, min_grade_required: parseInt(e.target.value) || 60 })}
                />
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <Switch
                  id="is-core"
                  checked={planCourseForm.is_core}
                  onCheckedChange={(checked) => setPlanCourseForm({ ...planCourseForm, is_core: checked })}
                />
                <Label htmlFor="is-core" className="cursor-pointer">
                  {t('مقرر إجباري', 'Core Course')}
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Switch
                  id="is-optional"
                  checked={planCourseForm.is_optional}
                  onCheckedChange={(checked) => setPlanCourseForm({ ...planCourseForm, is_optional: checked })}
                />
                <Label htmlFor="is-optional" className="cursor-pointer">
                  {t('مقرر اختياري', 'Optional Course')}
                </Label>
              </div>
            </div>
            
            <div>
              <Label>{t('المتطلبات السابقة (رموز المقررات مفصولة بفواصل)', 'Prerequisites (course codes separated by commas)')}</Label>
              <Input
                value={planCourseForm.prerequisites.join(', ')}
                onChange={(e) => {
                  const prereqs = e.target.value
                    .split(',')
                    .map(p => p.trim().toUpperCase())
                    .filter(p => p);
                  setPlanCourseForm({ ...planCourseForm, prerequisites: prereqs });
                }}
                placeholder="AIFC.1.01, AIFC.1.02"
              />
            </div>
          </div>
          
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setIsPlanCourseDialogOpen(false)}
            >
              {t('إلغاء', 'Cancel')}
            </Button>
            <Button onClick={handleSavePlanCourse}>
              {t('حفظ', 'Save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}