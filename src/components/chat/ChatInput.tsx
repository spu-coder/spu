import { useState, KeyboardEvent, useEffect, useMemo } from 'react';
import { Send, Loader2, Settings } from 'lucide-react';
import { motion } from 'framer-motion';
import { Textarea } from '@/components/ui/textarea';
import { useLanguageStore } from '@/stores/languageStore';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

interface ChatInputProps {
  onSend: (message: string) => void | Promise<void>;
  isLoading: boolean;
  disabled?: boolean;
  onAdvancedSettingsClick?: () => void;
  activeFeaturesCount?: number;
}

// Suggested questions - expanded list for variety
const suggestedQuestionsAr = [
  'ما هي المقررات المتاحة هذا الفصل؟',
  'كيف أحسن معدلي التراكمي؟',
  'ما هي المتطلبات المسبقة لمقرر هياكل البيانات؟',
  'اقترح لي خطة دراسية للفصل القادم',
  'ما هي فرص العمل في هندسة الذكاء الاصطناعي؟',
  'كيف أستعد لامتحان البرمجة؟',
  'ما هو أفضل وقت للدراسة؟',
  'كيف أحسن مهاراتي في البرمجة؟',
  'ما هي أفضل المصادر لتعلم الذكاء الاصطناعي؟',
  'كيف أنظم وقتي بين الدراسة والعمل؟',
  'ما هي أفضل استراتيجيات المذاكرة؟',
  'كيف أختار التخصص المناسب لي؟',
  'ما هي المهارات المطلوبة لسوق العمل؟',
  'كيف أطور مشروع برمجي ناجح؟',
  'ما هي أحدث تقنيات البرمجة؟',
  'كيف أتعلم لغة برمجة جديدة؟',
  'ما هي أفضل الممارسات في البرمجة؟',
  'كيف أحضر لمقابلة عمل تقنية؟',
  'ما هو الفرق بين الذكاء الاصطناعي والتعلم الآلي؟',
  'كيف أبدأ في مجال تطوير الويب؟',
];

const suggestedQuestionsEn = [
  'What courses are available this semester?',
  'How can I improve my GPA?',
  'What are the prerequisites for Data Structures?',
  'Suggest a study plan for next semester',
  'What are job opportunities in IT Engineering?',
  'How do I prepare for programming exams?',
  'What is the best time to study?',
  'How can I improve my programming skills?',
  'What are the best resources to learn AI?',
  'How do I balance study and work?',
  'What are the best study strategies?',
  'How do I choose the right major?',
  'What skills are required for the job market?',
  'How do I develop a successful software project?',
  'What are the latest programming technologies?',
  'How do I learn a new programming language?',
  'What are the best practices in programming?',
  'How do I prepare for a technical job interview?',
  'What is the difference between AI and Machine Learning?',
  'How do I start in web development?',
];

