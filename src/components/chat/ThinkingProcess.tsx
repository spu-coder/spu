import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Brain, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useLanguageStore } from '@/stores/languageStore';

interface ThinkingProcessProps {
  thinking: string;
  className?: string;
}

export function ThinkingProcess({ thinking, className }: ThinkingProcessProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const { language } = useLanguageStore();
  const isRTL = language === 'ar';

  if (!thinking || thinking.trim().length === 0) {
    return null;
  }

  // Split thinking into sections based on common patterns
  const sections = thinking
    .split(/\n\n+/)
    .filter(section => section.trim().length > 0)
    .map(section => section.trim());

  return (
    <Card
      className={cn(
        "mt-3 border-2 border-purple-200/50 dark:border-purple-800/50 bg-gradient-to-br from-purple-50/50 to-blue-50/50 dark:from-purple-950/30 dark:to-blue-950/30 backdrop-blur-sm",
        className
      )}
    >
      <div className="p-4">
        {/* Header - Always visible */}
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className={cn(
            "w-full flex items-center justify-between gap-3 cursor-pointer hover:opacity-80 transition-opacity",
            isRTL && "flex-row-reverse"
          )}
        >
          <div className="flex items-center gap-2 text-purple-700 dark:text-purple-300">
            <Brain className="w-5 h-5" />
            <span className="font-semibold text-sm">
              {language === 'ar' ? 'عرض طريقة التفكير' : 'Thinking Process'}
            </span>
          </div>
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-purple-600 dark:text-purple-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-purple-600 dark:text-purple-400" />
          )}
        </button>

        {/* Content - Collapsible */}
        <AnimatePresence>
          {isExpanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <div
                className={cn(
                  "mt-4 pt-4 border-t border-purple-200/50 dark:border-purple-800/50",
                  "space-y-3 max-h-96 overflow-y-auto"
                )}
                dir={isRTL ? 'rtl' : 'ltr'}
              >
                {sections.map((section, index) => {
                  // Try to extract section title
                  const titleMatch = section.match(/^(?:####?\s*)?(.+?)(?:\n|$)/);
                  const title = titleMatch ? titleMatch[1].trim() : null;
                  const content = title ? section.replace(/^(?:####?\s*)?.+?\n/, '').trim() : section;

                  return (
                    <motion.div
                      key={index}
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.05 }}
                      className="text-sm"
                    >
                      {title && (
                        <h5 className="font-semibold text-purple-800 dark:text-purple-200 mb-2">
                          {title.replace(/^[#\*\s]+/, '')}
                        </h5>
                      )}
                      <div className="text-gray-700 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">
                        {content}
                      </div>
                      {index < sections.length - 1 && (
                        <div className="my-3 h-px bg-purple-200/50 dark:bg-purple-800/50" />
                      )}
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Collapsed preview */}
        {!isExpanded && sections.length > 0 && (
          <div className="mt-3 text-xs text-gray-600 dark:text-gray-400 line-clamp-2">
            {sections[0].substring(0, 150)}
            {sections[0].length > 150 ? '...' : ''}
          </div>
        )}
      </div>
    </Card>
  );
}
