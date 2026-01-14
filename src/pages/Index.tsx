import { motion, useScroll, useTransform, useInView, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardGlass, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useLanguageStore } from '@/stores/languageStore';
import { useThemeStore } from '@/stores/themeStore';
import { 
  Brain, BookOpen, Target, Trophy, MessageSquare, Network,
  Lightbulb, Shield, BarChart3, Briefcase, Sun, Moon, Globe,
  Star, Users, GraduationCap, CheckCircle2, ArrowRight, ArrowLeft,
  Sparkles, Zap, Monitor, LogIn, UserPlus, AlertTriangle,
  MessageCircle, TrendingUp, Calculator, FileText, Languages,
  Mail, CalendarDays, Heart, UserPlus as UserPlusIcon
} from 'lucide-react';
import { ParticlesBackground } from '@/components/ui/particles-background';
import { AnimatedBackground } from '@/components/ui/animated-background';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

// 10 Integrated Smart Systems - حسب الصورة - ألوان متناسقة مع توهج محسّن
// الصف الأول: المرشد الذكي، رسم المعرفة، محاكي القرارات، المسار المهني، الإنذار المبكر
// الصف الثاني: نمط التعلم، الإنجازات، سجل المواهب، التوصيات، دعم متعدد اللغات
const allFeatures = [
  // الصف الأول
  { icon: Brain, titleAr: 'المرشد الذكي', titleEn: 'AI Advisor', route: '/chat', color: 'from-violet-500 via-violet-400 to-purple-400', glowColor: 'violet' },
  { icon: Network, titleAr: 'رسم المعرفة', titleEn: 'Knowledge Graph', route: '/knowledge-graph', color: 'from-teal-500 via-teal-400 to-cyan-400', glowColor: 'teal' },
  { icon: BarChart3, titleAr: 'محاكي القرارات', titleEn: 'Decision Simulator', route: '/simulator', color: 'from-indigo-500 via-indigo-400 to-blue-400', glowColor: 'indigo' },
  { icon: Briefcase, titleAr: 'المسار المهني', titleEn: 'Career Path', route: '/career', color: 'from-purple-500 via-purple-400 to-pink-400', glowColor: 'purple' },
  { icon: Shield, titleAr: 'الإنذار المبكر', titleEn: 'Early Warning', route: '/admin', color: 'from-blue-500 via-blue-400 to-cyan-400', glowColor: 'blue' },
  // الصف الثاني
  { icon: Lightbulb, titleAr: 'نمط التعلم', titleEn: 'Learning Style', route: '/learning-style', color: 'from-rose-500 via-rose-400 to-pink-400', glowColor: 'rose' },
  { icon: Trophy, titleAr: 'الإنجازات', titleEn: 'Achievements', route: '/achievements', color: 'from-yellow-500 via-yellow-400 to-orange-400', glowColor: 'yellow' },
  { icon: BookOpen, titleAr: 'سجل المواهب', titleEn: 'Talent Ledger', route: '/talent-ledger', color: 'from-amber-500 via-amber-400 to-orange-400', glowColor: 'amber' },
  { icon: Target, titleAr: 'التوصيات', titleEn: 'Recommendations', route: '/career', color: 'from-emerald-500 via-emerald-400 to-teal-400', glowColor: 'emerald' },
  { icon: MessageSquare, titleAr: 'دعم متعدد اللغات', titleEn: 'Multilingual', route: null, color: 'from-sky-500 via-sky-400 to-blue-400', glowColor: 'sky' },
];

const steps = [
  { num: 1, color: 'from-blue-500 to-cyan-500' },
  { num: 2, color: 'from-emerald-500 to-teal-500' },
  { num: 3, color: 'from-amber-500 to-orange-500' },
  { num: 4, color: 'from-purple-500 to-pink-500' },
];

const getStudentFeatures = (isRTL: boolean) => [
  {
    icon: MessageCircle,
    title: isRTL ? 'المحادثة الذكية' : 'Smart Chat',
    description: isRTL ? 'استشارات أكاديمية ذكية' : 'Intelligent academic consultations',
    route: '/chat',
    color: 'from-blue-500 to-cyan-500',
  },
  {
    icon: TrendingUp,
    title: isRTL ? 'التقدم الأكاديمي' : 'Academic Progress',
    description: isRTL ? 'تتبع تقدمك الأكاديمي' : 'Track your academic progress',
    route: '/dashboard',
    color: 'from-green-500 to-emerald-500',
  },
  {
    icon: Trophy,
    title: isRTL ? 'الإنجازات' : 'Achievements',
    description: isRTL ? 'احصل على إنجازاتك' : 'Get your achievements',
    route: '/achievements',
    color: 'from-yellow-500 to-orange-500',
  },
  {
    icon: Briefcase,
    title: isRTL ? 'المسار المهني' : 'Career Path',
    description: isRTL ? 'اكتشف مسارك المهني' : 'Discover your career path',
    route: '/career',
    color: 'from-purple-500 to-pink-500',
  },
  {
    icon: Calculator,
    title: isRTL ? 'محاكي القرارات' : 'Decision Simulator',
    description: isRTL ? 'محاكاة القرارات الأكاديمية' : 'Simulate academic decisions',
    route: '/simulator',
    color: 'from-indigo-500 to-blue-500',
  },
  {
    icon: Brain,
    title: isRTL ? 'نمط التعلم' : 'Learning Style',
    description: isRTL ? 'اكتشف نمط تعلمك' : 'Discover your learning style',
    route: '/learning-style',
    color: 'from-red-500 to-rose-500',
  },
  {
    icon: FileText,
    title: isRTL ? 'سجل المواهب' : 'Talent Ledger',
    description: isRTL ? 'سجل مواهبك وإنجازاتك' : 'Record your talents and achievements',
    route: '/talent-ledger',
    color: 'from-teal-500 to-cyan-500',
  },
  {
    icon: BookOpen,
    title: isRTL ? 'بصمة المقرر' : 'Course Fingerprint',
    description: isRTL ? 'تحليل المقررات الدراسية' : 'Course analysis',
    route: '/courses',
    color: 'from-violet-500 to-purple-500',
  },
  {
    icon: Zap,
    title: isRTL ? 'استكشاف المهارات' : 'Skills Explorer',
    description: isRTL ? 'اكتشف مهاراتك وقدراتك' : 'Discover your skills and abilities',
    route: '/skills',
    color: 'from-cyan-500 to-blue-500',
  },
  {
    icon: Mail,
    title: isRTL ? 'الرسائل' : 'Messages',
    description: isRTL ? 'تواصل مع المرشدين والطلاب' : 'Communicate with advisors and students',
    route: '/messages',
    color: 'from-pink-500 to-rose-500',
  },
  {
    icon: CalendarDays,
    title: isRTL ? 'المواعيد النهائية' : 'Deadlines',
    description: isRTL ? 'إدارة مواعيدك ومهامك' : 'Manage your deadlines and tasks',
    route: '/deadlines',
    color: 'from-orange-500 to-red-500',
  },
  {
    icon: UserPlusIcon,
    title: isRTL ? 'مطابقة الأقران' : 'Peer Matching',
    description: isRTL ? 'ابحث عن شركاء الدراسة' : 'Find study partners',
    route: '/peer-matching',
    color: 'from-indigo-500 to-purple-500',
  },
  {
    icon: Heart,
    title: isRTL ? 'فحص الصحة' : 'Wellness Check',
    description: isRTL ? 'متابعة صحتك النفسية' : 'Monitor your mental health',
    route: '/wellness',
    color: 'from-red-500 to-pink-500',
  },
  {
    icon: BarChart3,
    title: isRTL ? 'التحليلات' : 'Analytics',
    description: isRTL ? 'تحليل أدائك الأكاديمي' : 'Analyze your academic performance',
    route: '/analytics',
    color: 'from-blue-500 to-indigo-500',
  },
  {
    icon: FileText,
    title: isRTL ? 'السجل الأكاديمي' : 'Academic Record',
    description: isRTL ? 'عرض سجلك الأكاديمي الكامل' : 'View your complete academic record',
    route: '/academic-record',
    color: 'from-slate-500 to-gray-500',
  },
];

