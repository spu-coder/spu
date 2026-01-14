import { Moon, Sun, Languages, LogOut, User, Settings, ShieldCheck, Crown, GraduationCap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useThemeStore } from '@/stores/themeStore';
import { useLanguageStore } from '@/stores/languageStore';
import { useAuthStore } from '@/stores/authStore';
import { useAppSettings } from '@/hooks/useAppSettings';
import { supabase } from '@/integrations/supabase/client';
import { SidebarTrigger } from '@/components/ui/sidebar';
import NotificationBell from '@/components/notifications/NotificationBell';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';

export function Navbar() {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useThemeStore();
  const { language, setLanguage, t } = useLanguageStore();
  const { user, userRole, reset } = useAuthStore();
  const { logoUrl, appName, appNameAr, settings } = useAppSettings();
  const logoAnimation = settings?.logo_animation || 'none';
  const nameAnimation = settings?.name_animation || 'none';
  const { t: translate } = useTranslation();

  // Get user profile for avatar
  const { data: profile } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from('profiles')
        .select('avatar_url, full_name, full_name_ar')
        .eq('user_id', user.id)
        .single();
      if (error) {
        console.error('Error fetching profile:', error);
        return null;
      }
      return data;
    },
    enabled: !!user?.id,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });

  const handleLogout = async () => {
    await supabase.auth.signOut();
    reset();
    navigate('/auth');
  };

  const getInitials = (email: string) => {
    return email?.charAt(0).toUpperCase() || 'U';
  };

  // Get role display info
  const getRoleDisplay = () => {
    const isDark = theme === 'dark';
    
    if (userRole === 'admin') {
      return { 
        ar: 'مدير النظام', 
        en: 'Admin', 
        icon: Crown, 
        color: 'bg-red-500',
        badgeColor: isDark ? 'bg-red-400' : 'bg-red-500',
        borderColor: 'border-red-500',
        ringColor: 'ring-red-500 dark:ring-red-400',
        shadowColor: 'shadow-red-500/50 dark:shadow-red-400/50',
        glowColor: 'shadow-[0_0_15px_rgba(239,68,68,0.6)] dark:shadow-[0_0_15px_rgba(248,113,113,0.6)]'
      };
    }
    if (userRole === 'advisor') {
      return { 
        ar: 'مشرف', 
        en: 'Advisor', 
        icon: ShieldCheck, 
        color: 'bg-emerald-500',
        badgeColor: isDark ? 'bg-emerald-400' : 'bg-emerald-500',
        borderColor: 'border-emerald-500',
        ringColor: 'ring-emerald-500 dark:ring-emerald-400',
        shadowColor: 'shadow-emerald-500/50 dark:shadow-emerald-400/50',
        glowColor: 'shadow-[0_0_15px_rgba(16,185,129,0.6)] dark:shadow-[0_0_15px_rgba(52,211,153,0.6)]'
      };
    }
    return { 
      ar: 'طالب', 
      en: 'Student', 
      icon: GraduationCap, 
      color: 'bg-indigo-500',
      badgeColor: isDark ? 'bg-cyan-400' : 'bg-indigo-500',
      borderColor: 'border-indigo-500',
      ringColor: 'ring-indigo-500 dark:ring-cyan-400',
      shadowColor: 'shadow-indigo-500/50 dark:shadow-cyan-400/50',
      glowColor: 'shadow-[0_0_15px_rgba(99,102,241,0.6)] dark:shadow-[0_0_15px_rgba(34,211,238,0.6)]'
    };
  };

  const roleInfo = getRoleDisplay();
  const isRTL = language === 'ar';

  // Get display name based on language
  const getDisplayName = () => {
    if (isRTL) {
      return profile?.full_name_ar || profile?.full_name || user?.full_name || user?.email || '';
    }
    return profile?.full_name || user?.full_name || user?.email || '';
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
    <header className="fixed top-0 left-0 right-0 z-50 w-full border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-[#121A2E] backdrop-blur-lg">
      <div className="flex h-16 items-center gap-4 px-4 md:px-6">
        <SidebarTrigger />
        
        {/* Logo */}
        <div className="flex items-center gap-3">
          <motion.div 
            className="flex h-9 w-9 items-center justify-center rounded-lg overflow-hidden"
            animate={
              logoAnimation === 'pulse' ? { scale: [1, 1.05, 1] } :
              logoAnimation === 'bounce' ? { y: [0, -4, 0] } :
              logoAnimation === 'spin' ? { rotate: [0, 360] } :
              logoAnimation === 'scale' ? { scale: [1, 1.1, 1] } :
              {}
            }
            transition={
              logoAnimation === 'spin' ? { duration: 3, repeat: Infinity, ease: 'linear' } :
              logoAnimation !== 'none' ? { duration: 2, repeat: Infinity, ease: 'easeInOut' } :
              {}
            }
          >
            {logoUrl ? (
              <img 
                src={logoUrl} 
                alt="Logo" 
                className="h-full w-full object-contain" 
                style={{ background: 'transparent' }}
              />
            ) : (
              <div className="h-full w-full rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 dark:from-cyan-400 dark:via-purple-400 shadow-lg shadow-indigo-500/20 dark:shadow-cyan-500/20 flex items-center justify-center">
                <GraduationCap className="h-5 w-5 text-white" />
              </div>
            )}
          </motion.div>
          <motion.span 
            className="text-xl font-bold bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent"
            animate={
              nameAnimation === 'fade' ? { opacity: [1, 0.7, 1] } :
              nameAnimation === 'slide' ? { x: [0, 5, 0] } :
              nameAnimation === 'glow' ? { 
                textShadow: [
                  '0 0 0px rgba(79, 70, 229, 0)',
                  '0 0 10px rgba(79, 70, 229, 0.5)',
                  '0 0 0px rgba(79, 70, 229, 0)'
                ]
              } :
              {}
            }
            transition={
              nameAnimation !== 'none' ? { duration: 2, repeat: Infinity, ease: 'easeInOut' } :
              {}
            }
          >
            {language === 'ar' ? appNameAr : appName}
          </motion.span>
        </div>

        <div className="flex-1" />

        {/* Actions */}
        <div className="flex items-center gap-2">
          {/* Notifications */}
          {user && <NotificationBell />}
          
          {/* Language Toggle */}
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
                <p>{language === 'ar' ? translate('auth.switchToEnglish', { ns: 'translation' }) : translate('auth.switchToArabic', { ns: 'translation' })}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* Theme Toggle */}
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
                <p>{theme === 'light' ? translate('auth.switchToDark', { ns: 'translation' }) : translate('auth.switchToLight', { ns: 'translation' })}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          {/* User Menu */}
          {user && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="ghost" 
                  className={`relative h-10 w-10 rounded-full ring-2 ${roleInfo.ringColor} ring-offset-2 ring-offset-background ${roleInfo.glowColor} transition-all duration-300 hover:ring-[3px] hover:scale-105`}
                >
                  <Avatar className="h-9 w-9 ring-1 ring-white/20">
                    <AvatarImage src={profile?.avatar_url || ''} alt={user.email || ''} />
                    <AvatarFallback className={`text-white ${roleInfo.color} shadow-lg`}>
                      {getInitials(profile?.full_name || user.email || '')}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent 
                className="w-auto min-w-[200px] max-w-[min(320px,calc(100vw-2rem))]"
                align={isRTL ? 'start' : 'end'} 
                alignOffset={isRTL ? -12 : -8}
                sideOffset={12}
                forceMount 
                dir={isRTL ? 'rtl' : 'ltr'}
                collisionPadding={20}
              >
                <div className={`flex flex-col gap-1.5 p-3 ${isRTL ? 'items-end' : 'items-start'}`} dir={isRTL ? 'rtl' : 'ltr'}>
                  <p 
                    className={`text-sm font-semibold w-full ${isRTL ? 'text-right' : 'text-left'}`} 
                    dir={isRTL ? 'rtl' : 'ltr'}
                  >
                    {getDisplayName()}
                  </p>
                  <p 
                    className={`text-xs text-muted-foreground w-full ${isRTL ? 'text-right' : 'text-left'}`} 
                    dir="ltr"
                  >
                    {user.email}
                  </p>
                  <Badge 
                    variant="secondary" 
                    className={`${roleInfo.badgeColor} text-white text-xs w-fit flex items-center gap-1 shadow-sm mt-1 ${isRTL ? 'flex-row-reverse ml-auto' : 'mr-auto'}`} 
                    dir={isRTL ? 'rtl' : 'ltr'}
                  >
                    {isRTL ? (
                      <>
                        <span>{t(roleInfo.ar, roleInfo.en)}</span>
                        <roleInfo.icon className="h-3 w-3 shrink-0" />
                      </>
                    ) : (
                      <>
                        <roleInfo.icon className="h-3 w-3 shrink-0" />
                        <span>{t(roleInfo.ar, roleInfo.en)}</span>
                      </>
                    )}
                  </Badge>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  onClick={() => navigate('/profile')} 
                  className={`gap-2 cursor-pointer ${isRTL ? 'flex-row-reverse' : ''}`} 
                  dir={isRTL ? 'rtl' : 'ltr'}
                >
                  {isRTL ? (
                    <>
                      <span className="flex-1 text-right">{t('الملف الشخصي', 'Profile')}</span>
                      <User className="h-4 w-4 shrink-0" />
                    </>
                  ) : (
                    <>
                      <User className="h-4 w-4 shrink-0" />
                      <span className="flex-1 text-left">{t('الملف الشخصي', 'Profile')}</span>
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => navigate('/settings')} 
                  className={`gap-2 cursor-pointer ${isRTL ? 'flex-row-reverse' : ''}`} 
                  dir={isRTL ? 'rtl' : 'ltr'}
                >
                  {isRTL ? (
                    <>
                      <span className="flex-1 text-right">{t('الإعدادات', 'Settings')}</span>
                      <Settings className="h-4 w-4 shrink-0" />
                    </>
                  ) : (
                    <>
                      <Settings className="h-4 w-4 shrink-0" />
                      <span className="flex-1 text-left">{t('الإعدادات', 'Settings')}</span>
                    </>
                  )}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem 
                  onClick={handleLogout} 
                  className={`text-destructive gap-2 cursor-pointer ${isRTL ? 'flex-row-reverse' : ''}`} 
                  dir={isRTL ? 'rtl' : 'ltr'}
                >
                  {isRTL ? (
                    <>
                      <span className="flex-1 text-right">{t('تسجيل الخروج', 'Logout')}</span>
                      <LogOut className="h-4 w-4 shrink-0" />
                    </>
                  ) : (
                    <>
                      <LogOut className="h-4 w-4 shrink-0" />
                      <span className="flex-1 text-left">{t('تسجيل الخروج', 'Logout')}</span>
                    </>
                  )}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
    </header>
  );
}
