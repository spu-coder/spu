import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { 
  TrendingUp, 
  BookOpen, 
  Trophy, 
  Calendar,
  MessageSquare,
  Target,
  Flame,
  ChevronLeft,
  ChevronRight,
  Award,
  Sparkles,
  AlertTriangle,
  Brain,
  Shield,
  Lightbulb,
  GraduationCap,
  Zap,
  Wrench,
  Briefcase,
  Network,
  Users,
  BarChart3,
  Activity,
  Mail,
  Bell,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ArrowLeft,
  FileText,
  TrendingDown,
  Eye,
  Download
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardGlass, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { MainLayout } from '@/components/layout/MainLayout';
import { useLanguageStore } from '@/stores/languageStore';
import { useStudentDashboard } from '@/hooks/useStudentDashboard';
import { useAcademicRecord } from '@/hooks/useAcademicRecord';
import { ExportReportButton } from '@/components/dashboard/ExportReportButton';
import { useAuthStore } from '@/stores/authStore';
import { useAcademicAnalysis } from '@/hooks/api/useAcademicAnalysis';
import { useDeadlines } from '@/hooks/useDeadlines';
import { useKnowledgeStats } from '@/hooks/useKnowledgeStats';
import { supabase } from '@/integrations/supabase/client';
import { AnimatedBackground } from '@/components/ui/animated-background';
import StudentDashboard from '@/components/dashboard/StudentDashboard';
import AdvisorDashboard from '@/pages/AdvisorDashboard';
import Admin from '@/pages/Admin';

// AI Insights Component
function AIInsightsCard({ gpa, yearLevel, language }: { gpa: number; yearLevel: number; language: string }) {
  const isRTL = language === 'ar';
  const { getRiskAssessment, isLoading } = useAcademicAnalysis();
  const [riskData, setRiskData] = useState<any>(null);

  useEffect(() => {
    if (gpa > 0) {
      getRiskAssessment(gpa, undefined, yearLevel)
        .then(setRiskData)
        .catch(() => {});
    }
  }, [gpa, yearLevel]);

  const getRiskColor = (level: string) => {
    switch (level) {
      case 'low': return 'bg-emerald-500 text-white';
      case 'medium': return 'bg-amber-500 text-white';
      case 'high': return 'bg-orange-500 text-white';
      case 'critical': return 'bg-red-500 text-white';
      default: return 'bg-muted';
    }
  };

  const getRiskBorderColor = (level: string) => {
    switch (level) {
      case 'low': return 'border-emerald-500/30 bg-emerald-500/5';
      case 'medium': return 'border-amber-500/30 bg-amber-500/5';
      case 'high': return 'border-orange-500/30 bg-orange-500/5';
      case 'critical': return 'border-red-500/30 bg-red-500/5';
      default: return 'border-border';
    }
  };

  if (isLoading) {
    return (
      <CardGlass>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Brain className="h-5 w-5 text-primary" />
            {isRTL ? 'تحليل ذكي' : 'AI Insights'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </CardContent>
      </CardGlass>
    );
  }

  return (
    <CardGlass className={`border ${riskData ? getRiskBorderColor(riskData.riskLevel) : ''}`}>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Brain className="h-5 w-5 text-primary" />
          {isRTL ? 'تحليل ذكي' : 'AI Insights'}
          {riskData && (
            <Badge className={`${getRiskColor(riskData.riskLevel)} text-xs`}>
              {riskData.riskLevel === 'low' ? (isRTL ? 'منخفض' : 'Low Risk') :
               riskData.riskLevel === 'medium' ? (isRTL ? 'متوسط' : 'Medium Risk') :
               riskData.riskLevel === 'high' ? (isRTL ? 'مرتفع' : 'High Risk') :
               (isRTL ? 'حرج' : 'Critical')}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {riskData ? (
          <AnimatePresence>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              {/* Risk Score */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield className={`h-5 w-5 ${
                    riskData.riskLevel === 'low' ? 'text-emerald-500' :
                    riskData.riskLevel === 'medium' ? 'text-amber-500' :
                    riskData.riskLevel === 'high' ? 'text-orange-500' :
                    'text-red-500'
                  }`} />
                  <span className="text-sm font-medium">
                    {isRTL ? 'مستوى المخاطر' : 'Risk Score'}
                  </span>
                </div>
                <span className="text-2xl font-bold">{riskData.riskScore}%</span>
              </div>
              
              <Progress 
                value={100 - riskData.riskScore} 
                className="h-2"
              />

              {/* Predicted GPA */}
              {riskData.predictedGpa && (
                <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                  <span className="text-sm">{isRTL ? 'المعدل المتوقع' : 'Predicted GPA'}</span>
                  <span className="font-bold">{riskData.predictedGpa.toFixed(2)}</span>
                </div>
              )}

              {/* Recommendations */}
              {riskData.recommendations?.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                    <Lightbulb className="h-3.5 w-3.5" />
                    {isRTL ? 'توصيات:' : 'Recommendations:'}
                  </p>
                  {riskData.recommendations.slice(0, 2).map((rec: string, i: number) => (
                    <motion.p 
                      key={i}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.1 }}
                      className="text-xs text-muted-foreground bg-muted/30 p-2 rounded"
                    >
                      • {rec}
                    </motion.p>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        ) : (
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <Sparkles className="h-8 w-8 text-muted-foreground/50 mb-2" />
            <p className="text-sm text-muted-foreground">
              {isRTL ? 'أضف معدلك لتفعيل التحليل الذكي' : 'Add your GPA to enable AI analysis'}
            </p>
          </div>
        )}
      </CardContent>
    </CardGlass>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { language } = useLanguageStore();
  const { user, userRole } = useAuthStore();
  const isRTL = language === 'ar';

  // Route to appropriate dashboard based on role
  if (userRole === 'advisor') {
    return <AdvisorDashboard />;
  }

  if (userRole === 'admin') {
    return <Admin />;
  }

  // Default to student dashboard
  return <StudentDashboard />;
}
