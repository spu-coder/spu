import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import { useSearchParams } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { AnimatedBackground } from '@/components/ui/animated-background';
import { ParticlesBackground } from '@/components/ui/particles-background';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useLanguageStore } from '@/stores/languageStore';
import { useThemeStore } from '@/stores/themeStore';
import { useAuthStore } from '@/stores/authStore';
import { useAcademicRecord } from '@/hooks/useAcademicRecord';
import { Bell, Globe, Mail, Palette, Shield, ShieldCheck, BarChart3, BookOpen, Lock, Download, Loader2, Wrench, LogOut, Eye, EyeOff, Key, Activity, Smartphone, AlertTriangle, CheckCircle, Clock, UserCheck, FileText, RefreshCw, Database, Users, Settings2, Monitor, Crown, Network, Trophy, GraduationCap, MessageSquare, Send } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { exportAnalyticsReport } from '@/utils/analyticsExport';

export default function Settings() {
  const { language, setLanguage } = useLanguageStore();
  const { theme, setTheme } = useThemeStore();
  const { user, userRole } = useAuthStore();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const isRTL = language === 'ar';
  const contentRef = useRef(null);
  const contentInView = useInView(contentRef, { once: true, amount: 0.2 });
  const { summary, allCourses, isLoading: isAcademicLoading } = useAcademicRecord();
  const [isExporting, setIsExporting] = useState(false);
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [activeSessionsDialog, setActiveSessionsDialog] = useState(false);
  const [loginHistoryDialog, setLoginHistoryDialog] = useState(false);
  const [devicesDialog, setDevicesDialog] = useState(false);
  const [permissionsDialog, setPermissionsDialog] = useState(false);
  const [securitySettingsDialog, setSecuritySettingsDialog] = useState(false);
  const [twoFactorDialog, setTwoFactorDialog] = useState(false);

  const tabParam = searchParams.get('tab');
  const activeTab = useMemo<'appearance' | 'notifications' | 'security' | 'admin-settings'>(() => {
    if (tabParam === 'appearance' || tabParam === 'notifications' || tabParam === 'security' || tabParam === 'admin-settings') return tabParam;
    return 'appearance';
  }, [tabParam]);

  useEffect(() => {
    if (!tabParam || (tabParam !== 'appearance' && tabParam !== 'notifications' && tabParam !== 'security' && tabParam !== 'admin-settings')) {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set('tab', 'appearance');
        return next;
      }, { replace: true });
    }
  }, [tabParam, setSearchParams]);

  // Load maintenance mode from app_settings - Only for admins
  useEffect(() => {
    if (userRole !== 'admin') {
      return;
    }
    
    const loadMaintenanceMode = async () => {
      try {
        const { data, error } = await supabase
          .from('app_settings')
          .select('value')
          .eq('key', 'maintenance_mode')
          .maybeSingle();
        
        if (error) {
          // If table doesn't exist or other error, silently fail (not critical)
          console.debug('Error loading maintenance mode:', error);
          return;
        }
        
        if (data?.value) {
          const value = typeof data.value === 'string' ? data.value : String(data.value);
          setMaintenanceMode(value === 'true');
        }
      } catch (error) {
        // Silently handle errors (table may not exist)
        console.debug('Error loading maintenance mode:', error);
      }
    };
    loadMaintenanceMode();
  }, [userRole]);

  const [notificationPrefs, setNotificationPrefs] = useState({
    email: true,
    push: true,
    weekly: true,
    courses: true,
  });

  // Admin Settings State
  const [adminSettings, setAdminSettings] = useState({
    twoFactorAuth: true,
    sessionTimeout: 30,
    loginAttempts: 5,
    emailNotifications: true,
    pushNotifications: true,
    weeklyReports: false,
    userManagement: true,
    courseManagement: true,
    knowledgeBaseManagement: true,
    neo4jSync: true,
    achievementsManagement: true,
    specializationRequests: true,
    studyGroupsManagement: true,
    deadlinesManagement: true,
    fullAccess: true,
    assignedStudentsManagement: true,
    viewReportsAnalytics: true,
    sendNotifications: true,
    viewStudentChats: true,
    manageAssignments: true,
    viewStatistics: true,
    limitedAccess: true,
  });

  // Load admin settings from localStorage
  useEffect(() => {
    if (userRole === 'admin') {
      const saved = localStorage.getItem('adminSettings');
      if (saved) {
        try {
          setAdminSettings(JSON.parse(saved));
        } catch (e) {
          console.error('Error loading admin settings:', e);
        }
      }
    }
  }, [userRole]);

  // Save admin settings to localStorage
  const saveAdminSettings = (newSettings: typeof adminSettings) => {
    setAdminSettings(newSettings);
    localStorage.setItem('adminSettings', JSON.stringify(newSettings));
    toast({
      title: isRTL ? 'تم الحفظ' : 'Saved',
      description: isRTL ? 'تم حفظ الإعدادات بنجاح' : 'Settings saved successfully',
      duration: 2000,
    });
  };

  // Toggle function for boolean settings
  const toggleSetting = (key: keyof typeof adminSettings) => {
    if (typeof adminSettings[key] === 'boolean') {
      const newSettings = { ...adminSettings, [key]: !adminSettings[key] };
      saveAdminSettings(newSettings);
    }
  };

  // Update function for number settings
  const updateNumberSetting = (key: keyof typeof adminSettings, value: number) => {
    const newSettings = { ...adminSettings, [key]: value };
    saveAdminSettings(newSettings);
  };

  const handlePasswordChange = async () => {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(
        (await supabase.auth.getUser()).data.user?.email || '',
        { redirectTo: `${window.location.origin}/auth` }
      );
      if (error) throw error;
      toast({
        title: isRTL ? 'تم إرسال رابط التغيير' : 'Reset Link Sent',
        description: isRTL ? 'تحقق من بريدك الإلكتروني' : 'Check your email',
        duration: 5000,
      });
    } catch (error: any) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: error.message,
        variant: 'destructive',
        duration: 5000,
      });
    }
  };

  const handleMaintenanceModeToggle = async (enabled: boolean) => {
    // التحقق من صلاحيات المشرف
    if (userRole !== 'admin') {
      toast({
        title: isRTL ? 'غير مصرح' : 'Unauthorized',
        description: isRTL 
          ? 'فقط المشرفون يمكنهم تعديل وضع الصيانة'
          : 'Only admins can modify maintenance mode',
        variant: 'destructive',
        duration: 5000,
      });
      return;
    }

    try {
      setMaintenanceMode(enabled);
      const { error } = await supabase
        .from('app_settings')
        .upsert({
          key: 'maintenance_mode',
          value: { value: enabled ? 'true' : 'false' }
        }, {
          onConflict: 'key'
        });
      
      if (error) throw error;
      
      toast({
        title: isRTL ? 'تم التحديث' : 'Updated',
        description: isRTL 
          ? (enabled ? 'تم تفعيل وضع الصيانة' : 'تم إيقاف وضع الصيانة')
          : (enabled ? 'Maintenance mode enabled' : 'Maintenance mode disabled'),
        duration: 3000,
      });
    } catch (error: any) {
      setMaintenanceMode(!enabled); // Revert on error
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: error.message,
        variant: 'destructive',
        duration: 5000,
      });
    }
  };

  const handleWeeklyReportExport = async () => {
    if (!summary || !allCourses.length) {
      toast({
        variant: 'destructive',
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL ? 'لا توجد بيانات للتصدير' : 'No data to export',
      });
      return;
    }

    setIsExporting(true);
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name, email')
        .eq('user_id', user?.id)
        .single();

      const { data: studentData } = await supabase
        .from('students')
        .select('student_id, department, year_level')
        .eq('user_id', user?.id)
        .single();

      // Build grade distribution
      const gradeDistribution: Array<{ grade: string; count: number }> = [];
      const gradeCounts: Record<string, number> = {};
      
      allCourses.forEach(c => {
        if (c.letter_grade || c.final_grade !== null) {
          let grade = c.letter_grade || '';
          if (!grade && c.final_grade !== null) {
            // النظام السوري - القرار 300 (2011/2012)
            if (c.final_grade >= 98) grade = 'A+';
            else if (c.final_grade >= 95) grade = 'A';
            else if (c.final_grade >= 90) grade = 'A-';
            else if (c.final_grade >= 85) grade = 'B+';
            else if (c.final_grade >= 80) grade = 'B';
            else if (c.final_grade >= 75) grade = 'B-';
            else if (c.final_grade >= 70) grade = 'C+';
            else if (c.final_grade >= 65) grade = 'C';
            else if (c.final_grade >= 60) grade = 'C-';
            else if (c.final_grade >= 55) grade = 'D+';
            else if (c.final_grade >= 50) grade = 'D';
            else grade = 'F';
          }
          if (grade && grade !== 'P') {
            gradeCounts[grade] = (gradeCounts[grade] || 0) + 1;
          }
        }
      });

      Object.entries(gradeCounts).forEach(([grade, count]) => {
        gradeDistribution.push({ grade, count });
      });

      const exportData = {
        student: {
          name: profile?.full_name || 'Unknown',
          studentId: studentData?.student_id || 'N/A',
          department: studentData?.department || summary.major || 'N/A',
          yearLevel: studentData?.year_level || 1,
          gpa: summary.cumulativeGPA,
          totalCredits: summary.totalCompletedHours,
          email: profile?.email || 'N/A',
        },
        summary: {
          cumulativeGPA: summary.cumulativeGPA,
          totalCompletedHours: summary.totalCompletedHours,
          remainingHours: summary.remainingHours,
          passedCourses: summary.passedCourses,
          failedCourses: summary.failedCourses,
          progressPercentage: summary.progressPercentage,
        },
        semesters: summary.semesters.map((s) => ({
          academicYear: s.academic_year,
          semester: s.semester,
          semesterGPA: s.semesterGPA,
          earnedCredits: s.earnedCredits,
          courseCount: s.courses.length,
          lastModified: new Date().toISOString().split('T')[0],
        })),
        courses: allCourses.map(c => ({
          courseCode: c.course_code,
          courseName: c.course_name,
          credits: c.credits,
          finalGrade: c.final_grade,
          letterGrade: c.letter_grade,
          academicYear: c.academic_year,
          semester: c.semester,
          lastModified: new Date().toISOString().split('T')[0],
        })),
        gradeDistribution,
      };

      exportAnalyticsReport(exportData);

      toast({
        title: isRTL ? 'تم التصدير بنجاح' : 'Export Successful',
        description: isRTL ? 'تم تحميل التقرير الأسبوعي' : 'Weekly report downloaded successfully',
      });
    } catch (error) {
      console.error('Export error:', error);
      toast({
        variant: 'destructive',
        title: isRTL ? 'خطأ في التصدير' : 'Export Error',
        description: isRTL ? 'فشل في تصدير التقرير' : 'Failed to export report',
      });
    } finally {
      setIsExporting(false);
    }
  };

  const texts = {
    appearance: isRTL ? 'المظهر' : 'Appearance',
    language: isRTL ? 'اللغة' : 'Language',
    theme: isRTL ? 'السمة' : 'Theme',
    arabic: isRTL ? 'العربية' : 'Arabic',
    english: 'English',
    light: isRTL ? 'فاتح' : 'Light',
    dark: isRTL ? 'داكن' : 'Dark',
    notifications: isRTL ? 'الإشعارات' : 'Notifications',
    emailNotifications: isRTL ? 'إشعارات البريد الإلكتروني' : 'Email Notifications',
    pushNotifications: isRTL ? 'الإشعارات الفورية' : 'Push Notifications',
    weeklyReport: isRTL ? 'التقرير الأسبوعي' : 'Weekly Report',
    courseUpdates: isRTL ? 'تحديثات المقررات' : 'Course Updates',
    security: isRTL ? 'الأمان' : 'Security',
    changePassword: isRTL ? 'تغيير كلمة المرور' : 'Change Password',
    twoFactor: isRTL ? 'المصادقة الثنائية' : 'Two-Factor Authentication',
    maintenanceMode: isRTL ? 'وضع الصيانة' : 'Maintenance Mode',
    maintenanceModeDesc: isRTL ? 'تفعيل أو إيقاف وضع الصيانة للتطبيق' : 'Enable or disable maintenance mode for the app',
    exportWeeklyReport: isRTL ? 'تصدير التقرير الأسبوعي' : 'Export Weekly Report',
    exportWeeklyReportDesc: isRTL ? 'تحميل تقرير أسبوعي عن تقدمك الأكاديمي' : 'Download weekly report about your academic progress',
  };

  return (
    <div className="min-h-screen relative" dir={isRTL ? 'rtl' : 'ltr'}>
      <AnimatedBackground />
      <MainLayout>
        <div className="relative z-10 min-h-full">
          <div className="absolute inset-0">
            <ParticlesBackground particleCount={60} />
          </div>

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12" ref={contentRef}>
            {/* Page Header */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={contentInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
              transition={{ duration: 0.5 }}
              className="text-center mb-8"
            >
              <h1 className="text-4xl font-bold bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent">
                {isRTL ? 'الإعدادات' : 'Settings'}
              </h1>
              <p className="text-gray-600 dark:text-gray-300 mt-2">
                {isRTL ? 'إدارة إعدادات حسابك وتفضيلاتك' : 'Manage your account settings and preferences'}
              </p>
            </motion.div>

            <Tabs
              value={activeTab}
              onValueChange={(v) =>
                setSearchParams((prev) => {
                  const next = new URLSearchParams(prev);
                  next.set('tab', v);
                  return next;
                })
              }
              className="space-y-6"
              dir={isRTL ? 'rtl' : 'ltr'}
            >
              <div className="flex justify-center">
                <TabsList className="inline-flex rounded-xl bg-white/90 dark:bg-slate-800/90 backdrop-blur-md p-1.5 border border-gray-200/50 dark:border-white/30 shadow-2xl">
                  <TabsTrigger
                    value="appearance"
                    className="gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:via-purple-600 data-[state=active]:to-pink-600 dark:data-[state=active]:from-cyan-500 dark:data-[state=active]:via-purple-500 dark:data-[state=active]:to-pink-500 data-[state=active]:text-white transition-all"
                  >
                    <Palette className="h-4 w-4" />
                    <span className="hidden sm:inline">{texts.appearance}</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="notifications"
                    className="gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:via-purple-600 data-[state=active]:to-pink-600 dark:data-[state=active]:from-cyan-500 dark:data-[state=active]:via-purple-500 dark:data-[state=active]:to-pink-500 data-[state=active]:text-white transition-all"
                  >
                    <Bell className="h-4 w-4" />
                    <span className="hidden sm:inline">{texts.notifications}</span>
                  </TabsTrigger>
                  <TabsTrigger
                    value="security"
                    className="gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:via-purple-600 data-[state=active]:to-pink-600 dark:data-[state=active]:from-cyan-500 dark:data-[state=active]:via-purple-500 dark:data-[state=active]:to-pink-500 data-[state=active]:text-white transition-all"
                  >
                    <Shield className="h-4 w-4" />
                    <span className="hidden sm:inline">{texts.security}</span>
                  </TabsTrigger>
                  {userRole === 'admin' && (
                    <TabsTrigger
                      value="admin-settings"
                      className="gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-indigo-600 data-[state=active]:via-purple-600 data-[state=active]:to-pink-600 dark:data-[state=active]:from-cyan-500 dark:data-[state=active]:via-purple-500 dark:data-[state=active]:to-pink-500 data-[state=active]:text-white transition-all"
                    >
                      <Crown className="h-4 w-4" />
                      <span className="hidden sm:inline">{isRTL ? 'إعدادات الأدمن' : 'Admin Settings'}</span>
                    </TabsTrigger>
                  )}
                </TabsList>
              </div>

              <TabsContent value="appearance" className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
              {/* Appearance Section */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={contentInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                transition={{ duration: 0.5, delay: 0.1 }}
              >
                <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-indigo-500/30 dark:hover:border-cyan-500/30 transition-all duration-300 flex flex-col">
                  <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 dark:from-cyan-500/15 dark:via-purple-500/15 dark:to-pink-500/15" />
                  <div className="absolute inset-0 rounded-lg opacity-0 hover:opacity-100 transition-opacity duration-300">
                    <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                  </div>
                  <CardHeader className="relative z-10">
                    <CardTitle className="flex items-center gap-2">
                      <motion.div
                        className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center shadow-lg"
                        whileHover={{ rotate: 10, scale: 1.1 }}
                      >
                        <Palette className="h-5 w-5 text-white" />
                      </motion.div>
                      {texts.appearance}
                    </CardTitle>
                    <CardDescription>
                      {isRTL ? 'تخصيص مظهر التطبيق' : 'Customize the app appearance'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6 relative z-10 flex-1">
                    {/* Language */}
                    <motion.div 
                      className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-indigo-50/50 to-purple-50/50 dark:from-indigo-950/30 dark:to-purple-950/30 border border-indigo-200/50 dark:border-indigo-500/30 hover:from-indigo-50/70 hover:to-purple-50/70 dark:hover:from-indigo-950/40 dark:hover:to-purple-950/40 transition-all duration-300 relative overflow-hidden"
                      whileHover={{ scale: 1.02 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                    >
                      <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                      </div>
                      <div className="relative z-10 flex items-center gap-3 flex-1">
                        <motion.div
                          className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-indigo-500/50 dark:group-hover:shadow-purple-500/50 transition-all duration-300"
                          whileHover={{ rotate: 10, scale: 1.1 }}
                          animate={{ 
                            boxShadow: ['0 0 20px rgba(99, 102, 241, 0.3)', '0 0 40px rgba(99, 102, 241, 0.5)', '0 0 20px rgba(99, 102, 241, 0.3)']
                          }}
                          transition={{ duration: 2, repeat: Infinity }}
                        >
                          <Globe className="h-6 w-6 text-white" />
                        </motion.div>
                        <div className="flex-1">
                          <p className="font-medium text-gray-900 dark:text-white">{texts.language}</p>
                          <p className="text-sm text-gray-600 dark:text-gray-300">
                            {isRTL ? 'اختر لغة العرض' : 'Choose display language'}
                          </p>
                        </div>
                      </div>
                      <div className="relative z-10">
                        <div className="relative">
                          <Select value={language} onValueChange={(v: 'ar' | 'en') => setLanguage(v)}>
                            <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-indigo-200/50 dark:border-indigo-500/30 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-indigo-500/20 dark:focus:ring-indigo-400/20 shadow-lg transition-all duration-300 ${
                              language === 'ar' 
                                ? 'shadow-indigo-500/30 dark:shadow-indigo-500/40 border-indigo-400/60 dark:border-indigo-400/60' 
                                : ''
                            }`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-white dark:bg-slate-800 border-indigo-200/50 dark:border-indigo-500/30">
                              <SelectItem value="ar" className="focus:bg-indigo-500/20 dark:focus:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400">{texts.arabic}</SelectItem>
                              <SelectItem value="en" className="focus:bg-indigo-500/20 dark:focus:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400">{texts.english}</SelectItem>
                            </SelectContent>
                          </Select>
                          <motion.div
                            className="absolute -inset-1 rounded-md bg-gradient-to-r from-indigo-500 to-purple-500 blur-md opacity-50 dark:opacity-60 -z-10"
                            animate={{
                              opacity: [0.5, 0.7, 0.5],
                            }}
                            transition={{
                              duration: 2,
                              repeat: Infinity,
                              ease: "easeInOut",
                            }}
                          />
                        </div>
                      </div>
                    </motion.div>

                    {/* Theme */}
                    <motion.div 
                      className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-purple-50/50 to-pink-50/50 dark:from-purple-950/30 dark:to-pink-950/30 border border-purple-200/50 dark:border-purple-500/30 hover:from-purple-50/70 hover:to-pink-50/70 dark:hover:from-purple-950/40 dark:hover:to-pink-950/40 transition-all duration-300 relative overflow-hidden"
                      whileHover={{ scale: 1.02 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                    >
                      <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500 to-pink-500 blur-xl opacity-30 dark:opacity-40" />
                      </div>
                      <div className="relative z-10 flex items-center gap-3 flex-1">
                        <motion.div
                          className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-purple-500/50 dark:group-hover:shadow-pink-500/50 transition-all duration-300"
                          whileHover={{ rotate: 10, scale: 1.1 }}
                          animate={{ 
                            boxShadow: ['0 0 20px rgba(168, 85, 247, 0.3)', '0 0 40px rgba(168, 85, 247, 0.5)', '0 0 20px rgba(168, 85, 247, 0.3)']
                          }}
                          transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
                        >
                          <Palette className="h-6 w-6 text-white" />
                        </motion.div>
                        <div className="flex-1">
                          <p className="font-medium text-gray-900 dark:text-white">{texts.theme}</p>
                          <p className="text-sm text-gray-600 dark:text-gray-300">
                            {isRTL ? 'اختر سمة الألوان' : 'Choose color theme'}
                          </p>
                        </div>
                      </div>
                      <div className="relative z-10">
                        <div className="relative">
                          <Select value={theme} onValueChange={(v: 'light' | 'dark') => setTheme(v)}>
                            <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-purple-200/50 dark:border-purple-500/30 focus:border-purple-500 dark:focus:border-purple-400 focus:ring-purple-500/20 dark:focus:ring-purple-400/20 shadow-lg transition-all duration-300 ${
                              theme === 'dark' 
                                ? 'shadow-purple-500/30 dark:shadow-purple-500/40 border-purple-400/60 dark:border-purple-400/60' 
                                : ''
                            }`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-white dark:bg-slate-800 border-purple-200/50 dark:border-purple-500/30">
                              <SelectItem value="light" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20 text-purple-600 dark:text-purple-400">{texts.light}</SelectItem>
                              <SelectItem value="dark" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20 text-purple-600 dark:text-purple-400">{texts.dark}</SelectItem>
                            </SelectContent>
                          </Select>
                          <motion.div
                            className="absolute -inset-1 rounded-md bg-gradient-to-r from-purple-500 to-pink-500 blur-md opacity-50 dark:opacity-60 -z-10"
                            animate={{
                              opacity: [0.5, 0.7, 0.5],
                            }}
                            transition={{
                              duration: 2,
                              repeat: Infinity,
                              ease: "easeInOut",
                              delay: 0.5,
                            }}
                          />
                        </div>
                      </div>
                    </motion.div>

                    {/* Maintenance Mode - Only visible to admins */}
                    {userRole === 'admin' && (
                      <motion.div 
                        className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-orange-50/50 to-red-50/50 dark:from-orange-950/30 dark:to-red-950/30 border border-orange-200/50 dark:border-orange-500/30 hover:from-orange-50/70 hover:to-red-50/70 dark:hover:from-orange-950/40 dark:hover:to-red-950/40 transition-all duration-300 relative overflow-hidden"
                        whileHover={{ scale: 1.02 }}
                        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                      >
                        <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                          <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-orange-500 to-red-500 blur-xl opacity-30 dark:opacity-40" />
                        </div>
                        <div className="relative z-10 flex items-center gap-3 flex-1">
                          <motion.div
                            className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-orange-500/50 dark:group-hover:shadow-red-500/50 transition-all duration-300"
                            whileHover={{ rotate: 10, scale: 1.1 }}
                            animate={{ 
                              boxShadow: maintenanceMode 
                                ? ['0 0 20px rgba(249, 115, 22, 0.5)', '0 0 40px rgba(249, 115, 22, 0.7)', '0 0 20px rgba(249, 115, 22, 0.5)']
                                : ['0 0 20px rgba(249, 115, 22, 0.3)', '0 0 40px rgba(249, 115, 22, 0.5)', '0 0 20px rgba(249, 115, 22, 0.3)']
                            }}
                            transition={{ duration: 2, repeat: Infinity, delay: 1.5 }}
                          >
                            <Wrench className="h-6 w-6 text-white" />
                          </motion.div>
                          <div className="flex-1">
                            <p className="font-medium text-gray-900 dark:text-white">{texts.maintenanceMode}</p>
                            <p className="text-sm text-gray-600 dark:text-gray-300">
                              {texts.maintenanceModeDesc}
                            </p>
                          </div>
                        </div>
                        <div className="relative z-10">
                          <div className="relative">
                            <Switch 
                              checked={maintenanceMode}
                              onCheckedChange={handleMaintenanceModeToggle}
                              className="data-[state=checked]:bg-orange-500"
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>

              </TabsContent>

              <TabsContent value="notifications" className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
              {/* Notifications Section */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={contentInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                transition={{ duration: 0.5, delay: 0.2 }}
              >
                <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-blue-500/30 dark:hover:border-cyan-500/30 transition-all duration-300 flex flex-col">
                  <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 via-purple-500/10 to-pink-500/10 dark:from-blue-500/15 dark:via-purple-500/15 dark:to-pink-500/15" />
                  <div className="absolute inset-0 rounded-lg opacity-0 hover:opacity-100 transition-opacity duration-300">
                    <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-blue-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                  </div>
                  <CardHeader className="relative z-10">
                    <CardTitle className="flex items-center gap-2">
                      <motion.div
                        className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center shadow-lg"
                        whileHover={{ rotate: 10, scale: 1.1 }}
                      >
                        <Bell className="h-5 w-5 text-white" />
                      </motion.div>
                      {texts.notifications}
                    </CardTitle>
                    <CardDescription>
                      {isRTL ? 'إدارة تفضيلات الإشعارات' : 'Manage notification preferences'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6 relative z-10 flex-1">
                    {/* Email Notifications */}
                    <motion.div 
                      className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-blue-50/50 to-cyan-50/50 dark:from-blue-950/30 dark:to-cyan-950/30 border border-blue-200/50 dark:border-blue-500/30 hover:from-blue-50/70 hover:to-cyan-50/70 dark:hover:from-blue-950/40 dark:hover:to-cyan-950/40 transition-all duration-300 relative overflow-hidden"
                      whileHover={{ scale: 1.02 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                    >
                      <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-blue-500 to-cyan-500 blur-xl opacity-30 dark:opacity-40" />
                      </div>
                      <div className="relative z-10 flex items-center gap-3 flex-1">
                        <motion.div
                          className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-blue-500/50 dark:group-hover:shadow-cyan-500/50 transition-all duration-300"
                          whileHover={{ rotate: 10, scale: 1.1 }}
                          animate={{ 
                            boxShadow: ['0 0 20px rgba(59, 130, 246, 0.3)', '0 0 40px rgba(59, 130, 246, 0.5)', '0 0 20px rgba(59, 130, 246, 0.3)']
                          }}
                          transition={{ duration: 2, repeat: Infinity }}
                        >
                          <Mail className="h-6 w-6 text-white" />
                        </motion.div>
                        <div className="flex-1">
                          <p className="font-medium text-gray-900 dark:text-white">{texts.emailNotifications}</p>
                          <p className="text-sm text-gray-600 dark:text-gray-300">
                            {isRTL ? 'استقبال الإشعارات عبر البريد الإلكتروني' : 'Receive notifications via email'}
                          </p>
                        </div>
                      </div>
                      <div className="relative z-10">
                        <div className="relative">
                          <Select 
                            value={notificationPrefs.email ? 'enabled' : 'disabled'} 
                            onValueChange={(v) => setNotificationPrefs(prev => ({ ...prev, email: v === 'enabled' }))}
                          >
                            <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-blue-200/50 dark:border-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400 focus:ring-blue-500/20 dark:focus:ring-blue-400/20 shadow-lg transition-all duration-300 ${
                              notificationPrefs.email 
                                ? 'shadow-blue-500/30 dark:shadow-blue-500/40 border-blue-400/60 dark:border-blue-400/60' 
                                : ''
                            }`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-white dark:bg-slate-800 border-blue-200/50 dark:border-blue-500/30">
                              <SelectItem value="enabled" className="focus:bg-blue-500/20 dark:focus:bg-blue-500/20 text-blue-600 dark:text-blue-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                              <SelectItem value="disabled" className="focus:bg-blue-500/20 dark:focus:bg-blue-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                            </SelectContent>
                          </Select>
                          <motion.div
                            className="absolute -inset-1 rounded-md bg-gradient-to-r from-blue-500 to-cyan-500 blur-md opacity-50 dark:opacity-60 -z-10"
                            animate={{
                              opacity: [0.5, 0.7, 0.5],
                            }}
                            transition={{
                              duration: 2,
                              repeat: Infinity,
                              ease: "easeInOut",
                            }}
                          />
                        </div>
                      </div>
                    </motion.div>

                    {/* Push Notifications */}
                    <motion.div 
                      className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-purple-50/50 to-pink-50/50 dark:from-purple-950/30 dark:to-pink-950/30 border border-purple-200/50 dark:border-purple-500/30 hover:from-purple-50/70 hover:to-pink-50/70 dark:hover:from-purple-950/40 dark:hover:to-pink-950/40 transition-all duration-300 relative overflow-hidden"
                      whileHover={{ scale: 1.02 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                    >
                      <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500 to-pink-500 blur-xl opacity-30 dark:opacity-40" />
                      </div>
                      <div className="relative z-10 flex items-center gap-3 flex-1">
                        <motion.div
                          className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-purple-500/50 dark:group-hover:shadow-pink-500/50 transition-all duration-300"
                          whileHover={{ rotate: 10, scale: 1.1 }}
                          animate={{ 
                            boxShadow: ['0 0 20px rgba(168, 85, 247, 0.3)', '0 0 40px rgba(168, 85, 247, 0.5)', '0 0 20px rgba(168, 85, 247, 0.3)']
                          }}
                          transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
                        >
                          <Bell className="h-6 w-6 text-white" />
                        </motion.div>
                        <div className="flex-1">
                          <p className="font-medium text-gray-900 dark:text-white">{texts.pushNotifications}</p>
                          <p className="text-sm text-gray-600 dark:text-gray-300">
                            {isRTL ? 'استقبال الإشعارات الفورية في المتصفح' : 'Receive push notifications in browser'}
                          </p>
                        </div>
                      </div>
                      <div className="relative z-10">
                        <div className="relative">
                          <Select 
                            value={notificationPrefs.push ? 'enabled' : 'disabled'} 
                            onValueChange={(v) => setNotificationPrefs(prev => ({ ...prev, push: v === 'enabled' }))}
                          >
                            <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-purple-200/50 dark:border-purple-500/30 focus:border-purple-500 dark:focus:border-purple-400 focus:ring-purple-500/20 dark:focus:ring-purple-400/20 shadow-lg transition-all duration-300 ${
                              notificationPrefs.push 
                                ? 'shadow-purple-500/30 dark:shadow-purple-500/40 border-purple-400/60 dark:border-purple-400/60' 
                                : ''
                            }`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-white dark:bg-slate-800 border-purple-200/50 dark:border-purple-500/30">
                              <SelectItem value="enabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20 text-purple-600 dark:text-purple-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                              <SelectItem value="disabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                            </SelectContent>
                          </Select>
                          <motion.div
                            className="absolute -inset-1 rounded-md bg-gradient-to-r from-purple-500 to-pink-500 blur-md opacity-50 dark:opacity-60 -z-10"
                            animate={{
                              opacity: [0.5, 0.7, 0.5],
                            }}
                            transition={{
                              duration: 2,
                              repeat: Infinity,
                              ease: "easeInOut",
                              delay: 0.5,
                            }}
                          />
                        </div>
                      </div>
                    </motion.div>

                    {/* Weekly Report */}
                    <motion.div 
                      className="group flex flex-col gap-3 p-4 rounded-lg bg-gradient-to-br from-emerald-50/50 to-teal-50/50 dark:from-emerald-950/30 dark:to-teal-950/30 border border-emerald-200/50 dark:border-emerald-500/30 hover:from-emerald-50/70 hover:to-teal-50/70 dark:hover:from-emerald-950/40 dark:hover:to-teal-950/40 transition-all duration-300 relative overflow-hidden"
                      whileHover={{ scale: 1.02 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                    >
                      <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 blur-xl opacity-30 dark:opacity-40" />
                      </div>
                      <div className="relative z-10 flex items-center justify-between">
                        <div className="flex items-center gap-3 flex-1">
                          <motion.div
                            className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-emerald-500/50 dark:group-hover:shadow-teal-500/50 transition-all duration-300"
                            whileHover={{ rotate: 10, scale: 1.1 }}
                            animate={{ 
                              boxShadow: ['0 0 20px rgba(16, 185, 129, 0.3)', '0 0 40px rgba(16, 185, 129, 0.5)', '0 0 20px rgba(16, 185, 129, 0.3)']
                            }}
                            transition={{ duration: 2, repeat: Infinity, delay: 1 }}
                          >
                            <BarChart3 className="h-6 w-6 text-white" />
                          </motion.div>
                          <div className="flex-1">
                            <p className="font-medium text-gray-900 dark:text-white">{texts.weeklyReport}</p>
                            <p className="text-sm text-gray-600 dark:text-gray-300">
                              {isRTL ? 'استقبال تقرير أسبوعي عن تقدمك الأكاديمي' : 'Receive weekly report about your academic progress'}
                            </p>
                          </div>
                        </div>
                        <div className="relative z-10">
                          <div className="relative">
                            <Select 
                              value={notificationPrefs.weekly ? 'enabled' : 'disabled'} 
                              onValueChange={(v) => setNotificationPrefs(prev => ({ ...prev, weekly: v === 'enabled' }))}
                            >
                              <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-emerald-200/50 dark:border-emerald-500/30 focus:border-emerald-500 dark:focus:border-emerald-400 focus:ring-emerald-500/20 dark:focus:ring-emerald-400/20 shadow-lg transition-all duration-300 ${
                                notificationPrefs.weekly 
                                  ? 'shadow-emerald-500/30 dark:shadow-emerald-500/40 border-emerald-400/60 dark:border-emerald-400/60' 
                                  : ''
                              }`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="bg-white dark:bg-slate-800 border-emerald-200/50 dark:border-emerald-500/30">
                                <SelectItem value="enabled" className="focus:bg-emerald-500/20 dark:focus:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                <SelectItem value="disabled" className="focus:bg-emerald-500/20 dark:focus:bg-emerald-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </div>
                      <div className="relative z-10">
                        <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                          <Button
                            onClick={handleWeeklyReportExport}
                            disabled={isExporting || isAcademicLoading || !summary || !allCourses.length}
                            className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white font-medium shadow-lg hover:shadow-xl hover:shadow-emerald-500/30 dark:hover:shadow-teal-500/30 transition-all"
                          >
                            {isExporting ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                {isRTL ? 'جاري التصدير...' : 'Exporting...'}
                              </>
                            ) : (
                              <>
                                <Download className="h-4 w-4 mr-2" />
                                {texts.exportWeeklyReport}
                              </>
                            )}
                          </Button>
                        </motion.div>
                      </div>
                    </motion.div>

                    {/* Course Updates */}
                    <motion.div 
                      className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-amber-50/50 to-orange-50/50 dark:from-amber-950/30 dark:to-orange-950/30 border border-amber-200/50 dark:border-amber-500/30 hover:from-amber-50/70 hover:to-orange-50/70 dark:hover:from-amber-950/40 dark:hover:to-orange-950/40 transition-all duration-300 relative overflow-hidden"
                      whileHover={{ scale: 1.02 }}
                      transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                    >
                      <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 blur-xl opacity-30 dark:opacity-40" />
                      </div>
                      <div className="relative z-10 flex items-center gap-3 flex-1">
                        <motion.div
                          className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-amber-500/50 dark:group-hover:shadow-orange-500/50 transition-all duration-300"
                          whileHover={{ rotate: 10, scale: 1.1 }}
                          animate={{ 
                            boxShadow: ['0 0 20px rgba(245, 158, 11, 0.3)', '0 0 40px rgba(245, 158, 11, 0.5)', '0 0 20px rgba(245, 158, 11, 0.3)']
                          }}
                          transition={{ duration: 2, repeat: Infinity, delay: 1.5 }}
                        >
                          <BookOpen className="h-6 w-6 text-white" />
                        </motion.div>
                        <div className="flex-1">
                          <p className="font-medium text-gray-900 dark:text-white">{texts.courseUpdates}</p>
                          <p className="text-sm text-gray-600 dark:text-gray-300">
                            {isRTL ? 'إشعارات عن تحديثات المقررات والمواد الدراسية' : 'Notifications about course and study material updates'}
                          </p>
                        </div>
                      </div>
                      <div className="relative z-10">
                        <div className="relative">
                          <Select 
                            value={notificationPrefs.courses ? 'enabled' : 'disabled'} 
                            onValueChange={(v) => setNotificationPrefs(prev => ({ ...prev, courses: v === 'enabled' }))}
                          >
                            <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-amber-200/50 dark:border-amber-500/30 focus:border-amber-500 dark:focus:border-amber-400 focus:ring-amber-500/20 dark:focus:ring-amber-400/20 shadow-lg transition-all duration-300 ${
                              notificationPrefs.courses 
                                ? 'shadow-amber-500/30 dark:shadow-amber-500/40 border-amber-400/60 dark:border-amber-400/60' 
                                : ''
                            }`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-white dark:bg-slate-800 border-amber-200/50 dark:border-amber-500/30">
                              <SelectItem value="enabled" className="focus:bg-amber-500/20 dark:focus:bg-amber-500/20 text-amber-600 dark:text-amber-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                              <SelectItem value="disabled" className="focus:bg-amber-500/20 dark:focus:bg-amber-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                            </SelectContent>
                          </Select>
                          <motion.div
                            className="absolute -inset-1 rounded-md bg-gradient-to-r from-amber-500 to-orange-500 blur-md opacity-50 dark:opacity-60 -z-10"
                            animate={{
                              opacity: [0.5, 0.7, 0.5],
                            }}
                            transition={{
                              duration: 2,
                              repeat: Infinity,
                              ease: "easeInOut",
                              delay: 1.5,
                            }}
                          />
                        </div>
                      </div>
                    </motion.div>
                  </CardContent>
                </Card>
              </motion.div>

              </TabsContent>

              <TabsContent value="security" className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
              {/* Security Section - Reorganized */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Authentication Section */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={contentInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                  transition={{ duration: 0.5, delay: 0.1 }}
                >
                  <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-red-500/30 dark:hover:border-orange-500/30 transition-all duration-300 h-full flex flex-col">
                    <div className="absolute inset-0 bg-gradient-to-br from-red-500/10 via-orange-500/10 to-red-500/10 dark:from-red-500/15 dark:via-orange-500/15 dark:to-red-500/15" />
                    <CardHeader className="relative z-10">
                      <CardTitle className="flex items-center gap-2">
                        <motion.div
                          className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center shadow-lg"
                          whileHover={{ rotate: 10, scale: 1.1 }}
                        >
                          <Key className="h-5 w-5 text-white" />
                        </motion.div>
                        {isRTL ? 'المصادقة' : 'Authentication'}
                      </CardTitle>
                      <CardDescription>
                        {isRTL ? 'إدارة المصادقة وكلمات المرور' : 'Manage authentication and passwords'}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4 relative z-10 flex-1">
                      {/* Change Password */}
                      <Dialog open={securitySettingsDialog} onOpenChange={setSecuritySettingsDialog}>
                        <DialogTrigger asChild>
                          <motion.div 
                            className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-red-50/50 to-orange-50/50 dark:from-red-950/30 dark:to-orange-950/30 border border-red-200/50 dark:border-red-500/30 hover:from-red-50/70 hover:to-orange-50/70 dark:hover:from-red-950/40 dark:hover:to-orange-950/40 transition-all duration-300 cursor-pointer relative overflow-hidden"
                            whileHover={{ scale: 1.02 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                          >
                            <div className="flex items-center gap-3 flex-1">
                              <motion.div
                                className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-orange-500 flex items-center justify-center shadow-lg"
                                whileHover={{ rotate: 10, scale: 1.1 }}
                              >
                                <Lock className="h-5 w-5 text-white" />
                              </motion.div>
                              <div>
                                <p className="font-medium text-gray-900 dark:text-white">{texts.changePassword}</p>
                                <p className="text-sm text-gray-600 dark:text-gray-300">
                                  {isRTL ? 'تحديث كلمة المرور' : 'Update your password'}
                                </p>
                              </div>
                            </div>
                            <Button variant="ghost" size="sm">
                              {isRTL ? 'فتح' : 'Open'}
                            </Button>
                          </motion.div>
                        </DialogTrigger>
                        <DialogContent className="max-w-md">
                          <DialogHeader>
                            <DialogTitle>{texts.changePassword}</DialogTitle>
                            <DialogDescription>
                              {isRTL ? 'سيتم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني' : 'A password reset link will be sent to your email'}
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4 py-4">
                            <Button 
                              onClick={handlePasswordChange}
                              className="w-full bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-600 hover:to-orange-600"
                            >
                              {isRTL ? 'إرسال رابط التغيير' : 'Send Reset Link'}
                            </Button>
                          </div>
                        </DialogContent>
                      </Dialog>

                      {/* Two-Factor Authentication */}
                      <Dialog open={twoFactorDialog} onOpenChange={setTwoFactorDialog}>
                        <DialogTrigger asChild>
                          <motion.div 
                            className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-purple-50/50 to-indigo-50/50 dark:from-purple-950/30 dark:to-indigo-950/30 border border-purple-200/50 dark:border-purple-500/30 hover:from-purple-50/70 hover:to-indigo-50/70 dark:hover:from-purple-950/40 dark:hover:to-indigo-950/40 transition-all duration-300 cursor-pointer relative overflow-hidden"
                            whileHover={{ scale: 1.02 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                          >
                            <div className="flex items-center gap-3 flex-1">
                              <motion.div
                                className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center shadow-lg"
                                whileHover={{ rotate: 10, scale: 1.1 }}
                              >
                                <ShieldCheck className="h-5 w-5 text-white" />
                              </motion.div>
                              <div>
                                <p className="font-medium text-gray-900 dark:text-white">{texts.twoFactor}</p>
                                <p className="text-sm text-gray-600 dark:text-gray-300">
                                  {isRTL ? 'طبقة أمان إضافية' : 'Extra security layer'}
                                </p>
                              </div>
                            </div>
                            <Badge variant="secondary">{isRTL ? 'قريباً' : 'Soon'}</Badge>
                          </motion.div>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>{texts.twoFactor}</DialogTitle>
                            <DialogDescription>
                              {isRTL ? 'المصادقة الثنائية قادمة قريباً' : 'Two-factor authentication coming soon'}
                            </DialogDescription>
                          </DialogHeader>
                        </DialogContent>
                      </Dialog>
                    </CardContent>
                  </Card>
                </motion.div>

                {/* Active Sessions Section */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={contentInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                  transition={{ duration: 0.5, delay: 0.2 }}
                >
                  <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-blue-500/30 dark:hover:border-cyan-500/30 transition-all duration-300 h-full flex flex-col">
                    <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 via-cyan-500/10 to-blue-500/10 dark:from-blue-500/15 dark:via-cyan-500/15 dark:to-blue-500/15" />
                    <CardHeader className="relative z-10">
                      <CardTitle className="flex items-center gap-2">
                        <motion.div
                          className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg"
                          whileHover={{ rotate: 10, scale: 1.1 }}
                        >
                          <Activity className="h-5 w-5 text-white" />
                        </motion.div>
                        {isRTL ? 'الجلسات النشطة' : 'Active Sessions'}
                      </CardTitle>
                      <CardDescription>
                        {isRTL ? 'إدارة جلسات تسجيل الدخول النشطة' : 'Manage active login sessions'}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4 relative z-10 flex-1">
                      <Dialog open={activeSessionsDialog} onOpenChange={setActiveSessionsDialog}>
                        <DialogTrigger asChild>
                          <motion.div 
                            className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-blue-50/50 to-cyan-50/50 dark:from-blue-950/30 dark:to-cyan-950/30 border border-blue-200/50 dark:border-blue-500/30 hover:from-blue-50/70 hover:to-cyan-50/70 dark:hover:from-blue-950/40 dark:hover:to-cyan-950/40 transition-all duration-300 cursor-pointer"
                            whileHover={{ scale: 1.02 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                          >
                            <div className="flex items-center gap-3 flex-1">
                              <Monitor className="h-10 w-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg text-white" />
                              <div>
                                <p className="font-medium text-gray-900 dark:text-white">
                                  {isRTL ? 'عرض الجلسات النشطة' : 'View Active Sessions'}
                                </p>
                                <p className="text-sm text-gray-600 dark:text-gray-300">
                                  {isRTL ? 'عرض جميع الأجهزة المسجلة حالياً' : 'View all currently logged in devices'}
                                </p>
                              </div>
                            </div>
                            <Button variant="ghost" size="sm">
                              {isRTL ? 'فتح' : 'Open'}
                            </Button>
                          </motion.div>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                          <DialogHeader>
                            <DialogTitle>{isRTL ? 'الجلسات النشطة' : 'Active Sessions'}</DialogTitle>
                            <DialogDescription>
                              {isRTL ? 'عرض وإدارة جميع جلسات تسجيل الدخول النشطة' : 'View and manage all active login sessions'}
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4 py-4">
                            <div className="space-y-3">
                              {/* Current Session */}
                              <div className="p-4 rounded-lg border border-green-200 dark:border-green-800 bg-green-50/50 dark:bg-green-950/20">
                                <div className="flex items-start justify-between">
                                  <div className="flex items-start gap-3 flex-1">
                                    <Monitor className="h-5 w-5 text-green-600 dark:text-green-400 mt-0.5" />
                                    <div className="flex-1">
                                      <div className="flex items-center gap-2 mb-1">
                                        <p className="font-medium text-gray-900 dark:text-white">
                                          {isRTL ? 'هذه الجلسة' : 'This Session'}
                                        </p>
                                        <Badge variant="outline" className="bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300">
                                          {isRTL ? 'نشطة' : 'Active'}
                                        </Badge>
                                      </div>
                                      <p className="text-sm text-gray-600 dark:text-gray-400">
                                        {navigator.userAgent.includes('Windows') ? 'Windows' : navigator.userAgent.includes('Mac') ? 'macOS' : navigator.userAgent.includes('Linux') ? 'Linux' : 'Unknown'} • {new Date().toLocaleDateString(isRTL ? 'ar' : 'en')}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
                                {isRTL ? 'جلسة واحدة نشطة' : '1 active session'}
                              </p>
                            </div>
                          </div>
                          <DialogFooter>
                            <Button variant="outline" onClick={() => setActiveSessionsDialog(false)}>
                              {isRTL ? 'إغلاق' : 'Close'}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>

                      {/* Login History */}
                      <Dialog open={loginHistoryDialog} onOpenChange={setLoginHistoryDialog}>
                        <DialogTrigger asChild>
                          <motion.div 
                            className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-indigo-50/50 to-purple-50/50 dark:from-indigo-950/30 dark:to-purple-950/30 border border-indigo-200/50 dark:border-indigo-500/30 hover:from-indigo-50/70 hover:to-purple-50/70 dark:hover:from-indigo-950/40 dark:hover:to-purple-950/40 transition-all duration-300 cursor-pointer"
                            whileHover={{ scale: 1.02 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                          >
                            <div className="flex items-center gap-3 flex-1">
                              <Clock className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center shadow-lg text-white" />
                              <div>
                                <p className="font-medium text-gray-900 dark:text-white">
                                  {isRTL ? 'سجل تسجيلات الدخول' : 'Login History'}
                                </p>
                                <p className="text-sm text-gray-600 dark:text-gray-300">
                                  {isRTL ? 'عرض تاريخ تسجيلات الدخول' : 'View login history'}
                                </p>
                              </div>
                            </div>
                            <Button variant="ghost" size="sm">
                              {isRTL ? 'فتح' : 'Open'}
                            </Button>
                          </motion.div>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                          <DialogHeader>
                            <DialogTitle>{isRTL ? 'سجل تسجيلات الدخول' : 'Login History'}</DialogTitle>
                            <DialogDescription>
                              {isRTL ? 'عرض سجل جميع محاولات تسجيل الدخول' : 'View history of all login attempts'}
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4 py-4">
                            <div className="space-y-3">
                              <div className="p-4 rounded-lg border border-gray-200 dark:border-gray-700">
                                <div className="flex items-start justify-between">
                                  <div className="flex items-start gap-3 flex-1">
                                    <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400 mt-0.5" />
                                    <div className="flex-1">
                                      <p className="font-medium text-gray-900 dark:text-white">
                                        {isRTL ? 'تسجيل دخول ناجح' : 'Successful Login'}
                                      </p>
                                      <p className="text-sm text-gray-600 dark:text-gray-400">
                                        {new Date().toLocaleString(isRTL ? 'ar' : 'en')}
                                      </p>
                                    </div>
                                  </div>
                                  <Badge variant="outline" className="bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300">
                                    {isRTL ? 'نجح' : 'Success'}
                                  </Badge>
                                </div>
                              </div>
                              <p className="text-sm text-gray-500 dark:text-gray-400 text-center">
                                {isRTL ? 'آخر تسجيل دخول: اليوم' : 'Last login: Today'}
                              </p>
                            </div>
                          </div>
                          <DialogFooter>
                            <Button variant="outline" onClick={() => setLoginHistoryDialog(false)}>
                              {isRTL ? 'إغلاق' : 'Close'}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </CardContent>
                  </Card>
                </motion.div>

                {/* Devices Section */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={contentInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                  transition={{ duration: 0.5, delay: 0.3 }}
                >
                  <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-emerald-500/30 dark:hover:border-teal-500/30 transition-all duration-300 h-full flex flex-col">
                    <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 via-teal-500/10 to-emerald-500/10 dark:from-emerald-500/15 dark:via-teal-500/15 dark:to-emerald-500/15" />
                    <CardHeader className="relative z-10">
                      <CardTitle className="flex items-center gap-2">
                        <motion.div
                          className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center shadow-lg"
                          whileHover={{ rotate: 10, scale: 1.1 }}
                        >
                          <Smartphone className="h-5 w-5 text-white" />
                        </motion.div>
                        {isRTL ? 'الأجهزة المسجلة' : 'Registered Devices'}
                      </CardTitle>
                      <CardDescription>
                        {isRTL ? 'إدارة الأجهزة المرتبطة بحسابك' : 'Manage devices linked to your account'}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4 relative z-10 flex-1">
                      <Dialog open={devicesDialog} onOpenChange={setDevicesDialog}>
                        <DialogTrigger asChild>
                          <motion.div 
                            className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-emerald-50/50 to-teal-50/50 dark:from-emerald-950/30 dark:to-teal-950/30 border border-emerald-200/50 dark:border-emerald-500/30 hover:from-emerald-50/70 hover:to-teal-50/70 dark:hover:from-emerald-950/40 dark:hover:to-teal-950/40 transition-all duration-300 cursor-pointer"
                            whileHover={{ scale: 1.02 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                          >
                            <div className="flex items-center gap-3 flex-1">
                              <Smartphone className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center shadow-lg text-white" />
                              <div>
                                <p className="font-medium text-gray-900 dark:text-white">
                                  {isRTL ? 'عرض الأجهزة' : 'View Devices'}
                                </p>
                                <p className="text-sm text-gray-600 dark:text-gray-300">
                                  {isRTL ? 'عرض جميع الأجهزة المسجلة' : 'View all registered devices'}
                                </p>
                              </div>
                            </div>
                            <Button variant="ghost" size="sm">
                              {isRTL ? 'فتح' : 'Open'}
                            </Button>
                          </motion.div>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                          <DialogHeader>
                            <DialogTitle>{isRTL ? 'الأجهزة المسجلة' : 'Registered Devices'}</DialogTitle>
                            <DialogDescription>
                              {isRTL ? 'إدارة الأجهزة التي يمكنها الوصول إلى حسابك' : 'Manage devices that can access your account'}
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4 py-4">
                            <div className="space-y-3">
                              <div className="p-4 rounded-lg border border-gray-200 dark:border-gray-700">
                                <div className="flex items-start justify-between">
                                  <div className="flex items-start gap-3 flex-1">
                                    <Smartphone className="h-5 w-5 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                                    <div className="flex-1">
                                      <p className="font-medium text-gray-900 dark:text-white">
                                        {navigator.userAgent.includes('Windows') ? 'Windows Device' : navigator.userAgent.includes('Mac') ? 'macOS Device' : navigator.userAgent.includes('Linux') ? 'Linux Device' : 'Current Device'}
                                      </p>
                                      <p className="text-sm text-gray-600 dark:text-gray-400">
                                        {navigator.userAgent.substring(0, 50)}...
                                      </p>
                                      <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
                                        {isRTL ? 'آخر نشاط: الآن' : 'Last activity: Just now'}
                                      </p>
                                    </div>
                                  </div>
                                  <Badge variant="outline" className="bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300">
                                    {isRTL ? 'نشط' : 'Active'}
                                  </Badge>
                                </div>
                              </div>
                            </div>
                          </div>
                          <DialogFooter>
                            <Button variant="outline" onClick={() => setDevicesDialog(false)}>
                              {isRTL ? 'إغلاق' : 'Close'}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </CardContent>
                  </Card>
                </motion.div>

                {/* Permissions & Security Settings */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={contentInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                  transition={{ duration: 0.5, delay: 0.4 }}
                >
                  <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-amber-500/30 dark:hover:border-yellow-500/30 transition-all duration-300 h-full flex flex-col">
                    <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 via-yellow-500/10 to-amber-500/10 dark:from-amber-500/15 dark:via-yellow-500/15 dark:to-amber-500/15" />
                    <CardHeader className="relative z-10">
                      <CardTitle className="flex items-center gap-2">
                        <motion.div
                          className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-500 flex items-center justify-center shadow-lg"
                          whileHover={{ rotate: 10, scale: 1.1 }}
                        >
                          <Settings2 className="h-5 w-5 text-white" />
                        </motion.div>
                        {isRTL ? 'الأذونات والإعدادات' : 'Permissions & Settings'}
                      </CardTitle>
                      <CardDescription>
                        {isRTL ? 'إدارة الأذونات وإعدادات الأمان' : 'Manage permissions and security settings'}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4 relative z-10 flex-1">
                      <Dialog open={permissionsDialog} onOpenChange={setPermissionsDialog}>
                        <DialogTrigger asChild>
                          <motion.div 
                            className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-amber-50/50 to-yellow-50/50 dark:from-amber-950/30 dark:to-yellow-950/30 border border-amber-200/50 dark:border-amber-500/30 hover:from-amber-50/70 hover:to-yellow-50/70 dark:hover:from-amber-950/40 dark:hover:to-yellow-950/40 transition-all duration-300 cursor-pointer"
                            whileHover={{ scale: 1.02 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                          >
                            <div className="flex items-center gap-3 flex-1">
                              <UserCheck className="h-10 w-10 rounded-xl bg-gradient-to-br from-amber-500 to-yellow-500 flex items-center justify-center shadow-lg text-white" />
                              <div>
                                <p className="font-medium text-gray-900 dark:text-white">
                                  {isRTL ? 'عرض الأذونات' : 'View Permissions'}
                                </p>
                                <p className="text-sm text-gray-600 dark:text-gray-300">
                                  {isRTL ? 'عرض صلاحيات حسابك' : 'View your account permissions'}
                                </p>
                              </div>
                            </div>
                            <Button variant="ghost" size="sm">
                              {isRTL ? 'فتح' : 'Open'}
                            </Button>
                          </motion.div>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                          <DialogHeader>
                            <DialogTitle>{isRTL ? 'الأذونات' : 'Permissions'}</DialogTitle>
                            <DialogDescription>
                              {isRTL ? 'عرض جميع الأذونات المرتبطة بحسابك' : 'View all permissions associated with your account'}
                            </DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4 py-4">
                            <div className="space-y-3">
                              <div className="p-4 rounded-lg border border-gray-200 dark:border-gray-700">
                                <div className="flex items-center gap-3">
                                  <CheckCircle className="h-5 w-5 text-green-600 dark:text-green-400" />
                                  <div className="flex-1">
                                    <p className="font-medium text-gray-900 dark:text-white">
                                      {isRTL ? 'وصول أساسي' : 'Basic Access'}
                                    </p>
                                    <p className="text-sm text-gray-600 dark:text-gray-400">
                                      {isRTL ? 'قراءة وإدارة بياناتك الشخصية' : 'Read and manage your personal data'}
                                    </p>
                                  </div>
                                  <Badge variant="outline" className="bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300">
                                    {isRTL ? 'مُفعل' : 'Enabled'}
                                  </Badge>
                                </div>
                              </div>
                              <div className="p-4 rounded-lg border border-gray-200 dark:border-gray-700">
                                <div className="flex items-center gap-3">
                                  <Database className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                                  <div className="flex-1">
                                    <p className="font-medium text-gray-900 dark:text-white">
                                      {isRTL ? 'وصول البيانات' : 'Data Access'}
                                    </p>
                                    <p className="text-sm text-gray-600 dark:text-gray-400">
                                      {isRTL ? 'الوصول إلى بياناتك الأكاديمية' : 'Access to your academic data'}
                                    </p>
                                  </div>
                                  <Badge variant="outline" className="bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300">
                                    {isRTL ? 'مُفعل' : 'Enabled'}
                                  </Badge>
                                </div>
                              </div>
                            </div>
                          </div>
                          <DialogFooter>
                            <Button variant="outline" onClick={() => setPermissionsDialog(false)}>
                              {isRTL ? 'إغلاق' : 'Close'}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </CardContent>
                  </Card>
                </motion.div>
              </div>
              </TabsContent>

              {/* Admin Settings Tab - Only for admins */}
              {userRole === 'admin' && (
                <TabsContent value="admin-settings" className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
                  {/* Maintenance Mode */}
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={contentInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                    transition={{ duration: 0.5, delay: 0.1 }}
                  >
                    <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-indigo-500/30 dark:hover:border-cyan-500/30 transition-all duration-300 flex flex-col">
                      <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 dark:from-cyan-500/15 dark:via-purple-500/15 dark:to-pink-500/15" />
                      <div className="absolute inset-0 rounded-lg opacity-0 hover:opacity-100 transition-opacity duration-300">
                        <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                      </div>
                      <CardHeader className="relative z-10">
                        <CardTitle className="flex items-center gap-2">
                          <motion.div
                            className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center shadow-lg"
                            whileHover={{ rotate: 10, scale: 1.1 }}
                          >
                            <Wrench className="h-5 w-5 text-white" />
                          </motion.div>
                          {isRTL ? 'وضع الصيانة' : 'Maintenance Mode'}
                        </CardTitle>
                        <CardDescription>
                          {isRTL ? 'تفعيل أو إيقاف وضع الصيانة للتطبيق' : 'Enable or disable maintenance mode for the app'}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6 relative z-10 flex-1">
                        <motion.div 
                          className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-orange-50/50 to-red-50/50 dark:from-orange-950/30 dark:to-red-950/30 border border-orange-200/50 dark:border-orange-500/30 hover:from-orange-50/70 hover:to-red-50/70 dark:hover:from-orange-950/40 dark:hover:to-red-950/40 transition-all duration-300 relative overflow-hidden"
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        >
                          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-orange-500 to-red-500 blur-xl opacity-30 dark:opacity-40" />
                          </div>
                          <div className="relative z-10 flex items-center gap-3 flex-1">
                            <motion.div
                              className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-500 to-red-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-orange-500/50 dark:group-hover:shadow-red-500/50 transition-all duration-300"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              animate={{ 
                                boxShadow: maintenanceMode 
                                  ? ['0 0 20px rgba(249, 115, 22, 0.5)', '0 0 40px rgba(249, 115, 22, 0.7)', '0 0 20px rgba(249, 115, 22, 0.5)']
                                  : ['0 0 20px rgba(249, 115, 22, 0.3)', '0 0 40px rgba(249, 115, 22, 0.5)', '0 0 20px rgba(249, 115, 22, 0.3)']
                              }}
                              transition={{ duration: 2, repeat: Infinity, delay: 1.5 }}
                            >
                              <Wrench className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'وضع الصيانة' : 'Maintenance Mode'}</p>
                              <p className="text-sm text-gray-600 dark:text-gray-300">
                                {isRTL ? 'تفعيل أو إيقاف وضع الصيانة للتطبيق' : 'Enable or disable maintenance mode for the app'}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10">
                            <div className="relative">
                              <Select 
                                value={maintenanceMode ? 'enabled' : 'disabled'} 
                                onValueChange={(v) => handleMaintenanceModeToggle(v === 'enabled')}
                              >
                                <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-orange-200/50 dark:border-orange-500/30 focus:border-orange-500 dark:focus:border-orange-400 focus:ring-orange-500/20 dark:focus:ring-orange-400/20 shadow-lg transition-all duration-300 ${
                                  maintenanceMode 
                                    ? 'shadow-orange-500/30 dark:shadow-orange-500/40 border-orange-400/60 dark:border-orange-400/60' 
                                    : ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white dark:bg-slate-800 border-orange-200/50 dark:border-orange-500/30">
                                  <SelectItem value="enabled" className="focus:bg-orange-500/20 dark:focus:bg-orange-500/20 text-orange-600 dark:text-orange-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                  <SelectItem value="disabled" className="focus:bg-orange-500/20 dark:focus:bg-orange-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                </SelectContent>
                              </Select>
                              <motion.div
                                className="absolute -inset-1 rounded-md bg-gradient-to-r from-orange-500 to-red-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                animate={{
                                  opacity: [0.5, 0.7, 0.5],
                                }}
                                transition={{
                                  duration: 2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                  delay: 1.5,
                                }}
                              />
                            </div>
                          </div>
                        </motion.div>
                      </CardContent>
                    </Card>
                  </motion.div>

                  {/* General, Security, and Notification Settings */}
                  <div className="grid md:grid-cols-3 gap-6">
                    <motion.div
                      initial={{ opacity: 0, x: -20 }}
                      animate={contentInView ? { opacity: 1, x: 0 } : { opacity: 0, x: -20 }}
                      transition={{ delay: 0.2 }}
                      className="h-full"
                    >
                      <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-indigo-500/30 dark:hover:border-cyan-500/30 transition-all duration-300 flex flex-col h-full">
                        <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 dark:from-cyan-500/15 dark:via-purple-500/15 dark:to-pink-500/15" />
                        <div className="absolute inset-0 rounded-lg opacity-0 hover:opacity-100 transition-opacity duration-300">
                          <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                        </div>
                        <CardHeader className="relative z-10">
                          <CardTitle className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                            <motion.div
                              className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center shadow-lg"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                            >
                              <Globe className="h-5 w-5 text-white" />
                            </motion.div>
                            {isRTL ? 'إعدادات عامة' : 'General Settings'}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6 relative z-10 flex-1">
                          {/* Site Name */}
                          <motion.div 
                            className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-indigo-50/50 to-purple-50/50 dark:from-indigo-950/30 dark:to-purple-950/30 border border-indigo-200/50 dark:border-indigo-500/30 hover:from-indigo-50/70 hover:to-purple-50/70 dark:hover:from-indigo-950/40 dark:hover:to-purple-950/40 transition-all duration-300 relative overflow-hidden"
                            whileHover={{ scale: 1.02 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                          >
                            <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                              <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                            </div>
                            <div className="relative z-10 flex items-center gap-3 flex-1">
                              <motion.div
                                className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-indigo-500/50 dark:group-hover:shadow-purple-500/50 transition-all duration-300"
                                whileHover={{ rotate: 10, scale: 1.1 }}
                                animate={{ 
                                  boxShadow: ['0 0 20px rgba(99, 102, 241, 0.3)', '0 0 40px rgba(99, 102, 241, 0.5)', '0 0 20px rgba(99, 102, 241, 0.3)']
                                }}
                                transition={{ duration: 2, repeat: Infinity }}
                              >
                                <Globe className="h-6 w-6 text-white" />
                              </motion.div>
                              <div className="flex-1">
                                <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'اسم الموقع' : 'Site Name'}</p>
                                <p className="text-sm text-gray-600 dark:text-gray-300">
                                  {isRTL ? 'اسم التطبيق المعروض للمستخدمين' : 'Application name displayed to users'}
                                </p>
                              </div>
                            </div>
                            <div className="relative z-10">
                              <Input defaultValue="IntelliPath" className="w-32 bg-white dark:bg-slate-700 border-indigo-200/50 dark:border-indigo-500/30 focus:border-indigo-500 dark:focus:border-indigo-400" dir="ltr" />
                            </div>
                          </motion.div>

                        
                          <motion.div 
                            className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-indigo-50/50 to-purple-50/50 dark:from-indigo-950/30 dark:to-purple-950/30 border border-indigo-200/50 dark:border-indigo-500/30 hover:from-indigo-50/70 hover:to-purple-50/70 dark:hover:from-indigo-950/40 dark:hover:to-purple-950/40 transition-all duration-300 relative overflow-hidden"
                            whileHover={{ scale: 1.02 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                          >
                            <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                              <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                            </div>
                            <div className="relative z-10 flex items-center gap-3 flex-1">
                              <motion.div
                                className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-indigo-500/50 dark:group-hover:shadow-purple-500/50 transition-all duration-300"
                                whileHover={{ rotate: 10, scale: 1.1 }}
                                animate={{ 
                                  boxShadow: ['0 0 20px rgba(99, 102, 241, 0.3)', '0 0 40px rgba(99, 102, 241, 0.5)', '0 0 20px rgba(99, 102, 241, 0.3)']
                                }}
                                transition={{ duration: 2, repeat: Infinity, delay: 0.3 }}
                              >
                                <Globe className="h-6 w-6 text-white" />
                              </motion.div>
                              <div className="flex-1">
                                <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'اللغة الافتراضية' : 'Default Language'}</p>
                                <p className="text-sm text-gray-600 dark:text-gray-300">
                                  {isRTL ? 'اللغة الافتراضية للتطبيق' : 'Default language for the application'}
                                </p>
                              </div>
                            </div>
                            <div className="relative z-10">
                              <div className="relative">
                                <Select defaultValue="ar">
                                  <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-indigo-200/50 dark:border-indigo-500/30 focus:border-indigo-500 dark:focus:border-indigo-400 focus:ring-indigo-500/20 dark:focus:ring-indigo-400/20 shadow-lg transition-all duration-300`}>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent className="bg-white dark:bg-slate-800 border-indigo-200/50 dark:border-indigo-500/30">
                                    <SelectItem value="ar" className="focus:bg-indigo-500/20 dark:focus:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400">عربي</SelectItem>
                                    <SelectItem value="en" className="focus:bg-indigo-500/20 dark:focus:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400">English</SelectItem>
                                  </SelectContent>
                                </Select>
                                <motion.div
                                  className="absolute -inset-1 rounded-md bg-gradient-to-r from-indigo-500 to-purple-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                  animate={{
                                    opacity: [0.5, 0.7, 0.5],
                                  }}
                                  transition={{
                                    duration: 2,
                                    repeat: Infinity,
                                    ease: "easeInOut",
                                    delay: 0.3,
                                  }}
                                />
                              </div>
                            </div>
                          </motion.div>
                        </CardContent>
                      </Card>
                    </motion.div>

                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={contentInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                      transition={{ delay: 0.3 }}
                      className="h-full"
                    >
                      <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-indigo-500/30 dark:hover:border-cyan-500/30 transition-all duration-300 flex flex-col h-full">
                        <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 dark:from-cyan-500/15 dark:via-purple-500/15 dark:to-pink-500/15" />
                        <div className="absolute inset-0 rounded-lg opacity-0 hover:opacity-100 transition-opacity duration-300">
                          <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                        </div>
                        <CardHeader className="relative z-10">
                          <CardTitle className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                            <motion.div
                              className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-pink-500 flex items-center justify-center shadow-lg"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                            >
                              <Lock className="h-5 w-5 text-white" />
                            </motion.div>
                            {isRTL ? 'إعدادات الأمان' : 'Security Settings'}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6 relative z-10 flex-1">
                         
                          <motion.div 
                            className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-red-50/50 to-pink-50/50 dark:from-red-950/30 dark:to-pink-950/30 border border-red-200/50 dark:border-red-500/30 hover:from-red-50/70 hover:to-pink-50/70 dark:hover:from-red-950/40 dark:hover:to-pink-950/40 transition-all duration-300 relative overflow-hidden"
                            whileHover={{ scale: 1.02 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                          >
                            <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                              <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-red-500 to-pink-500 blur-xl opacity-30 dark:opacity-40" />
                            </div>
                            <div className="relative z-10 flex items-center gap-3 flex-1">
                              <motion.div
                                className="w-12 h-12 rounded-xl bg-gradient-to-br from-red-500 to-pink-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-red-500/50 dark:group-hover:shadow-pink-500/50 transition-all duration-300"
                                whileHover={{ rotate: 10, scale: 1.1 }}
                                animate={{ 
                                  boxShadow: ['0 0 20px rgba(239, 68, 68, 0.3)', '0 0 40px rgba(239, 68, 68, 0.5)', '0 0 20px rgba(239, 68, 68, 0.3)']
                                }}
                                transition={{ duration: 2, repeat: Infinity }}
                              >
                                <Lock className="h-6 w-6 text-white" />
                              </motion.div>
                              <div className="flex-1">
                                <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'المصادقة الثنائية' : 'Two-Factor Auth'}</p>
                                <p className="text-sm text-gray-600 dark:text-gray-300">
                                  {isRTL ? 'تفعيل المصادقة الثنائية للأمان الإضافي' : 'Enable two-factor authentication for extra security'}
                                </p>
                              </div>
                            </div>
                            <div className="relative z-10">
                              <div className="relative">
                                <Select 
                                  value={adminSettings.twoFactorAuth ? 'enabled' : 'disabled'} 
                                  onValueChange={(v) => toggleSetting('twoFactorAuth')}
                                >
                                  <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-red-200/50 dark:border-red-500/30 focus:border-red-500 dark:focus:border-red-400 focus:ring-red-500/20 dark:focus:ring-red-400/20 shadow-lg transition-all duration-300 ${
                                    adminSettings.twoFactorAuth 
                                      ? 'shadow-red-500/30 dark:shadow-red-500/40 border-red-400/60 dark:border-red-400/60' 
                                      : ''
                                  }`}>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent className="bg-white dark:bg-slate-800 border-red-200/50 dark:border-red-500/30">
                                    <SelectItem value="enabled" className="focus:bg-red-500/20 dark:focus:bg-red-500/20 text-red-600 dark:text-red-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                    <SelectItem value="disabled" className="focus:bg-red-500/20 dark:focus:bg-red-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                  </SelectContent>
                                </Select>
                                <motion.div
                                  className="absolute -inset-1 rounded-md bg-gradient-to-r from-red-500 to-pink-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                  animate={{
                                    opacity: [0.5, 0.7, 0.5],
                                  }}
                                  transition={{
                                    duration: 2,
                                    repeat: Infinity,
                                    ease: "easeInOut",
                                  }}
                                />
                              </div>
                            </div>
                          </motion.div>

                          
                          <motion.div 
                            className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-red-50/50 to-pink-50/50 dark:from-red-950/30 dark:to-pink-950/30 border border-red-200/50 dark:border-red-500/30 hover:from-red-50/70 hover:to-pink-50/70 dark:hover:from-red-950/40 dark:hover:to-pink-950/40 transition-all duration-300 relative overflow-hidden"
                            whileHover={{ scale: 1.02 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                          >
                            <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                              <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-red-500 to-pink-500 blur-xl opacity-30 dark:opacity-40" />
                            </div>
                            <div className="relative z-10 flex items-center gap-3 flex-1">
                              <motion.div
                                className="w-12 h-12 rounded-xl bg-gradient-to-br from-red-500 to-pink-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-red-500/50 dark:group-hover:shadow-pink-500/50 transition-all duration-300"
                                whileHover={{ rotate: 10, scale: 1.1 }}
                                animate={{ 
                                  boxShadow: ['0 0 20px rgba(239, 68, 68, 0.3)', '0 0 40px rgba(239, 68, 68, 0.5)', '0 0 20px rgba(239, 68, 68, 0.3)']
                                }}
                                transition={{ duration: 2, repeat: Infinity, delay: 0.3 }}
                              >
                                <Clock className="h-6 w-6 text-white" />
                              </motion.div>
                              <div className="flex-1">
                                <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'مهلة الجلسة (دقائق)' : 'Session Timeout'}</p>
                                <p className="text-sm text-gray-600 dark:text-gray-300">
                                  {isRTL ? 'مدة انتهاء الجلسة بعد عدم النشاط' : 'Session expiration time after inactivity'}
                                </p>
                              </div>
                            </div>
                            <div className="relative z-10">
                              <Input 
                                type="number" 
                                value={adminSettings.sessionTimeout} 
                                onChange={(e) => updateNumberSetting('sessionTimeout', parseInt(e.target.value) || 30)}
                                className="w-20 bg-white dark:bg-slate-700 border-red-200/50 dark:border-red-500/30 focus:border-red-500 dark:focus:border-red-400" 
                                dir="ltr" 
                              />
                            </div>
                          </motion.div>

                          
                          <motion.div 
                            className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-red-50/50 to-pink-50/50 dark:from-red-950/30 dark:to-pink-950/30 border border-red-200/50 dark:border-red-500/30 hover:from-red-50/70 hover:to-pink-50/70 dark:hover:from-red-950/40 dark:hover:to-pink-950/40 transition-all duration-300 relative overflow-hidden"
                            whileHover={{ scale: 1.02 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                          >
                            <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                              <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-red-500 to-pink-500 blur-xl opacity-30 dark:opacity-40" />
                            </div>
                            <div className="relative z-10 flex items-center gap-3 flex-1">
                              <motion.div
                                className="w-12 h-12 rounded-xl bg-gradient-to-br from-red-500 to-pink-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-red-500/50 dark:group-hover:shadow-pink-500/50 transition-all duration-300"
                                whileHover={{ rotate: 10, scale: 1.1 }}
                                animate={{ 
                                  boxShadow: ['0 0 20px rgba(239, 68, 68, 0.3)', '0 0 40px rgba(239, 68, 68, 0.5)', '0 0 20px rgba(239, 68, 68, 0.3)']
                                }}
                                transition={{ duration: 2, repeat: Infinity, delay: 0.6 }}
                              >
                                <Shield className="h-6 w-6 text-white" />
                              </motion.div>
                              <div className="flex-1">
                                <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'محاولات تسجيل الدخول' : 'Login Attempts'}</p>
                                <p className="text-sm text-gray-600 dark:text-gray-300">
                                  {isRTL ? 'عدد المحاولات المسموحة قبل القفل' : 'Number of allowed attempts before lockout'}
                                </p>
                              </div>
                            </div>
                            <div className="relative z-10">
                              <Input 
                                type="number" 
                                value={adminSettings.loginAttempts} 
                                onChange={(e) => updateNumberSetting('loginAttempts', parseInt(e.target.value) || 5)}
                                className="w-20 bg-white dark:bg-slate-700 border-red-200/50 dark:border-red-500/30 focus:border-red-500 dark:focus:border-red-400" 
                                dir="ltr" 
                              />
                            </div>
                          </motion.div>
                        </CardContent>
                      </Card>
                    </motion.div>

                    <motion.div
                      initial={{ opacity: 0, x: 20 }}
                      animate={contentInView ? { opacity: 1, x: 0 } : { opacity: 0, x: 20 }}
                      transition={{ delay: 0.4 }}
                      className="h-full"
                    >
                      <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-indigo-500/30 dark:hover:border-cyan-500/30 transition-all duration-300 flex flex-col h-full">
                        <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 dark:from-cyan-500/15 dark:via-purple-500/15 dark:to-pink-500/15" />
                        <div className="absolute inset-0 rounded-lg opacity-0 hover:opacity-100 transition-opacity duration-300">
                          <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                        </div>
                        <CardHeader className="relative z-10">
                          <CardTitle className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                            <motion.div
                              className="w-10 h-10 rounded-xl bg-gradient-to-br from-yellow-500 to-orange-500 flex items-center justify-center shadow-lg"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                            >
                              <Bell className="h-5 w-5 text-white" />
                            </motion.div>
                            {isRTL ? 'إعدادات الإشعارات' : 'Notification Settings'}
                          </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6 relative z-10 flex-1">
                          {/* Email Notifications */}
                          <motion.div 
                            className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-yellow-50/50 to-orange-50/50 dark:from-yellow-950/30 dark:to-orange-950/30 border border-yellow-200/50 dark:border-yellow-500/30 hover:from-yellow-50/70 hover:to-orange-50/70 dark:hover:from-yellow-950/40 dark:hover:to-orange-950/40 transition-all duration-300 relative overflow-hidden"
                            whileHover={{ scale: 1.02 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                          >
                            <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                              <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-yellow-500 to-orange-500 blur-xl opacity-30 dark:opacity-40" />
                            </div>
                            <div className="relative z-10 flex items-center gap-3 flex-1">
                              <motion.div
                                className="w-12 h-12 rounded-xl bg-gradient-to-br from-yellow-500 to-orange-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-yellow-500/50 dark:group-hover:shadow-orange-500/50 transition-all duration-300"
                                whileHover={{ rotate: 10, scale: 1.1 }}
                                animate={{ 
                                  boxShadow: ['0 0 20px rgba(234, 179, 8, 0.3)', '0 0 40px rgba(234, 179, 8, 0.5)', '0 0 20px rgba(234, 179, 8, 0.3)']
                                }}
                                transition={{ duration: 2, repeat: Infinity }}
                              >
                                <Mail className="h-6 w-6 text-white" />
                              </motion.div>
                              <div className="flex-1">
                                <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'إشعارات البريد' : 'Email Notifications'}</p>
                                <p className="text-sm text-gray-600 dark:text-gray-300">
                                  {isRTL ? 'استقبال الإشعارات عبر البريد الإلكتروني' : 'Receive notifications via email'}
                                </p>
                              </div>
                            </div>
                            <div className="relative z-10">
                              <div className="relative">
                                <Select 
                                  value={adminSettings.emailNotifications ? 'enabled' : 'disabled'} 
                                  onValueChange={(v) => toggleSetting('emailNotifications')}
                                >
                                  <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-yellow-200/50 dark:border-yellow-500/30 focus:border-yellow-500 dark:focus:border-yellow-400 focus:ring-yellow-500/20 dark:focus:ring-yellow-400/20 shadow-lg transition-all duration-300 ${
                                    adminSettings.emailNotifications 
                                      ? 'shadow-yellow-500/30 dark:shadow-yellow-500/40 border-yellow-400/60 dark:border-yellow-400/60' 
                                      : ''
                                  }`}>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent className="bg-white dark:bg-slate-800 border-yellow-200/50 dark:border-yellow-500/30">
                                    <SelectItem value="enabled" className="focus:bg-yellow-500/20 dark:focus:bg-yellow-500/20 text-yellow-600 dark:text-yellow-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                    <SelectItem value="disabled" className="focus:bg-yellow-500/20 dark:focus:bg-yellow-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                  </SelectContent>
                                </Select>
                                <motion.div
                                  className="absolute -inset-1 rounded-md bg-gradient-to-r from-yellow-500 to-orange-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                  animate={{
                                    opacity: [0.5, 0.7, 0.5],
                                  }}
                                  transition={{
                                    duration: 2,
                                    repeat: Infinity,
                                    ease: "easeInOut",
                                  }}
                                />
                              </div>
                            </div>
                          </motion.div>

                          {/* Push Notifications */}
                          <motion.div 
                            className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-yellow-50/50 to-orange-50/50 dark:from-yellow-950/30 dark:to-orange-950/30 border border-yellow-200/50 dark:border-yellow-500/30 hover:from-yellow-50/70 hover:to-orange-50/70 dark:hover:from-yellow-950/40 dark:hover:to-orange-950/40 transition-all duration-300 relative overflow-hidden"
                            whileHover={{ scale: 1.02 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                          >
                            <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                              <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-yellow-500 to-orange-500 blur-xl opacity-30 dark:opacity-40" />
                            </div>
                            <div className="relative z-10 flex items-center gap-3 flex-1">
                              <motion.div
                                className="w-12 h-12 rounded-xl bg-gradient-to-br from-yellow-500 to-orange-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-yellow-500/50 dark:group-hover:shadow-orange-500/50 transition-all duration-300"
                                whileHover={{ rotate: 10, scale: 1.1 }}
                                animate={{ 
                                  boxShadow: ['0 0 20px rgba(234, 179, 8, 0.3)', '0 0 40px rgba(234, 179, 8, 0.5)', '0 0 20px rgba(234, 179, 8, 0.3)']
                                }}
                                transition={{ duration: 2, repeat: Infinity, delay: 0.3 }}
                              >
                                <Smartphone className="h-6 w-6 text-white" />
                              </motion.div>
                              <div className="flex-1">
                                <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'الإشعارات الفورية' : 'Push Notifications'}</p>
                                <p className="text-sm text-gray-600 dark:text-gray-300">
                                  {isRTL ? 'استقبال الإشعارات الفورية على الجهاز' : 'Receive instant notifications on device'}
                                </p>
                              </div>
                            </div>
                            <div className="relative z-10">
                              <div className="relative">
                                <Select 
                                  value={adminSettings.pushNotifications ? 'enabled' : 'disabled'} 
                                  onValueChange={(v) => toggleSetting('pushNotifications')}
                                >
                                  <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-yellow-200/50 dark:border-yellow-500/30 focus:border-yellow-500 dark:focus:border-yellow-400 focus:ring-yellow-500/20 dark:focus:ring-yellow-400/20 shadow-lg transition-all duration-300 ${
                                    adminSettings.pushNotifications 
                                      ? 'shadow-yellow-500/30 dark:shadow-yellow-500/40 border-yellow-400/60 dark:border-yellow-400/60' 
                                      : ''
                                  }`}>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent className="bg-white dark:bg-slate-800 border-yellow-200/50 dark:border-yellow-500/30">
                                    <SelectItem value="enabled" className="focus:bg-yellow-500/20 dark:focus:bg-yellow-500/20 text-yellow-600 dark:text-yellow-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                    <SelectItem value="disabled" className="focus:bg-yellow-500/20 dark:focus:bg-yellow-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                  </SelectContent>
                                </Select>
                                <motion.div
                                  className="absolute -inset-1 rounded-md bg-gradient-to-r from-yellow-500 to-orange-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                  animate={{
                                    opacity: [0.5, 0.7, 0.5],
                                  }}
                                  transition={{
                                    duration: 2,
                                    repeat: Infinity,
                                    ease: "easeInOut",
                                    delay: 0.3,
                                  }}
                                />
                              </div>
                            </div>
                          </motion.div>

                          {/* Weekly Reports */}
                          <motion.div 
                            className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-yellow-50/50 to-orange-50/50 dark:from-yellow-950/30 dark:to-orange-950/30 border border-yellow-200/50 dark:border-yellow-500/30 hover:from-yellow-50/70 hover:to-orange-50/70 dark:hover:from-yellow-950/40 dark:hover:to-orange-950/40 transition-all duration-300 relative overflow-hidden"
                            whileHover={{ scale: 1.02 }}
                            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                          >
                            <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                              <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-yellow-500 to-orange-500 blur-xl opacity-30 dark:opacity-40" />
                            </div>
                            <div className="relative z-10 flex items-center gap-3 flex-1">
                              <motion.div
                                className="w-12 h-12 rounded-xl bg-gradient-to-br from-yellow-500 to-orange-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-yellow-500/50 dark:group-hover:shadow-orange-500/50 transition-all duration-300"
                                whileHover={{ rotate: 10, scale: 1.1 }}
                                animate={{ 
                                  boxShadow: ['0 0 20px rgba(234, 179, 8, 0.3)', '0 0 40px rgba(234, 179, 8, 0.5)', '0 0 20px rgba(234, 179, 8, 0.3)']
                                }}
                                transition={{ duration: 2, repeat: Infinity, delay: 0.6 }}
                              >
                                <FileText className="h-6 w-6 text-white" />
                              </motion.div>
                              <div className="flex-1">
                                <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'التقارير الأسبوعية' : 'Weekly Reports'}</p>
                                <p className="text-sm text-gray-600 dark:text-gray-300">
                                  {isRTL ? 'استقبال تقارير أسبوعية عن النشاط' : 'Receive weekly activity reports'}
                                </p>
                              </div>
                            </div>
                            <div className="relative z-10">
                              <div className="relative">
                                <Select 
                                  value={adminSettings.weeklyReports ? 'enabled' : 'disabled'} 
                                  onValueChange={(v) => toggleSetting('weeklyReports')}
                                >
                                  <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-yellow-200/50 dark:border-yellow-500/30 focus:border-yellow-500 dark:focus:border-yellow-400 focus:ring-yellow-500/20 dark:focus:ring-yellow-400/20 shadow-lg transition-all duration-300 ${
                                    adminSettings.weeklyReports 
                                      ? 'shadow-yellow-500/30 dark:shadow-yellow-500/40 border-yellow-400/60 dark:border-yellow-400/60' 
                                      : ''
                                  }`}>
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent className="bg-white dark:bg-slate-800 border-yellow-200/50 dark:border-yellow-500/30">
                                    <SelectItem value="enabled" className="focus:bg-yellow-500/20 dark:focus:bg-yellow-500/20 text-yellow-600 dark:text-yellow-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                    <SelectItem value="disabled" className="focus:bg-yellow-500/20 dark:focus:bg-yellow-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                  </SelectContent>
                                </Select>
                                <motion.div
                                  className="absolute -inset-1 rounded-md bg-gradient-to-r from-yellow-500 to-orange-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                  animate={{
                                    opacity: [0.5, 0.7, 0.5],
                                  }}
                                  transition={{
                                    duration: 2,
                                    repeat: Infinity,
                                    ease: "easeInOut",
                                    delay: 0.6,
                                  }}
                                />
                              </div>
                            </div>
                          </motion.div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  </div>

                
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={contentInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                    transition={{ duration: 0.5, delay: 0.5 }}
                  >
                    <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-indigo-500/30 dark:hover:border-cyan-500/30 transition-all duration-300 flex flex-col">
                      <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 dark:from-cyan-500/15 dark:via-purple-500/15 dark:to-pink-500/15" />
                      <div className="absolute inset-0 rounded-lg opacity-0 hover:opacity-100 transition-opacity duration-300">
                        <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                      </div>
                      <CardHeader className="relative z-10">
                        <CardTitle className="flex items-center gap-2">
                          <motion.div
                            className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg"
                            whileHover={{ rotate: 10, scale: 1.1 }}
                          >
                            <Crown className="h-5 w-5 text-white" />
                          </motion.div>
                          {isRTL ? 'إعدادات الأدمن' : 'Admin Settings'}
                        </CardTitle>
                        <CardDescription>
                          {isRTL ? 'إدارة صلاحيات الأدمن' : 'Manage admin permissions'}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6 relative z-10 flex-1">
                       
                        <motion.div 
                          className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-purple-50/50 to-indigo-50/50 dark:from-purple-950/30 dark:to-indigo-950/30 border border-purple-200/50 dark:border-purple-500/30 hover:from-purple-50/70 hover:to-indigo-50/70 dark:hover:from-purple-950/40 dark:hover:to-indigo-950/40 transition-all duration-300 relative overflow-hidden"
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        >
                          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500 to-indigo-500 blur-xl opacity-30 dark:opacity-40" />
                          </div>
                          <div className="relative z-10 flex items-center gap-3 flex-1">
                            <motion.div
                              className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-purple-500/50 dark:group-hover:shadow-indigo-500/50 transition-all duration-300"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              animate={{ 
                                boxShadow: ['0 0 20px rgba(147, 51, 234, 0.3)', '0 0 40px rgba(147, 51, 234, 0.5)', '0 0 20px rgba(147, 51, 234, 0.3)']
                              }}
                              transition={{ duration: 2, repeat: Infinity }}
                            >
                              <Users className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'إدارة المستخدمين' : 'User Management'}</p>
                              <p className="text-sm text-gray-600 dark:text-gray-300">
                                {isRTL ? 'إدارة وإضافة وتعديل المستخدمين' : 'Manage, add and edit users'}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10">
                            <div className="relative">
                              <Select 
                                value={adminSettings.userManagement ? 'enabled' : 'disabled'} 
                                onValueChange={(v) => toggleSetting('userManagement')}
                              >
                                <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-purple-200/50 dark:border-purple-500/30 focus:border-purple-500 dark:focus:border-purple-400 focus:ring-purple-500/20 dark:focus:ring-purple-400/20 shadow-lg transition-all duration-300 ${
                                  adminSettings.userManagement 
                                    ? 'shadow-purple-500/30 dark:shadow-purple-500/40 border-purple-400/60 dark:border-purple-400/60' 
                                    : ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white dark:bg-slate-800 border-purple-200/50 dark:border-purple-500/30">
                                  <SelectItem value="enabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20 text-purple-600 dark:text-purple-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                  <SelectItem value="disabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                </SelectContent>
                              </Select>
                              <motion.div
                                className="absolute -inset-1 rounded-md bg-gradient-to-r from-purple-500 to-indigo-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                animate={{
                                  opacity: [0.5, 0.7, 0.5],
                                }}
                                transition={{
                                  duration: 2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                }}
                              />
                            </div>
                          </div>
                        </motion.div>

                       
                        <motion.div 
                          className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-purple-50/50 to-indigo-50/50 dark:from-purple-950/30 dark:to-indigo-950/30 border border-purple-200/50 dark:border-purple-500/30 hover:from-purple-50/70 hover:to-indigo-50/70 dark:hover:from-purple-950/40 dark:hover:to-indigo-950/40 transition-all duration-300 relative overflow-hidden"
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        >
                          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500 to-indigo-500 blur-xl opacity-30 dark:opacity-40" />
                          </div>
                          <div className="relative z-10 flex items-center gap-3 flex-1">
                            <motion.div
                              className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-purple-500/50 dark:group-hover:shadow-indigo-500/50 transition-all duration-300"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              animate={{ 
                                boxShadow: ['0 0 20px rgba(147, 51, 234, 0.3)', '0 0 40px rgba(147, 51, 234, 0.5)', '0 0 20px rgba(147, 51, 234, 0.3)']
                              }}
                              transition={{ duration: 2, repeat: Infinity, delay: 0.1 }}
                            >
                              <BookOpen className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'إدارة المقررات' : 'Course Management'}</p>
                              <p className="text-sm text-gray-600 dark:text-gray-300">
                                {isRTL ? 'إدارة وإضافة وتعديل المقررات الدراسية' : 'Manage, add and edit courses'}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10">
                            <div className="relative">
                              <Select 
                                value={adminSettings.courseManagement ? 'enabled' : 'disabled'} 
                                onValueChange={(v) => toggleSetting('courseManagement')}
                              >
                                <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-purple-200/50 dark:border-purple-500/30 focus:border-purple-500 dark:focus:border-purple-400 focus:ring-purple-500/20 dark:focus:ring-purple-400/20 shadow-lg transition-all duration-300 ${
                                  adminSettings.courseManagement 
                                    ? 'shadow-purple-500/30 dark:shadow-purple-500/40 border-purple-400/60 dark:border-purple-400/60' 
                                    : ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white dark:bg-slate-800 border-purple-200/50 dark:border-purple-500/30">
                                  <SelectItem value="enabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20 text-purple-600 dark:text-purple-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                  <SelectItem value="disabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                </SelectContent>
                              </Select>
                              <motion.div
                                className="absolute -inset-1 rounded-md bg-gradient-to-r from-purple-500 to-indigo-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                animate={{
                                  opacity: [0.5, 0.7, 0.5],
                                }}
                                transition={{
                                  duration: 2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                  delay: 0.1,
                                }}
                              />
                            </div>
                          </div>
                        </motion.div>

                      
                        <motion.div 
                          className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-purple-50/50 to-indigo-50/50 dark:from-purple-950/30 dark:to-indigo-950/30 border border-purple-200/50 dark:border-purple-500/30 hover:from-purple-50/70 hover:to-indigo-50/70 dark:hover:from-purple-950/40 dark:hover:to-indigo-950/40 transition-all duration-300 relative overflow-hidden"
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        >
                          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500 to-indigo-500 blur-xl opacity-30 dark:opacity-40" />
                          </div>
                          <div className="relative z-10 flex items-center gap-3 flex-1">
                            <motion.div
                              className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-purple-500/50 dark:group-hover:shadow-indigo-500/50 transition-all duration-300"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              animate={{ 
                                boxShadow: ['0 0 20px rgba(147, 51, 234, 0.3)', '0 0 40px rgba(147, 51, 234, 0.5)', '0 0 20px rgba(147, 51, 234, 0.3)']
                              }}
                              transition={{ duration: 2, repeat: Infinity, delay: 0.2 }}
                            >
                              <Database className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'إدارة قاعدة المعرفة' : 'Knowledge Base Management'}</p>
                              <p className="text-sm text-gray-600 dark:text-gray-300">
                                {isRTL ? 'إدارة قاعدة المعرفة والوثائق' : 'Manage knowledge base and documents'}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10">
                            <div className="relative">
                              <Select 
                                value={adminSettings.knowledgeBaseManagement ? 'enabled' : 'disabled'} 
                                onValueChange={(v) => toggleSetting('knowledgeBaseManagement')}
                              >
                                <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-purple-200/50 dark:border-purple-500/30 focus:border-purple-500 dark:focus:border-purple-400 focus:ring-purple-500/20 dark:focus:ring-purple-400/20 shadow-lg transition-all duration-300 ${
                                  adminSettings.knowledgeBaseManagement 
                                    ? 'shadow-purple-500/30 dark:shadow-purple-500/40 border-purple-400/60 dark:border-purple-400/60' 
                                    : ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white dark:bg-slate-800 border-purple-200/50 dark:border-purple-500/30">
                                  <SelectItem value="enabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20 text-purple-600 dark:text-purple-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                  <SelectItem value="disabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                </SelectContent>
                              </Select>
                              <motion.div
                                className="absolute -inset-1 rounded-md bg-gradient-to-r from-purple-500 to-indigo-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                animate={{
                                  opacity: [0.5, 0.7, 0.5],
                                }}
                                transition={{
                                  duration: 2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                  delay: 0.2,
                                }}
                              />
                            </div>
                          </div>
                        </motion.div>

                        {/* Neo4j Sync */}
                        <motion.div 
                          className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-purple-50/50 to-indigo-50/50 dark:from-purple-950/30 dark:to-indigo-950/30 border border-purple-200/50 dark:border-purple-500/30 hover:from-purple-50/70 hover:to-indigo-50/70 dark:hover:from-purple-950/40 dark:hover:to-indigo-950/40 transition-all duration-300 relative overflow-hidden"
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        >
                          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500 to-indigo-500 blur-xl opacity-30 dark:opacity-40" />
                          </div>
                          <div className="relative z-10 flex items-center gap-3 flex-1">
                            <motion.div
                              className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-purple-500/50 dark:group-hover:shadow-indigo-500/50 transition-all duration-300"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              animate={{ 
                                boxShadow: ['0 0 20px rgba(147, 51, 234, 0.3)', '0 0 40px rgba(147, 51, 234, 0.5)', '0 0 20px rgba(147, 51, 234, 0.3)']
                              }}
                              transition={{ duration: 2, repeat: Infinity, delay: 0.3 }}
                            >
                              <Network className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'مزامنة Neo4j' : 'Neo4j Sync'}</p>
                              <p className="text-sm text-gray-600 dark:text-gray-300">
                                {isRTL ? 'مزامنة البيانات مع قاعدة بيانات Neo4j' : 'Sync data with Neo4j database'}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10">
                            <div className="relative">
                              <Select 
                                value={adminSettings.neo4jSync ? 'enabled' : 'disabled'} 
                                onValueChange={(v) => toggleSetting('neo4jSync')}
                              >
                                <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-purple-200/50 dark:border-purple-500/30 focus:border-purple-500 dark:focus:border-purple-400 focus:ring-purple-500/20 dark:focus:ring-purple-400/20 shadow-lg transition-all duration-300 ${
                                  adminSettings.neo4jSync 
                                    ? 'shadow-purple-500/30 dark:shadow-purple-500/40 border-purple-400/60 dark:border-purple-400/60' 
                                    : ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white dark:bg-slate-800 border-purple-200/50 dark:border-purple-500/30">
                                  <SelectItem value="enabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20 text-purple-600 dark:text-purple-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                  <SelectItem value="disabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                </SelectContent>
                              </Select>
                              <motion.div
                                className="absolute -inset-1 rounded-md bg-gradient-to-r from-purple-500 to-indigo-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                animate={{
                                  opacity: [0.5, 0.7, 0.5],
                                }}
                                transition={{
                                  duration: 2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                  delay: 0.3,
                                }}
                              />
                            </div>
                          </div>
                        </motion.div>

                        {/* Achievements Management */}
                        <motion.div 
                          className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-purple-50/50 to-indigo-50/50 dark:from-purple-950/30 dark:to-indigo-950/30 border border-purple-200/50 dark:border-purple-500/30 hover:from-purple-50/70 hover:to-indigo-50/70 dark:hover:from-purple-950/40 dark:hover:to-indigo-950/40 transition-all duration-300 relative overflow-hidden"
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        >
                          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500 to-indigo-500 blur-xl opacity-30 dark:opacity-40" />
                          </div>
                          <div className="relative z-10 flex items-center gap-3 flex-1">
                            <motion.div
                              className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-purple-500/50 dark:group-hover:shadow-indigo-500/50 transition-all duration-300"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              animate={{ 
                                boxShadow: ['0 0 20px rgba(147, 51, 234, 0.3)', '0 0 40px rgba(147, 51, 234, 0.5)', '0 0 20px rgba(147, 51, 234, 0.3)']
                              }}
                              transition={{ duration: 2, repeat: Infinity, delay: 0.4 }}
                            >
                              <Trophy className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'إدارة الإنجازات' : 'Achievements Management'}</p>
                              <p className="text-sm text-gray-600 dark:text-gray-300">
                                {isRTL ? 'إدارة وإضافة الإنجازات والجوائز' : 'Manage and add achievements and awards'}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10">
                            <div className="relative">
                              <Select 
                                value={adminSettings.achievementsManagement ? 'enabled' : 'disabled'} 
                                onValueChange={(v) => toggleSetting('achievementsManagement')}
                              >
                                <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-purple-200/50 dark:border-purple-500/30 focus:border-purple-500 dark:focus:border-purple-400 focus:ring-purple-500/20 dark:focus:ring-purple-400/20 shadow-lg transition-all duration-300 ${
                                  adminSettings.achievementsManagement 
                                    ? 'shadow-purple-500/30 dark:shadow-purple-500/40 border-purple-400/60 dark:border-purple-400/60' 
                                    : ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white dark:bg-slate-800 border-purple-200/50 dark:border-purple-500/30">
                                  <SelectItem value="enabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20 text-purple-600 dark:text-purple-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                  <SelectItem value="disabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                </SelectContent>
                              </Select>
                              <motion.div
                                className="absolute -inset-1 rounded-md bg-gradient-to-r from-purple-500 to-indigo-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                animate={{
                                  opacity: [0.5, 0.7, 0.5],
                                }}
                                transition={{
                                  duration: 2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                  delay: 0.4,
                                }}
                              />
                            </div>
                          </div>
                        </motion.div>

                        {/* Specialization Requests */}
                        <motion.div 
                          className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-purple-50/50 to-indigo-50/50 dark:from-purple-950/30 dark:to-indigo-950/30 border border-purple-200/50 dark:border-purple-500/30 hover:from-purple-50/70 hover:to-indigo-50/70 dark:hover:from-purple-950/40 dark:hover:to-indigo-950/40 transition-all duration-300 relative overflow-hidden"
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        >
                          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500 to-indigo-500 blur-xl opacity-30 dark:opacity-40" />
                          </div>
                          <div className="relative z-10 flex items-center gap-3 flex-1">
                            <motion.div
                              className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-purple-500/50 dark:group-hover:shadow-indigo-500/50 transition-all duration-300"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              animate={{ 
                                boxShadow: ['0 0 20px rgba(147, 51, 234, 0.3)', '0 0 40px rgba(147, 51, 234, 0.5)', '0 0 20px rgba(147, 51, 234, 0.3)']
                              }}
                              transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
                            >
                              <GraduationCap className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'إدارة طلبات التخصص' : 'Specialization Requests'}</p>
                              <p className="text-sm text-gray-600 dark:text-gray-300">
                                {isRTL ? 'إدارة طلبات تغيير التخصص' : 'Manage specialization change requests'}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10">
                            <div className="relative">
                              <Select 
                                value={adminSettings.specializationRequests ? 'enabled' : 'disabled'} 
                                onValueChange={(v) => toggleSetting('specializationRequests')}
                              >
                                <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-purple-200/50 dark:border-purple-500/30 focus:border-purple-500 dark:focus:border-purple-400 focus:ring-purple-500/20 dark:focus:ring-purple-400/20 shadow-lg transition-all duration-300 ${
                                  adminSettings.specializationRequests 
                                    ? 'shadow-purple-500/30 dark:shadow-purple-500/40 border-purple-400/60 dark:border-purple-400/60' 
                                    : ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white dark:bg-slate-800 border-purple-200/50 dark:border-purple-500/30">
                                  <SelectItem value="enabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20 text-purple-600 dark:text-purple-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                  <SelectItem value="disabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                </SelectContent>
                              </Select>
                              <motion.div
                                className="absolute -inset-1 rounded-md bg-gradient-to-r from-purple-500 to-indigo-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                animate={{
                                  opacity: [0.5, 0.7, 0.5],
                                }}
                                transition={{
                                  duration: 2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                  delay: 0.5,
                                }}
                              />
                            </div>
                          </div>
                        </motion.div>

                        {/* Study Groups Management */}
                        <motion.div 
                          className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-purple-50/50 to-indigo-50/50 dark:from-purple-950/30 dark:to-indigo-950/30 border border-purple-200/50 dark:border-purple-500/30 hover:from-purple-50/70 hover:to-indigo-50/70 dark:hover:from-purple-950/40 dark:hover:to-indigo-950/40 transition-all duration-300 relative overflow-hidden"
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        >
                          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500 to-indigo-500 blur-xl opacity-30 dark:opacity-40" />
                          </div>
                          <div className="relative z-10 flex items-center gap-3 flex-1">
                            <motion.div
                              className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-purple-500/50 dark:group-hover:shadow-indigo-500/50 transition-all duration-300"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              animate={{ 
                                boxShadow: ['0 0 20px rgba(147, 51, 234, 0.3)', '0 0 40px rgba(147, 51, 234, 0.5)', '0 0 20px rgba(147, 51, 234, 0.3)']
                              }}
                              transition={{ duration: 2, repeat: Infinity, delay: 0.6 }}
                            >
                              <Users className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'إدارة مجموعات الدراسة' : 'Study Groups Management'}</p>
                              <p className="text-sm text-gray-600 dark:text-gray-300">
                                {isRTL ? 'إدارة مجموعات الدراسة والأعضاء' : 'Manage study groups and members'}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10">
                            <div className="relative">
                              <Select 
                                value={adminSettings.studyGroupsManagement ? 'enabled' : 'disabled'} 
                                onValueChange={(v) => toggleSetting('studyGroupsManagement')}
                              >
                                <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-purple-200/50 dark:border-purple-500/30 focus:border-purple-500 dark:focus:border-purple-400 focus:ring-purple-500/20 dark:focus:ring-purple-400/20 shadow-lg transition-all duration-300 ${
                                  adminSettings.studyGroupsManagement 
                                    ? 'shadow-purple-500/30 dark:shadow-purple-500/40 border-purple-400/60 dark:border-purple-400/60' 
                                    : ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white dark:bg-slate-800 border-purple-200/50 dark:border-purple-500/30">
                                  <SelectItem value="enabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20 text-purple-600 dark:text-purple-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                  <SelectItem value="disabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                </SelectContent>
                              </Select>
                              <motion.div
                                className="absolute -inset-1 rounded-md bg-gradient-to-r from-purple-500 to-indigo-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                animate={{
                                  opacity: [0.5, 0.7, 0.5],
                                }}
                                transition={{
                                  duration: 2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                  delay: 0.6,
                                }}
                              />
                            </div>
                          </div>
                        </motion.div>

                        {/* Deadlines Management */}
                        <motion.div 
                          className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-purple-50/50 to-indigo-50/50 dark:from-purple-950/30 dark:to-indigo-950/30 border border-purple-200/50 dark:border-purple-500/30 hover:from-purple-50/70 hover:to-indigo-50/70 dark:hover:from-purple-950/40 dark:hover:to-indigo-950/40 transition-all duration-300 relative overflow-hidden"
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        >
                          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500 to-indigo-500 blur-xl opacity-30 dark:opacity-40" />
                          </div>
                          <div className="relative z-10 flex items-center gap-3 flex-1">
                            <motion.div
                              className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-purple-500/50 dark:group-hover:shadow-indigo-500/50 transition-all duration-300"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              animate={{ 
                                boxShadow: ['0 0 20px rgba(147, 51, 234, 0.3)', '0 0 40px rgba(147, 51, 234, 0.5)', '0 0 20px rgba(147, 51, 234, 0.3)']
                              }}
                              transition={{ duration: 2, repeat: Infinity, delay: 0.7 }}
                            >
                              <Clock className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'إدارة المواعيد النهائية' : 'Deadlines Management'}</p>
                              <p className="text-sm text-gray-600 dark:text-gray-300">
                                {isRTL ? 'إدارة المواعيد النهائية والتسجيلات' : 'Manage deadlines and registrations'}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10">
                            <div className="relative">
                              <Select 
                                value={adminSettings.deadlinesManagement ? 'enabled' : 'disabled'} 
                                onValueChange={(v) => toggleSetting('deadlinesManagement')}
                              >
                                <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-purple-200/50 dark:border-purple-500/30 focus:border-purple-500 dark:focus:border-purple-400 focus:ring-purple-500/20 dark:focus:ring-purple-400/20 shadow-lg transition-all duration-300 ${
                                  adminSettings.deadlinesManagement 
                                    ? 'shadow-purple-500/30 dark:shadow-purple-500/40 border-purple-400/60 dark:border-purple-400/60' 
                                    : ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white dark:bg-slate-800 border-purple-200/50 dark:border-purple-500/30">
                                  <SelectItem value="enabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20 text-purple-600 dark:text-purple-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                  <SelectItem value="disabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                </SelectContent>
                              </Select>
                              <motion.div
                                className="absolute -inset-1 rounded-md bg-gradient-to-r from-purple-500 to-indigo-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                animate={{
                                  opacity: [0.5, 0.7, 0.5],
                                }}
                                transition={{
                                  duration: 2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                  delay: 0.7,
                                }}
                              />
                            </div>
                          </div>
                        </motion.div>

                        {/* Full Access */}
                        <motion.div 
                          className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-purple-50/50 to-indigo-50/50 dark:from-purple-950/30 dark:to-indigo-950/30 border border-purple-200/50 dark:border-purple-500/30 hover:from-purple-50/70 hover:to-indigo-50/70 dark:hover:from-purple-950/40 dark:hover:to-indigo-950/40 transition-all duration-300 relative overflow-hidden"
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        >
                          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-purple-500 to-indigo-500 blur-xl opacity-30 dark:opacity-40" />
                          </div>
                          <div className="relative z-10 flex items-center gap-3 flex-1">
                            <motion.div
                              className="w-12 h-12 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-purple-500/50 dark:group-hover:shadow-indigo-500/50 transition-all duration-300"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              animate={{ 
                                boxShadow: ['0 0 20px rgba(147, 51, 234, 0.3)', '0 0 40px rgba(147, 51, 234, 0.5)', '0 0 20px rgba(147, 51, 234, 0.3)']
                              }}
                              transition={{ duration: 2, repeat: Infinity, delay: 0.8 }}
                            >
                              <Crown className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'الوصول الكامل' : 'Full Access'}</p>
                              <p className="text-sm text-gray-600 dark:text-gray-300">
                                {isRTL ? 'الوصول الكامل لجميع الميزات والإعدادات' : 'Full access to all features and settings'}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10">
                            <div className="relative">
                              <Select 
                                value={adminSettings.fullAccess ? 'enabled' : 'disabled'} 
                                onValueChange={(v) => toggleSetting('fullAccess')}
                              >
                                <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-purple-200/50 dark:border-purple-500/30 focus:border-purple-500 dark:focus:border-purple-400 focus:ring-purple-500/20 dark:focus:ring-purple-400/20 shadow-lg transition-all duration-300 ${
                                  adminSettings.fullAccess 
                                    ? 'shadow-purple-500/30 dark:shadow-purple-500/40 border-purple-400/60 dark:border-purple-400/60' 
                                    : ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white dark:bg-slate-800 border-purple-200/50 dark:border-purple-500/30">
                                  <SelectItem value="enabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20 text-purple-600 dark:text-purple-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                  <SelectItem value="disabled" className="focus:bg-purple-500/20 dark:focus:bg-purple-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                </SelectContent>
                              </Select>
                              <motion.div
                                className="absolute -inset-1 rounded-md bg-gradient-to-r from-purple-500 to-indigo-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                animate={{
                                  opacity: [0.5, 0.7, 0.5],
                                }}
                                transition={{
                                  duration: 2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                  delay: 0.8,
                                }}
                              />
                            </div>
                          </div>
                        </motion.div>
                      </CardContent>
                    </Card>
                  </motion.div>

                  {/* Advisor Settings */}
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={contentInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                    transition={{ duration: 0.5, delay: 0.6 }}
                  >
                    <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-indigo-500/30 dark:hover:border-cyan-500/30 transition-all duration-300 flex flex-col">
                      <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 via-cyan-500/10 to-blue-500/10 dark:from-blue-500/15 dark:via-cyan-500/15 dark:to-blue-500/15" />
                      <div className="absolute inset-0 rounded-lg opacity-0 hover:opacity-100 transition-opacity duration-300">
                        <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-blue-500 to-cyan-500 blur-xl opacity-30 dark:opacity-40" />
                      </div>
                      <CardHeader className="relative z-10">
                        <CardTitle className="flex items-center gap-2">
                          <motion.div
                            className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg"
                            whileHover={{ rotate: 10, scale: 1.1 }}
                          >
                            <Shield className="h-5 w-5 text-white" />
                          </motion.div>
                          {isRTL ? 'إعدادات المشرفين' : 'Advisor Settings'}
                        </CardTitle>
                        <CardDescription>
                          {isRTL ? 'إدارة صلاحيات المشرفين' : 'Manage advisor permissions'}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6 relative z-10 flex-1">
                        {/* Assigned Students Management */}
                        <motion.div 
                          className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-blue-50/50 to-cyan-50/50 dark:from-blue-950/30 dark:to-cyan-950/30 border border-blue-200/50 dark:border-blue-500/30 hover:from-blue-50/70 hover:to-cyan-50/70 dark:hover:from-blue-950/40 dark:hover:to-cyan-950/40 transition-all duration-300 relative overflow-hidden"
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        >
                          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-blue-500 to-cyan-500 blur-xl opacity-30 dark:opacity-40" />
                          </div>
                          <div className="relative z-10 flex items-center gap-3 flex-1">
                            <motion.div
                              className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-blue-500/50 dark:group-hover:shadow-cyan-500/50 transition-all duration-300"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              animate={{ 
                                boxShadow: ['0 0 20px rgba(59, 130, 246, 0.3)', '0 0 40px rgba(59, 130, 246, 0.5)', '0 0 20px rgba(59, 130, 246, 0.3)']
                              }}
                              transition={{ duration: 2, repeat: Infinity }}
                            >
                              <Users className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'إدارة الطلاب المعينين' : 'Assigned Students Management'}</p>
                              <p className="text-sm text-gray-600 dark:text-gray-300">
                                {isRTL ? 'إدارة الطلاب المعينين للمشرف' : 'Manage students assigned to advisor'}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10">
                            <div className="relative">
                              <Select 
                                value={adminSettings.assignedStudentsManagement ? 'enabled' : 'disabled'} 
                                onValueChange={(v) => toggleSetting('assignedStudentsManagement')}
                              >
                                <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-blue-200/50 dark:border-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400 focus:ring-blue-500/20 dark:focus:ring-blue-400/20 shadow-lg transition-all duration-300 ${
                                  adminSettings.assignedStudentsManagement 
                                    ? 'shadow-blue-500/30 dark:shadow-blue-500/40 border-blue-400/60 dark:border-blue-400/60' 
                                    : ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white dark:bg-slate-800 border-blue-200/50 dark:border-blue-500/30">
                                  <SelectItem value="enabled" className="focus:bg-blue-500/20 dark:focus:bg-blue-500/20 text-blue-600 dark:text-blue-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                  <SelectItem value="disabled" className="focus:bg-blue-500/20 dark:focus:bg-blue-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                </SelectContent>
                              </Select>
                              <motion.div
                                className="absolute -inset-1 rounded-md bg-gradient-to-r from-blue-500 to-cyan-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                animate={{
                                  opacity: [0.5, 0.7, 0.5],
                                }}
                                transition={{
                                  duration: 2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                }}
                              />
                            </div>
                          </div>
                        </motion.div>

                        {/* View Reports & Analytics */}
                        <motion.div 
                          className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-blue-50/50 to-cyan-50/50 dark:from-blue-950/30 dark:to-cyan-950/30 border border-blue-200/50 dark:border-blue-500/30 hover:from-blue-50/70 hover:to-cyan-50/70 dark:hover:from-blue-950/40 dark:hover:to-cyan-950/40 transition-all duration-300 relative overflow-hidden"
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        >
                          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-blue-500 to-cyan-500 blur-xl opacity-30 dark:opacity-40" />
                          </div>
                          <div className="relative z-10 flex items-center gap-3 flex-1">
                            <motion.div
                              className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-blue-500/50 dark:group-hover:shadow-cyan-500/50 transition-all duration-300"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              animate={{ 
                                boxShadow: ['0 0 20px rgba(59, 130, 246, 0.3)', '0 0 40px rgba(59, 130, 246, 0.5)', '0 0 20px rgba(59, 130, 246, 0.3)']
                              }}
                              transition={{ duration: 2, repeat: Infinity, delay: 0.1 }}
                            >
                              <BarChart3 className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'عرض التقارير والتحليلات' : 'View Reports & Analytics'}</p>
                              <p className="text-sm text-gray-600 dark:text-gray-300">
                                {isRTL ? 'عرض التقارير والتحليلات للطلاب' : 'View reports and analytics for students'}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10">
                            <div className="relative">
                              <Select 
                                value={adminSettings.viewReportsAnalytics ? 'enabled' : 'disabled'} 
                                onValueChange={(v) => toggleSetting('viewReportsAnalytics')}
                              >
                                <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-blue-200/50 dark:border-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400 focus:ring-blue-500/20 dark:focus:ring-blue-400/20 shadow-lg transition-all duration-300 ${
                                  adminSettings.viewReportsAnalytics 
                                    ? 'shadow-blue-500/30 dark:shadow-blue-500/40 border-blue-400/60 dark:border-blue-400/60' 
                                    : ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white dark:bg-slate-800 border-blue-200/50 dark:border-blue-500/30">
                                  <SelectItem value="enabled" className="focus:bg-blue-500/20 dark:focus:bg-blue-500/20 text-blue-600 dark:text-blue-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                  <SelectItem value="disabled" className="focus:bg-blue-500/20 dark:focus:bg-blue-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                </SelectContent>
                              </Select>
                              <motion.div
                                className="absolute -inset-1 rounded-md bg-gradient-to-r from-blue-500 to-cyan-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                animate={{
                                  opacity: [0.5, 0.7, 0.5],
                                }}
                                transition={{
                                  duration: 2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                  delay: 0.1,
                                }}
                              />
                            </div>
                          </div>
                        </motion.div>

                        {/* Send Notifications */}
                        <motion.div 
                          className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-blue-50/50 to-cyan-50/50 dark:from-blue-950/30 dark:to-cyan-950/30 border border-blue-200/50 dark:border-blue-500/30 hover:from-blue-50/70 hover:to-cyan-50/70 dark:hover:from-blue-950/40 dark:hover:to-cyan-950/40 transition-all duration-300 relative overflow-hidden"
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        >
                          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-blue-500 to-cyan-500 blur-xl opacity-30 dark:opacity-40" />
                          </div>
                          <div className="relative z-10 flex items-center gap-3 flex-1">
                            <motion.div
                              className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-blue-500/50 dark:group-hover:shadow-cyan-500/50 transition-all duration-300"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              animate={{ 
                                boxShadow: ['0 0 20px rgba(59, 130, 246, 0.3)', '0 0 40px rgba(59, 130, 246, 0.5)', '0 0 20px rgba(59, 130, 246, 0.3)']
                              }}
                              transition={{ duration: 2, repeat: Infinity, delay: 0.2 }}
                            >
                              <Send className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'إرسال الإشعارات' : 'Send Notifications'}</p>
                              <p className="text-sm text-gray-600 dark:text-gray-300">
                                {isRTL ? 'إرسال إشعارات للطلاب المعينين' : 'Send notifications to assigned students'}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10">
                            <div className="relative">
                              <Select 
                                value={adminSettings.sendNotifications ? 'enabled' : 'disabled'} 
                                onValueChange={(v) => toggleSetting('sendNotifications')}
                              >
                                <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-blue-200/50 dark:border-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400 focus:ring-blue-500/20 dark:focus:ring-blue-400/20 shadow-lg transition-all duration-300 ${
                                  adminSettings.sendNotifications 
                                    ? 'shadow-blue-500/30 dark:shadow-blue-500/40 border-blue-400/60 dark:border-blue-400/60' 
                                    : ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white dark:bg-slate-800 border-blue-200/50 dark:border-blue-500/30">
                                  <SelectItem value="enabled" className="focus:bg-blue-500/20 dark:focus:bg-blue-500/20 text-blue-600 dark:text-blue-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                  <SelectItem value="disabled" className="focus:bg-blue-500/20 dark:focus:bg-blue-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                </SelectContent>
                              </Select>
                              <motion.div
                                className="absolute -inset-1 rounded-md bg-gradient-to-r from-blue-500 to-cyan-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                animate={{
                                  opacity: [0.5, 0.7, 0.5],
                                }}
                                transition={{
                                  duration: 2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                  delay: 0.2,
                                }}
                              />
                            </div>
                          </div>
                        </motion.div>

                        {/* View Student Chats */}
                        <motion.div 
                          className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-blue-50/50 to-cyan-50/50 dark:from-blue-950/30 dark:to-cyan-950/30 border border-blue-200/50 dark:border-blue-500/30 hover:from-blue-50/70 hover:to-cyan-50/70 dark:hover:from-blue-950/40 dark:hover:to-cyan-950/40 transition-all duration-300 relative overflow-hidden"
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        >
                          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-blue-500 to-cyan-500 blur-xl opacity-30 dark:opacity-40" />
                          </div>
                          <div className="relative z-10 flex items-center gap-3 flex-1">
                            <motion.div
                              className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-blue-500/50 dark:group-hover:shadow-cyan-500/50 transition-all duration-300"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              animate={{ 
                                boxShadow: ['0 0 20px rgba(59, 130, 246, 0.3)', '0 0 40px rgba(59, 130, 246, 0.5)', '0 0 20px rgba(59, 130, 246, 0.3)']
                              }}
                              transition={{ duration: 2, repeat: Infinity, delay: 0.3 }}
                            >
                              <MessageSquare className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'عرض محادثات الطلاب' : 'View Student Chats'}</p>
                              <p className="text-sm text-gray-600 dark:text-gray-300">
                                {isRTL ? 'عرض محادثات الطلاب المعينين' : 'View chats of assigned students'}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10">
                            <div className="relative">
                              <Select 
                                value={adminSettings.viewStudentChats ? 'enabled' : 'disabled'} 
                                onValueChange={(v) => toggleSetting('viewStudentChats')}
                              >
                                <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-blue-200/50 dark:border-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400 focus:ring-blue-500/20 dark:focus:ring-blue-400/20 shadow-lg transition-all duration-300 ${
                                  adminSettings.viewStudentChats 
                                    ? 'shadow-blue-500/30 dark:shadow-blue-500/40 border-blue-400/60 dark:border-blue-400/60' 
                                    : ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white dark:bg-slate-800 border-blue-200/50 dark:border-blue-500/30">
                                  <SelectItem value="enabled" className="focus:bg-blue-500/20 dark:focus:bg-blue-500/20 text-blue-600 dark:text-blue-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                  <SelectItem value="disabled" className="focus:bg-blue-500/20 dark:focus:bg-blue-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                </SelectContent>
                              </Select>
                              <motion.div
                                className="absolute -inset-1 rounded-md bg-gradient-to-r from-blue-500 to-cyan-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                animate={{
                                  opacity: [0.5, 0.7, 0.5],
                                }}
                                transition={{
                                  duration: 2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                  delay: 0.3,
                                }}
                              />
                            </div>
                          </div>
                        </motion.div>

                        {/* Manage Assignments */}
                        <motion.div 
                          className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-blue-50/50 to-cyan-50/50 dark:from-blue-950/30 dark:to-cyan-950/30 border border-blue-200/50 dark:border-blue-500/30 hover:from-blue-50/70 hover:to-cyan-50/70 dark:hover:from-blue-950/40 dark:hover:to-cyan-950/40 transition-all duration-300 relative overflow-hidden"
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        >
                          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-blue-500 to-cyan-500 blur-xl opacity-30 dark:opacity-40" />
                          </div>
                          <div className="relative z-10 flex items-center gap-3 flex-1">
                            <motion.div
                              className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-blue-500/50 dark:group-hover:shadow-cyan-500/50 transition-all duration-300"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              animate={{ 
                                boxShadow: ['0 0 20px rgba(59, 130, 246, 0.3)', '0 0 40px rgba(59, 130, 246, 0.5)', '0 0 20px rgba(59, 130, 246, 0.3)']
                              }}
                              transition={{ duration: 2, repeat: Infinity, delay: 0.4 }}
                            >
                              <FileText className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'إدارة التعيينات' : 'Manage Assignments'}</p>
                              <p className="text-sm text-gray-600 dark:text-gray-300">
                                {isRTL ? 'إدارة وتقييم تعيينات الطلاب' : 'Manage and grade student assignments'}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10">
                            <div className="relative">
                              <Select 
                                value={adminSettings.manageAssignments ? 'enabled' : 'disabled'} 
                                onValueChange={(v) => toggleSetting('manageAssignments')}
                              >
                                <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-blue-200/50 dark:border-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400 focus:ring-blue-500/20 dark:focus:ring-blue-400/20 shadow-lg transition-all duration-300 ${
                                  adminSettings.manageAssignments 
                                    ? 'shadow-blue-500/30 dark:shadow-blue-500/40 border-blue-400/60 dark:border-blue-400/60' 
                                    : ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white dark:bg-slate-800 border-blue-200/50 dark:border-blue-500/30">
                                  <SelectItem value="enabled" className="focus:bg-blue-500/20 dark:focus:bg-blue-500/20 text-blue-600 dark:text-blue-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                  <SelectItem value="disabled" className="focus:bg-blue-500/20 dark:focus:bg-blue-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                </SelectContent>
                              </Select>
                              <motion.div
                                className="absolute -inset-1 rounded-md bg-gradient-to-r from-blue-500 to-cyan-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                animate={{
                                  opacity: [0.5, 0.7, 0.5],
                                }}
                                transition={{
                                  duration: 2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                  delay: 0.4,
                                }}
                              />
                            </div>
                          </div>
                        </motion.div>

                        {/* View Statistics */}
                        <motion.div 
                          className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-blue-50/50 to-cyan-50/50 dark:from-blue-950/30 dark:to-cyan-950/30 border border-blue-200/50 dark:border-blue-500/30 hover:from-blue-50/70 hover:to-cyan-50/70 dark:hover:from-blue-950/40 dark:hover:to-cyan-950/40 transition-all duration-300 relative overflow-hidden"
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        >
                          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-blue-500 to-cyan-500 blur-xl opacity-30 dark:opacity-40" />
                          </div>
                          <div className="relative z-10 flex items-center gap-3 flex-1">
                            <motion.div
                              className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-blue-500/50 dark:group-hover:shadow-cyan-500/50 transition-all duration-300"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              animate={{ 
                                boxShadow: ['0 0 20px rgba(59, 130, 246, 0.3)', '0 0 40px rgba(59, 130, 246, 0.5)', '0 0 20px rgba(59, 130, 246, 0.3)']
                              }}
                              transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
                            >
                              <Activity className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'عرض الإحصائيات' : 'View Statistics'}</p>
                              <p className="text-sm text-gray-600 dark:text-gray-300">
                                {isRTL ? 'عرض إحصائيات الطلاب المعينين' : 'View statistics of assigned students'}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10">
                            <div className="relative">
                              <Select 
                                value={adminSettings.viewStatistics ? 'enabled' : 'disabled'} 
                                onValueChange={(v) => toggleSetting('viewStatistics')}
                              >
                                <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-blue-200/50 dark:border-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400 focus:ring-blue-500/20 dark:focus:ring-blue-400/20 shadow-lg transition-all duration-300 ${
                                  adminSettings.viewStatistics 
                                    ? 'shadow-blue-500/30 dark:shadow-blue-500/40 border-blue-400/60 dark:border-blue-400/60' 
                                    : ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white dark:bg-slate-800 border-blue-200/50 dark:border-blue-500/30">
                                  <SelectItem value="enabled" className="focus:bg-blue-500/20 dark:focus:bg-blue-500/20 text-blue-600 dark:text-blue-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                  <SelectItem value="disabled" className="focus:bg-blue-500/20 dark:focus:bg-blue-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                </SelectContent>
                              </Select>
                              <motion.div
                                className="absolute -inset-1 rounded-md bg-gradient-to-r from-blue-500 to-cyan-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                animate={{
                                  opacity: [0.5, 0.7, 0.5],
                                }}
                                transition={{
                                  duration: 2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                  delay: 0.5,
                                }}
                              />
                            </div>
                          </div>
                        </motion.div>

                        {/* Limited Access */}
                        <motion.div 
                          className="group flex items-center justify-between p-4 rounded-lg bg-gradient-to-br from-blue-50/50 to-cyan-50/50 dark:from-blue-950/30 dark:to-cyan-950/30 border border-blue-200/50 dark:border-blue-500/30 hover:from-blue-50/70 hover:to-cyan-50/70 dark:hover:from-blue-950/40 dark:hover:to-cyan-950/40 transition-all duration-300 relative overflow-hidden"
                          whileHover={{ scale: 1.02 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                        >
                          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-blue-500 to-cyan-500 blur-xl opacity-30 dark:opacity-40" />
                          </div>
                          <div className="relative z-10 flex items-center gap-3 flex-1">
                            <motion.div
                              className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg group-hover:shadow-2xl group-hover:shadow-blue-500/50 dark:group-hover:shadow-cyan-500/50 transition-all duration-300"
                              whileHover={{ rotate: 10, scale: 1.1 }}
                              animate={{ 
                                boxShadow: ['0 0 20px rgba(59, 130, 246, 0.3)', '0 0 40px rgba(59, 130, 246, 0.5)', '0 0 20px rgba(59, 130, 246, 0.3)']
                              }}
                              transition={{ duration: 2, repeat: Infinity, delay: 0.6 }}
                            >
                              <Shield className="h-6 w-6 text-white" />
                            </motion.div>
                            <div className="flex-1">
                              <p className="font-medium text-gray-900 dark:text-white">{isRTL ? 'الوصول المحدود' : 'Limited Access'}</p>
                              <p className="text-sm text-gray-600 dark:text-gray-300">
                                {isRTL ? 'الوصول المحدود للميزات والإعدادات' : 'Limited access to features and settings'}
                              </p>
                            </div>
                          </div>
                          <div className="relative z-10">
                            <div className="relative">
                              <Select 
                                value={adminSettings.limitedAccess ? 'enabled' : 'disabled'} 
                                onValueChange={(v) => toggleSetting('limitedAccess')}
                              >
                                <SelectTrigger className={`w-[140px] bg-white dark:bg-slate-700 border-blue-200/50 dark:border-blue-500/30 focus:border-blue-500 dark:focus:border-blue-400 focus:ring-blue-500/20 dark:focus:ring-blue-400/20 shadow-lg transition-all duration-300 ${
                                  adminSettings.limitedAccess 
                                    ? 'shadow-blue-500/30 dark:shadow-blue-500/40 border-blue-400/60 dark:border-blue-400/60' 
                                    : ''
                                }`}>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-white dark:bg-slate-800 border-blue-200/50 dark:border-blue-500/30">
                                  <SelectItem value="enabled" className="focus:bg-blue-500/20 dark:focus:bg-blue-500/20 text-blue-600 dark:text-blue-400">{isRTL ? 'مفعل' : 'Enabled'}</SelectItem>
                                  <SelectItem value="disabled" className="focus:bg-blue-500/20 dark:focus:bg-blue-500/20">{isRTL ? 'معطل' : 'Disabled'}</SelectItem>
                                </SelectContent>
                              </Select>
                              <motion.div
                                className="absolute -inset-1 rounded-md bg-gradient-to-r from-blue-500 to-cyan-500 blur-md opacity-50 dark:opacity-60 -z-10"
                                animate={{
                                  opacity: [0.5, 0.7, 0.5],
                                }}
                                transition={{
                                  duration: 2,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                  delay: 0.6,
                                }}
                              />
                            </div>
                          </div>
                        </motion.div>
                      </CardContent>
                    </Card>
                  </motion.div>
                </TabsContent>
              )}
            </Tabs> 
          </div>  
        </div>  
      </MainLayout> 
    </div>  
  );  
} 
