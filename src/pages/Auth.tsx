import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Eye, EyeOff, Mail, User, GraduationCap, Loader2, Sparkles, Phone, Hash } from 'lucide-react';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useLanguageStore } from '@/stores/languageStore';
import { useThemeStore } from '@/stores/themeStore';
import { Moon, Sun, Languages } from 'lucide-react';
import { AnimatedBackground } from '@/components/ui/animated-background';
import { ParticlesBackground } from '@/components/ui/particles-background';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

// تخصصات كلية هندسة الذكاء الاصطناعي - الجامعة السورية الخاصة
// خطة 2026 - كلية هندسة الذكاء الاصطناعي
const specializations2026 = [
  { value: 'هندسة البرمجيات ونظم المعلومات الذكية', labelAr: 'هندسة البرمجيات ونظم المعلومات الذكية (خطة 2026)', labelEn: 'Software Engineering and Intelligent Information Systems (Plan 2026)' },
  { value: 'هندسة الذكاء الاصطناعي وعلوم البيانات', labelAr: 'هندسة الذكاء الاصطناعي وعلوم البيانات (خطة 2026)', labelEn: 'Artificial Intelligence Engineering and Data Science (Plan 2026)' },
  { value: 'هندسة نظم أمن المعلومات الذكية', labelAr: 'هندسة نظم أمن المعلومات الذكية (خطة 2026)', labelEn: 'Intelligent Information Security Systems Engineering (Plan 2026)' },
  { value: 'هندسة الروبوت والنظم الذكية', labelAr: 'هندسة الروبوت والنظم الذكية (خطة 2026)', labelEn: 'Robotics and Intelligent Systems Engineering (Plan 2026)' },
  { value: 'هندسة الاتصالات الذكية', labelAr: 'هندسة الاتصالات الذكية (خطة 2026)', labelEn: 'Smart Communications Engineering (Plan 2026)' },
  { value: 'الهندسة الطبية الذكية والمعلوماتية الحيوية', labelAr: 'الهندسة الطبية الذكية والمعلوماتية الحيوية (خطة 2026)', labelEn: 'Smart Medical Engineering and Bioinformatics (Plan 2026)' },
];

// خطة 2022 - كلية الهندسة
const specializations2022 = [
  { value: 'هندسة البرمجيات ونظم المعلومات', labelAr: 'هندسة البرمجيات ونظم المعلومات (خطة 2022)', labelEn: 'Software Engineering and Information Systems (Plan 2022)' },
  { value: 'هندسة الذكاء الصنعي وعلوم البيانات', labelAr: 'هندسة الذكاء الصنعي وعلوم البيانات (خطة 2022)', labelEn: 'Artificial Intelligence Engineering and Data Science (Plan 2022)' },
  { value: 'هندسة أمن النظم والشبكات الحاسوبية', labelAr: 'هندسة أمن النظم والشبكات الحاسوبية (خطة 2022)', labelEn: 'Network and Systems Security Engineering (Plan 2022)' },
  { value: 'هندسة التحكم والروبوت', labelAr: 'هندسة التحكم والروبوت (خطة 2022)', labelEn: 'Control and Robotics Engineering (Plan 2022)' },
  { value: 'هندسة الاتصالات', labelAr: 'هندسة الاتصالات (خطة 2022)', labelEn: 'Communications Engineering (Plan 2022)' },
];

// خطة ما قبل 2022 - خطة قديمة
const specializationsLegacy = [
  { value: 'هندسة المعلوماتية', labelAr: 'هندسة المعلوماتية (خطة قديمة - قبل 2022)', labelEn: 'Information Engineering (Legacy Plan - Before 2022)' },
];

// دمج جميع التخصصات
const specializations = [
  ...specializations2026,
  ...specializations2022,
  ...specializationsLegacy,
];