const getAdminFeatures = (isRTL: boolean) => [
  {
    icon: MessageCircle,
    title: isRTL ? 'المحادثة الذكية' : 'Smart Chat',
    description: isRTL ? 'استشارات أكاديمية ذكية' : 'Intelligent academic consultations',
    route: '/chat',
    color: 'from-blue-500 to-cyan-500',
  },
  {
    icon: Shield,
    title: isRTL ? 'لوحة التحكم' : 'Admin Dashboard',
    description: isRTL ? 'إدارة النظام' : 'System management',
    route: '/admin',
    color: 'from-indigo-500 to-purple-500',
  },
  {
    icon: AlertTriangle,
    title: isRTL ? 'الإنذار المبكر' : 'Early Warning',
    description: isRTL ? 'نظام الإنذار المبكر' : 'Early warning system',
    route: '/admin',
    color: 'from-red-500 to-orange-500',
  },
];

// Service Card Component
interface ServiceCardProps {
  feature: {
    icon: React.ComponentType<{ className?: string }>;
    title: string;
    description: string;
    route: string;
    color: string;
  };
  index: number;
  onNavigate: (route: string) => void;
}

const ServiceCard: React.FC<ServiceCardProps> = ({ feature, index, onNavigate }) => {
  const { language } = useLanguageStore();
  const isRTL = language === 'ar';
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;
  const cardRef = useRef(null);
  const cardInView = useInView(cardRef, { once: true, amount: 0.2 });
  const Icon = feature.icon;

  return (
    <motion.div
      ref={cardRef}
      initial={{ opacity: 0, y: 30, scale: 0.9 }}
      animate={cardInView ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 30, scale: 0.9 }}
      transition={{ 
        duration: 0.5, 
        delay: index * 0.1,
        ease: [0.4, 0, 0.2, 1],
      }}
    >
      <motion.div
        whileHover={{ scale: 1.02, y: -8 }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        className="relative group"
      >
        <Card
          className="h-full cursor-pointer relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:shadow-indigo-500/10 dark:hover:shadow-cyan-500/10 hover:border-indigo-500/30 dark:hover:border-cyan-500/30 transition-all duration-300"
          onClick={() => onNavigate(feature.route)}
        >
          {/* Animated Background Gradient - Glows on hover with feature color */}
          <div className={`absolute inset-0 bg-gradient-to-br ${feature.color} opacity-0 group-hover:opacity-10 dark:group-hover:opacity-15 transition-opacity duration-300`} />

          {/* Glowing Border Effect - Enhanced with feature color */}
          <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
            <div className={`absolute inset-0 rounded-lg bg-gradient-to-r ${feature.color} blur-xl opacity-30`} />
          </div>
          
          <div className="relative p-6 z-10">
            <motion.div
              whileHover={{ scale: 1.15, rotate: 8 }}
              transition={{ type: 'spring', stiffness: 400, damping: 10 }}
              className={`relative w-16 h-16 rounded-xl bg-gradient-to-br ${feature.color} flex items-center justify-center mb-5 shadow-xl group-hover:shadow-2xl transition-shadow duration-300`}
            >
              <Icon className="w-8 h-8 text-white" />
            </motion.div>
            
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">
              {feature.title}
            </h3>
            <p className="text-sm text-gray-700 dark:text-white mb-5 leading-relaxed min-h-[40px]">
              {feature.description}
            </p>
          </div>
        </Card>
      </motion.div>
    </motion.div>
  );
};

