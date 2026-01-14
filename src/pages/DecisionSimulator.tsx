import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useLanguageStore } from '@/stores/languageStore';
import { useSimulatorData, Course } from '@/hooks/useSimulatorData';
import { useSimulatorAI } from '@/hooks/useSimulatorAI';
import { useToast } from '@/hooks/use-toast';
import { 
  Calculator, TrendingUp, TrendingDown, AlertTriangle, 
  CheckCircle2, RotateCcw, BookOpen, GraduationCap, Calendar, Loader2,
  Save, FolderOpen, Trash2, Sparkles, Brain, FileText, Download,
  Target, Minus, RefreshCw, BarChart3, Play
} from 'lucide-react';

interface SimulationCourse extends Course {
  expectedGrade: number;
}

// Syrian Private University Grading Scale
const gradeToPoints: Record<string, number> = {
  'A+': 4.0,
  'A': 3.75,
  'A-': 3.50,
  'B+': 3.25,
  'B': 3.0,
  'B-': 2.75,
  'C+': 2.50,
  'C': 2.25,
  'C-': 2.00,
  'D+': 1.75,
  'D': 1.50,
  'F': 0.0,
};

const pointsToGrade = (points: number): string => {
  if (points >= 4.0) return 'A+';
  if (points >= 3.75) return 'A';
  if (points >= 3.50) return 'A-';
  if (points >= 3.25) return 'B+';
  if (points >= 3.0) return 'B';
  if (points >= 2.75) return 'B-';
  if (points >= 2.50) return 'C+';
  if (points >= 2.25) return 'C';
  if (points >= 2.00) return 'C-';
  if (points >= 1.75) return 'D+';
  if (points >= 1.50) return 'D';
  return 'F';
};

