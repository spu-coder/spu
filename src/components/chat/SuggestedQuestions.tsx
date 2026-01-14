import { motion } from 'framer-motion';
import { Sparkles, BookOpen, TrendingUp, Calendar, Briefcase, GraduationCap, Brain } from 'lucide-react';
import { useLanguageStore } from '@/stores/languageStore';
import { cn } from '@/lib/utils';

interface SuggestedQuestionsProps {
  onSelect: (question: string) => void;
}

const suggestionsAr = [
  { text: 'ما هي المقررات المتاحة هذا الفصل؟', icon: BookOpen, color: 'from-blue-500 to-blue-600' },
  { text: 'كيف أحسن معدلي التراكمي؟', icon: TrendingUp, color: 'from-emerald-500 to-emerald-600' },
  { text: 'ما هي المتطلبات المسبقة لمقرر هياكل البيانات؟', icon: GraduationCap, color: 'from-purple-500 to-purple-600' },
  { text: 'اقترح لي خطة دراسية للفصل القادم', icon: Calendar, color: 'from-orange-500 to-orange-600' },
  { text: 'ما هي فرص العمل في هندسة الذكاء الاصطناعي؟', icon: Briefcase, color: 'from-pink-500 to-pink-600' },
  { text: 'كيف أستعد لامتحان البرمجة؟', icon: Brain, color: 'from-cyan-500 to-cyan-600' },
];

const suggestionsEn = [
  { text: 'What courses are available this semester?', icon: BookOpen, color: 'from-blue-500 to-blue-600' },
  { text: 'How can I improve my GPA?', icon: TrendingUp, color: 'from-emerald-500 to-emerald-600' },
  { text: 'What are the prerequisites for Data Structures?', icon: GraduationCap, color: 'from-purple-500 to-purple-600' },
  { text: 'Suggest a study plan for next semester', icon: Calendar, color: 'from-orange-500 to-orange-600' },
  { text: 'What are job opportunities in IT Engineering?', icon: Briefcase, color: 'from-pink-500 to-pink-600' },
  { text: 'How do I prepare for programming exams?', icon: Brain, color: 'from-cyan-500 to-cyan-600' },
];

export function SuggestedQuestions({ onSelect }: SuggestedQuestionsProps) {
  const { t, language } = useLanguageStore();
  const suggestions = language === 'ar' ? suggestionsAr : suggestionsEn;
  const isRTL = language === 'ar';

  return (
    <div className="flex flex-col items-center justify-center min-h-full p-6 md:p-8" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Hero section */}
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
        className={cn("mb-8", isRTL ? "text-right" : "text-center")}
        dir={isRTL ? 'rtl' : 'ltr'}
      >
        {/* Animated logo */}
        <motion.div 
          className="relative mx-auto mb-6"
          animate={{ y: [0, -8, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        >
          <div className="relative flex h-20 w-20 items-center justify-center">
            {/* Outer glow */}
            <motion.div
              className="absolute inset-0 rounded-full bg-gradient-to-br from-cyan-500/40 to-secondary/40 blur-xl"
              animate={{
                scale: [1, 1.3, 1],
                opacity: [0.4, 0.7, 0.4],
              }}
              transition={{ duration: 2.5, repeat: Infinity }}
            />
            
            {/* Inner glow */}
            <motion.div
              className="absolute inset-2 rounded-full bg-gradient-to-br from-secondary/30 to-cyan-500/30 blur-lg"
              animate={{
                scale: [1.1, 1, 1.1],
                opacity: [0.3, 0.5, 0.3],
              }}
              transition={{ duration: 2.5, repeat: Infinity, delay: 0.3 }}
            />
            
            {/* Main icon container */}
            <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-secondary shadow-2xl">
              <Sparkles className="h-8 w-8 text-white" />
            </div>
          </div>
        </motion.div>
        
        <motion.h2 
          className={cn(
            "mb-3 text-2xl md:text-3xl font-bold text-foreground",
            isRTL ? "text-right" : "text-center"
          )}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          dir={isRTL ? 'rtl' : 'ltr'}
        >
          {t('مرحباً! أنا IntelliPath', 'Hello! I\'m IntelliPath')}
        </motion.h2>
        
        <motion.p 
          className={cn(
            "text-muted-foreground text-base md:text-lg max-w-md mx-auto leading-relaxed",
            isRTL ? "text-right" : "text-center"
          )}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          dir={isRTL ? 'rtl' : 'ltr'}
        >
          {t(
            'المرشد الأكاديمي الذكي الخاص بك. كيف يمكنني مساعدتك اليوم؟',
            'The intelligent academic guide. How can I help you today?'
          )}
        </motion.p>
      </motion.div>

      {/* Suggestions grid */}
      <div className="grid w-full max-w-2xl gap-3 grid-cols-1 sm:grid-cols-2" dir={isRTL ? 'rtl' : 'ltr'}>
        {suggestions.map((suggestion, index) => {
          const Icon = suggestion.icon;
          return (
            <motion.button
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.1 + index * 0.05 }}
              onClick={() => onSelect(suggestion.text)}
              className={cn(
                "group relative overflow-hidden rounded-xl border border-border/30 bg-card/30 backdrop-blur-sm p-4 transition-all duration-300 hover:border-secondary/50 hover:bg-card/50 hover:shadow-lg",
                isRTL ? "text-right" : "text-start"
              )}
              whileHover={{ scale: 1.02, y: -2 }}
              whileTap={{ scale: 0.98 }}
              dir={isRTL ? 'rtl' : 'ltr'}
            >
              {/* Background gradient on hover */}
              <div className={`absolute inset-0 bg-gradient-to-br ${suggestion.color} opacity-0 group-hover:opacity-5 transition-opacity duration-300`} />
              
              <div className={cn(
                "relative flex items-center gap-3",
                isRTL ? "flex-row-reverse text-right" : "flex-row text-left"
              )} dir={isRTL ? 'rtl' : 'ltr'}>
                <div className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-white shadow-md transition-transform duration-300 group-hover:scale-110",
                  suggestion.color
                )}>
                  <Icon className="h-5 w-5" />
                </div>
                <p className={cn(
                  "text-sm text-foreground/90 group-hover:text-foreground transition-colors leading-relaxed",
                  isRTL ? "text-right" : "text-left"
                )} dir={isRTL ? 'rtl' : 'ltr'}>
                  {suggestion.text}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>
      
      {/* Footer hint */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7 }}
        className={cn(
          "mt-8 text-sm text-muted-foreground/60",
          isRTL ? "text-right" : "text-center"
        )}
        dir={isRTL ? 'rtl' : 'ltr'}
      >
        {t(
          'أو اكتب سؤالك الخاص في الأسفل',
          'Or type your own question below'
        )}
      </motion.p>
    </div>
  );
}
