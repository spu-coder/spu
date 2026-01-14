import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useToast } from '@/hooks/use-toast';
import { useLanguageStore } from '@/stores/languageStore';

export function useSimulatorAI() {
  const { user } = useAuthStore();
  const { toast } = useToast();
  const { language } = useLanguageStore();
  const queryClient = useQueryClient();
  const isRTL = language === 'ar';

  // Get student ID
  const { data: studentData } = useQuery({
    queryKey: ['student-for-simulator', user?.id],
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

  // Get saved scenarios
  const { data: scenarios = [], isLoading: scenariosLoading } = useQuery({
    queryKey: ['simulation-scenarios', studentData?.id],
    queryFn: async () => {
      if (!studentData?.id) return [];
      const { data, error } = await supabase
        .from('simulation_scenarios')
        .select('*')
        .eq('student_id', studentData.id)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data;
    },
    enabled: !!studentData?.id,
  });

  // Analyze simulation
  const analyzeSimulation = useMutation({
    mutationFn: async (data: {
      courses: Array<{
        id: string;
        code: string;
        name: string;
        name_ar?: string;
        credits: number;
        expectedGrade: number;
      }>;
      scenarioType?: string;
    }) => {
      if (!studentData?.id) throw new Error('Student not found');
      
      const { data: result, error } = await supabase.functions.invoke('simulator-ai', {
        body: {
          action: 'analyze_simulation',
          studentId: studentData.id,
          data: {
            courses: data.courses,
            scenarioType: data.scenarioType || 'future',
          },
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

  // Analyze drop
  const analyzeDrop = useMutation({
    mutationFn: async (courseCode: string) => {
      if (!studentData?.id) throw new Error('Student not found');
      
      const { data: result, error } = await supabase.functions.invoke('simulator-ai', {
        body: {
          action: 'analyze_drop',
          studentId: studentData.id,
          data: { courseCode },
        },
      });
      
      if (error) throw error;
      return result;
    },
  });

  // Analyze retake
  const analyzeRetake = useMutation({
    mutationFn: async (data: { courseCode: string; targetGrade: number }) => {
      if (!studentData?.id) throw new Error('Student not found');
      
      const { data: result, error } = await supabase.functions.invoke('simulator-ai', {
        body: {
          action: 'analyze_retake',
          studentId: studentData.id,
          data,
        },
      });
      
      if (error) throw error;
      return result;
    },
  });

  // Save scenario
  const saveScenario = useMutation({
    mutationFn: async (data: {
      name: string;
      name_ar?: string;
      description?: string;
      courses_data: any[];
      simulation_type: string;
      current_gpa: number;
      projected_gpa: number;
      current_credits: number;
      projected_credits: number;
      risk_level?: string;
      ai_analysis?: any;
    }) => {
      if (!studentData?.id) throw new Error('Student not found');
      
      const { data: result, error } = await supabase
        .from('simulation_scenarios')
        .insert({
          student_id: studentData.id,
          ...data,
        })
        .select()
        .single();
      
      if (error) throw error;
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['simulation-scenarios'] });
      toast({
        title: isRTL ? 'تم الحفظ ✓' : 'Saved ✓',
        description: isRTL ? 'تم حفظ السيناريو بنجاح' : 'Scenario saved successfully',
      });
    },
    onError: (error) => {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Delete scenario
  const deleteScenario = useMutation({
    mutationFn: async (scenarioId: string) => {
      const { error } = await supabase
        .from('simulation_scenarios')
        .delete()
        .eq('id', scenarioId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['simulation-scenarios'] });
      toast({
        title: isRTL ? 'تم الحذف' : 'Deleted',
      });
    },
  });

  // Load scenario
  const loadScenario = (scenarioId: string) => {
    return scenarios.find(s => s.id === scenarioId);
  };

  return {
    studentId: studentData?.id,
    scenarios,
    scenariosLoading,
    analyzeSimulation,
    analyzeDrop,
    analyzeRetake,
    saveScenario,
    deleteScenario,
    loadScenario,
    isLoading: analyzeSimulation.isPending || analyzeDrop.isPending || analyzeRetake.isPending,
  };
}