// Helper function to get translated error messages
const getTranslatedErrors = (language: string) => {
  const isRTL = language === 'ar';
  return {
    identifierRequired: isRTL ? 'يرجى إدخال البريد الإلكتروني أو الرقم الجامعي' : 'Please enter your email or university ID',
    passwordMin: isRTL ? 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' : 'Password must be at least 6 characters',
    fullNameEnMin: isRTL ? 'الاسم بالإنجليزية يجب أن يكون حرفين على الأقل' : 'English name must be at least 2 characters',
    fullNameArMin: isRTL ? 'الاسم بالعربية يجب أن يكون حرفين على الأقل' : 'Arabic name must be at least 2 characters',
    emailInvalid: isRTL ? 'البريد الإلكتروني غير صالح' : 'Invalid email address',
    studentIdInvalid: isRTL ? 'الرقم الجامعي يجب أن يكون 7-10 أرقام' : 'Student ID must be 7-10 digits',
    departmentRequired: isRTL ? 'يجب اختيار القسم' : 'Please select a department',
    phoneInvalid: isRTL ? 'رقم الهاتف غير صالح (مثال: +963 9XX XXX XXX)' : 'Invalid phone number (example: +963 9XX XXX XXX)',
    phoneRequired: isRTL ? 'رقم الهاتف مطلوب' : 'Phone number is required',
    passwordsNotMatch: isRTL ? 'كلمات المرور غير متطابقة' : 'Passwords do not match',
  };
};

// Login can be with email OR university ID (7-10 digits)
const createLoginSchema = (language: string) => {
  const errors = getTranslatedErrors(language);
  return z.object({
    identifier: z.string().min(1, errors.identifierRequired),
    password: z.string().min(6, errors.passwordMin),
  });
};

const createRegisterSchema = (language: string) => {
  const errors = getTranslatedErrors(language);
  return z.object({
    fullNameEn: z.string().min(2, errors.fullNameEnMin),
    fullNameAr: z.string().min(2, errors.fullNameArMin),
    email: z.string().email(errors.emailInvalid),
    studentId: z.string().regex(/^[0-9]{7,10}$/, errors.studentIdInvalid),
    department: z.string().min(1, errors.departmentRequired),
    phone: z.string().regex(/^\+963\s?9\d{2}\s?\d{3}\s?\d{3}$|^09\d{8}$/, errors.phoneInvalid).min(1, errors.phoneRequired),
    password: z.string().min(6, errors.passwordMin),
    confirmPassword: z.string(),
  }).refine((data) => data.password === data.confirmPassword, {
    message: errors.passwordsNotMatch,
    path: ['confirmPassword'],
  });
};

