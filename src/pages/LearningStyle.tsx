import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { useLanguageStore } from '@/stores/languageStore';
import { useLearningStyleResults } from '@/hooks/useLearningStyleResults';
import { useToast } from '@/hooks/use-toast';
import { AnimatedBackground } from '@/components/ui/animated-background';
import { ParticlesBackground } from '@/components/ui/particles-background';
import { 
  Eye, Ear, Hand, BookOpen, CheckCircle2, 
  RotateCcw, Share2, Download, Lightbulb, ArrowRight, ArrowLeft, Brain, Sparkles,
  History, UserCheck, Calendar, MessageSquare
} from 'lucide-react';

interface Question {
  id: number;
  textAr: string;
  textEn: string;
  options: {
    textAr: string;
    textEn: string;
    type: 'V' | 'A' | 'R' | 'K';
  }[];
}

const questions: Question[] = [
  {
    id: 1,
    textAr: 'عندما تتعلم شيئاً جديداً، تفضل:',
    textEn: 'When learning something new, you prefer:',
    options: [
      { textAr: 'مشاهدة فيديو أو رسوم توضيحية', textEn: 'Watching videos or diagrams', type: 'V' },
      { textAr: 'الاستماع إلى شرح صوتي', textEn: 'Listening to audio explanations', type: 'A' },
      { textAr: 'قراءة الكتب والمقالات', textEn: 'Reading books and articles', type: 'R' },
      { textAr: 'التجربة العملية المباشرة', textEn: 'Hands-on practice', type: 'K' },
    ],
  },
  {
    id: 2,
    textAr: 'عندما تحتاج تذكر معلومة مهمة:',
    textEn: 'When you need to remember important information:',
    options: [
      { textAr: 'أتخيل صورة ذهنية لها', textEn: 'I visualize a mental image', type: 'V' },
      { textAr: 'أكررها بصوت عالٍ', textEn: 'I repeat it out loud', type: 'A' },
      { textAr: 'أكتبها عدة مرات', textEn: 'I write it down multiple times', type: 'R' },
      { textAr: 'أربطها بحركة أو نشاط', textEn: 'I associate it with movement', type: 'K' },
    ],
  },
  {
    id: 3,
    textAr: 'في الامتحانات، تتذكر المعلومات بشكل أفضل عندما:',
    textEn: 'In exams, you remember information better when:',
    options: [
      { textAr: 'رأيتها في جدول أو رسم بياني', textEn: 'You saw it in a table or chart', type: 'V' },
      { textAr: 'سمعتها من المحاضر', textEn: 'You heard it from the lecturer', type: 'A' },
      { textAr: 'قرأتها في الكتاب', textEn: 'You read it in the book', type: 'R' },
      { textAr: 'طبقتها في مختبر أو تمرين', textEn: 'You applied it in a lab or exercise', type: 'K' },
    ],
  },
  {
    id: 4,
    textAr: 'عند حل مشكلة معقدة:',
    textEn: 'When solving a complex problem:',
    options: [
      { textAr: 'أرسم مخططاً توضيحياً', textEn: 'I draw a diagram', type: 'V' },
      { textAr: 'أناقشها مع الآخرين', textEn: 'I discuss it with others', type: 'A' },
      { textAr: 'أقرأ عن حالات مشابهة', textEn: 'I read about similar cases', type: 'R' },
      { textAr: 'أجرب حلولاً مختلفة عملياً', textEn: 'I try different solutions practically', type: 'K' },
    ],
  },
  {
    id: 5,
    textAr: 'أفضل طريقة للمذاكرة بالنسبة لي:',
    textEn: 'My preferred study method is:',
    options: [
      { textAr: 'استخدام خرائط ذهنية ملونة', textEn: 'Using colorful mind maps', type: 'V' },
      { textAr: 'تسجيل المحاضرات وإعادة سماعها', textEn: 'Recording lectures and replaying them', type: 'A' },
      { textAr: 'تلخيص المادة كتابياً', textEn: 'Writing summaries', type: 'R' },
      { textAr: 'حل أكبر عدد من التمارين', textEn: 'Solving as many exercises as possible', type: 'K' },
    ],
  },
  {
    id: 6,
    textAr: 'عند شراء منتج جديد:',
    textEn: 'When buying a new product:',
    options: [
      { textAr: 'أشاهد صوره وفيديوهات عنه', textEn: 'I watch images and videos about it', type: 'V' },
      { textAr: 'أسأل الآخرين عن تجاربهم', textEn: 'I ask others about their experiences', type: 'A' },
      { textAr: 'أقرأ المراجعات والمواصفات', textEn: 'I read reviews and specifications', type: 'R' },
      { textAr: 'أجربه بنفسي قبل الشراء', textEn: 'I try it myself before buying', type: 'K' },
    ],
  },
  {
    id: 7,
    textAr: 'في المحاضرات تفضل:',
    textEn: 'In lectures, you prefer:',
    options: [
      { textAr: 'شرائح مرئية وعروض تقديمية', textEn: 'Visual slides and presentations', type: 'V' },
      { textAr: 'شرح شفهي من المحاضر', textEn: 'Verbal explanation from the lecturer', type: 'A' },
      { textAr: 'نصوص وملخصات مكتوبة', textEn: 'Written texts and summaries', type: 'R' },
      { textAr: 'تمارين وأنشطة تفاعلية', textEn: 'Interactive exercises and activities', type: 'K' },
    ],
  },
  {
    id: 8,
    textAr: 'عندما تشرح شيئاً لشخص آخر:',
    textEn: 'When explaining something to someone else:',
    options: [
      { textAr: 'أرسم أو أستخدم صور توضيحية', textEn: 'I draw or use illustrations', type: 'V' },
      { textAr: 'أشرح بالكلام بالتفصيل', textEn: 'I explain verbally in detail', type: 'A' },
      { textAr: 'أكتب له خطوات مفصلة', textEn: 'I write detailed steps for them', type: 'R' },
      { textAr: 'أريه كيف يفعل ذلك عملياً', textEn: 'I show them how to do it practically', type: 'K' },
    ],
  },
];

