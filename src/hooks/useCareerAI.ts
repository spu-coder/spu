import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useToast } from '@/hooks/use-toast';
import { useLanguageStore } from '@/stores/languageStore';

export function useCareerAI() {
  const { user } = useAuthStore();
  const { toast } = useToast();
  const { language } = useLanguageStore();
  const queryClient = useQueryClient();
  const isRTL = language === 'ar';

  // Get student ID
  const { data: studentData } = useQuery({
    queryKey: ['student-for-career', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data } = await supabase
        .from('students')
        .select('id, major')
        .eq('user_id', user.id)
        .single();
      return data;
    },
    enabled: !!user?.id,
  });

  // Get student skills
  const { data: studentSkills = [], isLoading: skillsLoading } = useQuery({
    queryKey: ['student-skills', studentData?.id],
    queryFn: async () => {
      if (!studentData?.id) return [];
      const { data, error } = await supabase
        .from('student_skills')
        .select('*, skills(*)')
        .eq('student_id', studentData.id);
      
      if (error) throw error;
      return data;
    },
    enabled: !!studentData?.id,
  });

  // Get tracked career paths
  const { data: trackedPaths = [], isLoading: pathsLoading } = useQuery({
    queryKey: ['tracked-career-paths', studentData?.id],
    queryFn: async () => {
      if (!studentData?.id) return [];
      const { data, error } = await supabase
        .from('student_career_progress')
        .select('*, career_paths(*)')
        .eq('student_id', studentData.id)
        .eq('is_active', true);
      
      if (error) throw error;
      return data;
    },
    enabled: !!studentData?.id,
  });

  // Get career recommendations
  const getCareerRecommendations = useMutation({
    mutationFn: async () => {
      if (!studentData?.id) throw new Error('Student not found');
      
      const { data: result, error } = await supabase.functions.invoke('career-ai', {
        body: {
          action: 'get_career_recommendations',
          studentId: studentData.id,
        },
      });
      
      if (error) throw error;
      return result;
    },
    onError: (error) => {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Get skill gap analysis
  const getSkillGap = useMutation({
    mutationFn: async (careerPathId: string) => {
      if (!studentData?.id) throw new Error('Student not found');
      
      const { data: result, error } = await supabase.functions.invoke('career-ai', {
        body: {
          action: 'get_skill_gap',
          studentId: studentData.id,
          data: { careerPathId },
        },
      });
      
      if (error) throw error;
      return result;
    },
  });

  // Track career path
  const trackCareer = useMutation({
    mutationFn: async (careerPathId: string) => {
      if (!studentData?.id) throw new Error('Student not found');
      
      const { data: result, error } = await supabase.functions.invoke('career-ai', {
        body: {
          action: 'track_career',
          studentId: studentData.id,
          data: { careerPathId },
        },
      });
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tracked-career-paths'] });
      toast({
        title: isRTL ? 'تم بدء التتبع ✓' : 'Tracking Started ✓',
      });
    },
  });

  // Add skill
  const addSkill = useMutation({
    mutationFn: async (data: { skillId: string; proficiencyLevel?: string; source?: string }) => {
      if (!studentData?.id) throw new Error('Student not found');
      
      const { data: result, error } = await supabase.functions.invoke('career-ai', {
        body: {
          action: 'add_skill',
          studentId: studentData.id,
          data,
        },
      });
      
      if (error) throw error;
      return result;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['student-skills'] });
      toast({
        title: isRTL ? data.message_ar : data.message_en,
      });
    },
  });

  // Remove skill
  const removeSkill = useMutation({
    mutationFn: async (skillId: string) => {
      if (!studentData?.id) throw new Error('Student not found');
      
      const { data: result, error } = await supabase.functions.invoke('career-ai', {
        body: {
          action: 'remove_skill',
          studentId: studentData.id,
          data: { skillId },
        },
      });
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student-skills'] });
      toast({
        title: isRTL ? 'تم الحذف' : 'Removed',
      });
    },
  });

  return {
    studentId: studentData?.id,
    studentMajor: studentData?.major,
    studentSkills,
    trackedPaths,
    skillsLoading,
    pathsLoading,
    getCareerRecommendations,
    getSkillGap,
    trackCareer,
    addSkill,
    removeSkill,
    isLoading: getCareerRecommendations.isPending || getSkillGap.isPending,
  };
}
