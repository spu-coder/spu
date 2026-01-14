import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useLanguageStore } from '@/stores/languageStore';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCareerAI } from '@/hooks/useCareerAI';
import { useToast } from '@/hooks/use-toast';
import { 
  Search, Zap, Wrench, BookOpen, Plus, Check, Loader2,
  Code, Database, Brain, Shield, Network, Cpu, Settings,
  Star, Award, TrendingUp
} from 'lucide-react';

interface Skill {
  id: string;
  name: string;
  name_ar: string | null;
  description: string | null;
  category: string | null;
  courses_count: number;
}

interface Tool {
  id: string;
  name: string;
  name_ar: string | null;
  description: string | null;
  category: string | null;
  courses_count: number;
}

interface Topic {
  id: string;
  name: string;
  name_ar: string | null;
  description: string | null;
  courses_count: number;
}

const categoryIcons: Record<string, any> = {
  'programming': Code,
  'database': Database,
  'ai': Brain,
  'security': Shield,
  'networking': Network,
  'hardware': Cpu,
  'tools': Settings,
};

const proficiencyLevels = [
  { value: 'beginner', label_en: 'Beginner', label_ar: 'مبتدئ' },
  { value: 'intermediate', label_en: 'Intermediate', label_ar: 'متوسط' },
  { value: 'advanced', label_en: 'Advanced', label_ar: 'متقدم' },
  { value: 'expert', label_en: 'Expert', label_ar: 'خبير' },
];

