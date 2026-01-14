import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useLanguageStore } from '@/stores/languageStore';
import { useCareerPaths } from '@/hooks/useCareerPaths';
import { useCareerAI } from '@/hooks/useCareerAI';
import { useToast } from '@/hooks/use-toast';
import { MyCareerProfile } from '@/components/career/MyCareerProfile';
import { 
  Briefcase, Target, TrendingUp, BookOpen, Award, ChevronRight, 
  Code, Database, Brain, Palette, Globe, Shield, Rocket, CheckCircle2,
  Network, Heart, Cpu, DollarSign, Sparkles, Youtube, GraduationCap,
  FolderGit2, ExternalLink, Star, Quote, Play, Radio, Settings,
  Lightbulb, Zap, Users, Trophy, Loader2, BarChart3
} from 'lucide-react';

// Icon mapping
const iconMap: Record<string, any> = {
  code: Code,
  brain: Brain,
  database: Database,
  palette: Palette,
  shield: Shield,
  network: Network,
  heart: Heart,
  cpu: Cpu,
  globe: Globe,
  radio: Radio,
  settings: Settings,
};

const getDifficultyColor = (difficulty?: string) => {
  switch (difficulty) {
    case 'beginner': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
    case 'intermediate': return 'bg-amber-500/10 text-amber-500 border-amber-500/20';
    case 'advanced': return 'bg-red-500/10 text-red-500 border-red-500/20';
    default: return 'bg-muted text-muted-foreground';
  }
};

const getDifficultyLabel = (difficulty?: string, isRTL?: boolean) => {
  switch (difficulty) {
    case 'beginner': return isRTL ? 'مبتدئ' : 'Beginner';
    case 'intermediate': return isRTL ? 'متوسط' : 'Intermediate';
    case 'advanced': return isRTL ? 'متقدم' : 'Advanced';
    default: return difficulty;
  }
};

