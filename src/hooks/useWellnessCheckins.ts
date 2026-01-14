import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useToast } from '@/hooks/use-toast';

export interface WellnessCheckin {
  id: string;
  student_id: string;
  assigned_by: string | null;
  mood_score: number;
  stress_level: number;
  sleep_hours: number;
  notes: string | null;
  is_advisor_assigned: boolean;
  advisor_feedback: string | null;
  created_at: string;
}

export interface WellnessStats {
  avgMood: number;
  avgStress: number;
  avgSleep: number;
  totalCheckins: number;
  streak: number;
  trend: 'improving' | 'stable' | 'declining';
}

export function useWellnessCheckins() {
  const { user } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Get student ID
  const { data: studentData } = useQuery({
    queryKey: ['student-wellness', user?.id],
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

  // Fetch check-ins
  const { data: checkins = [], isLoading } = useQuery({
    queryKey: ['wellness-checkins', studentData?.id],
    queryFn: async () => {
      if (!studentData?.id) return [];
      const { data, error } = await supabase
        .from('wellness_checkins')
        .select('*')
        .eq('student_id', studentData.id)
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) throw error;
      return data as WellnessCheckin[];
    },
    enabled: !!studentData?.id,
  });

  // Add check-in mutation
  const addCheckinMutation = useMutation({
    mutationFn: async (checkin: {
      mood_score: number;
      stress_level: number;
      sleep_hours: number;
      notes?: string;
    }) => {
      if (!studentData?.id) throw new Error('No student');
      const { data, error } = await supabase
        .from('wellness_checkins')
        .insert({
          student_id: studentData.id,
          ...checkin,
          is_advisor_assigned: false,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wellness-checkins'] });
      toast({ title: 'تم التسجيل', description: 'تم تسجيل حالتك بنجاح' });
    },
    onError: (error) => {
      toast({ title: 'خطأ', description: error.message, variant: 'destructive' });
    },
  });

  // Calculate stats
  const stats: WellnessStats = (() => {
    if (checkins.length === 0) {
      return { avgMood: 0, avgStress: 0, avgSleep: 0, totalCheckins: 0, streak: 0, trend: 'stable' };
    }

    const recentCheckins = checkins.slice(0, 7);
    const avgMood = recentCheckins.reduce((a, c) => a + (c.mood_score || 0), 0) / recentCheckins.length;
    const avgStress = recentCheckins.reduce((a, c) => a + (c.stress_level || 0), 0) / recentCheckins.length;
    const avgSleep = recentCheckins.reduce((a, c) => a + (c.sleep_hours || 0), 0) / recentCheckins.length;

    // Calculate streak (consecutive days)
    let streak = 0;
    const today = new Date();
    for (let i = 0; i < checkins.length; i++) {
      const checkinDate = new Date(checkins[i].created_at);
      const expectedDate = new Date(today);
      expectedDate.setDate(today.getDate() - i);
      
      if (checkinDate.toDateString() === expectedDate.toDateString()) {
        streak++;
      } else {
        break;
      }
    }

    // Trend calculation (compare last 3 with previous 3)
    let trend: 'improving' | 'stable' | 'declining' = 'stable';
    if (checkins.length >= 6) {
      const recent3 = checkins.slice(0, 3).reduce((a, c) => a + (c.mood_score || 0), 0) / 3;
      const prev3 = checkins.slice(3, 6).reduce((a, c) => a + (c.mood_score || 0), 0) / 3;
      if (recent3 > prev3 + 0.5) trend = 'improving';
      else if (recent3 < prev3 - 0.5) trend = 'declining';
    }

    return {
      avgMood: Math.round(avgMood * 10) / 10,
      avgStress: Math.round(avgStress * 10) / 10,
      avgSleep: Math.round(avgSleep * 10) / 10,
      totalCheckins: checkins.length,
      streak,
      trend,
    };
  })();

  // Check if already checked in today
  const hasCheckedInToday = checkins.some(c => {
    const checkinDate = new Date(c.created_at).toDateString();
    return checkinDate === new Date().toDateString();
  });

  // Get last 7 days for chart
  const last7Days = checkins.slice(0, 7).reverse();

  return {
    studentId: studentData?.id,
    checkins,
    stats,
    last7Days,
    hasCheckedInToday,
    isLoading,
    addCheckin: addCheckinMutation.mutate,
    isSubmitting: addCheckinMutation.isPending,
    refetch: () => queryClient.invalidateQueries({ queryKey: ['wellness-checkins'] }),
  };
}
