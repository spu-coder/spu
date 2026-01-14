import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';

export interface LeaderboardEntry {
  rank: number;
  studentId: string;
  userId: string;
  name: string;
  nameAr: string | null;
  avatarUrl: string | null;
  xp: number;
  level: number;
  achievementsCount: number;
  isCurrentUser: boolean;
}

export interface WeeklyChallenge {
  id: string;
  title: string;
  titleAr: string | null;
  description: string | null;
  descriptionAr: string | null;
  xpReward: number;
  targetCount: number;
  currentProgress: number;
  isCompleted: boolean;
  challengeType: string;
}

export function useLeaderboard() {
  const { user } = useAuthStore();

  // Get current student
  const { data: currentStudent } = useQuery({
    queryKey: ['current-student-leaderboard', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data } = await supabase
        .from('students')
        .select('id, xp_points, level')
        .eq('user_id', user.id)
        .single();
      return data;
    },
    enabled: !!user?.id,
  });

  // Fetch leaderboard (top 20 students by XP)
  const { data: leaderboard = [], isLoading: leaderboardLoading } = useQuery({
    queryKey: ['leaderboard'],
    queryFn: async () => {
      // Fetch students
      const { data: students, error: studentsError } = await supabase
        .from('students')
        .select('id, user_id, xp_points, level')
        .order('xp_points', { ascending: false })
        .limit(20);

      if (studentsError) throw studentsError;
      if (!students || students.length === 0) return [];

      // Fetch profiles for all students
      const userIds = students.map(s => s.user_id).filter(Boolean);
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, full_name, full_name_ar, avatar_url')
        .in('user_id', userIds);

      if (profilesError) throw profilesError;

      // Fetch achievements count for all students
      const studentIds = students.map(s => s.id).filter(Boolean);
      const { data: achievements, error: achievementsError } = await supabase
        .from('student_achievements')
        .select('student_id')
        .in('student_id', studentIds);

      if (achievementsError) throw achievementsError;

      // Count achievements per student
      const achievementsCountMap = new Map<string, number>();
      achievements?.forEach(a => {
        const count = achievementsCountMap.get(a.student_id) || 0;
        achievementsCountMap.set(a.student_id, count + 1);
      });

      // Combine data
      return students.map((s, index) => {
        const profile = profiles?.find(p => p.user_id === s.user_id);
        return {
          rank: index + 1,
          studentId: s.id,
          userId: s.user_id,
          name: profile?.full_name || 'Unknown',
          nameAr: profile?.full_name_ar,
          avatarUrl: profile?.avatar_url,
          xp: s.xp_points || 0,
          level: s.level || 1,
          achievementsCount: achievementsCountMap.get(s.id) || 0,
          isCurrentUser: s.user_id === user?.id,
        } as LeaderboardEntry;
      });
    },
  });

  // Fetch weekly challenges and progress
  const { data: challenges = [], isLoading: challengesLoading } = useQuery({
    queryKey: ['weekly-challenges', currentStudent?.id],
    queryFn: async () => {
      // Get active challenges
      const { data: activeChallenges, error } = await supabase
        .from('weekly_challenges')
        .select('*')
        .eq('is_active', true);

      if (error) throw error;

      // Get user's progress
      let progressMap = new Map<string, { progress: number; completed: boolean }>();
      if (currentStudent?.id) {
        const { data: progress } = await supabase
          .from('student_challenge_progress')
          .select('challenge_id, current_progress, is_completed')
          .eq('student_id', currentStudent.id);

        progress?.forEach(p => {
          progressMap.set(p.challenge_id, {
            progress: p.current_progress,
            completed: p.is_completed,
          });
        });
      }

      return activeChallenges?.map(c => ({
        id: c.id,
        title: c.title,
        titleAr: c.title_ar,
        description: c.description,
        descriptionAr: c.description_ar,
        xpReward: c.xp_reward,
        targetCount: c.target_count,
        currentProgress: progressMap.get(c.id)?.progress || 0,
        isCompleted: progressMap.get(c.id)?.completed || false,
        challengeType: c.challenge_type,
      })) as WeeklyChallenge[];
    },
    enabled: !!currentStudent?.id,
  });

  // Find current user's rank
  const currentUserRank = leaderboard.findIndex(e => e.isCurrentUser) + 1;

  return {
    leaderboard,
    challenges,
    currentStudent,
    currentUserRank: currentUserRank || null,
    isLoading: leaderboardLoading || challengesLoading,
  };
}
