import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useLanguageStore } from '@/stores/languageStore';
import { useToast } from '@/hooks/use-toast';

interface WellnessAnalysis {
  advice: string;
  wellness_score: number;
  wellness_level: string;
  wellness_color: string;
  breakdown: {
    mood: number;
    stress: number;
    sleep: number;
  };
}

interface CheckinData {
  mood_score: number;
  stress_level: number;
  sleep_hours: number;
  notes?: string;
}

interface HistoryItem {
  mood_score: number;
  stress_level: number;
  sleep_hours: number;
  created_at: string;
}

export function useWellnessAI() {
  const { language } = useLanguageStore();
  const { toast } = useToast();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<WellnessAnalysis | null>(null);

  const analyzeWellness = async (data: CheckinData, history?: HistoryItem[]) => {
    setIsAnalyzing(true);
    try {
      const { data: result, error } = await supabase.functions.invoke('wellness-ai', {
        body: {
          ...data,
          history,
          language,
        },
      });

      if (error) throw error;
      
      if (result.error) {
        toast({
          title: language === 'ar' ? 'خطأ' : 'Error',
          description: result.error,
          variant: 'destructive',
        });
        return null;
      }

      setAnalysis(result);
      return result as WellnessAnalysis;
    } catch (err) {
      console.error('Wellness AI error:', err);
      toast({
        title: language === 'ar' ? 'خطأ' : 'Error',
        description: language === 'ar' ? 'فشل في تحليل البيانات' : 'Failed to analyze wellness data',
        variant: 'destructive',
      });
      return null;
    } finally {
      setIsAnalyzing(false);
    }
  };

  return {
    analyzeWellness,
    analysis,
    isAnalyzing,
    clearAnalysis: () => setAnalysis(null),
  };
}
