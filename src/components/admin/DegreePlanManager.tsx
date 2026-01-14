import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { 
  Plus, Edit, Trash2, Save, X, BookOpen, GraduationCap, 
  ArrowUp, ArrowDown, GripVertical
} from 'lucide-react';
import { useLanguageStore } from '@/stores/languageStore';

interface StudyPlan {
  id: string;
  major_code: string;
  major_name: string;
  major_name_ar: string | null;
  total_semesters: number;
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

export function DegreePlanManager() {
  const { language } = useLanguageStore();
  const isRTL = language === 'ar';
  
  const [studyPlans, setStudyPlans] = useState<StudyPlan[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<StudyPlan | null>(null);
  const [planCourses, setPlanCourses] = useState<PlanCourse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCourseDialogOpen, setIsCourseDialogOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<PlanCourse | null>(null);
  const [availableCourses, setAvailableCourses] = useState<any[]>([]);

  const [courseForm, setCourseForm] = useState<PlanCourse>({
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

  useEffect(() => {
    fetchStudyPlans();
    fetchAvailableCourses();
  }, []);

  useEffect(() => {
    if (selectedPlan) {
      fetchPlanCourses(selectedPlan.id);
    }
  }, [selectedPlan]);

  const fetchStudyPlans = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('study_plans')
        .select('id, major_code, major_name, major_name_ar, total_semesters, is_active')
        .order('major_code');

      if (error) {
        console.error('Error fetching study plans:', error);
        throw error;
      }
      
      console.log('Fetched study plans:', data);
      setStudyPlans(data || []);
      
      if (data && data.length > 0 && !selectedPlan) {
        setSelectedPlan(data[0]);
      }
    } catch (error: any) {
      console.error('Error fetching study plans:', error);
      toast.error(
        error.message || (isRTL ? 'فشل في جلب الخطط الدراسية' : 'Failed to fetch study plans')
      );
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAvailableCourses = async () => {
    try {
      const { data, error } = await supabase
        .from('courses')
        .select('id, code, name, name_ar, credits')
        .eq('is_active', true)
        .order('code');

      if (error) throw error;
      setAvailableCourses(data || []);
    } catch (error: any) {
      console.error('Error fetching courses:', error);
    }
  };

  const fetchPlanCourses = async (planId: string) => {
    try {
      const { data, error } = await supabase
        .from('study_plan_courses')
        .select('*')
        .eq('study_plan_id', planId)
        .order('semester_number')
        .order('order_in_semester');

      if (error) throw error;
      setPlanCourses(data || []);
    } catch (error: any) {
      console.error('Error fetching plan courses:', error);
      toast.error(isRTL ? 'فشل في جلب مقررات الخطة' : 'Failed to fetch plan courses');
    }
  };

  const handleCourseSelect = (courseCode: string) => {
    const course = availableCourses.find(c => c.code === courseCode);
    if (course) {
      setCourseForm({
        ...courseForm,
        course_code: course.code,
        course_name: course.name || '',
        course_name_ar: course.name_ar || '',
        credits: course.credits || 3,
        course_id: course.id,
      });
    }
  };

  const handleSaveCourse = async () => {
    if (!selectedPlan || !courseForm.course_code) {
      toast.error(isRTL ? 'يرجى ملء جميع الحقول المطلوبة' : 'Please fill all required fields');
      return;
    }

    try {
      if (editingCourse && editingCourse.id) {
        // Update existing course
        const { error } = await supabase
          .from('study_plan_courses')
          .update({
            course_code: courseForm.course_code,
            course_name: courseForm.course_name,
            course_name_ar: courseForm.course_name_ar || null,
            semester_number: courseForm.semester_number,
            year_number: courseForm.year_number,
            credits: courseForm.credits,
            prerequisites: courseForm.prerequisites,
            is_core: courseForm.is_core,
            is_optional: courseForm.is_optional,
            difficulty_level: courseForm.difficulty_level,
            min_grade_required: courseForm.min_grade_required,
            order_in_semester: courseForm.order_in_semester,
            course_id: courseForm.course_id || null,
          })
          .eq('id', editingCourse.id);

        if (error) throw error;
        toast.success(isRTL ? 'تم تحديث المقرر بنجاح' : 'Course updated successfully');
      } else {
        // Create new course
        const { error } = await supabase
          .from('study_plan_courses')
          .insert({
            study_plan_id: selectedPlan.id,
            course_code: courseForm.course_code,
            course_name: courseForm.course_name,
            course_name_ar: courseForm.course_name_ar || null,
            semester_number: courseForm.semester_number,
            year_number: courseForm.year_number,
            credits: courseForm.credits,
            prerequisites: courseForm.prerequisites,
            is_core: courseForm.is_core,
            is_optional: courseForm.is_optional,
            difficulty_level: courseForm.difficulty_level,
            min_grade_required: courseForm.min_grade_required,
            order_in_semester: courseForm.order_in_semester,
            course_id: courseForm.course_id || null,
          });

        if (error) throw error;
        toast.success(isRTL ? 'تم إضافة المقرر بنجاح' : 'Course added successfully');
      }

      setIsCourseDialogOpen(false);
      resetCourseForm();
      fetchPlanCourses(selectedPlan.id);
    } catch (error: any) {
      console.error('Error saving course:', error);
      toast.error(error.message || (isRTL ? 'فشل في حفظ المقرر' : 'Failed to save course'));
    }
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (!confirm(isRTL ? 'هل أنت متأكد من حذف هذا المقرر؟' : 'Are you sure you want to delete this course?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('study_plan_courses')
        .delete()
        .eq('id', courseId);

      if (error) throw error;
      toast.success(isRTL ? 'تم حذف المقرر بنجاح' : 'Course deleted successfully');
      if (selectedPlan) {
        fetchPlanCourses(selectedPlan.id);
      }
    } catch (error: any) {
      console.error('Error deleting course:', error);
      toast.error(error.message || (isRTL ? 'فشل في حذف المقرر' : 'Failed to delete course'));
    }
  };

  const handleEditCourse = (course: PlanCourse) => {
    setEditingCourse(course);
    setCourseForm({
      ...course,
      prerequisites: course.prerequisites || [],
    });
    setIsCourseDialogOpen(true);
  };

  const resetCourseForm = () => {
    setCourseForm({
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
    setEditingCourse(null);
  };

  const getCoursesBySemester = (semester: number) => {
    return planCourses
      .filter(c => c.semester_number === semester)
      .sort((a, b) => (a.order_in_semester || 0) - (b.order_in_semester || 0));
  };

  if (isLoading) {
    return <div className="p-4">{isRTL ? 'جاري التحميل...' : 'Loading...'}</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">
            {isRTL ? 'إدارة الخطط الدراسية التفصيلية' : 'Degree Plan Manager'}
          </h2>
          <p className="text-muted-foreground">
            {isRTL 
              ? 'إدارة المقررات لكل فصل دراسي في الخطة الدراسية' 
              : 'Manage courses for each semester in the degree plan'}
          </p>
        </div>
      </div>

      {/* Plan Selector */}
      <Card>
        <CardHeader>
          <CardTitle>{isRTL ? 'اختر الخطة الدراسية' : 'Select Study Plan'}</CardTitle>
        </CardHeader>
        <CardContent>
          {studyPlans.length === 0 ? (
            <div className="text-center py-4 text-muted-foreground">
              {isRTL ? 'لا توجد خطط دراسية متاحة' : 'No study plans available'}
            </div>
          ) : (
            <Select
              value={selectedPlan?.id || ''}
              onValueChange={(value) => {
                const plan = studyPlans.find(p => p.id === value);
                setSelectedPlan(plan || null);
              }}
              disabled={studyPlans.length === 0}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder={isRTL ? 'اختر خطة دراسية' : 'Select a study plan'} />
              </SelectTrigger>
              <SelectContent>
                {studyPlans.map((plan) => (
                  <SelectItem key={plan.id} value={plan.id}>
                    {plan.major_code} - {plan.major_name_ar || plan.major_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </CardContent>
      </Card>

      {selectedPlan && (
        <>
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>
                    {selectedPlan.major_code} - {selectedPlan.major_name_ar || selectedPlan.major_name}
                  </CardTitle>
                  <CardDescription>
                    {isRTL ? `${selectedPlan.total_semesters} فصل دراسي` : `${selectedPlan.total_semesters} semesters`}
                  </CardDescription>
                </div>
                <Dialog open={isCourseDialogOpen} onOpenChange={(open) => {
                  setIsCourseDialogOpen(open);
                  if (!open) resetCourseForm();
                }}>
                  <DialogTrigger asChild>
                    <Button>
                      <Plus className="h-4 w-4 mr-2" />
                      {isRTL ? 'إضافة مقرر' : 'Add Course'}
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>
                        {editingCourse 
                          ? (isRTL ? 'تعديل المقرر' : 'Edit Course')
                          : (isRTL ? 'إضافة مقرر جديد' : 'Add New Course')}
                      </DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>{isRTL ? 'اختر المقرر' : 'Select Course'}</Label>
                          <Select
                            value={courseForm.course_code}
                            onValueChange={handleCourseSelect}
                          >
                            <SelectTrigger>
                              <SelectValue placeholder={isRTL ? 'اختر مقرر...' : 'Select course...'} />
                            </SelectTrigger>
                            <SelectContent>
                              {availableCourses.map((course) => (
                                <SelectItem key={course.id} value={course.code}>
                                  {course.code} - {course.name_ar || course.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>{isRTL ? 'الفصل الدراسي' : 'Semester'}</Label>
                          <Input
                            type="number"
                            min="1"
                            max="10"
                            value={courseForm.semester_number}
                            onChange={(e) => {
                              const sem = parseInt(e.target.value) || 1;
                              setCourseForm({
                                ...courseForm,
                                semester_number: sem,
                                year_number: Math.ceil(sem / 2),
                              });
                            }}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>{isRTL ? 'الساعات المعتمدة' : 'Credits'}</Label>
                          <Input
                            type="number"
                            value={courseForm.credits}
                            onChange={(e) => setCourseForm({ ...courseForm, credits: parseInt(e.target.value) || 3 })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>{isRTL ? 'الحد الأدنى للدرجة' : 'Min Grade Required'}</Label>
                          <Input
                            type="number"
                            value={courseForm.min_grade_required}
                            onChange={(e) => setCourseForm({ ...courseForm, min_grade_required: parseInt(e.target.value) || 60 })}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>{isRTL ? 'مستوى الصعوبة' : 'Difficulty Level'}</Label>
                          <Select
                            value={courseForm.difficulty_level}
                            onValueChange={(value: any) => setCourseForm({ ...courseForm, difficulty_level: value })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="easy">{isRTL ? 'سهل' : 'Easy'}</SelectItem>
                              <SelectItem value="medium">{isRTL ? 'متوسط' : 'Medium'}</SelectItem>
                              <SelectItem value="hard">{isRTL ? 'صعب' : 'Hard'}</SelectItem>
                              <SelectItem value="very_hard">{isRTL ? 'صعب جداً' : 'Very Hard'}</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>{isRTL ? 'ترتيب في الفصل' : 'Order in Semester'}</Label>
                          <Input
                            type="number"
                            value={courseForm.order_in_semester}
                            onChange={(e) => setCourseForm({ ...courseForm, order_in_semester: parseInt(e.target.value) || 0 })}
                          />
                        </div>
                      </div>
                      <div className="flex items-center space-x-4">
                        <div className="flex items-center space-x-2">
                          <Switch
                            checked={courseForm.is_core}
                            onCheckedChange={(checked) => setCourseForm({ ...courseForm, is_core: checked })}
                          />
                          <Label>{isRTL ? 'مقرر أساسي' : 'Core Course'}</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Switch
                            checked={courseForm.is_optional}
                            onCheckedChange={(checked) => setCourseForm({ ...courseForm, is_optional: checked })}
                          />
                          <Label>{isRTL ? 'اختياري' : 'Optional'}</Label>
                        </div>
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsCourseDialogOpen(false)}>
                        {isRTL ? 'إلغاء' : 'Cancel'}
                      </Button>
                      <Button onClick={handleSaveCourse}>
                        {isRTL ? 'حفظ' : 'Save'}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="semester-1" className="w-full">
                <TabsList className="grid w-full grid-cols-5 lg:grid-cols-10">
                  {Array.from({ length: selectedPlan.total_semesters }, (_, i) => i + 1).map((sem) => (
                    <TabsTrigger key={sem} value={`semester-${sem}`}>
                      {isRTL ? `الفصل ${sem}` : `Sem ${sem}`}
                    </TabsTrigger>
                  ))}
                </TabsList>
                {Array.from({ length: selectedPlan.total_semesters }, (_, i) => i + 1).map((sem) => (
                  <TabsContent key={sem} value={`semester-${sem}`}>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{isRTL ? 'الترتيب' : 'Order'}</TableHead>
                          <TableHead>{isRTL ? 'رمز المقرر' : 'Code'}</TableHead>
                          <TableHead>{isRTL ? 'اسم المقرر' : 'Course Name'}</TableHead>
                          <TableHead>{isRTL ? 'الساعات' : 'Credits'}</TableHead>
                          <TableHead>{isRTL ? 'الصعوبة' : 'Difficulty'}</TableHead>
                          <TableHead>{isRTL ? 'النوع' : 'Type'}</TableHead>
                          <TableHead>{isRTL ? 'الإجراءات' : 'Actions'}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {getCoursesBySemester(sem).length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                              {isRTL ? 'لا توجد مقررات في هذا الفصل' : 'No courses in this semester'}
                            </TableCell>
                          </TableRow>
                        ) : (
                          getCoursesBySemester(sem).map((course) => (
                            <TableRow key={course.id}>
                              <TableCell>{course.order_in_semester || 0}</TableCell>
                              <TableCell className="font-mono">{course.course_code}</TableCell>
                              <TableCell>{course.course_name_ar || course.course_name}</TableCell>
                              <TableCell>{course.credits}</TableCell>
                              <TableCell>
                                <Badge variant="outline">
                                  {course.difficulty_level === 'easy' && (isRTL ? 'سهل' : 'Easy')}
                                  {course.difficulty_level === 'medium' && (isRTL ? 'متوسط' : 'Medium')}
                                  {course.difficulty_level === 'hard' && (isRTL ? 'صعب' : 'Hard')}
                                  {course.difficulty_level === 'very_hard' && (isRTL ? 'صعب جداً' : 'Very Hard')}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <Badge variant={course.is_core ? 'default' : 'secondary'}>
                                  {course.is_core ? (isRTL ? 'أساسي' : 'Core') : (isRTL ? 'اختياري' : 'Optional')}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <div className="flex gap-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => handleEditCourse(course)}
                                  >
                                    <Edit className="h-4 w-4" />
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => course.id && handleDeleteCourse(course.id)}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </TabsContent>
                ))}
              </Tabs>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
