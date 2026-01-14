import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useAppSettings } from '@/hooks/useAppSettings';
import { useLanguageStore } from '@/stores/languageStore';

interface TypingIndicatorProps {
  className?: string;
}

/**
 * TypingIndicator Component
 * Displays an animated typing indicator when the assistant is typing
 * Shows SPU logo and animated SPU letters with dots
 */
export const TypingIndicator: React.FC<TypingIndicatorProps> = ({ className }) => {
  const { settings, chatShortName, chatShortNameAr } = useAppSettings();
  const { language } = useLanguageStore();
  const isRTL = language === 'ar';
  // Use chat_logo_url first, then logo_url, then fallback
  const logoUrl = settings?.chat_logo_url || settings?.logo_url || '/logo_en.png';
  const shortName = isRTL ? chatShortNameAr : chatShortName;
  
  return (
    <motion.div 
      className={cn('flex items-center gap-3', className)}
      dir="ltr"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
    >
      {/* Logo - larger and without background */}
      <motion.div 
        className="w-16 h-16 flex items-center justify-center flex-shrink-0 overflow-hidden"
        animate={{
          scale: [1, 1.05, 1],
        }}
        transition={{ duration: 1.5, repeat: Infinity }}
      >
        <img 
          src={logoUrl} 
          alt="SPU Logo" 
          className="w-full h-full object-contain"
          style={{ maxWidth: '100%', maxHeight: '100%', display: 'block' }}
          onError={(e) => {
            // Fallback if image fails to load - show placeholder
            const target = e.target as HTMLImageElement;
            target.style.display = 'none';
            const parent = target.parentElement;
            if (parent) {
              parent.innerHTML = '<span class="text-primary-600 dark:text-primary-400 font-bold text-lg">SPU</span>';
            }
          }}
        />
      </motion.div>
      {/* SPU Badge with animated letters and dots */}
      <motion.div 
        className="bg-white/80 dark:bg-slate-700/80 backdrop-blur-sm border border-gray-200/50 dark:border-white/20 rounded-xl px-4 py-3 shadow-sm flex items-center gap-2"
        dir="ltr"
        animate={{
          boxShadow: [
            '0 0 0px transparent',
            '0 0 15px hsl(var(--primary) / 0.2)',
            '0 0 0px transparent',
          ],
        }}
        transition={{ duration: 2, repeat: Infinity }}
      >
        {/* Short Name Letters - Animated */}
        <div className="flex items-center gap-1.5">
          {shortName.split('').map((letter, index) => (
            <motion.span
              key={index}
              className="text-lg font-bold text-indigo-600 dark:text-purple-400"
              animate={{ 
                y: [0, -4, 0],
                color: ['rgb(79, 70, 229)', 'rgb(139, 92, 246)', 'rgb(79, 70, 229)']
              }}
              transition={{ duration: 1.2, repeat: Infinity, delay: index * 0.15 }}
            >
              {letter === ' ' ? '\u00A0' : letter}
            </motion.span>
          ))}
        </div>

        {/* Animated dots */}
        <div className="flex items-center gap-1.5 ml-1">
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="h-1.5 w-1.5 rounded-full bg-indigo-500 dark:bg-purple-400"
              animate={{
                y: [0, -4, 0],
                opacity: [0.5, 1, 0.5],
                scale: [1, 1.2, 1],
              }}
              transition={{
                duration: 0.6,
                repeat: Infinity,
                delay: i * 0.15,
                ease: 'easeInOut',
              }}
            />
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default TypingIndicator;