export default function Auth() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t: translate, i18n } = useTranslation();
  const { language, setLanguage } = useLanguageStore();
  const { theme, toggleTheme } = useThemeStore();
  const isRTL = language === 'ar';
  
  // Helper function for translations
  const t = (ar: string, en: string) => language === 'ar' ? ar : en;

  // Update i18n language when store language changes
  useEffect(() => {
    i18n.changeLanguage(language);
  }, [language, i18n]);
  
  const [isLogin, setIsLogin] = useState(true);
  
  // Get mode from URL params on mount
  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const mode = searchParams.get('mode');
    if (mode === 'register') {
      setIsLogin(false);
    } else if (mode === 'login') {
      setIsLogin(true);
    }
  }, []);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  
  const [loginForm, setLoginForm] = useState({ identifier: '', password: '' });
  const [registerForm, setRegisterForm] = useState({
    fullNameEn: '',
    fullNameAr: '',
    email: '',
    studentId: '',
    department: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });

  // Helper to check if identifier is a university ID (7-10 digits)
  const isUniversityId = (id: string) => /^[0-9]{7,10}$/.test(id);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    
    const loginSchema = createLoginSchema(language);
    
    try {
      loginSchema.parse(loginForm);
    } catch (err) {
      if (err instanceof z.ZodError) {
        const fieldErrors: Record<string, string> = {};
        err.errors.forEach((error) => {
          if (error.path[0]) {
            fieldErrors[error.path[0] as string] = error.message;
          }
        });
        setErrors(fieldErrors);
        return;
      }
    }

    setIsLoading(true);
    
    let email = loginForm.identifier;
    
    // If user entered a university ID, use backend function to find the email
    if (isUniversityId(loginForm.identifier)) {
      try {
        // Call backend function to lookup email by student_id
        const { data, error } = await supabase.functions.invoke('lookup-student-email', {
          body: { student_id: loginForm.identifier },
        });

        if (error || !data?.success || !data?.email) {
          setIsLoading(false);
          toast({
            variant: 'destructive',
            title: t('خطأ', 'Error'),
            description: t(
              'الرقم الجامعي غير مسجل في النظام. يرجى التسجيل أولاً أو تسجيل الدخول بالبريد الإلكتروني',
              'University ID not registered. Please register first or login with email'
            ),
          });
          return;
        }

        email = data.email;
        console.log(`[Login] Found email for student_id ${loginForm.identifier}`);
      } catch (lookupError) {
        console.error('[Login] Lookup error:', lookupError);
        setIsLoading(false);
        toast({
          variant: 'destructive',
          title: t('خطأ', 'Error'),
          description: t(
            'حدث خطأ أثناء البحث عن الرقم الجامعي',
            'Error looking up university ID'
          ),
        });
        return;
      }
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: email,
      password: loginForm.password,
    });

    setIsLoading(false);

    if (error) {
      toast({
        variant: 'destructive',
        title: translate('auth.errors.unauthorized'),
        description: error.message === 'Invalid login credentials' 
          ? translate('auth.errors.invalidCredentials')
          : error.message,
      });
      return;
    }

    toast({
      title: translate('common.welcome'),
      description: translate('auth.login.success'),
    });
    
    navigate('/dashboard');
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    
    const registerSchema = createRegisterSchema(language);
    
    try {
      registerSchema.parse(registerForm);
    } catch (err) {
      if (err instanceof z.ZodError) {
        const fieldErrors: Record<string, string> = {};
        err.errors.forEach((error) => {
          if (error.path[0]) {
            fieldErrors[error.path[0] as string] = error.message;
          }
        });
        setErrors(fieldErrors);
        return;
      }
    }

    setIsLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email: registerForm.email,
      password: registerForm.password,
      options: {
        emailRedirectTo: `${window.location.origin}/dashboard`,
        data: {
          full_name: registerForm.fullNameEn,
          full_name_ar: registerForm.fullNameAr,
          student_id: registerForm.studentId,
          department: registerForm.department,
          phone: registerForm.phone,
        },
      },
    });

    if (error) {
      setIsLoading(false);
      if (error.message.includes('already registered')) {
        toast({
          variant: 'destructive',
          title: translate('auth.errors.registrationError'),
          description: translate('auth.errors.emailExists'),
        });
      } else {
        toast({
          variant: 'destructive',
          title: translate('auth.errors.registrationError'),
          description: error.message,
        });
      }
      return;
    }

    // Try to auto-link student and create profile
    if (data?.user) {
      try {
        // Create profile with Arabic and English names
        await supabase.from('profiles').upsert({
          user_id: data.user.id,
          full_name: registerForm.fullNameEn,
          full_name_ar: registerForm.fullNameAr,
          email: registerForm.email,
          phone: registerForm.phone,
        }, { onConflict: 'user_id' });

        // Link student
        if (registerForm.studentId) {
          await supabase.functions.invoke('link-student', {
            body: {
              user_id: data.user.id,
              student_id: registerForm.studentId,
              full_name: registerForm.fullNameEn,
            },
          });
          console.log('Student linking attempted for:', registerForm.studentId);
        }
      } catch (linkError) {
        console.error('Error linking student:', linkError);
        // Don't fail registration if linking fails
      }
    }

    setIsLoading(false);

    toast({
      title: translate('auth.register.success'),
      description: translate('auth.register.welcomeMessage'),
    });
    
    navigate('/dashboard');
  };

  const cycleTheme = (): void => {
    toggleTheme();
  };

  const getThemeIcon = () => {
    return theme === 'light' ? (
      <Sun className="w-5 h-5" />
    ) : (
      <Moon className="w-5 h-5" />
    );
  };

  return (
    <div className="min-h-screen relative">
      <AnimatedBackground />
      
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b border-border/50 bg-background/90 backdrop-blur-xl shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <motion.div 
            className="flex items-center gap-3"
            initial={{ opacity: 0, x: isRTL ? 20 : -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-secondary shadow-lg shadow-primary/20">
              <GraduationCap className="h-6 w-6 text-primary-foreground" />
            </div>
            <h1 className="text-xl md:text-2xl font-bold text-gradient">
              IntelliPath
            </h1>
          </motion.div>
          <motion.div 
            className="flex items-center gap-2"
            initial={{ opacity: 0, x: isRTL ? -20 : 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
          >
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
                    className="gap-2 hover:bg-muted"
                  >
                    <Languages className="h-4 w-4" />
                    <span className="hidden sm:inline">
                      {language === 'ar' ? 'العربية' : 'English'}
                    </span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{language === 'ar' ? translate('auth.switchToEnglish') : translate('auth.switchToArabic')}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={cycleTheme}
                    className="hover:bg-muted"
                  >
                    {getThemeIcon()}
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{theme === 'light' ? translate('auth.switchToDark') : translate('auth.switchToLight')}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </motion.div>
        </div>
      </header>

      {/* Main Content */}
      <div className="relative z-10 flex min-h-[calc(100vh-64px)] items-center justify-center p-4">
        {/* Particles Background */}
        <div className="absolute inset-0">
          <ParticlesBackground particleCount={60} />
        </div>
        
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, ease: "easeOut" }}
          className={`relative z-10 w-full ${isLogin ? 'max-w-md' : 'max-w-2xl'}`}
        >
          {/* Card with glassmorphism */}
          <div className="relative overflow-hidden rounded-3xl border border-border/50 bg-card/95 backdrop-blur-xl p-8 shadow-2xl">
            {/* Gradient border effect */}
            <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-primary/10 via-transparent to-secondary/10 pointer-events-none" />
            
            {/* Animated glow */}
            <motion.div
              className="absolute -top-20 -right-20 w-40 h-40 rounded-full bg-primary/20 blur-3xl"
              animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.5, 0.3] }}
              transition={{ duration: 4, repeat: Infinity }}
            />
            <motion.div
              className="absolute -bottom-20 -left-20 w-40 h-40 rounded-full bg-secondary/20 blur-3xl"
              animate={{ scale: [1.2, 1, 1.2], opacity: [0.3, 0.5, 0.3] }}
              transition={{ duration: 4, repeat: Infinity, delay: 2 }}
            />
            
            <div className="relative z-10">
              {/* Title */}
              <div className="mb-8 text-center">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                  className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-secondary shadow-lg shadow-primary/30"
                >
                  <Sparkles className="h-8 w-8 text-primary-foreground" />
                </motion.div>
                <h1 className="mb-2 text-2xl font-bold text-foreground">
                  {isLogin
                    ? translate('auth.login.title')
                    : translate('auth.register.title')}
                </h1>
                <p className="text-sm text-muted-foreground">
                  {isLogin
                    ? translate('auth.login.subtitle')
                    : translate('auth.register.subtitle')}
                </p>
              </div>

              {/* Toggle */}
              <div className="mb-6 flex rounded-xl bg-muted/50 p-1 border border-border/50">
                <button
                  onClick={() => setIsLogin(true)}
                  className={`relative flex-1 rounded-lg py-2.5 text-sm font-medium transition-all ${
                    isLogin
                      ? 'text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {isLogin && (
                    <motion.div
                      layoutId="activeTab"
                      className="absolute inset-0 rounded-lg gradient-primary"
                      transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    />
                  )}
                  <span className="relative z-10">{translate('auth.login.button')}</span>
                </button>
                <button
                  onClick={() => setIsLogin(false)}
                  className={`relative flex-1 rounded-lg py-2.5 text-sm font-medium transition-all ${
                    !isLogin
                      ? 'text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {!isLogin && (
                    <motion.div
                      layoutId="activeTab"
                      className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-600 dark:from-cyan-500 dark:via-purple-500 dark:to-pink-500"
                      transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    />
                  )}
                  <span className="relative z-10">{translate('auth.register.registerButton')}</span>
                </button>
              </div>

              {/* Forms */}
              <AnimatePresence mode="wait">
                {isLogin ? (
                  <motion.form
                    key="login"
                    initial={{ opacity: 0, x: isRTL ? 20 : -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: isRTL ? -20 : 20 }}
                    transition={{ duration: 0.3 }}
                    onSubmit={handleLogin}
                    className="space-y-4"
                  >
                    <div className="space-y-2">
                      <Label htmlFor="identifier" className="text-gray-900 dark:text-white/80">
                        {translate('auth.login.identifier')}
                      </Label>
                      <div className="relative group">
                        <Mail className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-white/40 group-focus-within:text-indigo-500 dark:group-focus-within:text-cyan-400 transition-colors rtl:left-3 rtl:right-auto" />
                        <Input
                          id="identifier"
                          type="text"
                          placeholder={translate('auth.login.identifierPlaceholder')}
                          className="pr-10 rtl:pl-10 rtl:pr-3 bg-white dark:bg-slate-700/50 border-gray-200 dark:border-white/10 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 focus:border-indigo-500 dark:focus:border-cyan-500 focus:ring-indigo-500/20 dark:focus:ring-cyan-500/20"
                          value={loginForm.identifier}
                          onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                        />
                      </div>
                      <div className="mt-3 space-y-2.5 p-4 rounded-xl bg-gradient-to-br from-indigo-50/80 via-purple-50/60 to-pink-50/40 dark:from-cyan-950/40 dark:via-purple-950/30 dark:to-pink-950/20 border border-indigo-200/60 dark:border-cyan-500/30 shadow-sm">
                        <div className="flex items-start gap-3">
                          <div className="flex-shrink-0 w-2 h-2 rounded-full bg-gradient-to-br from-indigo-500 to-indigo-600 dark:from-cyan-400 dark:to-cyan-500 mt-1 shadow-sm shadow-indigo-500/50 dark:shadow-cyan-400/50" />
                          <div className="flex-1">
                            <p className="text-sm font-bold text-indigo-800 dark:text-cyan-200 mb-1">
                              {translate('auth.login.instructions.forStudents')}
                            </p>
                            <p className="text-xs text-indigo-700/90 dark:text-cyan-300/90 leading-relaxed">
                              {translate('auth.login.instructions.studentsText')}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-start gap-3">
                          <div className="flex-shrink-0 w-2 h-2 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 dark:from-pink-400 dark:to-rose-400 mt-1 shadow-sm shadow-purple-500/50 dark:shadow-pink-400/50" />
                          <div className="flex-1">
                            <p className="text-sm font-bold text-purple-800 dark:text-pink-200 mb-1">
                              {translate('auth.login.instructions.forAdmins')}
                            </p>
                            <p className="text-xs text-purple-700/90 dark:text-pink-300/90 leading-relaxed">
                              {translate('auth.login.instructions.adminsText')}
                            </p>
                          </div>
                        </div>
                      </div>
                      {errors.identifier && (
                        <p className="text-xs text-red-500 dark:text-red-400">{errors.identifier}</p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="password" className="text-gray-900 dark:text-white/80">{translate('auth.login.password')}</Label>
                      <div className="relative group">
                        <Input
                          id="password"
                          type={showPassword ? 'text' : 'password'}
                          placeholder={translate('auth.login.passwordPlaceholder')}
                          className="pr-10 rtl:pl-10 rtl:pr-3 bg-white dark:bg-slate-700/50 border-gray-200 dark:border-white/10 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 focus:border-indigo-500 dark:focus:border-cyan-500 focus:ring-indigo-500/20 dark:focus:ring-cyan-500/20"
                          value={loginForm.password}
                          onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-indigo-500 dark:text-cyan-400 hover:text-indigo-600 dark:hover:text-cyan-300 transition-colors rtl:left-3 rtl:right-auto"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {errors.password && (
                        <p className="text-xs text-red-500 dark:text-red-400">{errors.password}</p>
                      )}
                    </div>

                    <Button
                      type="submit"
                      className="w-full bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-500 dark:via-purple-500 dark:to-pink-500 text-white font-medium shadow-lg shadow-indigo-500/25 dark:shadow-cyan-500/25 transition-all hover:shadow-indigo-500/40 dark:hover:shadow-cyan-500/40 hover:-translate-y-0.5"
                      disabled={isLoading}
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="ml-2 h-4 w-4 animate-spin rtl:ml-0 rtl:mr-2" />
                          {translate('auth.login.loading')}
                        </>
                      ) : (
                        translate('auth.login.button')
                      )}
                    </Button>

                    <div className="text-center text-sm text-gray-600 dark:text-white/50">
                      <span>{translate('auth.login.noAccount')}</span>{' '}
                      <button
                        type="button"
                        onClick={() => setIsLogin(false)}
                        className="text-indigo-600 dark:text-cyan-400 hover:text-indigo-700 dark:hover:text-cyan-300 font-medium"
                      >
                        {translate('auth.login.createAccount')}
                      </button>
                    </div>
                  </motion.form>
                ) : (
                  <motion.form
                    key="register"
                    initial={{ opacity: 0, x: isRTL ? -20 : 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: isRTL ? 20 : -20 }}
                    transition={{ duration: 0.3 }}
                    onSubmit={handleRegister}
                    className={`space-y-4 max-h-[60vh] overflow-y-auto ${isRTL ? 'pl-2' : 'pr-2'}`}
                  >
                    {/* Names - English and Arabic */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label htmlFor="fullNameEn" className="text-gray-900 dark:text-white/80">
                          {translate('auth.register.fullNameEn')}
                        </Label>
                        <div className="relative group">
                          <User className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-white/40 group-focus-within:text-indigo-500 dark:group-focus-within:text-cyan-400 transition-colors rtl:left-3 rtl:right-auto" />
                          <Input
                            id="fullNameEn"
                            placeholder={translate('auth.register.fullNamePlaceholder')}
                            dir="ltr"
                            className="pr-10 rtl:pl-10 rtl:pr-3 bg-white dark:bg-slate-700/50 border-gray-200 dark:border-white/10 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 focus:border-indigo-500 dark:focus:border-cyan-500 focus:ring-indigo-500/20 dark:focus:ring-cyan-500/20"
                            value={registerForm.fullNameEn}
                            onChange={(e) => setRegisterForm({ ...registerForm, fullNameEn: e.target.value })}
                          />
                        </div>
                        {errors.fullNameEn && (
                          <p className="text-xs text-red-500 dark:text-red-400">{errors.fullNameEn}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="fullNameAr" className="text-gray-900 dark:text-white/80">
                          {translate('auth.register.fullNameAr')}
                        </Label>
                        <div className="relative group">
                          <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-white/40 group-focus-within:text-indigo-500 dark:group-focus-within:text-cyan-400 transition-colors rtl:right-3 rtl:left-auto" />
                          <Input
                            id="fullNameAr"
                            placeholder={translate('auth.register.fullNamePlaceholder')}
                            dir="rtl"
                            className="pl-10 rtl:pr-10 rtl:pl-3 bg-white dark:bg-slate-700/50 border-gray-200 dark:border-white/10 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 focus:border-indigo-500 dark:focus:border-cyan-500 focus:ring-indigo-500/20 dark:focus:ring-cyan-500/20"
                            value={registerForm.fullNameAr}
                            onChange={(e) => setRegisterForm({ ...registerForm, fullNameAr: e.target.value })}
                          />
                        </div>
                        {errors.fullNameAr && (
                          <p className="text-xs text-red-500 dark:text-red-400">{errors.fullNameAr}</p>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="regEmail" className="text-gray-900 dark:text-white/80">{translate('auth.register.email')}</Label>
                      <div className="relative group">
                        <Mail className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-white/40 group-focus-within:text-indigo-500 dark:group-focus-within:text-cyan-400 transition-colors rtl:left-3 rtl:right-auto" />
                        <Input
                          id="regEmail"
                          type="email"
                          placeholder={translate('auth.register.emailPlaceholder')}
                          className="pr-10 rtl:pl-10 rtl:pr-3 bg-white dark:bg-slate-700/50 border-gray-200 dark:border-white/10 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 focus:border-indigo-500 dark:focus:border-cyan-500 focus:ring-indigo-500/20 dark:focus:ring-cyan-500/20"
                          value={registerForm.email}
                          onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })}
                        />
                      </div>
                      {errors.email && (
                        <p className="text-xs text-red-500 dark:text-red-400">{errors.email}</p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-2">
                        <Label htmlFor="studentId" className="text-gray-900 dark:text-white/80">{translate('auth.register.studentId')}</Label>
                        <div className="relative group">
                          <Hash className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-white/40 group-focus-within:text-indigo-500 dark:group-focus-within:text-cyan-400 transition-colors rtl:left-3 rtl:right-auto" />
                          <Input
                            id="studentId"
                            placeholder={translate('auth.register.studentIdPlaceholder')}
                            className="pr-10 rtl:pl-10 rtl:pr-3 bg-white dark:bg-slate-700/50 border-gray-200 dark:border-white/10 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 focus:border-indigo-500 dark:focus:border-cyan-500 focus:ring-indigo-500/20 dark:focus:ring-cyan-500/20"
                            value={registerForm.studentId}
                            onChange={(e) => setRegisterForm({ ...registerForm, studentId: e.target.value })}
                          />
                        </div>
                        {errors.studentId && (
                          <p className="text-xs text-red-500 dark:text-red-400">{errors.studentId}</p>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="specialization" className="text-gray-900 dark:text-white/80">{translate('auth.register.department')}</Label>
                        <Select
                          value={registerForm.department}
                          onValueChange={(value) => setRegisterForm({ ...registerForm, department: value })}
                        >
                          <SelectTrigger className="w-full bg-white dark:bg-slate-700/50 border-gray-200 dark:border-white/10 text-gray-900 dark:text-white focus:border-indigo-500 dark:focus:border-cyan-500 focus:ring-indigo-500/20 dark:focus:ring-cyan-500/20 [&>span]:text-gray-900 dark:[&>span]:text-white h-10">
                            <SelectValue placeholder={translate('auth.register.selectDepartment')} />
                          </SelectTrigger>
                          <SelectContent className="bg-white dark:bg-slate-800 border-gray-200 dark:border-white/10 max-h-60">
                            {specializations.map((spec) => (
                              <SelectItem 
                                key={spec.value} 
                                value={spec.value} 
                                className="text-gray-900 dark:text-white focus:bg-indigo-500/20 dark:focus:bg-cyan-500/20 text-sm py-2 cursor-pointer hover:bg-gray-100 dark:hover:bg-slate-700"
                              >
                                {language === 'ar' ? spec.labelAr : spec.labelEn}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {errors.department && (
                          <p className="text-xs text-red-500 dark:text-red-400">{errors.department}</p>
                        )}
                      </div>
                    </div>

                    {/* Phone Number */}
                    <div className="space-y-2">
                      <Label htmlFor="phone" className="text-gray-900 dark:text-white/80">
                        {translate('auth.register.phone')}
                      </Label>
                      <div className="relative group">
                        <Phone className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400 dark:text-white/40 group-focus-within:text-indigo-500 dark:group-focus-within:text-cyan-400 transition-colors rtl:left-3 rtl:right-auto" />
                        <Input
                          id="phone"
                          type="tel"
                          placeholder={translate('auth.register.phonePlaceholder')}
                          dir="ltr"
                          className="pr-10 rtl:pl-10 rtl:pr-3 bg-white dark:bg-slate-700/50 border-gray-200 dark:border-white/10 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 focus:border-indigo-500 dark:focus:border-cyan-500 focus:ring-indigo-500/20 dark:focus:ring-cyan-500/20"
                          value={registerForm.phone}
                          onChange={(e) => setRegisterForm({ ...registerForm, phone: e.target.value })}
                        />
                      </div>
                      {errors.phone && (
                        <p className="text-xs text-red-500 dark:text-red-400">{errors.phone}</p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="regPassword" className="text-gray-900 dark:text-white/80">{translate('auth.register.password')}</Label>
                      <div className="relative group">
                        <Input
                          id="regPassword"
                          type={showPassword ? 'text' : 'password'}
                          placeholder={translate('auth.login.passwordPlaceholder')}
                          className="pr-10 rtl:pl-10 rtl:pr-3 bg-white dark:bg-slate-700/50 border-gray-200 dark:border-white/10 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 focus:border-indigo-500 dark:focus:border-cyan-500 focus:ring-indigo-500/20 dark:focus:ring-cyan-500/20"
                          value={registerForm.password}
                          onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-indigo-500 dark:text-cyan-400 hover:text-indigo-600 dark:hover:text-cyan-300 transition-colors rtl:left-3 rtl:right-auto"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {errors.password && (
                        <p className="text-xs text-red-500 dark:text-red-400">{errors.password}</p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="confirmPassword" className="text-gray-900 dark:text-white/80">{translate('auth.register.confirmPassword')}</Label>
                      <Input
                        id="confirmPassword"
                        type="password"
                        placeholder={translate('auth.register.confirmPasswordPlaceholder')}
                        className="bg-white dark:bg-slate-700/50 border-gray-200 dark:border-white/10 text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 focus:border-indigo-500 dark:focus:border-cyan-500 focus:ring-indigo-500/20 dark:focus:ring-cyan-500/20"
                        value={registerForm.confirmPassword}
                        onChange={(e) => setRegisterForm({ ...registerForm, confirmPassword: e.target.value })}
                      />
                      {errors.confirmPassword && (
                        <p className="text-xs text-red-500 dark:text-red-400">{errors.confirmPassword}</p>
                      )}
                    </div>

                    <Button
                      type="submit"
                      className="w-full bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-500 dark:via-purple-500 dark:to-pink-500 text-white font-medium shadow-lg shadow-indigo-500/25 dark:shadow-cyan-500/25 transition-all hover:shadow-indigo-500/40 dark:hover:shadow-cyan-500/40 hover:-translate-y-0.5"
                      disabled={isLoading}
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="ml-2 h-4 w-4 animate-spin rtl:ml-0 rtl:mr-2" />
                          {translate('auth.register.loading')}
                        </>
                      ) : (
                        translate('auth.register.button')
                      )}
                    </Button>

                    <div className="text-center text-sm text-gray-600 dark:text-white/50">
                      <span>{translate('auth.register.hasAccount')}</span>{' '}
                      <button
                        type="button"
                        onClick={() => setIsLogin(true)}
                        className="text-indigo-600 dark:text-cyan-400 hover:text-indigo-700 dark:hover:text-cyan-300 font-medium"
                      >
                        {translate('auth.register.loginLink')}
                      </button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Footer */}
      <footer className="bg-gray-100/90 dark:bg-slate-950/90 backdrop-blur-xl mt-16 py-8 relative z-20 border-t border-gray-200 dark:border-gray-800 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600">
              <GraduationCap className="h-4 w-4 text-white" />
            </div>
            <span className="font-bold bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent">
              IntelliPath
            </span>
          </div>
          <p className="text-sm text-gray-600 dark:text-gray-400" dir={isRTL ? 'rtl' : 'ltr'}>
            {isRTL 
              ? 'جميع الحقوق محفوظة لصالح المطور طارق محيسن والجامعة السورية الخاصة - كلية هندسة الذكاء الصنعي'
              : 'All rights reserved by Developer Tareq Mhysen and Syrian Private University - College of Artificial Intelligence Engineering'
            }
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-500 mt-2" dir={isRTL ? 'rtl' : 'ltr'}>
            © 2026
          </p>
        </div>
      </footer>
    </div>
  );
}