export function ChatInput({ onSend, isLoading, disabled, onAdvancedSettingsClick, activeFeaturesCount = 0 }: ChatInputProps) {
  const [input, setInput] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [animatedPlaceholder, setAnimatedPlaceholder] = useState('');
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isTyping, setIsTyping] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const { t, language } = useLanguageStore();
  const isRTL = language === 'ar';

  // Get all suggestions
  const allSuggestions = useMemo(() => 
    language === 'ar' ? suggestedQuestionsAr : suggestedQuestionsEn,
    [language]
  );

  // Typing effect for placeholder
  useEffect(() => {
    if (input.trim().length > 0 || isLoading || disabled || isSending) {
      setAnimatedPlaceholder('');
      return;
    }

    let timeoutId: NodeJS.Timeout;
    const currentQuestion = allSuggestions[currentQuestionIndex];
    let currentCharIndex = 0;
    let isDeletingLocal = false;

    const typeChar = () => {
      if (!isDeletingLocal && currentCharIndex < currentQuestion.length) {
        // Typing
        setAnimatedPlaceholder(currentQuestion.substring(0, currentCharIndex + 1));
        currentCharIndex++;
        timeoutId = setTimeout(typeChar, 30 + Math.random() * 30); // Faster typing speed
      } else if (!isDeletingLocal && currentCharIndex >= currentQuestion.length) {
        // Wait before deleting
        timeoutId = setTimeout(() => {
          isDeletingLocal = true;
          setIsDeleting(true);
          typeChar();
        }, 1500); // Wait 1.5 seconds before deleting
      } else if (isDeletingLocal && currentCharIndex > 0) {
        // Deleting
        currentCharIndex--;
        setAnimatedPlaceholder(currentQuestion.substring(0, currentCharIndex));
        timeoutId = setTimeout(typeChar, 20 + Math.random() * 20); // Even faster deleting
      } else {
        // Move to next question
        setIsDeleting(false);
        setCurrentQuestionIndex((prev) => (prev + 1) % allSuggestions.length);
        setAnimatedPlaceholder('');
        timeoutId = setTimeout(typeChar, 500); // Brief pause before next question
      }
    };

    // Start typing after a brief delay
    timeoutId = setTimeout(() => {
      setIsTyping(true);
      typeChar();
    }, 300);

    return () => {
      clearTimeout(timeoutId);
      setIsTyping(false);
      setIsDeleting(false);
    };
  }, [input, currentQuestionIndex, allSuggestions, isLoading, disabled, isSending]);

  const handleSend = async () => {
    if (input.trim() && !isLoading && !disabled && !isSending) {
      setIsSending(true);
      try {
        await onSend(input.trim());
        setInput('');
      } finally {
        setIsSending(false);
      }
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };


  return (
    <div 
      className="border-t border-border/10 bg-[hsl(var(--chat-input-bg))] p-4"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      <div className="mx-auto max-w-3xl">
        <motion.div 
          className={cn(
            "relative flex items-end gap-2 rounded-2xl border bg-muted/20 p-2 transition-all duration-300",
            isFocused 
              ? "border-secondary/40 shadow-lg shadow-secondary/10" 
              : "border-border/20"
          )}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          dir={isRTL ? 'rtl' : 'ltr'}
        >
          {/* Input */}
          <div className="flex-1 relative">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder=""
              className="min-h-[44px] max-h-[200px] resize-none border-0 bg-transparent px-3 py-2 focus-visible:ring-0 focus-visible:ring-offset-0 text-foreground"
              disabled={isLoading || disabled || isSending}
              rows={1}
              dir={isRTL ? 'rtl' : 'ltr'}
              style={{ 
                direction: isRTL ? 'rtl' : 'ltr',
                textAlign: isRTL ? 'right' : 'left'
              }}
            />
            
            {/* Animated Placeholder with typing effect */}
            {input.trim().length === 0 && !isLoading && !disabled && !isSending && (
              <div 
                className={cn(
                  "absolute inset-0 flex items-center px-3 py-2 pointer-events-none",
                  isRTL ? "justify-end" : "justify-start"
                )}
                style={{ 
                  direction: isRTL ? 'rtl' : 'ltr',
                  textAlign: isRTL ? 'right' : 'left'
                }}
              >
                <span className="text-muted-foreground/50 flex items-center">
                  {animatedPlaceholder}
                  <motion.span
                    animate={{ opacity: [1, 0] }}
                    transition={{ duration: 0.8, repeat: Infinity, repeatType: "reverse" }}
                    className={cn(
                      "inline-block w-0.5 h-4 bg-secondary",
                      isRTL ? "mr-0.5" : "ml-0.5"
                    )}
                  />
                </span>
              </div>
            )}
          </div>

          {/* Buttons */}
          <div 
            className={cn(
              "flex items-center gap-2 pb-0.5",
              isRTL ? "flex-row-reverse" : "flex-row"
            )}
          >
            {/* Advanced Settings Button */}
            {onAdvancedSettingsClick && (
              <motion.button
                onClick={onAdvancedSettingsClick}
                className={cn(
                  "h-10 w-10 rounded-xl transition-all duration-300 flex items-center justify-center relative overflow-hidden group",
                  "bg-gradient-to-br from-indigo-500/20 via-purple-500/20 to-pink-500/20",
                  "border border-indigo-500/30 dark:border-indigo-400/30",
                  "hover:from-indigo-500/30 hover:via-purple-500/30 hover:to-pink-500/30",
                  "hover:border-indigo-500/50 dark:hover:border-indigo-400/50",
                  "shadow-sm hover:shadow-md",
                  "text-indigo-700 dark:text-indigo-300"
                )}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <div className="relative z-10 flex items-center justify-center">
                  <Settings className="h-5 w-5" />
                  {activeFeaturesCount > 0 && (
                    <Badge 
                      className="absolute -top-1 -right-1 h-4 w-4 p-0 flex items-center justify-center text-[10px] bg-indigo-600 dark:bg-indigo-500 text-white border-0"
                    >
                      {activeFeaturesCount}
                    </Badge>
                  )}
                </div>
              </motion.button>
            )}

            {/* Send button */}
            <motion.button
              onClick={handleSend}
              disabled={!input.trim() || isLoading || disabled || isSending}
              className={cn(
                "h-10 w-10 rounded-xl transition-all duration-300 flex items-center justify-center relative overflow-hidden group",
                input.trim() 
                  ? "text-white shadow-lg hover:shadow-xl" 
                  : "bg-muted/50 text-muted-foreground cursor-not-allowed"
              )}
              whileHover={input.trim() && !isLoading ? { 
                scale: 1.05,
              } : {}}
              whileTap={input.trim() && !isLoading ? { scale: 0.95 } : {}}
            >
              {/* Simple animated gradient background */}
              {input.trim() && !isLoading && (
                <motion.div
                  className="absolute inset-0 rounded-xl bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500"
                  animate={{
                    background: [
                      'linear-gradient(135deg, rgb(99, 102, 241), rgb(139, 92, 246), rgb(236, 72, 153))',
                      'linear-gradient(135deg, rgb(139, 92, 246), rgb(236, 72, 153), rgb(99, 102, 241))',
                      'linear-gradient(135deg, rgb(236, 72, 153), rgb(99, 102, 241), rgb(139, 92, 246))',
                      'linear-gradient(135deg, rgb(99, 102, 241), rgb(139, 92, 246), rgb(236, 72, 153))',
                    ],
                  }}
                  transition={{
                    duration: 4,
                    repeat: Infinity,
                    ease: "easeInOut"
                  }}
                />
              )}
              
              {/* Icon */}
              <div className="relative z-10">
                {(isLoading || isSending) ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Send className={cn("h-5 w-5", isRTL && "scale-x-[-1]")} />
                )}
              </div>
            </motion.button>
          </div>
        </motion.div>
        
        {/* Hint text */}
        <p 
          className="text-center text-xs text-muted-foreground/50 mt-2"
          dir={isRTL ? 'rtl' : 'ltr'}
          style={{ direction: isRTL ? 'rtl' : 'ltr' }}
        >
          {t(
            'اضغط Enter للإرسال، Shift+Enter لسطر جديد',
            'Press Enter to send, Shift+Enter for new line'
          )}
        </p>
      </div>
    </div>
  );
}