export default function SkillsExplorer() {
  const { language } = useLanguageStore();
  const isRTL = language === 'ar';
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [addSkillDialog, setAddSkillDialog] = useState<{ open: boolean; skill: Skill | null }>({ open: false, skill: null });
  const [proficiency, setProficiency] = useState('intermediate');

  const { studentSkills, addSkill, removeSkill, skillsLoading } = useCareerAI();

  const t = (ar: string, en: string) => isRTL ? ar : en;

  // Get student skill IDs for checking
  const studentSkillIds = useMemo(() => {
    return new Set(studentSkills?.map((ss: any) => ss.skill_id) || []);
  }, [studentSkills]);

  // Fetch skills with course counts
  const { data: skills = [], isLoading: skillsFetching } = useQuery({
    queryKey: ['skills-explorer'],
    queryFn: async () => {
      const { data: skillsData, error: skillsError } = await supabase
        .from('skills')
        .select('*')
        .order('name');
      
      if (skillsError) throw skillsError;

      const { data: courseSkills } = await supabase
        .from('course_skills')
        .select('skill_id');

      const skillCounts = new Map<string, number>();
      courseSkills?.forEach((cs: any) => {
        skillCounts.set(cs.skill_id, (skillCounts.get(cs.skill_id) || 0) + 1);
      });

      return (skillsData || []).map((skill: any) => ({
        ...skill,
        courses_count: skillCounts.get(skill.id) || 0,
      })) as Skill[];
    },
  });

  // Fetch tools with course counts
  const { data: tools = [], isLoading: toolsLoading } = useQuery({
    queryKey: ['tools-explorer'],
    queryFn: async () => {
      const { data: toolsData, error: toolsError } = await supabase
        .from('tools')
        .select('*')
        .order('name');
      
      if (toolsError) throw toolsError;

      const { data: courseTools } = await supabase
        .from('course_tools')
        .select('tool_id');

      const toolCounts = new Map<string, number>();
      courseTools?.forEach((ct: any) => {
        toolCounts.set(ct.tool_id, (toolCounts.get(ct.tool_id) || 0) + 1);
      });

      return (toolsData || []).map((tool: any) => ({
        ...tool,
        courses_count: toolCounts.get(tool.id) || 0,
      })) as Tool[];
    },
  });

  // Fetch topics with course counts
  const { data: topics = [], isLoading: topicsLoading } = useQuery({
    queryKey: ['topics-explorer'],
    queryFn: async () => {
      const { data: topicsData, error: topicsError } = await supabase
        .from('topics')
        .select('*')
        .order('name');
      
      if (topicsError) throw topicsError;

      const { data: courseTopics } = await supabase
        .from('course_topics')
        .select('topic_id');

      const topicCounts = new Map<string, number>();
      courseTopics?.forEach((ct: any) => {
        topicCounts.set(ct.topic_id, (topicCounts.get(ct.topic_id) || 0) + 1);
      });

      return (topicsData || []).map((topic: any) => ({
        ...topic,
        courses_count: topicCounts.get(topic.id) || 0,
      })) as Topic[];
    },
  });

  // Get unique categories
  const categories = useMemo(() => {
    const allCategories = new Set<string>();
    skills.forEach(s => s.category && allCategories.add(s.category));
    tools.forEach(t => t.category && allCategories.add(t.category));
    return Array.from(allCategories);
  }, [skills, tools]);

  // Filter items
  const filteredSkills = useMemo(() => {
    return skills.filter(skill => {
      const name = isRTL && skill.name_ar ? skill.name_ar : skill.name;
      const matchesSearch = name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory === 'all' || skill.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [skills, searchQuery, selectedCategory, isRTL]);

  const filteredTools = useMemo(() => {
    return tools.filter(tool => {
      const name = isRTL && tool.name_ar ? tool.name_ar : tool.name;
      const matchesSearch = name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory === 'all' || tool.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [tools, searchQuery, selectedCategory, isRTL]);

  const filteredTopics = useMemo(() => {
    return topics.filter(topic => {
      const name = isRTL && topic.name_ar ? topic.name_ar : topic.name;
      return name.toLowerCase().includes(searchQuery.toLowerCase());
    });
  }, [topics, searchQuery, isRTL]);

  const isLoading = skillsFetching || toolsLoading || topicsLoading;

  // Handle adding skill
  const handleAddSkill = async () => {
    if (!addSkillDialog.skill) return;
    
    await addSkill.mutateAsync({
      skillId: addSkillDialog.skill.id,
      proficiencyLevel: proficiency,
      source: 'self_reported',
    });
    
    setAddSkillDialog({ open: false, skill: null });
    setProficiency('intermediate');
  };

  // Handle removing skill
  const handleRemoveSkill = async (skillId: string) => {
    await removeSkill.mutateAsync(skillId);
  };

  // Check if skill is acquired
  const isSkillAcquired = (skillId: string) => studentSkillIds.has(skillId);

  if (isLoading) {
    return (
      <MainLayout>
        <div className="p-4 md:p-6 space-y-6">
          <Skeleton className="h-32 w-full rounded-2xl" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="p-4 md:p-6 space-y-6">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500/10 via-cyan-500/10 to-blue-500/10 p-6"
        >
          <div className="absolute inset-0 bg-grid-white/5" />
          <div className="relative">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 rounded-xl bg-gradient-to-br from-emerald-500 to-cyan-500 text-white shadow-lg">
                <Zap className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-emerald-500 to-cyan-500 bg-clip-text text-transparent">
                  {t('مستكشف المهارات', 'Skills Explorer')}
                </h1>
                <p className="text-muted-foreground">
                  {t('اكتشف المهارات والأدوات وأضفها لملفك الشخصي', 'Explore skills, tools and add them to your profile')}
                </p>
              </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="bg-background/50 border-emerald-500/20">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2">
                    <Zap className="h-5 w-5 text-emerald-500" />
                    <div>
                      <p className="text-2xl font-bold">{skills.length}</p>
                      <p className="text-xs text-muted-foreground">{t('مهارة', 'Skills')}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-background/50 border-purple-500/20">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2">
                    <Wrench className="h-5 w-5 text-purple-500" />
                    <div>
                      <p className="text-2xl font-bold">{tools.length}</p>
                      <p className="text-xs text-muted-foreground">{t('أداة', 'Tools')}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-background/50 border-blue-500/20">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-5 w-5 text-blue-500" />
                    <div>
                      <p className="text-2xl font-bold">{topics.length}</p>
                      <p className="text-xs text-muted-foreground">{t('موضوع', 'Topics')}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card className="bg-background/50 border-amber-500/20">
                <CardContent className="p-4">
                  <div className="flex items-center gap-2">
                    <Star className="h-5 w-5 text-amber-500" />
                    <div>
                      <p className="text-2xl font-bold">{studentSkills?.length || 0}</p>
                      <p className="text-xs text-muted-foreground">{t('مهاراتي', 'My Skills')}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </motion.div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t('ابحث عن مهارة أو أداة...', 'Search skills or tools...')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="ps-10"
          />
        </div>

        {/* Tabs */}
        <Tabs defaultValue="skills" className="space-y-6">
          <TabsList className="bg-muted/50 p-1">
            <TabsTrigger value="skills" className="gap-2">
              <Zap className="h-4 w-4" />
              {t('المهارات', 'Skills')}
              <Badge variant="secondary">{filteredSkills.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="tools" className="gap-2">
              <Wrench className="h-4 w-4" />
              {t('الأدوات', 'Tools')}
              <Badge variant="secondary">{filteredTools.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="topics" className="gap-2">
              <BookOpen className="h-4 w-4" />
              {t('المواضيع', 'Topics')}
              <Badge variant="secondary">{filteredTopics.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="myskills" className="gap-2">
              <Star className="h-4 w-4" />
              {t('مهاراتي', 'My Skills')}
              <Badge variant="secondary">{studentSkills?.length || 0}</Badge>
            </TabsTrigger>
          </TabsList>

          {/* Skills Tab */}
          <TabsContent value="skills">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSkills.map((skill, index) => {
                const Icon = categoryIcons[skill.category?.toLowerCase() || ''] || Zap;
                const acquired = isSkillAcquired(skill.id);
                return (
                  <motion.div
                    key={skill.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <Card className={`hover:shadow-lg transition-all group ${acquired ? 'border-emerald-500/50 bg-emerald-500/5' : 'hover:border-emerald-500/50'}`}>
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          <div className={`p-2 rounded-lg ${acquired ? 'bg-emerald-500 text-white' : 'bg-emerald-500/10 text-emerald-500 group-hover:bg-emerald-500 group-hover:text-white'} transition-colors`}>
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center justify-between">
                              <h3 className="font-semibold group-hover:text-emerald-500 transition-colors">
                                {isRTL && skill.name_ar ? skill.name_ar : skill.name}
                              </h3>
                              {acquired ? (
                                <Badge className="bg-emerald-500 text-white">
                                  <Check className="h-3 w-3 me-1" />
                                  {t('مكتسبة', 'Acquired')}
                                </Badge>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="text-primary hover:text-primary-foreground hover:bg-primary"
                                  onClick={() => setAddSkillDialog({ open: true, skill })}
                                >
                                  <Plus className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                            {skill.description && (
                              <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                                {skill.description}
                              </p>
                            )}
                            <div className="flex items-center gap-2 mt-2">
                              {skill.category && (
                                <Badge variant="outline" className="text-xs">
                                  {skill.category}
                                </Badge>
                              )}
                              <Badge variant="secondary" className="text-xs">
                                {skill.courses_count} {t('مقرر', 'courses')}
                              </Badge>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          </TabsContent>

          {/* Tools Tab */}
          <TabsContent value="tools">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTools.map((tool, index) => {
                const Icon = categoryIcons[tool.category?.toLowerCase() || ''] || Wrench;
                return (
                  <motion.div
                    key={tool.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                  >
                    <Card className="hover:shadow-lg transition-all hover:border-purple-500/50 group">
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          <div className="p-2 rounded-lg bg-purple-500/10 text-purple-500 group-hover:bg-purple-500 group-hover:text-white transition-colors">
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="flex-1">
                            <h3 className="font-semibold group-hover:text-purple-500 transition-colors">
                              {isRTL && tool.name_ar ? tool.name_ar : tool.name}
                            </h3>
                            {tool.description && (
                              <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                                {tool.description}
                              </p>
                            )}
                            <div className="flex items-center gap-2 mt-2">
                              {tool.category && (
                                <Badge variant="outline" className="text-xs">
                                  {tool.category}
                                </Badge>
                              )}
                              <Badge variant="secondary" className="text-xs">
                                {tool.courses_count} {t('مقرر', 'courses')}
                              </Badge>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          </TabsContent>

          {/* Topics Tab */}
          <TabsContent value="topics">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTopics.map((topic, index) => (
                <motion.div
                  key={topic.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Card className="hover:shadow-lg transition-all hover:border-blue-500/50 group">
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="p-2 rounded-lg bg-blue-500/10 text-blue-500 group-hover:bg-blue-500 group-hover:text-white transition-colors">
                          <BookOpen className="h-5 w-5" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold group-hover:text-blue-500 transition-colors">
                            {isRTL && topic.name_ar ? topic.name_ar : topic.name}
                          </h3>
                          {topic.description && (
                            <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                              {topic.description}
                            </p>
                          )}
                          <Badge variant="secondary" className="text-xs mt-2">
                            {topic.courses_count} {t('مقرر', 'courses')}
                          </Badge>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </TabsContent>

          {/* My Skills Tab */}
          <TabsContent value="myskills">
            {skillsLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full" />)}
              </div>
            ) : !studentSkills || studentSkills.length === 0 ? (
              <Card className="p-12 text-center">
                <Star className="h-16 w-16 mx-auto text-muted-foreground/50 mb-4" />
                <h3 className="text-lg font-semibold mb-2">
                  {t('لم تضف مهارات بعد', "You haven't added any skills yet")}
                </h3>
                <p className="text-muted-foreground mb-4">
                  {t('استكشف المهارات وأضفها لملفك الشخصي', 'Explore skills and add them to your profile')}
                </p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <AnimatePresence>
                  {studentSkills.map((studentSkill: any, index: number) => {
                    const skill = studentSkill.skills;
                    if (!skill) return null;
                    const Icon = categoryIcons[skill.category?.toLowerCase() || ''] || Zap;
                    return (
                      <motion.div
                        key={studentSkill.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: -100 }}
                        transition={{ delay: index * 0.05 }}
                      >
                        <Card className="border-emerald-500/50 bg-emerald-500/5">
                          <CardContent className="p-4">
                            <div className="flex items-start gap-3">
                              <div className="p-2 rounded-lg bg-emerald-500 text-white">
                                <Icon className="h-5 w-5" />
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center justify-between">
                                  <h3 className="font-semibold">
                                    {isRTL && skill.name_ar ? skill.name_ar : skill.name}
                                  </h3>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="text-destructive hover:text-destructive"
                                    onClick={() => handleRemoveSkill(studentSkill.skill_id)}
                                  >
                                    ×
                                  </Button>
                                </div>
                                <div className="flex items-center gap-2 mt-2">
                                  <Badge className="bg-gradient-to-r from-emerald-500 to-green-600 text-white text-xs">
                                    <TrendingUp className="h-3 w-3 me-1" />
                                    {proficiencyLevels.find(p => p.value === studentSkill.proficiency_level)?.[isRTL ? 'label_ar' : 'label_en'] || studentSkill.proficiency_level}
                                  </Badge>
                                  {skill.category && (
                                    <Badge variant="outline" className="text-xs">
                                      {skill.category}
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-xs text-muted-foreground mt-2">
                                  {t('أضيفت:', 'Added:')} {new Date(studentSkill.acquired_at).toLocaleDateString(isRTL ? 'ar-SA' : 'en-US')}
                                </p>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* Add Skill Dialog */}
        <Dialog open={addSkillDialog.open} onOpenChange={(open) => setAddSkillDialog({ open, skill: open ? addSkillDialog.skill : null })}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Award className="h-5 w-5 text-primary" />
                {t('إضافة مهارة', 'Add Skill')}
              </DialogTitle>
              <DialogDescription>
                {t('أضف هذه المهارة لملفك الشخصي', 'Add this skill to your profile')}
              </DialogDescription>
            </DialogHeader>
            
            {addSkillDialog.skill && (
              <div className="space-y-4 py-4">
                <div className="p-4 rounded-lg bg-muted/50">
                  <h4 className="font-semibold">
                    {isRTL && addSkillDialog.skill.name_ar ? addSkillDialog.skill.name_ar : addSkillDialog.skill.name}
                  </h4>
                  {addSkillDialog.skill.description && (
                    <p className="text-sm text-muted-foreground mt-1">{addSkillDialog.skill.description}</p>
                  )}
                </div>

                <div>
                  <label className="text-sm font-medium mb-2 block">
                    {t('مستوى الإتقان', 'Proficiency Level')}
                  </label>
                  <Select value={proficiency} onValueChange={setProficiency}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {proficiencyLevels.map(level => (
                        <SelectItem key={level.value} value={level.value}>
                          {isRTL ? level.label_ar : level.label_en}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setAddSkillDialog({ open: false, skill: null })}>
                {t('إلغاء', 'Cancel')}
              </Button>
              <Button onClick={handleAddSkill} disabled={addSkill.isPending} className="gap-2">
                {addSkill.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                {t('إضافة', 'Add')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}