export default function Career() {
  const { t } = useTranslation();
  const { language } = useLanguageStore();
  const { toast } = useToast();
  const isRTL = language === 'ar';
  const { 
    careerPaths, 
    skills, 
    acquiredSkills, 
    resources, 
    successStories, 
    studentData,
    isLoading 
  } = useCareerPaths();
  
  const {
    trackedPaths,
    getCareerRecommendations,
    getSkillGap,
    trackCareer,
    isLoading: aiLoading
  } = useCareerAI();
  
  const [selectedPath, setSelectedPath] = useState<any | null>(null);
  const [selectedStory, setSelectedStory] = useState<any | null>(null);
  const [showRecommendations, setShowRecommendations] = useState(false);
  const [recommendations, setRecommendations] = useState<any>(null);
  const [showSkillGap, setShowSkillGap] = useState(false);
  const [skillGapData, setSkillGapData] = useState<any>(null);

  // Check if a path is being tracked
  const isPathTracked = (pathId: string) => {
    return trackedPaths?.some((tp: any) => tp.career_path_id === pathId);
  };

  // Handle starting career path tracking
  const handleStartPath = async (pathId: string) => {
    if (isPathTracked(pathId)) {
      toast({
        title: isRTL ? 'تتبع بالفعل' : 'Already Tracking',
        description: isRTL ? 'أنت تتبع هذا المسار بالفعل' : 'You are already tracking this path',
      });
      return;
    }
    
    await trackCareer.mutateAsync(pathId);
  };

  // Get AI recommendations
  const handleGetRecommendations = async () => {
    try {
      const result = await getCareerRecommendations.mutateAsync();
      setRecommendations(result);
      setShowRecommendations(true);
    } catch (error) {
      // Error handled in hook
    }
  };

  // Get skill gap analysis
  const handleGetSkillGap = async (pathId: string) => {
    try {
      const result = await getSkillGap.mutateAsync(pathId);
      setSkillGapData(result);
      setShowSkillGap(true);
    } catch (error) {
      // Error handled in hook
    }
  };

  const getDemandBadge = (demand: string) => {
    switch (demand) {
      case 'high':
        return <Badge className="bg-gradient-to-r from-emerald-500 to-green-600 text-white border-0">{t('career.high')}</Badge>;
      case 'medium':
        return <Badge className="bg-gradient-to-r from-amber-500 to-yellow-600 text-white border-0">{t('career.medium')}</Badge>;
      default:
        return <Badge className="bg-gradient-to-r from-slate-500 to-gray-600 text-white border-0">{t('career.low')}</Badge>;
    }
  };

  const youtubeChannels = resources.filter(r => r.type === 'youtube');
  const courses = resources.filter(r => r.type === 'course');
  const projects = resources.filter(r => r.type === 'project');

  return (
    <MainLayout>
      <div className="p-4 md:p-6 space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative"
        >
          <div className="flex items-center gap-3 mb-2">
            <div className="p-3 rounded-xl bg-gradient-to-br from-primary to-secondary text-white shadow-lg">
              <Briefcase className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
                {t('career.title')}
              </h1>
              <p className="text-muted-foreground">{t('career.subtitle')}</p>
            </div>
          </div>

          {/* Quick Stats */}
          {studentData && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
              <Card className="bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/20">
                      <Target className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{careerPaths.length}</p>
                      <p className="text-xs text-muted-foreground">{t('career.paths')}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-gradient-to-br from-emerald-500/10 to-emerald-500/5 border-emerald-500/20">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-emerald-500/20">
                      <Zap className="h-5 w-5 text-emerald-500" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{skills.length}</p>
                      <p className="text-xs text-muted-foreground">{t('career.totalSkills')}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-gradient-to-br from-amber-500/10 to-amber-500/5 border-amber-500/20">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-amber-500/20">
                      <Trophy className="h-5 w-5 text-amber-500" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{acquiredSkills.length}</p>
                      <p className="text-xs text-muted-foreground">{t('career.acquiredSkills')}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-gradient-to-br from-purple-500/10 to-purple-500/5 border-purple-500/20">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-purple-500/20">
                      <Lightbulb className="h-5 w-5 text-purple-500" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{resources.length}</p>
                      <p className="text-xs text-muted-foreground">{t('career.resources')}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* AI Actions */}
          <div className="flex flex-wrap gap-3 mt-4">
            <Button 
              onClick={handleGetRecommendations}
              disabled={getCareerRecommendations.isPending}
              className="gap-2 bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700"
            >
              {getCareerRecommendations.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Brain className="h-4 w-4" />
              )}
              {isRTL ? 'توصيات AI' : 'AI Recommendations'}
            </Button>
            {trackedPaths && trackedPaths.length > 0 && (
              <Badge variant="secondary" className="text-sm py-2">
                <Rocket className="h-3 w-3 me-1" />
                {trackedPaths.length} {isRTL ? 'مسار متتبع' : 'paths tracked'}
              </Badge>
            )}
          </div>
        </motion.div>

        <Tabs defaultValue="paths" className="space-y-6">
          <TabsList className="bg-muted/50 p-1 flex-wrap h-auto">
            <TabsTrigger value="paths" className="gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-secondary data-[state=active]:text-white">
              <Briefcase className="h-4 w-4" />
              {t('career.paths')}
            </TabsTrigger>
            <TabsTrigger value="skills" className="gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-secondary data-[state=active]:text-white">
              <Zap className="h-4 w-4" />
              {t('career.skills')}
            </TabsTrigger>
            <TabsTrigger value="resources" className="gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-secondary data-[state=active]:text-white">
              <BookOpen className="h-4 w-4" />
              {t('career.resources')}
            </TabsTrigger>
            <TabsTrigger value="stories" className="gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-secondary data-[state=active]:text-white">
              <Star className="h-4 w-4" />
              {t('career.stories')}
            </TabsTrigger>
            <TabsTrigger value="my-profile" className="gap-2 data-[state=active]:bg-gradient-to-r data-[state=active]:from-primary data-[state=active]:to-secondary data-[state=active]:text-white">
              <Settings className="h-4 w-4" />
              {isRTL ? 'ملفي المهني' : 'My Profile'}
            </TabsTrigger>
          </TabsList>

          {/* Career Paths Tab */}
          <TabsContent value="paths" className="space-y-6">
            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map(i => (
                  <Card key={i}>
                    <CardHeader>
                      <Skeleton className="h-12 w-12 rounded-xl" />
                      <Skeleton className="h-6 w-3/4 mt-4" />
                      <Skeleton className="h-4 w-full" />
                    </CardHeader>
                    <CardContent>
                      <Skeleton className="h-2 w-full" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : careerPaths.length === 0 ? (
              <Card className="p-12 text-center">
                <Briefcase className="h-16 w-16 mx-auto text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground">{t('career.noPathsYet')}</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {careerPaths.map((path: any, index: number) => {
                  const Icon = iconMap[path.icon] || Code;
                  return (
                    <motion.div
                      key={path.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                      whileHover={{ y: -5, scale: 1.02 }}
                    >
                      <Card 
                        className={`cursor-pointer transition-all duration-300 hover:shadow-xl group ${
                          selectedPath?.id === path.id ? 'ring-2 ring-primary shadow-lg' : ''
                        }`}
                        onClick={() => setSelectedPath(path)}
                      >
                        <CardHeader>
                          <div className="flex items-start justify-between">
                            <motion.div 
                              className={`p-3 rounded-xl bg-gradient-to-br from-primary to-secondary shadow-lg group-hover:scale-110 transition-transform`}
                              whileHover={{ rotate: [0, -10, 10, 0] }}
                            >
                              <Icon className="h-6 w-6 text-white" />
                            </motion.div>
                            {getDemandBadge(path.demand)}
                          </div>
                          <CardTitle className="mt-4 group-hover:text-primary transition-colors">
                            {isRTL ? path.titleAr : path.title}
                          </CardTitle>
                          <CardDescription className="line-clamp-2">
                            {isRTL ? path.descriptionAr : path.description}
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-4">
                            {/* Progress */}
                            <div>
                              <div className="flex justify-between text-sm mb-2">
                                <span className="text-muted-foreground">{t('career.progress')}</span>
                                <span className="font-semibold text-primary">{path.progress || 0}%</span>
                              </div>
                              <div className="relative h-2 rounded-full bg-muted overflow-hidden">
                                <motion.div
                                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-primary to-secondary rounded-full"
                                  initial={{ width: 0 }}
                                  animate={{ width: `${path.progress || 0}%` }}
                                  transition={{ duration: 1, delay: 0.2 }}
                                />
                              </div>
                            </div>

                            {/* Skill Match */}
                            <div>
                              <div className="flex justify-between text-sm mb-2">
                                <span className="text-muted-foreground">{t('career.careerMatch')}</span>
                                <span className="font-semibold text-emerald-500">{path.skillMatch || 0}%</span>
                              </div>
                              <div className="relative h-2 rounded-full bg-muted overflow-hidden">
                                <motion.div
                                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-500 to-green-500 rounded-full"
                                  initial={{ width: 0 }}
                                  animate={{ width: `${path.skillMatch || 0}%` }}
                                  transition={{ duration: 1, delay: 0.3 }}
                                />
                              </div>
                            </div>

                            {/* Salary */}
                            <div className="flex items-center justify-between text-sm">
                              <div className="flex items-center gap-1.5 text-muted-foreground">
                                <DollarSign className="h-4 w-4" />
                                <span>{t('career.salary')}</span>
                              </div>
                              <span className="font-semibold">{path.salaryRange || 'Varies'}</span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  );
                })}
              </div>
            )}

            {/* Selected Path Details */}
            <AnimatePresence>
              {selectedPath && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                >
                  <Card className="overflow-hidden">
                    <div className="bg-gradient-to-r from-primary to-secondary p-6">
                      <div className="flex items-center gap-4">
                        <div className="p-4 rounded-2xl bg-white/20 backdrop-blur-sm">
                          {(() => {
                            const Icon = iconMap[selectedPath.icon] || Code;
                            return <Icon className="h-8 w-8 text-white" />;
                          })()}
                        </div>
                        <div className="text-white">
                          <CardTitle className="text-xl text-white">
                            {isRTL ? selectedPath.titleAr : selectedPath.title}
                          </CardTitle>
                          <CardDescription className="text-white/80">
                            {isRTL ? selectedPath.descriptionAr : selectedPath.description}
                          </CardDescription>
                        </div>
                      </div>
                    </div>
                    <CardContent className="p-6 space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div>
                          <h4 className="font-semibold mb-3 flex items-center gap-2">
                            <Award className="h-4 w-4 text-primary" />
                            {t('career.requiredSkills')}
                          </h4>
                          <div className="flex flex-wrap gap-2">
                            {(isRTL ? selectedPath.skillsAr : selectedPath.skills)?.map((skill: any, idx: number) => {
                              const skillName = typeof skill === 'string' ? skill : (isRTL ? (skill.name_ar || skill.name) : skill.name);
                              const skillKey = typeof skill === 'string' ? skill : (skill.id || idx);
                              return (
                                <Badge key={skillKey} variant="secondary">{skillName}</Badge>
                              );
                            }) || <p className="text-muted-foreground text-sm">{isRTL ? 'لا توجد مهارات محددة' : 'No specific skills'}</p>}
                          </div>
                        </div>
                        <div>
                          <h4 className="font-semibold mb-3 flex items-center gap-2">
                            <BookOpen className="h-4 w-4 text-primary" />
                            {t('career.requiredCourses')}
                          </h4>
                          <div className="flex flex-wrap gap-2">
                            {selectedPath.courses?.map((course: any, idx: number) => {
                              const courseCode = typeof course === 'string' ? course : (course.code || course.name || course);
                              const courseKey = typeof course === 'string' ? course : (course.id || course.code || idx);
                              const isCompleted = selectedPath.completedCourses?.includes(courseCode) || 
                                                  (typeof course === 'object' && selectedPath.completedCourses?.includes(course.code));
                              return (
                                <Badge 
                                  key={courseKey} 
                                  variant={isCompleted ? "default" : "outline"}
                                  className={isCompleted ? "bg-gradient-to-r from-emerald-500 to-green-600 text-white border-0" : ""}
                                >
                                  {isCompleted && (
                                    <CheckCircle2 className="h-3 w-3 me-1" />
                                  )}
                                  {courseCode}
                                </Badge>
                              );
                            }) || <p className="text-muted-foreground text-sm">{isRTL ? 'لا توجد مقررات محددة' : 'No specific courses'}</p>}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button 
                          onClick={() => handleStartPath(selectedPath.id)}
                          disabled={trackCareer.isPending || isPathTracked(selectedPath.id)}
                          className="gap-2 bg-gradient-to-r from-primary to-secondary hover:opacity-90"
                        >
                          {trackCareer.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : isPathTracked(selectedPath.id) ? (
                            <CheckCircle2 className="h-4 w-4" />
                          ) : (
                            <Rocket className="h-4 w-4" />
                          )}
                          {isPathTracked(selectedPath.id) 
                            ? (isRTL ? 'يتم تتبعه' : 'Tracking') 
                            : t('career.startPath')
                          }
                        </Button>
                        <Button 
                          variant="outline"
                          onClick={() => handleGetSkillGap(selectedPath.id)}
                          disabled={getSkillGap.isPending}
                          className="gap-2"
                        >
                          {getSkillGap.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <BarChart3 className="h-4 w-4" />
                          )}
                          {isRTL ? 'تحليل الفجوة' : 'Skill Gap'}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </AnimatePresence>
          </TabsContent>

          {/* Skills Tab */}
          <TabsContent value="skills" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Acquired Skills */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                    {t('career.yourSkills')}
                  </CardTitle>
                  <CardDescription>
                    {isRTL ? `${acquiredSkills.length} مهارة مكتسبة من المقررات المكتملة` : `${acquiredSkills.length} skills acquired from completed courses`}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[300px] pr-4">
                    {acquiredSkills.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <Zap className="h-12 w-12 mx-auto mb-3 opacity-50" />
                        <p>{isRTL ? 'أكمل المقررات لاكتساب المهارات' : 'Complete courses to acquire skills'}</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {acquiredSkills.map((skill: any) => (
                          <motion.div 
                            key={skill.id}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="flex items-center gap-3 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20"
                          >
                            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                            <div className="flex-1">
                              <p className="font-medium">{isRTL ? skill.name_ar || skill.name : skill.name}</p>
                              {skill.category && (
                                <p className="text-xs text-muted-foreground">{skill.category}</p>
                              )}
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </CardContent>
              </Card>

              {/* All Skills */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Zap className="h-5 w-5 text-amber-500" />
                    {t('career.targetSkills')}
                  </CardTitle>
                  <CardDescription>
                    {isRTL ? `${skills.length} مهارة متاحة للتعلم` : `${skills.length} skills available to learn`}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[300px] pr-4">
                    <div className="flex flex-wrap gap-2">
                      {skills.map((skill: any) => {
                        const isAcquired = acquiredSkills.some((as: any) => as.id === skill.id);
                        return (
                          <Badge 
                            key={skill.id} 
                            variant={isAcquired ? "default" : "outline"}
                            className={isAcquired ? "bg-emerald-500 hover:bg-emerald-600" : "hover:bg-muted"}
                          >
                            {isAcquired && <CheckCircle2 className="h-3 w-3 me-1" />}
                            {isRTL ? skill.name_ar || skill.name : skill.name}
                          </Badge>
                        );
                      })}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Resources Tab */}
          <TabsContent value="resources" className="space-y-6">
            {/* YouTube Channels */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Youtube className="h-5 w-5 text-red-500" />
                  {t('career.youtube')}
                </CardTitle>
                <CardDescription>
                  {isRTL ? 'قنوات يوتيوب موصى بها لتعلم المهارات التقنية' : 'Recommended YouTube channels for learning technical skills'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {youtubeChannels.map((channel, index) => (
                    <motion.a
                      key={channel.id}
                      href={channel.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="block"
                    >
                      <Card className="h-full hover:shadow-lg transition-shadow cursor-pointer group">
                        <CardContent className="p-4">
                          <div className="flex items-start gap-3">
                            <div className="p-2 rounded-lg bg-red-500/10 group-hover:bg-red-500/20 transition-colors">
                              <Play className="h-5 w-5 text-red-500" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-semibold truncate group-hover:text-primary transition-colors">
                                {isRTL ? channel.titleAr : channel.title}
                              </h4>
                              <p className="text-sm text-muted-foreground line-clamp-2">
                                {isRTL ? channel.descriptionAr : channel.description}
                              </p>
                              <div className="flex items-center gap-2 mt-2">
                                <Badge variant="outline" className="text-xs">YouTube</Badge>
                                <ExternalLink className="h-3 w-3 text-muted-foreground" />
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.a>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Online Courses */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <GraduationCap className="h-5 w-5 text-blue-500" />
                  {t('career.courses')}
                </CardTitle>
                <CardDescription>
                  {isRTL ? 'كورسات أونلاين من أفضل المنصات التعليمية' : 'Online courses from top learning platforms'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {courses.map((course, index) => (
                    <motion.a
                      key={course.id}
                      href={course.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="block"
                    >
                      <Card className="h-full hover:shadow-lg transition-shadow cursor-pointer group">
                        <CardContent className="p-4">
                          <div className="flex items-start gap-3">
                            <div className="p-2 rounded-lg bg-blue-500/10 group-hover:bg-blue-500/20 transition-colors">
                              <GraduationCap className="h-5 w-5 text-blue-500" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-semibold group-hover:text-primary transition-colors">
                                {isRTL ? course.titleAr : course.title}
                              </h4>
                              <p className="text-sm text-muted-foreground line-clamp-2">
                                {isRTL ? course.descriptionAr : course.description}
                              </p>
                              <div className="flex items-center gap-2 mt-2 flex-wrap">
                                <Badge variant="outline" className="text-xs">{course.platform}</Badge>
                                {course.duration && (
                                  <Badge variant="outline" className="text-xs">{course.duration}</Badge>
                                )}
                                {course.difficulty && (
                                  <Badge className={`text-xs ${getDifficultyColor(course.difficulty)}`}>
                                    {getDifficultyLabel(course.difficulty, isRTL)}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.a>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Projects */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FolderGit2 className="h-5 w-5 text-purple-500" />
                  {t('career.projects')}
                </CardTitle>
                <CardDescription>
                  {isRTL ? 'مشاريع عملية لبناء محفظتك وتطبيق مهاراتك' : 'Hands-on projects to build your portfolio and apply your skills'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {projects.map((project, index) => (
                    <motion.a
                      key={project.id}
                      href={project.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                      className="block"
                    >
                      <Card className="h-full hover:shadow-lg transition-shadow cursor-pointer group">
                        <CardContent className="p-4">
                          <div className="flex items-start gap-3">
                            <div className="p-2 rounded-lg bg-purple-500/10 group-hover:bg-purple-500/20 transition-colors">
                              <FolderGit2 className="h-5 w-5 text-purple-500" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h4 className="font-semibold group-hover:text-primary transition-colors">
                                {isRTL ? project.titleAr : project.title}
                              </h4>
                              <p className="text-sm text-muted-foreground line-clamp-2">
                                {isRTL ? project.descriptionAr : project.description}
                              </p>
                              <div className="flex items-center gap-2 mt-2">
                                {project.difficulty && (
                                  <Badge className={`text-xs ${getDifficultyColor(project.difficulty)}`}>
                                    {getDifficultyLabel(project.difficulty, isRTL)}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </motion.a>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Success Stories Tab */}
          <TabsContent value="stories" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {successStories.map((story, index) => (
                <motion.div
                  key={story.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Card className="h-full hover:shadow-lg transition-shadow">
                    <CardContent className="p-6">
                      <div className="flex items-start gap-4">
                        <Avatar className="h-16 w-16 border-2 border-primary">
                          <AvatarFallback className="bg-gradient-to-br from-primary to-secondary text-white text-lg">
                            {(isRTL ? story.nameAr : story.name).split(' ').map(n => n[0]).join('')}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <h3 className="font-bold text-lg">{isRTL ? story.nameAr : story.name}</h3>
                          <p className="text-primary font-medium">{isRTL ? story.roleAr : story.role}</p>
                          <p className="text-sm text-muted-foreground">
                            {isRTL ? story.companyAr : story.company} • {story.graduationYear}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 relative">
                        <Quote className="absolute -top-2 -start-2 h-8 w-8 text-primary/20" />
                        <p className="text-muted-foreground ps-6 italic line-clamp-4">
                          {isRTL ? story.storyAr : story.story}
                        </p>
                      </div>

                      <div className="mt-4 p-3 rounded-lg bg-gradient-to-r from-primary/10 to-secondary/10 border border-primary/20">
                        <p className="text-sm font-medium flex items-center gap-2">
                          <Lightbulb className="h-4 w-4 text-primary" />
                          {isRTL ? 'نصيحة' : 'Advice'}:
                        </p>
                        <p className="text-sm text-muted-foreground mt-1">
                          {isRTL ? story.adviceAr : story.advice}
                        </p>
                      </div>

                      <Button 
                        variant="outline" 
                        className="mt-4 w-full"
                        onClick={() => setSelectedStory(story)}
                      >
                        {t('career.readMore')}
                        <ChevronRight className="h-4 w-4 ms-2" />
                      </Button>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </TabsContent>

          {/* My Profile Tab */}
          <TabsContent value="my-profile" className="space-y-6">
            <MyCareerProfile />
          </TabsContent>
        </Tabs>

        {/* AI Recommendations Dialog */}
        <Dialog open={showRecommendations} onOpenChange={setShowRecommendations}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Brain className="h-5 w-5 text-purple-500" />
                {isRTL ? 'توصيات المسار المهني' : 'Career Path Recommendations'}
              </DialogTitle>
              <DialogDescription>
                {isRTL ? recommendations?.summary_ar : recommendations?.summary_en}
              </DialogDescription>
            </DialogHeader>
            {((recommendations?.recommendations || recommendations?.career_paths)?.length > 0) ? (
              <div className="space-y-4 mt-4">
                {(recommendations?.recommendations || recommendations?.career_paths || []).map((rec: any, i: number) => {
                  // Handle both old format (recommendations array) and new format (career_paths array)
                  const pathName = rec.path_name || rec.name || rec.name_ar;
                  const pathNameAr = rec.path_name_ar || rec.name_ar || rec.name;
                  const description = rec.reason_en || rec.description || '';
                  const descriptionAr = rec.reason_ar || rec.description_ar || '';
                  const matchScore = rec.match_score || rec.course_progress || rec.skill_match || 0;
                  const keySkills = rec.key_skills || [];
                  
                  return (
                    <motion.div
                      key={rec.id || i}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="p-4 rounded-xl bg-gradient-to-r from-purple-500/10 to-pink-500/10 border border-purple-500/20"
                    >
                      <div className="flex items-start justify-between">
                        <h4 className="font-semibold">{isRTL ? pathNameAr : pathName}</h4>
                        <Badge className="bg-purple-500">{matchScore}%</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-2">
                        {isRTL ? descriptionAr : description}
                      </p>
                      {keySkills.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {keySkills.map((skill: any, j: number) => {
                            const skillName = typeof skill === 'string' ? skill : (isRTL ? (skill.name_ar || skill.name) : skill.name);
                            const skillId = typeof skill === 'string' ? skill : skill.id;
                            return (
                              <Badge key={skillId || j} variant="outline" className="text-xs">{skillName}</Badge>
                            );
                          })}
                        </div>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            ) : (
              <Alert className="mt-4">
                <AlertDescription>
                  {isRTL ? 'لا توجد توصيات حالياً. أكمل المزيد من المقررات للحصول على توصيات مخصصة.' : 'No recommendations yet. Complete more courses to get personalized recommendations.'}
                </AlertDescription>
              </Alert>
            )}
          </DialogContent>
        </Dialog>

        {/* Skill Gap Dialog */}
        <Dialog open={showSkillGap} onOpenChange={setShowSkillGap}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-blue-500" />
                {isRTL ? 'تحليل فجوة المهارات' : 'Skill Gap Analysis'}
              </DialogTitle>
              <DialogDescription>
                {isRTL ? 'عرض تحليل فجوة المهارات المطلوبة لمسارك المهني' : 'View skill gap analysis for your career path'}
              </DialogDescription>
            </DialogHeader>
            {skillGapData && (
              <div className="space-y-6 mt-4">
                {/* Overall Progress */}
                <div className="text-center p-4 rounded-xl bg-gradient-to-br from-blue-500/10 to-cyan-500/10">
                  <div className="text-4xl font-bold text-blue-500">{skillGapData.overall_progress || skillGapData.progress_percentage || 0}%</div>
                  <p className="text-muted-foreground">{isRTL ? 'التقدم العام' : 'Overall Progress'}</p>
                </div>

                {/* Acquired Skills */}
                {(skillGapData.acquired_skills || skillGapData.acquiredSkills)?.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-emerald-500 mb-2 flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4" />
                      {isRTL ? 'المهارات المكتسبة' : 'Acquired Skills'}
                    </h4>
                    <div className="flex flex-wrap gap-1">
                      {(skillGapData.acquired_skills || skillGapData.acquiredSkills).map((skill: any, i: number) => {
                        const skillName = typeof skill === 'string' ? skill : (isRTL ? (skill.name_ar || skill.name) : skill.name);
                        const skillId = typeof skill === 'string' ? skill : skill.id;
                        return (
                          <Badge key={skillId || i} className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30">{skillName}</Badge>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Missing Skills */}
                {(skillGapData.skill_gaps || skillGapData.missing_skills || skillGapData.missingSkills)?.length > 0 && (
                  <div>
                    <h4 className="font-semibold text-amber-500 mb-2 flex items-center gap-2">
                      <Target className="h-4 w-4" />
                      {isRTL ? 'المهارات المطلوبة' : 'Skills to Acquire'}
                    </h4>
                    <div className="flex flex-wrap gap-1">
                      {(skillGapData.skill_gaps || skillGapData.missing_skills || skillGapData.missingSkills).map((skill: any, i: number) => {
                        const skillName = typeof skill === 'string' ? skill : (isRTL ? (skill.name_ar || skill.name) : skill.name);
                        const skillId = typeof skill === 'string' ? skill : skill.id;
                        return (
                          <Badge key={skillId || i} variant="outline" className="border-amber-500/50 text-amber-600">{skillName}</Badge>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Recommended Courses */}
                {skillGapData.recommended_courses?.length > 0 && (
                  <div>
                    <h4 className="font-semibold mb-2 flex items-center gap-2">
                      <BookOpen className="h-4 w-4 text-primary" />
                      {isRTL ? 'المقررات الموصى بها' : 'Recommended Courses'}
                    </h4>
                    <div className="space-y-2">
                      {skillGapData.recommended_courses.map((course: string, i: number) => (
                        <div key={i} className="p-2 rounded-lg bg-muted/50 flex items-center gap-2">
                          <GraduationCap className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm">{course}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* AI Advice */}
                {(skillGapData.advice_en || skillGapData.advice_ar) && (
                  <Alert>
                    <Brain className="h-4 w-4" />
                    <AlertDescription>
                      {isRTL ? skillGapData.advice_ar : skillGapData.advice_en}
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}
