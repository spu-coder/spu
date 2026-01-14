/**
 * Academic Tools - Merged GPA Calculator & Decision Simulator
 * Features: GPA calculation, course simulation, grade scale, AI analysis
 */
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MainLayout } from '@/components/layout/MainLayout';
import { CardGlass, CardContent, CardDescription, CardHeader, CardTitle, Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Slider } from '@/components/ui/slider';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useLanguageStore } from '@/stores/languageStore';
import { useToast } from '@/hooks/use-toast';
import { useAcademicAnalysis } from '@/hooks/api/useAcademicAnalysis';
import { useAcademicRecord } from '@/hooks/useAcademicRecord';
import { useSimulatorData, Course } from '@/hooks/useSimulatorData';
import { useSimulatorAI } from '@/hooks/useSimulatorAI';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { 
  Calculator, Plus, Trash2, TrendingUp, TrendingDown, 
  GraduationCap, Target, Award, RotateCcw, BookOpen, 
  AlertTriangle, Sparkles, Brain, Lightbulb, CheckCircle2,
  Calendar, Info, Scale, Save, FolderOpen, Loader2
} from 'lucide-react';

interface CalcCourse {
  id: string;
  name: string;
  credits: number;
  grade: string;
}

interface SimulationCourse extends Course {
  expectedGrade: number;
}

// Syrian Private University Grading Scale - Complete
const GRADE_SCALE = [
  { letter: 'A+', points: 4.00, minPercent: 98, maxPercent: 100, status: 'ممتاز', statusEn: 'Excellent' },
  { letter: 'A', points: 3.75, minPercent: 95, maxPercent: 97, status: 'ممتاز', statusEn: 'Excellent' },
  { letter: 'A-', points: 3.50, minPercent: 90, maxPercent: 94, status: 'جيد جداً', statusEn: 'Very Good' },
  { letter: 'B+', points: 3.25, minPercent: 85, maxPercent: 89, status: 'جيد جداً', statusEn: 'Very Good' },
  { letter: 'B', points: 3.00, minPercent: 80, maxPercent: 84, status: 'جيد', statusEn: 'Good' },
  { letter: 'B-', points: 2.75, minPercent: 75, maxPercent: 79, status: 'جيد', statusEn: 'Good' },
  { letter: 'C+', points: 2.50, minPercent: 70, maxPercent: 74, status: 'مقبول', statusEn: 'Acceptable' },
  { letter: 'C', points: 2.25, minPercent: 65, maxPercent: 69, status: 'مقبول', statusEn: 'Acceptable' },
  { letter: 'C-', points: 2.00, minPercent: 60, maxPercent: 64, status: 'مقبول', statusEn: 'Acceptable' },
  { letter: 'D+', points: 1.75, minPercent: 55, maxPercent: 59, status: 'نجاح مشروط', statusEn: 'Conditional Pass' },
  { letter: 'D', points: 1.50, minPercent: 50, maxPercent: 54, status: 'نجاح مشروط', statusEn: 'Conditional Pass' },
  { letter: 'F', points: 0.00, minPercent: 0, maxPercent: 49, status: 'راسب', statusEn: 'Fail' },
];

const SPECIAL_GRADES = [
  { letter: 'Z', status: 'محروم', statusEn: 'Deprived', points: null },
  { letter: 'W', status: 'منسحب', statusEn: 'Withdrawn', points: null },
  { letter: 'I', status: 'غير مكتمل', statusEn: 'Incomplete', points: null },
];

const gradePoints: Record<string, number> = {
  'A+': 4.0, 'A': 3.75, 'A-': 3.50,
  'B+': 3.25, 'B': 3.0, 'B-': 2.75,
  'C+': 2.50, 'C': 2.25, 'C-': 2.00,
  'D+': 1.75, 'D': 1.50, 'F': 0.0,
};

const gradeOptions = Object.keys(gradePoints);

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

