import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { useLanguageStore } from '@/stores/languageStore';
import { useDeadlines } from '@/hooks/useDeadlines';
import { useDeadlineAI } from '@/hooks/useDeadlineAI';
import { useStudentCourses } from '@/hooks/useStudentCourses';
import { useAuthStore } from '@/stores/authStore';
import { useToast } from '@/hooks/use-toast';
import { DeadlineCalendar } from '@/components/deadlines/DeadlineCalendar';
import { AddDeadlineDialog } from '@/components/deadlines/AddDeadlineDialog';
import { supabase } from '@/integrations/supabase/client';
import { useQuery } from '@tanstack/react-query';
import { 
  Calendar, Plus, Clock, AlertTriangle, CheckCircle2, Trash2,
  CalendarDays, BookOpen, List, UserCheck, Filter, Bell, Brain,
  Zap, Target, TrendingUp, Lightbulb, Loader2, Sparkles, Award
} from 'lucide-react';
import { format, differenceInDays } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';

export default function Deadlines() {
  const { language } = useLanguageStore();
  const { user, userRole } = useAuthStore();
  const { toast } = useToast();
  const { 
    deadlines, upcomingDeadlines, overdueDeadlines, isLoading, 
    addDeadline, completeDeadline, deleteDeadline, checkUpcomingDeadlines 
  } = useDeadlines();
  const { courses } = useStudentCourses();
  const { analyzeDeadlines, prioritizeDeadlines, suggestSchedule, getProductivityTips } = useDeadlineAI();
  const isRTL = language === 'ar';
  const isAdminOrAdvisor = userRole === 'admin' || userRole === 'advisor';

  const [showAdd, setShowAdd] = useState(false);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [filterType, setFilterType] = useState<'all' | 'personal' | 'advisor'>('all');
  const [showAIAnalysis, setShowAIAnalysis] = useState(false);
  const [showSchedule, setShowSchedule] = useState(false);
  const [showTips, setShowTips] = useState(false);
  const [aiAnalysis, setAIAnalysis] = useState<any>(null);
  const [aiSchedule, setAISchedule] = useState<any>(null);
  const [aiTips, setAITips] = useState<any>(null);
  const [newDeadline, setNewDeadline] = useState({
    title: '', title_ar: '', description: '', due_date: '',
    course_id: '', reminder_days: '3', priority: 'medium', category: 'assignment'
  });

  // Get student ID
  const { data: studentData } = useQuery({
    queryKey: ['student-for-deadline', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data } = await supabase.from('students').select('id').eq('user_id', user.id).single();
      return data;
    },
    enabled: !!user?.id,
  });

  useEffect(() => { checkUpcomingDeadlines(); }, [deadlines]);

  const handleAdd = async () => {
    if (!newDeadline.title.trim() || !newDeadline.due_date) {
      toast({ title: isRTL ? 'خطأ' : 'Error', description: isRTL ? 'يرجى ملء الحقول المطلوبة' : 'Please fill required fields', variant: 'destructive' });
      return;
    }
    try {
      await addDeadline.mutateAsync({
        title: newDeadline.title, title_ar: newDeadline.title_ar || undefined,
        description: newDeadline.description || undefined, due_date: newDeadline.due_date,
        course_id: newDeadline.course_id || undefined, reminder_days: parseInt(newDeadline.reminder_days)
      });
      toast({ title: isRTL ? 'تمت الإضافة ✓' : 'Added ✓' });
      setShowAdd(false);
      setNewDeadline({ title: '', title_ar: '', description: '', due_date: '', course_id: '', reminder_days: '3', priority: 'medium', category: 'assignment' });
    } catch { toast({ title: isRTL ? 'خطأ' : 'Error', variant: 'destructive' }); }
  };

  const handleComplete = async (id: string) => {
    try {
      await completeDeadline.mutateAsync(id);
      toast({ title: isRTL ? 'تم الإنجاز 🎉' : 'Completed 🎉' });
    } catch { toast({ title: isRTL ? 'خطأ' : 'Error', variant: 'destructive' }); }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteDeadline.mutateAsync(id);
      toast({ title: isRTL ? 'تم الحذف' : 'Deleted' });
    } catch { toast({ title: isRTL ? 'خطأ' : 'Error', variant: 'destructive' }); }
  };

  const handleAIAnalysis = async () => {
    if (!studentData?.id) return;
    try {
      const result = await analyzeDeadlines.mutateAsync(studentData.id);
      setAIAnalysis(result);
      setShowAIAnalysis(true);
    } catch { toast({ title: isRTL ? 'خطأ' : 'Error', variant: 'destructive' }); }
  };

  const handleGetSchedule = async () => {
    if (!studentData?.id) return;
    try {
      const result = await suggestSchedule.mutateAsync(studentData.id);
      setAISchedule(result);
      setShowSchedule(true);
    } catch { toast({ title: isRTL ? 'خطأ' : 'Error', variant: 'destructive' }); }
  };

  const handleGetTips = async () => {
    if (!studentData?.id) return;
    try {
      const result = await getProductivityTips.mutateAsync(studentData.id);
      setAITips(result);
      setShowTips(true);
    } catch { toast({ title: isRTL ? 'خطأ' : 'Error', variant: 'destructive' }); }
  };

  const formatDate = (dateString: string) => format(new Date(dateString), 'PPP', { locale: isRTL ? ar : enUS });
  const getDaysRemaining = (dateString: string) => {
    const days = differenceInDays(new Date(dateString), new Date());
    if (days < 0) return isRTL ? `متأخر ${Math.abs(days)} يوم` : `${Math.abs(days)} days overdue`;
    if (days === 0) return isRTL ? 'اليوم!' : 'Today!';
    if (days === 1) return isRTL ? 'غداً' : 'Tomorrow';
    return isRTL ? `${days} يوم متبقي` : `${days} days left`;
  };
  const getDeadlineStatus = (dateString: string) => {
    const days = differenceInDays(new Date(dateString), new Date());
    if (days < 0) return 'overdue';
    if (days <= 3) return 'urgent';
    if (days <= 7) return 'upcoming';
    return 'normal';
  };

  const texts = {
    title: isRTL ? 'المواعيد النهائية الذكية' : 'Smart Deadlines',
    subtitle: isRTL ? 'إدارة ذكية لمواعيدك مع تحليلات الذكاء الاصطناعي' : 'Smart deadline management with AI analytics',
    addNew: isRTL ? 'إضافة موعد' : 'Add Deadline',
    aiAnalyze: isRTL ? 'تحليل ذكي' : 'AI Analysis',
    aiSchedule: isRTL ? 'جدول مقترح' : 'Suggested Schedule',
    aiTips: isRTL ? 'نصائح الإنتاجية' : 'Productivity Tips',
  };

  const statusConfig = {
    overdue: { badge: 'destructive' as const, icon: AlertTriangle, color: 'text-red-500', bgColor: 'bg-red-500/10' },
    urgent: { badge: 'destructive' as const, icon: Clock, color: 'text-orange-500', bgColor: 'bg-orange-500/10' },
    upcoming: { badge: 'secondary' as const, icon: Calendar, color: 'text-yellow-500', bgColor: 'bg-yellow-500/10' },
    normal: { badge: 'outline' as const, icon: CalendarDays, color: 'text-muted-foreground', bgColor: 'bg-muted' }
  };

  const filteredDeadlines = deadlines.filter(d => {
    if (filterType === 'personal') return !(d as any).is_advisor_assigned;
    if (filterType === 'advisor') return (d as any).is_advisor_assigned;
    return true;
  });

  if (isLoading) {
    return (
      <MainLayout>
        <div className="p-4 md:p-6 space-y-6">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <div className="grid grid-cols-4 gap-4">{[1,2,3,4].map(i => <Skeleton key={i} className="h-24" />)}</div>
          <Skeleton className="h-96" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="p-4 md:p-6 space-y-6">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500/10 via-red-500/10 to-pink-500/10 p-6 md:p-8">
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-orange-500/20 to-transparent rounded-full blur-3xl" />
          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-gradient-to-br from-orange-500 to-red-600 text-white shadow-lg">
                <CalendarDays className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-orange-500 to-red-600 bg-clip-text text-transparent">{texts.title}</h1>
                <p className="text-muted-foreground">{texts.subtitle}</p>
              </div>
            </div>
            {isAdminOrAdvisor ? (
              <AddDeadlineDialog
                open={showAddDialog}
                onOpenChange={(open) => {
                  setShowAddDialog(open);
                  if (!open) {
                    // Refetch deadlines when dialog closes
                    window.location.reload();
                  }
                }}
                trigger={
                  <Button className="bg-gradient-to-r from-orange-500 to-red-600">
                    <Plus className="h-4 w-4 mr-2" />
                    {texts.addNew}
                  </Button>
                }
              />
            ) : (
              <Dialog open={showAdd} onOpenChange={setShowAdd}>
                <DialogTrigger asChild>
                  <Button className="bg-gradient-to-r from-orange-500 to-red-600"><Plus className="h-4 w-4 mr-2" />{texts.addNew}</Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle>{texts.addNew}</DialogTitle>
                    <DialogDescription>
                      {isRTL ? 'إضافة موعد نهائي جديد' : 'Add a new deadline'}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 mt-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">{isRTL ? 'العنوان' : 'Title'} *</label>
                        <Input value={newDeadline.title} onChange={(e) => setNewDeadline(prev => ({ ...prev, title: e.target.value }))} />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">{isRTL ? 'العنوان (عربي)' : 'Title (Arabic)'}</label>
                        <Input value={newDeadline.title_ar} onChange={(e) => setNewDeadline(prev => ({ ...prev, title_ar: e.target.value }))} dir="rtl" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <label className="text-sm font-medium">{isRTL ? 'المقرر' : 'Course'}</label>
                      <Select value={newDeadline.course_id || "none"} onValueChange={(v) => setNewDeadline(prev => ({ ...prev, course_id: v === "none" ? "" : v }))}>
                        <SelectTrigger><SelectValue placeholder={isRTL ? 'اختر المقرر' : 'Select Course'} /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">{isRTL ? 'بدون مقرر' : 'No Course'}</SelectItem>
                          {courses.map(course => (<SelectItem key={course.id} value={course.id}>{course.code}</SelectItem>))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">{isRTL ? 'تاريخ الاستحقاق' : 'Due Date'} *</label>
                        <Input type="datetime-local" value={newDeadline.due_date} onChange={(e) => setNewDeadline(prev => ({ ...prev, due_date: e.target.value }))} />
                      </div>
                      <div className="space-y-2">
                        <label className="text-sm font-medium">{isRTL ? 'التذكير قبل' : 'Remind before'}</label>
                        <Select value={newDeadline.reminder_days} onValueChange={(v) => setNewDeadline(prev => ({ ...prev, reminder_days: v }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {[1,2,3,5,7].map(d => (<SelectItem key={d} value={String(d)}>{d} {isRTL ? 'أيام' : 'days'}</SelectItem>))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <Button variant="outline" onClick={() => setShowAdd(false)}>{isRTL ? 'إلغاء' : 'Cancel'}</Button>
                      <Button onClick={handleAdd} disabled={addDeadline.isPending}><Plus className="h-4 w-4 mr-2" />{isRTL ? 'إضافة' : 'Add'}</Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            )}
          </div>
          {/* AI Actions */}
          <div className="relative mt-6 flex flex-wrap gap-3">
            <Button onClick={handleAIAnalysis} disabled={analyzeDeadlines.isPending} variant="outline" className="border-orange-500/50 hover:bg-orange-500/10">
              {analyzeDeadlines.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Brain className="h-4 w-4 mr-2" />}{texts.aiAnalyze}
            </Button>
            <Button onClick={handleGetSchedule} disabled={suggestSchedule.isPending} variant="outline" className="border-blue-500/50 hover:bg-blue-500/10">
              {suggestSchedule.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Target className="h-4 w-4 mr-2" />}{texts.aiSchedule}
            </Button>
            <Button onClick={handleGetTips} disabled={getProductivityTips.isPending} variant="outline" className="border-green-500/50 hover:bg-green-500/10">
              {getProductivityTips.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Lightbulb className="h-4 w-4 mr-2" />}{texts.aiTips}
            </Button>
          </div>
        </motion.div>

        {/* AI Analysis Dialog */}
        <Dialog open={showAIAnalysis} onOpenChange={setShowAIAnalysis}>
          <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Brain className="h-5 w-5 text-orange-500" />
                {texts.aiAnalyze}
              </DialogTitle>
              <DialogDescription>
                {isRTL ? 'تحليل ذكي لحمل العمل والتوصيات' : 'AI-powered workload analysis and recommendations'}
              </DialogDescription>
            </DialogHeader>
            {aiAnalysis && (
              <div className="space-y-4 mt-4">
                <div className="text-center p-4 rounded-xl bg-gradient-to-br from-orange-500/10 to-red-500/10">
                  <div className="text-4xl font-bold text-orange-500">{aiAnalysis.workload_score || 0}%</div>
                  <p className="text-muted-foreground capitalize">{aiAnalysis.workload_level} {isRTL ? 'حمل العمل' : 'Workload'}</p>
                </div>
                <Alert><AlertDescription>{isRTL ? aiAnalysis.risk_assessment_ar : aiAnalysis.risk_assessment_en}</AlertDescription></Alert>
                <div className="p-4 rounded-xl bg-green-500/10 border border-green-500/20">
                  <p className="text-green-600 font-medium">{isRTL ? aiAnalysis.encouragement_ar : aiAnalysis.encouragement_en}</p>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Schedule Dialog */}
        <Dialog open={showSchedule} onOpenChange={setShowSchedule}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Target className="h-5 w-5 text-blue-500" />
                {texts.aiSchedule}
              </DialogTitle>
              <DialogDescription>
                {isRTL ? 'جدولة ذكية للمواعيد النهائية' : 'AI-powered schedule for deadlines'}
              </DialogDescription>
            </DialogHeader>
            {aiSchedule?.daily_schedule?.map((day: any, i: number) => (
              <div key={i} className="p-4 rounded-xl bg-muted/50 border mb-3">
                <h4 className="font-semibold">{isRTL ? day.day_name_ar : day.day_name_en} - {day.date}</h4>
                <div className="mt-2 space-y-2">
                  {day.tasks?.map((task: any, j: number) => (
                    <div key={j} className="flex items-center justify-between text-sm p-2 bg-background rounded">
                      <span>{isRTL ? task.task_ar : task.task_en}</span>
                      <Badge variant="outline">{task.time_slot}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </DialogContent>
        </Dialog>

        {/* Tips Dialog */}
        <Dialog open={showTips} onOpenChange={setShowTips}>
          <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Lightbulb className="h-5 w-5 text-green-500" />
                {texts.aiTips}
              </DialogTitle>
              <DialogDescription>
                {isRTL ? 'نصائح ذكية لإدارة الوقت والإنتاجية' : 'AI-powered productivity and time management tips'}
              </DialogDescription>
            </DialogHeader>
            {aiTips && (
              <div className="space-y-4 mt-4">
                {aiTips.productivity_tips?.map((tip: any, i: number) => (
                  <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}
                    className="p-4 rounded-xl bg-gradient-to-r from-green-500/10 to-emerald-500/10 border border-green-500/20">
                    <Badge className="mb-2 capitalize">{tip.category}</Badge>
                    <p className="text-sm">{isRTL ? tip.tip_ar : tip.tip_en}</p>
                  </motion.div>
                ))}
                {aiTips.motivational_quote_en && (
                  <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/20 text-center italic">
                    "{isRTL ? aiTips.motivational_quote_ar : aiTips.motivational_quote_en}"
                  </div>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="border-red-200 dark:border-red-900"><CardContent className="p-4 flex items-center gap-3">
            <div className="p-3 rounded-xl bg-red-500/10"><AlertTriangle className="h-5 w-5 text-red-500" /></div>
            <div><p className="text-2xl font-bold text-red-500">{overdueDeadlines.length}</p><p className="text-xs text-muted-foreground">{isRTL ? 'متأخرة' : 'Overdue'}</p></div>
          </CardContent></Card>
          <Card className="border-yellow-200 dark:border-yellow-900"><CardContent className="p-4 flex items-center gap-3">
            <div className="p-3 rounded-xl bg-yellow-500/10"><Clock className="h-5 w-5 text-yellow-500" /></div>
            <div><p className="text-2xl font-bold text-yellow-500">{upcomingDeadlines.length}</p><p className="text-xs text-muted-foreground">{isRTL ? 'قادمة' : 'Upcoming'}</p></div>
          </CardContent></Card>
          <Card className="border-blue-200 dark:border-blue-900"><CardContent className="p-4 flex items-center gap-3">
            <div className="p-3 rounded-xl bg-blue-500/10"><UserCheck className="h-5 w-5 text-blue-500" /></div>
            <div><p className="text-2xl font-bold text-blue-500">{deadlines.filter(d => (d as any).is_advisor_assigned).length}</p><p className="text-xs text-muted-foreground">{isRTL ? 'من المشرف' : 'Advisor'}</p></div>
          </CardContent></Card>
          <Card><CardContent className="p-4 flex items-center gap-3">
            <div className="p-3 rounded-xl bg-primary/10"><CalendarDays className="h-5 w-5 text-primary" /></div>
            <div><p className="text-2xl font-bold">{deadlines.length}</p><p className="text-xs text-muted-foreground">{isRTL ? 'الكل' : 'Total'}</p></div>
          </CardContent></Card>
        </div>

        {/* Filter */}
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-muted-foreground" />
          {['all', 'personal', 'advisor'].map(f => (
            <Button key={f} variant={filterType === f ? 'default' : 'outline'} size="sm" onClick={() => setFilterType(f as any)}>
              {f === 'all' ? (isRTL ? 'الكل' : 'All') : f === 'personal' ? (isRTL ? 'شخصية' : 'Personal') : (isRTL ? 'من المشرف' : 'Advisor')}
            </Button>
          ))}
        </div>

        {/* Tabs */}
        <Tabs defaultValue="list" className="space-y-4">
          <TabsList>
            <TabsTrigger value="list" className="gap-2"><List className="h-4 w-4" />{isRTL ? 'قائمة' : 'List'}</TabsTrigger>
            <TabsTrigger value="calendar" className="gap-2"><Calendar className="h-4 w-4" />{isRTL ? 'تقويم' : 'Calendar'}</TabsTrigger>
          </TabsList>

          <TabsContent value="list" className="space-y-3">
            {filteredDeadlines.length === 0 ? (
              <Card><CardContent className="p-8 text-center text-muted-foreground">
                <CalendarDays className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p className="font-medium">{isRTL ? 'لا توجد مواعيد نهائية' : 'No deadlines'}</p>
              </CardContent></Card>
            ) : (
              <AnimatePresence>
                {filteredDeadlines.map((deadline) => {
                  const status = getDeadlineStatus(deadline.due_date);
                  const config = statusConfig[status];
                  const StatusIcon = config.icon;
                  const title = isRTL ? (deadline.title_ar || deadline.title) : deadline.title;
                  return (
                    <motion.div key={deadline.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -100 }} layout>
                      <Card className={`transition-all hover:shadow-md ${status === 'overdue' ? 'border-red-300 dark:border-red-800' : status === 'urgent' ? 'border-orange-300 dark:border-orange-800' : ''}`}>
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between">
                            <div className="flex items-start gap-3">
                              <div className={`p-2 rounded-lg ${config.bgColor}`}><StatusIcon className={`h-5 w-5 ${config.color}`} /></div>
                              <div>
                                <h3 className="font-semibold">{title}</h3>
                                {(deadline as any).academic_period && (
                                  <Badge variant="outline" className="text-xs mb-1">
                                    {(deadline as any).academic_period}
                                  </Badge>
                                )}
                                <div className="flex flex-wrap items-center gap-2 mt-1 text-sm text-muted-foreground">
                                  {(deadline as any).start_date && (deadline as any).end_date ? (
                                    <>
                                      <span className="flex items-center gap-1">
                                        <Clock className="h-3 w-3" />
                                        {isRTL ? 'من' : 'From'} {formatDate((deadline as any).start_date)} {isRTL ? 'إلى' : 'to'} {formatDate((deadline as any).end_date)}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{formatDate(deadline.due_date)}</span>
                                  )}
                                  {deadline.course && <Badge variant="secondary" className="text-xs"><BookOpen className="h-3 w-3 mr-1" />{deadline.course.code}</Badge>}
                                  {(deadline as any).is_advisor_assigned && <Badge variant="outline" className="text-xs border-blue-500"><UserCheck className="h-3 w-3 mr-1" />{isRTL ? 'مشرف' : 'Advisor'}</Badge>}
                                  {(deadline as any).status && (
                                    <Badge 
                                      variant={(deadline as any).status === 'expired' ? 'destructive' : (deadline as any).status === 'completed' ? 'secondary' : 'default'}
                                      className="text-xs"
                                    >
                                      {(deadline as any).status === 'expired' ? (isRTL ? 'منتهية' : 'Expired') :
                                       (deadline as any).status === 'completed' ? (isRTL ? 'مكتملة' : 'Completed') :
                                       (isRTL ? 'حالية' : 'Current')}
                                    </Badge>
                                  )}
                                </div>
                                <p className={`text-sm mt-1 font-medium ${config.color}`}>
                                  {getDaysRemaining((deadline as any).end_date || deadline.due_date)}
                                </p>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <Button size="icon" variant="ghost" onClick={() => handleComplete(deadline.id)} className="text-green-500 hover:text-green-600 hover:bg-green-500/10"><CheckCircle2 className="h-5 w-5" /></Button>
                              <Button size="icon" variant="ghost" onClick={() => handleDelete(deadline.id)} className="text-red-500 hover:text-red-600 hover:bg-red-500/10"><Trash2 className="h-5 w-5" /></Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            )}
          </TabsContent>

          <TabsContent value="calendar">
            <DeadlineCalendar deadlines={filteredDeadlines} />
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
