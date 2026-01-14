import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface CriticalDeadline {
  id: string;
  urgency: 'critical' | 'high' | 'medium' | 'low';
  message_en: string;
  message_ar: string;
}

interface DeadlineAnalysis {
  workload_level: 'high' | 'medium' | 'low';
  workload_score: number;
  risk_assessment_en: string;
  risk_assessment_ar: string;
  critical_deadlines: CriticalDeadline[];
  weekly_breakdown: {
    this_week: number;
    next_week: number;
    later: number;
  };
  stress_factors_en: string[];
  stress_factors_ar: string[];
  encouragement_en: string;
  encouragement_ar: string;
}

interface PriorityItem {
  id: string;
  rank: number;
  urgency_score: number;
  importance_score: number;
  recommendation_en: string;
  recommendation_ar: string;
}

interface ScheduleTask {
  deadline_id: string;
  task_en: string;
  task_ar: string;
  estimated_hours: number;
  time_slot: string;
}

interface DaySchedule {
  date: string;
  day_name_en: string;
  day_name_ar: string;
  tasks: ScheduleTask[];
  total_hours: number;
  break_reminders_en: string[];
  break_reminders_ar: string[];
}

interface ProductivityTip {
  category: 'focus' | 'time' | 'energy' | 'motivation';
  tip_en: string;
  tip_ar: string;
  icon: string;
}

export function useDeadlineAI() {
  const analyzeDeadlines = useMutation({
    mutationFn: async (studentId: string) => {
      const { data, error } = await supabase.functions.invoke('deadline-ai', {
        body: { student_id: studentId, action: 'analyze' }
      });
      if (error) throw error;
      return data?.data as DeadlineAnalysis;
    },
  });

  const prioritizeDeadlines = useMutation({
    mutationFn: async (studentId: string) => {
      const { data, error } = await supabase.functions.invoke('deadline-ai', {
        body: { student_id: studentId, action: 'prioritize' }
      });
      if (error) throw error;
      return data?.data as { 
        priority_order: PriorityItem[]; 
        strategy_en: string; 
        strategy_ar: string;
      };
    },
  });

  const suggestSchedule = useMutation({
    mutationFn: async (studentId: string) => {
      const { data, error } = await supabase.functions.invoke('deadline-ai', {
        body: { student_id: studentId, action: 'suggest_schedule' }
      });
      if (error) throw error;
      return data?.data as { 
        daily_schedule: DaySchedule[]; 
        tips_en: string[];
        tips_ar: string[];
        buffer_days: number;
        contingency_plan_en: string;
        contingency_plan_ar: string;
      };
    },
  });

  const getProductivityTips = useMutation({
    mutationFn: async (studentId: string) => {
      const { data, error } = await supabase.functions.invoke('deadline-ai', {
        body: { student_id: studentId, action: 'get_tips' }
      });
      if (error) throw error;
      return data?.data as { 
        productivity_tips: ProductivityTip[];
        motivational_quote_en: string;
        motivational_quote_ar: string;
        focus_technique_en: string;
        focus_technique_ar: string;
        warning_signs_en: string[];
        warning_signs_ar: string[];
        reward_suggestions_en: string[];
        reward_suggestions_ar: string[];
      };
    },
  });

  return {
    analyzeDeadlines,
    prioritizeDeadlines,
    suggestSchedule,
    getProductivityTips,
    isLoading: analyzeDeadlines.isPending || prioritizeDeadlines.isPending || 
               suggestSchedule.isPending || getProductivityTips.isPending,
  };
}
