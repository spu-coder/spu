import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface AIRecommendation {
  peer_id: string;
  compatibility_score: number;
  reasons_en: string[];
  reasons_ar: string[];
  suggested_activities: string[];
}

interface MessageSuggestion {
  tone: string;
  message_en: string;
  message_ar: string;
}

interface CompatibilityAnalysis {
  overall_score: number;
  breakdown: {
    academic_match: number;
    course_overlap: number;
    level_compatibility: number;
  };
  strengths_en: string[];
  strengths_ar: string[];
  potential_challenges_en: string[];
  potential_challenges_ar: string[];
  study_suggestions_en: string[];
  study_suggestions_ar: string[];
  summary_en: string;
  summary_ar: string;
}

interface GroupRecommendation {
  group_id: string;
  match_score: number;
  reasons_en: string[];
  reasons_ar: string[];
}

export function usePeerMatchingAI() {
  const recommendPeers = useMutation({
    mutationFn: async (studentId: string) => {
      try {
        const { data, error } = await supabase.functions.invoke('peer-matching-ai', {
          body: { student_id: studentId, action: 'recommend_peers' }
        });
        if (error) {
          console.error('Error in peer-matching-ai:', error);
          // Return empty recommendations if function doesn't exist
          if (error.message?.includes('404') || error.message?.includes('not found')) {
            return { 
              recommendations: [], 
              summary_en: 'AI recommendations are currently unavailable. Please try again later.', 
              summary_ar: 'توصيات الذكاء الاصطناعي غير متاحة حالياً. يرجى المحاولة لاحقاً.'
            };
          }
          throw error;
        }
        return data?.data as { 
          recommendations: AIRecommendation[]; 
          summary_en: string; 
          summary_ar: string;
        } || { 
          recommendations: [], 
          summary_en: 'No recommendations available', 
          summary_ar: 'لا توجد توصيات متاحة'
        };
      } catch (err: any) {
        console.error('Error in recommendPeers:', err);
        if (err.message?.includes('404') || err.message?.includes('not found')) {
          return { 
            recommendations: [], 
            summary_en: 'AI recommendations service is not available. Please try again later.', 
            summary_ar: 'خدمة توصيات الذكاء الاصطناعي غير متاحة حالياً. يرجى المحاولة لاحقاً.'
          };
        }
        throw err;
      }
    },
  });

  const suggestMessages = useMutation({
    mutationFn: async (studentId: string) => {
      try {
        const { data, error } = await supabase.functions.invoke('peer-matching-ai', {
          body: { student_id: studentId, action: 'suggest_message' }
        });
        if (error) {
          console.error('Error in suggestMessages:', error);
          if (error.message?.includes('404') || error.message?.includes('not found')) {
            return { messages: [] };
          }
          throw error;
        }
        return data?.data as { messages: MessageSuggestion[] } || { messages: [] };
      } catch (err: any) {
        console.error('Error in suggestMessages:', err);
        if (err.message?.includes('404') || err.message?.includes('not found')) {
          return { messages: [] };
        }
        throw err;
      }
    },
  });

  const analyzeCompatibility = useMutation({
    mutationFn: async ({ studentId, targetId }: { studentId: string; targetId: string }) => {
      try {
        const { data, error } = await supabase.functions.invoke('peer-matching-ai', {
          body: { student_id: studentId, target_id: targetId, action: 'analyze_compatibility' }
        });
        if (error) {
          console.error('Error in analyzeCompatibility:', error);
          if (error.message?.includes('404') || error.message?.includes('not found')) {
            throw new Error('AI analysis service is not available');
          }
          throw error;
        }
        return data?.data as CompatibilityAnalysis;
      } catch (err: any) {
        console.error('Error in analyzeCompatibility:', err);
        throw err;
      }
    },
  });

  const recommendGroups = useMutation({
    mutationFn: async (studentId: string) => {
      const { data, error } = await supabase.functions.invoke('peer-matching-ai', {
        body: { student_id: studentId, action: 'recommend_groups' }
      });
      if (error) throw error;
      return data?.data as { 
        recommendations: GroupRecommendation[]; 
        new_group_suggestions_en: string[];
        new_group_suggestions_ar: string[];
      };
    },
  });

  return {
    recommendPeers,
    suggestMessages,
    analyzeCompatibility,
    recommendGroups,
    isLoading: recommendPeers.isPending || suggestMessages.isPending || 
               analyzeCompatibility.isPending || recommendGroups.isPending,
  };
}