const styleInfo = {
  V: {
    nameAr: 'بصري',
    nameEn: 'Visual',
    icon: Eye,
    gradient: 'from-blue-500 to-cyan-500',
    bgGradient: 'from-blue-500/10 to-cyan-500/10',
    descAr: 'تتعلم بشكل أفضل من خلال الصور والرسوم البيانية والمخططات. تستخدم الألوان والتنظيم البصري لتذكر المعلومات.',
    descEn: 'You learn best through images, charts, and diagrams. You use colors and visual organization to remember information.',
    tipsAr: ['استخدم الخرائط الذهنية الملونة', 'شاهد الفيديوهات التعليمية', 'استخدم أقلام ملونة للتلخيص', 'ارسم المفاهيم والعلاقات', 'استخدم الجداول والرسوم البيانية'],
    tipsEn: ['Use colored mind maps', 'Watch educational videos', 'Use colored pens for summaries', 'Draw concepts and relationships', 'Use tables and charts'],
  },
  A: {
    nameAr: 'سمعي',
    nameEn: 'Auditory',
    icon: Ear,
    gradient: 'from-emerald-500 to-green-500',
    bgGradient: 'from-emerald-500/10 to-green-500/10',
    descAr: 'تتعلم بشكل أفضل من خلال الاستماع والمناقشة. تفضل الشرح الشفهي وتتذكر ما تسمعه بسهولة.',
    descEn: 'You learn best through listening and discussion. You prefer verbal explanations and easily remember what you hear.',
    tipsAr: ['سجل المحاضرات وأعد سماعها', 'ناقش المواضيع مع زملائك', 'استخدم البودكاست التعليمية', 'اقرأ بصوت عالٍ', 'استخدم الأغاني والإيقاع للحفظ'],
    tipsEn: ['Record lectures and replay them', 'Discuss topics with peers', 'Use educational podcasts', 'Read aloud', 'Use songs and rhythm for memorization'],
  },
  R: {
    nameAr: 'قرائي/كتابي',
    nameEn: 'Reading/Writing',
    icon: BookOpen,
    gradient: 'from-purple-500 to-pink-500',
    bgGradient: 'from-purple-500/10 to-pink-500/10',
    descAr: 'تتعلم بشكل أفضل من خلال القراءة والكتابة. تفضل النصوص المكتوبة والملاحظات التفصيلية.',
    descEn: 'You learn best through reading and writing. You prefer written texts and detailed notes.',
    tipsAr: ['اكتب ملخصات تفصيلية', 'أعد كتابة الملاحظات بطريقتك', 'اقرأ الكتب المرجعية', 'دوّن الملاحظات أثناء المحاضرة', 'استخدم القوائم والنقاط'],
    tipsEn: ['Write detailed summaries', 'Rewrite notes in your own way', 'Read reference books', 'Take notes during lectures', 'Use lists and bullet points'],
  },
  K: {
    nameAr: 'حركي',
    nameEn: 'Kinesthetic',
    icon: Hand,
    gradient: 'from-orange-500 to-red-500',
    bgGradient: 'from-orange-500/10 to-red-500/10',
    descAr: 'تتعلم بشكل أفضل من خلال الممارسة والتجربة العملية. تحتاج للحركة والنشاط أثناء التعلم.',
    descEn: 'You learn best through practice and hands-on experience. You need movement and activity while learning.',
    tipsAr: ['طبق ما تتعلمه عملياً فوراً', 'قم بالتجارب المخبرية', 'استخدم المحاكاة والنماذج', 'خذ فترات راحة قصيرة متكررة', 'تحرك أثناء الدراسة'],
    tipsEn: ['Apply what you learn immediately', 'Do lab experiments', 'Use simulations and models', 'Take frequent short breaks', 'Move around while studying'],
  },
};

