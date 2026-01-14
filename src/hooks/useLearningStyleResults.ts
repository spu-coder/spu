import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useToast } from '@/hooks/use-toast';

export interface LearningStyleResult {
  id: string;
  student_id: string;
  assigned_by: string | null;
  visual_score: number;
  auditory_score: number;
  reading_score: number;
  kinesthetic_score: number;
  dominant_style: 'V' | 'A' | 'R' | 'K' | null;
  answers: Record<string, string>;
  notes: string | null;
  is_advisor_assigned: boolean;
  created_at: string;
  updated_at: string;
}

export function useLearningStyleResults() {
  const { user } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Get student ID
  const { data: studentData } = useQuery({
    queryKey: ['student-learning-style', user?.id],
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

  // Fetch learning style results
  const { data: results = [], isLoading } = useQuery({
    queryKey: ['learning-style-results', studentData?.id],
    queryFn: async () => {
      if (!studentData?.id) return [];
      const { data, error } = await supabase
        .from('learning_style_results')
        .select('*')
        .eq('student_id', studentData.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as LearningStyleResult[];
    },
    enabled: !!studentData?.id,
  });

  // Latest result
  const latestResult = results[0] || null;

  // Save result mutation
  const saveResultMutation = useMutation({
    mutationFn: async (result: {
      visual_score: number;
      auditory_score: number;
      reading_score: number;
      kinesthetic_score: number;
      dominant_style: 'V' | 'A' | 'R' | 'K';
      answers: Record<string, string>;
    }) => {
      if (!studentData?.id) throw new Error('No student');
      const { data, error } = await supabase
        .from('learning_style_results')
        .insert({
          student_id: studentData.id,
          ...result,
          is_advisor_assigned: false,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['learning-style-results'] });
      toast({ title: 'تم الحفظ', description: 'تم حفظ نتيجة الاختبار' });
    },
    onError: (error) => {
      toast({ title: 'خطأ', description: error.message, variant: 'destructive' });
    },
  });

  // Calculate style percentages
  const getStylePercentages = (result: LearningStyleResult | null) => {
    if (!result) return { V: 0, A: 0, R: 0, K: 0 };
    const total = result.visual_score + result.auditory_score + result.reading_score + result.kinesthetic_score;
    if (total === 0) return { V: 0, A: 0, R: 0, K: 0 };
    return {
      V: Math.round((result.visual_score / total) * 100),
      A: Math.round((result.auditory_score / total) * 100),
      R: Math.round((result.reading_score / total) * 100),
      K: Math.round((result.kinesthetic_score / total) * 100),
    };
  };

  return {
    studentId: studentData?.id,
    results,
    latestResult,
    percentages: getStylePercentages(latestResult),
    hasTakenTest: results.length > 0,
    isLoading,
    saveResult: saveResultMutation.mutate,
    isSaving: saveResultMutation.isPending,
  };
}
