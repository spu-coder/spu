import { useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { useLanguageStore } from '@/stores/languageStore';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/authStore';
import {
  Plus, X, Edit, Trash2, Trophy, Zap, BookOpen, Clock,
  Save, Target, Award, GraduationCap
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function MyCareerProfile() {
  const { language } = useLanguageStore();
  const { toast } = useToast();
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const isRTL = language === 'ar';

  // Get student ID
  const { data: studentData } = useQuery({
    queryKey: ['student-for-profile', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data } = await supabase
        .from('students')
        .select('id')
        .eq('user_id', user.id)
        .single();
      return data;
    },
    enabled: !!user?.id,
  });

  // Fetch student skills
  const { data: studentSkills = [], refetch: refetchSkills } = useQuery({
    queryKey: ['student-skills-profile', studentData?.id],
    queryFn: async () => {
      if (!studentData?.id) return [];
      const { data, error } = await supabase
        .from('student_skills')
        .select('*, skills(*)')
        .eq('student_id', studentData.id);
      if (error) throw error;
      return data || [];
    },
    enabled: !!studentData?.id,
  });

  // Fetch all available skills
  const { data: availableSkills = [] } = useQuery({
    queryKey: ['all-skills'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('skills')
        .select('*')
        .order('name');
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch student achievements
  const { data: studentAchievements = [], refetch: refetchAchievements } = useQuery({
    queryKey: ['student-achievements-profile', studentData?.id],
    queryFn: async () => {
      if (!studentData?.id) return [];
      const { data, error } = await supabase
        .from('student_achievements')
        .select('*, achievements(*)')
        .eq('student_id', studentData.id)
        .order('earned_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!studentData?.id,
  });

  // Fetch study preferences
  const { data: studyPreferences } = useQuery({
    queryKey: ['study-preferences', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      try {
        const { data, error } = await supabase
          .from('student_preferences')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();
        
        // Silently ignore table not found errors (404, PGRST errors)
        const isTableNotFoundError = 
          error?.code === 'PGRST205' || 
          error?.code === 'PGRST116' || 
          error?.status === 404 || 
          error?.code === '42P01' ||
          error?.message?.includes('relation') ||
          error?.message?.includes('does not exist');
        
        if (error && !isTableNotFoundError && import.meta.env.DEV) {
          console.debug('Error fetching study preferences:', error);
        }
        
        return data;
      } catch (error: any) {
        // Silently ignore table not found errors
        const isTableNotFoundError = 
          error?.code === 'PGRST116' || 
          error?.code === 'PGRST205' ||
          error?.status === 404 ||
          error?.code === '42P01' ||
          error?.message?.includes('relation') ||
          error?.message?.includes('does not exist');
        
        if (!isTableNotFoundError && import.meta.env.DEV) {
          console.debug('Error fetching study preferences:', error);
        }
        return null;
      }
    },
    enabled: !!user?.id,
    retry: false, // Don't retry on 404 errors
  });

  // Dialog states
  const [showAddSkill, setShowAddSkill] = useState(false);
  const [showAddAchievement, setShowAddAchievement] = useState(false);
  const [showAddCourse, setShowAddCourse] = useState(false);
  const [showStudyPreferences, setShowStudyPreferences] = useState(false);

  // Form states
  const [newSkill, setNewSkill] = useState({ skillId: '', proficiencyLevel: 'beginner', notes: '', source: '' });
  const [customSkill, setCustomSkill] = useState({ name: '', proficiencyLevel: 'beginner', notes: '', source: '' });
  const [newAchievement, setNewAchievement] = useState({ title: '', description: '', date: '' });
  const [newCourse, setNewCourse] = useState({ name: '', provider: '', completionDate: '', certificate: '' });
  const [preferences, setPreferences] = useState({
    preferredStudyTimes: studyPreferences?.preferred_study_times || '',
    studyDuration: studyPreferences?.study_duration || '',
    preferredStudyDays: studyPreferences?.preferred_study_days || '',
    notes: studyPreferences?.notes || ''
  });

  // Add skill mutation
  const addSkill = useMutation({
    mutationFn: async (data: { skillId?: string; name?: string; proficiencyLevel: string; notes: string; source: string }) => {
      if (!studentData?.id) throw new Error('Student not found');
      
      if (data.skillId) {
        // Add existing skill
        const { error } = await supabase
          .from('student_skills')
          .upsert({
            student_id: studentData.id,
            skill_id: data.skillId,
            proficiency_level: data.proficiencyLevel,
            notes: data.notes,
            source: data.source || 'manual'
          }, { onConflict: 'student_id,skill_id' });
        if (error) throw error;
      } else if (data.name) {
        // Create custom skill first
        const { data: newSkillData, error: createError } = await supabase
          .from('skills')
          .insert({
            name: data.name,
            name_ar: data.name,
            category: 'custom'
          })
          .select()
          .single();
        
        if (createError) throw createError;
        
        // Then add to student skills
        const { error: addError } = await supabase
          .from('student_skills')
          .upsert({
            student_id: studentData.id,
            skill_id: newSkillData.id,
            proficiency_level: data.proficiencyLevel,
            notes: data.notes,
            source: data.source || 'manual'
          }, { onConflict: 'student_id,skill_id' });
        if (addError) throw addError;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-skills-profile'] });
      setShowAddSkill(false);
      setNewSkill({ skillId: '', proficiencyLevel: 'beginner', notes: '', source: '' });
      setCustomSkill({ name: '', proficiencyLevel: 'beginner', notes: '', source: '' });
      toast({
        title: isRTL ? 'تمت الإضافة ✓' : 'Added ✓',
      });
    },
    onError: (error: any) => {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Remove skill
  const removeSkill = useMutation({
    mutationFn: async (skillId: string) => {
      if (!studentData?.id) throw new Error('Student not found');
      const { error } = await supabase
        .from('student_skills')
        .delete()
        .eq('student_id', studentData.id)
        .eq('skill_id', skillId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-skills-profile'] });
      toast({
        title: isRTL ? 'تم الحذف' : 'Removed',
      });
    },
  });

  // Save study preferences
  const savePreferences = useMutation({
    mutationFn: async () => {
      if (!user?.id) throw new Error('User not found');
      try {
        const { error } = await supabase
          .from('student_preferences')
          .upsert({
            user_id: user.id,
            preferred_study_times: preferences.preferredStudyTimes,
            study_duration: preferences.studyDuration,
            preferred_study_days: preferences.preferredStudyDays,
            notes: preferences.notes,
            updated_at: new Date().toISOString()
          }, { onConflict: 'user_id' });
        
        // Handle table not found error
        if (error?.code === 'PGRST116' || error?.status === 404) {
          console.warn('student_preferences table not found. Please run migration first.');
          throw new Error('جدول التفضيلات غير موجود. يرجى تطبيق الـ migration أولاً.');
        }
        
        if (error) throw error;
      } catch (error: any) {
        if (error?.code === 'PGRST116' || error?.status === 404) {
          throw new Error('جدول التفضيلات غير موجود. يرجى تطبيق الـ migration أولاً.');
        }
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study-preferences'] });
      setShowStudyPreferences(false);
      toast({
        title: isRTL ? 'تم الحفظ ✓' : 'Saved ✓',
      });
    },
  });

  return (
    <div className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
      <Tabs defaultValue="skills" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="skills">
            <Zap className="h-4 w-4 me-2" />
            {isRTL ? 'المهارات' : 'Skills'}
          </TabsTrigger>
          <TabsTrigger value="achievements">
            <Trophy className="h-4 w-4 me-2" />
            {isRTL ? 'الإنجازات' : 'Achievements'}
          </TabsTrigger>
          <TabsTrigger value="courses">
            <GraduationCap className="h-4 w-4 me-2" />
            {isRTL ? 'الدورات' : 'Courses'}
          </TabsTrigger>
          <TabsTrigger value="preferences">
            <Clock className="h-4 w-4 me-2" />
            {isRTL ? 'التفضيلات' : 'Preferences'}
          </TabsTrigger>
        </TabsList>

        {/* Skills Tab */}
        <TabsContent value="skills" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>{isRTL ? 'مهاراتي' : 'My Skills'}</CardTitle>
                  <CardDescription>
                    {isRTL ? 'أضف المهارات التي أتقنتها من المقررات أو الدورات الخارجية' : 'Add skills you\'ve acquired from courses or external training'}
                  </CardDescription>
                </div>
                <Dialog open={showAddSkill} onOpenChange={setShowAddSkill}>
                  <DialogTrigger asChild>
                    <Button>
                      <Plus className="h-4 w-4 me-2" />
                      {isRTL ? 'إضافة مهارة' : 'Add Skill'}
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                      <DialogTitle>{isRTL ? 'إضافة مهارة جديدة' : 'Add New Skill'}</DialogTitle>
                      <DialogDescription>
                        {isRTL ? 'اختر مهارة موجودة أو أضف مهارة مخصصة' : 'Choose existing skill or add custom skill'}
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <Label>{isRTL ? 'اختر مهارة موجودة' : 'Select Existing Skill'}</Label>
                        <Select
                          value={newSkill.skillId}
                          onValueChange={(value) => setNewSkill({ ...newSkill, skillId: value })}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder={isRTL ? 'اختر مهارة...' : 'Select skill...'} />
                          </SelectTrigger>
                          <SelectContent>
                            {availableSkills.map((skill: any) => (
                              <SelectItem key={skill.id} value={skill.id}>
                                {isRTL ? skill.name_ar || skill.name : skill.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="text-center text-muted-foreground">{isRTL ? 'أو' : 'OR'}</div>
                      <div>
                        <Label>{isRTL ? 'أضف مهارة مخصصة' : 'Add Custom Skill'}</Label>
                        <Input
                          placeholder={isRTL ? 'اسم المهارة...' : 'Skill name...'}
                          value={customSkill.name}
                          onChange={(e) => setCustomSkill({ ...customSkill, name: e.target.value })}
                        />
                      </div>
                      <div>
                        <Label>{isRTL ? 'مستوى الإتقان' : 'Proficiency Level'}</Label>
                        <Select
                          value={newSkill.proficiencyLevel}
                          onValueChange={(value) => {
                            setNewSkill({ ...newSkill, proficiencyLevel: value });
                            setCustomSkill({ ...customSkill, proficiencyLevel: value });
                          }}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="beginner">{isRTL ? 'مبتدئ' : 'Beginner'}</SelectItem>
                            <SelectItem value="intermediate">{isRTL ? 'متوسط' : 'Intermediate'}</SelectItem>
                            <SelectItem value="advanced">{isRTL ? 'متقدم' : 'Advanced'}</SelectItem>
                            <SelectItem value="expert">{isRTL ? 'خبير' : 'Expert'}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label>{isRTL ? 'المصدر (اختياري)' : 'Source (Optional)'}</Label>
                        <Input
                          placeholder={isRTL ? 'مثال: دورة خارجية، مشروع شخصي...' : 'e.g., External course, personal project...'}
                          value={newSkill.source}
                          onChange={(e) => {
                            setNewSkill({ ...newSkill, source: e.target.value });
                            setCustomSkill({ ...customSkill, source: e.target.value });
                          }}
                        />
                      </div>
                      <div>
                        <Label>{isRTL ? 'ملاحظات (اختياري)' : 'Notes (Optional)'}</Label>
                        <Textarea
                          placeholder={isRTL ? 'ملاحظات إضافية...' : 'Additional notes...'}
                          value={newSkill.notes}
                          onChange={(e) => {
                            setNewSkill({ ...newSkill, notes: e.target.value });
                            setCustomSkill({ ...customSkill, notes: e.target.value });
                          }}
                        />
                      </div>
                      <Button
                        onClick={() => {
                          if (newSkill.skillId) {
                            addSkill.mutate(newSkill);
                          } else if (customSkill.name) {
                            addSkill.mutate(customSkill);
                          }
                        }}
                        disabled={!newSkill.skillId && !customSkill.name}
                        className="w-full"
                      >
                        <Save className="h-4 w-4 me-2" />
                        {isRTL ? 'حفظ' : 'Save'}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {studentSkills.map((item: any) => {
                  const skill = item.skills;
                  return (
                    <Card key={item.id} className="relative">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h4 className="font-semibold">{isRTL ? skill?.name_ar || skill?.name : skill?.name}</h4>
                            <Badge className="mt-2" variant="outline">
                              {item.proficiency_level === 'beginner' && (isRTL ? 'مبتدئ' : 'Beginner')}
                              {item.proficiency_level === 'intermediate' && (isRTL ? 'متوسط' : 'Intermediate')}
                              {item.proficiency_level === 'advanced' && (isRTL ? 'متقدم' : 'Advanced')}
                              {item.proficiency_level === 'expert' && (isRTL ? 'خبير' : 'Expert')}
                            </Badge>
                            {item.source && (
                              <p className="text-sm text-muted-foreground mt-2">
                                {isRTL ? 'المصدر' : 'Source'}: {item.source}
                              </p>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => removeSkill.mutate(item.skill_id)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
                {studentSkills.length === 0 && (
                  <div className="col-span-2 text-center py-8 text-muted-foreground">
                    {isRTL ? 'لا توجد مهارات مضافة بعد' : 'No skills added yet'}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Achievements Tab */}
        <TabsContent value="achievements" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>{isRTL ? 'إنجازاتي' : 'My Achievements'}</CardTitle>
                  <CardDescription>
                    {isRTL ? 'سجل إنجازاتك وبطولاتك الأكاديمية والمهنية' : 'Record your academic and professional achievements'}
                  </CardDescription>
                </div>
                <Button onClick={() => setShowAddAchievement(true)}>
                  <Plus className="h-4 w-4 me-2" />
                  {isRTL ? 'إضافة إنجاز' : 'Add Achievement'}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {studentAchievements.map((item: any) => {
                  const achievement = item.achievements;
                  return (
                    <Card key={item.id}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div>
                            <h4 className="font-semibold">
                              {isRTL ? achievement?.name_ar || achievement?.name : achievement?.name}
                            </h4>
                            {achievement?.description && (
                              <p className="text-sm text-muted-foreground mt-1">
                                {isRTL ? achievement.description_ar || achievement.description : achievement.description}
                              </p>
                            )}
                            <p className="text-xs text-muted-foreground mt-2">
                              {isRTL ? 'تم الحصول عليه في' : 'Earned on'}: {new Date(item.earned_at).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
                {studentAchievements.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    {isRTL ? 'لا توجد إنجازات مسجلة بعد' : 'No achievements recorded yet'}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Add Achievement Dialog - TODO: Implement */}
          <Dialog open={showAddAchievement} onOpenChange={setShowAddAchievement}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{isRTL ? 'إضافة إنجاز جديد' : 'Add New Achievement'}</DialogTitle>
                <DialogDescription>
                  {isRTL ? 'سيكون هذا متاحاً قريباً' : 'Coming soon'}
                </DialogDescription>
              </DialogHeader>
            </DialogContent>
          </Dialog>
        </TabsContent>

        {/* Courses Tab */}
        <TabsContent value="courses" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>{isRTL ? 'دوراتي الخارجية' : 'External Courses'}</CardTitle>
                  <CardDescription>
                    {isRTL ? 'سجل الدورات التي أخذتها خارج الجامعة' : 'Record courses taken outside university'}
                  </CardDescription>
                </div>
                <Button onClick={() => setShowAddCourse(true)}>
                  <Plus className="h-4 w-4 me-2" />
                  {isRTL ? 'إضافة دورة' : 'Add Course'}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-muted-foreground">
                {isRTL ? 'سيكون هذا متاحاً قريباً' : 'Coming soon'}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Preferences Tab */}
        <TabsContent value="preferences" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{isRTL ? 'تفضيلات الدراسة' : 'Study Preferences'}</CardTitle>
              <CardDescription>
                {isRTL ? 'حدد أوقات الدراسة المفضلة لتخصيص الجدول' : 'Set preferred study times to customize schedule'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label>{isRTL ? 'أوقات الدراسة المفضلة' : 'Preferred Study Times'}</Label>
                <Textarea
                  placeholder={isRTL ? 'مثال: صباحاً 8-12، مساءً 18-22' : 'e.g., Morning 8-12, Evening 18-22'}
                  value={preferences.preferredStudyTimes}
                  onChange={(e) => setPreferences({ ...preferences, preferredStudyTimes: e.target.value })}
                />
              </div>
              <div>
                <Label>{isRTL ? 'مدة الجلسة الدراسية' : 'Study Session Duration'}</Label>
                <Input
                  placeholder={isRTL ? 'مثال: 2 ساعة' : 'e.g., 2 hours'}
                  value={preferences.studyDuration}
                  onChange={(e) => setPreferences({ ...preferences, studyDuration: e.target.value })}
                />
              </div>
              <div>
                <Label>{isRTL ? 'أيام الدراسة المفضلة' : 'Preferred Study Days'}</Label>
                <Input
                  placeholder={isRTL ? 'مثال: السبت، الأحد، الثلاثاء' : 'e.g., Saturday, Sunday, Tuesday'}
                  value={preferences.preferredStudyDays}
                  onChange={(e) => setPreferences({ ...preferences, preferredStudyDays: e.target.value })}
                />
              </div>
              <div>
                <Label>{isRTL ? 'ملاحظات إضافية' : 'Additional Notes'}</Label>
                <Textarea
                  placeholder={isRTL ? 'ملاحظات حول نمط دراستك...' : 'Notes about your study pattern...'}
                  value={preferences.notes}
                  onChange={(e) => setPreferences({ ...preferences, notes: e.target.value })}
                />
              </div>
              <Button
                onClick={() => savePreferences.mutate()}
                disabled={savePreferences.isPending}
                className="w-full"
              >
                <Save className="h-4 w-4 me-2" />
                {savePreferences.isPending ? (isRTL ? 'جاري الحفظ...' : 'Saving...') : (isRTL ? 'حفظ التفضيلات' : 'Save Preferences')}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