export default function LearningStyle() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { language } = useLanguageStore();
  const { toast } = useToast();
  const isRTL = language === 'ar';
  
  const { 
    latestResult, 
    results, 
    hasTakenTest, 
    isLoading, 
    saveResult, 
    isSaving,
    percentages 
  } = useLearningStyleResults();
  
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [showResults, setShowResults] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [startNewTest, setStartNewTest] = useState(false);

  // Show previous results if available
  useEffect(() => {
    if (hasTakenTest && !startNewTest) {
      setShowResults(true);
    }
  }, [hasTakenTest, startNewTest]);


  const handleAnswer = async (type: string) => {
    setAnswers(prev => ({ ...prev, [currentQuestion]: type }));
    
    if (currentQuestion < questions.length - 1) {
      setTimeout(() => setCurrentQuestion(prev => prev + 1), 300);
    } else {
      // Calculate and save results
      const counts = { V: 0, A: 0, R: 0, K: 0 };
      const newAnswers = { ...answers, [currentQuestion]: type };
      Object.values(newAnswers).forEach(t => {
        counts[t as keyof typeof counts]++;
      });
      
      const dominant = Object.entries(counts).reduce((a, b) => a[1] > b[1] ? a : b)[0] as 'V' | 'A' | 'R' | 'K';
      
      const resultData = {
        visual_score: counts.V,
        auditory_score: counts.A,
        reading_score: counts.R,
        kinesthetic_score: counts.K,
        dominant_style: dominant,
        answers: newAnswers,
      };

      // Save result to database (results are automatically included in studentContext for chat)
      saveResult(resultData);
      
      // Show results
      setTimeout(() => setShowResults(true), 300);
    }
  };

  const calculateResults = () => {
    if (latestResult) {
      const total = latestResult.visual_score + latestResult.auditory_score + latestResult.reading_score + latestResult.kinesthetic_score;
      return [
        { type: 'V' as const, count: latestResult.visual_score, percentage: total > 0 ? Math.round((latestResult.visual_score / total) * 100) : 0 },
        { type: 'A' as const, count: latestResult.auditory_score, percentage: total > 0 ? Math.round((latestResult.auditory_score / total) * 100) : 0 },
        { type: 'R' as const, count: latestResult.reading_score, percentage: total > 0 ? Math.round((latestResult.reading_score / total) * 100) : 0 },
        { type: 'K' as const, count: latestResult.kinesthetic_score, percentage: total > 0 ? Math.round((latestResult.kinesthetic_score / total) * 100) : 0 },
      ].sort((a, b) => b.percentage - a.percentage);
    }
    
    const counts = { V: 0, A: 0, R: 0, K: 0 };
    Object.values(answers).forEach(type => {
      counts[type as keyof typeof counts]++;
    });
    
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    return Object.entries(counts).map(([type, count]) => ({
      type: type as 'V' | 'A' | 'R' | 'K',
      count,
      percentage: total > 0 ? Math.round((count / total) * 100) : 0,
    })).sort((a, b) => b.percentage - a.percentage);
  };

  const resetQuiz = () => {
    setCurrentQuestion(0);
    setAnswers({});
    setShowResults(false);
    setStartNewTest(true);
  };

  const progress = ((currentQuestion + 1) / questions.length) * 100;
  const resultData = calculateResults();
  const dominantStyle = latestResult?.dominant_style || (resultData.length > 0 ? resultData[0].type : 'V');

  if (isLoading) {
    return (
      <MainLayout>
        <div className="min-h-screen relative">
          <AnimatedBackground />
          <div className="relative z-10 p-4 md:p-6 max-w-4xl mx-auto space-y-6">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-96" />
          </div>
        </div>
      </MainLayout>
    );
  }

  if (showResults) {
    const style = styleInfo[dominantStyle];
    const StyleIcon = style.icon;

    return (
      <MainLayout>
        <div className="min-h-screen relative">
          <AnimatedBackground />
          <div className="absolute inset-0">
            <ParticlesBackground particleCount={60} />
          </div>
          
          <div className="container mx-auto space-y-6 p-4 md:p-6 relative z-10">
            {/* Ambient background effects */}
            <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
              <motion.div 
                className="absolute top-20 left-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl"
                animate={{ 
                  scale: [1, 1.2, 1],
                  x: [0, 50, 0],
                  y: [0, -30, 0],
                }}
                transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
              />
              <motion.div 
                className="absolute bottom-20 right-1/4 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl"
                animate={{ 
                  scale: [1.2, 1, 1.2],
                  x: [0, -40, 0],
                  y: [0, 40, 0],
                }}
                transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
              />
            </div>

            <div className="max-w-4xl mx-auto space-y-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
          >
            <Card className="overflow-hidden">
              {/* Header with gradient */}
              <div className={`bg-gradient-to-r ${style.gradient} p-8 text-white relative overflow-hidden`}>
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full blur-3xl transform translate-x-1/2 -translate-y-1/2" />
                <div className="relative z-10 flex items-center gap-6">
                  <motion.div 
                    className="p-5 bg-white/20 backdrop-blur-sm rounded-2xl border border-white/30"
                    animate={{ scale: [1, 1.05, 1], rotate: [0, 5, -5, 0] }}
                    transition={{ duration: 3, repeat: Infinity }}
                  >
                    <StyleIcon className="h-12 w-12" />
                  </motion.div>
                  <div>
                    <p className="text-white/80 text-sm font-medium">{isRTL ? 'نمط التعلم السائد' : 'Dominant Learning Style'}</p>
                    <h2 className="text-4xl font-bold">
                      {isRTL ? style.nameAr : style.nameEn}
                    </h2>
                    {latestResult?.is_advisor_assigned && (
                      <Badge className="mt-2 bg-white/20 text-white border-white/30">
                        <UserCheck className="h-3 w-3 me-1" />
                        {isRTL ? 'تعيين من المشرف' : 'Advisor Assigned'}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
              
              <CardContent className="p-6 space-y-6">
                <p className="text-muted-foreground text-lg">
                  {isRTL ? style.descAr : style.descEn}
                </p>

                {/* Results Chart */}
                <div className="space-y-4">
                  <h3 className="font-semibold flex items-center gap-2">
                    <Brain className="h-5 w-5 text-primary" />
                    {isRTL ? 'نتائجك' : 'Your Results'}
                  </h3>
                  {resultData.map((result, index) => {
                    const info = styleInfo[result.type];
                    const Icon = info.icon;
                    return (
                      <motion.div 
                        key={result.type} 
                        className="space-y-2"
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.1 }}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className={`p-1.5 rounded-lg bg-gradient-to-br ${info.gradient} text-white`}>
                              <Icon className="h-4 w-4" />
                            </div>
                            <span className="font-medium">
                              {isRTL ? info.nameAr : info.nameEn}
                            </span>
                          </div>
                          <span className="text-sm font-semibold text-primary">
                            {result.percentage}%
                          </span>
                        </div>
                        <div className="relative h-3 rounded-full bg-muted overflow-hidden">
                          <motion.div 
                            className={`absolute inset-y-0 left-0 bg-gradient-to-r ${info.gradient} rounded-full`}
                            initial={{ width: 0 }}
                            animate={{ width: `${result.percentage}%` }}
                            transition={{ duration: 0.8, delay: 0.2 + index * 0.1 }}
                          />
                        </div>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Tips */}
                <Card className={`bg-gradient-to-br ${style.bgGradient} border-0`}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Lightbulb className="h-5 w-5 text-amber-500" />
                      {isRTL ? 'نصائح للتعلم' : 'Learning Tips'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-3">
                      {(isRTL ? style.tipsAr : style.tipsEn).map((tip, i) => (
                        <motion.li 
                          key={i} 
                          className="flex items-start gap-3"
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.5 + i * 0.1 }}
                        >
                          <CheckCircle2 className="h-5 w-5 text-emerald-500 mt-0.5 flex-shrink-0" />
                          <span>{tip}</span>
                        </motion.li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>

                {/* Test History */}
                {results.length > 1 && (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <History className="h-5 w-5 text-primary" />
                        {isRTL ? 'سجل الاختبارات السابقة' : 'Previous Test History'}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        {results.slice(0, 5).map((res, i) => {
                          const resStyle = styleInfo[res.dominant_style || 'V'];
                          const ResIcon = resStyle.icon;
                          return (
                            <div key={res.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
                              <div className="flex items-center gap-2">
                                <div className={`p-1 rounded bg-gradient-to-br ${resStyle.gradient} text-white`}>
                                  <ResIcon className="h-3 w-3" />
                                </div>
                                <span className="text-sm font-medium">{isRTL ? resStyle.nameAr : resStyle.nameEn}</span>
                                {res.is_advisor_assigned && <UserCheck className="h-3 w-3 text-blue-500" />}
                              </div>
                              <span className="text-xs text-muted-foreground flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                {new Date(res.created_at).toLocaleDateString(isRTL ? 'ar' : 'en')}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Actions */}
                <div className="flex flex-wrap gap-3 pt-4">
                  <Button 
                    onClick={() => navigate('/chat')} 
                    className="gap-2 bg-gradient-to-r from-primary to-secondary text-white hover:opacity-90"
                  >
                    <MessageSquare className="h-4 w-4" />
                    {isRTL ? 'فتح الدردشة' : 'Open Chat'}
                  </Button>
                  <Button onClick={resetQuiz} variant="outline" className="gap-2">
                    <RotateCcw className="h-4 w-4" />
                    {isRTL ? 'إعادة الاختبار' : 'Retake Test'}
                  </Button>
                  <Button variant="outline" className="gap-2">
                    <Share2 className="h-4 w-4" />
                    {isRTL ? 'مشاركة' : 'Share'}
                  </Button>
                  <Button variant="outline" className="gap-2">
                    <Download className="h-4 w-4" />
                    {isRTL ? 'تحميل النتيجة' : 'Download Result'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  const question = questions[currentQuestion];

  return (
    <MainLayout>
      <div className="min-h-screen relative">
        <AnimatedBackground />
        <div className="absolute inset-0">
          <ParticlesBackground particleCount={60} />
        </div>
        
        <div className="container mx-auto space-y-6 p-4 md:p-6 relative z-10">
          {/* Ambient background effects */}
          <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
            <motion.div 
              className="absolute top-20 left-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl"
              animate={{ 
                scale: [1, 1.2, 1],
                x: [0, 50, 0],
                y: [0, -30, 0],
              }}
              transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
            />
            <motion.div 
              className="absolute bottom-20 right-1/4 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl"
              animate={{ 
                scale: [1.2, 1, 1.2],
                x: [0, -40, 0],
                y: [0, 40, 0],
              }}
              transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
            />
            <motion.div 
              className="absolute top-1/2 left-1/2 w-64 h-64 bg-pink-500/5 rounded-full blur-3xl"
              animate={{ 
                scale: [1, 1.3, 1],
                rotate: [0, 180, 360],
              }}
              transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            />
          </div>

          {/* Welcome Section - Hero Card with 3D effect */}
          <motion.div
            initial={{ opacity: 0, y: 30, rotateX: -10 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{ duration: 0.7, type: "spring", stiffness: 80 }}
            style={{ transformStyle: 'preserve-3d', perspective: '1500px' }}
            className="max-w-4xl mx-auto"
          >
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 text-white shadow-2xl shadow-indigo-500/30 mb-6">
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
                      <motion.div 
                        className="p-4 rounded-2xl bg-white/20 backdrop-blur-sm border border-white/30"
                        animate={{ scale: [1, 1.05, 1], rotate: [0, 5, -5, 0] }}
                        transition={{ duration: 3, repeat: Infinity }}
                      >
                        <Brain className="h-8 w-8" />
                      </motion.div>
                    </div>
                    <h1 className="text-3xl font-bold md:text-4xl text-white">
                      {isRTL ? 'اكتشف أسلوب تعلمك' : 'Discover Your Learning Style'}
                    </h1>
                    <p className="text-sm text-white/80">
                      {isRTL 
                        ? 'أجب على الأسئلة لمعرفة طريقتك المثلى للتعلم' 
                        : 'Answer the questions to find your optimal learning method'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </div>
          </motion.div>

          <div className="max-w-2xl mx-auto space-y-6">
        {/* Progress */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card className="backdrop-blur-xl bg-card/95 border-border/50 shadow-xl">
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-medium text-muted-foreground">
                  {isRTL ? 'السؤال' : 'Question'} {currentQuestion + 1} / {questions.length}
                </span>
                <Badge variant="secondary" className="text-sm font-semibold">
                  {Math.round(progress)}%
                </Badge>
              </div>
              <div className="relative h-3 rounded-full bg-muted overflow-hidden">
                <motion.div 
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Question */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentQuestion}
            initial={{ opacity: 0, x: isRTL ? -30 : 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: isRTL ? 30 : -30 }}
            transition={{ duration: 0.3 }}
          >
            <Card className="backdrop-blur-xl bg-card/95 border-border/50 shadow-xl">
              <CardHeader className="pb-4">
                <CardTitle className="text-xl md:text-2xl leading-relaxed font-bold">
                  {isRTL ? question.textAr : question.textEn}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {question.options.map((option, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.1 }}
                  >
                    <Button
                      variant={answers[currentQuestion] === option.type ? "default" : "outline"}
                      className={`w-full justify-start text-start h-auto py-5 px-5 transition-all rounded-xl ${
                        answers[currentQuestion] === option.type 
                          ? 'bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white border-0 shadow-lg shadow-purple-500/30 hover:shadow-purple-500/50' 
                          : 'hover:border-primary/50 hover:bg-muted/50'
                      }`}
                      onClick={() => handleAnswer(option.type)}
                      disabled={isSaving}
                    >
                      <span className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center me-4 font-bold text-sm ${
                        answers[currentQuestion] === option.type 
                          ? 'bg-white/20 text-white' 
                          : 'bg-gradient-to-br from-indigo-500/10 to-purple-500/10 text-foreground'
                      }`}>
                        {String.fromCharCode(65 + i)}
                      </span>
                      <span className="text-base font-medium">
                        {isRTL ? option.textAr : option.textEn}
                      </span>
                    </Button>
                  </motion.div>
                ))}
              </CardContent>
            </Card>
          </motion.div>
        </AnimatePresence>

        {/* Navigation */}
        {currentQuestion > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex justify-start"
          >
            <Button
              variant="ghost"
              onClick={() => setCurrentQuestion(prev => prev - 1)}
              className="gap-2 hover:bg-muted/50"
            >
              {isRTL ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
              {isRTL ? 'السابق' : 'Previous'}
            </Button>
          </motion.div>
        )}
          </div>
        </div>
      </div>
    </MainLayout>
  );
}