export default function DecisionSimulator() {
  const { language } = useLanguageStore();
  const isRTL = language === 'ar';
  const { toast } = useToast();
  const { availableCourses, completedCourses, currentGpa, completedCredits, gpaEligibleHours, isLoading } = useSimulatorData();
  const { 
    scenarios, 
    scenariosLoading, 
    analyzeSimulation, 
    analyzeDrop,
    analyzeRetake,
    saveScenario, 
    deleteScenario, 
    loadScenario,
    isLoading: aiLoading 
  } = useSimulatorAI();

  const totalRequiredCredits = 173;
  const [activeTab, setActiveTab] = useState('future');
  const [selectedCourses, setSelectedCourses] = useState<SimulationCourse[]>([]);
  const [scenarioName, setScenarioName] = useState('');
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [showLoadDialog, setShowLoadDialog] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<any>(null);
  const [showAnalysis, setShowAnalysis] = useState(false);
  
  // Drop simulation state
  const [selectedDropCourse, setSelectedDropCourse] = useState<string>('');
  const [dropAnalysis, setDropAnalysis] = useState<any>(null);
  
  // Retake simulation state
  const [selectedRetakeCourse, setSelectedRetakeCourse] = useState<string>('');
  const [retakeTargetGrade, setRetakeTargetGrade] = useState<number>(3.0);
  const [retakeAnalysis, setRetakeAnalysis] = useState<any>(null);

  const texts = {
    title: isRTL ? 'محاكي القرارات الأكاديمية' : 'Academic Decision Simulator',
    subtitle: isRTL ? 'جرب سيناريوهات مختلفة وشاهد تأثيرها على معدلك' : 'Test different scenarios and see their impact on your GPA',
    futureTab: isRTL ? 'مقررات مستقبلية' : 'Future Courses',
    dropTab: isRTL ? 'محاكاة الانسحاب' : 'Drop Simulation',
    retakeTab: isRTL ? 'إعادة المقرر' : 'Retake Course',
    scenariosTab: isRTL ? 'السيناريوهات المحفوظة' : 'Saved Scenarios',
    currentStats: isRTL ? 'إحصائياتك الحالية' : 'Your Current Stats',
    currentGPA: isRTL ? 'المعدل الحالي' : 'Current GPA',
    completedCredits: isRTL ? 'الساعات المكتسبة' : 'Completed Credits',
    addCourse: isRTL ? 'إضافة مقرر' : 'Add Course',
    selectCourse: isRTL ? 'اختر مقرراً' : 'Select a course',
    expectedGrade: isRTL ? 'الدرجة المتوقعة' : 'Expected Grade',
    results: isRTL ? 'النتائج المتوقعة' : 'Expected Results',
    newGPA: isRTL ? 'المعدل الجديد' : 'New GPA',
    gpaChange: isRTL ? 'التغير في المعدل' : 'GPA Change',
    graduationProgress: isRTL ? 'نسبة إتمام التخرج' : 'Graduation Progress',
    remainingCredits: isRTL ? 'الساعات المتبقية' : 'Remaining Credits',
    reset: isRTL ? 'إعادة تعيين' : 'Reset',
    noCourses: isRTL ? 'أضف مقررات لبدء المحاكاة' : 'Add courses to start simulation',
    credits: isRTL ? 'ساعة' : 'credits',
    saveScenario: isRTL ? 'حفظ السيناريو' : 'Save Scenario',
    loadScenario: isRTL ? 'تحميل سيناريو' : 'Load Scenario',
    scenarioName: isRTL ? 'اسم السيناريو' : 'Scenario Name',
    save: isRTL ? 'حفظ' : 'Save',
    cancel: isRTL ? 'إلغاء' : 'Cancel',
    noScenarios: isRTL ? 'لا توجد سيناريوهات محفوظة' : 'No saved scenarios',
    analyzeAI: isRTL ? 'تحليل ذكي' : 'AI Analysis',
    analyzing: isRTL ? 'جاري التحليل...' : 'Analyzing...',
    savedScenarios: isRTL ? 'السيناريوهات المحفوظة' : 'Saved Scenarios',
    delete: isRTL ? 'حذف' : 'Delete',
    load: isRTL ? 'تحميل' : 'Load',
    selectCourseToDrop: isRTL ? 'اختر المقرر للانسحاب منه' : 'Select course to drop',
    simulateDrop: isRTL ? 'محاكاة الانسحاب' : 'Simulate Drop',
    selectCourseToRetake: isRTL ? 'اختر المقرر لإعادته' : 'Select course to retake',
    targetGrade: isRTL ? 'الدرجة المستهدفة' : 'Target Grade',
    simulateRetake: isRTL ? 'محاكاة الإعادة' : 'Simulate Retake',
    runSimulation: isRTL ? 'تشغيل المحاكاة' : 'Run Simulation',
  };

  const addCourse = (courseId: string) => {
    const course = availableCourses.find(c => c.id === courseId);
    if (course && !selectedCourses.find(c => c.id === courseId)) {
      setSelectedCourses(prev => [...prev, { ...course, expectedGrade: 3.0 }]);
    }
  };

  const removeCourse = (courseId: string) => {
    setSelectedCourses(prev => prev.filter(c => c.id !== courseId));
  };

  const updateGrade = (courseId: string, grade: number) => {
    setSelectedCourses(prev =>
      prev.map(c => c.id === courseId ? { ...c, expectedGrade: grade } : c)
    );
  };

  const calculateNewGPA = () => {
    const currentPoints = currentGpa * gpaEligibleHours;
    const newPoints = selectedCourses.reduce((sum, c) => sum + (c.expectedGrade * c.credits), 0);
    const newCredits = selectedCourses.reduce((sum, c) => sum + c.credits, 0);
    const totalGpaCredits = gpaEligibleHours + newCredits;
    return totalGpaCredits > 0 ? (currentPoints + newPoints) / totalGpaCredits : 0;
  };

  const newGPA = calculateNewGPA();
  const gpaChange = newGPA - currentGpa;
  const newCompletedCredits = completedCredits + selectedCourses.reduce((sum, c) => sum + c.credits, 0);
  const remainingCredits = totalRequiredCredits - newCompletedCredits;
  const graduationProgress = (newCompletedCredits / totalRequiredCredits) * 100;

  const getRiskLevel = () => {
    if (newGPA >= 3.5) return { level: 'safe', color: 'text-green-500', bgColor: 'bg-green-500/10', icon: CheckCircle2 };
    if (newGPA >= 2.5) return { level: 'warning', color: 'text-yellow-500', bgColor: 'bg-yellow-500/10', icon: AlertTriangle };
    return { level: 'danger', color: 'text-red-500', bgColor: 'bg-red-500/10', icon: AlertTriangle };
  };

  const risk = getRiskLevel();

  const handleSave = async () => {
    if (!scenarioName.trim()) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL ? 'يرجى إدخال اسم السيناريو' : 'Please enter a scenario name',
        variant: 'destructive',
      });
      return;
    }

    await saveScenario.mutateAsync({
      name: scenarioName,
      simulation_type: activeTab,
      courses_data: selectedCourses,
      current_gpa: currentGpa,
      projected_gpa: newGPA,
      current_credits: completedCredits,
      projected_credits: newCompletedCredits,
      risk_level: risk.level,
      ai_analysis: aiAnalysis,
    });

    setShowSaveDialog(false);
    setScenarioName('');
    toast({
      title: isRTL ? 'تم الحفظ ✓' : 'Saved ✓',
      description: isRTL ? 'تم حفظ السيناريو بنجاح' : 'Scenario saved successfully',
    });
  };

  const handleLoad = (scenarioId: string) => {
    const scenario = loadScenario(scenarioId);
    if (scenario) {
      const coursesData = (scenario.courses_data as unknown) as SimulationCourse[];
      setSelectedCourses(coursesData || []);
      if (scenario.ai_analysis) {
        setAiAnalysis(scenario.ai_analysis);
        setShowAnalysis(true);
      }
      if (scenario.simulation_type) {
        setActiveTab(scenario.simulation_type);
      }
      setShowLoadDialog(false);
      toast({
        title: isRTL ? 'تم التحميل ✓' : 'Loaded ✓',
        description: scenario.name,
      });
    }
  };

  const handleAnalysis = async () => {
    if (selectedCourses.length === 0) {
      toast({
        title: isRTL ? 'تنبيه' : 'Notice',
        description: isRTL ? 'أضف مقررات أولاً للتحليل' : 'Add courses first for analysis',
        variant: 'destructive',
      });
      return;
    }

    const result = await analyzeSimulation.mutateAsync({
      courses: selectedCourses.map(c => ({
        id: c.id,
        code: c.code,
        name: c.name,
        name_ar: c.name_ar,
        credits: c.credits,
        expectedGrade: c.expectedGrade,
      })),
      scenarioType: 'future',
    });

    if (result) {
      setAiAnalysis(result);
      setShowAnalysis(true);
    }
  };

  const handleDropSimulation = async () => {
    if (!selectedDropCourse) {
      toast({
        title: isRTL ? 'تنبيه' : 'Notice',
        description: isRTL ? 'اختر مقرراً للانسحاب' : 'Select a course to drop',
        variant: 'destructive',
      });
      return;
    }

    const result = await analyzeDrop.mutateAsync(selectedDropCourse);
    if (result) {
      setDropAnalysis(result);
    }
  };

  const handleRetakeSimulation = async () => {
    if (!selectedRetakeCourse) {
      toast({
        title: isRTL ? 'تنبيه' : 'Notice',
        description: isRTL ? 'اختر مقرراً لإعادته' : 'Select a course to retake',
        variant: 'destructive',
      });
      return;
    }

    const result = await analyzeRetake.mutateAsync({ 
      courseCode: selectedRetakeCourse, 
      targetGrade: retakeTargetGrade 
    });
    if (result) {
      setRetakeAnalysis(result);
    }
  };

  if (isLoading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="p-4 md:p-6 space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div>
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-gradient-to-br from-primary to-secondary text-white shadow-lg">
                <Calculator className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                  {texts.title}
                </h1>
                <p className="text-muted-foreground">{texts.subtitle}</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Dialog open={showLoadDialog} onOpenChange={setShowLoadDialog}>
              <DialogTrigger asChild>
                <Button variant="outline" className="gap-2">
                  <FolderOpen className="h-4 w-4" />
                  {texts.loadScenario}
                  {scenarios.length > 0 && (
                    <Badge variant="secondary" className="ms-1">{scenarios.length}</Badge>
                  )}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader>
                  <DialogTitle>{texts.savedScenarios}</DialogTitle>
                  <DialogDescription>
                    {isRTL ? 'اختر سيناريو لتحميله' : 'Select a scenario to load'}
                  </DialogDescription>
                </DialogHeader>
                <ScrollArea className="max-h-[400px]">
                  {scenariosLoading ? (
                    <div className="space-y-2">
                      {[1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full" />)}
                    </div>
                  ) : scenarios.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>{texts.noScenarios}</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {scenarios.map((scenario: any) => (
                        <Card key={scenario.id} className="hover:shadow-md transition-shadow">
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between">
                              <div>
                                <h4 className="font-semibold">{scenario.name}</h4>
                                <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                                  <span>{scenario.projected_gpa?.toFixed(2)} GPA</span>
                                  <Badge variant={scenario.simulation_type === 'future' ? 'default' : 'secondary'}>
                                    {scenario.simulation_type === 'future' 
                                      ? (isRTL ? 'مستقبلي' : 'Future')
                                      : scenario.simulation_type === 'drop' 
                                        ? (isRTL ? 'انسحاب' : 'Drop')
                                        : (isRTL ? 'إعادة' : 'Retake')
                                    }
                                  </Badge>
                                  <Badge variant={
                                    scenario.risk_level === 'safe' ? 'default' :
                                    scenario.risk_level === 'warning' ? 'secondary' : 'destructive'
                                  }>
                                    {scenario.risk_level}
                                  </Badge>
                                </div>
                                <p className="text-xs text-muted-foreground mt-1">
                                  {new Date(scenario.created_at).toLocaleDateString()}
                                </p>
                              </div>
                              <div className="flex items-center gap-2">
                                <Button size="sm" variant="outline" onClick={() => handleLoad(scenario.id)}>
                                  <Download className="h-4 w-4" />
                                </Button>
                                <Button size="sm" variant="ghost" className="text-destructive" onClick={() => deleteScenario.mutate(scenario.id)}>
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </DialogContent>
            </Dialog>

            <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
              <DialogTrigger asChild>
                <Button variant="outline" className="gap-2" disabled={selectedCourses.length === 0 && !dropAnalysis && !retakeAnalysis}>
                  <Save className="h-4 w-4" />
                  {texts.saveScenario}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{texts.saveScenario}</DialogTitle>
                  <DialogDescription>
                    {isRTL ? 'احفظ السيناريو الحالي للرجوع إليه لاحقاً' : 'Save current scenario for later'}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div>
                    <label className="text-sm font-medium">{texts.scenarioName}</label>
                    <Input
                      value={scenarioName}
                      onChange={(e) => setScenarioName(e.target.value)}
                      placeholder={isRTL ? 'مثال: خطة الفصل القادم' : 'e.g., Next semester plan'}
                      className="mt-1"
                    />
                  </div>
                  <div className="p-4 rounded-lg bg-muted/50">
                    <p className="text-sm text-muted-foreground mb-2">
                      {isRTL ? 'ملخص السيناريو:' : 'Scenario Summary:'}
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div>{isRTL ? 'النوع:' : 'Type:'} {activeTab}</div>
                      <div>{isRTL ? 'المعدل المتوقع:' : 'Projected GPA:'} {newGPA.toFixed(2)}</div>
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setShowSaveDialog(false)}>{texts.cancel}</Button>
                  <Button onClick={handleSave} disabled={saveScenario.isPending}>
                    {saveScenario.isPending ? <Loader2 className="h-4 w-4 animate-spin me-2" /> : <Save className="h-4 w-4 me-2" />}
                    {texts.save}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </motion.div>

        {/* Current Stats */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <GraduationCap className="h-5 w-5 text-primary" />
              {texts.currentStats}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="p-4 rounded-lg bg-primary/10 text-center">
                <p className="text-2xl font-bold text-primary">{currentGpa.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">{texts.currentGPA}</p>
              </div>
              <div className="p-4 rounded-lg bg-secondary/10 text-center">
                <p className="text-2xl font-bold text-secondary">{completedCredits}</p>
                <p className="text-xs text-muted-foreground">{texts.completedCredits}</p>
              </div>
              <div className="p-4 rounded-lg bg-muted text-center">
                <p className="text-2xl font-bold">{totalRequiredCredits}</p>
                <p className="text-xs text-muted-foreground">{isRTL ? 'إجمالي الساعات' : 'Total Credits'}</p>
              </div>
              <div className="p-4 rounded-lg bg-muted text-center">
                <p className="text-2xl font-bold">{totalRequiredCredits - completedCredits}</p>
                <p className="text-xs text-muted-foreground">{texts.remainingCredits}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid grid-cols-4 bg-muted/50">
            <TabsTrigger value="future" className="gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-secondary data-[state=active]:text-white">
              <Target className="h-4 w-4" />
              <span className="hidden sm:inline">{texts.futureTab}</span>
            </TabsTrigger>
            <TabsTrigger value="drop" className="gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-orange-500 data-[state=active]:to-red-500 data-[state=active]:text-white">
              <Minus className="h-4 w-4" />
              <span className="hidden sm:inline">{texts.dropTab}</span>
            </TabsTrigger>
            <TabsTrigger value="retake" className="gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-green-500 data-[state=active]:to-emerald-500 data-[state=active]:text-white">
              <RefreshCw className="h-4 w-4" />
              <span className="hidden sm:inline">{texts.retakeTab}</span>
            </TabsTrigger>
            <TabsTrigger value="scenarios" className="gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-purple-500 data-[state=active]:to-pink-500 data-[state=active]:text-white">
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">{texts.scenariosTab}</span>
              {scenarios.length > 0 && <Badge variant="secondary" className="ms-1">{scenarios.length}</Badge>}
            </TabsTrigger>
          </TabsList>

          {/* Future Courses Tab */}
          <TabsContent value="future" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <BookOpen className="h-5 w-5 text-secondary" />
                      {isRTL ? 'إضافة مقررات مستقبلية' : 'Add Future Courses'}
                    </CardTitle>
                    <CardDescription>
                      {isRTL ? 'أضف المقررات التي تخطط لأخذها وحدد درجتك المتوقعة' : 'Add courses you plan to take and set expected grades'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Select onValueChange={addCourse}>
                      <SelectTrigger>
                        <SelectValue placeholder={texts.selectCourse} />
                      </SelectTrigger>
                      <SelectContent>
                        {availableCourses
                          .filter(c => !selectedCourses.find(sc => sc.id === c.id))
                          .map(course => (
                            <SelectItem key={course.id} value={course.id}>
                              {course.code} - {isRTL ? (course.name_ar || course.name) : course.name} ({course.credits} {texts.credits})
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>

                    {selectedCourses.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <Calculator className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p>{texts.noCourses}</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <AnimatePresence>
                          {selectedCourses.map(course => (
                            <motion.div
                              key={course.id}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, x: -100 }}
                              className="p-4 rounded-lg border bg-card"
                            >
                              <div className="flex items-start justify-between mb-3">
                                <div>
                                  <h4 className="font-medium">
                                    {course.code} - {isRTL ? (course.name_ar || course.name) : course.name}
                                  </h4>
                                  <p className="text-sm text-muted-foreground">
                                    {course.credits} {texts.credits}
                                  </p>
                                </div>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => removeCourse(course.id)}
                                  className="text-destructive hover:text-destructive"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-sm">{texts.expectedGrade}</span>
                                  <Badge variant="secondary" className="text-lg font-bold">
                                    {pointsToGrade(course.expectedGrade)}
                                  </Badge>
                                </div>
                                <Slider
                                  value={[course.expectedGrade]}
                                  onValueChange={([value]) => updateGrade(course.id, value)}
                                  min={0}
                                  max={4}
                                  step={0.1}
                                  className="py-2"
                                />
                                <div className="flex justify-between text-xs text-muted-foreground">
                                  <span>F (0.0)</span>
                                  <span>A+ (4.0)</span>
                                </div>
                              </div>
                            </motion.div>
                          ))}
                        </AnimatePresence>

                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            className="flex-1"
                            onClick={() => {
                              setSelectedCourses([]);
                              setAiAnalysis(null);
                              setShowAnalysis(false);
                            }}
                          >
                            <RotateCcw className="h-4 w-4 me-2" />
                            {texts.reset}
                          </Button>
                          <Button 
                            onClick={handleAnalysis} 
                            disabled={selectedCourses.length === 0 || aiLoading}
                            className="flex-1 bg-gradient-to-r from-primary to-secondary"
                          >
                            {aiLoading ? <Loader2 className="h-4 w-4 animate-spin me-2" /> : <Brain className="h-4 w-4 me-2" />}
                            {texts.analyzeAI}
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* AI Analysis Results */}
                <AnimatePresence>
                  {showAnalysis && aiAnalysis && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                    >
                      <Card className="border-primary/50">
                        <CardHeader className="bg-gradient-to-r from-primary/10 to-secondary/10">
                          <CardTitle className="flex items-center gap-2">
                            <Sparkles className="h-5 w-5 text-primary" />
                            {isRTL ? 'تحليل الذكاء الاصطناعي' : 'AI Analysis'}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="p-6 space-y-4">
                          {aiAnalysis.risk_assessment && (
                            <div className={`p-4 rounded-lg ${
                              aiAnalysis.risk_assessment.level === 'low' ? 'bg-green-500/10 border-green-500/20' :
                              aiAnalysis.risk_assessment.level === 'medium' ? 'bg-yellow-500/10 border-yellow-500/20' :
                              'bg-red-500/10 border-red-500/20'
                            } border`}>
                              <h4 className="font-semibold mb-2 flex items-center gap-2">
                                <AlertTriangle className={`h-4 w-4 ${
                                  aiAnalysis.risk_assessment.level === 'low' ? 'text-green-500' :
                                  aiAnalysis.risk_assessment.level === 'medium' ? 'text-yellow-500' :
                                  'text-red-500'
                                }`} />
                                {isRTL ? 'تقييم المخاطر' : 'Risk Assessment'}
                              </h4>
                              <p className="text-sm text-muted-foreground">
                                {isRTL ? aiAnalysis.risk_assessment.message_ar : aiAnalysis.risk_assessment.message_en}
                              </p>
                            </div>
                          )}
                          {aiAnalysis.recommendations && aiAnalysis.recommendations.length > 0 && (
                            <div>
                              <h4 className="font-semibold mb-2">{isRTL ? 'التوصيات' : 'Recommendations'}</h4>
                              <ul className="space-y-2">
                                {aiAnalysis.recommendations.map((rec: any, index: number) => (
                                  <li key={index} className="flex items-start gap-2 text-sm">
                                    <CheckCircle2 className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                                    <span>{isRTL ? rec.text_ar : rec.text_en}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Results Sidebar */}
              <div>
                <Card className="sticky top-6">
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <BarChart3 className="h-5 w-5 text-primary" />
                      {texts.results}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="text-center p-6 rounded-xl bg-gradient-to-br from-primary/10 to-secondary/10">
                      <p className="text-sm text-muted-foreground mb-1">{texts.newGPA}</p>
                      <p className="text-5xl font-bold">{newGPA.toFixed(2)}</p>
                      <div className={`flex items-center justify-center gap-1 mt-2 ${risk.color}`}>
                        {gpaChange !== 0 && (
                          <>
                            {gpaChange > 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                            <span className="text-sm font-medium">{gpaChange > 0 ? '+' : ''}{gpaChange.toFixed(2)}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className={`flex items-center gap-3 p-3 rounded-lg ${risk.bgColor}`}>
                      <risk.icon className={`h-5 w-5 ${risk.color}`} />
                      <span className={`text-sm font-medium ${risk.color}`}>
                        {isRTL
                          ? risk.level === 'safe' ? 'أداء ممتاز' : risk.level === 'warning' ? 'تحتاج للتحسين' : 'خطر أكاديمي'
                          : risk.level === 'safe' ? 'Excellent' : risk.level === 'warning' ? 'Needs Improvement' : 'At Risk'
                        }
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm text-muted-foreground">{texts.graduationProgress}</span>
                        <span className="text-sm font-medium">{Math.round(graduationProgress)}%</span>
                      </div>
                      <div className="h-3 bg-muted rounded-full overflow-hidden">
                        <motion.div
                          className="h-full bg-gradient-to-r from-primary to-secondary"
                          initial={{ width: `${(completedCredits / totalRequiredCredits) * 100}%` }}
                          animate={{ width: `${graduationProgress}%` }}
                          transition={{ duration: 0.5 }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3 rounded-lg bg-muted text-center">
                        <p className="text-lg font-bold">{newCompletedCredits}</p>
                        <p className="text-xs text-muted-foreground">{texts.completedCredits}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-muted text-center">
                        <p className="text-lg font-bold">{remainingCredits}</p>
                        <p className="text-xs text-muted-foreground">{texts.remainingCredits}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 p-3 rounded-lg border">
                      <Calendar className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium">{isRTL ? 'التخرج المتوقع' : 'Expected Graduation'}</p>
                        <p className="text-xs text-muted-foreground">
                          {isRTL ? `بعد ${Math.ceil(remainingCredits / 15)} فصول` : `In ${Math.ceil(remainingCredits / 15)} semesters`}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* Drop Simulation Tab */}
          <TabsContent value="drop" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Minus className="h-5 w-5 text-orange-500" />
                    {texts.dropTab}
                  </CardTitle>
                  <CardDescription>
                    {isRTL ? 'اختر مقرراً لمحاكاة تأثير الانسحاب منه' : 'Select a course to simulate dropping it'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Select value={selectedDropCourse} onValueChange={setSelectedDropCourse}>
                    <SelectTrigger>
                      <SelectValue placeholder={texts.selectCourseToDrop} />
                    </SelectTrigger>
                    <SelectContent>
                      {completedCourses.map(course => (
                        <SelectItem key={course.course_code} value={course.course_code}>
                          {course.course_code} - {course.course_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Button 
                    onClick={handleDropSimulation}
                    disabled={!selectedDropCourse || analyzeDrop.isPending}
                    className="w-full bg-gradient-to-r from-orange-500 to-red-500"
                  >
                    {analyzeDrop.isPending ? <Loader2 className="h-4 w-4 animate-spin me-2" /> : <Play className="h-4 w-4 me-2" />}
                    {texts.simulateDrop}
                  </Button>
                </CardContent>
              </Card>

              {dropAnalysis && (
                <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
                  <Card className="border-orange-500/50">
                    <CardHeader className="bg-gradient-to-r from-orange-500/10 to-red-500/10">
                      <CardTitle>{isRTL ? 'نتائج المحاكاة' : 'Simulation Results'}</CardTitle>
                    </CardHeader>
                    <CardContent className="p-6 space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="p-4 rounded-lg bg-muted text-center">
                          <p className="text-2xl font-bold">{dropAnalysis.new_gpa?.toFixed(2) || 'N/A'}</p>
                          <p className="text-xs text-muted-foreground">{isRTL ? 'المعدل الجديد' : 'New GPA'}</p>
                        </div>
                        <div className="p-4 rounded-lg bg-muted text-center">
                          <p className="text-2xl font-bold">{dropAnalysis.credits_lost || 0}</p>
                          <p className="text-xs text-muted-foreground">{isRTL ? 'ساعات ستخسرها' : 'Credits Lost'}</p>
                        </div>
                      </div>
                      {dropAnalysis.warnings && dropAnalysis.warnings.length > 0 && (
                        <div className="p-4 rounded-lg bg-yellow-500/10 border border-yellow-500/20">
                          <h4 className="font-semibold text-yellow-600 mb-2">{isRTL ? 'تحذيرات' : 'Warnings'}</h4>
                          <ul className="space-y-1">
                            {dropAnalysis.warnings.map((warning: string, i: number) => (
                              <li key={i} className="text-sm flex items-start gap-2">
                                <AlertTriangle className="h-4 w-4 text-yellow-500 mt-0.5" />
                                {warning}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </div>
          </TabsContent>

          {/* Retake Simulation Tab */}
          <TabsContent value="retake" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <RefreshCw className="h-5 w-5 text-green-500" />
                    {texts.retakeTab}
                  </CardTitle>
                  <CardDescription>
                    {isRTL ? 'اختر مقرراً لمحاكاة إعادته بدرجة أفضل' : 'Select a course to simulate retaking with a better grade'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <Select value={selectedRetakeCourse} onValueChange={setSelectedRetakeCourse}>
                    <SelectTrigger>
                      <SelectValue placeholder={texts.selectCourseToRetake} />
                    </SelectTrigger>
                    <SelectContent>
                      {completedCourses.filter(c => c.isFailed || (c.final_grade !== null && c.final_grade < 70)).map(course => (
                        <SelectItem key={course.course_code} value={course.course_code}>
                          {course.course_code} - {course.letter_grade || 'F'} ({course.final_grade || 0}%)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">{texts.targetGrade}</span>
                      <Badge variant="secondary" className="text-lg font-bold">
                        {pointsToGrade(retakeTargetGrade)}
                      </Badge>
                    </div>
                    <Slider
                      value={[retakeTargetGrade]}
                      onValueChange={([value]) => setRetakeTargetGrade(value)}
                      min={1.5}
                      max={4}
                      step={0.25}
                      className="py-2"
                    />
                  </div>

                  <Button 
                    onClick={handleRetakeSimulation}
                    disabled={!selectedRetakeCourse || analyzeRetake.isPending}
                    className="w-full bg-gradient-to-r from-green-500 to-emerald-500"
                  >
                    {analyzeRetake.isPending ? <Loader2 className="h-4 w-4 animate-spin me-2" /> : <Play className="h-4 w-4 me-2" />}
                    {texts.simulateRetake}
                  </Button>
                </CardContent>
              </Card>

              {retakeAnalysis && (
                <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
                  <Card className="border-green-500/50">
                    <CardHeader className="bg-gradient-to-r from-green-500/10 to-emerald-500/10">
                      <CardTitle>{isRTL ? 'نتائج المحاكاة' : 'Simulation Results'}</CardTitle>
                    </CardHeader>
                    <CardContent className="p-6 space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="p-4 rounded-lg bg-muted text-center">
                          <p className="text-2xl font-bold text-green-500">{retakeAnalysis.new_gpa?.toFixed(2) || 'N/A'}</p>
                          <p className="text-xs text-muted-foreground">{isRTL ? 'المعدل الجديد' : 'New GPA'}</p>
                        </div>
                        <div className="p-4 rounded-lg bg-muted text-center">
                          <p className={`text-2xl font-bold ${(retakeAnalysis.gpa_improvement || 0) > 0 ? 'text-green-500' : ''}`}>
                            +{retakeAnalysis.gpa_improvement?.toFixed(2) || '0.00'}
                          </p>
                          <p className="text-xs text-muted-foreground">{isRTL ? 'التحسن في المعدل' : 'GPA Improvement'}</p>
                        </div>
                      </div>
                      {retakeAnalysis.recommendation && (
                        <div className="p-4 rounded-lg bg-green-500/10 border border-green-500/20">
                          <p className="text-sm">{retakeAnalysis.recommendation}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </div>
          </TabsContent>

          {/* Saved Scenarios Tab */}
          <TabsContent value="scenarios" className="space-y-6">
            {scenarios.length === 0 ? (
              <Card>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <FileText className="h-16 w-16 text-muted-foreground/50 mb-4" />
                  <h3 className="text-lg font-medium">{texts.noScenarios}</h3>
                  <p className="text-muted-foreground text-sm mt-1">
                    {isRTL ? 'أنشئ سيناريوهات باستخدام التبويبات الأخرى واحفظها هنا' : 'Create scenarios using other tabs and save them here'}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {scenarios.map((scenario: any) => (
                  <motion.div
                    key={scenario.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    whileHover={{ y: -5 }}
                  >
                    <Card className="hover:shadow-lg transition-all">
                      <CardHeader>
                        <div className="flex items-start justify-between">
                          <div>
                            <CardTitle className="text-lg">{scenario.name}</CardTitle>
                            <CardDescription>
                              {new Date(scenario.created_at).toLocaleDateString()}
                            </CardDescription>
                          </div>
                          <Badge variant={
                            scenario.risk_level === 'safe' ? 'default' :
                            scenario.risk_level === 'warning' ? 'secondary' : 'destructive'
                          }>
                            {scenario.risk_level}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent>
                        <div className="grid grid-cols-2 gap-4 mb-4">
                          <div className="text-center">
                            <p className="text-2xl font-bold text-primary">{scenario.projected_gpa?.toFixed(2)}</p>
                            <p className="text-xs text-muted-foreground">{isRTL ? 'المعدل المتوقع' : 'Projected GPA'}</p>
                          </div>
                          <div className="text-center">
                            <p className="text-2xl font-bold">{scenario.projected_credits}</p>
                            <p className="text-xs text-muted-foreground">{isRTL ? 'الساعات' : 'Credits'}</p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" className="flex-1" onClick={() => handleLoad(scenario.id)}>
                            <Download className="h-4 w-4 me-2" />
                            {texts.load}
                          </Button>
                          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => deleteScenario.mutate(scenario.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
