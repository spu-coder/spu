import { useState, useEffect, useRef } from 'react';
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import { 
  Plus, Edit, Trash2, Upload, Download, CheckCircle, XCircle, 
  BookOpen, GraduationCap, AlertCircle, FileText, Loader2, Info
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

export function StudyPlansManagement() {
  const { language } = useLanguageStore();
  const isRTL = language === 'ar';
  
  const [studyPlans, setStudyPlans] = useState<StudyPlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<StudyPlan | null>(null);
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [isTxtUploadDialogOpen, setIsTxtUploadDialogOpen] = useState(false);
  const [jsonFile, setJsonFile] = useState<File | null>(null);
  const [regulationsFile, setRegulationsFile] = useState<File | null>(null);
  const [descriptionsFile, setDescriptionsFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStats, setUploadStats] = useState<any>(null);
  
  const regulationsFileInputRef = useRef<HTMLInputElement>(null);
  const descriptionsFileInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    major_code: '',
    major_name: '',
    major_name_ar: '',
    description: '',
    description_ar: '',
    total_semesters: 10,
    total_credits: 180,
    is_active: true,
    plan_year: 2025,
  });
  
  const [uploadFormData, setUploadFormData] = useState({
    major_code: '',
    plan_year: 2025,
  });

  useEffect(() => {
    fetchStudyPlans();
  }, []);

  const fetchStudyPlans = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('study_plans')
        .select('*')
        .order('major_code', { ascending: true })
        .order('valid_from_year', { ascending: false, nullsLast: true });

      if (error) throw error;
      setStudyPlans(data || []);
    } catch (error: any) {
      console.error('Error fetching study plans:', error);
      toast.error(isRTL ? 'فشل في جلب الخطط الدراسية' : 'Failed to fetch study plans');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async () => {
    try {
      if (!formData.major_code || !formData.major_name) {
        toast.error(isRTL ? 'يرجى ملء جميع الحقول المطلوبة' : 'Please fill all required fields');
        return;
      }

      if (editingPlan) {
        // Update existing plan
        const { error } = await supabase
          .from('study_plans')
          .update({
            major_code: formData.major_code,
            major_name: formData.major_name,
            major_name_ar: formData.major_name_ar || null,
            description: formData.description || null,
            description_ar: formData.description_ar || null,
            total_semesters: formData.total_semesters,
            total_credits: formData.total_credits || null,
            is_active: formData.is_active,
            updated_at: new Date().toISOString(),
          })
          .eq('id', editingPlan.id);

        if (error) throw error;
        toast.success(isRTL ? 'تم تحديث الخطة الدراسية بنجاح' : 'Study plan updated successfully');
      } else {
        // Create new plan - initially empty plan_data
        const { error } = await supabase
          .from('study_plans')
          .insert({
            major_code: formData.major_code,
            major_name: formData.major_name,
            major_name_ar: formData.major_name_ar || null,
            description: formData.description || null,
            description_ar: formData.description_ar || null,
            total_semesters: formData.total_semesters,
            total_credits: formData.total_credits || null,
            is_active: formData.is_active,
            plan_data: { semesters: [] },
          });

        if (error) throw error;
        toast.success(isRTL ? 'تم إنشاء الخطة الدراسية بنجاح' : 'Study plan created successfully');
      }

      setIsDialogOpen(false);
      resetForm();
      fetchStudyPlans();
    } catch (error: any) {
      console.error('Error saving study plan:', error);
      toast.error(error.message || (isRTL ? 'فشل في حفظ الخطة الدراسية' : 'Failed to save study plan'));
    }
  };

  const handleEdit = (plan: StudyPlan) => {
    setEditingPlan(plan);
    setFormData({
      major_code: plan.major_code,
      major_name: plan.major_name,
      major_name_ar: plan.major_name_ar || '',
      description: plan.description || '',
      description_ar: plan.description_ar || '',
      total_semesters: plan.total_semesters,
      total_credits: plan.total_credits || 180,
      is_active: plan.is_active,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm(isRTL ? 'هل أنت متأكد من حذف هذه الخطة الدراسية؟' : 'Are you sure you want to delete this study plan?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('study_plans')
        .delete()
        .eq('id', id);

      if (error) throw error;
      toast.success(isRTL ? 'تم حذف الخطة الدراسية بنجاح' : 'Study plan deleted successfully');
      fetchStudyPlans();
    } catch (error: any) {
      console.error('Error deleting study plan:', error);
      toast.error(error.message || (isRTL ? 'فشل في حذف الخطة الدراسية' : 'Failed to delete study plan'));
    }
  };

  const handleJsonUpload = async () => {
    if (!jsonFile) {
      toast.error(isRTL ? 'يرجى اختيار ملف JSON' : 'Please select a JSON file');
      return;
    }

    try {
      const text = await jsonFile.text();
      const planData = JSON.parse(text);

      // Validate JSON structure
      if (!planData.major || !planData.semesters || !Array.isArray(planData.semesters)) {
        throw new Error(isRTL ? 'هيكل ملف JSON غير صحيح' : 'Invalid JSON structure');
      }

      // Check if plan exists
      const majorCode = planData.major_code || extractMajorCode(planData.major);
      const { data: existingPlan } = await supabase
        .from('study_plans')
        .select('id')
        .eq('major_code', majorCode)
        .maybeSingle();

      if (existingPlan) {
        // Update existing plan
        const { error } = await supabase
          .from('study_plans')
          .update({
            major_code: majorCode,
            major_name: planData.major || '',
            major_name_ar: planData.major_arabic || planData.major_ar || null,
            description: planData.description || null,
            description_ar: planData.description || null,
            total_semesters: planData.total_semesters || planData.semesters.length,
            total_credits: calculateTotalCredits(planData.semesters),
            plan_data: {
              semesters: planData.semesters.map((sem: any, index: number) => ({
                semester: sem.semester || index + 1,
                year: sem.year || Math.ceil((sem.semester || index + 1) / 2),
                courses: sem.courses || [],
              })),
            },
            updated_at: new Date().toISOString(),
          })
          .eq('id', existingPlan.id);

        if (error) throw error;
        toast.success(isRTL ? 'تم تحديث الخطة الدراسية من ملف JSON' : 'Study plan updated from JSON file');
      } else {
        // Create new plan
        const { error } = await supabase
          .from('study_plans')
          .insert({
            major_code: majorCode,
            major_name: planData.major || '',
            major_name_ar: planData.major_arabic || planData.major_ar || null,
            description: planData.description || null,
            description_ar: planData.description || null,
            total_semesters: planData.total_semesters || planData.semesters.length,
            total_credits: calculateTotalCredits(planData.semesters),
            plan_data: {
              semesters: planData.semesters.map((sem: any, index: number) => ({
                semester: sem.semester || index + 1,
                year: sem.year || Math.ceil((sem.semester || index + 1) / 2),
                courses: sem.courses || [],
              })),
            },
            is_active: true,
          });

        if (error) throw error;
        toast.success(isRTL ? 'تم إنشاء الخطة الدراسية من ملف JSON' : 'Study plan created from JSON file');
      }

      setIsUploadDialogOpen(false);
      setJsonFile(null);
      fetchStudyPlans();
    } catch (error: any) {
      console.error('Error uploading JSON:', error);
      toast.error(error.message || (isRTL ? 'فشل في رفع ملف JSON' : 'Failed to upload JSON file'));
    }
  };

  const extractMajorCode = (majorName: string): string => {
    // Extract major code from name (e.g., "Artificial Intelligence & Data Science" -> "AI")
    const codes: Record<string, string> = {
      'Artificial Intelligence': 'AI',
      'Data Science': 'AI',
      'AI & Data Science': 'AI',
      'Information Systems': 'SE',
      'Software Engineering': 'SE',
      'Security': 'SC',
      'Network Security': 'SC',
      'Cybersecurity': 'SC',
      'Communications': 'TL',
      'Telecommunications': 'TL',
      'Control': 'RO',
      'Robotics': 'RO',
      'Biomedical': 'MD',
      'Biomedical Engineering': 'MD',
    };

    for (const [key, code] of Object.entries(codes)) {
      if (majorName.includes(key)) return code;
    }
    return majorName.substring(0, 2).toUpperCase();
  };

  const calculateTotalCredits = (semesters: any[]): number => {
    let total = 0;
    for (const semester of semesters) {
      const courses = semester.courses || [];
      for (const course of courses) {
        total += course.credits || 3;
      }
    }
    return total;
  };

  const handleTxtUpload = async () => {
    if (!regulationsFile || !uploadFormData.major_code) {
      toast.error(isRTL ? 'يرجى اختيار ملف اللائحة الداخلية ورمز التخصص' : 'Please select regulations file and major code');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setUploadStats(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error(isRTL ? 'يجب تسجيل الدخول أولاً' : 'Please login first');
      }

      const formData = new FormData();
      formData.append('file', regulationsFile);
      if (descriptionsFile) {
        formData.append('file2', descriptionsFile);
      }
      formData.append('operation', 'upload_plan_file');
      formData.append('plan_year', uploadFormData.plan_year.toString());
      formData.append('major_code', uploadFormData.major_code);

      setUploadProgress(30);

      const response = await fetch(`${supabase.supabaseUrl}/functions/v1/graph-query`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: formData,
      });

      setUploadProgress(70);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || (isRTL ? 'فشل في معالجة الملفات' : 'Failed to process files'));
      }

      const result = await response.json();
      setUploadProgress(100);
      setUploadStats(result);

      if (result.success) {
        toast.success(
          isRTL 
            ? `تم رفع ومعالجة ${result.courses_parsed} مقرر بنجاح` 
            : `Successfully uploaded and processed ${result.courses_parsed} courses`
        );
        
        // Refresh study plans after a short delay
        setTimeout(() => {
          fetchStudyPlans();
          setIsTxtUploadDialogOpen(false);
          setRegulationsFile(null);
          setDescriptionsFile(null);
          setUploadStats(null);
          setUploadProgress(0);
          if (regulationsFileInputRef.current) regulationsFileInputRef.current.value = '';
          if (descriptionsFileInputRef.current) descriptionsFileInputRef.current.value = '';
        }, 2000);
      } else {
        throw new Error(result.message || (isRTL ? 'فشلت المعالجة' : 'Processing failed'));
      }
    } catch (error: any) {
      console.error('Error uploading files:', error);
      toast.error(error.message || (isRTL ? 'فشل في رفع الملفات' : 'Failed to upload files'));
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const resetForm = () => {
    setFormData({
      major_code: '',
      major_name: '',
      major_name_ar: '',
      description: '',
      description_ar: '',
      total_semesters: 10,
      total_credits: 180,
      is_active: true,
      plan_year: 2025,
    });
    setEditingPlan(null);
  };

  const exportToJson = (plan: StudyPlan) => {
    const jsonData = {
      major: plan.major_name,
      major_arabic: plan.major_name_ar,
      major_code: plan.major_code,
      description: plan.description_ar || plan.description,
      total_semesters: plan.total_semesters,
      semesters: plan.plan_data?.semesters || [],
    };

    const blob = new Blob([JSON.stringify(jsonData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `study_plan_${plan.major_code}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">
            {isRTL ? 'إدارة الخطط الدراسية' : 'Study Plans Management'}
          </h2>
          <p className="text-muted-foreground">
            {isRTL 
              ? 'إدارة الخطط الدراسية المعتمدة لكل تخصص' 
              : 'Manage approved study plans for each major'}
          </p>
        </div>
        <div className="flex gap-2">
          {/* Upload TXT Files Button */}
          <Dialog open={isTxtUploadDialogOpen} onOpenChange={setIsTxtUploadDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="default">
                <Upload className="h-4 w-4 mr-2" />
                {isRTL ? 'رفع ملفات الخطط الدراسية' : 'Upload Study Plan Files'}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {isRTL ? 'رفع ملفات الخطط الدراسية' : 'Upload Study Plan Files'}
                </DialogTitle>
                <DialogDescription>
                  {isRTL 
                    ? 'ارفع ملف اللائحة الداخلية و/أو ملف توصيف المقررات (TXT, CSV, JSON)' 
                    : 'Upload regulations file and/or course descriptions file (TXT, CSV, JSON)'}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{isRTL ? 'رمز التخصص *' : 'Major Code *'}</Label>
                    <Select
                      value={uploadFormData.major_code}
                      onValueChange={(value) => setUploadFormData({ ...uploadFormData, major_code: value })}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder={isRTL ? 'اختر التخصص' : 'Select Major'} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="AI">{isRTL ? 'هندسة الذكاء الاصطناعي وعلوم البيانات' : 'AI & Data Science'}</SelectItem>
                        <SelectItem value="SE">{isRTL ? 'هندسة البرمجيات ونظم المعلومات الذكية' : 'Software Engineering'}</SelectItem>
                        <SelectItem value="SC">{isRTL ? 'هندسة نظم أمن المعلومات الذكية' : 'Cybersecurity'}</SelectItem>
                        <SelectItem value="RO">{isRTL ? 'هندسة الروبوت والنظم الذكية' : 'Robotics'}</SelectItem>
                        <SelectItem value="TL">{isRTL ? 'هندسة الاتصالات الذكية' : 'Telecommunications'}</SelectItem>
                        <SelectItem value="MD">{isRTL ? 'الهندسة الطبية الذكية' : 'Biomedical Engineering'}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>{isRTL ? 'سنة الخطة الدراسية' : 'Plan Year'}</Label>
                    <Select
                      value={uploadFormData.plan_year.toString()}
                      onValueChange={(value) => setUploadFormData({ ...uploadFormData, plan_year: parseInt(value) })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="2025">2025 (خطة جديدة)</SelectItem>
                        <SelectItem value="2022">2022 (خطة قديمة)</SelectItem>
                        <SelectItem value="2020">2020 وما قبل</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>
                      {isRTL ? 'ملف اللائحة الداخلية' : 'Regulations File'}
                      <span className="text-muted-foreground ml-2">(.txt, .csv, .json)</span>
                    </Label>
                    <Input
                      ref={regulationsFileInputRef}
                      type="file"
                      accept=".txt,.csv,.json"
                      onChange={(e) => setRegulationsFile(e.target.files?.[0] || null)}
                      className="cursor-pointer"
                    />
                    {regulationsFile && (
                      <div className="flex items-center gap-2 p-2 bg-muted rounded-md">
                        <FileText className="h-4 w-4" />
                        <span className="text-sm">{regulationsFile.name}</span>
                        <span className="text-xs text-muted-foreground">
                          ({(regulationsFile.size / 1024).toFixed(2)} KB)
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label>
                      {isRTL ? 'ملف توصيف المقررات (اختياري)' : 'Course Descriptions File (Optional)'}
                      <span className="text-muted-foreground ml-2">(.txt, .csv, .json)</span>
                    </Label>
                    <Input
                      ref={descriptionsFileInputRef}
                      type="file"
                      accept=".txt,.csv,.json"
                      onChange={(e) => setDescriptionsFile(e.target.files?.[0] || null)}
                      className="cursor-pointer"
                    />
                    {descriptionsFile && (
                      <div className="flex items-center gap-2 p-2 bg-muted rounded-md">
                        <FileText className="h-4 w-4" />
                        <span className="text-sm">{descriptionsFile.name}</span>
                        <span className="text-xs text-muted-foreground">
                          ({(descriptionsFile.size / 1024).toFixed(2)} KB)
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {uploadStats && (
                  <Card className="border-primary">
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Info className="h-5 w-5" />
                        {isRTL ? 'نتائج المعالجة' : 'Processing Results'}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="font-semibold">{isRTL ? 'عدد المقررات:' : 'Courses:'}</span>{' '}
                          {uploadStats.courses_parsed}
                        </div>
                        <div>
                          <span className="font-semibold">{isRTL ? 'مع الوصف:' : 'With Descriptions:'}</span>{' '}
                          {uploadStats.statistics?.with_descriptions || 0}
                        </div>
                        <div>
                          <span className="font-semibold">{isRTL ? 'مع المتطلبات:' : 'With Prerequisites:'}</span>{' '}
                          {uploadStats.statistics?.with_prerequisites || 0}
                        </div>
                        <div>
                          <span className="font-semibold">{isRTL ? 'جامعة:' : 'University:'}</span>{' '}
                          {uploadStats.statistics?.by_type?.university || 0}
                        </div>
                        <div>
                          <span className="font-semibold">{isRTL ? 'كلية:' : 'Faculty:'}</span>{' '}
                          {uploadStats.statistics?.by_type?.faculty || 0}
                        </div>
                        <div>
                          <span className="font-semibold">{isRTL ? 'قسم:' : 'Department:'}</span>{' '}
                          {uploadStats.statistics?.by_type?.department || 0}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {isUploading && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span>{isRTL ? 'جاري المعالجة...' : 'Processing...'}</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <Progress value={uploadProgress} />
                  </div>
                )}
              </div>
              <DialogFooter>
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setIsTxtUploadDialogOpen(false);
                    setRegulationsFile(null);
                    setDescriptionsFile(null);
                    setUploadStats(null);
                    setUploadProgress(0);
                    if (regulationsFileInputRef.current) regulationsFileInputRef.current.value = '';
                    if (descriptionsFileInputRef.current) descriptionsFileInputRef.current.value = '';
                  }}
                  disabled={isUploading}
                >
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button 
                  onClick={handleTxtUpload}
                  disabled={!uploadFormData.major_code || !regulationsFile || isUploading}
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      {isRTL ? 'جاري الرفع...' : 'Uploading...'}
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4 mr-2" />
                      {isRTL ? 'رفع ومعالجة' : 'Upload & Process'}
                    </>
                  )}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <Upload className="h-4 w-4 mr-2" />
                {isRTL ? 'رفع من JSON' : 'Upload from JSON'}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{isRTL ? 'رفع خطة دراسية من JSON' : 'Upload Study Plan from JSON'}</DialogTitle>
                <DialogDescription>
                  {isRTL 
                    ? 'اختر ملف JSON يحتوي على بيانات الخطة الدراسية' 
                    : 'Select a JSON file containing study plan data'}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <Input
                  type="file"
                  accept=".json"
                  onChange={(e) => setJsonFile(e.target.files?.[0] || null)}
                />
                {jsonFile && (
                  <p className="text-sm text-muted-foreground">
                    {isRTL ? 'الملف المحدد:' : 'Selected file:'} {jsonFile.name}
                  </p>
                )}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsUploadDialogOpen(false)}>
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button onClick={handleJsonUpload}>
                  {isRTL ? 'رفع' : 'Upload'}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={isDialogOpen} onOpenChange={(open) => {
            setIsDialogOpen(open);
            if (!open) resetForm();
          }}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                {isRTL ? 'إضافة خطة دراسية' : 'Add Study Plan'}
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>
                  {editingPlan 
                    ? (isRTL ? 'تعديل الخطة الدراسية' : 'Edit Study Plan')
                    : (isRTL ? 'إضافة خطة دراسية جديدة' : 'Add New Study Plan')}
                </DialogTitle>
                <DialogDescription>
                  {isRTL 
                    ? 'املأ المعلومات الأساسية للخطة الدراسية. يمكنك رفع تفاصيل المقررات لاحقاً من ملف JSON.' 
                    : 'Fill in the basic information for the study plan. You can upload course details later from a JSON file.'}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{isRTL ? 'رمز التخصص *' : 'Major Code *'}</Label>
                    <Input
                      value={formData.major_code}
                      onChange={(e) => setFormData({ ...formData, major_code: e.target.value.toUpperCase() })}
                      placeholder="AI, IS, SS, COM, CR"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>{isRTL ? 'عدد الفصول الدراسية' : 'Total Semesters'}</Label>
                    <Input
                      type="number"
                      value={formData.total_semesters}
                      onChange={(e) => setFormData({ ...formData, total_semesters: parseInt(e.target.value) || 10 })}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>{isRTL ? 'اسم التخصص (إنجليزي) *' : 'Major Name (English) *'}</Label>
                  <Input
                    value={formData.major_name}
                    onChange={(e) => setFormData({ ...formData, major_name: e.target.value })}
                    placeholder="Artificial Intelligence & Data Science"
                  />
                </div>
                <div className="space-y-2">
                  <Label>{isRTL ? 'اسم التخصص (عربي)' : 'Major Name (Arabic)'}</Label>
                  <Input
                    value={formData.major_name_ar}
                    onChange={(e) => setFormData({ ...formData, major_name_ar: e.target.value })}
                    placeholder="هندسة الذكاء الصنعي وعلوم البيانات"
                  />
                </div>
                <div className="space-y-2">
                  <Label>{isRTL ? 'الوصف (إنجليزي)' : 'Description (English)'}</Label>
                  <Textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                  />
                </div>
                <div className="space-y-2">
                  <Label>{isRTL ? 'الوصف (عربي)' : 'Description (Arabic)'}</Label>
                  <Textarea
                    value={formData.description_ar}
                    onChange={(e) => setFormData({ ...formData, description_ar: e.target.value })}
                    rows={3}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>{isRTL ? 'إجمالي الساعات المعتمدة' : 'Total Credits'}</Label>
                    <Input
                      type="number"
                      value={formData.total_credits}
                      onChange={(e) => setFormData({ ...formData, total_credits: parseInt(e.target.value) || 180 })}
                    />
                  </div>
                  <div className="flex items-center space-x-2 pt-8">
                    <Switch
                      id="is_active"
                      checked={formData.is_active}
                      onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                    />
                    <Label htmlFor="is_active" className="cursor-pointer">
                      {isRTL ? 'نشط' : 'Active'}
                    </Label>
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button onClick={handleSubmit}>
                  {editingPlan ? (isRTL ? 'تحديث' : 'Update') : (isRTL ? 'إنشاء' : 'Create')}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{isRTL ? 'الخطط الدراسية' : 'Study Plans'}</CardTitle>
          <CardDescription>
            {isRTL 
              ? `${studyPlans.length} خطة دراسية` 
              : `${studyPlans.length} study plans`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {studyPlans.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>{isRTL ? 'لا توجد خطط دراسية' : 'No study plans found'}</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{isRTL ? 'رمز التخصص' : 'Major Code'}</TableHead>
                  <TableHead>{isRTL ? 'اسم التخصص' : 'Major Name'}</TableHead>
                  <TableHead>{isRTL ? 'عدد الفصول' : 'Semesters'}</TableHead>
                  <TableHead>{isRTL ? 'الساعات المعتمدة' : 'Credits'}</TableHead>
                  <TableHead>{isRTL ? 'الحالة' : 'Status'}</TableHead>
                  <TableHead>{isRTL ? 'الإجراءات' : 'Actions'}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {studyPlans.map((plan) => (
                  <TableRow key={plan.id}>
                    <TableCell className="font-mono font-semibold">{plan.major_code}</TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{plan.major_name}</div>
                        {plan.major_name_ar && (
                          <div className="text-sm text-muted-foreground">{plan.major_name_ar}</div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{plan.total_semesters}</TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{plan.total_credits || '-'}</div>
                        {plan.valid_from_year && (
                          <div className="text-xs text-muted-foreground">
                            {isRTL ? 'سنة' : 'Year'}: {plan.valid_from_year}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={plan.is_active ? 'default' : 'secondary'}>
                        {plan.is_active ? (
                          <>
                            <CheckCircle className="h-3 w-3 mr-1" />
                            {isRTL ? 'نشط' : 'Active'}
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3 w-3 mr-1" />
                            {isRTL ? 'غير نشط' : 'Inactive'}
                          </>
                        )}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => exportToJson(plan)}
                          title={isRTL ? 'تصدير إلى JSON' : 'Export to JSON'}
                        >
                          <Download className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEdit(plan)}
                          title={isRTL ? 'تعديل' : 'Edit'}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDelete(plan.id)}
                          title={isRTL ? 'حذف' : 'Delete'}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
