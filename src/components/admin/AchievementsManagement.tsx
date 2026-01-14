import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { CardGlass, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, Plus, Edit, Trash2, Trophy, Save, X, Search, Filter, Calendar, Award, Star, Zap, Flame, MessageSquare, Book, Target, Users, Crown, Gift, Eye, CheckCircle, GraduationCap, User } from 'lucide-react';
import { useLanguageStore } from '@/stores/languageStore';
import { toast } from 'sonner';

interface Achievement {
  id: string;
  name: string;
  name_ar: string | null;
  description: string | null;
  description_ar: string | null;
  icon: string | null;
  badge_color: string;
  category: string;
  condition_type: string;
  condition_value: any;
  xp_reward: number;
  is_active: boolean;
  created_at: string;
}

const CONDITION_TYPES = [
  { value: 'xp_points', label: 'XP Points', label_ar: 'نقاط XP' },
  { value: 'level', label: 'Level', label_ar: 'المستوى' },
  { value: 'streak_days', label: 'Streak Days', label_ar: 'أيام متتالية' },
  { value: 'chat_messages', label: 'Chat Messages', label_ar: 'رسائل الدردشة' },
  { value: 'course_enrollments', label: 'Course Enrollments', label_ar: 'المقررات المسجلة' },
  { value: 'gpa', label: 'GPA', label_ar: 'المعدل التراكمي' },
  { value: 'deadline_completed', label: 'Completed Deadlines', label_ar: 'المهام المكتملة' },
  { value: 'event_trigger', label: 'Event Trigger', label_ar: 'حدث محدد' },
];

const ICONS = ['trophy', 'star', 'medal', 'crown', 'flame', 'zap', 'award', 'gift', 'book', 'target', 'users', 'heart', 'eye', 'check-circle', 'graduation-cap', 'message-square', 'user'];
const COLORS = ['primary', 'yellow', 'blue', 'orange', 'purple', 'green', 'cyan', 'amber', 'pink', 'red'];
const CATEGORIES = [
  { value: 'academic', label: 'Academic', label_ar: 'أكاديمي' },
  { value: 'social', label: 'Social', label_ar: 'اجتماعي' },
  { value: 'activity', label: 'Activity', label_ar: 'نشاط' },
  { value: 'milestone', label: 'Milestone', label_ar: 'معلم' },
  { value: 'special', label: 'Special', label_ar: 'خاص' },
  { value: 'general', label: 'General', label_ar: 'عام' },
];

const ICON_MAP: Record<string, any> = {
  trophy: Trophy,
  star: Star,
  medal: Award,
  crown: Crown,
  flame: Flame,
  zap: Zap,
  award: Award,
  gift: Gift,
  book: Book,
  target: Target,
  users: Users,
  heart: Award,
  eye: Eye,
  'check-circle': CheckCircle,
  'graduation-cap': GraduationCap,
  'message-square': MessageSquare,
  user: User,
};

