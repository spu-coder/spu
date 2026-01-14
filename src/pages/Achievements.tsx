import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Navigate } from 'react-router-dom';
import { 
  Trophy, Medal, Star, Flame, Target, BookOpen, Clock, Award,
  Crown, Zap, Gift, Lock, CheckCircle2, Sparkles, MessageSquare, 
  Calendar, Loader2, TrendingUp, Users, ChevronRight, Filter,
  X, Info, TrendingDown, Award as AwardIcon, Eye, CheckCircle, GraduationCap
} from 'lucide-react';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { CardGlass, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { MainLayout } from '@/components/layout/MainLayout';
import { useLanguageStore } from '@/stores/languageStore';
import { useAuthStore } from '@/stores/authStore';
import { useThemeStore } from '@/stores/themeStore';
import { cn } from '@/lib/utils';
import { celebrateAchievement } from '@/utils/confetti';
import { useAchievements, Achievement } from '@/hooks/useAchievements';
import { useLeaderboard } from '@/hooks/useLeaderboard';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

// Icon mapping
const iconMap: Record<string, any> = {
  star: Star, 
  book: BookOpen, 
  flame: Flame, 
  crown: Crown,
  target: Target, 
  zap: Zap, 
  award: Award, 
  gift: Gift,
  trophy: Trophy, 
  medal: Medal, 
  users: Users, 
  heart: Sparkles,
  eye: Eye, 
  'check-circle': CheckCircle, 
  'graduation-cap': GraduationCap,
};

const colorMap: Record<string, { text: string; bg: string; gradient: string }> = {
  primary: { text: 'text-primary', bg: 'bg-primary/10', gradient: 'from-primary to-primary/70' },
  yellow: { text: 'text-amber-500', bg: 'bg-amber-500/10', gradient: 'from-amber-500 to-yellow-500' },
  blue: { text: 'text-blue-500', bg: 'bg-blue-500/10', gradient: 'from-blue-500 to-cyan-500' },
  orange: { text: 'text-orange-500', bg: 'bg-orange-500/10', gradient: 'from-orange-500 to-red-500' },
  purple: { text: 'text-purple-500', bg: 'bg-purple-500/10', gradient: 'from-purple-500 to-pink-500' },
  green: { text: 'text-emerald-500', bg: 'bg-emerald-500/10', gradient: 'from-emerald-500 to-green-500' },
  cyan: { text: 'text-cyan-500', bg: 'bg-cyan-500/10', gradient: 'from-cyan-500 to-teal-500' },
  amber: { text: 'text-amber-500', bg: 'bg-amber-500/10', gradient: 'from-amber-500 to-orange-500' },
  pink: { text: 'text-pink-500', bg: 'bg-pink-500/10', gradient: 'from-pink-500 to-rose-500' },
  red: { text: 'text-red-500', bg: 'bg-red-500/10', gradient: 'from-red-500 to-rose-500' },
};

const challengeIconMap: Record<string, any> = {
  chat: MessageSquare, login: Calendar, course_view: BookOpen,
  study_group: Users, wellness: Sparkles,
};

type FilterType = 'all' | 'unlocked' | 'locked' | string; // string for category

// Helper function to get condition text
function getConditionText(conditionType: string, conditionValue: any, isRTL: boolean): string {
  if (!conditionValue) return isRTL ? 'غير محدد' : 'Not specified';
  
  switch (conditionType) {
    case 'xp_points':
      return isRTL 
        ? `الحصول على ${conditionValue.target || 0} نقطة XP`
        : `Earn ${conditionValue.target || 0} XP points`;
    
    case 'level':
      return isRTL 
        ? `الوصول إلى المستوى ${conditionValue.target || 0}`
        : `Reach level ${conditionValue.target || 0}`;
    
    case 'streak_days':
      return isRTL 
        ? `تسجيل الدخول لمدة ${conditionValue.target || 0} يوماً متتالياً`
        : `Log in for ${conditionValue.target || 0} consecutive days`;
    
    case 'chat_messages':
      return isRTL 
        ? `إرسال ${conditionValue.count || 0} رسالة دردشة`
        : `Send ${conditionValue.count || 0} chat messages`;
    
    case 'course_enrollments':
      return isRTL 
        ? `التسجيل في ${conditionValue.count || 0} مقرر`
        : `Enroll in ${conditionValue.count || 0} courses`;
    
    case 'gpa':
      return isRTL 
        ? `الحصول على معدل تراكمي ${conditionValue.target || 0} أو أعلى`
        : `Achieve GPA of ${conditionValue.target || 0} or higher`;
    
    case 'deadline_completed':
      return isRTL 
        ? `إكمال ${conditionValue.count || 0} مهمة`
        : `Complete ${conditionValue.count || 0} deadlines`;
    
    case 'event_trigger':
      const eventMap: Record<string, { ar: string; en: string }> = {
        login: { ar: 'تسجيل الدخول', en: 'Login' },
        chat: { ar: 'إرسال رسالة', en: 'Send chat message' },
        course_view: { ar: 'عرض مقرر', en: 'View course' },
        study_group: { ar: 'انضم لمجموعة دراسة', en: 'Join study group' },
      };
      const event = eventMap[conditionValue?.event || ''] || { ar: 'حدث غير معروف', en: 'Unknown event' };
      return isRTL ? event.ar : event.en;
    
    default:
      return isRTL ? 'شرط غير معروف' : 'Unknown condition';
  }
}

export default function Achievements() {
  const { t } = useTranslation();
  const { language } = useLanguageStore();
  const { userRole } = useAuthStore();
  const { theme } = useThemeStore();
  const isRTL = language === 'ar';
  const isDark = theme === 'dark';
  const [activeTab, setActiveTab] = useState('achievements');
  const [filter, setFilter] = useState<FilterType>('all');
  const [showNewAchievement, setShowNewAchievement] = useState(false);
  const [selectedAchievement, setSelectedAchievement] = useState<Achievement | null>(null);
  
  // Hide achievements page for advisors and admins
  if (userRole === 'advisor' || userRole === 'admin') {
    return <Navigate to="/dashboard" replace />;
  }
  
  const { achievements, studentData, unlockedCount, isLoading, checkAchievements, isCheckingAchievements } = useAchievements();
  const { leaderboard, challenges, currentUserRank, isLoading: leaderboardLoading } = useLeaderboard();

  // Calculate nextLevelXp same way as dashboard
  const currentLevel = studentData?.level || 1;
  const nextLevelXp = (currentLevel + 1) * 500;
  
  const userStats = {
    xp: studentData?.xp_points || 0,
    level: currentLevel,
    nextLevelXp: nextLevelXp,
    rank: currentUserRank || 'N/A',
    streak: studentData?.streak_days || 0,
    totalAchievements: unlockedCount,
    totalXp: achievements.filter(a => a.unlocked).reduce((sum, a) => sum + (a.xp_reward || 0), 0),
  };

  const xpProgress = Math.min((userStats.xp / userStats.nextLevelXp) * 100, 100);

  // Get unique categories
  const categories = Array.from(new Set(achievements.map(a => a.category)));

  // Filter achievements
  const filteredAchievements = achievements.filter(achievement => {
    if (filter === 'all') return true;
    if (filter === 'unlocked') return achievement.unlocked;
    if (filter === 'locked') return !achievement.unlocked;
    return achievement.category === filter;
  });

  // Check for newly unlocked achievements
  useEffect(() => {
    const newlyUnlocked = achievements.filter(a => a.isNewlyUnlocked);
    if (newlyUnlocked.length > 0) {
      setShowNewAchievement(true);
      celebrateAchievement();
      // Auto-hide after 5 seconds
      const timer = setTimeout(() => setShowNewAchievement(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [achievements]);

  return (
    <MainLayout>
      <div className="container mx-auto space-y-6 p-4 md:p-6">
        {/* New Achievement Notification */}
        <AnimatePresence>
          {showNewAchievement && (
            <motion.div
              initial={{ opacity: 0, y: -50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -50 }}
              className="fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-md w-full mx-4"
            >
              <Alert className="bg-gradient-to-r from-emerald-500 to-green-600 text-white border-0 shadow-xl">
                <Sparkles className="h-5 w-5" />
                <AlertDescription className="flex items-center justify-between w-full">
                  <span className="font-bold">
                    {isRTL ? '🎉 إنجاز جديد! تم فتح إنجاز جديد' : '🎉 New Achievement Unlocked!'}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-white hover:bg-white/20 h-6 w-6 p-0"
                    onClick={() => setShowNewAchievement(false)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </AlertDescription>
              </Alert>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Header Stats - Improved */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ duration: 0.5 }}
        >
          <CardGlass className={cn(
            "overflow-hidden border-0 text-white shadow-xl",
            isDark 
              ? "bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 shadow-purple-500/20"
              : "bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 shadow-purple-500/30"
          )}>
            <CardContent className="p-6 relative">
              <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-white/10 to-transparent rounded-full blur-3xl pointer-events-none" />
              
              <div className="flex flex-col gap-6 relative z-10">
                {/* Top Row: Level and Stats */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="relative">
                      <motion.div 
                        className="flex h-20 w-20 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm text-3xl font-bold border border-white/30"
                        animate={{ scale: [1, 1.05, 1] }}
                        transition={{ duration: 2, repeat: Infinity }}
                      >
                        {userStats.level}
                      </motion.div>
                      <motion.div 
                        className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-orange-500 to-red-500 text-white shadow-lg"
                        animate={{ rotate: [0, 10, -10, 0] }}
                        transition={{ duration: 2, repeat: Infinity }}
                      >
                        <Flame className="h-4 w-4" />
                      </motion.div>
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold">
                        {isRTL ? `المستوى ${userStats.level}` : `Level ${userStats.level}`}
                      </h2>
                      <p className="text-white/80 text-sm">
                        {userStats.xp.toLocaleString()} / {userStats.nextLevelXp.toLocaleString()} XP
                      </p>
                      <div className="mt-2 relative h-2.5 w-48 rounded-full bg-white/20 overflow-hidden">
                        <motion.div
                          className="absolute inset-y-0 left-0 bg-gradient-to-r from-white to-white/80 rounded-full"
                          initial={{ width: 0 }}
                          animate={{ width: `${xpProgress}%` }}
                          transition={{ duration: 1 }}
                        />
                      </div>
                      <p className="text-xs text-white/70 mt-1">
                        {userStats.nextLevelXp - userStats.xp} {isRTL ? 'نقطة متبقية للمستوى التالي' : 'XP to next level'}
                      </p>
                    </div>
                  </div>

                  {/* Stats Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <div className="rounded-xl bg-white/10 backdrop-blur-sm p-3 border border-white/20 text-center">
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <Trophy className="h-4 w-4 text-amber-300" />
                        <p className="text-2xl font-bold">{userStats.rank}</p>
                      </div>
                      <p className="text-xs text-white/80">{isRTL ? 'الترتيب' : 'Rank'}</p>
                    </div>
                    <div className="rounded-xl bg-white/10 backdrop-blur-sm p-3 border border-white/20 text-center">
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <Flame className="h-4 w-4 text-orange-300" />
                        <p className="text-2xl font-bold">{userStats.streak}</p>
                      </div>
                      <p className="text-xs text-white/80">{isRTL ? 'أيام متتالية' : 'Streak'}</p>
                    </div>
                    <div className="rounded-xl bg-white/10 backdrop-blur-sm p-3 border border-white/20 text-center">
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <AwardIcon className="h-4 w-4 text-purple-300" />
                        <p className="text-2xl font-bold">{userStats.totalAchievements}</p>
                      </div>
                      <p className="text-xs text-white/80">{isRTL ? 'إنجاز' : 'Achievements'}</p>
                    </div>
                    <div className="rounded-xl bg-white/10 backdrop-blur-sm p-3 border border-white/20 text-center">
                      <div className="flex items-center justify-center gap-1 mb-1">
                        <Star className="h-4 w-4 text-yellow-300" />
                        <p className="text-2xl font-bold">{userStats.totalXp}</p>
                      </div>
                      <p className="text-xs text-white/80">{isRTL ? 'نقاط من الإنجازات' : 'XP from Achievements'}</p>
                    </div>
                  </div>
                </div>

                {/* Progress Info */}
                <div className="flex items-center gap-2 text-white/80 text-sm">
                  <Info className="h-4 w-4" />
                  <span>
                    {isRTL 
                      ? `يمكنك كسب نقاط XP من خلال الإنجازات، الدردشة، إكمال المهام، والمزيد!`
                      : `Earn XP points through achievements, chat, completing tasks, and more!`
                    }
                  </span>
                </div>
              </div>
            </CardContent>
          </CardGlass>
        </motion.div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="glass grid w-full grid-cols-3 p-1">
            <TabsTrigger value="achievements" className="flex items-center gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-secondary data-[state=active]:text-white">
              <Trophy className="h-4 w-4" />
              {isRTL ? 'الإنجازات' : 'Achievements'}
              {unlockedCount > 0 && (
                <Badge variant="secondary" className="ml-1 text-xs">
                  {unlockedCount}/{achievements.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="leaderboard" className="flex items-center gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-secondary data-[state=active]:text-white">
              <Medal className="h-4 w-4" />
              {isRTL ? 'لوحة المتصدرين' : 'Leaderboard'}
            </TabsTrigger>
            <TabsTrigger value="challenges" className="flex items-center gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-secondary data-[state=active]:text-white">
              <Target className="h-4 w-4" />
              {isRTL ? 'التحديات' : 'Challenges'}
            </TabsTrigger>
          </TabsList>

          {/* Achievements Tab */}
          <TabsContent value="achievements" className="mt-6 space-y-4">
            {/* Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium text-muted-foreground">{isRTL ? 'تصفية:' : 'Filter:'}</span>
              <Button
                variant={filter === 'all' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilter('all')}
              >
                {isRTL ? 'الكل' : 'All'}
              </Button>
              <Button
                variant={filter === 'unlocked' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilter('unlocked')}
              >
                {isRTL ? 'مفتوحة' : 'Unlocked'} ({achievements.filter(a => a.unlocked).length})
              </Button>
              <Button
                variant={filter === 'locked' ? 'default' : 'outline'}
                size="sm"
                onClick={() => setFilter('locked')}
              >
                {isRTL ? 'مقفلة' : 'Locked'} ({achievements.filter(a => !a.unlocked).length})
              </Button>
              {categories.map(category => (
                <Button
                  key={category}
                  variant={filter === category ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setFilter(category)}
                >
                  {category}
                </Button>
              ))}
            </div>

            {isLoading || isCheckingAchievements ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : filteredAchievements.length === 0 ? (
              <CardGlass>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Trophy className="h-16 w-16 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">
                    {isRTL ? 'لا توجد إنجازات' : 'No achievements found'}
                  </p>
                </CardContent>
              </CardGlass>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredAchievements.map((achievement, index) => {
                  const IconComponent = iconMap[achievement.icon || 'trophy'] || Trophy;
                  const colors = colorMap[achievement.badge_color || 'primary'] || colorMap.primary;
                  const isNew = achievement.isNewlyUnlocked;
                  
                  const achievementCard = (
                    <CardGlass 
                      className={cn(
                        'relative overflow-hidden transition-all hover:shadow-2xl group cursor-pointer',
                        achievement.unlocked 
                          ? isDark
                            ? 'opacity-100 border-primary/30 bg-gradient-to-br from-background to-primary/5 hover:scale-105 hover:border-primary/50'
                            : 'opacity-100 border-primary/30 bg-gradient-to-br from-background to-primary/10 hover:scale-105 hover:border-primary/50'
                          : isDark
                            ? 'opacity-75 border-muted-foreground/20 bg-muted/20 hover:opacity-90'
                            : 'opacity-75 border-muted-foreground/30 bg-muted/30 hover:opacity-90',
                        isNew && 'ring-2 ring-emerald-500 shadow-lg shadow-emerald-500/50'
                      )}
                      onClick={() => setSelectedAchievement(achievement)}
                    >
                      {/* New Badge */}
                      {isNew && (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          className="absolute top-2 right-2 rtl:right-auto rtl:left-2 z-20"
                        >
                          <Badge className="bg-emerald-500 text-white animate-pulse">
                            <Sparkles className="h-3 w-3 mr-1" />
                            {isRTL ? 'جديد!' : 'New!'}
                          </Badge>
                        </motion.div>
                      )}

                      {/* Locked Badge - فقط للإنجازات المقفلة */}
                      {!achievement.unlocked && (
                        <div className="absolute top-2 left-2 rtl:left-auto rtl:right-2 z-10">
                          <Badge 
                            variant="outline" 
                            className={cn(
                              "backdrop-blur-sm",
                              isDark 
                                ? "bg-background/90 border-muted-foreground/30" 
                                : "bg-background/95 border-muted-foreground/40"
                            )}
                          >
                            <Lock className="h-3 w-3 mr-1" />
                            {isRTL ? 'مقفل' : 'Locked'}
                          </Badge>
                        </div>
                      )}

                      {/* Unlocked Badge - للإنجازات المفتوحة */}
                      {achievement.unlocked && !isNew && (
                        <div className="absolute top-2 left-2 rtl:left-auto rtl:right-2 z-10">
                          <Badge 
                            className={cn(
                              "text-white backdrop-blur-sm",
                              isDark 
                                ? "bg-emerald-500/90 border-emerald-400" 
                                : "bg-emerald-600 border-emerald-500"
                            )}
                          >
                            <CheckCircle2 className="h-3 w-3 mr-1" />
                            {isRTL ? 'مفتوح' : 'Unlocked'}
                          </Badge>
                        </div>
                      )}
                      
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          <motion.div 
                            className={cn(
                              'rounded-xl p-3 bg-gradient-to-br text-white shadow-lg flex-shrink-0',
                              colors.gradient,
                              isNew && 'animate-pulse',
                              !achievement.unlocked && isDark && 'opacity-60',
                              !achievement.unlocked && !isDark && 'opacity-70'
                            )}
                            whileHover={{ scale: 1.1, rotate: [0, -5, 5, 0] }}
                          >
                            <IconComponent className="h-6 w-6" />
                          </motion.div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-foreground text-sm leading-tight">
                              {isRTL ? (achievement.name_ar || achievement.name) : achievement.name}
                            </h3>
                            <p className="mt-1 text-xs text-muted-foreground line-clamp-2">
                              {isRTL ? (achievement.description_ar || achievement.description) : achievement.description}
                            </p>
                            <div className="flex items-center gap-2 mt-2 flex-wrap">
                              <Badge 
                                variant="secondary" 
                                className={cn(
                                  "text-xs font-bold",
                                  isDark 
                                    ? "bg-amber-500/20 text-amber-300 border-amber-500/30" 
                                    : "bg-amber-500/10 text-amber-700 border-amber-500/30"
                                )}
                              >
                                <Star className="h-3 w-3 mr-1" />
                                +{achievement.xp_reward || 0} XP
                              </Badge>
                              <Badge variant="outline" className="text-xs">
                                {achievement.category}
                              </Badge>
                            </div>
                            {achievement.earned_at && (
                              <p className="text-xs text-muted-foreground mt-2">
                                {isRTL ? 'تم الحصول عليه:' : 'Earned:'} {new Date(achievement.earned_at).toLocaleDateString(language)}
                              </p>
                            )}
                            {!achievement.unlocked && achievement.condition_type && (
                              <div className="mt-2 pt-2 border-t border-muted">
                                <p className="text-xs text-muted-foreground">
                                  <Info className="h-3 w-3 inline mr-1" />
                                  {getConditionText(achievement.condition_type, achievement.condition_value, isRTL)}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </CardGlass>
                  );

                  return (
                    <motion.div
                      key={achievement.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, delay: index * 0.05 }}
                      whileHover={{ y: -5, scale: 1.02 }}
                    >
                      {achievementCard}
                    </motion.div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Leaderboard Tab - Improved */}
          <TabsContent value="leaderboard" className="mt-6">
            {leaderboardLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (
              <div className="space-y-4">
                {/* Your Ranking Card */}
                {currentUserRank && currentUserRank <= leaderboard.length && (
                  <CardGlass className="bg-gradient-to-r from-primary/10 to-secondary/10 border-primary/20">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="text-2xl font-bold text-primary">
                            #{currentUserRank}
                          </div>
                          <div>
                            <p className="font-semibold">
                              {isRTL ? 'ترتيبك الحالي' : 'Your Current Rank'}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {userStats.xp.toLocaleString()} XP • {isRTL ? 'المستوى' : 'Level'} {userStats.level}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {currentUserRank === 1 && <Crown className="h-6 w-6 text-amber-500" />}
                          {currentUserRank <= 3 && (
                            <Badge className="bg-amber-500">
                              {isRTL ? 'أفضل 3' : 'Top 3'}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </CardGlass>
                )}

                <CardGlass>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Medal className="h-5 w-5 text-amber-500" />
                        {isRTL ? 'أفضل الطلاب' : 'Top Students'}
                      </div>
                      <Badge variant="secondary">
                        {leaderboard.length} {isRTL ? 'طالب' : 'students'}
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {leaderboard.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-12">
                        <Medal className="h-16 w-16 text-muted-foreground mb-4" />
                        <p className="text-muted-foreground text-center">
                          {isRTL ? 'لا توجد بيانات في لوحة المتصدرين حالياً' : 'No leaderboard data available at the moment'}
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {leaderboard.map((student, index) => (
                        <motion.div
                          key={student.studentId}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.3, delay: index * 0.05 }}
                          className={cn(
                            'flex items-center gap-4 rounded-xl p-4 transition-all',
                            student.rank <= 3 
                              ? 'bg-gradient-to-r from-amber-500/10 via-yellow-500/5 to-transparent border border-amber-500/20' 
                              : 'glass',
                            student.isCurrentUser && 'ring-2 ring-primary shadow-lg'
                          )}
                        >
                          <div className={cn(
                            'flex h-12 w-12 items-center justify-center rounded-xl font-bold shadow-lg flex-shrink-0',
                            student.rank === 1 && 'bg-gradient-to-br from-amber-400 to-yellow-600 text-white',
                            student.rank === 2 && 'bg-gradient-to-br from-slate-400 to-gray-500 text-white',
                            student.rank === 3 && 'bg-gradient-to-br from-amber-600 to-orange-700 text-white',
                            student.rank > 3 && 'bg-muted text-muted-foreground'
                          )}>
                            {student.rank <= 3 ? (
                              <Crown className="h-6 w-6" />
                            ) : (
                              <span className="text-lg">#{student.rank}</span>
                            )}
                          </div>
                          <Avatar className="h-12 w-12 border-2 border-border flex-shrink-0">
                            <AvatarImage src={student.avatarUrl || undefined} />
                            <AvatarFallback className="bg-gradient-to-br from-primary/20 to-secondary/20">
                              {(isRTL && student.nameAr ? student.nameAr : student.name).charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1 min-w-0">
                            <div className="font-semibold text-foreground truncate flex items-center gap-2 flex-wrap">
                              <span>{isRTL && student.nameAr ? student.nameAr : student.name}</span>
                              {student.isCurrentUser && (
                                <Badge className="ml-2" variant="secondary">
                                  {isRTL ? 'أنت' : 'You'}
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-3 mt-1">
                              <p className="text-xs text-muted-foreground">
                                {isRTL ? `المستوى ${student.level}` : `Level ${student.level}`}
                              </p>
                              <span className="text-xs text-muted-foreground">•</span>
                              <p className="text-xs text-muted-foreground">
                                {student.achievementsCount} {isRTL ? 'إنجاز' : 'achievements'}
                              </p>
                            </div>
                          </div>
                          <div className="text-end flex-shrink-0">
                            <p className="font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent text-lg">
                              {student.xp.toLocaleString()}
                            </p>
                            <p className="text-xs text-muted-foreground">XP</p>
                          </div>
                        </motion.div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </CardGlass>
              </div>
            )}
          </TabsContent>

          {/* Challenges Tab */}
          <TabsContent value="challenges" className="mt-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {challenges.map((challenge, index) => {
                const IconComponent = challengeIconMap[challenge.challengeType] || Target;
                // التأكد من أن التقدم لا يتجاوز الهدف في العرض
                const displayProgress = Math.min(challenge.currentProgress || 0, challenge.targetCount || 0);
                const isCompleted = challenge.isCompleted || (challenge.currentProgress >= challenge.targetCount && challenge.targetCount > 0);
                const progress = challenge.targetCount && challenge.targetCount > 0
                  ? Math.min((displayProgress / challenge.targetCount) * 100, 100)
                  : 0;
                
                return (
                  <motion.div
                    key={challenge.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.1 }}
                    whileHover={{ y: -3 }}
                  >
                    <CardGlass className={cn(
                      'transition-all',
                      isCompleted && 'border-emerald-500/30 bg-gradient-to-br from-emerald-500/5 to-green-500/5'
                    )}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div className={cn(
                              'rounded-xl p-3 shadow-lg',
                              isCompleted 
                                ? 'bg-gradient-to-br from-emerald-500 to-green-600' 
                                : 'bg-gradient-to-br from-primary to-secondary'
                            )}>
                              <IconComponent className="h-5 w-5 text-white" />
                            </div>
                            <div>
                              <h3 className="font-semibold text-foreground text-sm">
                                {isRTL && challenge.titleAr ? challenge.titleAr : challenge.title}
                              </h3>
                              <p className="text-xs text-muted-foreground mt-1">
                                {displayProgress} / {challenge.targetCount}
                              </p>
                            </div>
                          </div>
                          <Badge variant={isCompleted ? "default" : "secondary"} className="text-xs">
                            +{challenge.xpReward} XP
                          </Badge>
                        </div>
                        <div className="space-y-2">
                          <Progress 
                            value={progress} 
                            className={cn('h-2', isCompleted && '[&>div]:bg-emerald-500')} 
                          />
                          {isCompleted && (
                            <div className="flex items-center gap-2 text-emerald-500 text-sm">
                              <CheckCircle2 className="h-4 w-4" />
                              {isRTL ? 'مكتمل!' : 'Completed!'}
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </CardGlass>
                  </motion.div>
                );
              })}
              {challenges.length === 0 && (
                <CardGlass className="col-span-full">
                  <CardContent className="flex flex-col items-center justify-center py-12">
                    <Target className="h-16 w-16 text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">
                      {isRTL ? 'لا توجد تحديات نشطة حالياً' : 'No active challenges at the moment'}
                    </p>
                  </CardContent>
                </CardGlass>
              )}
            </div>
          </TabsContent>
        </Tabs>

        {/* Achievement Details Dialog */}
        <Dialog open={!!selectedAchievement} onOpenChange={(open) => !open && setSelectedAchievement(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            {selectedAchievement && (() => {
              const SelectedIconComponent = iconMap[selectedAchievement.icon || 'trophy'] || Trophy;
              const selectedColors = colorMap[selectedAchievement.badge_color || 'primary'] || colorMap.primary;
              
              return (
                <>
                  <DialogHeader>
                    <div className="flex items-start gap-4">
                      <motion.div 
                        className={cn(
                          'rounded-2xl p-4 bg-gradient-to-br text-white shadow-xl flex-shrink-0',
                          selectedColors.gradient
                        )}
                        initial={{ scale: 0.8, rotate: -10 }}
                        animate={{ scale: 1, rotate: 0 }}
                        transition={{ type: "spring", stiffness: 200 }}
                      >
                        <SelectedIconComponent className="h-12 w-12" />
                      </motion.div>
                    <div className="flex-1">
                      <DialogTitle className="text-2xl font-bold mb-2">
                        {isRTL ? (selectedAchievement.name_ar || selectedAchievement.name) : selectedAchievement.name}
                      </DialogTitle>
                      <div className="flex items-center gap-2 flex-wrap mt-2">
                        <Badge variant="outline" className="text-sm">
                          {selectedAchievement.category}
                        </Badge>
                        <Badge className={cn(
                          "text-sm",
                          selectedAchievement.unlocked 
                            ? "bg-emerald-500 hover:bg-emerald-600" 
                            : "bg-muted"
                        )}>
                          {selectedAchievement.unlocked ? (
                            <>
                              <CheckCircle2 className="h-3 w-3 mr-1" />
                              {isRTL ? 'مفتوح' : 'Unlocked'}
                            </>
                          ) : (
                            <>
                              <Lock className="h-3 w-3 mr-1" />
                              {isRTL ? 'مقفل' : 'Locked'}
                            </>
                          )}
                        </Badge>
                        <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white text-sm">
                          <Star className="h-3 w-3 mr-1" />
                          +{selectedAchievement.xp_reward || 0} XP
                        </Badge>
                      </div>
                    </div>
                  </div>
                </DialogHeader>

                <DialogDescription asChild>
                  <div className="space-y-4 mt-4">
                    {/* Description */}
                    <div>
                      <h4 className="font-semibold text-foreground mb-2">
                        {isRTL ? 'الوصف' : 'Description'}
                      </h4>
                      <p className="text-muted-foreground">
                        {isRTL 
                          ? (selectedAchievement.description_ar || selectedAchievement.description || 'لا يوجد وصف') 
                          : (selectedAchievement.description || 'No description')
                        }
                      </p>
                    </div>

                    {/* Earned Date */}
                    {selectedAchievement.earned_at && (
                      <div>
                        <h4 className="font-semibold text-foreground mb-2">
                          {isRTL ? 'تاريخ الحصول عليه' : 'Earned Date'}
                        </h4>
                        <p className="text-muted-foreground">
                          {new Date(selectedAchievement.earned_at).toLocaleDateString(language, {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </p>
                      </div>
                    )}

                    {/* Requirements */}
                    {selectedAchievement.condition_type && (
                      <div className="pt-4 border-t">
                        <h4 className="font-semibold text-foreground mb-2">
                          {isRTL ? 'الشروط المطلوبة' : 'Requirements'}
                        </h4>
                        <div className="bg-muted/50 p-4 rounded-lg">
                          <div className="flex items-start gap-2">
                            <Info className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
                            <p className="text-foreground">
                              {getConditionText(selectedAchievement.condition_type, selectedAchievement.condition_value, isRTL)}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Achievement Status */}
                    {!selectedAchievement.unlocked && (
                      <div className="pt-4 border-t">
                        <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-4">
                          <div className="flex items-start gap-2">
                            <Lock className="h-5 w-5 text-amber-500 mt-0.5 flex-shrink-0" />
                            <div>
                              <p className="font-semibold text-foreground mb-1">
                                {isRTL ? 'إنجاز غير محقق' : 'Achievement Not Unlocked'}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {isRTL 
                                  ? 'استمر في العمل لإكمال الشروط المطلوبة وفتح هذا الإنجاز!' 
                                  : 'Keep working to complete the requirements and unlock this achievement!'
                                }
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {selectedAchievement.unlocked && (
                      <div className="pt-4 border-t">
                        <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-4">
                          <div className="flex items-start gap-2">
                            <CheckCircle2 className="h-5 w-5 text-emerald-500 mt-0.5 flex-shrink-0" />
                            <div>
                              <p className="font-semibold text-foreground mb-1">
                                {isRTL ? 'إنجاز محقق!' : 'Achievement Unlocked!'}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {isRTL 
                                  ? 'تهانينا! لقد حققت هذا الإنجاز بنجاح.' 
                                  : 'Congratulations! You have successfully unlocked this achievement.'
                                }
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </DialogDescription>
                </>
              );
            })()}
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}