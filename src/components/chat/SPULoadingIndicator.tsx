import { motion } from 'framer-motion';
import { useAppSettings } from '@/hooks/useAppSettings';
import { useLanguageStore } from '@/stores/languageStore';

interface SPULoadingIndicatorProps {
  isLoading?: boolean;
}

export function SPULoadingIndicator({ isLoading = true }: SPULoadingIndicatorProps) {
  const { settings, chatShortName, chatShortNameAr } = useAppSettings();
  const { language } = useLanguageStore();
  const isRTL = language === 'ar';
  const chatLogoUrl = settings?.chat_logo_url;
  const chatLogoBg = settings?.chat_logo_bg || 'hsl(var(--secondary))';
  const chatLogoTransparent = settings?.chat_logo_transparent === 'true';
  const chatLogoSize = Number(settings?.chat_logo_size || '48');
  const shortName = isRTL ? chatShortNameAr : chatShortName;

  return (
    <motion.div 
      className="flex items-center gap-3"
      dir="ltr" // Always LTR regardless of page direction
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3 }}
    >
      {/* SPU Badge with animated dots - Always LTR */}
      <motion.div 
        className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-slate-700/80 border border-slate-600/50 backdrop-blur-sm"
        animate={isLoading ? {
          boxShadow: [
            '0 0 0px transparent',
            '0 0 20px hsl(var(--secondary) / 0.2)',
            '0 0 0px transparent',
          ],
        } : {}}
        transition={{ duration: 2, repeat: Infinity }}
      >
        {/* Short Name Letters - Spaced out */}
        <div className="flex items-center gap-2">
          {shortName.split('').map((letter, index) => (
            <motion.span
              key={index}
              className="text-xl font-bold text-slate-400"
              animate={isLoading ? { color: ['#94a3b8', '#a78bfa', '#94a3b8'] } : {}}
              transition={{ duration: 1.5, repeat: Infinity, delay: index * 0.2 }}
            >
              {letter === ' ' ? '\u00A0' : letter}
            </motion.span>
          ))}
        </div>

        {/* Animated dots */}
        {isLoading && (
          <div className="flex items-center gap-1.5 ml-2">
            {[0, 1, 2].map((i) => (
              <motion.span
                key={i}
                className="w-2 h-2 rounded-full bg-purple-400"
                animate={{
                  scale: [1, 1.3, 1],
                  opacity: [0.5, 1, 0.5],
                }}
                transition={{
                  duration: 0.8,
                  repeat: Infinity,
                  delay: i * 0.2,
                  ease: "easeInOut",
                }}
              />
            ))}
          </div>
        )}
      </motion.div>

      {/* Chat Logo - Circular */}
      <motion.div
        className="flex items-center justify-center rounded-full shadow-lg overflow-hidden"
        style={{ 
          backgroundColor: chatLogoTransparent ? 'transparent' : chatLogoBg,
          width: `${chatLogoSize}px`,
          height: `${chatLogoSize}px`,
          minWidth: `${chatLogoSize}px`,
          minHeight: `${chatLogoSize}px`
        }}
        whileHover={{ scale: 1.05 }}
        animate={isLoading ? {
          scale: [1, 1.05, 1],
        } : {}}
        transition={{ duration: 1.5, repeat: isLoading ? Infinity : 0 }}
      >
        {chatLogoUrl ? (
          <img 
            src={chatLogoUrl} 
            alt="SPU" 
            className="object-contain"
            style={{ 
              width: `${chatLogoSize * 0.625}px`,
              height: `${chatLogoSize * 0.625}px`
            }}
          />
        ) : (
          <span className="text-white font-bold text-lg">🤖</span>
        )}
      </motion.div>
    </motion.div>
  );
}
