import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Slider } from '@/components/ui/slider';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useLanguageStore } from '@/stores/languageStore';
import { motion, AnimatePresence } from 'framer-motion';
import { useWellnessCheckins } from '@/hooks/useWellnessCheckins';
import { useWellnessAI } from '@/hooks/useWellnessAI';
import { useToast } from '@/hooks/use-toast';
import { 
  Heart, Brain, Smile, Frown, Meh, Sun, Moon, 
  Activity, TrendingUp, TrendingDown, Calendar, Phone, MessageCircle,
  BookOpen, Coffee, Zap, Shield, ExternalLink, CheckCircle, Loader2,
  ArrowUp, ArrowDown, Minus, Sparkles, Target, Flame, BarChart3,
  Clock, Droplets, Battery, AlertTriangle, Lightbulb, Award,
  ThumbsUp, RefreshCw, HeartPulse, Headphones, Eye, Copy, Check,
  MapPin, Mail
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  BarChart, Bar, Cell
} from 'recharts';

const moodOptions = [
  { emoji: '😄', label: 'Amazing', label_ar: 'رائع', value: 5, color: 'from-emerald-400 to-green-500', bg: 'bg-emerald-500/20' },
  { emoji: '😊', label: 'Good', label_ar: 'جيد', value: 4, color: 'from-lime-400 to-green-500', bg: 'bg-lime-500/20' },
  { emoji: '😐', label: 'Okay', label_ar: 'عادي', value: 3, color: 'from-yellow-400 to-amber-500', bg: 'bg-yellow-500/20' },
  { emoji: '😔', label: 'Low', label_ar: 'منخفض', value: 2, color: 'from-orange-400 to-red-500', bg: 'bg-orange-500/20' },
  { emoji: '😢', label: 'Struggling', label_ar: 'صعب', value: 1, color: 'from-red-500 to-rose-600', bg: 'bg-red-500/20' },
];

const energyOptions = [
  { emoji: '⚡', label: 'Energized', label_ar: 'نشيط جداً', value: 5 },
  { emoji: '🔋', label: 'Good', label_ar: 'نشاط جيد', value: 4 },
  { emoji: '😪', label: 'Moderate', label_ar: 'متوسط', value: 3 },
  { emoji: '🥱', label: 'Tired', label_ar: 'متعب', value: 2 },
  { emoji: '😴', label: 'Exhausted', label_ar: 'منهك', value: 1 },
];

const focusOptions = [
  { emoji: '🎯', label: 'Laser Focus', label_ar: 'تركيز عالي', value: 5 },
  { emoji: '👀', label: 'Focused', label_ar: 'مركّز', value: 4 },
  { emoji: '🤔', label: 'Moderate', label_ar: 'متوسط', value: 3 },
  { emoji: '😵‍💫', label: 'Distracted', label_ar: 'مشتت', value: 2 },
  { emoji: '🌀', label: 'Can\'t Focus', label_ar: 'لا أستطيع التركيز', value: 1 },
];

// Resources will be defined inside the component to access isRTL

const wellnessGoals = [
  { id: 'sleep', icon: Moon, title: 'Sleep 7-8 hours', title_ar: 'نوم 7-8 ساعات', target: 7, unit: 'h' },
  { id: 'water', icon: Droplets, title: 'Drink 8 glasses of water', title_ar: 'شرب 8 أكواب ماء', target: 8, unit: '' },
  { id: 'break', icon: Coffee, title: 'Take 5 study breaks', title_ar: 'أخذ 5 استراحات', target: 5, unit: '' },
  { id: 'exercise', icon: Activity, title: '30 min exercise', title_ar: '30 دقيقة رياضة', target: 30, unit: 'min' },
];