export default function Index() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { language, setLanguage } = useLanguageStore();
  const { theme, toggleTheme } = useThemeStore();
  const isRTL = language === 'ar';
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;
  
  // Parallax refs
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"]
  });
  
  const heroY = useTransform(scrollYProgress, [0, 1], [0, 200]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.5], [1, 0]);

  const [activeZone, setActiveZone] = useState<'student' | 'admin'>('student');
  
  // Get features based on active zone
  const features = activeZone === 'student' ? getStudentFeatures(isRTL) : getAdminFeatures(isRTL);
  
  // Refs for scroll animations
  const featuresRef = useRef(null);
  const howItWorksRef = useRef(null);
  const userTypesRef = useRef(null);
  const servicesRef = useRef(null);
  
  const featuresInView = useInView(featuresRef, { once: true, amount: 0.3 });
  const howItWorksInView = useInView(howItWorksRef, { once: true, amount: 0.3 });
  const userTypesInView = useInView(userTypesRef, { once: true, amount: 0.3 });
  const servicesInView = useInView(servicesRef, { once: true, amount: 0.3 });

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
      {/* Header with Theme and Language Toggles */}
      <header className="sticky top-0 z-50 w-full border-b border-gray-200/50 dark:border-white/20 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 dark:from-cyan-400 dark:via-purple-400 shadow-lg shadow-indigo-500/20 dark:shadow-cyan-500/20">
              <GraduationCap className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-xl md:text-2xl font-bold bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent">
              IntelliPath
            </h1>
          </div>

          <div className="flex items-center gap-2">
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
                  <p>{language === 'ar' ? t('auth.switchToEnglish', { ns: 'translation' }) : t('auth.switchToArabic', { ns: 'translation' })}</p>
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
                  <p>{theme === 'light' ? t('auth.switchToDark', { ns: 'translation' }) : t('auth.switchToLight', { ns: 'translation' })}</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        {/* Hero Section with Parallax */}
        <section ref={heroRef} className="relative min-h-[60vh] sm:min-h-[70vh] flex items-center justify-center overflow-hidden mb-12 sm:mb-16">
          {/* Particles Background */}
          <div className="absolute inset-0">
            <ParticlesBackground particleCount={80} />
          </div>
          
          {/* Parallax Content */}
          <motion.div 
            style={{ y: heroY, opacity: heroOpacity }}
            className="max-w-7xl mx-auto px-4 relative z-10 text-center"
          >
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
            >
              <div className="flex items-center justify-center gap-3 mb-6">
                <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-bold leading-tight text-gray-900 dark:text-white">
                  {isRTL ? 'المرشد الأكاديمي' : 'The Academic Guide'}{' '}
                  <span className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent">
                    {isRTL ? 'الذكي' : 'Intelligent'}
                  </span>
                </h1>
                <motion.div
                  initial={{ opacity: 0, scale: 0, rotate: -15 }}
                  animate={{ opacity: 1, scale: 1, rotate: -8 }}
                  transition={{ delay: 0.3, duration: 0.6, type: 'spring', stiffness: 200 }}
                  className="relative"
                >
                  <div className="w-12 h-12 sm:w-14 sm:h-14 md:w-16 md:h-16 lg:w-20 lg:h-20 rounded-xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-400 dark:via-purple-400 dark:to-pink-400 shadow-lg shadow-indigo-500/30 dark:shadow-cyan-500/30 flex items-center justify-center">
                    <GraduationCap className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 lg:w-10 lg:h-10 text-white" />
                  </div>
                </motion.div>
              </div>
              
              <p className="mx-auto mb-12 max-w-2xl text-sm sm:text-base md:text-lg text-gray-600 dark:text-gray-300 px-4">
                {isRTL 
                  ? 'نظام إرشاد أكاديمي ذكي لطلاب الهندسة في الجامعة السورية الخاصة'
                  : 'Intelligent academic guidance system for engineering students at Syrian Private University'
                }
              </p>
            </motion.div>
          </motion.div>
        </section>
        
        {/* Auth Buttons */}
        <div className="flex flex-col items-center gap-6 mb-16">
          <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center items-center w-full px-4">
            <button 
              onClick={() => navigate('/auth')} 
              className="flex items-center justify-center gap-2 px-6 py-3 w-full sm:w-auto rounded-lg bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-500 dark:via-purple-500 dark:to-pink-500 hover:opacity-90 text-white font-medium shadow-lg transition-all z-50 text-sm sm:text-base"
            >
              <UserPlus className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>{isRTL ? 'إنشاء حساب' : 'Create Account'}</span>
            </button>
            <button 
              onClick={() => navigate('/auth')} 
              className="flex items-center justify-center gap-2 px-6 py-3 w-full sm:w-auto rounded-lg border-2 border-indigo-500/70 dark:border-purple-400/70 text-indigo-600 dark:text-purple-300 hover:bg-indigo-50 dark:hover:bg-purple-500/10 bg-white/80 dark:bg-slate-800/80 font-medium shadow-lg transition-all z-50 text-sm sm:text-base"
            >
              <LogIn className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>{isRTL ? 'تسجيل الدخول' : 'Login'}</span>
            </button>
          </div>
          
          {/* Scroll Indicator */}
          <motion.div
            animate={{ y: [0, 10, 0] }}
            transition={{ duration: 2, repeat: Infinity }}
          >
            <div className="w-6 h-10 rounded-full border-2 border-gray-400/30 dark:border-white/30 flex items-start justify-center p-2">
              <motion.div
                className="w-1.5 h-1.5 rounded-full bg-indigo-400 dark:bg-cyan-400"
                animate={{ y: [0, 16, 0] }}
                transition={{ duration: 2, repeat: Infinity }}
              />
            </div>
          </motion.div>
        </div>

        {/* Features Section with Animated Cards */}
        <motion.div
          ref={featuresRef}
          initial={{ opacity: 0, y: 30 }}
          animate={featuresInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
          transition={{ duration: 0.6, delay: 0.1, ease: 'easeOut' }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 md:gap-8 mb-12 sm:mb-16 relative px-4 sm:px-0"
        >
          {/* Security Card */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={featuresInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            whileHover={{ scale: 1.02, y: -8 }}
            className="group"
          >
            <Card className="h-full relative overflow-hidden bg-white/90 dark:bg-slate-800/85 backdrop-blur-md border border-gray-200/50 dark:border-white/30 shadow-xl hover:shadow-2xl hover:border-blue-500/50 dark:hover:border-cyan-500/50 transition-all duration-500">
              {/* Animated Background Gradient - Glows on hover with blue color */}
              <div className="absolute inset-0 bg-gradient-to-br from-blue-500/0 to-cyan-500/0 group-hover:from-blue-500/20 group-hover:to-cyan-500/20 dark:group-hover:from-blue-500/30 dark:group-hover:to-cyan-500/30 transition-opacity duration-300" />
              {/* Glowing Border Effect - Enhanced with blue color */}
              <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-blue-500 to-cyan-500 blur-xl opacity-40" />
              </div>
              <CardHeader className="relative z-10">
                <motion.div
                  className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center mb-6 shadow-lg group-hover:shadow-2xl group-hover:shadow-blue-500/50 dark:group-hover:shadow-cyan-500/50 transition-all duration-300"
                  whileHover={{ rotate: 10, scale: 1.1 }}
                  animate={{ 
                    boxShadow: ['0 0 20px rgba(59, 130, 246, 0.3)', '0 0 40px rgba(59, 130, 246, 0.5)', '0 0 20px rgba(59, 130, 246, 0.3)']
                  }}
                  transition={{ duration: 2, repeat: Infinity }}
                >
                  <Shield className="w-8 h-8 text-white" />
                </motion.div>
                <CardTitle className="text-xl text-gray-900 dark:text-white mb-2">
                  {isRTL ? 'أمان عالي' : 'High Security'}
                </CardTitle>
                <CardDescription className="text-gray-700 dark:text-white">
                  {isRTL ? 'حماية بياناتك الأكاديمية' : 'Protect your academic data'}
                </CardDescription>
              </CardHeader>
              <CardContent className="relative z-10">
                <p className="text-gray-700 dark:text-white">
                  {isRTL 
                    ? 'نظام حماية متقدم لضمان أمان بياناتك الأكاديمية'
                    : 'Advanced security system to ensure the safety of your academic data'
                  }
                </p>
              </CardContent>
            </Card>
          </motion.div>

          {/* Verification Card */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={featuresInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            whileHover={{ scale: 1.02, y: -8 }}
            className="group"
          >
            <Card className="h-full relative overflow-hidden bg-white/90 dark:bg-slate-800/85 backdrop-blur-md border border-gray-200/50 dark:border-white/30 shadow-xl hover:shadow-2xl hover:border-green-500/50 dark:hover:border-emerald-500/50 transition-all duration-500">
              {/* Animated Background Gradient - Glows on hover with green color */}
              <div className="absolute inset-0 bg-gradient-to-br from-green-500/0 to-emerald-500/0 group-hover:from-green-500/20 group-hover:to-emerald-500/20 dark:group-hover:from-green-500/30 dark:group-hover:to-emerald-500/30 transition-opacity duration-300" />
              {/* Glowing Border Effect - Enhanced with green color */}
              <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-green-500 to-emerald-500 blur-xl opacity-40" />
              </div>
              <CardHeader className="relative z-10">
                <motion.div
                  className="w-16 h-16 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center mb-6 shadow-lg group-hover:shadow-2xl group-hover:shadow-green-500/50 dark:group-hover:shadow-emerald-500/50 transition-all duration-300"
                  whileHover={{ rotate: 10, scale: 1.1 }}
                  animate={{ 
                    boxShadow: ['0 0 20px rgba(34, 197, 94, 0.3)', '0 0 40px rgba(34, 197, 94, 0.5)', '0 0 20px rgba(34, 197, 94, 0.3)']
                  }}
                  transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
                >
                  <CheckCircle2 className="w-8 h-8 text-white" />
                </motion.div>
                <CardTitle className="text-xl text-gray-900 dark:text-white mb-2">
                  {isRTL ? 'تحقق فوري' : 'Instant Verification'}
                </CardTitle>
                <CardDescription className="text-gray-700 dark:text-white">
                  {isRTL ? 'التحقق من هويتك بسرعة' : 'Verify your identity quickly'}
                </CardDescription>
              </CardHeader>
              <CardContent className="relative z-10">
                <p className="text-gray-700 dark:text-white">
                  {isRTL 
                    ? 'نظام تحقق سريع وآمن للوصول إلى خدماتك'
                    : 'Fast and secure verification system to access your services'
                  }
                </p>
              </CardContent>
            </Card>
          </motion.div>

          {/* AI Card */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={featuresInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            whileHover={{ scale: 1.02, y: -8 }}
            className="group"
          >
            <Card className="h-full relative overflow-hidden bg-white/90 dark:bg-slate-800/85 backdrop-blur-md border border-gray-200/50 dark:border-white/30 shadow-xl hover:shadow-2xl hover:border-purple-500/50 dark:hover:border-pink-500/50 transition-all duration-500">
              {/* Animated Background Gradient - Glows on hover with purple color */}
              <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/0 to-purple-500/0 group-hover:from-indigo-500/20 group-hover:to-purple-500/20 dark:group-hover:from-indigo-500/30 dark:group-hover:to-purple-500/30 transition-opacity duration-300" />
              {/* Glowing Border Effect - Enhanced with purple color */}
              <div className="absolute inset-0 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-40" />
              </div>
              <CardHeader className="relative z-10">
                <motion.div
                  className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center mb-6 shadow-lg group-hover:shadow-2xl group-hover:shadow-purple-500/50 dark:group-hover:shadow-pink-500/50 transition-all duration-300"
                  whileHover={{ rotate: 10, scale: 1.1 }}
                  animate={{ 
                    boxShadow: ['0 0 20px rgba(99, 102, 241, 0.3)', '0 0 40px rgba(99, 102, 241, 0.5)', '0 0 20px rgba(99, 102, 241, 0.3)'],
                    rotate: [0, 5, -5, 0]
                  }}
                  transition={{ duration: 2, repeat: Infinity, delay: 1 }}
                >
                  <Sparkles className="w-8 h-8 text-white" />
                </motion.div>
                <CardTitle className="text-xl text-gray-900 dark:text-white mb-2">
                  {isRTL ? 'مدعوم بالذكاء الاصطناعي' : 'AI Powered'}
                </CardTitle>
                <CardDescription className="text-gray-700 dark:text-white">
                  {isRTL ? 'استشارات ذكية ومخصصة' : 'Smart and personalized consultations'}
                </CardDescription>
              </CardHeader>
              <CardContent className="relative z-10">
                <p className="text-gray-700 dark:text-white">
                  {isRTL 
                    ? 'نظام ذكي يوفر استشارات مخصصة بناءً على احتياجاتك'
                    : 'Intelligent system that provides personalized consultations based on your needs'
                  }
                </p>
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>

        {/* How It Works Section with Enhanced Animation */}
        <motion.div
          ref={howItWorksRef}
          initial={{ opacity: 0, y: 30 }}
          animate={howItWorksInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
          transition={{ duration: 0.6, delay: 0.2, ease: 'easeOut' }}
          className="relative mb-12 sm:mb-16 overflow-hidden rounded-2xl sm:rounded-3xl mx-4 sm:mx-0"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-primary-500/10 via-secondary-500/10 to-primary-500/10 dark:from-primary-900/30 dark:via-secondary-900/30 dark:to-primary-900/30" />
          
          <div className="relative bg-white/90 dark:bg-slate-800/85 backdrop-blur-md p-6 sm:p-8 md:p-10 border border-gray-200/50 dark:border-white/30 shadow-2xl rounded-2xl sm:rounded-3xl">
            <motion.h3
              className="text-2xl sm:text-3xl font-bold mb-6 sm:mb-8 md:mb-10 text-center text-gray-900 dark:text-white px-4"
              initial={{ opacity: 0, y: -20 }}
              animate={howItWorksInView ? { opacity: 1, y: 0 } : { opacity: 0, y: -20 }}
              transition={{ duration: 0.5, delay: 0.3 }}
            >
              {isRTL ? 'كيف يعمل النظام؟' : 'How It Works?'}
            </motion.h3>
            
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 md:gap-8">
              {steps.map((step, index) => {
                const colors = [
                  { from: 'from-blue-500', to: 'to-cyan-500', shadow: 'rgba(59, 130, 246, 0.5)' },
                  { from: 'from-violet-500', to: 'to-purple-500', shadow: 'rgba(139, 92, 246, 0.5)' },
                  { from: 'from-emerald-500', to: 'to-teal-500', shadow: 'rgba(16, 185, 129, 0.5)' },
                  { from: 'from-orange-500', to: 'to-amber-500', shadow: 'rgba(249, 115, 22, 0.5)' },
                ];
                const color = colors[index] ?? { from: 'from-blue-500', to: 'to-cyan-500', shadow: 'rgba(59, 130, 246, 0.5)' };
                
                return (
                  <motion.div
                    key={step.num}
                    className="text-center group"
                    initial={{ opacity: 0, y: 30 }}
                    animate={howItWorksInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
                    transition={{ duration: 0.5, delay: 0.2 + index * 0.1 }}
                    whileHover={{ y: -8, scale: 1.02 }}
                  >
                    <motion.div
                      className="relative mx-auto mb-4"
                      whileHover={{ scale: 1.1 }}
                    >
                      <motion.div
                        className={`w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-gradient-to-br ${color.from} ${color.to} flex items-center justify-center mx-auto shadow-xl`}
                        animate={{
                          boxShadow: [
                            `0 4px 20px ${color.shadow}`,
                            `0 8px 40px ${color.shadow}`,
                            `0 4px 20px ${color.shadow}`
                          ]
                        }}
                        transition={{ duration: 2, repeat: Infinity, delay: index * 0.3 }}
                      >
                        <span className="text-2xl md:text-3xl font-bold text-white">{step.num}</span>
                      </motion.div>
                    </motion.div>
                    <h4 className="font-semibold mb-2 text-lg text-gray-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-cyan-400 transition-colors">
                      {step.num === 1 && (isRTL ? 'التسجيل' : 'Registration')}
                      {step.num === 2 && (isRTL ? 'التحقق' : 'Verification')}
                      {step.num === 3 && (isRTL ? 'الإنشاء' : 'Creation')}
                      {step.num === 4 && (isRTL ? 'البدء' : 'Get Started')}
                    </h4>
                    <p className="text-sm text-gray-700 dark:text-white leading-relaxed">
                      {step.num === 1 && (isRTL ? 'أدخل بيانات حسابك الجامعي والبريد الإلكتروني' : 'Enter your university account and email')}
                      {step.num === 2 && (isRTL ? 'سيتم التحقق من بيانات حسابك تلقائياً' : 'Your account will be automatically verified')}
                      {step.num === 3 && (isRTL ? 'سيتم إنشاء حسابك تلقائياً بعد التحقق الناجح' : 'Your account will be created automatically after successful verification')}
                      {step.num === 4 && (isRTL ? 'يمكنك الآن تسجيل الدخول واستخدام جميع الخدمات' : 'You can now login and use all services')}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </motion.div>

      {/* All Features Section */}
      <section className="py-20 relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              className="inline-flex items-center gap-2 mb-4 px-4 py-2 rounded-full bg-primary/10 dark:bg-primary/20 border border-primary/20 dark:border-primary/30"
            >
              <Sparkles className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium text-primary">{isRTL ? 'مميزات النظام' : 'System Features'}</span>
            </motion.div>
            
            <h2 className="text-3xl md:text-4xl font-bold mb-4 text-gray-900 dark:text-white">
              {isRTL ? '10 أنظمة ذكية متكاملة' : '10 Integrated Smart Systems'}
            </h2>
            <p className="text-gray-600 dark:text-gray-300 max-w-2xl mx-auto text-lg">
              {isRTL 
                ? 'كل ما تحتاجه لتحقيق النجاح الأكاديمي والمهني في مكان واحد'
                : 'Everything you need to achieve academic and professional success in one place'
              }
            </p>
          </motion.div>

          <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
            {allFeatures.map((feature, i) => {
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.05 }}
                  whileHover={{ y: -5, scale: 1.05 }}
                  className="group"
                >
                  <Card 
                    className={`text-center p-5 relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-gray-300 dark:hover:border-white/50 transition-all duration-300 group/card ${feature.route ? 'cursor-pointer' : 'cursor-default'}`}
                    onClick={() => feature.route && navigate(feature.route)}
                  >
                    {/* Animated Background Gradient - Glows on hover with feature color */}
                    <div className={`absolute inset-0 bg-gradient-to-br ${feature.color} opacity-0 group-hover/card:opacity-10 dark:group-hover/card:opacity-15 transition-opacity duration-300`} />

                    {/* Glowing Border Effect - Enhanced with feature color */}
                    <div className="absolute inset-0 rounded-lg opacity-0 group-hover/card:opacity-100 transition-opacity duration-300">
                      <div className={`absolute inset-0 rounded-lg bg-gradient-to-r ${feature.color} blur-xl opacity-30 dark:opacity-40`} />
                    </div>
                    
                    {/* Outer glow effect - Stronger */}
                    <div className="absolute -inset-2 rounded-lg opacity-0 group-hover/card:opacity-100 transition-opacity duration-500">
                      <div className={`absolute inset-0 rounded-lg bg-gradient-to-r ${feature.color} blur-3xl opacity-50 dark:opacity-60 animate-pulse`} />
                    </div>
                    
                    {/* Middle glow effect */}
                    <div className="absolute -inset-1 rounded-lg opacity-0 group-hover/card:opacity-100 transition-opacity duration-500">
                      <div className={`absolute inset-0 rounded-lg bg-gradient-to-r ${feature.color} blur-2xl opacity-40 dark:opacity-50`} />
                    </div>
                    
                    {/* Inner glow effect */}
                    <div className="absolute inset-0 rounded-lg opacity-0 group-hover/card:opacity-100 transition-opacity duration-500">
                      <div className={`absolute inset-0 rounded-lg bg-gradient-to-r ${feature.color} blur-xl opacity-25 dark:opacity-35`} />
                    </div>
                    
                    <CardContent className="p-0 relative z-10">
                      <motion.div 
                        className={`w-14 h-14 rounded-xl bg-gradient-to-br ${feature.color} flex items-center justify-center mx-auto mb-4 shadow-lg group-hover/card:shadow-2xl transition-all duration-300 relative group/icon`}
                        whileHover={{ scale: 1.15, rotate: 8 }}
                      >
                        {/* Icon outer glow effect */}
                        <div className={`absolute -inset-2 rounded-xl bg-gradient-to-br ${feature.color} blur-xl opacity-0 group-hover/card:opacity-70 transition-opacity duration-500`} />
                        
                        {/* Icon inner glow effect */}
                        <div className={`absolute inset-0 rounded-xl bg-gradient-to-br ${feature.color} blur-md opacity-0 group-hover/card:opacity-80 transition-opacity duration-500`} />
                        
                        <feature.icon className="h-7 w-7 text-white relative z-10 drop-shadow-2xl filter brightness-110" />
                      </motion.div>
                      <p className="text-sm font-semibold text-gray-900 dark:text-white group-hover/card:text-gray-800 dark:group-hover/card:text-gray-100 transition-colors duration-300">{isRTL ? feature.titleAr : feature.titleEn}</p>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Quick Services Section with Animated Background */}
        <motion.div
          ref={servicesRef}
          initial={{ opacity: 0, y: 30 }}
          animate={servicesInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
          transition={{ duration: 0.6, delay: 0.1, ease: 'easeOut' }}
          className="mb-12 sm:mb-16 relative px-4 sm:px-0"
        >
          {/* Animated Background with Particles */}
          <div className="absolute inset-0 -z-10 overflow-hidden rounded-3xl">
            {/* Gradient Orbs - Continuous Animation */}
            <motion.div
              className="absolute top-0 left-1/4 w-96 h-96 bg-primary-400/20 dark:bg-primary-500/10 rounded-full blur-3xl"
              animate={{
                x: [0, 50, 0],
                y: [0, 30, 0],
                scale: [1, 1.2, 1],
              }}
              transition={{
                duration: 8,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            />
            <motion.div
              className="absolute bottom-0 right-1/4 w-96 h-96 bg-secondary-400/20 dark:bg-secondary-500/10 rounded-full blur-3xl"
              animate={{
                x: [0, -50, 0],
                y: [0, -30, 0],
                scale: [1, 1.2, 1],
              }}
              transition={{
                duration: 10,
                repeat: Infinity,
                ease: "easeInOut",
                delay: 1,
              }}
            />
            <motion.div
              className="absolute top-1/2 left-1/2 w-72 h-72 bg-indigo-400/15 dark:bg-indigo-500/8 rounded-full blur-3xl"
              animate={{
                x: [0, 40, -40, 0],
                y: [0, -40, 40, 0],
                scale: [1, 1.3, 0.9, 1],
              }}
              transition={{
                duration: 12,
                repeat: Infinity,
                ease: "easeInOut",
                delay: 2,
              }}
            />
          </div>

          {/* Section Title with Glow Effect */}
          <motion.h2
            className="text-2xl sm:text-3xl md:text-4xl font-bold text-center mb-8 sm:mb-12 text-gray-900 dark:text-white relative px-4"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={servicesInView ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <span className="relative inline-block">
              {isRTL ? 'الخدمات السريعة' : 'Quick Services'}
              {/* Glow Effect */}
              <motion.span
                className="absolute inset-0 blur-2xl bg-primary-500/30 dark:bg-primary-400/20"
                animate={{
                  opacity: [0.3, 0.6, 0.3],
                }}
                transition={{
                  duration: 3,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
              />
            </span>
          </motion.h2>

          {/* Enhanced Tab System with Smooth Transitions */}
          <div className="flex justify-center mb-6 sm:mb-10 px-4">
            <motion.div
              className="inline-flex rounded-xl bg-white/90 dark:bg-slate-800/90 backdrop-blur-md p-1.5 border border-gray-200/50 dark:border-white/30 shadow-2xl relative overflow-hidden"
              initial={{ opacity: 0, y: -10 }}
              animate={servicesInView ? { opacity: 1, y: 0 } : { opacity: 0, y: -10 }}
              transition={{ duration: 0.5, delay: 0.3 }}
            >
              {/* Animated Background Glow */}
              <motion.div
                className="absolute inset-0 bg-gradient-to-r from-primary-500/20 via-secondary-500/20 to-primary-500/20"
                animate={{
                  backgroundPosition: ['0% 50%', '100% 50%', '0% 50%'],
                }}
                transition={{
                  duration: 5,
                  repeat: Infinity,
                  ease: "linear",
                }}
                style={{
                  backgroundSize: '200% 100%',
                }}
              />
              
              <div className="relative flex gap-1">
                <motion.button
                  onClick={() => setActiveZone('student')}
                  className={`relative px-8 py-3 rounded-lg font-semibold transition-all duration-300 z-10 ${
                    activeZone === 'student'
                      ? 'text-white'
                      : 'text-gray-700 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-cyan-400'
                  }`}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  {activeZone === 'student' && (
                    <motion.div
                      className="absolute inset-0 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-500 dark:via-purple-500 dark:to-pink-500 rounded-lg shadow-lg"
                      layoutId="activeTab"
                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    />
                  )}
                  <span className="relative z-10">{isRTL ? 'منطقة الطلاب' : 'Student Zone'}</span>
                </motion.button>
                
                <motion.button
                  onClick={() => setActiveZone('admin')}
                  className={`relative px-8 py-3 rounded-lg font-semibold transition-all duration-300 z-10 ${
                    activeZone === 'admin'
                      ? 'text-white'
                      : 'text-gray-700 dark:text-gray-300 hover:text-indigo-600 dark:hover:text-cyan-400'
                  }`}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  {activeZone === 'admin' && (
                    <motion.div
                      className="absolute inset-0 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-500 dark:via-purple-500 dark:to-pink-500 rounded-lg shadow-lg"
                      layoutId="activeTab"
                      transition={{ type: "spring", stiffness: 500, damping: 30 }}
                    />
                  )}
                  <span className="relative z-10">{isRTL ? 'منطقة الإدارة' : 'Admin Zone'}</span>
                </motion.button>
              </div>
            </motion.div>
          </div>

          {/* Services Grid */}
          <AnimatePresence mode="wait">
            <motion.div
              key={activeZone}
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -20, scale: 0.95 }}
              transition={{ 
                duration: 0.4,
                ease: [0.4, 0, 0.2, 1],
              }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 relative"
            >
              {features.map((feature, index) => (
                <ServiceCard
                  key={`${activeZone}-${feature.route}`}
                  feature={feature}
                  index={index}
                  onNavigate={navigate}
                />
              ))}
            </motion.div>
          </AnimatePresence>
        </motion.div>

        {/* User Types Section with Enhanced Animation */}
        <motion.div
          ref={userTypesRef}
          initial={{ opacity: 0, y: 30 }}
          animate={userTypesInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
          transition={{ duration: 0.6, delay: 0.3, ease: 'easeOut' }}
          className="mb-12 sm:mb-16 px-4 sm:px-0"
        >
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-8 sm:mb-12"
          >
            <h2 className="text-2xl sm:text-3xl font-bold mb-4 text-gray-900 dark:text-white">
              {isRTL ? 'لمن هذا النظام؟' : 'Who is this system for?'}
            </h2>
          </motion.div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
          {/* Students Card */}
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={userTypesInView ? { opacity: 1, x: 0 } : { opacity: 0, x: -50 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            whileHover={{ scale: 1.02, y: -5 }}
            className="group"
          >
            <Card className="h-full relative overflow-hidden bg-white/90 dark:bg-slate-800/85 backdrop-blur-md border border-gray-200/50 dark:border-white/30 shadow-xl hover:shadow-2xl hover:border-gray-300 dark:hover:border-white/50 transition-all duration-500">
              {/* Animated Gradient Background */}
              <motion.div
                className="absolute inset-0 bg-gradient-to-br from-green-500/0 via-emerald-500/15 to-teal-500/0"
                animate={{
                  background: [
                    'linear-gradient(135deg, rgba(34, 197, 94, 0.15) 0%, transparent 50%, rgba(20, 184, 166, 0.15) 100%)',
                    'linear-gradient(135deg, rgba(20, 184, 166, 0.15) 0%, transparent 50%, rgba(34, 197, 94, 0.15) 100%)',
                    'linear-gradient(135deg, rgba(34, 197, 94, 0.15) 0%, transparent 50%, rgba(20, 184, 166, 0.15) 100%)',
                  ]
                }}
                transition={{ duration: 5, repeat: Infinity }}
              />
              <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                <div className="absolute inset-0 bg-gradient-to-r from-green-500/30 to-emerald-500/30 blur-2xl" />
              </div>
              
              <CardHeader className="relative">
                <motion.div
                  className="w-14 h-14 rounded-2xl bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center mb-6 shadow-lg"
                  animate={{
                    boxShadow: ['0 0 20px rgba(34, 197, 94, 0.3)', '0 0 40px rgba(34, 197, 94, 0.5)', '0 0 20px rgba(34, 197, 94, 0.3)']
                  }}
                  transition={{ duration: 2, repeat: Infinity }}
                  whileHover={{ rotate: 10, scale: 1.1 }}
                >
                  <Users className="w-7 h-7 text-white" />
                </motion.div>
                <CardTitle className="text-xl text-gray-900 dark:text-white mb-2">{isRTL ? 'للطلاب' : 'For Students'}</CardTitle>
                <CardDescription className="text-gray-700 dark:text-white">{isRTL ? 'اكتشف إمكاناتك الأكاديمية مع دعم ذكي' : 'Discover your academic potential with smart support'}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 relative">
                <ul className="space-y-3 text-gray-800 dark:text-white">
                  {[
                    isRTL ? 'تتبع تقدمك الأكاديمي' : 'Track your academic progress',
                    isRTL ? 'توصيات مقررات مخصصة' : 'Personalized course recommendations',
                    isRTL ? 'تخطيط المسار المهني' : 'Career path planning',
                    isRTL ? 'إنجازات ومكافآت تحفيزية' : 'Achievements and motivational rewards',
                  ].map((benefit, i) => (
                    <motion.li
                      key={i}
                      className="flex items-center gap-3"
                      initial={{ opacity: 0, x: -20 }}
                      animate={userTypesInView ? { opacity: 1, x: 0 } : { opacity: 0, x: -20 }}
                      transition={{ duration: 0.3, delay: 0.5 + i * 0.1 }}
                    >
                      <motion.div
                        whileHover={{ scale: 1.2, rotate: 360 }}
                        transition={{ duration: 0.3 }}
                      >
                        <CheckCircle2 className="w-5 h-5 text-green-500" />
                      </motion.div>
                      {benefit}
                    </motion.li>
                  ))}
                </ul>
                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Button
                    className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 shadow-lg hover:shadow-xl transition-all duration-300"
                    onClick={() => navigate('/auth?mode=register')}
                  >
                    <UserPlus className={`w-4 h-4 ${isRTL ? 'me-2' : 'ml-2'}`} />
                    {isRTL ? 'إنشاء حساب الآن' : 'Create Account Now'}
                  </Button>
                </motion.div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Staff Card */}
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={userTypesInView ? { opacity: 1, x: 0 } : { opacity: 0, x: 50 }}
            transition={{ duration: 0.6, delay: 0.5 }}
            whileHover={{ scale: 1.02, y: -5 }}
            className="group"
          >
            <Card className="h-full relative overflow-hidden bg-white/90 dark:bg-slate-800/85 backdrop-blur-md border border-gray-200/50 dark:border-white/30 shadow-xl hover:shadow-2xl hover:border-gray-300 dark:hover:border-white/50 transition-all duration-500">
              {/* Animated Gradient Background */}
              <motion.div
                className="absolute inset-0"
                animate={{
                  background: [
                    'linear-gradient(135deg, rgba(99, 102, 241, 0.15) 0%, transparent 50%, rgba(168, 85, 247, 0.15) 100%)',
                    'linear-gradient(135deg, rgba(168, 85, 247, 0.15) 0%, transparent 50%, rgba(99, 102, 241, 0.15) 100%)',
                    'linear-gradient(135deg, rgba(99, 102, 241, 0.15) 0%, transparent 50%, rgba(168, 85, 247, 0.15) 100%)',
                  ]
                }}
                transition={{ duration: 5, repeat: Infinity, delay: 1 }}
              />
              <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/30 to-purple-500/30 blur-2xl" />
              </div>
              
              <CardHeader className="relative">
                <motion.div
                  className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center mb-6 shadow-lg"
                  animate={{
                    boxShadow: ['0 0 20px rgba(99, 102, 241, 0.3)', '0 0 40px rgba(99, 102, 241, 0.5)', '0 0 20px rgba(99, 102, 241, 0.3)']
                  }}
                  transition={{ duration: 2, repeat: Infinity, delay: 0.5 }}
                  whileHover={{ rotate: 10, scale: 1.1 }}
                >
                  <Shield className="w-7 h-7 text-white" />
                </motion.div>
                <CardTitle className="text-xl text-gray-900 dark:text-white mb-2">{isRTL ? 'للكادر الأكاديمي' : 'For Academic Staff'}</CardTitle>
                <CardDescription className="text-gray-700 dark:text-white">{isRTL ? 'أدوات متقدمة لمتابعة ودعم الطلاب' : 'Advanced tools to monitor and support students'}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 relative">
                <ul className="space-y-3 text-gray-800 dark:text-white">
                  {[
                    isRTL ? 'نظام إنذار مبكر للطلاب المعرضين للخطر' : 'Early warning system for at-risk students',
                    isRTL ? 'تقارير تحليلية شاملة' : 'Comprehensive analytical reports',
                    isRTL ? 'التواصل المباشر مع الطلاب' : 'Direct communication with students',
                    isRTL ? 'إدارة المواعيد والمهام' : 'Manage appointments and tasks',
                  ].map((benefit, i) => (
                    <motion.li
                      key={i}
                      className="flex items-center gap-3"
                      initial={{ opacity: 0, x: 20 }}
                      animate={userTypesInView ? { opacity: 1, x: 0 } : { opacity: 0, x: 20 }}
                      transition={{ duration: 0.3, delay: 0.6 + i * 0.1 }}
                    >
                      <motion.div
                        whileHover={{ scale: 1.2, rotate: 360 }}
                        transition={{ duration: 0.3 }}
                      >
                        <CheckCircle2 className="w-5 h-5 text-indigo-500" />
                      </motion.div>
                      {benefit}
                    </motion.li>
                  ))}
                </ul>
                <motion.div
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  <Button
                    className="w-full bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-500 dark:via-purple-500 dark:to-pink-500 hover:opacity-90 shadow-lg hover:shadow-xl transition-all duration-300 text-white"
                    onClick={() => navigate('/auth?mode=login')}
                  >
                    <LogIn className={`w-4 h-4 ${isRTL ? 'me-2' : 'ml-2'}`} />
                    {isRTL ? 'تسجيل دخول الكادر' : 'Staff Login'}
                  </Button>
                </motion.div>
              </CardContent>
            </Card>
          </motion.div>
          </div>
        </motion.div>
      </div>

      {/* CTA Section */}
      <section className="py-20 relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center"
          >
            <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl p-8 md:p-12 group">
              {/* Animated Gradient Background */}
              <motion.div
                className="absolute inset-0"
                animate={{
                  background: [
                    'linear-gradient(135deg, rgba(99, 102, 241, 0.15) 0%, transparent 50%, rgba(168, 85, 247, 0.15) 100%)',
                    'linear-gradient(135deg, rgba(168, 85, 247, 0.15) 0%, transparent 50%, rgba(99, 102, 241, 0.15) 100%)',
                    'linear-gradient(135deg, rgba(99, 102, 241, 0.15) 0%, transparent 50%, rgba(168, 85, 247, 0.15) 100%)',
                  ]
                }}
                transition={{ duration: 5, repeat: Infinity, delay: 1 }}
              />
              <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/30 to-purple-500/30 blur-2xl" />
              </div>
              
              <div className="relative z-10">
                <h2 className="text-3xl md:text-4xl font-bold text-gray-900 dark:text-white mb-4">
                  {isRTL ? 'هل أنت مستعد للبدء؟' : 'Ready to get started?'}
                </h2>
                <p className="text-gray-600 dark:text-gray-300 mb-8 max-w-2xl mx-auto text-lg">
                  {isRTL 
                    ? 'انضم إلى آلاف الطلاب الذين يستخدمون IntelliPath لتحقيق أهدافهم الأكاديمية'
                    : 'Join thousands of students using IntelliPath to achieve their academic goals'
                  }
                </p>
                <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                  <Button 
                    size="lg"
                    onClick={() => navigate('/auth?mode=register')}
                    className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-500 dark:via-purple-500 dark:to-pink-500 text-white hover:opacity-90 shadow-lg hover:shadow-xl transition-all duration-300"
                  >
                    {isRTL ? 'إنشاء حساب' : 'Create Account'}
                    <ArrowIcon className={`h-5 w-5 ${isRTL ? 'me-2' : 'ms-2'}`} />
                  </Button>
                  <Button 
                    size="lg"
                    variant="outline"
                    onClick={() => navigate('/auth?mode=login')}
                    className="border-2 border-indigo-500/50 hover:border-indigo-500 hover:bg-indigo-500/10 text-gray-900 dark:text-white shadow-lg hover:shadow-xl transition-all duration-300"
                  >
                    {isRTL ? 'تسجيل الدخول' : 'Login'}
                    <LogIn className={`h-5 w-5 ${isRTL ? 'me-2' : 'ms-2'}`} />
                  </Button>
                </div>
              </div>
            </Card>
          </motion.div>
        </div>
      </section>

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

