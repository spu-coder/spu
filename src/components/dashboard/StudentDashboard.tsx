import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { 
  TrendingUp, 
  BookOpen, 
  Trophy, 
  Calendar,
  MessageSquare,
  Target,
  Flame,
  ChevronLeft,
  ChevronRight,
  Award,
  Sparkles,
  AlertTriangle,
  Brain,
  Shield,
  Lightbulb,
  GraduationCap,
  TrendingDown,
  BarChart3,
  Clock,
  CheckCircle2
} from 'lucide-react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  AreaChart, Area, BarChart, Bar
} from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardGlass, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { MainLayout } from '@/components/layout/MainLayout';
import { useLanguageStore } from '@/stores/languageStore';
import { useThemeStore } from '@/stores/themeStore';
import { useStudentDashboard } from '@/hooks/useStudentDashboard';
import { useAcademicRecord } from '@/hooks/useAcademicRecord';
import { useAuthStore } from '@/stores/authStore';
import { useAcademicAnalysis } from '@/hooks/api/useAcademicAnalysis';
import { useDeadlines } from '@/hooks/useDeadlines';
import { supabase } from '@/integrations/supabase/client';
import { AnimatedBackground } from '@/components/ui/animated-background';

// AI Insights Component
function AIInsightsCard({ gpa, yearLevel, language }: { gpa: number; yearLevel: number; language: string }) {
  const isRTL = language === 'ar';
  const { getRiskAssessment, isLoading } = useAcademicAnalysis();
  const [riskData, setRiskData] = useState<any>(null);

  useEffect(() => {
    if (gpa > 0) {
      getRiskAssessment(gpa, undefined, yearLevel)
        .then(setRiskData)
        .catch(() => {});
    }
  }, [gpa, yearLevel]);

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'low': return 'bg-emerald-500 text-white';
      case 'medium': return 'bg-amber-500 text-white';
      case 'high': return 'bg-orange-500 text-white';
      case 'critical': return 'bg-red-500 text-white';
      default: return 'bg-muted';
    }
  };

  const getRiskBorderColor = (level: string) => {
    switch (level) {
      case 'low': return 'border-emerald-500/30 bg-emerald-500/5';
      case 'medium': return 'border-amber-500/30 bg-amber-500/5';
      case 'high': return 'border-orange-500/30 bg-orange-500/5';
      case 'critical': return 'border-red-500/30 bg-red-500/5';
      default: return 'border-border';
    }
  };

  if (isLoading) {
    return (
      <CardGlass>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Brain className="h-5 w-5 text-primary" />
            {isRTL ? 'تحليل ذكي' : 'AI Insights'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </CardContent>
      </CardGlass>
    );
  }

  return (
    <CardGlass className={`border ${riskData ? getRiskBorderColor(riskData.riskLevel) : ''}`}>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Brain className="h-5 w-5 text-primary" />
          {isRTL ? 'تحليل ذكي' : 'AI Insights'}
          {riskData && (
            <Badge className={`${getRiskColor(riskData.riskLevel)} text-xs`}>
              {riskData.riskLevel === 'low' ? (isRTL ? 'منخفض' : 'Low Risk') :
               riskData.riskLevel === 'medium' ? (isRTL ? 'متوسط' : 'Medium Risk') :
               riskData.riskLevel === 'high' ? (isRTL ? 'مرتفع' : 'High Risk') :
               (isRTL ? 'حرج' : 'Critical')}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {riskData ? (
          <AnimatePresence>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              {/* Risk Score */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield className={`h-5 w-5 ${
                    riskData.riskLevel === 'low' ? 'text-emerald-500' :
                    riskData.riskLevel === 'medium' ? 'text-amber-500' :
                    riskData.riskLevel === 'high' ? 'text-orange-500' :
                    'text-red-500'
                  }`} />
                  <span className="text-sm font-medium">
                    {isRTL ? 'مستوى المخاطر' : 'Risk Score'}
                  </span>
                </div>
                <span className="text-2xl font-bold">{riskData.riskScore}%</span>
              </div>
              
              <Progress 
                value={100 - riskData.riskScore} 
                className="h-2"
              />

              {/* Predicted GPA */}
              {riskData.predictedGpa && (
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <span className="text-sm">{isRTL ? 'المعدل المتوقع' : 'Predicted GPA'}</span>
                  <span className="font-bold">{riskData.predictedGpa.toFixed(2)}</span>
                </div>
              )}

              {/* Recommendations */}
              {riskData.recommendations?.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                    <Lightbulb className="h-3.5 w-3.5" />
                    {isRTL ? 'توصيات:' : 'Recommendations:'}
                  </p>
                  {riskData.recommendations.slice(0, 2).map((rec: string, i: number) => (
                    <motion.p 
                      key={i}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="text-xs text-muted-foreground bg-muted/30 p-2 rounded"
                    >
                      • {rec}
                    </motion.p>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        ) : (
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <Sparkles className="h-8 w-8 text-muted-foreground/50 mb-2" />
            <p className="text-sm text-muted-foreground">
              {isRTL ? 'أضف معدلك لتفعيل التحليل الذكي' : 'Add your GPA to enable AI analysis'}
            </p>
          </div>
        )}
      </CardContent>
    </CardGlass>
  );
}

export default function StudentDashboard() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { language } = useLanguageStore();
  const { user } = useAuthStore();
  const { student, profile, enrollments, achievements, isLoading, nextLevelXp, xpProgress } = useStudentDashboard();
  // Use useAcademicRecord EXACTLY like Analytics page - summary is the source of truth
  const { summary, allCourses, isLoading: academicLoading, hasAcademicRecord, yearLevel } = useAcademicRecord();
  const academicCourses = allCourses || [];
  const semesterSummaries = summary?.semesters || [];
  const { upcomingDeadlines, isLoading: deadlinesLoading } = useDeadlines();
  const isRTL = language === 'ar';
  const { theme } = useThemeStore();
  const isDark = theme === 'dark';

  // Use academic record data EXACTLY like Analytics page - summary is the source of truth
  const displayData = {
    name: profile?.full_name || (isRTL ? 'طالب جديد' : 'New Student'),
    nameEn: profile?.full_name || 'New Student',
    department: summary?.major || student?.department || (isRTL ? 'غير محدد' : 'Not Specified'),
    college: summary?.college || 'كلية الهندسة',
    year: yearLevel || 1, // Use calculated year level from useAcademicRecord
    // Use summary.cumulativeGPA (from Analytics logic - post-equivalency GPA)
    gpa: summary?.cumulativeGPA || 0,
    // Use summary.totalCompletedHours (valid earned hours after equivalency reset)
    totalCredits: summary?.totalCompletedHours || 0,
    requiredCredits: summary?.requiredHours || 180, // Use plan-specific required hours
    // Use summary.remainingHours
    remainingCredits: summary?.remainingHours || 0,
    // Calculate progress from summary
    progressPercentage: summary?.progressPercentage || 0,
    xp: student?.xp_points || 0,
    level: student?.level || 1,
    streak: student?.streak_days || 0,
    studentId: summary?.studentId || student?.student_id || '',
    isGraduationEligible: summary?.isGraduationEligible || false,
    passedCourses: summary?.passedCourses || 0,
    failedCourses: summary?.failedCourses || 0,
  };

  if (isLoading || academicLoading) {
    return (
      <MainLayout>
        <AnimatedBackground />
        <div className="container mx-auto space-y-6 p-4 md:p-6">
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {[1, 2, 3, 4].map(i => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <AnimatedBackground />
      <div className="container mx-auto space-y-6 p-4 md:p-6 relative">
        {/* Welcome Section - Hero Card with 3D effect */}
        <motion.div
          initial={{ opacity: 0, y: 30, rotateX: -10 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ duration: 0.7, type: "spring", stiffness: 80 }}
          style={{ transformStyle: 'preserve-3d', perspective: '1500px' }}
        >
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 text-white shadow-2xl shadow-indigo-500/30">
            {/* Animated mesh gradient background */}
            <div className="absolute inset-0 opacity-50">
              <motion.div 
                className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-white/20 to-transparent rounded-full blur-3xl"
                animate={{ 
                  scale: [1, 1.5, 1],
                  x: [0, -50, 0],
                  y: [0, 50, 0],
                }}
                transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
              />
              <motion.div 
                className="absolute bottom-0 left-0 w-80 h-80 bg-gradient-to-tr from-pink-500/30 to-transparent rounded-full blur-3xl"
                animate={{ 
                  scale: [1.2, 1, 1.2],
                  x: [0, 60, 0],
                }}
                transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
              />
              <motion.div 
                className="absolute top-1/2 left-1/2 w-64 h-64 bg-gradient-to-r from-blue-400/20 to-purple-400/20 rounded-full blur-2xl"
                animate={{ 
                  rotate: [0, 360],
                }}
                transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
              />
            </div>
            
            {/* Grid pattern overlay */}
            <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:50px_50px]" />
            
            <CardContent className="p-6 md:p-8 relative z-10">
              
              <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between relative z-10">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="bg-white/20 text-white border-0">
                      <GraduationCap className="h-3 w-3 me-1" />
                      {displayData.studentId}
                    </Badge>
                  </div>
                  <h1 className="text-2xl font-bold md:text-3xl text-white">
                    {displayData.name}
                  </h1>
                  <p className="text-sm text-white/60">
                    {displayData.department}
                  </p>
                  <p className="text-xs text-white/50">
                    {displayData.college}
                  </p>
                </div>
                
                <div className="flex flex-wrap items-center gap-4">
                  <div className="rounded-xl bg-white/10 backdrop-blur-sm px-4 py-3 border border-white/20">
                    <p className="text-xs text-white/60">{t('dashboard.stats.gpa')}</p>
                    <p className="text-2xl font-bold text-white">{displayData.gpa.toFixed(2)}</p>
                    <p className="text-xs text-white/40">{isRTL ? 'الحد الأدنى 2.0' : 'Min 2.0'}</p>
                  </div>
                  <div className="rounded-xl bg-white/10 backdrop-blur-sm px-4 py-3 border border-white/20">
                    <p className="text-xs text-white/60">{isRTL ? 'الساعات المنجزة' : 'Credits'}</p>
                    <p className="text-2xl font-bold text-white">{displayData.totalCredits}</p>
                    <p className="text-xs text-white/40">{isRTL ? 'من 173 ساعة' : 'of 173'}</p>
                  </div>
                  <div className="rounded-xl bg-white/10 backdrop-blur-sm px-4 py-3 border border-white/20">
                    <p className="text-xs text-white/60">{isRTL ? 'المتبقي' : 'Remaining'}</p>
                    <p className="text-2xl font-bold text-white">{displayData.remainingCredits}</p>
                    <p className="text-xs text-white/40">{isRTL ? 'ساعة' : 'credits'}</p>
                  </div>
                </div>
              </div>

              {/* Graduation Progress Bar */}
              <div className="mt-6 relative z-10">
                <div className="flex items-center justify-between text-sm mb-2">
                  <span className="text-white/70">{isRTL ? 'التقدم نحو التخرج' : 'Progress to Graduation'}</span>
                  <span className="text-white font-bold">{displayData.progressPercentage.toFixed(1)}%</span>
                </div>
                <div className="h-3 bg-white/20 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${displayData.progressPercentage}%` }}
                    transition={{ duration: 1, ease: "easeOut" }}
                    className="h-full bg-gradient-to-r from-emerald-400 to-teal-400 rounded-full"
                  />
                </div>
                <div className="flex justify-between text-xs mt-1">
                  <span className="text-white/50">
                    {displayData.passedCourses} {isRTL ? 'مقرر ناجح' : 'courses passed'}
                  </span>
                  <span className={`${displayData.isGraduationEligible ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {displayData.isGraduationEligible 
                      ? (isRTL ? '✅ مؤهل للتخرج' : '✅ Eligible')
                      : (isRTL ? '⏳ غير مكتمل' : '⏳ In Progress')}
                  </span>
                </div>
              </div>
            </CardContent>
          </div>
        </motion.div>

        {/* XP Progress */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <CardGlass>
            <CardContent className="p-4 md:p-6">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-orange-500 shadow-lg shadow-amber-500/20">
                    <Trophy className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold">
                      {t('dashboard.stats.level', { level: displayData.level })}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {displayData.xp} / {nextLevelXp} XP
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-full bg-gradient-to-r from-orange-500/20 to-red-500/20 px-4 py-2 text-orange-600 dark:text-orange-400 border border-orange-500/20">
                  <Flame className="h-5 w-5" />
                  <span className="text-sm font-bold">{t('dashboard.stats.streak', { days: displayData.streak })}</span>
                </div>
              </div>
              <div className="mt-4 relative">
                <Progress value={xpProgress} className="h-3 bg-muted" />
                <div 
                  className="absolute top-0 left-0 h-3 rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 transition-all duration-500"
                  style={{ width: `${xpProgress}%` }}
                />
              </div>
            </CardContent>
          </CardGlass>
        </motion.div>

        {/* Quick Actions - 3D Cards */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="grid grid-cols-2 gap-4 md:grid-cols-4"
        >
          {[
            { icon: MessageSquare, label: t('dashboard.quickActions.chat'), path: '/chat', gradient: 'from-blue-500 to-indigo-600', shadow: 'shadow-blue-500/20' },
            { icon: BookOpen, label: t('nav.courses'), path: '/courses', gradient: 'from-emerald-500 to-teal-600', shadow: 'shadow-emerald-500/20' },
            { icon: Target, label: t('dashboard.quickActions.career'), path: '/career', gradient: 'from-purple-500 to-pink-600', shadow: 'shadow-purple-500/20' },
            { icon: Trophy, label: t('nav.achievements'), path: '/achievements', gradient: 'from-amber-500 to-orange-600', shadow: 'shadow-amber-500/20' },
          ].map((action, i) => (
            <motion.div
              key={action.path}
              initial={{ opacity: 0, y: 20, rotateX: -15 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ delay: 0.2 + i * 0.08, type: "spring", stiffness: 100 }}
              whileHover={{ 
                y: -8, 
                scale: 1.05,
                rotateX: 5,
                rotateY: i % 2 === 0 ? 5 : -5,
              }}
              whileTap={{ scale: 0.98 }}
              style={{ transformStyle: 'preserve-3d', perspective: '1000px' }}
            >
              <div
                className={`cursor-pointer transition-all duration-500 group relative overflow-hidden rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border border-white/20 dark:border-white/10 shadow-xl ${action.shadow} hover:shadow-2xl`}
                onClick={() => navigate(action.path)}
              >
                {/* Animated gradient background */}
                <div className={`absolute inset-0 bg-gradient-to-br ${action.gradient} opacity-0 group-hover:opacity-10 transition-opacity duration-500`} />
                
                {/* Shine effect */}
                <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                  <div className="absolute inset-0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                </div>
                
                <CardContent className="flex flex-col items-center gap-3 p-6 text-center relative z-10">
                  <motion.div 
                    className={`rounded-2xl bg-gradient-to-br ${action.gradient} p-4 text-white shadow-lg ${action.shadow}`}
                    whileHover={{ rotate: [0, -10, 10, 0], scale: 1.1 }}
                    transition={{ duration: 0.5 }}
                  >
                    <action.icon className="h-7 w-7" />
                  </motion.div>
                  <span className="text-sm font-bold">{action.label}</span>
                </CardContent>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* Main Grid */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* Current Courses */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="lg:col-span-2"
          >
            <CardGlass>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-lg font-semibold flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-primary" />
                  {t('dashboard.currentSemester.title')}
                </CardTitle>
                <Button variant="ghost" size="sm" onClick={() => navigate('/courses')} className="group">
                  {t('dashboard.deadlines.viewAll')}
                  {isRTL ? <ChevronLeft className="mr-1 h-4 w-4 group-hover:-translate-x-1 transition-transform" /> : <ChevronRight className="ml-1 h-4 w-4 group-hover:translate-x-1 transition-transform" />}
                </Button>
              </CardHeader>
              <CardContent>
                {enrollments.length > 0 ? (
                  <div className="space-y-3">
                    {enrollments.slice(0, 4).map((enrollment, i) => (
                      <motion.div
                        key={enrollment.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.1 * i }}
                        className="flex items-center justify-between rounded-xl bg-muted/50 p-4 hover:bg-muted/80 transition-colors"
                      >
                        <div className="flex items-center gap-4">
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-secondary/20 text-primary">
                            <BookOpen className="h-5 w-5" />
                          </div>
                          <div>
                            <p className="font-medium">
                              {language === 'ar' && enrollment.course?.name_ar 
                                ? enrollment.course.name_ar 
                                : enrollment.course?.name || (isRTL ? 'مقرر' : 'Course')}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {enrollment.course?.credits || 3} {t('dashboard.currentSemester.credits')}
                            </p>
                          </div>
                        </div>
                        {enrollment.letter_grade && (
                          <span className={`rounded-full px-4 py-1.5 text-sm font-bold ${
                            enrollment.letter_grade.startsWith('A') ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' :
                            enrollment.letter_grade.startsWith('B') ? 'bg-blue-500/20 text-blue-600 dark:text-blue-400' :
                            'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                          }`}>
                            {enrollment.letter_grade}
                          </span>
                        )}
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <BookOpen className="h-12 w-12 text-muted-foreground/50 mb-3" />
                    <p className="text-muted-foreground">{isRTL ? 'لا توجد مقررات مسجلة' : 'No enrolled courses'}</p>
                    <Button variant="link" onClick={() => navigate('/courses')}>
                      {isRTL ? 'تصفح المقررات' : 'Browse Courses'}
                    </Button>
                  </div>
                )}
              </CardContent>
            </CardGlass>
          </motion.div>

          {/* AI Insights */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.35 }}
          >
            <AIInsightsCard 
              gpa={displayData.gpa} 
              yearLevel={displayData.year}
              language={language}
            />
          </motion.div>

          {/* Achievements */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.4 }}
          >
            <CardGlass className="h-full">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg font-semibold flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-amber-500" />
                  {t('dashboard.achievements.title')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {achievements.length > 0 ? (
                  <div className="space-y-3">
                    {achievements.map((item, i) => (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.1 * i }}
                        className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-amber-500/10 to-orange-500/10 p-3 border border-amber-500/20"
                      >
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 shadow-lg shadow-amber-500/20">
                          <Award className="h-5 w-5 text-white" />
                        </div>
                        <span className="font-medium">
                          {language === 'ar' && item.achievement?.name_ar 
                            ? item.achievement.name_ar 
                            : item.achievement?.name || (isRTL ? 'إنجاز' : 'Achievement')}
                        </span>
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-6 text-center">
                    <Trophy className="h-10 w-10 text-muted-foreground/50 mb-2" />
                    <p className="text-sm text-muted-foreground">{t('dashboard.achievements.empty')}</p>
                  </div>
                )}
                <Button
                  variant="outline"
                  className="mt-4 w-full"
                  onClick={() => navigate('/achievements')}
                >
                  {t('dashboard.achievements.viewAll')}
                </Button>
              </CardContent>
            </CardGlass>
          </motion.div>

          {/* Deadlines */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.5 }}
            className="lg:col-span-2"
          >
            <CardGlass>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                  <Calendar className="h-5 w-5 text-primary" />
                  {t('dashboard.deadlines.title')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {deadlinesLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map(i => (
                      <Skeleton key={i} className="h-16 w-full rounded-xl" />
                    ))}
                  </div>
                ) : upcomingDeadlines.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Calendar className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">{isRTL ? 'لا توجد مواعيد قريبة' : 'No upcoming deadlines'}</p>
                    <Button 
                      variant="link" 
                      className="mt-2"
                      onClick={() => navigate('/deadlines')}
                    >
                      {isRTL ? 'إضافة موعد' : 'Add a deadline'}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {upcomingDeadlines.slice(0, 3).map((deadline, i) => {
                      const dueDate = new Date(deadline.due_date);
                      const now = new Date();
                      const daysLeft = Math.ceil((dueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
                      
                      return (
                        <motion.div
                          key={deadline.id}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.1 * i }}
                          className="flex items-center justify-between rounded-xl border border-border p-4 hover:bg-muted/50 transition-colors cursor-pointer"
                          onClick={() => navigate('/deadlines')}
                        >
                          <div>
                            <p className="font-medium">
                              {isRTL ? (deadline.title_ar || deadline.title) : deadline.title}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {dueDate.toLocaleDateString(isRTL ? 'ar-SA' : 'en-US')}
                            </p>
                          </div>
                          <span className={`rounded-full px-4 py-1.5 text-sm font-bold ${
                            daysLeft <= 2 ? 'bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/20' :
                            daysLeft <= 5 ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/20' :
                            'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                          }`}>
                            {daysLeft} {isRTL ? 'أيام' : 'days'}
                          </span>
                        </motion.div>
                      );
                    })}
                    {upcomingDeadlines.length > 3 && (
                      <Button 
                        variant="ghost" 
                        className="w-full"
                        onClick={() => navigate('/deadlines')}
                      >
                        {isRTL ? `عرض الكل (${upcomingDeadlines.length})` : `View all (${upcomingDeadlines.length})`}
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </CardGlass>
          </motion.div>

          {/* Quick AI Chat */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.55 }}
          >
            <CardGlass className="h-full bg-gradient-to-br from-primary/5 to-secondary/5 border-primary/20">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-lg font-semibold">
                  <Brain className="h-5 w-5 text-primary" />
                  {isRTL ? 'المرشد الذكي' : 'AI Advisor'}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  {isRTL 
                    ? 'اسأل المرشد الذكي عن أي شيء يتعلق بدراستك'
                    : 'Ask the AI advisor about anything related to your studies'}
                </p>
                <div className="space-y-2">
                  {[
                    { ar: 'ما هي المتطلبات السابقة لمقرر CS301؟', en: 'Prerequisites for CS301?' },
                    { ar: 'كيف أحسن معدلي؟', en: 'How to improve my GPA?' },
                    { ar: 'ما هي الخطة الأمثل للتخرج؟', en: 'Best graduation plan?' },
                  ].map((q, i) => (
                    <Button
                      key={i}
                      variant="outline"
                      size="sm"
                      className="w-full justify-start text-left text-xs h-auto py-2 hover:bg-primary/10"
                      onClick={() => navigate('/chat')}
                    >
                      {isRTL ? q.ar : q.en}
                    </Button>
                  ))}
                </div>
                <Button 
                  className="w-full gap-2"
                  onClick={() => navigate('/chat')}
                >
                  <MessageSquare className="h-4 w-4" />
                  {isRTL ? 'بدء محادثة' : 'Start Chat'}
                </Button>
              </CardContent>
            </CardGlass>
          </motion.div>
        </div>

        {/* Extended Stats Section */}
        {semesterSummaries.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.6 }}
            className="grid gap-6 md:grid-cols-2"
          >
            {/* GPA History Chart */}
            <CardGlass>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg font-semibold flex items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-primary" />
                  {isRTL ? 'تطور المعدل التراكمي' : 'GPA Trend'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={semesterSummaries
                      .filter(s => s.academic_year && s.semester && s.semesterGPA > 0)
                      .map((s, idx) => ({
                        semester: `${s.academic_year?.split('/')[0] || ''}\n${s.semester || ''}`,
                        gpa: s.semesterGPA || 0,
                        index: idx
                      }))}>
                      <defs>
                        <linearGradient id="gpaGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.4}/>
                          <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                      <XAxis 
                        dataKey="semester" 
                        tick={{ fontSize: 11, fill: isDark ? '#d1d5db' : '#4b5563' }}
                        angle={-45}
                        textAnchor="end"
                        height={80}
                      />
                      <YAxis 
                        domain={[0, 4]} 
                        tick={{ fontSize: 12, fill: isDark ? '#d1d5db' : '#4b5563' }}
                      />
                      <Tooltip 
                        contentStyle={{
                          backgroundColor: isDark ? '#1f2937' : '#ffffff',
                          border: `1px solid ${isDark ? '#374151' : '#e5e7eb'}`,
                          borderRadius: '12px',
                        }}
                        formatter={(value: number) => [value.toFixed(2), isRTL ? 'المعدل' : 'GPA']}
                      />
                      <Area
                        type="monotone"
                        dataKey="gpa"
                        stroke="hsl(var(--primary))"
                        strokeWidth={3}
                        fill="url(#gpaGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </CardGlass>

            {/* Study Statistics */}
            <CardGlass>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg font-semibold flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-primary" />
                  {isRTL ? 'إحصائيات الدراسة' : 'Study Statistics'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-500/10 to-teal-500/10 border border-emerald-500/20">
                    <div className="flex items-center gap-2 mb-2">
                      <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                      <span className="text-sm font-medium">{isRTL ? 'مقررات ناجحة' : 'Passed'}</span>
                    </div>
                    <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                      {displayData.passedCourses}
                    </p>
                  </div>
                  {displayData.failedCourses > 0 && (
                    <div className="p-4 rounded-xl bg-gradient-to-br from-red-500/10 to-orange-500/10 border border-red-500/20">
                      <div className="flex items-center gap-2 mb-2">
                        <AlertTriangle className="h-5 w-5 text-red-500" />
                        <span className="text-sm font-medium">{isRTL ? 'مقررات راسبة' : 'Failed'}</span>
                      </div>
                      <p className="text-2xl font-bold text-red-600 dark:text-red-400">
                        {displayData.failedCourses}
                      </p>
                    </div>
                  )}
                  <div className="p-4 rounded-xl bg-gradient-to-br from-blue-500/10 to-indigo-500/10 border border-blue-500/20">
                    <div className="flex items-center gap-2 mb-2">
                      <Clock className="h-5 w-5 text-blue-500" />
                      <span className="text-sm font-medium">{isRTL ? 'معدل الساعات/فصل' : 'Avg Hours/Sem'}</span>
                    </div>
                    <p className="text-2xl font-bold text-blue-600 dark:text-blue-400">
                      {semesterSummaries.length > 0 
                        ? Math.round(displayData.totalCredits / semesterSummaries.length)
                        : 0}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-gradient-to-br from-purple-500/10 to-pink-500/10 border border-purple-500/20">
                    <div className="flex items-center gap-2 mb-2">
                      <GraduationCap className="h-5 w-5 text-purple-500" />
                      <span className="text-sm font-medium">{isRTL ? 'الفصول المنجزة' : 'Semesters'}</span>
                    </div>
                    <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">
                      {semesterSummaries.length}
                    </p>
                  </div>
                </div>
              </CardContent>
            </CardGlass>
          </motion.div>
        )}

        {/* Recent Grades */}
        {academicCourses.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.7 }}
          >
            <CardGlass>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-lg font-semibold flex items-center gap-2">
                  <Award className="h-5 w-5 text-primary" />
                  {isRTL ? 'الدرجات الأخيرة' : 'Recent Grades'}
                </CardTitle>
                <Button variant="ghost" size="sm" onClick={() => navigate('/academic-record')} className="group">
                  {isRTL ? 'عرض السجل الكامل' : 'View Full Record'}
                  {isRTL ? <ChevronLeft className="mr-1 h-4 w-4 group-hover:-translate-x-1 transition-transform" /> : <ChevronRight className="ml-1 h-4 w-4 group-hover:translate-x-1 transition-transform" />}
                </Button>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {academicCourses.slice(-6).reverse().map((course, i) => {
                    const finalGrade = course.final_grade;
                    const gradeColor = finalGrade && finalGrade >= 90 ? 'text-emerald-600 dark:text-emerald-400' :
                                       finalGrade && finalGrade >= 80 ? 'text-blue-600 dark:text-blue-400' :
                                       finalGrade && finalGrade >= 70 ? 'text-amber-600 dark:text-amber-400' :
                                       finalGrade && finalGrade >= 60 ? 'text-orange-600 dark:text-orange-400' :
                                       finalGrade ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground';
                    return (
                      <motion.div
                        key={`${course.course_code}-${course.academic_year}-${course.semester}-${i}`}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.05 * i }}
                        className="flex items-center justify-between rounded-xl bg-muted/50 p-4 hover:bg-muted/80 transition-colors"
                      >
                        <div className="flex items-center gap-4 flex-1">
                          <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                            finalGrade && finalGrade >= 90 ? 'bg-emerald-500/20' :
                            finalGrade && finalGrade >= 80 ? 'bg-blue-500/20' :
                            finalGrade && finalGrade >= 70 ? 'bg-amber-500/20' :
                            finalGrade && finalGrade >= 60 ? 'bg-orange-500/20' :
                            finalGrade ? 'bg-red-500/20' : 'bg-muted'
                          }`}>
                            <BookOpen className={`h-5 w-5 ${gradeColor}`} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium truncate">{course.course_name}</p>
                            <p className="text-xs text-muted-foreground">
                              {course.course_code} • {course.credits || 3} {isRTL ? 'ساعة' : 'credits'} • {course.academic_year} {course.semester}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          {course.final_grade !== null && course.final_grade !== undefined && (
                            <div className="text-right">
                              <p className={`text-xl font-bold ${gradeColor}`}>
                                {course.final_grade}
                              </p>
                              {course.letter_grade && (
                                <p className={`text-xs font-semibold ${gradeColor}`}>
                                  {course.letter_grade}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </CardContent>
            </CardGlass>
          </motion.div>
        )}
      </div>
    </MainLayout>
  );
}