export default function WellnessCheck() {
  const { language } = useLanguageStore();
  const isRTL = language === 'ar';
  const { toast } = useToast();
  
  const [selectedMood, setSelectedMood] = useState<number | null>(null);
  const [selectedEnergy, setSelectedEnergy] = useState<number | null>(null);
  const [selectedFocus, setSelectedFocus] = useState<number | null>(null);
  const [stressLevel, setStressLevel] = useState([5]);
  const [sleepHours, setSleepHours] = useState([7]);
  const [notes, setNotes] = useState('');
  const [showAIInsight, setShowAIInsight] = useState(false);
  const [savedAnalysis, setSavedAnalysis] = useState<any>(null);
  const [allowRecheck, setAllowRecheck] = useState(false);
  const [completedGoals, setCompletedGoals] = useState<Set<string>>(new Set());
  const [dailyGoals, setDailyGoals] = useState<Record<string, number>>({
    sleep: 0,
    water: 0,
    break: 0,
    exercise: 0,
  });

  const { checkins, stats, last7Days, hasCheckedInToday, isLoading, addCheckin, isSubmitting, refetch } = useWellnessCheckins();
  const { analyzeWellness, analysis, isAnalyzing, clearAnalysis } = useWellnessAI();

  // Load goals and analysis from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('wellness-daily-goals');
    const savedDate = localStorage.getItem('wellness-goals-date');
    const today = new Date().toDateString();
    
    if (saved && savedDate === today) {
      setDailyGoals(JSON.parse(saved));
    } else {
      localStorage.setItem('wellness-goals-date', today);
      localStorage.setItem('wellness-daily-goals', JSON.stringify({ sleep: 0, water: 0, break: 0, exercise: 0 }));
      // Reset completed goals for new day
      setCompletedGoals(new Set());
    }

    // Load today's analysis if available
    const savedAnalysisStr = localStorage.getItem('wellness-analysis');
    const savedAnalysisDate = localStorage.getItem('wellness-analysis-date');
    if (savedAnalysisStr && savedAnalysisDate === today) {
      try {
        const parsedAnalysis = JSON.parse(savedAnalysisStr);
        setSavedAnalysis(parsedAnalysis);
      } catch (e) {
        console.error('Failed to parse saved analysis:', e);
      }
    } else if (savedAnalysisDate !== today) {
      // Clear old analysis
      localStorage.removeItem('wellness-analysis');
      localStorage.removeItem('wellness-analysis-date');
      setSavedAnalysis(null);
    }
  }, []);

  // Save analysis when it's available
  useEffect(() => {
    if (analysis) {
      const today = new Date().toDateString();
      localStorage.setItem('wellness-analysis', JSON.stringify(analysis));
      localStorage.setItem('wellness-analysis-date', today);
      setSavedAnalysis(analysis);
    }
  }, [analysis]);

  // Track goals and show notifications when achieved
  useEffect(() => {
    wellnessGoals.forEach((goal) => {
      const currentValue = dailyGoals[goal.id] || 0;
      const hasReachedTarget = currentValue >= goal.target;
      const wasCompleted = completedGoals.has(goal.id);

      if (hasReachedTarget && !wasCompleted) {
        setCompletedGoals(prev => new Set([...prev, goal.id]));
        toast({
          title: isRTL ? '🎉 هدف محقق!' : '🎉 Goal Achieved!',
          description: isRTL 
            ? `تهانينا! لقد حققت هدف ${goal.title_ar}`
            : `Congratulations! You achieved your ${goal.title} goal`,
          duration: 5000,
        });
      } else if (!hasReachedTarget && wasCompleted) {
        setCompletedGoals(prev => {
          const newSet = new Set(prev);
          newSet.delete(goal.id);
          return newSet;
        });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dailyGoals, isRTL]);

  const updateGoal = (goalId: string, value: number) => {
    const newGoals = { ...dailyGoals, [goalId]: value };
    setDailyGoals(newGoals);
    localStorage.setItem('wellness-daily-goals', JSON.stringify(newGoals));
    localStorage.setItem('wellness-goals-date', new Date().toDateString());
  };

  const texts = {
    title: isRTL ? 'مركز الصحة النفسية' : 'Wellness Center',
    subtitle: isRTL ? 'تتبع صحتك النفسية والعاطفية وحقق أهدافك اليومية' : 'Track your mental wellness and achieve daily goals',
    checkIn: isRTL ? 'تسجيل الحالة' : 'Check-in',
    history: isRTL ? 'التحليلات' : 'Analytics',
    resources: isRTL ? 'الموارد' : 'Resources',
    goals: isRTL ? 'الأهداف' : 'Goals',
    howAreYou: isRTL ? 'كيف حالك اليوم؟' : 'How are you feeling today?',
    energyLevel: isRTL ? 'مستوى الطاقة' : 'Energy Level',
    focusLevel: isRTL ? 'مستوى التركيز' : 'Focus Level',
    stressLevel: isRTL ? 'مستوى التوتر' : 'Stress Level',
    low: isRTL ? 'منخفض' : 'Low',
    high: isRTL ? 'مرتفع' : 'High',
    sleepQuality: isRTL ? 'ساعات النوم الليلة الماضية' : 'Sleep Hours Last Night',
    hours: isRTL ? 'ساعات' : 'hours',
    additionalNotes: isRTL ? 'ملاحظات إضافية (اختياري)' : 'Additional Notes (optional)',
    notesPlaceholder: isRTL ? 'شارك أي أفكار أو مشاعر تريد تسجيلها...' : 'Share any thoughts or feelings...',
    submit: isRTL ? 'إرسال وتحليل' : 'Submit & Analyze',
    submitting: isRTL ? 'جاري الإرسال...' : 'Submitting...',
    alreadyCheckedIn: isRTL ? 'تم التسجيل اليوم! 🎉' : 'Already checked in today! 🎉',
    weeklyOverview: isRTL ? 'نظرة أسبوعية' : 'Weekly Overview',
    avgMood: isRTL ? 'متوسط المزاج' : 'Avg. Mood',
    avgStress: isRTL ? 'متوسط التوتر' : 'Avg. Stress',
    avgSleep: isRTL ? 'متوسط النوم' : 'Avg. Sleep',
    streak: isRTL ? 'أيام متتالية' : 'Streak',
    trend: isRTL ? 'الاتجاه' : 'Trend',
    improving: isRTL ? 'تحسن' : 'Improving',
    stable: isRTL ? 'مستقر' : 'Stable',
    declining: isRTL ? 'انخفاض' : 'Declining',
    helpfulResources: isRTL ? 'موارد مفيدة' : 'Helpful Resources',
    dailyGoals: isRTL ? 'أهداف اليوم' : 'Daily Goals',
    privacyNote: isRTL ? 'بياناتك سرية وآمنة 🔒' : 'Your data is private and secure 🔒',
    totalCheckins: isRTL ? 'إجمالي التسجيلات' : 'Total Check-ins',
    aiInsight: isRTL ? 'تحليل الذكاء الاصطناعي' : 'AI Insight',
    getAIAdvice: isRTL ? 'احصل على نصائح ذكية' : 'Get AI Advice',
    analyzing: isRTL ? 'جاري التحليل...' : 'Analyzing...',
    wellnessScore: isRTL ? 'مؤشر الصحة' : 'Wellness Score',
    moodTrend: isRTL ? 'اتجاه المزاج' : 'Mood Trend',
    stressTrend: isRTL ? 'اتجاه التوتر' : 'Stress Trend',
    sleepTrend: isRTL ? 'اتجاه النوم' : 'Sleep Trend',
    breakdown: isRTL ? 'تحليل تفصيلي' : 'Breakdown',
    comeBackTomorrow: isRTL ? 'عد غداً لتسجيل حالتك مجدداً وتتبع تقدمك' : 'Come back tomorrow to check in again and track your progress',
    noDataYet: isRTL ? 'لا توجد بيانات بعد - ابدأ بتسجيل حالتك!' : 'No data yet - start by checking in!',
    recheckIn: isRTL ? 'إعادة التسجيل' : 'Re-check In',
    recheckInDesc: isRTL ? 'تسجيل حالة جديدة اليوم' : 'Submit a new check-in today',
    copyAdvice: isRTL ? 'نسخ النصيحة' : 'Copy Advice',
    copied: isRTL ? 'تم النسخ!' : 'Copied!',
    advice: isRTL ? 'النصيحة' : 'Advice',
  };

  const [copied, setCopied] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogContent, setDialogContent] = useState<{
    title: string;
    title_ar: string;
    content: React.ReactNode;
  } | null>(null);
  const [currentDate, setCurrentDate] = useState(new Date().toDateString());

  // Check if date has changed (new day)
  useEffect(() => {
    const checkDateChange = () => {
      const today = new Date().toDateString();
      if (today !== currentDate) {
        setCurrentDate(today);
        setAllowRecheck(false);
        // Clear saved analysis for new day
        const savedAnalysisDate = localStorage.getItem('wellness-analysis-date');
        if (savedAnalysisDate !== today) {
          localStorage.removeItem('wellness-analysis');
          localStorage.removeItem('wellness-analysis-date');
          setSavedAnalysis(null);
          clearAnalysis();
        }
        // Refetch check-ins to update hasCheckedInToday
        refetch();
      }
    };

    // Check immediately
    checkDateChange();

    // Check every minute to catch day changes
    const interval = setInterval(checkDateChange, 60000);
    
    return () => clearInterval(interval);
  }, [currentDate, clearAnalysis, refetch]);

  const handleCopyAdvice = async () => {
    const currentAnalysis = analysis || savedAnalysis;
    if (currentAnalysis?.advice) {
      // Copy cleaned text without markdown
      const cleanedText = cleanAdviceText(currentAnalysis.advice);
      await navigator.clipboard.writeText(cleanedText);
      setCopied(true);
      toast({
        title: texts.copied,
        duration: 2000,
      });
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleSubmit = async () => {
    if (!selectedMood) return;
    
    addCheckin({
      mood_score: selectedMood,
      stress_level: stressLevel[0],
      sleep_hours: sleepHours[0],
      notes: notes || undefined,
    });

    // Get AI analysis
    const historyData = checkins.slice(0, 7).map(c => ({
      mood_score: c.mood_score,
      stress_level: c.stress_level,
      sleep_hours: c.sleep_hours,
      created_at: c.created_at,
    }));

    const result = await analyzeWellness({
      mood_score: selectedMood,
      stress_level: stressLevel[0],
      sleep_hours: sleepHours[0],
      notes: notes || undefined,
    }, historyData);

    if (result) {
      setShowAIInsight(true);
    }

    // Update sleep goal
    updateGoal('sleep', sleepHours[0]);

    // Reset form and recheck flag
    setSelectedMood(null);
    setSelectedEnergy(null);
    setSelectedFocus(null);
    setNotes('');
    setAllowRecheck(false);
  };

  const getTrendIcon = () => {
    if (stats.trend === 'improving') return <ArrowUp className="h-4 w-4 text-emerald-500" />;
    if (stats.trend === 'declining') return <ArrowDown className="h-4 w-4 text-red-500" />;
    return <Minus className="h-4 w-4 text-yellow-500" />;
  };

  const getWellnessColorClass = (color: string) => {
    const colors: Record<string, string> = {
      green: 'text-emerald-500',
      lime: 'text-lime-500',
      yellow: 'text-yellow-500',
      orange: 'text-orange-500',
      red: 'text-red-500',
    };
    return colors[color] || 'text-primary';
  };

  // Clean markdown formatting from advice text
  const cleanAdviceText = (text: string) => {
    if (!text) return '';
    return text
      .replace(/\*\*/g, '') // Remove bold
      .replace(/\*/g, '') // Remove italic
      .replace(/##\s*/g, '') // Remove headings
      .replace(/#\s*/g, '') // Remove single # headings
      .replace(/`/g, '') // Remove code blocks
      .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1') // Remove markdown links
      .trim();
  };

  // Prepare chart data
  const chartData = [...checkins].slice(0, 7).reverse().map((c, i) => ({
    day: new Date(c.created_at).toLocaleDateString(isRTL ? 'ar' : 'en', { weekday: 'short' }),
    mood: c.mood_score,
    stress: c.stress_level,
    sleep: c.sleep_hours,
  }));

  const currentAnalysis = analysis || savedAnalysis;
  const radarData = currentAnalysis ? [
    { subject: isRTL ? 'المزاج' : 'Mood', value: currentAnalysis.breakdown.mood, fullMark: 100 },
    { subject: isRTL ? 'التوتر' : 'Stress', value: currentAnalysis.breakdown.stress, fullMark: 100 },
    { subject: isRTL ? 'النوم' : 'Sleep', value: currentAnalysis.breakdown.sleep, fullMark: 100 },
  ] : [];

  // Helper function to show dialog
  const showDialog = (title: string, title_ar: string, content: React.ReactNode) => {
    setDialogContent({ title, title_ar, content });
    setDialogOpen(true);
  };

  // Define resources inside component to access isRTL
  const resources = [
    { 
      title: 'University Counseling Center', 
      title_ar: 'مركز الإرشاد الجامعي', 
      description: 'Free counseling for students', 
      description_ar: 'إرشاد مجاني للطلاب', 
      icon: MessageCircle, 
      color: 'from-blue-500 to-cyan-500', 
      phone: '+963-11-9860',
      action: 'info',
      onClick: () => {
        showDialog(
          'University Counseling Center',
          'مركز الإرشاد الجامعي',
          <div className={`space-y-4 ${isRTL ? 'text-right' : 'text-left'}`} dir={isRTL ? 'rtl' : 'ltr'}>
            <div className="space-y-3">
              <div className={`flex items-start gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
                <MapPin className="h-5 w-5 text-blue-500 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <p className="font-semibold mb-1">{isRTL ? 'الموقع:' : 'Location:'}</p>
                  <p className="text-sm text-muted-foreground">
                    {isRTL 
                      ? 'في مقر الجامعة الرئيس، أوتوستراد درعا الدولي، بعد بلدة الكسوة، خيارة دنون'
                      : 'Main University Campus, Daraa International Highway, after Al-Kiswa, Khayara Dunun'}
                  </p>
                </div>
              </div>
              <div className={`flex items-start gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
                <Phone className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <p className="font-semibold mb-1">{isRTL ? 'الهاتف:' : 'Phone:'}</p>
                  <a href="tel:+963-11-9860" className="text-sm text-primary hover:underline">
                    +963-11-9860
                  </a>
                </div>
              </div>
              <div className={`flex items-start gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
                <Mail className="h-5 w-5 text-purple-500 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <p className="font-semibold mb-1">{isRTL ? 'البريد الإلكتروني:' : 'Email:'}</p>
                  <a href="mailto:info@spu.edu.sy" className="text-sm text-primary hover:underline">
                    info@spu.edu.sy
                  </a>
                </div>
              </div>
            </div>
            <Button 
              onClick={() => window.open('tel:+963-11-9860', '_self')}
              className="w-full bg-gradient-to-r from-blue-500 to-cyan-500"
            >
              <Phone className={`h-4 w-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
              {isRTL ? 'اتصل الآن' : 'Call Now'}
            </Button>
          </div>
        );
      }
    },
    { 
      title: 'Mental Health Hotline', 
      title_ar: 'خط الدعم النفسي', 
      description: '24/7 support available', 
      description_ar: 'دعم متاح على مدار الساعة', 
      icon: Phone, 
      color: 'from-green-500 to-emerald-500', 
      phone: '+963-11-9860',
      action: 'call',
      onClick: () => {
        showDialog(
          'Mental Health Hotline',
          'خط الدعم النفسي',
          <div className={`space-y-4 ${isRTL ? 'text-right' : 'text-left'}`} dir={isRTL ? 'rtl' : 'ltr'}>
            <p className="text-muted-foreground">
              {isRTL 
                ? 'خط دعم نفسي متاح على مدار الساعة لمساعدة الطلاب في الأوقات الصعبة.'
                : '24/7 mental health support hotline available to help students in difficult times.'}
            </p>
            <div className={`flex items-start gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
              <Phone className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="font-semibold mb-1">{isRTL ? 'الهاتف:' : 'Phone:'}</p>
                <a href="tel:+963-11-9860" className="text-lg text-primary hover:underline font-semibold">
                  +963-11-9860
                </a>
              </div>
            </div>
            <Button 
              onClick={() => window.open('tel:+963-11-9860', '_self')}
              className="w-full bg-gradient-to-r from-green-500 to-emerald-500"
            >
              <Phone className={`h-4 w-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
              {isRTL ? 'اتصل الآن' : 'Call Now'}
            </Button>
          </div>
        );
      }
    },
    { 
      title: 'Study-Life Balance Guide', 
      title_ar: 'دليل التوازن الدراسي', 
      description: 'Tips for stress management', 
      description_ar: 'نصائح لإدارة التوتر', 
      icon: BookOpen, 
      color: 'from-purple-500 to-pink-500',
      action: 'guide',
      onClick: () => {
        const tips = [
          { icon: '📚', text: isRTL ? 'خصص وقتاً محدداً للدراسة والراحة' : 'Set specific times for study and rest' },
          { icon: '⏰', text: isRTL ? 'استخدم تقنية بومودورو (25 دقيقة دراسة + 5 دقائق راحة)' : 'Use Pomodoro technique (25 min study + 5 min break)' },
          { icon: '🏃‍♂️', text: isRTL ? 'مارس الرياضة لمدة 30 دقيقة يومياً' : 'Exercise for 30 minutes daily' },
          { icon: '🧘‍♀️', text: isRTL ? 'جرب تمارين التنفس العميق عند الشعور بالتوتر' : 'Try deep breathing exercises when feeling stressed' },
          { icon: '👥', text: isRTL ? 'تواصل مع الأصدقاء والعائلة بانتظام' : 'Connect with friends and family regularly' },
          { icon: '📝', text: isRTL ? 'نظم مهامك حسب الأولوية' : 'Organize tasks by priority' },
          { icon: '😴', text: isRTL ? 'احصل على 7-8 ساعات نوم يومياً' : 'Get 7-8 hours of sleep daily' },
          { icon: '🍎', text: isRTL ? 'تناول وجبات صحية ومتوازنة' : 'Eat healthy and balanced meals' },
        ];
        showDialog(
          'Study-Life Balance Guide',
          'دليل التوازن الدراسي',
          <div className={`space-y-3 ${isRTL ? 'text-right' : 'text-left'}`} dir={isRTL ? 'rtl' : 'ltr'}>
            {tips.map((tip, index) => (
              <div key={index} className={`flex items-start gap-3 p-3 rounded-lg bg-muted/50 ${isRTL ? 'flex-row-reverse' : ''}`}>
                <span className="text-2xl flex-shrink-0">{tip.icon}</span>
                <p className="text-sm leading-relaxed">{tip.text}</p>
              </div>
            ))}
          </div>
        );
      }
    },
    { 
      title: 'Relaxation Techniques', 
      title_ar: 'تقنيات الاسترخاء', 
      description: 'Meditation & breathing exercises', 
      description_ar: 'تأمل وتمارين تنفس', 
      icon: Headphones, 
      color: 'from-amber-500 to-orange-500',
      action: 'techniques',
      onClick: () => {
        const techniques = [
          { icon: '🫁', text: isRTL ? 'التنفس العميق: شهيق 4 ثوانٍ، حبس 4 ثوانٍ، زفير 4 ثوانٍ' : 'Deep breathing: Inhale 4s, hold 4s, exhale 4s' },
          { icon: '🧘', text: isRTL ? 'التأمل: اجلس في مكان هادئ لمدة 5-10 دقائق وركز على تنفسك' : 'Meditation: Sit quietly for 5-10 min and focus on breathing' },
          { icon: '🎵', text: isRTL ? 'الاستماع للموسيقى الهادئة: يساعد على الاسترخاء' : 'Listen to calm music: Helps with relaxation' },
          { icon: '🚶', text: isRTL ? 'المشي في الطبيعة: يقلل التوتر والقلق' : 'Walk in nature: Reduces stress and anxiety' },
          { icon: '💆', text: isRTL ? 'تدليك الرقبة والكتفين: يخفف التوتر العضلي' : 'Neck and shoulder massage: Relieves muscle tension' },
          { icon: '🛁', text: isRTL ? 'حمام دافئ: يساعد على الاسترخاء قبل النوم' : 'Warm bath: Helps relax before sleep' },
        ];
        showDialog(
          'Relaxation Techniques',
          'تقنيات الاسترخاء',
          <div className={`space-y-3 ${isRTL ? 'text-right' : 'text-left'}`} dir={isRTL ? 'rtl' : 'ltr'}>
            {techniques.map((technique, index) => (
              <div key={index} className={`flex items-start gap-3 p-3 rounded-lg bg-muted/50 ${isRTL ? 'flex-row-reverse' : ''}`}>
                <span className="text-2xl flex-shrink-0">{technique.icon}</span>
                <p className="text-sm leading-relaxed">{technique.text}</p>
              </div>
            ))}
          </div>
        );
      }
    },
    { 
      title: 'Eye Strain Prevention', 
      title_ar: 'حماية العينين', 
      description: '20-20-20 rule and more', 
      description_ar: 'قاعدة 20-20-20 والمزيد', 
      icon: Eye, 
      color: 'from-indigo-500 to-blue-500',
      action: 'eye-care',
      onClick: () => {
        const tips = [
          { icon: '👁️', text: isRTL ? 'قاعدة 20-20-20: كل 20 دقيقة، انظر لشيء على بعد 20 قدم لمدة 20 ثانية' : '20-20-20 rule: Every 20 min, look at something 20 feet away for 20 seconds' },
          { icon: '💡', text: isRTL ? 'استخدم إضاءة مناسبة: تجنب الإضاءة الساطعة جداً أو الخافتة جداً' : 'Use appropriate lighting: Avoid very bright or dim lighting' },
          { icon: '📱', text: isRTL ? 'اضبط سطوع الشاشة: يجب أن يكون مريحاً للعين' : 'Adjust screen brightness: Should be comfortable for eyes' },
          { icon: '🖥️', text: isRTL ? 'استخدم فلتر الضوء الأزرق: خاصة في المساء' : 'Use blue light filter: Especially in evening' },
          { icon: '💧', text: isRTL ? 'رطب عينيك: ارمش بانتظام أو استخدم قطرات مرطبة' : 'Moisturize eyes: Blink regularly or use eye drops' },
          { icon: '📏', text: isRTL ? 'المسافة الصحيحة: يجب أن تكون الشاشة على بعد ذراع منك' : 'Correct distance: Screen should be an arm\'s length away' },
          { icon: '🌙', text: isRTL ? 'وضع الليل: فعّل الوضع الليلي على الأجهزة' : 'Night mode: Enable night mode on devices' },
        ];
        showDialog(
          'Eye Strain Prevention',
          'حماية العينين',
          <div className={`space-y-3 ${isRTL ? 'text-right' : 'text-left'}`} dir={isRTL ? 'rtl' : 'ltr'}>
            {tips.map((tip, index) => (
              <div key={index} className={`flex items-start gap-3 p-3 rounded-lg bg-muted/50 ${isRTL ? 'flex-row-reverse' : ''}`}>
                <span className="text-2xl flex-shrink-0">{tip.icon}</span>
                <p className="text-sm leading-relaxed">{tip.text}</p>
              </div>
            ))}
          </div>
        );
      }
    },
    { 
      title: 'Sleep Improvement Tips', 
      title_ar: 'تحسين جودة النوم', 
      description: 'Better sleep habits', 
      description_ar: 'عادات نوم صحية', 
      icon: Moon, 
      color: 'from-violet-500 to-purple-500',
      action: 'sleep',
      onClick: () => {
        const tips = [
          { icon: '🕐', text: isRTL ? 'التزم بجدول نوم منتظم: نم واستيقظ في نفس الوقت يومياً' : 'Stick to regular sleep schedule: Sleep and wake at same time daily' },
          { icon: '🌙', text: isRTL ? 'تجنب الشاشات قبل النوم بساعة: الضوء الأزرق يمنع إنتاج الميلاتونين' : 'Avoid screens 1 hour before sleep: Blue light prevents melatonin' },
          { icon: '☕', text: isRTL ? 'تجنب الكافيين بعد الظهر: الكافيين يبقى في الجسم لساعات' : 'Avoid caffeine after noon: Caffeine stays in body for hours' },
          { icon: '🏃‍♂️', text: isRTL ? 'مارس الرياضة بانتظام: لكن تجنبها قبل النوم مباشرة' : 'Exercise regularly: But avoid right before sleep' },
          { icon: '🌡️', text: isRTL ? 'حافظ على غرفة نوم باردة: درجة الحرارة المثالية 18-22°C' : 'Keep bedroom cool: Ideal temperature 18-22°C' },
          { icon: '🌑', text: isRTL ? 'اجعل الغرفة مظلمة: استخدم ستائر معتمة أو قناع نوم' : 'Keep room dark: Use blackout curtains or sleep mask' },
          { icon: '📱', text: isRTL ? 'لا تأخذ هاتفك للسرير: اتركه في مكان آخر' : 'Don\'t take phone to bed: Leave it elsewhere' },
          { icon: '📖', text: isRTL ? 'اقرأ كتاباً ورقياً: يساعد على الاسترخاء' : 'Read a physical book: Helps with relaxation' },
        ];
        showDialog(
          'Sleep Improvement Tips',
          'تحسين جودة النوم',
          <div className={`space-y-3 ${isRTL ? 'text-right' : 'text-left'}`} dir={isRTL ? 'rtl' : 'ltr'}>
            {tips.map((tip, index) => (
              <div key={index} className={`flex items-start gap-3 p-3 rounded-lg bg-muted/50 ${isRTL ? 'flex-row-reverse' : ''}`}>
                <span className="text-2xl flex-shrink-0">{tip.icon}</span>
                <p className="text-sm leading-relaxed">{tip.text}</p>
              </div>
            ))}
          </div>
        );
      }
    },
  ];

  return (
    <MainLayout>
      <div className={`p-4 md:p-6 space-y-6 ${isRTL ? 'rtl' : 'ltr'}`} dir={isRTL ? 'rtl' : 'ltr'}>
        {/* Header */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-rose-500/10 via-pink-500/10 to-purple-500/10 p-6 md:p-8 border border-rose-500/20"
        >
          <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-rose-500/20 to-transparent rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-gradient-to-tr from-purple-500/20 to-transparent rounded-full blur-3xl" />
          
          <div className="relative" dir={isRTL ? 'rtl' : 'ltr'}>
            <div className={`flex items-center gap-4 mb-4 ${isRTL ? 'flex-row-reverse' : ''}`}>
              <motion.div 
                className="p-4 rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-lg shadow-rose-500/30"
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
              >
                <HeartPulse className="h-8 w-8" />
              </motion.div>
              <div className={isRTL ? 'text-right' : 'text-left'}>
                <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-rose-500 via-pink-500 to-purple-600 bg-clip-text text-transparent">
                  {texts.title}
                </h1>
                <p className="text-muted-foreground mt-1">{texts.subtitle}</p>
              </div>
            </div>
            
            {/* Stats Overview */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-6">
              <motion.div 
                whileHover={{ scale: 1.02 }}
                className="bg-background/60 backdrop-blur-xl rounded-xl p-4 border border-white/10 shadow-lg"
                dir={isRTL ? 'rtl' : 'ltr'}
              >
                <div className={`flex items-center gap-2 text-xs text-muted-foreground mb-1 ${isRTL ? 'flex-row-reverse' : ''}`}>
                  <Smile className="h-3 w-3 text-rose-500" />
                  {texts.avgMood}
                </div>
                <div className={`text-2xl font-bold ${isRTL ? 'text-right' : 'text-left'}`}>{stats.avgMood}<span className="text-sm text-muted-foreground">/5</span></div>
              </motion.div>
              
              <motion.div 
                whileHover={{ scale: 1.02 }}
                className="bg-background/60 backdrop-blur-xl rounded-xl p-4 border border-white/10 shadow-lg"
                dir={isRTL ? 'rtl' : 'ltr'}
              >
                <div className={`flex items-center gap-2 text-xs text-muted-foreground mb-1 ${isRTL ? 'flex-row-reverse' : ''}`}>
                  <Brain className="h-3 w-3 text-purple-500" />
                  {texts.avgStress}
                </div>
                <div className={`text-2xl font-bold ${isRTL ? 'text-right' : 'text-left'}`}>{stats.avgStress}<span className="text-sm text-muted-foreground">/10</span></div>
              </motion.div>
              
              <motion.div 
                whileHover={{ scale: 1.02 }}
                className="bg-background/60 backdrop-blur-xl rounded-xl p-4 border border-white/10 shadow-lg"
                dir={isRTL ? 'rtl' : 'ltr'}
              >
                <div className={`flex items-center gap-2 text-xs text-muted-foreground mb-1 ${isRTL ? 'flex-row-reverse' : ''}`}>
                  <Moon className="h-3 w-3 text-indigo-500" />
                  {texts.avgSleep}
                </div>
                <div className={`text-2xl font-bold ${isRTL ? 'text-right' : 'text-left'}`}>{stats.avgSleep}<span className="text-sm text-muted-foreground">h</span></div>
              </motion.div>
              
              <motion.div 
                whileHover={{ scale: 1.02 }}
                className="bg-background/60 backdrop-blur-xl rounded-xl p-4 border border-white/10 shadow-lg"
                dir={isRTL ? 'rtl' : 'ltr'}
              >
                <div className={`flex items-center gap-2 text-xs text-muted-foreground mb-1 ${isRTL ? 'flex-row-reverse' : ''}`}>
                  <Flame className="h-3 w-3 text-orange-500" />
                  {texts.streak}
                </div>
                <div className={`text-2xl font-bold ${isRTL ? 'text-right' : 'text-left'}`}>{stats.streak} <span className="text-lg">🔥</span></div>
              </motion.div>
              
              <motion.div 
                whileHover={{ scale: 1.02 }}
                className="bg-background/60 backdrop-blur-xl rounded-xl p-4 border border-white/10 shadow-lg"
                dir={isRTL ? 'rtl' : 'ltr'}
              >
                <div className={`flex items-center gap-2 text-xs text-muted-foreground mb-1 ${isRTL ? 'flex-row-reverse' : ''}`}>
                  {getTrendIcon()}
                  {texts.trend}
                </div>
                <div className={`text-xl font-bold ${stats.trend === 'improving' ? 'text-emerald-500' : stats.trend === 'declining' ? 'text-red-500' : 'text-yellow-500'} ${isRTL ? 'text-right' : 'text-left'}`}>
                  {stats.trend === 'improving' ? texts.improving : stats.trend === 'declining' ? texts.declining : texts.stable}
                </div>
              </motion.div>
            </div>
            
            <div className={`mt-4 flex items-center justify-center p-3 rounded-xl bg-background/40 backdrop-blur-sm border border-white/10 ${isRTL ? 'flex-row-reverse' : ''}`} dir={isRTL ? 'rtl' : 'ltr'}>
              <div className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                <Shield className="h-4 w-4 text-emerald-500" />
                <span className={`text-sm text-muted-foreground ${isRTL ? 'text-right' : 'text-left'}`}>{texts.privacyNote}</span>
              </div>
            </div>
          </div>
        </motion.div>

        <Tabs defaultValue="checkin" className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
          <TabsList className="grid w-full grid-cols-4 bg-gradient-to-r from-rose-500/10 via-pink-500/10 to-purple-500/10 backdrop-blur-xl h-14 p-1.5 border-2 border-rose-500/20 rounded-xl shadow-lg">
            <TabsTrigger 
              value="checkin" 
              className={`data-[state=active]:bg-gradient-to-r data-[state=active]:from-rose-500 data-[state=active]:via-pink-500 data-[state=active]:to-pink-600 data-[state=active]:text-white data-[state=active]:shadow-xl data-[state=active]:shadow-rose-500/30 flex items-center justify-center gap-2 rounded-lg transition-all duration-300 hover:bg-rose-500/20 ${isRTL ? 'flex-row-reverse' : ''}`}
            >
              <Heart className="h-4 w-4" />
              <span className="font-semibold">{texts.checkIn}</span>
            </TabsTrigger>
            <TabsTrigger 
              value="goals" 
              className={`data-[state=active]:bg-gradient-to-r data-[state=active]:from-rose-500 data-[state=active]:via-pink-500 data-[state=active]:to-pink-600 data-[state=active]:text-white data-[state=active]:shadow-xl data-[state=active]:shadow-rose-500/30 flex items-center justify-center gap-2 rounded-lg transition-all duration-300 hover:bg-rose-500/20 ${isRTL ? 'flex-row-reverse' : ''}`}
            >
              <Target className="h-4 w-4" />
              <span className="font-semibold">{texts.goals}</span>
            </TabsTrigger>
            <TabsTrigger 
              value="history" 
              className={`data-[state=active]:bg-gradient-to-r data-[state=active]:from-rose-500 data-[state=active]:via-pink-500 data-[state=active]:to-pink-600 data-[state=active]:text-white data-[state=active]:shadow-xl data-[state=active]:shadow-rose-500/30 flex items-center justify-center gap-2 rounded-lg transition-all duration-300 hover:bg-rose-500/20 ${isRTL ? 'flex-row-reverse' : ''}`}
            >
              <BarChart3 className="h-4 w-4" />
              <span className="font-semibold">{texts.history}</span>
            </TabsTrigger>
            <TabsTrigger 
              value="resources" 
              className={`data-[state=active]:bg-gradient-to-r data-[state=active]:from-rose-500 data-[state=active]:via-pink-500 data-[state=active]:to-pink-600 data-[state=active]:text-white data-[state=active]:shadow-xl data-[state=active]:shadow-rose-500/30 flex items-center justify-center gap-2 rounded-lg transition-all duration-300 hover:bg-rose-500/20 ${isRTL ? 'flex-row-reverse' : ''}`}
            >
              <BookOpen className="h-4 w-4" />
              <span className="font-semibold">{texts.resources}</span>
            </TabsTrigger>
          </TabsList>

          {/* Check-in Tab */}
          <TabsContent value="checkin" className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
            {/* Show AI Insight always if available */}
            {(analysis || savedAnalysis) && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <Card className="border-2 border-purple-500/20 bg-gradient-to-br from-purple-500/5 via-pink-500/5 to-rose-500/5 shadow-xl overflow-hidden relative" dir={isRTL ? 'rtl' : 'ltr'}>
                  <div className={`absolute top-0 ${isRTL ? 'left-0' : 'right-0'} w-96 h-96 bg-purple-500/5 rounded-full blur-3xl`} />
                  <div className={`absolute bottom-0 ${isRTL ? 'right-0' : 'left-0'} w-64 h-64 bg-pink-500/5 rounded-full blur-3xl`} />
                  <CardHeader className="relative" dir={isRTL ? 'rtl' : 'ltr'}>
                    <CardTitle className={`flex items-center gap-3 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                      <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500/60 to-pink-500/60 shadow-lg">
                        <Sparkles className="h-5 w-5 text-white/90" />
                      </div>
                      <span className={`text-xl font-bold ${isRTL ? 'text-right' : 'text-left'}`}>{texts.aiInsight}</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6 relative">
                    {(() => {
                      const currentAnalysis = analysis || savedAnalysis;
                      return (
                        <>
                          {/* Wellness Score */}
                          <div className={`flex items-center gap-6 ${isRTL ? 'flex-row-reverse' : ''}`}>
                            <div className="relative flex-shrink-0">
                              <svg className="w-32 h-32 transform -rotate-90">
                                <circle
                                  cx="64"
                                  cy="64"
                                  r="56"
                                  stroke="currentColor"
                                  strokeWidth="12"
                                  fill="none"
                                  className="text-muted/20"
                                />
                                <motion.circle
                                  cx="64"
                                  cy="64"
                                  r="56"
                                  stroke="url(#gradient-wellness-main)"
                                  strokeWidth="12"
                                  fill="none"
                                  strokeLinecap="round"
                                  initial={{ strokeDasharray: "0 352" }}
                                  animate={{ strokeDasharray: `${(currentAnalysis.wellness_score / 100) * 352} 352` }}
                                  transition={{ duration: 1, ease: "easeOut" }}
                                />
                                <defs>
                                  <linearGradient id="gradient-wellness-main" x1="0%" y1="0%" x2="100%" y2="0%">
                                    <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.7" />
                                    <stop offset="100%" stopColor="#a855f7" stopOpacity="0.7" />
                                  </linearGradient>
                                </defs>
                              </svg>
                              <div className="absolute inset-0 flex flex-col items-center justify-center">
                                <span className={`text-3xl font-bold ${getWellnessColorClass(currentAnalysis.wellness_color)}`}>
                                  {currentAnalysis.wellness_score}
                                </span>
                                <span className="text-xs text-muted-foreground">{texts.wellnessScore}</span>
                              </div>
                            </div>
                            
                            <div className={`flex-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                              <h4 className={`text-xl font-bold mb-4 ${getWellnessColorClass(currentAnalysis.wellness_color)}`}>
                                {currentAnalysis.wellness_level}
                              </h4>
                              <div className="space-y-3">
                                <div className={`flex items-center justify-between text-sm ${isRTL ? 'flex-row-reverse' : ''}`}>
                                  <span className="text-muted-foreground font-medium">{isRTL ? 'المزاج' : 'Mood'}</span>
                                  <div className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                                    <Progress value={currentAnalysis.breakdown.mood} className={`h-2 ${isRTL ? 'w-32' : 'w-32'}`} />
                                    <span className="text-xs font-bold text-primary w-8">{currentAnalysis.breakdown.mood}%</span>
                                  </div>
                                </div>
                                <div className={`flex items-center justify-between text-sm ${isRTL ? 'flex-row-reverse' : ''}`}>
                                  <span className="text-muted-foreground font-medium">{isRTL ? 'التوتر' : 'Stress'}</span>
                                  <div className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                                    <Progress value={currentAnalysis.breakdown.stress} className="h-2 w-32" />
                                    <span className="text-xs font-bold text-primary w-8">{currentAnalysis.breakdown.stress}%</span>
                                  </div>
                                </div>
                                <div className={`flex items-center justify-between text-sm ${isRTL ? 'flex-row-reverse' : ''}`}>
                                  <span className="text-muted-foreground font-medium">{isRTL ? 'النوم' : 'Sleep'}</span>
                                  <div className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                                    <Progress value={currentAnalysis.breakdown.sleep} className="h-2 w-32" />
                                    <span className="text-xs font-bold text-primary w-8">{currentAnalysis.breakdown.sleep}%</span>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* AI Advice - Enhanced */}
                          <div className="relative p-6 rounded-xl bg-gradient-to-br from-amber-500/10 via-orange-500/10 to-yellow-500/10 border-2 border-amber-500/20 shadow-lg">
                            <div className={`flex items-start gap-3 ${isRTL ? 'flex-row-reverse' : ''} pb-10`}>
                              <div className="p-2 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 shadow-lg flex-shrink-0">
                                <Lightbulb className="h-5 w-5 text-white" />
                              </div>
                              <div className={`flex-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                                <h5 className="font-semibold mb-3 text-amber-600 dark:text-amber-400">{texts.advice}</h5>
                                <div className={`text-sm leading-7 whitespace-pre-wrap ${isRTL ? 'font-normal' : ''}`} style={{ lineHeight: '2', wordSpacing: isRTL ? '0.1em' : 'normal' }}>
                                  {cleanAdviceText(currentAnalysis.advice)}
                                </div>
                              </div>
                            </div>
                            <div className={`absolute bottom-2 ${isRTL ? 'left-2' : 'right-2'}`}>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={handleCopyAdvice}
                                className={`h-8 w-8 p-0 ${isRTL ? 'flex-row-reverse' : ''}`}
                                title={texts.copyAdvice}
                              >
                                {copied ? (
                                  <Check className="h-4 w-4 text-emerald-500" />
                                ) : (
                                  <Copy className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                                )}
                              </Button>
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </CardContent>
                </Card>
              </motion.div>
            )}

            <AnimatePresence mode="wait">
              {hasCheckedInToday && !allowRecheck ? (
                <motion.div
                  key="checked-in"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="space-y-6"
                >
                  <Card className="border-emerald-500/30 bg-gradient-to-br from-emerald-500/10 to-green-500/10" dir={isRTL ? 'rtl' : 'ltr'}>
                    <CardContent className="flex flex-col items-center justify-center py-12" dir={isRTL ? 'rtl' : 'ltr'}>
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', bounce: 0.5 }}
                      >
                        <CheckCircle className="h-20 w-20 text-emerald-500 mb-4" />
                      </motion.div>
                      <h3 className={`text-2xl font-bold text-emerald-500 ${isRTL ? 'text-right' : 'text-center'}`}>{texts.alreadyCheckedIn}</h3>
                      <p className={`text-muted-foreground mt-2 ${isRTL ? 'text-right' : 'text-center'} max-w-md mb-6`}>
                        {texts.comeBackTomorrow}
                      </p>
                      <Button
                        onClick={() => setAllowRecheck(true)}
                        variant="outline"
                        className={`bg-background/60 backdrop-blur-sm ${isRTL ? 'flex-row-reverse' : ''}`}
                      >
                        <RefreshCw className={`h-4 w-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                        {texts.recheckIn}
                      </Button>
                      <p className={`text-xs text-muted-foreground mt-2 ${isRTL ? 'text-right' : 'text-center'}`}>
                        {texts.recheckInDesc}
                      </p>
                    </CardContent>
                  </Card>
                </motion.div>
              ) : (
                <motion.div
                  key="checkin-form"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="grid grid-cols-1 lg:grid-cols-3 gap-6"
                >
                  <div className="lg:col-span-2 space-y-6">
                    {/* Mood Selection */}
                    <Card dir={isRTL ? 'rtl' : 'ltr'}>
                      <CardHeader>
                        <CardTitle className={`flex items-center gap-2 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                          <Smile className="h-5 w-5 text-rose-500" />
                          {texts.howAreYou}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="flex justify-between gap-2" dir={isRTL ? 'rtl' : 'ltr'}>
                          {moodOptions.map((mood) => (
                            <motion.button
                              key={mood.value}
                              whileHover={{ scale: 1.08, y: -4 }}
                              whileTap={{ scale: 0.95 }}
                              onClick={() => setSelectedMood(mood.value)}
                              className={`flex-1 p-4 rounded-xl transition-all duration-300 ${
                                selectedMood === mood.value
                                  ? `bg-gradient-to-br ${mood.color} text-white shadow-xl shadow-primary/20`
                                  : `${mood.bg} hover:bg-muted/80 dark:hover:bg-muted/60 hover:border-2 hover:border-primary/30`
                              }`}
                            >
                              <motion.div 
                                className="text-4xl mb-2"
                                animate={selectedMood === mood.value ? { scale: [1, 1.2, 1] } : {}}
                                transition={{ duration: 0.3 }}
                              >
                                {mood.emoji}
                              </motion.div>
                              <div className="text-xs font-medium">
                                {isRTL ? mood.label_ar : mood.label}
                              </div>
                            </motion.button>
                          ))}
                        </div>
                      </CardContent>
                    </Card>

                    {/* Energy Level */}
                    <Card dir={isRTL ? 'rtl' : 'ltr'}>
                      <CardHeader dir={isRTL ? 'rtl' : 'ltr'}>
                        <CardTitle className={`flex items-center gap-2 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                          <Battery className="h-5 w-5 text-amber-500" />
                          <span className={isRTL ? 'text-right' : 'text-left'}>{texts.energyLevel}</span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="flex justify-between gap-2" dir={isRTL ? 'rtl' : 'ltr'}>
                          {energyOptions.map((energy) => (
                            <motion.button
                              key={energy.value}
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              onClick={() => setSelectedEnergy(energy.value)}
                              className={`flex-1 p-3 rounded-xl transition-all ${
                                selectedEnergy === energy.value
                                  ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg'
                                  : 'bg-amber-500/10 hover:bg-amber-500/20 dark:hover:bg-amber-500/30 hover:border-2 hover:border-amber-500/40'
                              }`}
                            >
                              <div className="text-2xl mb-1">{energy.emoji}</div>
                              <div className="text-xs">{isRTL ? energy.label_ar : energy.label}</div>
                            </motion.button>
                          ))}
                        </div>
                      </CardContent>
                    </Card>

                    {/* Focus Level */}
                    <Card dir={isRTL ? 'rtl' : 'ltr'}>
                      <CardHeader dir={isRTL ? 'rtl' : 'ltr'}>
                        <CardTitle className={`flex items-center gap-2 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                          <Target className="h-5 w-5 text-blue-500" />
                          <span className={isRTL ? 'text-right' : 'text-left'}>{texts.focusLevel}</span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="flex justify-between gap-2" dir={isRTL ? 'rtl' : 'ltr'}>
                          {focusOptions.map((focus) => (
                            <motion.button
                              key={focus.value}
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              onClick={() => setSelectedFocus(focus.value)}
                              className={`flex-1 p-3 rounded-xl transition-all ${
                                selectedFocus === focus.value
                                  ? 'bg-gradient-to-br from-blue-400 to-indigo-500 text-white shadow-lg'
                                  : 'bg-blue-500/10 hover:bg-blue-500/20 dark:hover:bg-blue-500/30 hover:border-2 hover:border-blue-500/40'
                              }`}
                            >
                              <div className="text-2xl mb-1">{focus.emoji}</div>
                              <div className="text-xs">{isRTL ? focus.label_ar : focus.label}</div>
                            </motion.button>
                          ))}
                        </div>
                      </CardContent>
                    </Card>

                    {/* Stress Level */}
                    <Card dir={isRTL ? 'rtl' : 'ltr'}>
                      <CardHeader dir={isRTL ? 'rtl' : 'ltr'}>
                        <CardTitle className={`flex items-center gap-2 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                          <Brain className="h-5 w-5 text-purple-500" />
                          <span className={isRTL ? 'text-right' : 'text-left'}>{texts.stressLevel}</span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4" dir={isRTL ? 'rtl' : 'ltr'}>
                          <div className="relative pt-8 pb-2">
                            <div 
                              className={`absolute top-0 text-3xl transition-all duration-300 ease-out pointer-events-none z-10 ${isRTL ? 'right' : 'left'}`}
                              style={isRTL ? {
                                right: `calc(${(stressLevel[0] - 1) / 9 * 100}% - 20px)`,
                                transform: 'translateX(0)'
                              } : {
                                left: `calc(${(stressLevel[0] - 1) / 9 * 100}% - 20px)`,
                                transform: 'translateX(0)'
                              }}
                            >
                              {stressLevel[0] <= 3 ? '😌' : stressLevel[0] <= 6 ? '😐' : stressLevel[0] <= 8 ? '😰' : '🤯'}
                            </div>
                            <Slider 
                              value={stressLevel} 
                              onValueChange={setStressLevel} 
                              max={10} 
                              min={1} 
                              step={1}
                              className="py-4"
                            />
                          </div>
                          <div className={`flex justify-between text-sm ${isRTL ? 'flex-row-reverse' : ''}`}>
                            <span className={`flex items-center gap-1 text-emerald-500 ${isRTL ? 'flex-row-reverse' : ''}`}>
                              <Smile className="h-4 w-4" />
                              {texts.low}
                            </span>
                            <span className={`text-3xl font-bold ${
                              stressLevel[0] <= 3 ? 'text-emerald-500' : 
                              stressLevel[0] <= 6 ? 'text-yellow-500' : 'text-red-500'
                            }`}>
                              {stressLevel[0]}/10
                            </span>
                            <span className={`flex items-center gap-1 text-red-500 ${isRTL ? 'flex-row-reverse' : ''}`}>
                              <Frown className="h-4 w-4" />
                              {texts.high}
                            </span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Sleep Hours */}
                    <Card dir={isRTL ? 'rtl' : 'ltr'}>
                      <CardHeader dir={isRTL ? 'rtl' : 'ltr'}>
                        <CardTitle className={`flex items-center gap-2 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                          <Moon className="h-5 w-5 text-indigo-500" />
                          <span className={isRTL ? 'text-right' : 'text-left'}>{texts.sleepQuality}</span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4" dir={isRTL ? 'rtl' : 'ltr'}>
                          <Slider 
                            value={sleepHours} 
                            onValueChange={setSleepHours} 
                            max={12} 
                            min={1} 
                            step={0.5}
                          />
                          <div className={`text-center ${isRTL ? 'text-right' : 'text-left'}`}>
                            <span className={`text-4xl font-bold ${
                              sleepHours[0] >= 7 ? 'text-emerald-500' : 
                              sleepHours[0] >= 5 ? 'text-yellow-500' : 'text-red-500'
                            }`}>
                              {sleepHours[0]}
                            </span>
                            <span className={`text-muted-foreground ${isRTL ? 'mr-2' : 'ml-2'}`}>{texts.hours}</span>
                            <div className={`text-sm mt-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                              {sleepHours[0] >= 7 ? '😴 ' + (isRTL ? 'نوم جيد!' : 'Good sleep!') : 
                               sleepHours[0] >= 5 ? '😐 ' + (isRTL ? 'يمكن أفضل' : 'Could be better') : 
                               '⚠️ ' + (isRTL ? 'حاول النوم أكثر' : 'Try to sleep more')}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Notes */}
                    <Card dir={isRTL ? 'rtl' : 'ltr'}>
                      <CardHeader dir={isRTL ? 'rtl' : 'ltr'}>
                        <CardTitle className={isRTL ? 'text-right' : 'text-left'}>{texts.additionalNotes}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <Textarea
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder={texts.notesPlaceholder}
                          className={`min-h-[120px] bg-muted/30 border-muted ${isRTL ? 'text-right' : 'text-left'}`}
                          dir={isRTL ? 'rtl' : 'ltr'}
                        />
                      </CardContent>
                    </Card>

                    {/* Submit */}
                    <motion.div whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }} dir={isRTL ? 'rtl' : 'ltr'}>
                      <Button 
                        onClick={handleSubmit}
                        disabled={!selectedMood || isSubmitting || isAnalyzing}
                        className={`w-full h-16 text-lg bg-gradient-to-r from-rose-500 via-pink-500 to-purple-600 hover:from-rose-600 hover:via-pink-600 hover:to-purple-700 shadow-xl shadow-rose-500/30 ${isRTL ? 'flex-row-reverse' : ''}`}
                      >
                        {isSubmitting || isAnalyzing ? (
                          <>
                            <Loader2 className={`h-5 w-5 animate-spin ${isRTL ? 'ml-2' : 'mr-2'}`} />
                            {texts.submitting}
                          </>
                        ) : (
                          <>
                            <Sparkles className={`h-5 w-5 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                            {texts.submit}
                          </>
                        )}
                      </Button>
                    </motion.div>
                  </div>

                  {/* Sidebar with quick stats and tips */}
                  <div className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
                    {/* Today's Quick Tips */}
                    <Card className="bg-gradient-to-br from-amber-500/10 to-orange-500/10 border-amber-500/20" dir={isRTL ? 'rtl' : 'ltr'}>
                      <CardHeader>
                        <CardTitle className={`flex items-center gap-2 text-amber-600 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                          <Lightbulb className="h-5 w-5" />
                          {isRTL ? 'نصائح سريعة' : 'Quick Tips'}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {[
                          { icon: Sun, tip: isRTL ? 'احصل على 15 دقيقة من ضوء الشمس' : 'Get 15 min of sunlight' },
                          { icon: Droplets, tip: isRTL ? 'اشرب كوب ماء الآن' : 'Drink a glass of water' },
                          { icon: Activity, tip: isRTL ? 'تمدد لمدة 5 دقائق' : 'Stretch for 5 minutes' },
                          { icon: Eye, tip: isRTL ? 'ابعد نظرك عن الشاشة' : 'Look away from screen' },
                        ].map((item, i) => (
                          <motion.div
                            key={i}
                            initial={{ opacity: 0, x: isRTL ? 20 : -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: i * 0.1 }}
                            className={`flex items-center gap-3 p-3 rounded-lg bg-background/60 backdrop-blur ${isRTL ? 'flex-row-reverse text-right' : ''}`}
                          >
                            <item.icon className="h-4 w-4 text-amber-500 flex-shrink-0" />
                            <span className={`text-sm ${isRTL ? 'text-right' : 'text-left'}`}>{item.tip}</span>
                          </motion.div>
                        ))}
                      </CardContent>
                    </Card>

                    {/* Streak Card */}
                    <Card className="bg-gradient-to-br from-orange-500/10 to-red-500/10 border-orange-500/20" dir={isRTL ? 'rtl' : 'ltr'}>
                      <CardContent className={`pt-6 ${isRTL ? 'text-right' : 'text-center'}`} dir={isRTL ? 'rtl' : 'ltr'}>
                        <motion.div
                          animate={{ scale: [1, 1.1, 1] }}
                          transition={{ duration: 2, repeat: Infinity }}
                          className="text-6xl mb-2"
                        >
                          🔥
                        </motion.div>
                        <h3 className={`text-2xl font-bold ${isRTL ? 'text-right' : 'text-center'}`}>{stats.streak} {isRTL ? 'أيام' : 'Days'}</h3>
                        <p className={`text-sm text-muted-foreground ${isRTL ? 'text-right' : 'text-center'}`}>
                          {isRTL ? 'استمر في تسجيل حالتك!' : 'Keep your streak going!'}
                        </p>
                      </CardContent>
                    </Card>

                    {/* Recent Check-ins Mini */}
                    <Card dir={isRTL ? 'rtl' : 'ltr'}>
                      <CardHeader className="pb-2" dir={isRTL ? 'rtl' : 'ltr'}>
                        <CardTitle className={`text-sm flex items-center gap-2 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                          <Clock className="h-4 w-4" />
                          <span className={isRTL ? 'text-right' : 'text-left'}>{isRTL ? 'آخر التسجيلات' : 'Recent Check-ins'}</span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {checkins.length === 0 ? (
                          <p className={`text-sm text-muted-foreground ${isRTL ? 'text-right' : 'text-center'} py-4`}>
                            {texts.noDataYet}
                          </p>
                        ) : (
                          <div className="space-y-2">
                            {checkins.slice(0, 3).map((c, i) => {
                              const mood = moodOptions.find(m => m.value === c.mood_score);
                              return (
                                <div key={c.id} className={`flex items-center justify-between p-2 rounded-lg bg-muted/30 ${isRTL ? 'flex-row-reverse' : ''}`}>
                                  <span className="text-2xl">{mood?.emoji}</span>
                                  <span className={`text-xs text-muted-foreground ${isRTL ? 'text-right' : 'text-left'}`}>
                                    {new Date(c.created_at).toLocaleDateString(isRTL ? 'ar' : 'en', { weekday: 'short' })}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </TabsContent>

          {/* Goals Tab */}
          <TabsContent value="goals" className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
            {/* Goals Summary - Enhanced */}
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Card className="bg-gradient-to-br from-emerald-500/10 via-green-500/10 to-teal-500/10 border-emerald-500/30 shadow-xl overflow-hidden relative" dir={isRTL ? 'rtl' : 'ltr'}>
                <div className={`absolute top-0 ${isRTL ? 'left-0' : 'right-0'} w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl`} />
                <div className={`absolute bottom-0 ${isRTL ? 'right-0' : 'left-0'} w-48 h-48 bg-teal-500/10 rounded-full blur-3xl`} />
                <CardContent className="pt-6 relative" dir={isRTL ? 'rtl' : 'ltr'}>
                  <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                    <div className={`flex items-center gap-4 ${isRTL ? 'flex-row-reverse' : ''}`}>
                      <motion.div
                        animate={{ rotate: [0, 10, -10, 0] }}
                        transition={{ duration: 2, repeat: Infinity, repeatDelay: 3 }}
                        className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 shadow-lg shadow-emerald-500/30"
                      >
                        <Award className="h-8 w-8 text-white" />
                      </motion.div>
                      <div className={isRTL ? 'text-right' : 'text-left'}>
                        <h3 className="text-3xl font-bold bg-gradient-to-r from-emerald-600 to-green-600 bg-clip-text text-transparent">
                          {Object.values(dailyGoals).filter((v, i) => v >= wellnessGoals[i]?.target).length}/{wellnessGoals.length}
                        </h3>
                        <p className={`text-sm text-muted-foreground mt-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                          {isRTL ? 'أهداف مكتملة اليوم 🎯' : 'Goals completed today 🎯'}
                        </p>
                      </div>
                    </div>
                    <Button 
                      variant="outline" 
                      onClick={() => {
                        setDailyGoals({ sleep: 0, water: 0, break: 0, exercise: 0 });
                        setCompletedGoals(new Set());
                      }}
                      className={`bg-background/60 backdrop-blur-sm ${isRTL ? 'flex-row-reverse' : ''}`}
                    >
                      <RefreshCw className={`h-4 w-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                      {isRTL ? 'إعادة تعيين' : 'Reset'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {wellnessGoals.map((goal, index) => {
                const progress = Math.min((dailyGoals[goal.id] / goal.target) * 100, 100);
                const isCompleted = dailyGoals[goal.id] >= goal.target;
                const goalColors: Record<string, string> = {
                  sleep: 'from-indigo-500/10 via-purple-500/10 to-pink-500/10 border-indigo-500/20',
                  water: 'from-blue-500/10 via-cyan-500/10 to-teal-500/10 border-blue-500/20',
                  break: 'from-amber-500/10 via-orange-500/10 to-red-500/10 border-amber-500/20',
                  exercise: 'from-emerald-500/10 via-green-500/10 to-lime-500/10 border-emerald-500/20',
                };
                const iconColors: Record<string, string> = {
                  sleep: 'text-indigo-400',
                  water: 'text-blue-400',
                  break: 'text-amber-400',
                  exercise: 'text-emerald-400',
                };
                
                return (
                  <motion.div
                    key={goal.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                    whileHover={{ scale: 1.02 }}
                  >
                    <Card className={`overflow-hidden border-2 transition-all duration-300 ${
                      isCompleted 
                        ? `bg-gradient-to-br ${goalColors[goal.id]} shadow-xl shadow-emerald-500/20` 
                        : 'bg-background/60 backdrop-blur-sm'
                    }`}>
                      <div className={`absolute top-0 ${isRTL ? 'left-0' : 'right-0'} w-32 h-32 ${goalColors[goal.id].split(' ')[0]} rounded-full blur-2xl opacity-50`} />
                      <CardHeader className="pb-3 relative" dir={isRTL ? 'rtl' : 'ltr'}>
                        <CardTitle className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <div className={`flex items-center gap-3 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                            <div className={`p-3 rounded-xl bg-gradient-to-br ${goalColors[goal.id].split(' ')[0]} ${iconColors[goal.id]} shadow-md opacity-80`}>
                              <goal.icon className="h-6 w-6" />
                            </div>
                            <div className={isRTL ? 'text-right' : 'text-left'}>
                              <span className="text-lg font-bold">{isRTL ? goal.title_ar : goal.title}</span>
                            </div>
                          </div>
                          <Badge 
                            variant={isCompleted ? 'default' : 'secondary'}
                            className={`text-sm font-bold ${isCompleted ? 'bg-gradient-to-r from-emerald-500 to-green-600' : ''}`}
                          >
                            {dailyGoals[goal.id]}/{goal.target}{goal.unit}
                          </Badge>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4 relative" dir={isRTL ? 'rtl' : 'ltr'}>
                        <div className="space-y-2">
                          <div className={`flex items-center justify-between text-xs ${isRTL ? 'flex-row-reverse' : ''}`}>
                            <span className={`text-muted-foreground ${isRTL ? 'text-right' : 'text-left'}`}>{isRTL ? 'التقدم' : 'Progress'}</span>
                            <span className={`font-bold text-primary ${isRTL ? 'text-right' : 'text-left'}`}>{Math.round(progress)}%</span>
                          </div>
                          <div className="relative h-4 bg-muted rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${progress}%` }}
                              transition={{ duration: 1, ease: "easeOut" }}
                              className={`h-full bg-gradient-to-r ${
                                goal.id === 'sleep' ? 'from-indigo-400/70 to-purple-500/70' :
                                goal.id === 'water' ? 'from-blue-400/70 to-cyan-500/70' :
                                goal.id === 'break' ? 'from-amber-400/70 to-orange-500/70' :
                                'from-emerald-400/70 to-green-500/70'
                              } rounded-full shadow-md`}
                            />
                            {isCompleted && (
                              <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: [0, 1, 0] }}
                                transition={{ duration: 2, repeat: Infinity }}
                                className="absolute inset-0 bg-white/30"
                              />
                            )}
                          </div>
                        </div>
                        <div className={`flex gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => updateGoal(goal.id, Math.max(0, dailyGoals[goal.id] - 1))}
                            className="flex-1"
                          >
                            -
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1"
                            onClick={() => updateGoal(goal.id, dailyGoals[goal.id] + 1)}
                          >
                            +1 {goal.unit}
                          </Button>
                          <Button
                            size="sm"
                            variant={isCompleted ? 'default' : 'secondary'}
                            onClick={() => updateGoal(goal.id, goal.target)}
                            className={`${isCompleted ? 'bg-gradient-to-r from-emerald-500 to-green-600' : ''}`}
                          >
                            <CheckCircle className={`h-4 w-4 ${isRTL ? 'ml-1' : 'mr-1'}`} />
                            {isRTL ? 'إكمال' : 'Complete'}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="history" className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
            {checkins.length === 0 ? (
              <Card className="border-dashed" dir={isRTL ? 'rtl' : 'ltr'}>
                <CardContent className="flex flex-col items-center justify-center py-16" dir={isRTL ? 'rtl' : 'ltr'}>
                  <motion.div
                    animate={{ scale: [1, 1.1, 1] }}
                    transition={{ duration: 2, repeat: Infinity }}
                  >
                    <BarChart3 className="h-20 w-20 text-muted-foreground mb-4 opacity-50" />
                  </motion.div>
                  <h3 className={`text-xl font-semibold mb-2 ${isRTL ? 'text-right' : 'text-center'}`}>{texts.noDataYet}</h3>
                  <p className={`text-muted-foreground ${isRTL ? 'text-right' : 'text-center'} max-w-md`}>
                    {isRTL ? 'ابدأ بتسجيل حالتك اليومية لرؤية التحليلات والإحصائيات' : 'Start logging your daily check-ins to see analytics and statistics'}
                  </p>
                </CardContent>
              </Card>
            ) : (
              <>
                {/* Mood Trend Chart - Enhanced */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <Card className="border-2 border-rose-500/20 bg-gradient-to-br from-rose-500/5 via-pink-500/5 to-purple-500/5 shadow-xl overflow-hidden relative" dir={isRTL ? 'rtl' : 'ltr'}>
                    <div className={`absolute top-0 ${isRTL ? 'left-0' : 'right-0'} w-96 h-96 bg-rose-500/10 rounded-full blur-3xl`} />
                    <CardHeader className="relative" dir={isRTL ? 'rtl' : 'ltr'}>
                      <CardTitle className={`flex flex-col gap-2 ${isRTL ? 'items-end' : 'items-start'}`}>
                        <div className={`flex items-center gap-3 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                          <div className="p-2 rounded-lg bg-gradient-to-br from-rose-500 to-pink-600 shadow-lg">
                            <TrendingUp className="h-5 w-5 text-white" />
                          </div>
                          <span className={`text-xl font-bold ${isRTL ? 'text-right' : 'text-left'}`}>{texts.moodTrend}</span>
                        </div>
                        <span className={`text-sm text-muted-foreground ${isRTL ? 'text-right mr-11' : 'text-left ml-11'}`}>
                          {stats.totalCheckins} {texts.totalCheckins}
                        </span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="relative">
                      <div className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={chartData}>
                            <defs>
                              <linearGradient id="moodGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.4}/>
                                <stop offset="50%" stopColor="#ec4899" stopOpacity={0.2}/>
                                <stop offset="95%" stopColor="#a855f7" stopOpacity={0}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
                            <XAxis 
                              dataKey="day" 
                              tick={{ fontSize: 12 }} 
                              style={{ direction: isRTL ? 'rtl' : 'ltr' }}
                            />
                            <YAxis domain={[0, 5]} tick={{ fontSize: 12 }} />
                            <Tooltip 
                              contentStyle={{ 
                                backgroundColor: 'hsl(var(--background))', 
                                border: '1px solid hsl(var(--border))',
                                borderRadius: '12px',
                                boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
                                direction: isRTL ? 'rtl' : 'ltr'
                              }} 
                            />
                            <Area
                              type="monotone"
                              dataKey="mood"
                              stroke="#f43f5e"
                              strokeWidth={3}
                              fill="url(#moodGradient)"
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Stress Chart - Enhanced */}
                  <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 }}
                  >
                    <Card className="border-2 border-purple-500/20 bg-gradient-to-br from-purple-500/5 via-indigo-500/5 to-blue-500/5 shadow-xl overflow-hidden relative hover:border-purple-500/40 hover:from-purple-500/10 hover:via-indigo-500/10 hover:to-blue-500/10 dark:hover:from-purple-500/15 dark:hover:via-indigo-500/15 dark:hover:to-blue-500/15 transition-all duration-300" dir={isRTL ? 'rtl' : 'ltr'}>
                      <div className={`absolute top-0 ${isRTL ? 'right-0' : 'left-0'} w-64 h-64 bg-purple-500/10 rounded-full blur-3xl`} />
                      <CardHeader className="relative" dir={isRTL ? 'rtl' : 'ltr'}>
                        <CardTitle className={`flex items-center gap-3 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                          <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500 to-indigo-600 shadow-lg">
                            <Brain className="h-5 w-5 text-white" />
                          </div>
                          <span className={`text-lg font-bold ${isRTL ? 'text-right' : 'text-left'}`}>{texts.stressTrend}</span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="relative">
                        <div className="h-[250px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData}>
                              <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
                              <XAxis 
                                dataKey="day" 
                                tick={{ fontSize: 12 }} 
                                style={{ direction: isRTL ? 'rtl' : 'ltr' }}
                              />
                              <YAxis domain={[0, 10]} tick={{ fontSize: 12 }} />
                              <Tooltip 
                                contentStyle={{ 
                                  backgroundColor: 'hsl(var(--background))', 
                                  border: '1px solid hsl(var(--border))',
                                  borderRadius: '12px',
                                  direction: isRTL ? 'rtl' : 'ltr'
                                }} 
                              />
                              <Bar dataKey="stress" radius={[8, 8, 0, 0]}>
                                {chartData.map((entry, index) => (
                                  <Cell 
                                    key={index} 
                                    fill={entry.stress <= 3 ? '#10b981' : entry.stress <= 6 ? '#f59e0b' : '#ef4444'} 
                                  />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>

                  {/* Sleep Chart - Enhanced */}
                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 }}
                  >
                    <Card className="border-2 border-indigo-500/20 bg-gradient-to-br from-indigo-500/5 via-blue-500/5 to-cyan-500/5 shadow-xl overflow-hidden relative" dir={isRTL ? 'rtl' : 'ltr'}>
                      <div className={`absolute top-0 ${isRTL ? 'left-0' : 'right-0'} w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl`} />
                      <CardHeader className="relative" dir={isRTL ? 'rtl' : 'ltr'}>
                        <CardTitle className={`flex items-center gap-3 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                          <div className="p-2 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 shadow-lg">
                            <Moon className="h-5 w-5 text-white" />
                          </div>
                          <span className={`text-lg font-bold ${isRTL ? 'text-right' : 'text-left'}`}>{texts.sleepTrend}</span>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="relative">
                        <div className="h-[250px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={chartData}>
                              <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
                              <XAxis 
                                dataKey="day" 
                                tick={{ fontSize: 12 }} 
                                style={{ direction: isRTL ? 'rtl' : 'ltr' }}
                              />
                              <YAxis domain={[0, 12]} tick={{ fontSize: 12 }} />
                              <Tooltip 
                                contentStyle={{ 
                                  backgroundColor: 'hsl(var(--background))', 
                                  border: '1px solid hsl(var(--border))',
                                  borderRadius: '12px',
                                  direction: isRTL ? 'rtl' : 'ltr'
                                }} 
                              />
                              <Line 
                                type="monotone" 
                                dataKey="sleep" 
                                stroke="#6366f1" 
                                strokeWidth={4}
                                dot={{ fill: '#6366f1', strokeWidth: 2, r: 5 }}
                                activeDot={{ r: 7 }}
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                </div>

                {/* History List - Enhanced */}
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                >
                  <Card className="shadow-xl overflow-hidden" dir={isRTL ? 'rtl' : 'ltr'}>
                    <CardHeader className="bg-gradient-to-r from-background to-muted/30" dir={isRTL ? 'rtl' : 'ltr'}>
                      <CardTitle className={`flex items-center gap-3 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                        <div className="p-2 rounded-lg bg-gradient-to-br from-primary to-primary/60 shadow-lg">
                          <Calendar className="h-5 w-5 text-white" />
                        </div>
                        <span className={isRTL ? 'text-right' : 'text-left'}>{isRTL ? 'سجل التسجيلات' : 'Check-in History'}</span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-6" dir={isRTL ? 'rtl' : 'ltr'}>
                      <div className="space-y-4">
                        {checkins.slice(0, 10).map((entry, index) => {
                          const mood = moodOptions.find(m => m.value === entry.mood_score);
                          return (
                            <motion.div
                              key={entry.id}
                              initial={{ opacity: 0, x: isRTL ? 20 : -20 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: index * 0.05 }}
                              whileHover={{ scale: 1.02 }}
                              className={`flex items-center gap-4 p-4 rounded-xl bg-gradient-to-r from-muted/50 to-background border border-border/50 hover:border-primary hover:bg-primary/5 hover:shadow-xl dark:hover:bg-primary/10 transition-all duration-300 ${
                                isRTL ? 'flex-row-reverse' : ''
                              }`}
                            >
                              <motion.div 
                                className="text-4xl"
                                animate={{ scale: [1, 1.1, 1] }}
                                transition={{ duration: 2, repeat: Infinity, delay: index * 0.2 }}
                              >
                                {mood?.emoji || '😐'}
                              </motion.div>
                              <div className={`flex-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                                <div className={`flex items-center gap-2 mb-2 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                                  <span className="font-semibold">
                                    {new Date(entry.created_at).toLocaleDateString(isRTL ? 'ar' : 'en', { 
                                      weekday: 'long', month: 'short', day: 'numeric' 
                                    })}
                                  </span>
                                  {entry.is_advisor_assigned && (
                                    <Badge variant="secondary" className="text-xs">
                                      {isRTL ? 'من المشرف' : 'Advisor'}
                                    </Badge>
                                  )}
                                </div>
                                <div className={`flex items-center gap-4 text-sm text-muted-foreground ${isRTL ? 'justify-end' : 'justify-start'}`}>
                                  <span className={`flex items-center gap-2 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                                    <Brain className="h-4 w-4 text-purple-500" />
                                    <span className="font-medium">{entry.stress_level}/10</span>
                                  </span>
                                  <span className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                                    <Moon className="h-4 w-4 text-indigo-500" />
                                    <span className="font-medium">{entry.sleep_hours}h</span>
                                  </span>
                                </div>
                                {entry.notes && (
                                  <p className={`text-sm text-muted-foreground mt-3 italic p-3 rounded-lg bg-muted/30 ${isRTL ? 'text-right' : 'text-left'}`}>
                                    "{entry.notes}"
                                  </p>
                                )}
                              </div>
                              <Badge className={`${mood?.color ? `bg-gradient-to-r ${mood.color}` : ''} text-white shadow-lg px-4 py-2`}>
                                {isRTL && mood?.label_ar ? mood.label_ar : mood?.label || '-'}
                              </Badge>
                            </motion.div>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              </>
            )}
          </TabsContent>

          {/* Resources Tab */}
          <TabsContent value="resources" className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {resources.map((resource, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                  whileHover={{ scale: 1.03 }}
                >
                  <Card 
                    className="hover:shadow-2xl transition-all cursor-pointer group h-full border-2 border-border/50 hover:border-primary bg-gradient-to-br from-background to-muted/20 hover:from-primary/5 hover:to-primary/10 hover:scale-[1.02] dark:hover:from-primary/10 dark:hover:to-primary/20" 
                    dir={isRTL ? 'rtl' : 'ltr'}
                    onClick={resource.onClick}
                  >
                    <CardContent className="p-6" dir={isRTL ? 'rtl' : 'ltr'}>
                      <div className={`flex items-start gap-4 ${isRTL ? 'flex-row-reverse' : ''}`}>
                        <motion.div 
                          className={`p-3 rounded-xl bg-gradient-to-br ${resource.color} text-white shadow-lg group-hover:shadow-2xl group-hover:scale-110 transition-all duration-300`}
                          whileHover={{ rotate: [0, -10, 10, 0] }}
                          transition={{ duration: 0.5 }}
                        >
                          <resource.icon className="h-6 w-6" />
                        </motion.div>
                        <div className={`flex-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                          <h3 className={`font-semibold group-hover:text-primary dark:group-hover:text-primary transition-colors duration-300 ${isRTL ? 'text-right' : 'text-left'}`}>
                            {isRTL ? resource.title_ar : resource.title}
                          </h3>
                          <p className={`text-sm text-muted-foreground mt-1 group-hover:text-foreground/80 transition-colors duration-300 ${isRTL ? 'text-right' : 'text-left'}`}>
                            {isRTL ? resource.description_ar : resource.description}
                          </p>
                          {resource.phone && (
                            <p className={`text-xs text-primary mt-2 font-medium group-hover:text-primary group-hover:font-semibold transition-all duration-300 ${isRTL ? 'text-right' : 'text-left'}`}>
                              📞 {resource.phone}
                            </p>
                          )}
                        </div>
                        <ExternalLink className={`h-4 w-4 text-primary opacity-0 group-hover:opacity-100 transition-opacity duration-300 ${isRTL ? 'mr-auto' : 'ml-auto'}`} />
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>

            {/* Emergency Card */}
            <Card className="border-2 border-red-500/30 bg-gradient-to-br from-red-500/10 via-orange-500/10 to-amber-500/10 shadow-xl overflow-hidden relative" dir={isRTL ? 'rtl' : 'ltr'}>
              <div className={`absolute top-0 ${isRTL ? 'left-0' : 'right-0'} w-64 h-64 bg-red-500/20 rounded-full blur-3xl`} />
              <CardContent className="p-6 relative" dir={isRTL ? 'rtl' : 'ltr'}>
                <div className={`flex items-start gap-4 ${isRTL ? 'flex-row-reverse' : ''}`}>
                  <motion.div 
                    className="p-4 rounded-xl bg-red-500 text-white shadow-lg"
                    animate={{ scale: [1, 1.1, 1] }}
                    transition={{ duration: 2, repeat: Infinity }}
                  >
                    <AlertTriangle className="h-6 w-6" />
                  </motion.div>
                  <div className={`flex-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                    <h3 className={`font-bold text-red-500 text-lg ${isRTL ? 'text-right' : 'text-left'}`}>
                      {isRTL ? 'هل تحتاج مساعدة فورية؟' : 'Need Immediate Help?'}
                    </h3>
                    <p className={`text-sm text-muted-foreground mt-2 ${isRTL ? 'text-right' : 'text-left'}`}>
                      {isRTL 
                        ? 'إذا كنت تعاني من أفكار إيذاء النفس، يرجى التواصل مع خط الدعم فوراً.'
                        : 'If you are experiencing thoughts of self-harm, please contact support immediately.'}
                    </p>
                    <Button 
                      variant="destructive" 
                      className={`mt-4 ${isRTL ? 'flex-row-reverse' : ''}`}
                      onClick={() => {
                        showDialog(
                          'Immediate Help',
                          'مساعدة فورية',
                          <div className={`space-y-4 ${isRTL ? 'text-right' : 'text-left'}`} dir={isRTL ? 'rtl' : 'ltr'}>
                            <p className="text-muted-foreground">
                              {isRTL 
                                ? 'إذا كنت تعاني من أفكار إيذاء النفس، يرجى التواصل مع خط الدعم فوراً.'
                                : 'If you are experiencing thoughts of self-harm, please contact support immediately.'}
                            </p>
                            <div className="space-y-3">
                              <div className={`flex items-start gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
                                <MapPin className="h-5 w-5 text-red-500 mt-0.5 flex-shrink-0" />
                                <div className="flex-1">
                                  <p className="font-semibold mb-1">{isRTL ? 'مكتب رئاسة الجامعة:' : 'University Presidency Office:'}</p>
                                  <p className="text-sm text-muted-foreground">
                                    {isRTL 
                                      ? 'في مقر الجامعة الرئيس، أوتوستراد درعا الدولي، بعد بلدة الكسوة، خيارة دنون'
                                      : 'Main University Campus, Daraa International Highway, after Al-Kiswa, Khayara Dunun'}
                                  </p>
                                </div>
                              </div>
                              <div className={`flex items-start gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
                                <MapPin className="h-5 w-5 text-blue-500 mt-0.5 flex-shrink-0" />
                                <div className="flex-1">
                                  <p className="font-semibold mb-1">{isRTL ? 'مكتب الجامعة بدمشق:' : 'University Office in Damascus:'}</p>
                                  <p className="text-sm text-muted-foreground">
                                    {isRTL 
                                      ? 'أوتوستراد المزة، مقابل نادي الجلاء'
                                      : 'Mazzeh Highway, opposite Al-Jalaa Club'}
                                  </p>
                                </div>
                              </div>
                              <div className={`flex items-start gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
                                <Phone className="h-5 w-5 text-green-500 mt-0.5 flex-shrink-0" />
                                <div className="flex-1">
                                  <p className="font-semibold mb-1">{isRTL ? 'الهاتف:' : 'Phone:'}</p>
                                  <a href="tel:+963-11-9860" className="text-lg text-primary hover:underline font-semibold">
                                    +963-11-9860
                                  </a>
                                </div>
                              </div>
                              <div className={`flex items-start gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
                                <Mail className="h-5 w-5 text-purple-500 mt-0.5 flex-shrink-0" />
                                <div className="flex-1">
                                  <p className="font-semibold mb-1">{isRTL ? 'البريد الإلكتروني:' : 'Email:'}</p>
                                  <a href="mailto:info@spu.edu.sy" className="text-sm text-primary hover:underline">
                                    info@spu.edu.sy
                                  </a>
                                </div>
                              </div>
                              <div className={`flex items-start gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
                                <MapPin className="h-5 w-5 text-amber-500 mt-0.5 flex-shrink-0" />
                                <div className="flex-1">
                                  <p className="font-semibold mb-1">{isRTL ? 'صندوق بريد:' : 'P.O. Box:'}</p>
                                  <p className="text-sm text-muted-foreground">36822</p>
                                </div>
                              </div>
                            </div>
                            <Button 
                              onClick={() => window.open('tel:+963-11-9860', '_self')}
                              className="w-full bg-gradient-to-r from-red-500 to-orange-500"
                            >
                              <Phone className={`h-4 w-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                              {isRTL ? 'اتصل الآن' : 'Call Now'}
                            </Button>
                          </div>
                        );
                      }}
                    >
                      <Phone className={`h-4 w-4 ${isRTL ? 'ml-2' : 'mr-2'}`} />
                      {isRTL ? 'اتصل الآن' : 'Call Now'}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Self-care Tips Section */}
            <Card className="shadow-xl border-2" dir={isRTL ? 'rtl' : 'ltr'}>
              <CardHeader className="bg-gradient-to-r from-amber-500/10 to-orange-500/10" dir={isRTL ? 'rtl' : 'ltr'}>
                <CardTitle className={`flex items-center gap-3 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                  <div className="p-2 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 shadow-lg">
                    <Sparkles className="h-5 w-5 text-white" />
                  </div>
                  <span className={isRTL ? 'text-right' : 'text-left'}>{isRTL ? 'نصائح العناية الذاتية' : 'Self-Care Tips'}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-6" dir={isRTL ? 'rtl' : 'ltr'}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    { icon: Sun, title: isRTL ? 'ضوء الشمس' : 'Sunlight', desc: isRTL ? '15 دقيقة يومياً تحسن المزاج' : '15 min daily improves mood' },
                    { icon: Activity, title: isRTL ? 'الحركة' : 'Movement', desc: isRTL ? 'استراحة قصيرة كل ساعة' : 'Short break every hour' },
                    { icon: Moon, title: isRTL ? 'النوم' : 'Sleep', desc: isRTL ? '7-8 ساعات للأداء الأمثل' : '7-8 hours for optimal performance' },
                    { icon: Droplets, title: isRTL ? 'الترطيب' : 'Hydration', desc: isRTL ? '8 أكواب ماء يومياً' : '8 glasses of water daily' },
                    { icon: Coffee, title: isRTL ? 'الاستراحات' : 'Breaks', desc: isRTL ? 'استراحة كل 25 دقيقة (بومودورو)' : 'Break every 25 min (Pomodoro)' },
                    { icon: ThumbsUp, title: isRTL ? 'الإيجابية' : 'Positivity', desc: isRTL ? 'اكتب 3 أشياء تشكرها يومياً' : 'Write 3 grateful things daily' },
                  ].map((tip, i) => (
                    <motion.div 
                      key={i} 
                      className={`flex items-start gap-3 p-4 rounded-xl bg-gradient-to-br from-muted/50 to-background border border-border/50 hover:border-primary hover:bg-primary/5 hover:shadow-xl dark:hover:bg-primary/10 transition-all duration-300 ${isRTL ? 'flex-row-reverse text-right' : ''}`}
                      whileHover={{ scale: 1.02 }}
                    >
                      <div className={`p-2 rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-500/20 ${isRTL ? 'ml-2' : 'mr-2'}`}>
                        <tip.icon className="h-5 w-5 text-amber-600" />
                      </div>
                      <div className={`flex-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                        <h4 className={`font-semibold mb-1 ${isRTL ? 'text-right' : 'text-left'}`}>{tip.title}</h4>
                        <p className={`text-sm text-muted-foreground ${isRTL ? 'text-right' : 'text-left'}`}>{tip.desc}</p>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Resource Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto" dir={isRTL ? 'rtl' : 'ltr'}>
          <DialogHeader>
            <DialogTitle className={`text-2xl font-bold ${isRTL ? 'text-right' : 'text-left'}`}>
              {dialogContent && (isRTL ? dialogContent.title_ar : dialogContent.title)}
            </DialogTitle>
            <DialogDescription className={isRTL ? 'text-right' : 'text-left'}>
              {dialogContent && (isRTL 
                ? 'معلومات مفيدة وموارد متاحة'
                : 'Useful information and available resources')}
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4">
            {dialogContent?.content}
          </div>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
}