export function AchievementsManagement() {
  const { language } = useLanguageStore();
  const isRTL = language === 'ar';
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAchievement, setEditingAchievement] = useState<Achievement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterConditionType, setFilterConditionType] = useState<string>('all');
  
  const [formData, setFormData] = useState({
    name: '',
    name_ar: '',
    description: '',
    description_ar: '',
    icon: 'trophy',
    badge_color: 'primary',
    category: 'academic',
    condition_type: 'xp_points',
    condition_value: { target: 0 },
    xp_reward: 100,
    is_active: true,
  });

  const { data: achievements = [], isLoading } = useQuery({
    queryKey: ['admin-achievements'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('achievements')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as Achievement[];
    },
  });

  // Filtered and searched achievements
  const filteredAchievements = useMemo(() => {
    return achievements.filter(achievement => {
      // Search filter
      const matchesSearch = searchQuery === '' || 
        achievement.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (achievement.name_ar && achievement.name_ar.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (achievement.description && achievement.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (achievement.description_ar && achievement.description_ar.toLowerCase().includes(searchQuery.toLowerCase()));

      // Category filter
      const matchesCategory = filterCategory === 'all' || achievement.category === filterCategory;

      // Status filter
      const matchesStatus = filterStatus === 'all' || 
        (filterStatus === 'active' && achievement.is_active) ||
        (filterStatus === 'inactive' && !achievement.is_active);

      // Condition type filter
      const matchesConditionType = filterConditionType === 'all' || achievement.condition_type === filterConditionType;

      return matchesSearch && matchesCategory && matchesStatus && matchesConditionType;
    });
  }, [achievements, searchQuery, filterCategory, filterStatus, filterConditionType]);

  // Statistics
  const stats = useMemo(() => {
    return {
      total: achievements.length,
      active: achievements.filter(a => a.is_active).length,
      inactive: achievements.filter(a => !a.is_active).length,
      categories: CATEGORIES.map(cat => ({
        ...cat,
        count: achievements.filter(a => a.category === cat.value).length,
      })),
    };
  }, [achievements]);

  const createMutation = useMutation({
    mutationFn: async (data: Partial<Achievement>) => {
      const { data: result, error } = await supabase
        .from('achievements')
        .insert([data])
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-achievements'] });
      queryClient.invalidateQueries({ queryKey: ['achievements'] });
      toast.success(isRTL ? 'تم إنشاء الإنجاز بنجاح' : 'Achievement created successfully');
      setIsDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => {
      toast.error(error.message || (isRTL ? 'فشل إنشاء الإنجاز' : 'Failed to create achievement'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<Achievement> }) => {
      const { data: result, error } = await supabase
        .from('achievements')
        .update(data)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-achievements'] });
      queryClient.invalidateQueries({ queryKey: ['achievements'] });
      toast.success(isRTL ? 'تم تحديث الإنجاز بنجاح' : 'Achievement updated successfully');
      setIsDialogOpen(false);
      resetForm();
    },
    onError: (error: any) => {
      toast.error(error.message || (isRTL ? 'فشل تحديث الإنجاز' : 'Failed to update achievement'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('achievements')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-achievements'] });
      queryClient.invalidateQueries({ queryKey: ['achievements'] });
      toast.success(isRTL ? 'تم حذف الإنجاز بنجاح' : 'Achievement deleted successfully');
    },
    onError: (error: any) => {
      toast.error(error.message || (isRTL ? 'فشل حذف الإنجاز' : 'Failed to delete achievement'));
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase
        .from('achievements')
        .update({ is_active })
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-achievements'] });
      queryClient.invalidateQueries({ queryKey: ['achievements'] });
    },
  });

  const resetForm = () => {
    setFormData({
      name: '',
      name_ar: '',
      description: '',
      description_ar: '',
      icon: 'trophy',
      badge_color: 'primary',
      category: 'academic',
      condition_type: 'xp_points',
      condition_value: { target: 0 },
      xp_reward: 100,
      is_active: true,
    });
    setEditingAchievement(null);
  };

  const handleEdit = (achievement: Achievement) => {
    setEditingAchievement(achievement);
    setFormData({
      name: achievement.name,
      name_ar: achievement.name_ar || '',
      description: achievement.description || '',
      description_ar: achievement.description_ar || '',
      icon: achievement.icon || 'trophy',
      badge_color: achievement.badge_color,
      category: achievement.category,
      condition_type: achievement.condition_type,
      condition_value: achievement.condition_value || { target: 0 },
      xp_reward: achievement.xp_reward,
      is_active: achievement.is_active,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (!formData.name || !formData.condition_type) {
      toast.error(isRTL ? 'الرجاء ملء جميع الحقول المطلوبة' : 'Please fill all required fields');
      return;
    }

    // Check for duplicate achievement (by name) if creating new
    if (!editingAchievement) {
      const { data: existing } = await supabase
        .from('achievements')
        .select('id, name')
        .eq('name', formData.name)
        .maybeSingle();

      if (existing) {
        toast.error(isRTL ? 'يوجد إنجاز بنفس الاسم بالفعل!' : 'An achievement with this name already exists!');
        return;
      }
    }

    const data: Partial<Achievement> = {
      name: formData.name,
      name_ar: formData.name_ar || null,
      description: formData.description || null,
      description_ar: formData.description_ar || null,
      icon: formData.icon,
      badge_color: formData.badge_color,
      category: formData.category,
      condition_type: formData.condition_type,
      condition_value: formData.condition_value,
      xp_reward: formData.xp_reward,
      is_active: formData.is_active,
    };

    if (editingAchievement) {
      updateMutation.mutate({ id: editingAchievement.id, data });
    } else {
      createMutation.mutate(data);
    }
  };

  const getConditionLabel = (conditionType: string) => {
    const condition = CONDITION_TYPES.find(c => c.value === conditionType);
    return isRTL ? condition?.label_ar : condition?.label;
  };

  const getCategoryLabel = (category: string) => {
    const cat = CATEGORIES.find(c => c.value === category);
    return isRTL ? cat?.label_ar : cat?.label;
  };

  const getIconComponent = (iconName: string | null) => {
    const Icon = iconName ? ICON_MAP[iconName] || Trophy : Trophy;
    return Icon;
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat(isRTL ? 'ar-SA' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  };

  return (
    <div className="space-y-6">
      <CardGlass>
        <CardHeader>
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="h-5 w-5" />
                  {isRTL ? 'إدارة الإنجازات' : 'Achievements Management'}
                </CardTitle>
                <CardDescription className="mt-1">
                  {isRTL 
                    ? `إجمالي الإنجازات: ${stats.total} | نشطة: ${stats.active} | غير نشطة: ${stats.inactive}`
                    : `Total: ${stats.total} | Active: ${stats.active} | Inactive: ${stats.inactive}`
                  }
                </CardDescription>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Dialog open={isDialogOpen} onOpenChange={(open) => {
                  setIsDialogOpen(open);
                  if (!open) resetForm();
                }}>
                  <DialogTrigger asChild>
                    <Button onClick={resetForm}>
                      <Plus className="h-4 w-4 mr-2" />
                      {isRTL ? 'إضافة إنجاز جديد' : 'Add New Achievement'}
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                      <DialogTitle>
                        {editingAchievement 
                          ? (isRTL ? 'تعديل الإنجاز' : 'Edit Achievement')
                          : (isRTL ? 'إضافة إنجاز جديد' : 'Add New Achievement')
                        }
                      </DialogTitle>
                      <DialogDescription>
                        {isRTL ? 'قم بإنشاء أو تعديل إنجاز جديد للطلاب' : 'Create or edit an achievement for students'}
                      </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-4 py-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>{isRTL ? 'الاسم (إنجليزي) *' : 'Name (English) *'}</Label>
                          <Input
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder={isRTL ? 'اسم الإنجاز' : 'Achievement name'}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>{isRTL ? 'الاسم (عربي)' : 'Name (Arabic)'}</Label>
                          <Input
                            value={formData.name_ar}
                            onChange={(e) => setFormData({ ...formData, name_ar: e.target.value })}
                            placeholder={isRTL ? 'اسم الإنجاز بالعربي' : 'Achievement name in Arabic'}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>{isRTL ? 'الوصف (إنجليزي)' : 'Description (English)'}</Label>
                      <Textarea
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        placeholder={isRTL ? 'وصف الإنجاز' : 'Achievement description'}
                        rows={3}
                      />
                        </div>
                        <div className="space-y-2">
                          <Label>{isRTL ? 'الوصف (عربي)' : 'Description (Arabic)'}</Label>
                          <Textarea
                            value={formData.description_ar}
                            onChange={(e) => setFormData({ ...formData, description_ar: e.target.value })}
                            placeholder={isRTL ? 'وصف الإنجاز بالعربي' : 'Achievement description in Arabic'}
                            rows={3}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-4">
                        <div className="space-y-2">
                          <Label>{isRTL ? 'الأيقونة' : 'Icon'}</Label>
                          <Select value={formData.icon} onValueChange={(value) => setFormData({ ...formData, icon: value })}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {ICONS.map(icon => (
                                <SelectItem key={icon} value={icon}>{icon}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>{isRTL ? 'اللون' : 'Color'}</Label>
                          <Select value={formData.badge_color} onValueChange={(value) => setFormData({ ...formData, badge_color: value })}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {COLORS.map(color => (
                                <SelectItem key={color} value={color}>{color}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>{isRTL ? 'الفئة' : 'Category'}</Label>
                          <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {CATEGORIES.map(category => (
                                <SelectItem key={category.value} value={category.value}>
                                  {isRTL ? category.label_ar : category.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>{isRTL ? 'نوع الشرط *' : 'Condition Type *'}</Label>
                          <Select value={formData.condition_type} onValueChange={(value) => setFormData({ ...formData, condition_type: value, condition_value: { target: 0 } })}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {CONDITION_TYPES.map(condition => (
                                <SelectItem key={condition.value} value={condition.value}>
                                  {isRTL ? condition.label_ar : condition.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label>
                            {formData.condition_type === 'event_trigger' 
                              ? (isRTL ? 'الحدث' : 'Event')
                              : (isRTL ? 'القيمة المستهدفة' : 'Target Value')
                            }
                          </Label>
                          {formData.condition_type === 'event_trigger' ? (
                            <Select 
                              value={formData.condition_value?.event || ''} 
                              onValueChange={(value) => setFormData({ ...formData, condition_value: { event: value } })}
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="chat">{isRTL ? 'دردشة' : 'Chat'}</SelectItem>
                                <SelectItem value="login">{isRTL ? 'تسجيل دخول' : 'Login'}</SelectItem>
                                <SelectItem value="course_view">{isRTL ? 'عرض مقرر' : 'View Course'}</SelectItem>
                                <SelectItem value="study_group">{isRTL ? 'مجموعة دراسة' : 'Study Group'}</SelectItem>
                              </SelectContent>
                            </Select>
                          ) : (
                            <Input
                              type="number"
                              value={formData.condition_value?.target || formData.condition_value?.count || 0}
                              onChange={(e) => {
                                const key = formData.condition_type === 'chat_messages' || formData.condition_type === 'course_enrollments' || formData.condition_type === 'deadline_completed' ? 'count' : 'target';
                                setFormData({ 
                                  ...formData, 
                                  condition_value: { [key]: parseInt(e.target.value) || 0 } 
                                });
                              }}
                              placeholder={isRTL ? 'القيمة' : 'Value'}
                            />
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>{isRTL ? 'مكافأة XP *' : 'XP Reward *'}</Label>
                          <Input
                            type="number"
                            value={formData.xp_reward}
                            onChange={(e) => setFormData({ ...formData, xp_reward: parseInt(e.target.value) || 0 })}
                            placeholder="100"
                          />
                        </div>
                        <div className="space-y-2 flex items-end">
                          <div className="flex items-center gap-2">
                            <Switch
                              checked={formData.is_active}
                              onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked })}
                            />
                            <Label>{isRTL ? 'نشط' : 'Active'}</Label>
                          </div>
                        </div>
                      </div>
                    </div>

                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                    <X className="h-4 w-4 mr-2" />
                    {isRTL ? 'إلغاء' : 'Cancel'}
                  </Button>
                  <Button onClick={handleSubmit} disabled={createMutation.isPending || updateMutation.isPending}>
                    {createMutation.isPending || updateMutation.isPending ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4 mr-2" />
                    )}
                    {isRTL ? 'حفظ' : 'Save'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
                <Button
                  variant="outline"
                  onClick={async () => {
                    if (!confirm(isRTL ? 'هل تريد إضافة جميع الإنجازات الافتراضية؟ (سيتم تجنب التكرار)' : 'Do you want to add all default achievements? (duplicates will be avoided)')) {
                      return;
                    }
                    
                    try {
                      // Import achievements data and seed function
                      const { achievements: defaultAchievements, seedAchievements } = await import('../../../scripts/seed_achievements');
                      const result = await seedAchievements(supabase);
                      toast.success(
                        isRTL 
                          ? `تم إضافة ${result.successCount} إنجاز بنجاح!`
                          : `Successfully added ${result.successCount} achievements!`
                      );
                      queryClient.invalidateQueries({ queryKey: ['admin-achievements'] });
                      queryClient.invalidateQueries({ queryKey: ['achievements'] });
                    } catch (error: any) {
                      console.error('Seed error:', error);
                      toast.error(error.message || (isRTL ? 'فشل تحميل الإنجازات' : 'Failed to seed achievements'));
                    }
                  }}
                >
                  <Trophy className="h-4 w-4 mr-2" />
                  {isRTL ? 'تحميل الإنجازات الافتراضية' : 'Load Default Achievements'}
                </Button>
              </div>
            </div>
            
            {/* Filters and Search */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mt-4">
              <div className="relative">
                <Search className={`absolute ${isRTL ? 'right-3' : 'left-3'} top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground`} />
                <Input
                  placeholder={isRTL ? 'بحث...' : 'Search...'}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={isRTL ? 'pr-9' : 'pl-9'}
                />
              </div>
              <Select value={filterCategory} onValueChange={setFilterCategory}>
                <SelectTrigger>
                  <SelectValue placeholder={isRTL ? 'جميع الفئات' : 'All Categories'} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{isRTL ? 'جميع الفئات' : 'All Categories'}</SelectItem>
                  {CATEGORIES.map(cat => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {isRTL ? cat.label_ar : cat.label} ({stats.categories.find(s => s.value === cat.value)?.count || 0})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger>
                  <SelectValue placeholder={isRTL ? 'جميع الحالات' : 'All Statuses'} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{isRTL ? 'جميع الحالات' : 'All Statuses'}</SelectItem>
                  <SelectItem value="active">{isRTL ? 'نشط' : 'Active'} ({stats.active})</SelectItem>
                  <SelectItem value="inactive">{isRTL ? 'غير نشط' : 'Inactive'} ({stats.inactive})</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterConditionType} onValueChange={setFilterConditionType}>
                <SelectTrigger>
                  <SelectValue placeholder={isRTL ? 'نوع الشرط' : 'Condition Type'} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{isRTL ? 'جميع الأنواع' : 'All Types'}</SelectItem>
                  {CONDITION_TYPES.map(condition => (
                    <SelectItem key={condition.value} value={condition.value}>
                      {isRTL ? condition.label_ar : condition.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filteredAchievements.length === 0 ? (
            <div className="text-center py-12">
              <Trophy className="h-12 w-12 mx-auto text-muted-foreground mb-4 opacity-50" />
              <p className="text-muted-foreground">
                {isRTL ? 'لا توجد إنجازات مطابقة للبحث' : 'No achievements match your search'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[50px]">{isRTL ? 'الأيقونة' : 'Icon'}</TableHead>
                    <TableHead>{isRTL ? 'الاسم' : 'Name'}</TableHead>
                    <TableHead>{isRTL ? 'الوصف' : 'Description'}</TableHead>
                    <TableHead>{isRTL ? 'الشرط' : 'Condition'}</TableHead>
                    <TableHead className="text-center">{isRTL ? 'XP' : 'XP Reward'}</TableHead>
                    <TableHead>{isRTL ? 'الفئة' : 'Category'}</TableHead>
                    <TableHead className="text-center">{isRTL ? 'الحالة' : 'Status'}</TableHead>
                    <TableHead>{isRTL ? 'تاريخ الإنشاء' : 'Created'}</TableHead>
                    <TableHead className="text-center">{isRTL ? 'الإجراءات' : 'Actions'}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAchievements.map((achievement) => {
                    const IconComponent = getIconComponent(achievement.icon);
                    const colorMap: Record<string, string> = {
                      primary: 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400',
                      yellow: 'bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600 dark:text-yellow-400',
                      blue: 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400',
                      orange: 'bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400',
                      purple: 'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400',
                      green: 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400',
                      cyan: 'bg-cyan-100 dark:bg-cyan-900/30 text-cyan-600 dark:text-cyan-400',
                      amber: 'bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400',
                      pink: 'bg-pink-100 dark:bg-pink-900/30 text-pink-600 dark:text-pink-400',
                      red: 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400',
                    };
                    const colorClass = colorMap[achievement.badge_color] || colorMap.primary;
                    return (
                      <TableRow key={achievement.id} className="hover:bg-muted/50">
                        <TableCell>
                          <div className="flex items-center justify-center">
                            <div className={`p-2 rounded-lg ${colorClass}`}>
                              <IconComponent className="h-5 w-5" />
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            <p className="font-medium">{achievement.name}</p>
                            {achievement.name_ar && (
                              <p className="text-xs text-muted-foreground mt-1">{achievement.name_ar}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="max-w-[300px]">
                            <p className="text-sm line-clamp-2">
                              {isRTL && achievement.description_ar ? achievement.description_ar : achievement.description || '-'}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm space-y-1">
                            <Badge variant="outline" className="text-xs">
                              {getConditionLabel(achievement.condition_type)}
                            </Badge>
                            <p className="text-xs text-muted-foreground mt-1">
                              {achievement.condition_value?.target || achievement.condition_value?.count || achievement.condition_value?.event || 'N/A'}
                            </p>
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="secondary" className="font-semibold">
                            {achievement.xp_reward} XP
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {getCategoryLabel(achievement.category)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-center">
                          <Switch
                            checked={achievement.is_active}
                            onCheckedChange={(checked) => 
                              toggleActiveMutation.mutate({ id: achievement.id, is_active: checked })
                            }
                          />
                          <p className="text-xs text-muted-foreground mt-1">
                            {achievement.is_active ? (isRTL ? 'نشط' : 'Active') : (isRTL ? 'غير نشط' : 'Inactive')}
                          </p>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Calendar className="h-3 w-3" />
                            <span>{formatDate(achievement.created_at)}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEdit(achievement)}
                              title={isRTL ? 'تعديل' : 'Edit'}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                if (confirm(isRTL ? 'هل أنت متأكد من حذف هذا الإنجاز؟' : 'Are you sure you want to delete this achievement?')) {
                                  deleteMutation.mutate(achievement.id);
                                }
                              }}
                              title={isRTL ? 'حذف' : 'Delete'}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
          
          {!isLoading && filteredAchievements.length > 0 && (
            <div className="mt-4 text-sm text-muted-foreground text-center">
              {isRTL 
                ? `عرض ${filteredAchievements.length} من ${achievements.length} إنجاز`
                : `Showing ${filteredAchievements.length} of ${achievements.length} achievements`
              }
            </div>
          )}
        </CardContent>
      </CardGlass>
    </div>
  );
}