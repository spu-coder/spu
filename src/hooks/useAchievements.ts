import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { celebrateAchievement } from '@/utils/confetti';

export interface Achievement {
  id: string;
  name: string;
  name_ar: string | null;
  description: string | null;
  description_ar: string | null;
  icon: string | null;
  badge_color: string;
  category: string;
  xp_reward: number;
  condition_type: string;
  condition_value: any;
  unlocked?: boolean;
  earned_at?: string;
  isNewlyUnlocked?: boolean;
}

export function useAchievements() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [newlyUnlockedIds, setNewlyUnlockedIds] = useState<Set<string>>(new Set());

  const { data: allAchievements, isLoading: achievementsLoading } = useQuery({
    queryKey: ['achievements'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('achievements')
        .select('*')
        .eq('is_active', true)
        .order('xp_reward', { ascending: false });

      if (error) throw error;
      return data as Achievement[];
    },
  });

  const { data: studentData, isLoading: studentLoading } = useQuery({
    queryKey: ['student-data', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;

      const { data: student, error: studentError } = await supabase
        .from('students')
        .select('id, xp_points, level, streak_days')
        .eq('user_id', user.id)
        .single();

      if (studentError) return null;
      return student;
    },
    enabled: !!user?.id,
  });

  const { data: earnedAchievements, isLoading: earnedLoading } = useQuery({
    queryKey: ['earned-achievements', studentData?.id],
    queryFn: async () => {
      if (!studentData?.id) return [];

      const { data, error } = await supabase
        .from('student_achievements')
        .select('achievement_id, earned_at')
        .eq('student_id', studentData.id);

      if (error) return [];
      return data;
    },
    enabled: !!studentData?.id,
  });

  // Mutation to check for new achievements
  const checkAchievements = useMutation({
    mutationFn: async (triggerEvent?: string) => {
      if (!studentData?.id) return null;

      const { data, error } = await supabase.functions.invoke('check-achievements', {
        body: {
          student_id: studentData.id,
          trigger_event: triggerEvent,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: async (data) => {
      if (data?.newly_unlocked && data.newly_unlocked.length > 0) {
        // Store newly unlocked IDs for celebration
        setNewlyUnlockedIds(new Set(data.newly_unlocked));
        
        // Trigger celebration
        celebrateAchievement();
        
        // Invalidate queries to refresh data
        await queryClient.invalidateQueries({ queryKey: ['earned-achievements'] });
        await queryClient.invalidateQueries({ queryKey: ['student-data'] });
        await queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
      }
    },
  });

  const achievements = allAchievements?.map(achievement => ({
    ...achievement,
    unlocked: earnedAchievements?.some(ea => ea.achievement_id === achievement.id) || false,
    earned_at: earnedAchievements?.find(ea => ea.achievement_id === achievement.id)?.earned_at,
    isNewlyUnlocked: newlyUnlockedIds.has(achievement.id),
  })) || [];

  const unlockedCount = achievements.filter(a => a.unlocked).length;
  const totalXp = achievements.filter(a => a.unlocked).reduce((sum, a) => sum + (a.xp_reward || 0), 0);

  // Check for achievements on mount and when student data changes
  useEffect(() => {
    if (studentData?.id && !studentLoading) {
      // Delay to ensure all queries are loaded
      const timer = setTimeout(() => {
        // Check all achievements (not just event_trigger ones)
        checkAchievements.mutate();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [studentData?.id, studentLoading]);

  // Also check achievements periodically (every 30 seconds)
  useEffect(() => {
    if (!studentData?.id) return;
    
    const interval = setInterval(() => {
      checkAchievements.mutate();
    }, 30000); // Check every 30 seconds
    
    return () => clearInterval(interval);
  }, [studentData?.id]);

  // Clear newly unlocked after 3 seconds
  useEffect(() => {
    if (newlyUnlockedIds.size > 0) {
      const timer = setTimeout(() => {
        setNewlyUnlockedIds(new Set());
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [newlyUnlockedIds.size]);

  return {
    achievements,
    studentData,
    unlockedCount,
    totalXp,
    isLoading: achievementsLoading || studentLoading || earnedLoading,
    checkAchievements: (triggerEvent?: string) => checkAchievements.mutate(triggerEvent),
    isCheckingAchievements: checkAchievements.isPending,
  };
}
