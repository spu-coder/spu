import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { useAdminDeadlines } from '@/hooks/useAdminDeadlines';
import { useAdvisorStudents } from '@/hooks/useAdvisorStudents';
import { useLanguageStore } from '@/stores/languageStore';
import { useAuthStore } from '@/stores/authStore';
import { useToast } from '@/hooks/use-toast';
import { Plus, Loader2, Clipboard, Sparkles } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface AddDeadlineDialogProps {
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function AddDeadlineDialog({ trigger, open, onOpenChange }: AddDeadlineDialogProps) {
  const { language } = useLanguageStore();
  const { userRole } = useAuthStore();
  const { toast } = useToast();
  const { addDeadlineForStudents } = useAdminDeadlines();
  const { data: advisorStudents = [] } = useAdvisorStudents();
  const isRTL = language === 'ar';
  const isAdminOrAdvisor = userRole === 'admin' || userRole === 'advisor';
  const [isOpen, setIsOpen] = useState(open || false);

  const [formData, setFormData] = useState({
    title: '',
    title_ar: '',
    description: '',
    academic_period: '',
    start_date: '',
    end_date: '',
    category: 'general',
    priority: 'medium' as 'low' | 'medium' | 'high' | 'urgent',
    reminder_days: '3',
    selected_students: [] as string[],
    assign_to_all: true,
  });

  const [pastedText, setPastedText] = useState('');
  const [parsedDeadlines, setParsedDeadlines] = useState<any[]>([]);
  const [isParsing, setIsParsing] = useState(false);
  const [activeTab, setActiveTab] = useState<'manual' | 'paste'>('manual');

  useEffect(() => {
    if (open !== undefined) setIsOpen(open);
  }, [open]);

  const handleOpenChange = (newOpen: boolean) => {
    setIsOpen(newOpen);
    onOpenChange?.(newOpen);
    if (!newOpen) {
      // إعادة تعيين النموذج عند الإغلاق
      setFormData({
        title: '',
        title_ar: '',
        description: '',
        academic_period: '',
        start_date: '',
        end_date: '',
        category: 'general',
        priority: 'medium',
        reminder_days: '3',
        selected_students: [],
        assign_to_all: true,
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim() || !formData.start_date || !formData.end_date) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL ? 'يرجى ملء الحقول المطلوبة' : 'Please fill required fields',
        variant: 'destructive',
      });
      return;
    }

    if (new Date(formData.start_date) > new Date(formData.end_date)) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL ? 'تاريخ البداية يجب أن يكون قبل تاريخ النهاية' : 'Start date must be before end date',
        variant: 'destructive',
      });
      return;
    }

    try {
      const result = await addDeadlineForStudents.mutateAsync({
        title: formData.title,
        title_ar: formData.title_ar || undefined,
        description: formData.description || undefined,
        academic_period: formData.academic_period || undefined,
        start_date: formData.start_date,
        end_date: formData.end_date,
        category: formData.category,
        priority: formData.priority,
        reminder_days: parseInt(formData.reminder_days),
        student_ids: formData.assign_to_all ? undefined : formData.selected_students,
      });

      toast({
        title: isRTL ? 'تمت الإضافة بنجاح ✓' : 'Added Successfully ✓',
        description: isRTL 
          ? `تم إضافة الموعد لـ ${result.count} طالب`
          : `Deadline added to ${result.count} students`,
      });

      handleOpenChange(false);
    } catch (error: any) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: error.message || (isRTL ? 'فشل في إضافة الموعد' : 'Failed to add deadline'),
        variant: 'destructive',
      });
    }
  };

  const categories = [
    { value: 'general', label: isRTL ? 'عام' : 'General', label_ar: 'عام' },
    { value: 'exam', label: isRTL ? 'امتحان' : 'Exam', label_ar: 'امتحان' },
    { value: 'assignment', label: isRTL ? 'واجب' : 'Assignment', label_ar: 'واجب' },
    { value: 'request', label: isRTL ? 'طلب' : 'Request', label_ar: 'طلب' },
    { value: 'attendance', label: isRTL ? 'حضور' : 'Attendance', label_ar: 'حضور' },
    { value: 'training', label: isRTL ? 'تدريب' : 'Training', label_ar: 'تدريب' },
    { value: 'oral_exam', label: isRTL ? 'فحص شفهي' : 'Oral Exam', label_ar: 'فحص شفهي' },
    { value: 'quick_test', label: isRTL ? 'اختبار سريع' : 'Quick Test', label_ar: 'اختبار سريع' },
    { value: 'withdrawal', label: isRTL ? 'انسحاب' : 'Withdrawal', label_ar: 'انسحاب' },
    { value: 'course_registration', label: isRTL ? 'تسجيل مقررات' : 'Course Registration', label_ar: 'تسجيل مقررات' },
    { value: 'category_change', label: isRTL ? 'تغيير الفئات' : 'Category Change', label_ar: 'تغيير الفئات' },
    { value: 'absence_justification', label: isRTL ? 'تبرير غياب' : 'Absence Justification', label_ar: 'تبرير غياب' },
    { value: 'objection', label: isRTL ? 'اعتراض' : 'Objection', label_ar: 'اعتراض' },
  ];

  // Parse date from DD/MM/YYYY HH:MM AM/PM format
  const parseDate = (dateStr: string): string | null => {
    try {
      // Pattern: DD/MM/YYYY HH:MM AM/PM
      const match = dateStr.match(/(\d{2})\/(\d{2})\/(\d{4})\s+(\d{1,2}):(\d{2})\s+(AM|PM)/i);
      if (!match) return null;

      const [, day, month, year, hour, minute, ampm] = match;
      let hour24 = parseInt(hour);
      if (ampm.toUpperCase() === 'PM' && hour24 !== 12) hour24 += 12;
      if (ampm.toUpperCase() === 'AM' && hour24 === 12) hour24 = 0;

      const date = new Date(
        parseInt(year),
        parseInt(month) - 1,
        parseInt(day),
        hour24,
        parseInt(minute)
      );

      // Convert to ISO string and then to datetime-local format
      const isoString = date.toISOString();
      return isoString.slice(0, 16); // YYYY-MM-DDTHH:mm
    } catch {
      return null;
    }
  };

  // Map Arabic status to category
  const mapStatusToCategory = (title: string): string => {
    const titleLower = title.toLowerCase();
    if (titleLower.includes('طلب تبرير غياب') || titleLower.includes('تبرير غياب')) return 'absence_justification';
    if (titleLower.includes('اختبار أول') || titleLower.includes('اختبار ثاني') || titleLower.includes('امتحان')) return 'exam';
    if (titleLower.includes('طلب اعتراض') || titleLower.includes('اعتراض')) return 'objection';
    if (titleLower.includes('طلب انسحاب') || titleLower.includes('انسحاب')) return 'withdrawal';
    if (titleLower.includes('طلب تسجيل') || titleLower.includes('تسجيل مقررات')) return 'course_registration';
    if (titleLower.includes('طلب تغيير') || titleLower.includes('تغيير الفئات')) return 'category_change';
    if (titleLower.includes('طلب سحب وإضافة') || titleLower.includes('سحب وإضافة')) return 'withdrawal';
    if (titleLower.includes('فحص شفهي')) return 'oral_exam';
    if (titleLower.includes('اختبار سريع')) return 'quick_test';
    if (titleLower.includes('تدريب')) return 'training';
    if (titleLower.includes('حضور')) return 'attendance';
    if (titleLower.includes('مقابلة')) return 'general';
    if (titleLower.includes('سعي فصلي')) return 'exam';
    return 'general';
  };

  // Parse pasted text
  const parsePastedText = () => {
    if (!pastedText.trim()) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL ? 'يرجى لصق النص أولاً' : 'Please paste text first',
        variant: 'destructive',
      });
      return;
    }

    setIsParsing(true);
    try {
      const lines = pastedText.split('\n').map(l => l.trim()).filter(l => l);
      const deadlines: any[] = [];
      let currentAcademicPeriod = '';

      // First, find academic period if exists
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].includes('لفترة الأكاديمية') || lines[i].includes('الفترة الأكاديمية')) {
          if (i + 1 < lines.length && !lines[i + 1].match(/\d{2}\/\d{2}\/\d{4}/)) {
            currentAcademicPeriod = lines[i + 1].trim();
          }
          break;
        }
      }

      // Parse deadlines - look for pattern: title, start_date, end_date, status
      let i = 0;
      while (i < lines.length) {
        const line = lines[i];

        // Skip header lines
        if (line.includes('لفترة الأكاديمية') || line.includes('الفترة الأكاديمية') ||
            line.includes('تاريخ ووقت البداية') || line.includes('تاريخ ووقت النهاية')) {
          i++;
          continue;
        }

        // Check if this line is a title (not a date, not status)
        const isDate = line.match(/\d{2}\/\d{2}\/\d{4}\s+\d{1,2}:\d{2}\s+(AM|PM)/i);
        const isStatus = line === 'منتهية' || line === 'حالية' || line === 'مكتملة';

        if (!isDate && !isStatus) {
          // This might be a title
          const title = line;
          let startDate: string | null = null;
          let endDate: string | null = null;
          let status = 'current';

          // Look ahead for dates
          if (i + 1 < lines.length) {
            const nextLine = lines[i + 1];
            const nextIsDate = nextLine.match(/\d{2}\/\d{2}\/\d{4}\s+\d{1,2}:\d{2}\s+(AM|PM)/i);
            
            if (nextIsDate) {
              startDate = parseDate(nextLine);
              
              // Check for end date
              if (i + 2 < lines.length) {
                const nextNextLine = lines[i + 2];
                const nextNextIsDate = nextNextLine.match(/\d{2}\/\d{2}\/\d{4}\s+\d{1,2}:\d{2}\s+(AM|PM)/i);
                
                if (nextNextIsDate) {
                  endDate = parseDate(nextNextLine);
                  
                  // Check for status
                  if (i + 3 < lines.length) {
                    const statusLine = lines[i + 3];
                    if (statusLine === 'منتهية' || statusLine === 'مكتملة') {
                      status = 'expired';
                      i += 4; // Skip title, start, end, status
                    } else if (statusLine === 'حالية') {
                      status = 'current';
                      i += 4; // Skip title, start, end, status
                    } else {
                      i += 3; // Skip title, start, end
                    }
                  } else {
                    i += 3; // Skip title, start, end
                  }
                } else {
                  // Only one date found, use it as end date
                  endDate = startDate;
                  startDate = parseDate(nextLine);
                  i += 2; // Skip title, date
                }
              } else {
                // Only one date found, use it as end date
                endDate = startDate;
                startDate = parseDate(nextLine);
                i += 2; // Skip title, date
              }
            } else {
              i++; // Just skip title
              continue;
            }
          } else {
            i++; // Just skip title
            continue;
          }

          // Only add if we have valid dates
          if (startDate && endDate) {
            deadlines.push({
              title: title,
              title_ar: title,
              academic_period: currentAcademicPeriod || '',
              start_date: startDate,
              end_date: endDate,
              status: status,
              category: mapStatusToCategory(title),
            });
          }
        } else {
          i++;
        }
      }

      // Filter out incomplete deadlines
      const validDeadlines = deadlines.filter(d => 
        d.title && d.start_date && d.end_date
      );

      if (validDeadlines.length === 0) {
        toast({
          title: isRTL ? 'تحذير' : 'Warning',
          description: isRTL 
            ? 'لم يتم العثور على مواعيد صحيحة في النص. يرجى التحقق من التنسيق.'
            : 'No valid deadlines found in text. Please check the format.',
          variant: 'destructive',
        });
        setIsParsing(false);
        return;
      }

      setParsedDeadlines(validDeadlines);
      toast({
        title: isRTL ? 'تم التحليل بنجاح ✓' : 'Parsed Successfully ✓',
        description: isRTL 
          ? `تم العثور على ${validDeadlines.length} موعد نهائي`
          : `Found ${validDeadlines.length} deadlines`,
      });
    } catch (error: any) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: error.message || (isRTL ? 'فشل في تحليل النص' : 'Failed to parse text'),
        variant: 'destructive',
      });
    } finally {
      setIsParsing(false);
    }
  };

  // Add all parsed deadlines
  const handleAddAllParsed = async () => {
    if (parsedDeadlines.length === 0) return;

    try {
      let successCount = 0;
      let failCount = 0;

      for (const deadline of parsedDeadlines) {
        try {
          await addDeadlineForStudents.mutateAsync({
            title: deadline.title,
            title_ar: deadline.title_ar || deadline.title,
            academic_period: deadline.academic_period || undefined,
            start_date: deadline.start_date,
            end_date: deadline.end_date,
            category: deadline.category || 'general',
            priority: 'medium',
            reminder_days: 3,
            student_ids: formData.assign_to_all ? undefined : formData.selected_students,
          });
          successCount++;
        } catch (error) {
          failCount++;
          console.error('Failed to add deadline:', error);
        }
      }

      toast({
        title: isRTL ? 'تمت الإضافة ✓' : 'Added ✓',
        description: isRTL 
          ? `تم إضافة ${successCount} موعد${failCount > 0 ? `، فشل ${failCount}` : ''}`
          : `Added ${successCount} deadline${failCount > 0 ? `, ${failCount} failed` : ''}`,
      });

      if (successCount > 0) {
        handleOpenChange(false);
      }
    } catch (error: any) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: error.message || (isRTL ? 'فشل في إضافة المواعيد' : 'Failed to add deadlines'),
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isRTL ? 'إضافة موعد نهائي' : 'Add Deadline'}</DialogTitle>
          <DialogDescription>
            {isRTL 
              ? 'إضافة موعد نهائي للطلاب. يمكنك اختيار طلاب محددين أو إضافة الموعد لجميع الطلاب.'
              : 'Add a deadline for students. You can select specific students or assign to all students.'}
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'manual' | 'paste')} className="mt-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="manual">{isRTL ? 'إدخال يدوي' : 'Manual Entry'}</TabsTrigger>
            <TabsTrigger value="paste">{isRTL ? 'لصق وتحليل' : 'Paste & Parse'}</TabsTrigger>
          </TabsList>

          <TabsContent value="paste" className="space-y-4 mt-4">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>{isRTL ? 'الصق النص المنسق هنا' : 'Paste formatted text here'}</Label>
                <Textarea
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder={isRTL 
                    ? 'الصق النص الذي يحتوي على المواعيد النهائية...\nمثال:\nطلب تبرير غياب\n01/12/2025 12:00 AM\n10/12/2025 11:55 PM\nمنتهية'
                    : 'Paste text containing deadlines...\nExample:\nAbsence Justification Request\n01/12/2025 12:00 AM\n10/12/2025 11:55 PM\nExpired'}
                  rows={10}
                  className="font-mono text-sm"
                />
              </div>

              <Button
                type="button"
                onClick={parsePastedText}
                disabled={isParsing || !pastedText.trim()}
                className="w-full"
              >
                {isParsing ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    {isRTL ? 'جاري التحليل...' : 'Parsing...'}
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4 mr-2" />
                    {isRTL ? 'تحليل النص' : 'Parse Text'}
                  </>
                )}
              </Button>

              {parsedDeadlines.length > 0 && (
                <div className="space-y-3 border-t pt-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-lg font-semibold">
                      {isRTL ? `المواعيد المستخرجة (${parsedDeadlines.length})` : `Extracted Deadlines (${parsedDeadlines.length})`}
                    </Label>
                  </div>
                  <ScrollArea className="h-64 border rounded-md p-4">
                    <div className="space-y-3">
                      {parsedDeadlines.map((deadline, index) => (
                        <div key={index} className="p-3 bg-muted rounded-lg space-y-1">
                          <div className="font-semibold">{deadline.title}</div>
                          <div className="text-sm text-muted-foreground">
                            {isRTL ? 'من' : 'From'} {deadline.start_date ? new Date(deadline.start_date + ':00').toLocaleString(isRTL ? 'ar' : 'en') : 'N/A'}
                            {' '}{isRTL ? 'إلى' : 'to'}{' '}
                            {deadline.end_date ? new Date(deadline.end_date + ':00').toLocaleString(isRTL ? 'ar' : 'en') : 'N/A'}
                          </div>
                          {deadline.academic_period && (
                            <div className="text-xs text-muted-foreground">
                              {deadline.academic_period}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </ScrollArea>

                  {/* Student selection for batch add - فقط للمشرفين والأدمن */}
                  {isAdminOrAdvisor && (
                    <div className="space-y-3 border-t pt-4">
                      <div className="flex items-center space-x-2">
                        <Checkbox
                          id="batch_assign_to_all"
                          checked={formData.assign_to_all}
                          onCheckedChange={(checked) => 
                            setFormData(prev => ({ ...prev, assign_to_all: checked as boolean, selected_students: [] }))
                          }
                        />
                        <Label htmlFor="batch_assign_to_all" className="font-medium cursor-pointer">
                          {isRTL ? 'إضافة المواعيد لجميع الطلاب المتاحين' : 'Assign deadlines to all available students'}
                        </Label>
                      </div>

                      {!formData.assign_to_all && (
                        <div className="space-y-2">
                          <Label>{isRTL ? 'اختر الطلاب' : 'Select Students'}</Label>
                          <ScrollArea className="h-32 border rounded-md p-2">
                            <div className="space-y-2">
                              {advisorStudents.length === 0 ? (
                                <p className="text-sm text-muted-foreground text-center py-4">
                                  {isRTL ? 'لا يوجد طلاب متاحين' : 'No students available'}
                                </p>
                              ) : (
                                advisorStudents.map((student) => (
                                  <div key={student.id} className="flex items-center space-x-2">
                                    <Checkbox
                                      id={`batch-student-${student.id}`}
                                      checked={formData.selected_students.includes(student.id)}
                                      onCheckedChange={(checked) => {
                                        if (checked) {
                                          setFormData(prev => ({
                                            ...prev,
                                            selected_students: [...prev.selected_students, student.id],
                                          }));
                                        } else {
                                          setFormData(prev => ({
                                            ...prev,
                                            selected_students: prev.selected_students.filter(id => id !== student.id),
                                          }));
                                        }
                                      }}
                                    />
                                    <Label htmlFor={`batch-student-${student.id}`} className="cursor-pointer text-sm">
                                      {isRTL ? student.full_name_ar || student.full_name : student.full_name} ({student.student_id})
                                    </Label>
                                  </div>
                                ))
                              )}
                            </div>
                          </ScrollArea>
                        </div>
                      )}
                    </div>
                  )}

                  <Button
                    type="button"
                    onClick={handleAddAllParsed}
                    disabled={addDeadlineForStudents.isPending}
                    className="w-full bg-gradient-to-r from-orange-500 to-red-600 hover:from-orange-600 hover:to-red-700"
                  >
                    {addDeadlineForStudents.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        {isRTL ? 'جاري الإضافة...' : 'Adding...'}
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4 mr-2" />
                        {isRTL ? `إضافة ${parsedDeadlines.length} موعد` : `Add ${parsedDeadlines.length} Deadlines`}
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="manual" className="space-y-4 mt-4">
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* العنوان */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{isRTL ? 'العنوان' : 'Title'} *</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
                placeholder={isRTL ? 'مثال: طلب تبرير غياب' : 'e.g., Absence Justification Request'}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>{isRTL ? 'العنوان (عربي)' : 'Title (Arabic)'}</Label>
              <Input
                value={formData.title_ar}
                onChange={(e) => setFormData(prev => ({ ...prev, title_ar: e.target.value }))}
                placeholder={isRTL ? 'طلب تبرير غياب' : 'طلب تبرير غياب'}
                dir="rtl"
              />
            </div>
          </div>

          {/* الوصف */}
          <div className="space-y-2">
            <Label>{isRTL ? 'الوصف' : 'Description'}</Label>
            <Textarea
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder={isRTL ? 'وصف إضافي للموعد...' : 'Additional description...'}
              rows={3}
            />
          </div>

          {/* الفترة الأكاديمية */}
          <div className="space-y-2">
            <Label>{isRTL ? 'الفترة الأكاديمية' : 'Academic Period'}</Label>
            <Input
              value={formData.academic_period}
              onChange={(e) => setFormData(prev => ({ ...prev, academic_period: e.target.value }))}
              placeholder={isRTL ? 'مثال: الفصل الأول 2024/2025' : 'e.g., Fall 2024/2025'}
            />
          </div>

          {/* التواريخ */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{isRTL ? 'تاريخ ووقت البداية' : 'Start Date & Time'} *</Label>
              <Input
                type="datetime-local"
                value={formData.start_date}
                onChange={(e) => setFormData(prev => ({ ...prev, start_date: e.target.value }))}
                required
              />
            </div>
            <div className="space-y-2">
              <Label>{isRTL ? 'تاريخ ووقت النهاية' : 'End Date & Time'} *</Label>
              <Input
                type="datetime-local"
                value={formData.end_date}
                onChange={(e) => setFormData(prev => ({ ...prev, end_date: e.target.value }))}
                required
              />
            </div>
          </div>

          {/* النوع والأولوية */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{isRTL ? 'النوع' : 'Category'}</Label>
              <Select value={formData.category} onValueChange={(v) => setFormData(prev => ({ ...prev, category: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categories.map(cat => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {isRTL ? cat.label_ar : cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{isRTL ? 'الأولوية' : 'Priority'}</Label>
              <Select value={formData.priority} onValueChange={(v: any) => setFormData(prev => ({ ...prev, priority: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">{isRTL ? 'منخفضة' : 'Low'}</SelectItem>
                  <SelectItem value="medium">{isRTL ? 'متوسطة' : 'Medium'}</SelectItem>
                  <SelectItem value="high">{isRTL ? 'عالية' : 'High'}</SelectItem>
                  <SelectItem value="urgent">{isRTL ? 'عاجلة' : 'Urgent'}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* التذكير */}
          <div className="space-y-2">
            <Label>{isRTL ? 'التذكير قبل (أيام)' : 'Remind Before (Days)'}</Label>
            <Select value={formData.reminder_days} onValueChange={(v) => setFormData(prev => ({ ...prev, reminder_days: v }))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 5, 7, 14].map(d => (
                  <SelectItem key={d} value={String(d)}>
                    {d} {isRTL ? 'أيام' : 'days'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* اختيار الطلاب - فقط للمشرفين والأدمن */}
          {isAdminOrAdvisor && (
            <div className="space-y-3 border-t pt-4">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="assign_to_all"
                  checked={formData.assign_to_all}
                  onCheckedChange={(checked) => 
                    setFormData(prev => ({ ...prev, assign_to_all: checked as boolean, selected_students: [] }))
                  }
                />
                <Label htmlFor="assign_to_all" className="font-medium cursor-pointer">
                  {isRTL ? 'إضافة الموعد لجميع الطلاب المتاحين' : 'Assign to all available students'}
                </Label>
              </div>

              {!formData.assign_to_all && (
                <div className="space-y-2">
                  <Label>{isRTL ? 'اختر الطلاب' : 'Select Students'}</Label>
                  <ScrollArea className="h-48 border rounded-md p-2">
                    <div className="space-y-2">
                      {advisorStudents.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-4">
                          {isRTL ? 'لا يوجد طلاب متاحين' : 'No students available'}
                        </p>
                      ) : (
                        advisorStudents.map((student) => (
                          <div key={student.id} className="flex items-center space-x-2">
                            <Checkbox
                              id={`student-${student.id}`}
                              checked={formData.selected_students.includes(student.id)}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setFormData(prev => ({
                                    ...prev,
                                    selected_students: [...prev.selected_students, student.id],
                                  }));
                                } else {
                                  setFormData(prev => ({
                                    ...prev,
                                    selected_students: prev.selected_students.filter(id => id !== student.id),
                                  }));
                                }
                              }}
                            />
                            <Label htmlFor={`student-${student.id}`} className="cursor-pointer text-sm">
                              {isRTL ? student.full_name_ar || student.full_name : student.full_name} ({student.student_id})
                            </Label>
                          </div>
                        ))
                      )}
                    </div>
                  </ScrollArea>
                </div>
              )}
            </div>
          )}

          {/* الأزرار */}
          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              {isRTL ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button type="submit" disabled={addDeadlineForStudents.isPending}>
              {addDeadlineForStudents.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {isRTL ? 'جاري الإضافة...' : 'Adding...'}
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 mr-2" />
                  {isRTL ? 'إضافة' : 'Add'}
                </>
              )}
            </Button>
          </div>
        </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

export default AddDeadlineDialog;