export default function AcademicTools() {
  const { language } = useLanguageStore();
  const { toast } = useToast();
  const isRTL = language === 'ar';
  const { summary, isLoading: academicLoading } = useAcademicRecord();
  const { isLoading, getRiskAssessment, projectGrades, simulateRetake } = useAcademicAnalysis();
  const { availableCourses, currentGpa, completedCredits, gpaEligibleHours } = useSimulatorData();
  const { 
    scenarios, 
    scenariosLoading, 
    saveScenario, 
    deleteScenario, 
    loadScenario 
  } = useSimulatorAI();

  const [activeTab, setActiveTab] = useState('calculator');
  
  // Calculator state
  const [courses, setCourses] = useState<CalcCourse[]>([
    { id: '1', name: '', credits: 3, grade: 'B+' },
  ]);
  const [previousGpa, setPreviousGpa] = useState<number>(summary?.cumulativeGPA || 0);
  // Use totalCompletedHours (official total hours) as previous credits
  const [previousCredits, setPreviousCredits] = useState<number>(summary?.totalCompletedHours || 0);
  const [riskData, setRiskData] = useState<any>(null);

  
  // Simulator state
  const [selectedCourses, setSelectedCourses] = useState<SimulationCourse[]>([]);
  const totalRequiredCredits = 173;

  // Scenario save/load state
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [showLoadDialog, setShowLoadDialog] = useState(false);
  const [scenarioName, setScenarioName] = useState('');

  // Update previous values when summary changes
  useEffect(() => {
    if (summary) {
      setPreviousGpa(summary.cumulativeGPA || 0);
      setPreviousCredits(summary.totalCompletedHours || 0);
    }
  }, [summary]);

  const texts = {
    title: isRTL ? 'الأدوات الأكاديمية' : 'Academic Tools',
    subtitle: isRTL ? 'حاسبة المعدل ومحاكي القرارات' : 'GPA Calculator & Decision Simulator',
    calculator: isRTL ? 'حاسبة المعدل' : 'GPA Calculator',
    simulator: isRTL ? 'محاكي القرارات' : 'Decision Simulator',
    gradeScale: isRTL ? 'مقياس الدرجات' : 'Grade Scale',
    courseName: isRTL ? 'اسم المقرر' : 'Course Name',
    credits: isRTL ? 'الساعات' : 'Credits',
    grade: isRTL ? 'الدرجة' : 'Grade',
    addCourse: isRTL ? 'إضافة مقرر' : 'Add Course',
    reset: isRTL ? 'إعادة تعيين' : 'Reset',
    semesterGpa: isRTL ? 'معدل الفصل' : 'Semester GPA',
    cumulativeGpa: isRTL ? 'المعدل التراكمي' : 'Cumulative GPA',
    totalCredits: isRTL ? 'مجموع الساعات' : 'Total Credits',
    previousGpa: isRTL ? 'المعدل السابق' : 'Previous GPA',
    previousCredits: isRTL ? 'الساعات السابقة' : 'Previous Credits',
    yourResult: isRTL ? 'نتيجتك' : 'Your Result',
    excellent: isRTL ? 'ممتاز' : 'Excellent',
    veryGood: isRTL ? 'جيد جداً' : 'Very Good',
    good: isRTL ? 'جيد' : 'Good',
    acceptable: isRTL ? 'مقبول' : 'Acceptable',
    weak: isRTL ? 'ضعيف' : 'Weak',
    letterGrade: isRTL ? 'المكافئ الحرفي' : 'Letter Grade',
    pointValue: isRTL ? 'القيمة النقطية' : 'Point Value',
    percentRange: isRTL ? 'العلامة المئوية' : 'Percentage',
    status: isRTL ? 'الحالة' : 'Status',
    specialCases: isRTL ? 'الحالات الخاصة' : 'Special Cases',
    selectCourse: isRTL ? 'اختر مقرراً' : 'Select a course',
    expectedGrade: isRTL ? 'الدرجة المتوقعة' : 'Expected Grade',
    newGPA: isRTL ? 'المعدل الجديد' : 'New GPA',
    gpaChange: isRTL ? 'التغير في المعدل' : 'GPA Change',
    graduationProgress: isRTL ? 'نسبة إتمام التخرج' : 'Graduation Progress',
    remainingCredits: isRTL ? 'الساعات المتبقية' : 'Remaining Credits',
    noCourses: isRTL ? 'أضف مقررات لبدء المحاكاة' : 'Add courses to start simulation',
    remove: isRTL ? 'حذف' : 'Remove',
    analyzeRisk: isRTL ? 'تحليل المخاطر' : 'Analyze Risk',
    saveScenario: isRTL ? 'حفظ السيناريو' : 'Save Scenario',
    loadScenario: isRTL ? 'تحميل سيناريو' : 'Load Scenario',
    scenarioName: isRTL ? 'اسم السيناريو' : 'Scenario Name',
    saveSuccess: isRTL ? 'تم حفظ السيناريو بنجاح' : 'Scenario saved successfully',
    loadSuccess: isRTL ? 'تم تحميل السيناريو' : 'Scenario loaded',
    deleteScenario: isRTL ? 'حذف السيناريو' : 'Delete Scenario',
    noScenarios: isRTL ? 'لا توجد سيناريوهات محفوظة' : 'No saved scenarios',
  };

  // Calculator functions
  const addCalcCourse = () => {
    setCourses(prev => [...prev, {
      id: Date.now().toString(),
      name: '',
      credits: 3,
      grade: 'B+',
    }]);
  };

  const removeCalcCourse = (id: string) => {
    if (courses.length > 1) {
      setCourses(prev => prev.filter(c => c.id !== id));
    }
  };

  const updateCalcCourse = (id: string, field: keyof CalcCourse, value: string | number) => {
    setCourses(prev => prev.map(c => 
      c.id === id ? { ...c, [field]: value } : c
    ));
  };

  const calculateSemesterGpa = () => {
    let totalPoints = 0;
    let totalCredits = 0;
    courses.forEach(course => {
      const points = gradePoints[course.grade] || 0;
      totalPoints += points * course.credits;
      totalCredits += course.credits;
    });
    return totalCredits > 0 ? totalPoints / totalCredits : 0;
  };

  const calculateCumulativeGpa = () => {
    const semesterGpa = calculateSemesterGpa();
    const semesterCredits = courses.reduce((sum, c) => sum + c.credits, 0);
    if (previousCredits > 0 && previousGpa > 0) {
      const previousPoints = previousGpa * previousCredits;
      const semesterPoints = semesterGpa * semesterCredits;
      const totalCredits = previousCredits + semesterCredits;
      return (previousPoints + semesterPoints) / totalCredits;
    }
    return semesterGpa;
  };

  const semesterGpa = calculateSemesterGpa();
  const cumulativeGpa = calculateCumulativeGpa();
  // Total credits = previous completed hours + current semester courses hours
  const semesterCredits = courses.reduce((sum, c) => sum + c.credits, 0);
  const totalCalcCredits = previousCredits + semesterCredits;

  const getGpaCategory = (gpa: number) => {
    if (gpa >= 3.7) return { text: texts.excellent, color: 'text-emerald-500', bg: 'bg-emerald-500' };
    if (gpa >= 3.0) return { text: texts.veryGood, color: 'text-blue-500', bg: 'bg-blue-500' };
    if (gpa >= 2.3) return { text: texts.good, color: 'text-amber-500', bg: 'bg-amber-500' };
    if (gpa >= 2.0) return { text: texts.acceptable, color: 'text-orange-500', bg: 'bg-orange-500' };
    return { text: texts.weak, color: 'text-red-500', bg: 'bg-red-500' };
  };

  const category = getGpaCategory(cumulativeGpa);

  const resetCalculator = () => {
    setCourses([{ id: '1', name: '', credits: 3, grade: 'B+' }]);
    setPreviousGpa(summary?.cumulativeGPA || 0);
    // Reset to official total completed hours
    setPreviousCredits(summary?.totalCompletedHours || 0);
    setRiskData(null);
  };

  // Simulator functions
  const addSimCourse = (courseId: string) => {
    const course = availableCourses.find(c => c.id === courseId);
    if (course && !selectedCourses.find(c => c.id === courseId)) {
      setSelectedCourses(prev => [...prev, { ...course, expectedGrade: 3.0 }]);
    }
  };

  const removeSimCourse = (courseId: string) => {
    setSelectedCourses(prev => prev.filter(c => c.id !== courseId));
  };

  const updateSimGrade = (courseId: string, grade: number) => {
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
    if (newGPA >= 3.5) return { level: 'safe', color: 'text-green-500', icon: CheckCircle2 };
    if (newGPA >= 2.5) return { level: 'warning', color: 'text-yellow-500', icon: AlertTriangle };
    return { level: 'danger', color: 'text-red-500', icon: AlertTriangle };
  };

  const risk = getRiskLevel();

  // Risk analysis
  const handleRiskAnalysis = async () => {
    try {
      // Use official total hours from summary to match analytics
      const officialTotalHours = summary?.totalCompletedHours || 0;
      const result = await getRiskAssessment(
        cumulativeGpa,
        officialTotalHours,
        summary?.semesters?.length || 1
      );
      setRiskData(result);
      toast({
        title: isRTL ? 'تم التحليل' : 'Analysis Complete',
        description: isRTL ? 'تم تحليل مخاطرك الأكاديمية' : 'Your academic risk has been analyzed',
      });
    } catch (error) {
      // Error handled in hook
    }
  };

  const getRiskLevelColor = (level: string) => {
    switch (level) {
      case 'low': return 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20';
      case 'medium': return 'text-amber-500 bg-amber-500/10 border-amber-500/20';
      case 'high': return 'text-orange-500 bg-orange-500/10 border-orange-500/20';
      case 'critical': return 'text-red-500 bg-red-500/10 border-red-500/20';
      default: return 'text-muted-foreground';
    }
  };

  // Save scenario handler
  const handleSaveScenario = async () => {
    if (!scenarioName.trim()) {
      toast({
        title: isRTL ? 'تنبيه' : 'Notice',
        description: isRTL ? 'يرجى إدخال اسم للسيناريو' : 'Please enter a scenario name',
        variant: 'destructive',
      });
      return;
    }

    // Determine which tab data to save
    if (activeTab === 'calculator') {
      await saveScenario.mutateAsync({
        name: scenarioName,
        name_ar: scenarioName,
        description: isRTL ? `حاسبة المعدل - ${courses.length} مقرر` : `GPA Calculator - ${courses.length} courses`,
        courses_data: courses,
        simulation_type: 'calculator',
        current_gpa: previousGpa,
        projected_gpa: cumulativeGpa,
        current_credits: previousCredits,
        projected_credits: totalCalcCredits,
        risk_level: riskData?.risk_level,
        ai_analysis: riskData,
      });
    } else if (activeTab === 'simulator') {
      await saveScenario.mutateAsync({
        name: scenarioName,
        name_ar: scenarioName,
        description: isRTL ? `محاكاة - ${selectedCourses.length} مقرر` : `Simulation - ${selectedCourses.length} courses`,
        courses_data: selectedCourses,
        simulation_type: 'simulator',
        current_gpa: currentGpa,
        projected_gpa: newGPA,
        current_credits: completedCredits,
        projected_credits: newCompletedCredits,
        risk_level: risk.level,
      });
    }

    setShowSaveDialog(false);
    setScenarioName('');
  };

  // Load scenario handler
  const handleLoadScenario = (scenarioId: string) => {
    const scenario = loadScenario(scenarioId);
    if (!scenario) return;

    if (scenario.simulation_type === 'calculator') {
      const coursesData = scenario.courses_data as CalcCourse[];
      if (coursesData && coursesData.length > 0) {
        setCourses(coursesData);
      }
      if (scenario.current_gpa) setPreviousGpa(scenario.current_gpa);
      if (scenario.current_credits) setPreviousCredits(scenario.current_credits);
      if (scenario.ai_analysis) setRiskData(scenario.ai_analysis);
      setActiveTab('calculator');
    } else if (scenario.simulation_type === 'simulator') {
      const coursesData = scenario.courses_data as SimulationCourse[];
      if (coursesData && coursesData.length > 0) {
        setSelectedCourses(coursesData);
      }
      setActiveTab('simulator');
    }

    setShowLoadDialog(false);
    toast({
      title: isRTL ? 'تم التحميل ✓' : 'Loaded ✓',
      description: scenario.name || texts.loadSuccess,
    });
  };

  // Delete scenario handler
  const handleDeleteScenario = async (scenarioId: string) => {
    if (confirm(isRTL ? 'هل أنت متأكد من حذف هذا السيناريو؟' : 'Are you sure you want to delete this scenario?')) {
      await deleteScenario.mutateAsync(scenarioId);
    }
  };

  return (
    <MainLayout>
      <div className="p-4 md:p-6 space-y-6">
        {/* Header */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 p-6 md:p-8"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-indigo-500/20 to-transparent rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-gradient-to-tr from-purple-500/20 to-transparent rounded-full blur-3xl" />
          
          <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 text-white shadow-lg">
                <Calculator className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">
                  {texts.title}
                </h1>
                <p className="text-muted-foreground">{texts.subtitle}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="gap-1">
                <Brain className="h-3 w-3" />
                {isRTL ? 'مدعوم بالذكاء الاصطناعي' : 'AI-Powered'}
              </Badge>
            </div>
          </div>
        </motion.div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3 lg:w-auto lg:inline-flex">
            <TabsTrigger value="calculator" className="gap-2">
              <Calculator className="h-4 w-4" />
              {texts.calculator}
            </TabsTrigger>
            <TabsTrigger value="simulator" className="gap-2">
              <Lightbulb className="h-4 w-4" />
              {texts.simulator}
            </TabsTrigger>
            <TabsTrigger value="scale" className="gap-2">
              <Scale className="h-4 w-4" />
              {texts.gradeScale}
            </TabsTrigger>
          </TabsList>

          {/* Calculator Tab */}
          <TabsContent value="calculator" className="mt-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-4">
                {/* Previous GPA */}
                <CardGlass>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base flex items-center gap-2">
                      <GraduationCap className="h-4 w-4 text-primary" />
                      {texts.previousGpa}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm text-muted-foreground mb-1 block">{texts.previousGpa}</label>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          max="4"
                          value={previousGpa || ''}
                          onChange={(e) => setPreviousGpa(parseFloat(e.target.value) || 0)}
                          placeholder="0.00"
                          className="bg-background/50"
                        />
                      </div>
                      <div>
                        <label className="text-sm text-muted-foreground mb-1 block">{texts.previousCredits}</label>
                        <Input
                          type="number"
                          min="0"
                          value={previousCredits || ''}
                          onChange={(e) => setPreviousCredits(parseInt(e.target.value) || 0)}
                          placeholder="0"
                          className="bg-background/50"
                        />
                      </div>
                    </div>
                  </CardContent>
                </CardGlass>

                {/* Courses List */}
                <CardGlass>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-base flex items-center gap-2">
                        <BookOpen className="h-4 w-4 text-primary" />
                        {isRTL ? 'مقررات الفصل الحالي' : 'Current Semester Courses'}
                      </CardTitle>
                      <Badge variant="secondary">{courses.length} {isRTL ? 'مقرر' : 'courses'}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {courses.map((course, index) => (
                      <motion.div
                        key={course.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.05 }}
                        className="grid grid-cols-12 gap-3 items-center p-3 rounded-lg bg-muted/30"
                      >
                        <div className="col-span-5">
                          <Input
                            placeholder={texts.courseName}
                            value={course.name}
                            onChange={(e) => updateCalcCourse(course.id, 'name', e.target.value)}
                            className="bg-background/50"
                          />
                        </div>
                        <div className="col-span-2">
                          <Select
                            value={course.credits.toString()}
                            onValueChange={(v) => updateCalcCourse(course.id, 'credits', parseInt(v))}
                          >
                            <SelectTrigger className="bg-background/50">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {[1, 2, 3, 4, 5, 6].map(c => (
                                <SelectItem key={c} value={c.toString()}>{c}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="col-span-3">
                          <Select
                            value={course.grade}
                            onValueChange={(v) => updateCalcCourse(course.id, 'grade', v)}
                          >
                            <SelectTrigger className="bg-background/50">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {gradeOptions.map(g => (
                                <SelectItem key={g} value={g}>{g} ({gradePoints[g]})</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="col-span-2 flex justify-end">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => removeCalcCourse(course.id)}
                            disabled={courses.length === 1}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </motion.div>
                    ))}

                    <div className="flex gap-2 pt-2">
                      <Button onClick={addCalcCourse} variant="outline" className="flex-1 gap-2">
                        <Plus className="h-4 w-4" />
                        {texts.addCourse}
                      </Button>
                      <Button onClick={resetCalculator} variant="ghost" className="gap-2">
                        <RotateCcw className="h-4 w-4" />
                        {texts.reset}
                      </Button>
                    </div>
                  </CardContent>
                </CardGlass>
              </div>

              {/* Results */}
              <div className="space-y-4">
                <CardGlass className="sticky top-6">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Target className="h-5 w-5 text-primary" />
                      {texts.yourResult}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="text-center p-6 rounded-xl bg-gradient-to-br from-primary/10 to-secondary/10">
                      <p className="text-sm text-muted-foreground mb-1">{texts.cumulativeGpa}</p>
                      <motion.p 
                        className="text-5xl font-bold"
                        key={cumulativeGpa.toFixed(2)}
                        initial={{ scale: 0.8 }}
                        animate={{ scale: 1 }}
                      >
                        {cumulativeGpa.toFixed(2)}
                      </motion.p>
                      <Badge className={`mt-2 ${category.bg}`}>{category.text}</Badge>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3 rounded-lg bg-muted text-center">
                        <p className="text-lg font-bold">{semesterGpa.toFixed(2)}</p>
                        <p className="text-xs text-muted-foreground">{texts.semesterGpa}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-muted text-center">
                        <p className="text-lg font-bold">{totalCalcCredits}</p>
                        <p className="text-xs text-muted-foreground">{texts.totalCredits}</p>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button 
                        onClick={handleRiskAnalysis} 
                        variant="outline" 
                        className="flex-1 gap-2"
                        disabled={isLoading}
                      >
                        <Sparkles className="h-4 w-4" />
                        {texts.analyzeRisk}
                      </Button>
                      
                      {/* Save/Load Buttons */}
                      <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
                        <DialogTrigger asChild>
                          <Button variant="outline" size="icon" title={texts.saveScenario}>
                            <Save className="h-4 w-4" />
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
                              <label className="text-sm font-medium mb-2 block">{texts.scenarioName}</label>
                              <Input
                                value={scenarioName}
                                onChange={(e) => setScenarioName(e.target.value)}
                                placeholder={isRTL ? 'مثال: الفصل الربيعي 2024' : 'e.g., Spring 2024 Semester'}
                              />
                            </div>
                          </div>
                          <DialogFooter>
                            <Button variant="outline" onClick={() => setShowSaveDialog(false)}>
                              {isRTL ? 'إلغاء' : 'Cancel'}
                            </Button>
                            <Button onClick={handleSaveScenario} disabled={saveScenario.isPending}>
                              {saveScenario.isPending ? (
                                <>
                                  <Loader2 className="h-4 w-4 animate-spin me-2" />
                                  {isRTL ? 'جاري الحفظ...' : 'Saving...'}
                                </>
                              ) : (
                                <>
                                  <Save className="h-4 w-4 me-2" />
                                  {isRTL ? 'حفظ' : 'Save'}
                                </>
                              )}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>

                      <Dialog open={showLoadDialog} onOpenChange={setShowLoadDialog}>
                        <DialogTrigger asChild>
                          <Button variant="outline" size="icon" title={texts.loadScenario}>
                            <FolderOpen className="h-4 w-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>{texts.loadScenario}</DialogTitle>
                            <DialogDescription>
                              {isRTL ? 'اختر سيناريو محفوظ لتحميله' : 'Select a saved scenario to load'}
                            </DialogDescription>
                          </DialogHeader>
                          <ScrollArea className="max-h-[400px]">
                            {scenariosLoading ? (
                              <div className="text-center py-8">
                                <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                                <p className="text-sm text-muted-foreground">{isRTL ? 'جاري التحميل...' : 'Loading...'}</p>
                              </div>
                            ) : scenarios.length === 0 ? (
                              <div className="text-center py-8">
                                <FolderOpen className="h-12 w-12 mx-auto mb-2 text-muted-foreground opacity-50" />
                                <p className="text-sm text-muted-foreground">{texts.noScenarios}</p>
                              </div>
                            ) : (
                              <div className="space-y-2">
                                {scenarios.map((scenario: any) => (
                                  <div
                                    key={scenario.id}
                                    className="p-3 rounded-lg border hover:bg-muted/50 cursor-pointer transition-colors"
                                  >
                                    <div className="flex items-start justify-between">
                                      <div className="flex-1" onClick={() => handleLoadScenario(scenario.id)}>
                                        <h4 className="font-medium">{scenario.name || scenario.name_ar}</h4>
                                        {scenario.description && (
                                          <p className="text-sm text-muted-foreground mt-1">{scenario.description}</p>
                                        )}
                                        <div className="flex gap-2 mt-2">
                                          <Badge variant="secondary" className="text-xs">
                                            {scenario.simulation_type === 'calculator' 
                                              ? (isRTL ? 'حاسبة' : 'Calculator')
                                              : (isRTL ? 'محاكاة' : 'Simulator')}
                                          </Badge>
                                          {scenario.projected_gpa && (
                                            <Badge variant="outline" className="text-xs">
                                              GPA: {Number(scenario.projected_gpa).toFixed(2)}
                                            </Badge>
                                          )}
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-2">
                                          {new Date(scenario.created_at).toLocaleDateString(isRTL ? 'ar-SA' : 'en-US')}
                                        </p>
                                      </div>
                                      <Button
                                        variant="ghost"
                                        size="icon"
                                        className="text-destructive hover:text-destructive"
                                        onClick={() => handleDeleteScenario(scenario.id)}
                                        disabled={deleteScenario.isPending}
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </ScrollArea>
                        </DialogContent>
                      </Dialog>
                    </div>

                    {riskData && (
                      <div className={`p-4 rounded-lg border ${getRiskLevelColor(riskData.risk_level)} space-y-4`}>
                        {/* Risk Level Header */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <AlertTriangle className="h-5 w-5" />
                            <span className="font-semibold text-base">
                              {isRTL ? 'مستوى المخاطر: ' : 'Risk Level: '}
                              <span className="capitalize">{riskData.risk_level}</span>
                            </span>
                          </div>
                          <Badge variant="secondary" className="text-sm">
                            {riskData.riskScore}/100
                          </Badge>
                        </div>

                        {/* Risk Score */}
                        <div>
                          <div className="flex justify-between text-xs text-muted-foreground mb-1">
                            <span>{isRTL ? 'نقاط المخاطر' : 'Risk Score'}</span>
                            <span>{riskData.riskScore}%</span>
                          </div>
                          <Progress value={riskData.riskScore} className="h-2" />
                        </div>

                        {/* Factors */}
                        {riskData.factors && riskData.factors.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-sm font-medium">{isRTL ? 'عوامل المخاطر:' : 'Risk Factors:'}</p>
                            <div className="space-y-1.5">
                              {riskData.factors.map((factor: any, idx: number) => (
                                <div key={idx} className="flex items-start gap-2 text-xs">
                                  <span className="text-destructive mt-0.5">•</span>
                                  <div className="flex-1">
                                    <span className="font-medium">{isRTL ? factor.name : factor.name_en}</span>
                                    {factor.description && (
                                      <span className="text-muted-foreground"> - {factor.description}</span>
                                    )}
                                    <span className="text-muted-foreground ml-1">({factor.weight}%)</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Recommendations */}
                        {riskData.recommendations && riskData.recommendations.length > 0 && (
                          <div className="space-y-2 pt-2 border-t">
                            <p className="text-sm font-medium text-primary">{isRTL ? 'التوصيات:' : 'Recommendations:'}</p>
                            <div className="space-y-1.5">
                              {riskData.recommendations.map((rec: string, idx: number) => (
                                <div key={idx} className="flex items-start gap-2 text-xs">
                                  <CheckCircle2 className="h-3.5 w-3.5 text-primary mt-0.5 flex-shrink-0" />
                                  <span>{rec}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Predicted GPA */}
                        {riskData.predictedGpa !== undefined && (
                          <div className="pt-2 border-t">
                            <p className="text-xs text-muted-foreground mb-1">
                              {isRTL ? 'المعدل المتوقع' : 'Predicted GPA'}
                            </p>
                            <p className="text-lg font-bold">{riskData.predictedGpa.toFixed(2)}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </CardGlass>
              </div>
            </div>
          </TabsContent>

          {/* Simulator Tab */}
          <TabsContent value="simulator" className="mt-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                {/* Current Stats */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <GraduationCap className="h-5 w-5 text-primary" />
                      {isRTL ? 'إحصائياتك الحالية' : 'Your Current Stats'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="p-4 rounded-lg bg-primary/10 text-center">
                        <p className="text-2xl font-bold text-primary">{currentGpa.toFixed(2)}</p>
                        <p className="text-xs text-muted-foreground">{isRTL ? 'المعدل الحالي' : 'Current GPA'}</p>
                      </div>
                      <div className="p-4 rounded-lg bg-secondary/10 text-center">
                        <p className="text-2xl font-bold text-secondary">{completedCredits}</p>
                        <p className="text-xs text-muted-foreground">{isRTL ? 'الساعات المكتسبة' : 'Completed Credits'}</p>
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

                {/* Add Courses */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <BookOpen className="h-5 w-5 text-secondary" />
                      {isRTL ? 'المحاكاة' : 'Simulation'}
                    </CardTitle>
                    <CardDescription>
                      {isRTL ? 'أضف المقررات التي تخطط لأخذها وحدد درجتك المتوقعة' : 'Add courses you plan to take and set your expected grade'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Select onValueChange={addSimCourse}>
                      <SelectTrigger>
                        <SelectValue placeholder={texts.selectCourse} />
                      </SelectTrigger>
                      <SelectContent>
                        {availableCourses
                          .filter(c => !selectedCourses.find(sc => sc.id === c.id))
                          .map(course => (
                            <SelectItem key={course.id} value={course.id}>
                              {isRTL ? (course.name_ar || course.name) : course.name} ({course.credits} {isRTL ? 'ساعة' : 'credits'})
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
                        {selectedCourses.map(course => (
                          <motion.div
                            key={course.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="p-4 rounded-lg border bg-card"
                          >
                            <div className="flex items-start justify-between mb-3">
                              <div>
                                <h4 className="font-medium">
                                  {isRTL ? (course.name_ar || course.name) : course.name}
                                </h4>
                                <p className="text-sm text-muted-foreground">
                                  {course.credits} {isRTL ? 'ساعة' : 'credits'}
                                </p>
                              </div>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => removeSimCourse(course.id)}
                                className="text-destructive hover:text-destructive"
                              >
                                {texts.remove}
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
                                onValueChange={([value]) => updateSimGrade(course.id, value)}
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

                        <Button
                          variant="outline"
                          className="w-full"
                          onClick={() => setSelectedCourses([])}
                        >
                          <RotateCcw className="h-4 w-4 me-2" />
                          {texts.reset}
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Results */}
              <div className="space-y-6">
                <Card className="sticky top-6">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Calculator className="h-5 w-5 text-primary" />
                        {isRTL ? 'النتائج المتوقعة' : 'Expected Results'}
                      </CardTitle>
                      <div className="flex gap-2">
                        <Dialog open={showSaveDialog} onOpenChange={setShowSaveDialog}>
                          <DialogTrigger asChild>
                            <Button variant="outline" size="icon" title={texts.saveScenario} className="h-8 w-8">
                              <Save className="h-4 w-4" />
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
                                <label className="text-sm font-medium mb-2 block">{texts.scenarioName}</label>
                                <Input
                                  value={scenarioName}
                                  onChange={(e) => setScenarioName(e.target.value)}
                                  placeholder={isRTL ? 'مثال: الفصل الربيعي 2024' : 'e.g., Spring 2024 Semester'}
                                />
                              </div>
                            </div>
                            <DialogFooter>
                              <Button variant="outline" onClick={() => setShowSaveDialog(false)}>
                                {isRTL ? 'إلغاء' : 'Cancel'}
                              </Button>
                              <Button onClick={handleSaveScenario} disabled={saveScenario.isPending}>
                                {saveScenario.isPending ? (
                                  <>
                                    <Loader2 className="h-4 w-4 animate-spin me-2" />
                                    {isRTL ? 'جاري الحفظ...' : 'Saving...'}
                                  </>
                                ) : (
                                  <>
                                    <Save className="h-4 w-4 me-2" />
                                    {isRTL ? 'حفظ' : 'Save'}
                                  </>
                                )}
                              </Button>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>

                        <Dialog open={showLoadDialog} onOpenChange={setShowLoadDialog}>
                          <DialogTrigger asChild>
                            <Button variant="outline" size="icon" title={texts.loadScenario} className="h-8 w-8">
                              <FolderOpen className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>{texts.loadScenario}</DialogTitle>
                              <DialogDescription>
                                {isRTL ? 'اختر سيناريو محفوظ لتحميله' : 'Select a saved scenario to load'}
                              </DialogDescription>
                            </DialogHeader>
                            <ScrollArea className="max-h-[400px]">
                              {scenariosLoading ? (
                                <div className="text-center py-8">
                                  <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                                  <p className="text-sm text-muted-foreground">{isRTL ? 'جاري التحميل...' : 'Loading...'}</p>
                                </div>
                              ) : scenarios.length === 0 ? (
                                <div className="text-center py-8">
                                  <FolderOpen className="h-12 w-12 mx-auto mb-2 text-muted-foreground opacity-50" />
                                  <p className="text-sm text-muted-foreground">{texts.noScenarios}</p>
                                </div>
                              ) : (
                                <div className="space-y-2">
                                  {scenarios.map((scenario: any) => (
                                    <div
                                      key={scenario.id}
                                      className="p-3 rounded-lg border hover:bg-muted/50 cursor-pointer transition-colors"
                                    >
                                      <div className="flex items-start justify-between">
                                        <div className="flex-1" onClick={() => handleLoadScenario(scenario.id)}>
                                          <h4 className="font-medium">{scenario.name || scenario.name_ar}</h4>
                                          {scenario.description && (
                                            <p className="text-sm text-muted-foreground mt-1">{scenario.description}</p>
                                          )}
                                          <div className="flex gap-2 mt-2">
                                            <Badge variant="secondary" className="text-xs">
                                              {scenario.simulation_type === 'calculator' 
                                                ? (isRTL ? 'حاسبة' : 'Calculator')
                                                : (isRTL ? 'محاكاة' : 'Simulator')}
                                            </Badge>
                                            {scenario.projected_gpa && (
                                              <Badge variant="outline" className="text-xs">
                                                GPA: {Number(scenario.projected_gpa).toFixed(2)}
                                              </Badge>
                                            )}
                                          </div>
                                          <p className="text-xs text-muted-foreground mt-2">
                                            {new Date(scenario.created_at).toLocaleDateString(isRTL ? 'ar-SA' : 'en-US')}
                                          </p>
                                        </div>
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className="text-destructive hover:text-destructive"
                                          onClick={() => handleDeleteScenario(scenario.id)}
                                          disabled={deleteScenario.isPending}
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </ScrollArea>
                          </DialogContent>
                        </Dialog>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="text-center p-6 rounded-xl bg-gradient-to-br from-primary/10 to-secondary/10">
                      <p className="text-sm text-muted-foreground mb-1">{texts.newGPA}</p>
                      <p className="text-5xl font-bold">{newGPA.toFixed(2)}</p>
                      <div className={`flex items-center justify-center gap-1 mt-2 ${risk.color}`}>
                        {gpaChange !== 0 && (
                          <>
                            {gpaChange > 0 ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                            <span className="text-sm font-medium">
                              {gpaChange > 0 ? '+' : ''}{gpaChange.toFixed(2)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className={`flex items-center gap-3 p-3 rounded-lg ${
                      risk.level === 'safe' ? 'bg-green-500/10' :
                      risk.level === 'warning' ? 'bg-yellow-500/10' :
                      'bg-red-500/10'
                    }`}>
                      <risk.icon className={`h-5 w-5 ${risk.color}`} />
                      <span className={`text-sm font-medium ${risk.color}`}>
                        {isRTL
                          ? risk.level === 'safe' ? 'أداء ممتاز' : risk.level === 'warning' ? 'تحتاج للتحسين' : 'خطر أكاديمي'
                          : risk.level === 'safe' ? 'Excellent Performance' : risk.level === 'warning' ? 'Needs Improvement' : 'Academic Risk'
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
                        <p className="text-xs text-muted-foreground">{isRTL ? 'الساعات المكتسبة' : 'Completed Credits'}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-muted text-center">
                        <p className="text-lg font-bold">{remainingCredits}</p>
                        <p className="text-xs text-muted-foreground">{texts.remainingCredits}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 p-3 rounded-lg border">
                      <Calendar className="h-5 w-5 text-muted-foreground" />
                      <div>
                        <p className="text-sm font-medium">
                          {isRTL ? 'التخرج المتوقع' : 'Expected Graduation'}
                        </p>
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

          {/* Grade Scale Tab */}
          <TabsContent value="scale" className="mt-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Main Grade Scale */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Scale className="h-5 w-5 text-primary" />
                    {isRTL ? 'نظام التقييم المعتمد' : 'Official Grading System'}
                  </CardTitle>
                  <CardDescription>
                    {isRTL ? 'مقياس الدرجات في الجامعة السورية الخاصة' : 'Syrian Private University Grading Scale'}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[500px]">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-center">{texts.letterGrade}</TableHead>
                          <TableHead className="text-center">{texts.pointValue}</TableHead>
                          <TableHead className="text-center">{texts.percentRange}</TableHead>
                          <TableHead className="text-center">{texts.status}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {GRADE_SCALE.map((grade) => (
                          <TableRow key={grade.letter}>
                            <TableCell className="text-center font-bold">
                              <Badge variant={
                                grade.letter.startsWith('A') ? 'default' :
                                grade.letter.startsWith('B') ? 'secondary' :
                                grade.letter.startsWith('C') ? 'outline' :
                                grade.letter === 'F' ? 'destructive' : 'outline'
                              }>
                                {grade.letter}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-center font-mono">
                              {grade.points.toFixed(2)}
                            </TableCell>
                            <TableCell className="text-center">
                              {grade.minPercent === 0 
                                ? (isRTL ? `أقل من ${grade.maxPercent + 1}` : `< ${grade.maxPercent + 1}`)
                                : `${grade.minPercent} - ${grade.maxPercent}`}
                            </TableCell>
                            <TableCell className="text-center">
                              <span className={
                                grade.status === 'ممتاز' ? 'text-emerald-500' :
                                grade.status === 'جيد جداً' ? 'text-blue-500' :
                                grade.status === 'جيد' ? 'text-sky-500' :
                                grade.status === 'مقبول' ? 'text-amber-500' :
                                grade.status === 'نجاح مشروط' ? 'text-orange-500' :
                                'text-red-500'
                              }>
                                {isRTL ? grade.status : grade.statusEn}
                              </span>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                </CardContent>
              </Card>

              {/* Special Cases */}
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Info className="h-5 w-5 text-amber-500" />
                      {texts.specialCases}
                    </CardTitle>
                    <CardDescription>
                      {isRTL ? 'حالات خاصة بدون علامة مئوية' : 'Special cases without percentage grade'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-center">{texts.letterGrade}</TableHead>
                          <TableHead className="text-center">{texts.status}</TableHead>
                          <TableHead className="text-center">{texts.pointValue}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {SPECIAL_GRADES.map((grade) => (
                          <TableRow key={grade.letter}>
                            <TableCell className="text-center">
                              <Badge variant="outline" className="font-bold">
                                {grade.letter}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-center text-muted-foreground">
                              {isRTL ? grade.status : grade.statusEn}
                            </TableCell>
                            <TableCell className="text-center font-mono">
                              {grade.letter === 'I' ? '—' : '.'}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>

                {/* Notes */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Lightbulb className="h-5 w-5 text-amber-500" />
                      {isRTL ? 'ملاحظات مهمة' : 'Important Notes'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="p-3 rounded-lg bg-orange-500/10 border border-orange-500/20">
                      <p className="text-sm text-orange-600 dark:text-orange-400">
                        <strong>{isRTL ? 'النجاح المشروط (D+, D):' : 'Conditional Pass (D+, D):'}</strong>
                        <br />
                        {isRTL 
                          ? 'يتطلب الحصول على معدل تراكمي لا يقل عن 2.00 للتخرج'
                          : 'Requires a cumulative GPA of at least 2.00 to graduate'}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20">
                      <p className="text-sm text-red-600 dark:text-red-400">
                        <strong>{isRTL ? 'المحروم (Z):' : 'Deprived (Z):'}</strong>
                        <br />
                        {isRTL 
                          ? 'يُمنح عند تجاوز نسبة الغياب المسموح بها'
                          : 'Given when absence exceeds the allowed limit'}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                      <p className="text-sm text-blue-600 dark:text-blue-400">
                        <strong>{isRTL ? 'غير مكتمل (I):' : 'Incomplete (I):'}</strong>
                        <br />
                        {isRTL 
                          ? 'يُمنح عند عدم إتمام متطلبات المقرر بسبب ظروف قاهرة'
                          : 'Given when course requirements are not completed due to extenuating circumstances'}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </MainLayout>
  );
}
