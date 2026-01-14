import React, { useState, useMemo, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MainLayout } from '@/components/layout/MainLayout';
import { CardGlass, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useLanguageStore } from '@/stores/languageStore';
import { useThemeStore } from '@/stores/themeStore';
import { useAcademicRecord, GRADE_POINTS } from '@/hooks/useAcademicRecord';
import { usePersonalizedCourses } from '@/hooks/usePersonalizedCourses';
import { useAuthStore } from '@/stores/authStore';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { 
  BarChart3, TrendingUp, TrendingDown, BookOpen, Clock, Target, 
  Award, Calendar, PieChart, Activity, GraduationCap, Zap, Download, 
  AlertTriangle, Brain, Sparkles, Loader2, RefreshCw, ChevronDown, ChevronUp,
  Maximize2, Image as ImageIcon, X, Lightbulb
} from 'lucide-react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  BarChart, Bar, PieChart as RechartsPie, Pie, Cell, AreaChart, Area,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar
} from 'recharts';
import { exportAnalyticsReport } from '@/utils/analyticsExport';
import { AnimatedBackground } from '@/components/ui/animated-background';
import { ParticlesBackground } from '@/components/ui/particles-background';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

// Syrian Private University Grade Scale
const GRADE_SCALE = {
  'A+': { min: 98, max: 100, points: 4.00, label: 'A+', color: '#10b981' },
  'A': { min: 95, max: 97, points: 3.75, label: 'A', color: '#22c55e' },
  'A-': { min: 90, max: 94, points: 3.50, label: 'A-', color: '#34d399' },
  'B+': { min: 85, max: 89, points: 3.25, label: 'B+', color: '#84cc16' },
  'B': { min: 80, max: 84, points: 3.00, label: 'B', color: '#a3e635' },
  'B-': { min: 75, max: 79, points: 2.75, label: 'B-', color: '#eab308' },
  'C+': { min: 70, max: 74, points: 2.50, label: 'C+', color: '#f59e0b' },
  'C': { min: 65, max: 69, points: 2.25, label: 'C', color: '#f97316' },
};

function getGradeFromScore(score: number | null, letterGrade: string | null): string {
  if (letterGrade) {
    if (letterGrade.includes('+') || letterGrade.includes('-')) {
      return letterGrade;
    }
    const baseGrade = letterGrade.charAt(0);
    if (baseGrade === 'A') return 'A';
    if (baseGrade === 'B') return 'B';
    if (baseGrade === 'C') return 'C';
    if (baseGrade === 'D') return 'D';
    if (baseGrade === 'F') return 'F';
    if (baseGrade === 'P') return 'P';
  }
  
  if (score === null) return 'N/A';
  
  // النظام السوري - القرار 300 (2011/2012)
  if (score >= 98) return 'A+';
  if (score >= 95) return 'A';
  if (score >= 90) return 'A-';
  if (score >= 85) return 'B+';
  if (score >= 80) return 'B';
  if (score >= 75) return 'B-';
  if (score >= 70) return 'C+';
  if (score >= 65) return 'C';
  if (score >= 60) return 'C-';
  if (score >= 55) return 'D+';
  if (score >= 50) return 'D';
  return 'F';
}

function getGradeColor(grade: string | null, isDark: boolean): string {
  if (!grade) return isDark ? 'bg-gray-700 text-gray-300' : 'bg-gray-200 text-gray-700';
  
  const gradeUpper = grade.toUpperCase();
  if (gradeUpper.includes('A+') || gradeUpper === 'A+') return isDark ? 'bg-emerald-600 text-white' : 'bg-emerald-500 text-white';
  if (gradeUpper.includes('A-') || gradeUpper === 'A-') return isDark ? 'bg-emerald-700 text-white' : 'bg-emerald-400 text-white';
  if (gradeUpper === 'A') return isDark ? 'bg-green-600 text-white' : 'bg-green-500 text-white';
  if (gradeUpper.includes('B+') || gradeUpper === 'B+') return isDark ? 'bg-lime-600 text-white' : 'bg-lime-500 text-white';
  if (gradeUpper.includes('B-') || gradeUpper === 'B-') return isDark ? 'bg-yellow-600 text-white' : 'bg-yellow-500 text-white';
  if (gradeUpper === 'B') return isDark ? 'bg-yellow-700 text-white' : 'bg-yellow-400 text-white';
  if (gradeUpper.includes('C+') || gradeUpper === 'C+') return isDark ? 'bg-orange-600 text-white' : 'bg-orange-500 text-white';
  if (gradeUpper === 'C') return isDark ? 'bg-orange-700 text-white' : 'bg-orange-400 text-white';
  if (gradeUpper === 'D') return isDark ? 'bg-red-600 text-white' : 'bg-red-500 text-white';
  if (gradeUpper === 'F') return isDark ? 'bg-red-800 text-white' : 'bg-red-600 text-white';
  return isDark ? 'bg-gray-700 text-gray-300' : 'bg-gray-200 text-gray-700';
}

// Convert GPA points to numeric grade (0-100 scale)
function gpaPointsToNumericGrade(gpaPoints: number): number {
  // النظام السوري - القرار 300 (2011/2012)
  // Reverse mapping from GPA points to numeric grade
  // Using linear interpolation for more accurate conversion
  if (gpaPoints >= 4.0) return 100;
  if (gpaPoints >= 3.875) return 99;   // A+ (98-100)
  if (gpaPoints >= 3.75) return 96;   // A (95-97)
  if (gpaPoints >= 3.625) return 94;   // A- (90-94)
  if (gpaPoints >= 3.5) return 92;    // A- (90-94)
  if (gpaPoints >= 3.375) return 89;  // B+ (85-89)
  if (gpaPoints >= 3.25) return 87;    // B+ (85-89)
  if (gpaPoints >= 3.125) return 84;  // B (80-84)
  if (gpaPoints >= 3.0) return 82;     // B (80-84)
  if (gpaPoints >= 2.875) return 79;  // B- (75-79)
  if (gpaPoints >= 2.75) return 77;   // B- (75-79)
  if (gpaPoints >= 2.625) return 74;  // C+ (70-74)
  if (gpaPoints >= 2.5) return 72;     // C+ (70-74)
  if (gpaPoints >= 2.375) return 69;  // C (65-69)
  if (gpaPoints >= 2.25) return 67;   // C (65-69)
  if (gpaPoints >= 2.125) return 64;  // C- (60-64)
  if (gpaPoints >= 2.0) return 62;    // C- (60-64)
  if (gpaPoints >= 1.875) return 59; // D+ (55-59)
  if (gpaPoints >= 1.75) return 57;  // D+ (55-59)
  if (gpaPoints >= 1.625) return 54;  // D (50-54)
  if (gpaPoints >= 1.5) return 52;    // D (50-54)
  if (gpaPoints >= 0.75) return 50;   // D (50-54)
  // Linear interpolation for values below 1.5
  if (gpaPoints > 0) {
    return Math.max(0, Math.min(49, gpaPoints * 33.33)); // Scale 0-1.5 to 0-49
  }
  return 0; // F (<50)
}

interface AIAnalysis {
  overallTrend: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  trendAnalysis: string;
  semesterComparison: string;
  performanceInsights: string;
  currentSemesterGPA?: number;
  previousSemesterGPA?: number;
  semesterTrend?: string;
}

export default function Analytics() {
  const { language } = useLanguageStore();
  const { theme } = useThemeStore();
  const isRTL = language === 'ar';
  const isDark = theme === 'dark';
  const { user } = useAuthStore();
  const { toast } = useToast();
  const [isExporting, setIsExporting] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<AIAnalysis | null>(null);
  const [expandedTable, setExpandedTable] = useState(false);
  const [isGpaChartExpanded, setIsGpaChartExpanded] = useState(false);
  const gpaChartRef = useRef<HTMLDivElement>(null);
  
  const { summary, allCourses, isLoading, hasAcademicRecord, records, yearLevel } = useAcademicRecord();
  const { courses: personalizedCourses, stats: coursesStats, isLoading: coursesLoading } = usePersonalizedCourses();

  // Get all courses from all semesters (ordered: First, Second, Summer)
  const allSemestersCourses = useMemo(() => {
    if (!summary?.semesters || summary.semesters.length === 0) return [];
    
    // Sort semesters chronologically
    const sortedSemesters = [...summary.semesters].sort((a, b) => {
      if (a.academic_year !== b.academic_year) {
        return a.academic_year.localeCompare(b.academic_year);
      }
      const semOrder: Record<string, number> = {
        'الفصل الأول': 1,
        'الفصل الثاني': 2,
        'الفصل الصيفي': 3,
      };
      return (semOrder[a.semester] || 0) - (semOrder[b.semester] || 0);
    });
    
    // Flatten courses from all semesters
    const courses: Array<{
      course_code: string;
      course_name: string;
      credits: number;
      final_grade: number | null;
      letter_grade: string | null;
      academic_year: string;
      semester: string;
      semesterOrder: number;
      isEquivalent: boolean;
    }> = [];
    
    sortedSemesters.forEach(sem => {
      const semOrder: Record<string, number> = {
        'الفصل الأول': 1,
        'الفصل الثاني': 2,
        'الفصل الصيفي': 3,
      };
      sem.courses.forEach(course => {
        const isEquivalent = course.letter_grade === 'P' || course.final_grade === 60;
        courses.push({
          ...course,
          semesterOrder: semOrder[sem.semester] || 0,
          isEquivalent,
        });
      });
    });
    
    return courses.sort((a, b) => {
      if (a.academic_year !== b.academic_year) {
        return b.academic_year.localeCompare(a.academic_year);
      }
      return b.semesterOrder - a.semesterOrder;
    });
  }, [summary]);

  // Format semester dates progressively with numbering
  const formatProgressiveSemester = (index: number, academicYear: string, semester: string): string => {
    const semesterMap: Record<string, string> = {
      'الفصل الأول': isRTL ? 'الفصل الأول' : 'First Semester',
      'الفصل الثاني': isRTL ? 'الفصل الثاني' : 'Second Semester',
      'الفصل الصيفي': isRTL ? 'الفصل الصيفي' : 'Summer Semester',
    };
    const semesterName = semesterMap[semester] || semester;
    return `${index + 1}. ${academicYear} - ${semesterName}`;
  };

  // Build GPA history with progressive numbering
  const gpaHistory = useMemo(() => {
    if (!summary?.semesters) return [];
    return summary.semesters
      .filter(s => s.semesterGPA > 0)
      .map((s, index) => ({
        semester: formatProgressiveSemester(index, s.academic_year, s.semester),
        gpa: Math.round(s.semesterGPA * 100) / 100,
        credits: s.earnedCredits,
        academicYear: s.academic_year,
        semesterName: s.semester,
      }));
  }, [summary, isRTL]);

  // Build grade distribution using Syrian Private University scale
  const gradeDistribution = useMemo(() => {
    const dist: Record<string, { grade: string; count: number; color: string }> = {};
    
    // Initialize all grades from the scale (including A-)
    Object.values(GRADE_SCALE).forEach(gradeInfo => {
      dist[gradeInfo.label] = { grade: gradeInfo.label, count: 0, color: gradeInfo.color };
    });
    
    dist['D'] = { grade: 'D', count: 0, color: '#f97316' };
    dist['F'] = { grade: 'F', count: 0, color: '#ef4444' };
    
    allCourses.forEach(c => {
      if (c.letter_grade || c.final_grade !== null) {
        const grade = getGradeFromScore(c.final_grade, c.letter_grade);
        if (dist[grade]) {
          dist[grade].count++;
        } else if (grade === 'P') {
          // P grades are excluded from distribution
        }
      }
    });
    
    // Always show all grades even if count is 0, but filter out zero counts for display
    return Object.values(dist)
      .filter(d => d.count > 0)
      .sort((a, b) => {
        const order = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'D', 'F'];
        return order.indexOf(a.grade) - order.indexOf(b.grade);
      });
  }, [allCourses]);

  // Fetch AI Analysis
  const fetchAIAnalysis = async () => {
    if (!summary || !allCourses.length) return;
    
    setIsAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke('academic-analysis', {
        body: {
          action: 'analyze_trends',
          data: {
            student_id: user?.id,
            gpa_history: gpaHistory,
            courses: allCourses.slice(0, 50).map(c => ({
              code: c.course_code,
              name: c.course_name,
              grade: c.final_grade,
              letter_grade: c.letter_grade,
              credits: c.credits,
              semester: `${c.academic_year} - ${c.semester}`,
            })),
            summary: {
              cumulativeGPA: summary.cumulativeGPA,
              totalHours: summary.totalCompletedHours,
              passedCourses: summary.passedCourses,
              failedCourses: summary.failedCourses,
            },
            language: language,
          },
        },
      });

      if (error) throw error;

      if (data?.success && data?.data) {
        setAiAnalysis(data.data);
      } else {
        const analysis = generateFallbackAnalysis();
        setAiAnalysis(analysis);
      }
    } catch (err) {
      console.error('AI Analysis error:', err);
      const analysis = generateFallbackAnalysis();
      setAiAnalysis(analysis);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Generate fallback analysis based on data
  const generateFallbackAnalysis = (): AIAnalysis => {
    if (!summary || !gpaHistory.length) {
      return {
        overallTrend: isRTL ? 'لا توجد بيانات كافية' : 'Insufficient data',
        strengths: [],
        weaknesses: [],
        recommendations: [],
        trendAnalysis: '',
        semesterComparison: '',
        performanceInsights: '',
      };
    }

    const recentGPA = gpaHistory[gpaHistory.length - 1]?.gpa || 0;
    const previousGPA = gpaHistory.length > 1 ? gpaHistory[gpaHistory.length - 2]?.gpa : recentGPA;
    const trend = recentGPA > previousGPA ? 'improving' : recentGPA < previousGPA ? 'declining' : 'stable';
    
    const strengths: string[] = [];
    const weaknesses: string[] = [];
    const recommendations: string[] = [];

    if (summary.cumulativeGPA >= 3.5) {
      strengths.push(isRTL ? 'معدل تراكمي ممتاز' : 'Excellent cumulative GPA');
    }
    if (summary.passedCourses > summary.failedCourses * 2) {
      strengths.push(isRTL ? 'نسبة نجاح عالية' : 'High pass rate');
    }
    if (recentGPA > previousGPA) {
      strengths.push(isRTL ? 'تحسن في الأداء الأخير' : 'Recent performance improvement');
    }

    if (summary.cumulativeGPA < 2.5) {
      weaknesses.push(isRTL ? 'المعدل التراكمي يحتاج تحسين' : 'Cumulative GPA needs improvement');
    }
    if (summary.failedCourses > 0) {
      weaknesses.push(isRTL ? `هناك ${summary.failedCourses} مقرر راسب` : `${summary.failedCourses} failed course(s)`);
    }
    if (trend === 'declining') {
      weaknesses.push(isRTL ? 'تراجع في الأداء' : 'Performance decline');
    }

    if (summary.cumulativeGPA < 2.0) {
      recommendations.push(isRTL ? 'ركز على تحسين المعدل قبل التفكير في مقررات جديدة' : 'Focus on improving GPA before taking new courses');
    }
    if (summary.remainingHours > 50) {
      recommendations.push(isRTL ? 'خطة واضحة لإكمال الساعات المتبقية' : 'Plan clearly to complete remaining hours');
    }
    if (trend === 'declining') {
      recommendations.push(isRTL ? 'راجع استراتيجيات الدراسة' : 'Review study strategies');
    }

    const semesterComparisonText = isRTL
      ? `الفصل الحالي: ${recentGPA.toFixed(2)} | الفصل السابق: ${previousGPA.toFixed(2)}`
      : `Current Semester: ${recentGPA.toFixed(2)} | Previous Semester: ${previousGPA.toFixed(2)}`;

    return {
      overallTrend: isRTL 
        ? (trend === 'improving' ? 'تحسن' : trend === 'declining' ? 'تراجع' : 'مستقر')
        : (trend === 'improving' ? 'Improving' : trend === 'declining' ? 'Declining' : 'Stable'),
      strengths,
      weaknesses,
      recommendations,
      trendAnalysis: isRTL
        ? `الاتجاهات حسب الفصل الحالي والماضي: ${semesterComparisonText}`
        : `Trends based on current and previous semesters: ${semesterComparisonText}`,
      semesterComparison: isRTL
        ? `أكملت ${summary.totalCompletedHours} ساعة من أصل ${summary.requiredHours || 180} ساعة مطلوبة`
        : `Completed ${summary.totalCompletedHours} hours out of ${summary.requiredHours || 180} required`,
      performanceInsights: isRTL
        ? `نسبة الإنجاز ${summary.progressPercentage.toFixed(1)}%`
        : `Progress ${summary.progressPercentage.toFixed(1)}%`,
      currentSemesterGPA: recentGPA,
      previousSemesterGPA: previousGPA,
      semesterTrend: trend,
    };
  };

  useEffect(() => {
    if (hasAcademicRecord && !aiAnalysis) {
      fetchAIAnalysis();
    }
  }, [hasAcademicRecord]);

  // Download chart as image
  const handleDownloadChartImage = async (useExpanded = false) => {
    try {
      // Find chart container - either from ref or from expanded dialog
      let chartContainer: HTMLElement | null = null;
      
      if (useExpanded) {
        // Get from expanded dialog
        const dialog = document.querySelector('[role="dialog"]');
        if (dialog) {
          chartContainer = dialog.querySelector('.recharts-wrapper') as HTMLElement;
        }
      } else {
        // Get from ref
        if (gpaChartRef.current) {
          chartContainer = gpaChartRef.current.querySelector('.recharts-wrapper') as HTMLElement;
        }
      }

      if (!chartContainer) {
        toast({
          variant: 'destructive',
          title: isRTL ? 'خطأ' : 'Error',
          description: isRTL ? 'لم يتم العثور على الرسم البياني' : 'Chart not found',
        });
        return;
      }

      // Get SVG element
      const svgElement = chartContainer.querySelector('svg') as SVGSVGElement;
      if (!svgElement) {
        toast({
          variant: 'destructive',
          title: isRTL ? 'خطأ' : 'Error',
          description: isRTL ? 'لم يتم العثور على عنصر SVG' : 'SVG element not found',
        });
        return;
      }

      // Clone SVG to avoid modifying original
      const clonedSvg = svgElement.cloneNode(true) as SVGSVGElement;
      
      // Get computed dimensions
      const bbox = svgElement.getBBox();
      clonedSvg.setAttribute('width', String(bbox.width + 100));
      clonedSvg.setAttribute('height', String(bbox.height + 100));
      
      // Set background color
      const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      bgRect.setAttribute('width', '100%');
      bgRect.setAttribute('height', '100%');
      bgRect.setAttribute('fill', isDark ? '#1f2937' : '#ffffff');
      clonedSvg.insertBefore(bgRect, clonedSvg.firstChild);

      // Serialize SVG
      const svgData = new XMLSerializer().serializeToString(clonedSvg);
      const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);

      // Create image and convert to canvas
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(svgUrl);
          return;
        }

        canvas.width = img.width || bbox.width + 100;
        canvas.height = img.height || bbox.height + 100;
        
        // Fill background
        ctx.fillStyle = isDark ? '#1f2937' : '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Draw image
        ctx.drawImage(img, 0, 0);

        // Download
        canvas.toBlob((blob) => {
          if (blob) {
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            const dateStr = new Date().toISOString().split('T')[0];
            link.download = `GPA-History-${dateStr}.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            URL.revokeObjectURL(svgUrl);

            toast({
              title: isRTL ? 'تم التحميل بنجاح' : 'Download Successful',
              description: isRTL ? 'تم تحميل صورة الرسم البياني' : 'Chart image downloaded successfully',
            });
          }
        }, 'image/png');
      };

      img.onerror = () => {
        URL.revokeObjectURL(svgUrl);
        toast({
          variant: 'destructive',
          title: isRTL ? 'خطأ' : 'Error',
          description: isRTL ? 'فشل في تحميل الصورة' : 'Failed to download image',
        });
      };

      img.src = svgUrl;
    } catch (error) {
      console.error('Download chart error:', error);
      toast({
        variant: 'destructive',
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL ? 'فشل في تحميل الصورة' : 'Failed to download image',
      });
    }
  };

  const handleExport = async () => {
    if (!summary || !allCourses.length) {
      toast({
        variant: 'destructive',
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL ? 'لا توجد بيانات للتصدير' : 'No data to export',
      });
      return;
    }

    setIsExporting(true);
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name, email')
        .eq('user_id', user?.id)
        .single();

      const { data: studentData } = await supabase
        .from('students')
        .select('student_id, department, year_level')
        .eq('user_id', user?.id)
        .single();

      const exportData = {
        student: {
          name: profile?.full_name || 'Unknown',
          studentId: studentData?.student_id || 'N/A',
          department: studentData?.department || summary.major || 'N/A',
          yearLevel: studentData?.year_level || 1,
          gpa: summary.cumulativeGPA,
          totalCredits: summary.totalCompletedHours,
          email: profile?.email || 'N/A',
        },
        summary: {
          cumulativeGPA: summary.cumulativeGPA,
          totalCompletedHours: summary.totalCompletedHours,
          remainingHours: summary.remainingHours,
          passedCourses: summary.passedCourses,
          failedCourses: summary.failedCourses,
          progressPercentage: summary.progressPercentage,
        },
        semesters: summary.semesters.map((s, index) => ({
          academicYear: s.academic_year,
          semester: s.semester,
          semesterGPA: s.semesterGPA,
          earnedCredits: s.earnedCredits,
          courseCount: s.courses.length,
          lastModified: new Date().toISOString().split('T')[0],
        })),
        courses: allCourses.map(c => ({
          courseCode: c.course_code,
          courseName: c.course_name,
          credits: c.credits,
          finalGrade: c.final_grade,
          letterGrade: c.letter_grade,
          academicYear: c.academic_year,
          semester: c.semester,
          lastModified: new Date().toISOString().split('T')[0],
        })),
        gradeDistribution: gradeDistribution.map(g => ({
          grade: g.grade,
          count: g.count,
        })),
      };

      exportAnalyticsReport(exportData);

      toast({
        title: isRTL ? 'تم التصدير بنجاح' : 'Export Successful',
        description: isRTL ? 'تم تحميل التقرير' : 'Report downloaded successfully',
      });
    } catch (error) {
      console.error('Export error:', error);
      toast({
        variant: 'destructive',
        title: isRTL ? 'خطأ في التصدير' : 'Export Error',
        description: isRTL ? 'فشل في تصدير التقرير' : 'Failed to export report',
      });
    } finally {
      setIsExporting(false);
    }
  };

  const texts = {
    title: isRTL ? 'التحليلات الأكاديمية' : 'Academic Analytics',
    subtitle: isRTL ? 'تتبع أداءك الأكاديمي بالتفصيل' : 'Track your academic performance in detail',
    overview: isRTL ? 'نظرة عامة' : 'Overview',
    performance: isRTL ? 'الأداء' : 'Performance',
    trends: isRTL ? 'الاتجاهات' : 'Trends',
    aiAnalysis: isRTL ? 'تحليل الذكاء الاصطناعي' : 'AI Analysis',
    currentGpa: isRTL ? 'المعدل الحالي' : 'Current GPA',
    totalCredits: isRTL ? 'الساعات المنجزة' : 'Earned Credits',
    coursesCompleted: isRTL ? 'المقررات الناجحة' : 'Passed Courses',
    remaining: isRTL ? 'المتبقي للتخرج' : 'Remaining',
    gpaHistory: isRTL ? 'تاريخ المعدل' : 'GPA History',
    gradeDistribution: isRTL ? 'توزيع الدرجات' : 'Grade Distribution',
    coursePerformance: isRTL ? 'أداء المقررات' : 'Course Performance',
    download: isRTL ? 'تحميل التقرير' : 'Download Report',
    noData: isRTL ? 'لا توجد بيانات أكاديمية' : 'No academic data available',
    analyze: isRTL ? 'تحليل' : 'Analyze',
    refreshing: isRTL ? 'جاري التحديث...' : 'Refreshing...',
    allSemesters: isRTL ? 'جميع الفصول الدراسية' : 'All Academic Semesters',
    expandTable: isRTL ? 'عرض جميع المقررات' : 'Show All Courses',
    collapseTable: isRTL ? 'إخفاء المقررات' : 'Hide Courses',
  };

  const stats = [
    { 
      label: texts.currentGpa, 
      value: summary?.cumulativeGPA?.toFixed(2) || '0.00', 
      change: summary?.cumulativeGPA && summary.cumulativeGPA >= 2.0 ? '+' : '', 
      trend: summary?.cumulativeGPA && summary.cumulativeGPA >= 2.0 ? 'up' : 'down', 
      icon: GraduationCap,
      color: 'from-emerald-500 to-green-600'
    },
    { 
      label: texts.totalCredits, 
      value: summary?.totalCompletedHours?.toString() || '0', 
      subtext: `/ ${summary?.requiredHours || 180}`,
      trend: 'up', 
      icon: BookOpen,
      color: 'from-blue-500 to-cyan-600'
    },
    { 
      label: texts.coursesCompleted, 
      value: summary?.passedCourses?.toString() || '0', 
      subtext: '',
      trend: 'up', 
      icon: Award,
      color: 'from-purple-500 to-pink-600'
    },
    { 
      label: texts.remaining, 
      value: summary?.remainingHours?.toString() || (summary?.requiredHours || 180).toString(), 
      subtext: isRTL ? 'ساعة' : 'hrs',
      trend: 'neutral', 
      icon: Target,
      color: 'from-amber-500 to-orange-600'
    },
  ];

  // Chart colors based on theme
  const chartTextColor = isDark ? '#e5e7eb' : '#1f2937';
  const chartGridColor = isDark ? '#374151' : '#e5e7eb';
  const chartPrimaryColor = isDark ? '#60a5fa' : '#3b82f6';

  if (isLoading) {
    return (
      <MainLayout>
        <div className="p-4 md:p-6 space-y-6">
          <Skeleton className="h-32 w-full rounded-xl" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-24 rounded-xl" />)}
          </div>
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      </MainLayout>
    );
  }

  if (!hasAcademicRecord) {
    return (
      <MainLayout>
        <div className="p-4 md:p-6">
          <CardGlass className="p-12 text-center">
            <AlertTriangle className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold mb-2">{texts.noData}</h2>
            <p className="text-muted-foreground">
              {isRTL ? 'يرجى رفع سجلاتك الأكاديمية أولاً' : 'Please upload your academic records first'}
            </p>
          </CardGlass>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="relative min-h-screen">
        <AnimatedBackground />
        <div className="absolute inset-0">
          <ParticlesBackground particleCount={40} />
        </div>
        
        <div className="relative z-10 p-4 md:p-6 space-y-6">
          {/* Beautiful Header */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative overflow-hidden rounded-3xl border border-border/50 bg-card/95 backdrop-blur-xl p-6 md:p-8 shadow-2xl"
          >
            <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-primary/10 via-transparent to-secondary/10 pointer-events-none" />
            
            <motion.div
              className="absolute -top-20 -right-20 w-40 h-40 rounded-full bg-primary/20 blur-3xl"
              animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.5, 0.3] }}
              transition={{ duration: 4, repeat: Infinity }}
            />
            <motion.div
              className="absolute -bottom-20 -left-20 w-40 h-40 rounded-full bg-secondary/20 blur-3xl"
              animate={{ scale: [1.2, 1, 1.2], opacity: [0.3, 0.5, 0.3] }}
              transition={{ duration: 4, repeat: Infinity, delay: 2 }}
            />
            
            <div className="relative z-10">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                <div className="flex items-center gap-3">
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                    className="p-3 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 text-white shadow-lg"
                  >
                    <BarChart3 className="h-6 w-6" />
                  </motion.div>
                  <div>
                    <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-blue-500 to-purple-600 bg-clip-text text-transparent">
                      {texts.title}
                    </h1>
                    <div className="flex items-center gap-3 mt-1">
                      <p className="text-muted-foreground">{texts.subtitle}</p>
                      {yearLevel && (
                        <Badge variant="secondary" className="bg-blue-500/10 text-blue-600 dark:text-blue-400">
                          {isRTL ? `السنة ${yearLevel}` : `Year ${yearLevel}`}
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Button 
                    variant="outline" 
                    className="gap-2"
                    onClick={handleExport}
                    disabled={isExporting}
                  >
                    {isExporting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    {texts.download}
                  </Button>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {stats.map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.1 }}
              >
                <CardGlass className="hover:shadow-lg transition-all border border-border/50">
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className={`p-2 rounded-lg bg-gradient-to-br ${stat.color} text-white shadow-lg`}>
                        <stat.icon className="h-4 w-4" />
                      </div>
                      <div className={`flex items-center gap-1 text-xs font-medium ${
                        stat.trend === 'up' ? 'text-emerald-500' : stat.trend === 'down' ? 'text-red-500' : 'text-muted-foreground'
                      }`}>
                        {stat.trend === 'up' ? <TrendingUp className="h-3 w-3" /> : stat.trend === 'down' ? <TrendingDown className="h-3 w-3" /> : null}
                        {stat.change}
                      </div>
                    </div>
                    <p className="text-2xl font-bold mt-3">{stat.value}{stat.subtext && <span className="text-sm text-muted-foreground ml-1">{stat.subtext}</span>}</p>
                    <p className="text-xs text-muted-foreground">{stat.label}</p>
                  </CardContent>
                </CardGlass>
              </motion.div>
            ))}
          </div>

          <Tabs defaultValue="overview" className="space-y-6">
            <TabsList className="bg-muted/50 backdrop-blur-sm border border-border/50">
              <TabsTrigger value="overview" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-purple-600 data-[state=active]:text-white">
                <PieChart className="h-4 w-4 mr-2" />
                {texts.overview}
              </TabsTrigger>
              <TabsTrigger value="performance" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-purple-600 data-[state=active]:text-white">
                <Activity className="h-4 w-4 mr-2" />
                {texts.performance}
              </TabsTrigger>
              <TabsTrigger value="trends" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-purple-600 data-[state=active]:text-white">
                <TrendingUp className="h-4 w-4 mr-2" />
                {texts.trends}
              </TabsTrigger>
              <TabsTrigger value="ai" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-blue-500 data-[state=active]:to-purple-600 data-[state=active]:text-white">
                <Brain className="h-4 w-4 mr-2" />
                {texts.aiAnalysis}
              </TabsTrigger>
            </TabsList>

            {/* Overview Tab */}
            <TabsContent value="overview" className="space-y-4">
              <div className="grid grid-cols-1 gap-4">

                {/* Grade Distribution */}
                <CardGlass className="border border-border/50">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <PieChart className="h-4 w-4 text-primary" />
                      {texts.gradeDistribution}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {isRTL ? 'توزيع الدرجات حسب نظام الجامعة السورية الخاصة' : 'Grade distribution according to Syrian Private University scale'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[250px] flex items-center justify-center">
                      <ResponsiveContainer width="100%" height="100%">
                        <RechartsPie>
                          <Pie
                            data={gradeDistribution}
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={90}
                            paddingAngle={2}
                            dataKey="count"
                            label={({ grade, count, percent }) => {
                              return `${grade}\n${count} (${(percent * 100).toFixed(0)}%)`;
                            }}
                            labelLine={false}
                          >
                            {gradeDistribution.map((entry, index) => (
                              <Cell 
                                key={`cell-${index}`} 
                                fill={entry.color}
                                stroke={isDark ? '#1f2937' : '#ffffff'}
                                strokeWidth={1.5}
                              />
                            ))}
                          </Pie>
                          <Tooltip 
                            contentStyle={{ 
                              backgroundColor: isDark ? '#1f2937' : '#ffffff',
                              border: `1px solid ${chartPrimaryColor}`,
                              color: chartTextColor,
                              borderRadius: '8px',
                              padding: '8px',
                              boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
                              fontWeight: 500,
                              fontSize: '11px'
                            }}
                            formatter={(value: number, name: string, props: any) => {
                              return [
                                `${props.payload.grade}: ${value} ${isRTL ? 'مقرر' : 'courses'} (${((value / allCourses.filter(c => !c.isEquivalent).length) * 100).toFixed(1)}%)`,
                                isRTL ? 'العدد' : 'Count'
                              ];
                            }}
                          />
                        </RechartsPie>
                      </ResponsiveContainer>
                    </div>
                    <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 mt-4">
                      {gradeDistribution.map(item => (
                        <motion.div
                          key={item.grade}
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ delay: gradeDistribution.indexOf(item) * 0.05 }}
                        >
                          <Badge 
                            variant="outline" 
                            className="gap-1.5 px-2 py-1.5 w-full justify-center border-2 hover:scale-105 transition-transform text-xs"
                            style={{ borderColor: item.color }}
                          >
                            <div 
                              className="w-3 h-3 rounded-full shadow-lg" 
                              style={{ backgroundColor: item.color }}
                            />
                            <div className="flex flex-col items-center">
                              <span className="text-xs font-bold">{item.grade}</span>
                              <span className="text-[10px] font-semibold text-muted-foreground">{item.count}</span>
                            </div>
                          </Badge>
                        </motion.div>
                      ))}
                    </div>
                  </CardContent>
                </CardGlass>
              </div>
            </TabsContent>

            {/* Performance Tab */}
            <TabsContent value="performance" className="space-y-6">
              <div className="grid grid-cols-1 gap-6">
                {/* Expandable Course Table */}
                <CardGlass className="border border-border/50">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <BookOpen className="h-5 w-5 text-primary" />
                          {texts.coursePerformance}
                        </CardTitle>
                        <CardDescription>{isRTL ? 'جميع الفصول الدراسية' : 'All Academic Semesters'}</CardDescription>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setExpandedTable(!expandedTable)}
                        className="gap-2"
                      >
                        {expandedTable ? (
                          <>
                            <ChevronUp className="h-4 w-4" />
                            {texts.collapseTable}
                          </>
                        ) : (
                          <>
                            <ChevronDown className="h-4 w-4" />
                            {texts.expandTable}
                          </>
                        )}
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <AnimatePresence>
                      {expandedTable && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.3 }}
                        >
                          <div className="overflow-x-auto">
                            <Table>
                              <TableHeader>
                                <TableRow>
                                  <TableHead className={isRTL ? 'text-right' : 'text-left'}>
                                    {isRTL ? 'رمز المقرر' : 'Course Code'}
                                  </TableHead>
                                  <TableHead className={isRTL ? 'text-right' : 'text-left'}>
                                    {isRTL ? 'اسم المقرر' : 'Course Name'}
                                  </TableHead>
                                  <TableHead className="text-center">
                                    {isRTL ? 'الساعات' : 'Credits'}
                                  </TableHead>
                                  <TableHead className="text-center">
                                    {isRTL ? 'العلامة الرقمية' : 'Numeric Grade'}
                                  </TableHead>
                                  <TableHead className="text-center">
                                    {isRTL ? 'الدرجة' : 'Letter Grade'}
                                  </TableHead>
                                  <TableHead className="text-center">
                                    {isRTL ? 'معادلة' : 'Equivalent'}
                                  </TableHead>
                                  <TableHead className={isRTL ? 'text-right' : 'text-left'}>
                                    {isRTL ? 'الفصل' : 'Semester'}
                                  </TableHead>
                                </TableRow>
                              </TableHeader>
                              <TableBody>
                                {allSemestersCourses.length > 0 ? (
                                  allSemestersCourses.map((course, index) => (
                                    <TableRow key={`${course.course_code}-${index}`} className="hover:bg-muted/50">
                                      <TableCell className={`font-mono font-medium ${isRTL ? 'text-right' : 'text-left'}`}>
                                        {course.course_code}
                                      </TableCell>
                                      <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                                        {course.course_name}
                                      </TableCell>
                                      <TableCell className="text-center">
                                        {course.credits}
                                      </TableCell>
                                      <TableCell className="text-center font-semibold">
                                        {course.final_grade !== null ? course.final_grade.toFixed(1) : 'N/A'}
                                      </TableCell>
                                      <TableCell className="text-center">
                                        <Badge className={getGradeColor(course.letter_grade, isDark)}>
                                          {course.letter_grade || 'N/A'}
                                        </Badge>
                                      </TableCell>
                                      <TableCell className="text-center">
                                        {course.isEquivalent ? (
                                          <Badge variant="outline" className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20">
                                            {isRTL ? 'نعم' : 'Yes'}
                                          </Badge>
                                        ) : (
                                          <Badge variant="outline" className="text-muted-foreground">
                                            {isRTL ? 'لا' : 'No'}
                                          </Badge>
                                        )}
                                      </TableCell>
                                      <TableCell className={`text-sm ${isRTL ? 'text-right' : 'text-left'}`}>
                                        {course.academic_year} - {course.semester}
                                      </TableCell>
                                    </TableRow>
                                  ))
                                ) : (
                                  <TableRow>
                                    <TableCell colSpan={7} className="text-center text-muted-foreground">
                                      {isRTL ? 'لا توجد مقررات' : 'No courses found'}
                                    </TableCell>
                                  </TableRow>
                                )}
                              </TableBody>
                            </Table>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </CardContent>
                </CardGlass>

                {/* Credits Breakdown */}
                <CardGlass className="border border-border/50">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Zap className="h-5 w-5 text-primary" />
                      {isRTL ? 'توزيع الساعات' : 'Credits Breakdown'}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-sm font-medium">{isRTL ? 'ساعات صالحة' : 'Valid Credits'}</span>
                        <Badge variant="default">{summary?.totalCompletedHours || 0}</Badge>
                      </div>
                      <Progress value={(summary?.totalCompletedHours || 0) / (summary?.requiredHours || 180) * 100} className="h-2" />
                      
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-muted-foreground">{isRTL ? 'المطلوب للتخرج' : 'Required for Graduation'}</span>
                        <Badge variant="outline">{summary?.requiredHours || 180}</Badge>
                      </div>
                      
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-amber-600 font-medium">{isRTL ? 'المتبقي' : 'Remaining'}</span>
                        <Badge variant="outline" className="bg-amber-500/10 text-amber-600">
                          {summary?.remainingHours || (summary?.requiredHours || 180)}
                        </Badge>
                      </div>
                    </div>
                    
                    <div className="pt-4 border-t">
                      <div className="flex justify-between items-center">
                        <span className="font-medium">{isRTL ? 'نسبة الإنجاز' : 'Completion'}</span>
                        <span className="text-xl font-bold text-primary">
                          {summary?.progressPercentage?.toFixed(1) || 0}%
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </CardGlass>
              </div>
            </TabsContent>

            {/* Trends Tab */}
            <TabsContent value="trends" className="space-y-6">
              <CardGlass className="border border-border/50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-primary" />
                    {isRTL ? 'تطور المعدل عبر الفصول' : 'GPA Progress Over Semesters'}
                  </CardTitle>
                  <CardDescription>
                    {isRTL ? 'مقارنة مفصلة للأداء عبر الفصول الدراسية' : 'Detailed performance comparison across semesters'}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {gpaHistory.length > 0 ? (
                    <div className="h-[350px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={gpaHistory} margin={{ top: 10, right: 20, left: 10, bottom: 120 }}>
                          <defs>
                            <linearGradient id="lineGradient" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor={chartPrimaryColor} stopOpacity={0.3}/>
                              <stop offset="95%" stopColor={chartPrimaryColor} stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} opacity={0.2} />
                          <XAxis 
                            dataKey="semester" 
                            tick={{ 
                              fontSize: 11, 
                              fill: isDark ? '#f3f4f6' : '#1f2937',
                              fontWeight: 600,
                              fontFamily: 'system-ui, -apple-system, sans-serif',
                              width: 80,
                              textAnchor: 'middle'
                            }}
                            angle={-60}
                            textAnchor="end"
                            height={140}
                            interval={0}
                            stroke={isDark ? '#6b7280' : '#9ca3af'}
                            strokeWidth={1.5}
                            tickLine={{ stroke: isDark ? '#6b7280' : '#9ca3af', strokeWidth: 1.5 }}
                            axisLine={{ stroke: isDark ? '#6b7280' : '#9ca3af', strokeWidth: 1.5 }}
                            tickFormatter={(value) => {
                              // Shorten the label dynamically based on length
                              if (value.length > 25) {
                                const parts = value.split(' - ');
                                if (parts.length >= 2) {
                                  const yearPart = parts[0];
                                  const semPart = parts[1];
                                  const yearMatch = yearPart.match(/(\d{4}\/\d{4})/);
                                  const semMatch = yearPart.match(/\.(\d+)/);
                                  if (yearMatch && semMatch) {
                                    return `${yearMatch[1]}\n${semPart}`;
                                  }
                                  return `${yearPart.substring(0, 15)}...\n${semPart}`;
                                }
                                return value.length > 30 ? value.substring(0, 30) + '...' : value;
                              }
                              const parts = value.split(' - ');
                              if (parts.length >= 2 && parts[0].length > 15) {
                                return `${parts[0]}\n${parts[1]}`;
                              }
                              return value;
                            }}
                          />
                          <YAxis 
                            domain={[0, 4]} 
                            tick={{ 
                              fontSize: 13, 
                              fill: isDark ? '#f3f4f6' : '#1f2937',
                              fontWeight: 600
                            }}
                            stroke={isDark ? '#6b7280' : '#9ca3af'}
                            strokeWidth={1.5}
                            tickLine={{ stroke: isDark ? '#6b7280' : '#9ca3af', strokeWidth: 1.5 }}
                            axisLine={{ stroke: isDark ? '#6b7280' : '#9ca3af', strokeWidth: 1.5 }}
                          />
                          <Tooltip 
                            contentStyle={{ 
                              backgroundColor: isDark ? '#1f2937' : '#ffffff',
                              border: `2px solid ${chartPrimaryColor}`,
                              color: chartTextColor,
                              borderRadius: '12px',
                              padding: '12px',
                              boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
                              fontWeight: 500
                            }}
                            labelStyle={{ 
                              color: chartTextColor,
                              fontWeight: 600,
                              marginBottom: '8px',
                              fontSize: '14px'
                            }}
                          />
                          <Line 
                            type="monotone" 
                            dataKey="gpa" 
                            stroke={chartPrimaryColor} 
                            strokeWidth={3}
                            dot={{ 
                              fill: chartPrimaryColor, 
                              r: 6, 
                              strokeWidth: 2, 
                              stroke: isDark ? '#1f2937' : '#ffffff' 
                            }}
                            activeDot={{ 
                              r: 8, 
                              strokeWidth: 3, 
                              stroke: chartPrimaryColor,
                              fill: isDark ? '#ffffff' : '#1f2937'
                            }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="h-[350px] flex items-center justify-center text-muted-foreground">
                      {isRTL ? 'لا توجد بيانات كافية' : 'Not enough data'}
                    </div>
                  )}
                </CardContent>
              </CardGlass>
            </TabsContent>

            {/* AI Analysis Tab */}
            <TabsContent value="ai" className="space-y-6">
              {/* Header with Stats */}
              {aiAnalysis && (
                <motion.div 
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500/10 via-purple-500/10 to-pink-500/10 p-6 md:p-8 border border-blue-500/20"
                >
                  <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-blue-500/20 to-transparent rounded-full blur-3xl" />
                  <div className="absolute bottom-0 left-0 w-64 h-64 bg-gradient-to-tr from-purple-500/20 to-transparent rounded-full blur-3xl" />
                  
                  <div className="relative" dir={isRTL ? 'rtl' : 'ltr'}>
                    <div className={`flex items-center gap-4 mb-6 ${isRTL ? 'flex-row-reverse' : ''}`}>
                      <motion.div 
                        className="p-4 rounded-2xl bg-gradient-to-br from-blue-500 to-purple-600 text-white shadow-lg shadow-blue-500/30"
                        animate={{ scale: [1, 1.05, 1] }}
                        transition={{ duration: 2, repeat: Infinity }}
                      >
                        <Brain className="h-8 w-8" />
                      </motion.div>
                      <div className={isRTL ? 'text-right' : 'text-left'}>
                        <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-blue-500 via-purple-500 to-pink-600 bg-clip-text text-transparent">
                          {texts.aiAnalysis}
                        </h1>
                        <p className="text-muted-foreground mt-1">
                          {isRTL ? 'تحليل شامل للأداء الأكاديمي باستخدام الذكاء الاصطناعي' : 'Comprehensive academic performance analysis using AI'}
                        </p>
                      </div>
                    </div>
                    
                    {/* Stats Overview */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
                      <motion.div 
                        whileHover={{ scale: 1.02 }}
                        className="bg-background/60 backdrop-blur-xl rounded-xl p-4 border border-white/10 shadow-lg"
                        dir={isRTL ? 'rtl' : 'ltr'}
                      >
                        <div className={`flex items-center gap-2 text-xs text-muted-foreground mb-1 ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <GraduationCap className="h-3 w-3 text-blue-500" />
                          {isRTL ? 'المعدل التراكمي' : 'Cumulative GPA'}
                        </div>
                        <div className={`text-2xl font-bold ${isRTL ? 'text-right' : 'text-left'}`}>
                          {summary?.cumulativeGPA?.toFixed(2) || '0.00'}
                          <span className="text-sm text-muted-foreground">/4.00</span>
                        </div>
                      </motion.div>
                      
                      <motion.div 
                        whileHover={{ scale: 1.02 }}
                        className="bg-background/60 backdrop-blur-xl rounded-xl p-4 border border-white/10 shadow-lg"
                        dir={isRTL ? 'rtl' : 'ltr'}
                      >
                        <div className={`flex items-center gap-2 text-xs text-muted-foreground mb-1 ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <TrendingUp className="h-3 w-3 text-emerald-500" />
                          {isRTL ? 'الاتجاه' : 'Trend'}
                        </div>
                        <div className={`text-xl font-bold ${
                          aiAnalysis.semesterTrend === 'improving' ? 'text-emerald-500' : 
                          aiAnalysis.semesterTrend === 'declining' ? 'text-red-500' : 'text-yellow-500'
                        } ${isRTL ? 'text-right' : 'text-left'}`}>
                          {aiAnalysis.semesterTrend === 'improving' ? (isRTL ? 'تحسن' : 'Improving') : 
                           aiAnalysis.semesterTrend === 'declining' ? (isRTL ? 'تراجع' : 'Declining') : 
                           (isRTL ? 'مستقر' : 'Stable')}
                        </div>
                      </motion.div>
                      
                      <motion.div 
                        whileHover={{ scale: 1.02 }}
                        className="bg-background/60 backdrop-blur-xl rounded-xl p-4 border border-white/10 shadow-lg"
                        dir={isRTL ? 'rtl' : 'ltr'}
                      >
                        <div className={`flex items-center gap-2 text-xs text-muted-foreground mb-1 ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Calendar className="h-3 w-3 text-purple-500" />
                          {isRTL ? 'الفصول المكتملة' : 'Semesters'}
                        </div>
                        <div className={`text-2xl font-bold ${isRTL ? 'text-right' : 'text-left'}`}>
                          {summary?.semesters?.length || 0}
                        </div>
                      </motion.div>
                      
                      <motion.div 
                        whileHover={{ scale: 1.02 }}
                        className="bg-background/60 backdrop-blur-xl rounded-xl p-4 border border-white/10 shadow-lg"
                        dir={isRTL ? 'rtl' : 'ltr'}
                      >
                        <div className={`flex items-center gap-2 text-xs text-muted-foreground mb-1 ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <BookOpen className="h-3 w-3 text-pink-500" />
                          {isRTL ? 'المقررات' : 'Courses'}
                        </div>
                        <div className={`text-2xl font-bold ${isRTL ? 'text-right' : 'text-left'}`}>
                          {summary?.passedCourses || 0}
                        </div>
                      </motion.div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Main Analysis Card */}
              <CardGlass className="border border-border/50">
                <CardHeader>
                  <div className="flex items-center justify-between flex-wrap gap-4">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <Brain className="h-5 w-5 text-primary" />
                        {texts.aiAnalysis}
                      </CardTitle>
                      <CardDescription>
                        {isRTL ? 'تحليل شامل للأداء الأكاديمي باستخدام الذكاء الاصطناعي - الاتجاهات حسب الفصل الحالي والماضي' : 'Comprehensive academic performance analysis using AI - Trends based on current and previous semesters'}
                      </CardDescription>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={fetchAIAnalysis}
                      disabled={isAnalyzing}
                      className="gap-2"
                    >
                      {isAnalyzing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                      {isAnalyzing ? texts.refreshing : texts.analyze}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {isAnalyzing ? (
                    <div className="flex items-center justify-center h-64">
                      <div className="text-center">
                        <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
                        <p className="text-muted-foreground">{isRTL ? 'جاري التحليل...' : 'Analyzing...'}</p>
                      </div>
                    </div>
                  ) : aiAnalysis ? (
                    <div className={`space-y-6 ${isRTL ? 'text-right' : 'text-left'}`} dir={isRTL ? 'rtl' : 'ltr'}>
                      {/* Academic Score with Breakdown */}
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="relative p-6 rounded-xl bg-gradient-to-br from-blue-500/5 via-purple-500/5 to-pink-500/5 border-2 border-blue-500/20 shadow-xl overflow-hidden"
                      >
                        <div className={`absolute top-0 ${isRTL ? 'left-0' : 'right-0'} w-96 h-96 bg-blue-500/5 rounded-full blur-3xl`} />
                        <div className={`absolute bottom-0 ${isRTL ? 'right-0' : 'left-0'} w-64 h-64 bg-purple-500/5 rounded-full blur-3xl`} />
                        
                        <div className={`relative flex items-center gap-6 ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <div className="relative flex-shrink-0">
                            <svg className="w-32 h-32 transform -rotate-90">
                              <circle
                                cx="64"
                                cy="64"
                                r="56"
                                stroke="currentColor"
                                strokeWidth="12"
                                fill="none"
                                className="text-muted/20"
                              />
                              <motion.circle
                                cx="64"
                                cy="64"
                                r="56"
                                stroke="url(#gradient-academic-main)"
                                strokeWidth="12"
                                fill="none"
                                strokeLinecap="round"
                                initial={{ strokeDasharray: "0 352" }}
                                animate={{ strokeDasharray: `${((summary?.cumulativeGPA || 0) / 4) * 352} 352` }}
                                transition={{ duration: 1, ease: "easeOut" }}
                              />
                              <defs>
                                <linearGradient id="gradient-academic-main" x1="0%" y1="0%" x2="100%" y2="0%">
                                  <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.7" />
                                  <stop offset="100%" stopColor="#a855f7" stopOpacity="0.7" />
                                </linearGradient>
                              </defs>
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                              <span className="text-3xl font-bold text-blue-600 dark:text-blue-400">
                                {summary?.cumulativeGPA?.toFixed(2) || '0.00'}
                              </span>
                              <span className="text-xs text-muted-foreground">{isRTL ? 'المعدل' : 'GPA'}</span>
                            </div>
                          </div>
                          
                          <div className={`flex-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                            <h4 className={`text-xl font-bold mb-4 text-blue-600 dark:text-blue-400 ${isRTL ? 'text-right' : 'text-left'}`}>
                              {isRTL ? 'نقاط الأداء الأكاديمي' : 'Academic Performance Score'}
                            </h4>
                            <div className="space-y-3">
                              <div className={`flex items-center justify-between text-sm ${isRTL ? 'flex-row-reverse' : ''}`}>
                                <span className="text-muted-foreground font-medium">{isRTL ? 'المعدل التراكمي' : 'Cumulative GPA'}</span>
                                <div className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                                  <Progress value={((summary?.cumulativeGPA || 0) / 4) * 100} className="h-2 w-32" />
                                  <span className="text-xs font-bold text-primary w-12">
                                    {((summary?.cumulativeGPA || 0) / 4 * 100).toFixed(0)}%
                                  </span>
                                </div>
                              </div>
                              <div className={`flex items-center justify-between text-sm ${isRTL ? 'flex-row-reverse' : ''}`}>
                                <span className="text-muted-foreground font-medium">{isRTL ? 'نسبة الإنجاز' : 'Progress'}</span>
                                <div className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                                  <Progress value={summary?.progressPercentage || 0} className="h-2 w-32" />
                                  <span className="text-xs font-bold text-primary w-12">
                                    {(summary?.progressPercentage || 0).toFixed(0)}%
                                  </span>
                                </div>
                              </div>
                              <div className={`flex items-center justify-between text-sm ${isRTL ? 'flex-row-reverse' : ''}`}>
                                <span className="text-muted-foreground font-medium">{isRTL ? 'نسبة النجاح' : 'Pass Rate'}</span>
                                <div className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                                  <Progress 
                                    value={summary && summary.passedCourses + summary.failedCourses > 0 
                                      ? (summary.passedCourses / (summary.passedCourses + summary.failedCourses)) * 100 
                                      : 0} 
                                    className="h-2 w-32" 
                                  />
                                  <span className="text-xs font-bold text-primary w-12">
                                    {summary && summary.passedCourses + summary.failedCourses > 0
                                      ? ((summary.passedCourses / (summary.passedCourses + summary.failedCourses)) * 100).toFixed(0)
                                      : 0}%
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </motion.div>

                      {/* Overall Trend */}
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className="p-6 rounded-xl bg-gradient-to-br from-primary/10 to-secondary/10 border border-primary/20 shadow-lg"
                      >
                        <h3 className={`font-semibold mb-3 flex items-center gap-2 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                          <TrendingUp className="h-5 w-5 text-primary" />
                          {isRTL ? 'الاتجاه العام' : 'Overall Trend'}
                        </h3>
                        <p className="text-sm leading-relaxed">{aiAnalysis.overallTrend}</p>
                        {aiAnalysis.currentSemesterGPA !== undefined && aiAnalysis.previousSemesterGPA !== undefined && (
                          <div className={`mt-4 p-3 rounded-lg bg-background/50 ${isRTL ? 'text-right' : 'text-left'}`}>
                            <div className="grid grid-cols-2 gap-4 text-sm">
                              <div>
                                <span className="text-muted-foreground">{isRTL ? 'الفصل الحالي:' : 'Current Semester:'}</span>
                                <span className={`ml-2 font-bold ${aiAnalysis.currentSemesterGPA >= aiAnalysis.previousSemesterGPA ? 'text-emerald-500' : 'text-red-500'}`}>
                                  {aiAnalysis.currentSemesterGPA.toFixed(2)}
                                </span>
                              </div>
                              <div>
                                <span className="text-muted-foreground">{isRTL ? 'الفصل السابق:' : 'Previous Semester:'}</span>
                                <span className="ml-2 font-bold">{aiAnalysis.previousSemesterGPA.toFixed(2)}</span>
                              </div>
                            </div>
                          </div>
                        )}
                      </motion.div>

                      {/* Course Analysis Section */}
                      {(() => {
                        // Filter valid courses (exclude equivalency and withdrawn)
                        const validCourses = allCourses.filter(c => {
                          const letterGrade = c.letter_grade;
                          const finalGrade = c.final_grade;
                          // Exclude P (equivalency), W (withdrawn), and 60 (P equivalent)
                          if (letterGrade === 'P' || letterGrade === 'W' || finalGrade === 60) return false;
                          return finalGrade !== null && finalGrade >= 0;
                        });

                        // Sort by grade: best first, worst last
                        const sortedByGrade = [...validCourses].sort((a, b) => {
                          const gradeA = a.final_grade ?? 0;
                          const gradeB = b.final_grade ?? 0;
                          return gradeB - gradeA;
                        });

                        // Get top 3 best courses
                        const bestCourses = sortedByGrade.slice(0, 3);
                        
                        // Get bottom 3 worst courses (but only if they need improvement - grade < 75)
                        const worstCourses = sortedByGrade
                          .filter(c => (c.final_grade ?? 0) < 75)
                          .slice(-3)
                          .reverse(); // Reverse to show worst first

                        if (bestCourses.length === 0 && worstCourses.length === 0) return null;

                        return (
                          <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.15 }}
                            className="space-y-4"
                          >
                            <h3 className={`text-lg font-bold mb-4 flex items-center gap-2 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                              <BookOpen className="h-5 w-5 text-primary" />
                              {isRTL ? 'تحليل المقررات' : 'Course Analysis'}
                            </h3>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              {/* Worst Courses - Need Improvement */}
                              {worstCourses.length > 0 && (
                                <motion.div
                                  initial={{ opacity: 0, x: isRTL ? 20 : -20 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: 0.2 }}
                                  className="p-4 rounded-xl bg-gradient-to-br from-amber-500/10 to-orange-500/10 border border-amber-500/20 shadow-lg"
                                >
                                  <h4 className={`font-semibold mb-3 flex items-center gap-2 text-amber-600 dark:text-amber-400 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                                    <AlertTriangle className="h-4 w-4" />
                                    {isRTL ? 'مقررات تحتاج تحسين' : 'Courses Needing Improvement'}
                                  </h4>
                                  <div className="space-y-2">
                                    {worstCourses.map((course, i) => (
                                      <div
                                        key={`${course.course_code}-${i}`}
                                        className={`p-3 rounded-lg bg-background/50 ${isRTL ? 'text-right' : 'text-left'}`}
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <div className="flex-1">
                                            <p className="font-medium text-sm">{course.course_name}</p>
                                            <p className="text-xs text-muted-foreground mt-0.5">{course.course_code}</p>
                                          </div>
                                          <div className="flex items-center gap-2">
                                            <span className={`text-lg font-bold ${
                                              (course.final_grade ?? 0) >= 70 ? 'text-yellow-600' :
                                              (course.final_grade ?? 0) >= 60 ? 'text-orange-600' :
                                              'text-red-600'
                                            }`}>
                                              {course.final_grade?.toFixed(0) || 'N/A'}
                                            </span>
                                          </div>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </motion.div>
                              )}

                              {/* Best Courses */}
                              {bestCourses.length > 0 && (
                                <motion.div
                                  initial={{ opacity: 0, x: isRTL ? -20 : 20 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: 0.25 }}
                                  className="p-4 rounded-xl bg-gradient-to-br from-emerald-500/10 to-green-500/10 border border-emerald-500/20 shadow-lg"
                                >
                                  <h4 className={`font-semibold mb-3 flex items-center gap-2 text-emerald-600 dark:text-emerald-400 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                                    <Award className="h-4 w-4" />
                                    {isRTL ? 'أفضل المقررات' : 'Best Courses'}
                                  </h4>
                                  <div className="space-y-2">
                                    {bestCourses.map((course, i) => (
                                      <div
                                        key={`${course.course_code}-${i}`}
                                        className={`p-3 rounded-lg bg-background/50 ${isRTL ? 'text-right' : 'text-left'}`}
                                      >
                                        <div className="flex items-center justify-between gap-2">
                                          <div className="flex-1">
                                            <p className="font-medium text-sm">{course.course_name}</p>
                                            <p className="text-xs text-muted-foreground mt-0.5">{course.course_code}</p>
                                          </div>
                                          <div className="flex items-center gap-2">
                                            <span className={`text-lg font-bold ${
                                              (course.final_grade ?? 0) >= 95 ? 'text-emerald-600' :
                                              (course.final_grade ?? 0) >= 90 ? 'text-green-600' :
                                              'text-lime-600'
                                            }`}>
                                              {course.final_grade?.toFixed(0) || 'N/A'}
                                            </span>
                                          </div>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </motion.div>
                              )}
                            </div>
                          </motion.div>
                        );
                      })()}

                      {/* Charts Section */}
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Radar Chart */}
                        {gpaHistory.length > 0 && (
                          <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.2 }}
                            className="p-6 rounded-xl bg-card/90 backdrop-blur-xl border border-border/50 shadow-lg"
                          >
                            <h3 className={`font-semibold mb-4 flex items-center gap-2 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                              <Activity className="h-5 w-5 text-primary" />
                              {isRTL ? 'تحليل الأداء' : 'Performance Analysis'}
                            </h3>
                            <ResponsiveContainer width="100%" height={250}>
                              <RadarChart data={[
                                { 
                                  subject: isRTL ? 'المعدل' : 'GPA', 
                                  value: ((summary?.cumulativeGPA || 0) / 4) * 100, 
                                  fullMark: 100 
                                },
                                { 
                                  subject: isRTL ? 'الإنجاز' : 'Progress', 
                                  value: summary?.progressPercentage || 0, 
                                  fullMark: 100 
                                },
                                { 
                                  subject: isRTL ? 'النسبة' : 'Pass Rate', 
                                  value: summary && summary.passedCourses + summary.failedCourses > 0
                                    ? (summary.passedCourses / (summary.passedCourses + summary.failedCourses)) * 100
                                    : 0, 
                                  fullMark: 100 
                                },
                                { 
                                  subject: isRTL ? 'الاتجاه' : 'Trend', 
                                  value: aiAnalysis.semesterTrend === 'improving' ? 80 : 
                                         aiAnalysis.semesterTrend === 'declining' ? 40 : 60, 
                                  fullMark: 100 
                                },
                              ]}>
                                <PolarGrid />
                                <PolarAngleAxis dataKey="subject" tick={{ fill: chartTextColor, fontSize: 12 }} />
                                <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fill: chartTextColor, fontSize: 10 }} />
                                <Radar
                                  name="Performance"
                                  dataKey="value"
                                  stroke={chartPrimaryColor}
                                  fill={chartPrimaryColor}
                                  fillOpacity={0.6}
                                />
                              </RadarChart>
                            </ResponsiveContainer>
                          </motion.div>
                        )}

                      </div>

                      {/* Strengths */}
                      {aiAnalysis.strengths.length > 0 && (
                        <motion.div
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.4 }}
                          className="p-6 rounded-xl bg-gradient-to-br from-emerald-500/10 to-green-500/10 border border-emerald-500/20 shadow-lg"
                        >
                          <h3 className={`font-semibold mb-4 flex items-center gap-2 text-emerald-600 dark:text-emerald-400 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                            <Award className="h-5 w-5" />
                            {isRTL ? 'نقاط القوة' : 'Strengths'}
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {aiAnalysis.strengths.map((strength, i) => (
                              <motion.div
                                key={i}
                                initial={{ opacity: 0, x: isRTL ? 20 : -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.5 + i * 0.1 }}
                                className={`flex items-start gap-3 p-3 rounded-lg bg-background/50 ${isRTL ? 'flex-row-reverse text-right' : 'text-left'}`}
                              >
                                <div className="p-1.5 rounded-full bg-emerald-500/20 flex-shrink-0">
                                  <Award className="h-4 w-4 text-emerald-500" />
                                </div>
                                <span className="text-sm leading-relaxed">{strength}</span>
                              </motion.div>
                            ))}
                          </div>
                        </motion.div>
                      )}

                      {/* Weaknesses */}
                      {aiAnalysis.weaknesses.length > 0 && (
                        <motion.div
                          initial={{ opacity: 0, y: 20 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.5 }}
                          className="p-6 rounded-xl bg-gradient-to-br from-amber-500/10 to-orange-500/10 border border-amber-500/20 shadow-lg"
                        >
                          <h3 className={`font-semibold mb-4 flex items-center gap-2 text-amber-600 dark:text-amber-400 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                            <AlertTriangle className="h-5 w-5" />
                            {isRTL ? 'نقاط التحسين' : 'Areas for Improvement'}
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {aiAnalysis.weaknesses.map((weakness, i) => (
                              <motion.div
                                key={i}
                                initial={{ opacity: 0, x: isRTL ? 20 : -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.6 + i * 0.1 }}
                                className={`flex items-start gap-3 p-3 rounded-lg bg-background/50 ${isRTL ? 'flex-row-reverse text-right' : 'text-left'}`}
                              >
                                <div className="p-1.5 rounded-full bg-amber-500/20 flex-shrink-0">
                                  <AlertTriangle className="h-4 w-4 text-amber-500" />
                                </div>
                                <span className="text-sm leading-relaxed">{weakness}</span>
                              </motion.div>
                            ))}
                          </div>
                        </motion.div>
                      )}

                      {/* Goals and Suggested Improvements Section */}
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.6 }}
                        className="space-y-4"
                      >
                        <h3 className={`text-lg font-bold mb-4 flex items-center gap-2 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                          <Target className="h-5 w-5 text-purple-500" />
                          {isRTL ? 'الأهداف والتحسينات المقترحة' : 'Goals and Suggested Improvements'}
                        </h3>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {/* Improvement Strategies */}
                          {aiAnalysis.recommendations.length > 0 && (
                            <motion.div
                              initial={{ opacity: 0, x: isRTL ? 20 : -20 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: 0.65 }}
                              className="p-6 rounded-xl bg-gradient-to-br from-purple-500/10 to-pink-500/10 border border-purple-500/20 shadow-lg"
                            >
                              <h4 className={`font-semibold mb-4 flex items-center gap-2 text-purple-600 dark:text-purple-400 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                                <Lightbulb className="h-4 w-4" />
                                {isRTL ? 'استراتيجيات التحسين' : 'Improvement Strategies'}
                              </h4>
                              <div className="space-y-3">
                                {aiAnalysis.recommendations.map((rec, i) => (
                                  <motion.div
                                    key={i}
                                    initial={{ opacity: 0, x: isRTL ? 20 : -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.7 + i * 0.1 }}
                                    className={`flex items-start gap-3 p-3 rounded-lg bg-background/50 ${isRTL ? 'flex-row-reverse text-right' : 'text-left'}`}
                                  >
                                    <div className="p-1.5 rounded-full bg-purple-500/20 flex-shrink-0">
                                      <Lightbulb className="h-4 w-4 text-purple-500" />
                                    </div>
                                    <span className="text-sm leading-relaxed flex-1">{rec}</span>
                                  </motion.div>
                                ))}
                              </div>
                            </motion.div>
                          )}

                          {/* Academic Goals */}
                          <motion.div
                            initial={{ opacity: 0, x: isRTL ? -20 : 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.7 }}
                            className="p-6 rounded-xl bg-gradient-to-br from-purple-500/10 to-pink-500/10 border border-purple-500/20 shadow-lg"
                          >
                            <h4 className={`font-semibold mb-4 flex items-center gap-2 text-purple-600 dark:text-purple-400 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                              <Target className="h-4 w-4" />
                              {isRTL ? 'أهداف أكاديمية' : 'Academic Goals'}
                            </h4>
                            <div className="space-y-3">
                              {(() => {
                                const currentGPA = summary?.cumulativeGPA || 0;
                                const targetGPA = 3.0;
                                const remainingHours = summary?.remainingHours || 0;
                                
                                // Get remaining courses (not passed, failed, or conditional)
                                const remainingCoursesList = personalizedCourses
                                  .filter(c => {
                                    // Include courses that are not passed
                                    if (c.isPassed) return false;
                                    // Must belong to student's major (or be shared course)
                                    if (!c.isInStudentMajor && c.majorCount < 3) return false;
                                    // Check prerequisites - can take if no prerequisites or prerequisites are met
                                    const hasPrerequisites = c.prerequisiteCodes && c.prerequisiteCodes.length > 0;
                                    if (hasPrerequisites && !c.canTake) return false;
                                    return true;
                                  });
                                
                                // Calculate total remaining credits from remaining courses
                                const totalRemainingCredits = remainingCoursesList.reduce((sum, c) => sum + (c.credits || 0), 0);
                                
                                // Calculate required average GPA points to reach target GPA
                                const currentCredits = summary?.totalCompletedHours || 0;
                                const currentPoints = currentGPA * currentCredits;
                                const effectiveRemainingHours = totalRemainingCredits > 0 ? totalRemainingCredits : remainingHours;
                                const targetPoints = targetGPA * (currentCredits + effectiveRemainingHours);
                                const requiredPoints = targetPoints - currentPoints;
                                const requiredAverageGPAPoints = effectiveRemainingHours > 0 ? requiredPoints / effectiveRemainingHours : 0;
                                
                                // Convert GPA points to numeric grade (0-100)
                                const requiredAverageGrade = gpaPointsToNumericGrade(requiredAverageGPAPoints);
                                
                                // Calculate expected GPA if achieving required average
                                const expectedGPA = effectiveRemainingHours > 0 
                                  ? (currentPoints + (requiredAverageGPAPoints * effectiveRemainingHours)) / (currentCredits + effectiveRemainingHours)
                                  : currentGPA;
                                const gpaChange = expectedGPA - currentGPA;
                                
                                const goals: string[] = [];
                                
                                // Goal 1: Target GPA
                                if (currentGPA < targetGPA) {
                                  goals.push(
                                    isRTL 
                                      ? `الوصول إلى معدل تراكمي ${targetGPA.toFixed(1)} أو أعلى (الحالي: ${currentGPA.toFixed(2)})`
                                      : `Achieve a GPA of ${targetGPA.toFixed(1)} or higher (Current: ${currentGPA.toFixed(2)})`
                                  );
                                }
                                
                                // Goal 2: Remaining hours
                                if (remainingHours > 0) {
                                  goals.push(
                                    isRTL
                                      ? `إكمال ${remainingHours} ساعة متبقية للتخرج`
                                      : `Complete ${remainingHours} remaining credit hours for graduation`
                                  );
                                }
                                
                                // Goal 3: Required average grade (from 100) with GPA change
                                if (effectiveRemainingHours > 0 && requiredAverageGrade > 0 && requiredAverageGrade <= 100) {
                                  // Use average from course statistics if available, otherwise use calculated required grade
                                  const coursesWithStats = remainingCoursesList.filter(c => c.statistics?.average_grade && c.statistics.average_grade > 0);
                                  const avgFromStats = coursesWithStats.length > 0
                                    ? coursesWithStats.reduce((sum, c) => sum + (c.statistics?.average_grade || 0), 0) / coursesWithStats.length
                                    : requiredAverageGrade;
                                  
                                  // Use the higher of required grade or average from stats (to be realistic)
                                  const realisticRequiredGrade = Math.max(requiredAverageGrade, avgFromStats);
                                  
                                  goals.push(
                                    isRTL
                                      ? `الحصول على معدل متوسط ${realisticRequiredGrade.toFixed(1)} من 100 في المقررات المتبقية لتحسين المعدل من ${currentGPA.toFixed(2)} إلى ${expectedGPA.toFixed(2)} (تحسين: ${gpaChange > 0 ? '+' : ''}${gpaChange.toFixed(2)})`
                                      : `Achieve an average grade of ${realisticRequiredGrade.toFixed(1)} out of 100 in remaining courses to improve GPA from ${currentGPA.toFixed(2)} to ${expectedGPA.toFixed(2)} (change: ${gpaChange > 0 ? '+' : ''}${gpaChange.toFixed(2)})`
                                  );
                                }
                                
                                return (
                                  <>
                                    {goals.map((goal, i) => (
                                      <motion.div
                                        key={i}
                                        initial={{ opacity: 0, x: isRTL ? 20 : -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ delay: 0.75 + i * 0.1 }}
                                        className={`flex items-start gap-3 p-3 rounded-lg bg-background/50 ${isRTL ? 'flex-row-reverse text-right' : 'text-left'}`}
                                      >
                                        <div className="p-1.5 rounded-full bg-purple-500/20 flex-shrink-0">
                                          <Target className="h-4 w-4 text-purple-500" />
                                        </div>
                                        <span className="text-sm leading-relaxed flex-1">{goal}</span>
                                      </motion.div>
                                    ))}
                                    
                                    {/* Remaining Courses with Required Grades */}
                                    {remainingCoursesList.length > 0 && effectiveRemainingHours > 0 && requiredAverageGrade > 0 && requiredAverageGrade <= 100 && (
                                      <div className="mt-4 pt-4 border-t border-purple-500/20">
                                        <p className={`text-sm font-semibold text-purple-600 dark:text-purple-400 mb-3 ${isRTL ? 'text-right' : 'text-left'}`}>
                                          {isRTL ? 'المقررات المتبقية والعلامات المطلوبة (من 100):' : 'Remaining Courses and Required Grades (out of 100):'}
                                        </p>
                                        <div className="space-y-2 max-h-64 overflow-y-auto">
                                          {remainingCoursesList.map((c, idx) => {
                                            const courseName = isRTL ? (c.name_ar || c.name) : (c.name || c.name_ar);
                                            // Use course statistics average if available, otherwise use required average
                                            const courseRequiredGrade = c.statistics?.average_grade && c.statistics.average_grade > 0
                                              ? c.statistics.average_grade
                                              : requiredAverageGrade;
                                            
                                            return (
                                              <motion.div
                                                key={c.id || c.code || idx}
                                                initial={{ opacity: 0, x: isRTL ? 20 : -20 }}
                                                animate={{ opacity: 1, x: 0 }}
                                                transition={{ delay: 0.8 + idx * 0.03 }}
                                                className={`p-3 rounded-lg bg-background/30 border border-purple-500/10 hover:border-purple-500/30 transition-colors ${isRTL ? 'text-right' : 'text-left'}`}
                                              >
                                                <div className="flex items-center justify-between gap-3">
                                                  <div className="flex-1">
                                                    <p className="text-sm font-medium">{courseName}</p>
                                                    <p className="text-xs text-muted-foreground mt-0.5">{c.code}</p>
                                                    {c.statistics?.average_grade && c.statistics.average_grade > 0 && (
                                                      <p className="text-xs text-muted-foreground mt-0.5">
                                                        {isRTL ? `متوسط العلامة: ${c.statistics.average_grade.toFixed(1)}` : `Avg Grade: ${c.statistics.average_grade.toFixed(1)}`}
                                                      </p>
                                                    )}
                                                  </div>
                                                  <div className="flex items-center gap-2">
                                                    <span className={`text-base font-bold px-3 py-1 rounded ${
                                                      courseRequiredGrade >= 90 ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' :
                                                      courseRequiredGrade >= 80 ? 'bg-green-500/20 text-green-600 dark:text-green-400' :
                                                      courseRequiredGrade >= 70 ? 'bg-yellow-500/20 text-yellow-600 dark:text-yellow-400' :
                                                      courseRequiredGrade >= 60 ? 'bg-orange-500/20 text-orange-600 dark:text-orange-400' :
                                                      'bg-red-500/20 text-red-600 dark:text-red-400'
                                                    }`}>
                                                      {courseRequiredGrade.toFixed(0)}
                                                    </span>
                                                    <span className="text-xs text-muted-foreground">/100</span>
                                                  </div>
                                                </div>
                                              </motion.div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    )}
                                    
                                    {goals.length === 0 && (
                                      <p className="text-sm text-muted-foreground">
                                        {isRTL ? 'لا توجد أهداف محددة حالياً' : 'No specific goals at the moment'}
                                      </p>
                                    )}
                                  </>
                                );
                              })()}
                            </div>
                          </motion.div>
                        </div>
                      </motion.div>

                      {/* Trend Analysis & Performance Insights */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {aiAnalysis.trendAnalysis && (
                          <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.7 }}
                            className="p-6 rounded-xl bg-muted/50 border border-border/50 shadow-lg"
                          >
                            <h3 className={`font-semibold mb-3 flex items-center gap-2 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                              <BarChart3 className="h-5 w-5 text-primary" />
                              {isRTL ? 'تحليل الاتجاهات' : 'Trend Analysis'}
                            </h3>
                            <p className="text-sm text-muted-foreground leading-relaxed">{aiAnalysis.trendAnalysis}</p>
                          </motion.div>
                        )}

                        {aiAnalysis.performanceInsights && (
                          <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.8 }}
                            className="p-6 rounded-xl bg-muted/50 border border-border/50 shadow-lg"
                          >
                            <h3 className={`font-semibold mb-3 flex items-center gap-2 ${isRTL ? 'justify-end' : 'justify-start'}`}>
                              <Sparkles className="h-5 w-5 text-primary" />
                              {isRTL ? 'رؤى الأداء' : 'Performance Insights'}
                            </h3>
                            <p className="text-sm text-muted-foreground leading-relaxed">{aiAnalysis.performanceInsights}</p>
                          </motion.div>
                        )}
                      </div>


                      {/* Next Semester Course Recommendations */}
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 1.0 }}
                        className="p-4 rounded-xl bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 border border-indigo-500/20 shadow-lg"
                      >
                        <h3 className={`font-semibold mb-3 flex items-center gap-2 text-base ${isRTL ? 'justify-end' : 'justify-start'}`}>
                          <Target className="h-4 w-4 text-indigo-500" />
                          {isRTL ? 'مقررات مقترحة للفصل القادم' : 'Recommended Courses for Next Semester'}
                        </h3>
                        {(() => {
                          // Get remaining courses - same logic as Academic Goals section
                          // Include courses that are not passed, failed, or conditional
                          const remainingCoursesList = personalizedCourses
                            .filter(c => {
                              // Must not be passed
                              if (c.isPassed) return false;
                              
                              // Must belong to student's major (or be shared course)
                              if (!c.isInStudentMajor && c.majorCount < 3) return false;
                              
                              // Check prerequisites - can take if no prerequisites or prerequisites are met
                              const hasPrerequisites = c.prerequisiteCodes && c.prerequisiteCodes.length > 0;
                              if (hasPrerequisites && !c.canTake) return false;
                              
                              return true;
                            })
                            .map(c => ({
                              ...c,
                              courseName: isRTL ? (c.name_ar || c.name) : (c.name || c.name_ar),
                              passRate: c.statistics?.pass_rate || 0,
                              averageGrade: c.statistics?.average_grade || 0,
                              totalEnrollments: c.statistics?.total_enrollments || 0,
                            }));
                          
                          // Sort by: pass rate (highest first), then average grade, then total enrollments
                          const remainingCourses = remainingCoursesList
                            .sort((a, b) => {
                              // Prioritize courses with statistics
                              const aHasStats = a.passRate > 0 || a.averageGrade > 0;
                              const bHasStats = b.passRate > 0 || b.averageGrade > 0;
                              
                              if (aHasStats && !bHasStats) return -1;
                              if (!aHasStats && bHasStats) return 1;
                              
                              // If both have stats, sort by pass rate
                              if (aHasStats && bHasStats) {
                                if (b.passRate !== a.passRate) {
                                  return b.passRate - a.passRate;
                                }
                                // Then by average grade
                                if (b.averageGrade !== a.averageGrade) {
                                  return (b.averageGrade || 0) - (a.averageGrade || 0);
                                }
                              }
                              
                              // Prefer courses with more enrollment data (more reliable statistics)
                              return (b.totalEnrollments || 0) - (a.totalEnrollments || 0);
                            })
                            .slice(0, 6); // Top 6 recommendations

                          if (remainingCourses.length === 0) {
                            return (
                              <div className={`text-center py-8 ${isRTL ? 'text-right' : 'text-left'}`}>
                                <p className="text-muted-foreground">
                                  {isRTL 
                                    ? 'لا توجد مقررات متبقية متاحة للتسجيل حالياً' 
                                    : 'No remaining courses available for registration at the moment'}
                                </p>
                                <p className="text-xs text-muted-foreground mt-2">
                                  {isRTL 
                                    ? 'قد تكون جميع المقررات المطلوبة مكتملة أو غير متاحة حالياً' 
                                    : 'All required courses may be completed or currently unavailable'}
                                </p>
                              </div>
                            );
                          }

                          return (
                            <div className="space-y-2">
                              {remainingCourses.map((course, i) => (
                                <motion.div
                                  key={course.id || course.code}
                                  initial={{ opacity: 0, x: isRTL ? 20 : -20 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  transition={{ delay: 1.1 + i * 0.1 }}
                                  className={`p-3 rounded-lg bg-background/50 border border-indigo-500/20 hover:border-indigo-500/40 transition-all ${isRTL ? 'text-right' : 'text-left'}`}
                                >
                                  <div className={`flex items-start justify-between gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
                                    <div className="flex-1">
                                      <div className="flex items-center gap-1.5 mb-1">
                                        <BookOpen className="h-3.5 w-3.5 text-indigo-500 flex-shrink-0" />
                                        <h4 className="font-semibold text-sm">
                                          {course.courseName}
                                        </h4>
                                        <Badge variant="outline" className="text-[10px] px-1.5 py-0.5">
                                          {course.code}
                                        </Badge>
                                      </div>
                                      <div className={`flex flex-wrap items-center gap-2 mt-1.5 text-xs ${isRTL ? 'flex-row-reverse' : ''}`}>
                                        <div className="flex items-center gap-1">
                                          <span className="text-muted-foreground text-[11px]">
                                            {isRTL ? 'الساعات:' : 'Credits:'}
                                          </span>
                                          <span className="font-medium text-xs">{course.credits}</span>
                                        </div>
                                        {course.passRate > 0 && (
                                          <div className="flex items-center gap-1">
                                            <span className="text-muted-foreground text-[11px]">
                                              {isRTL ? 'نسبة النجاح:' : 'Pass Rate:'}
                                            </span>
                                            <span className={`font-medium text-xs ${
                                              course.passRate >= 80 ? 'text-emerald-600 dark:text-emerald-400' :
                                              course.passRate >= 65 ? 'text-green-600 dark:text-green-400' :
                                              course.passRate >= 50 ? 'text-yellow-600 dark:text-yellow-400' :
                                              'text-red-600 dark:text-red-400'
                                            }`}>
                                              {course.passRate.toFixed(1)}%
                                            </span>
                                          </div>
                                        )}
                                        {course.averageGrade > 0 && (
                                          <div className="flex items-center gap-1">
                                            <span className="text-muted-foreground text-[11px]">
                                              {isRTL ? 'متوسط العلامات:' : 'Avg Grade:'}
                                            </span>
                                            <span className="font-medium text-xs">{course.averageGrade.toFixed(1)}</span>
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                    <div className={`flex flex-col items-end gap-1 ${isRTL ? 'items-start' : 'items-end'}`}>
                                      {course.passRate >= 80 && (
                                        <Badge className="bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 text-[10px] px-1.5 py-0.5">
                                          {isRTL ? 'ممتاز' : 'Excellent'}
                                        </Badge>
                                      )}
                                      {course.passRate >= 65 && course.passRate < 80 && (
                                        <Badge className="bg-green-500/20 text-green-600 dark:text-green-400 border-green-500/30 text-[10px] px-1.5 py-0.5">
                                          {isRTL ? 'جيد' : 'Good'}
                                        </Badge>
                                      )}
                                    </div>
                                  </div>
                                </motion.div>
                              ))}
                              <div className={`mt-3 p-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20 ${isRTL ? 'text-right' : 'text-left'}`}>
                                <p className="text-xs text-muted-foreground">
                                  {isRTL 
                                    ? `تم اختيار هذه المقررات بناءً على المواد المتبقية من الخطة الدراسية ونسبة النجاح الأعلى فيها لتحسين المعدل.`
                                    : `These courses were selected based on remaining courses from your study plan and highest pass rates to improve your GPA.`
                                  }
                                </p>
                              </div>
                            </div>
                          );
                        })()}
                      </motion.div>
                    </div>
                  ) : (
                    <div className="text-center py-12 text-muted-foreground">
                      <Brain className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>{isRTL ? 'انقر على "تحليل" لبدء التحليل' : 'Click "Analyze" to start analysis'}</p>
                    </div>
                  )}
                </CardContent>
              </CardGlass>
            </TabsContent>
          </Tabs>

          {/* Expanded GPA Chart Dialog */}
          <Dialog open={isGpaChartExpanded} onOpenChange={setIsGpaChartExpanded}>
            <DialogContent className="max-w-7xl max-h-[90vh] overflow-y-auto bg-card border-border/50">
              <DialogHeader>
                <div className="flex items-center justify-between mb-4">
                  <DialogTitle className="flex items-center gap-2 text-2xl">
                    <TrendingUp className="h-6 w-6 text-primary" />
                    {texts.gpaHistory}
                  </DialogTitle>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDownloadChartImage(true)}
                      className="gap-2"
                    >
                      <ImageIcon className="h-4 w-4" />
                      {isRTL ? 'تحميل الصورة' : 'Download Image'}
                    </Button>
                  </div>
                </div>
                {/* Clear description in expanded view */}
                <div className="p-4 rounded-xl bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border-2 border-primary/30">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/20">
                      <Sparkles className="h-5 w-5 text-primary" />
                    </div>
                    <p className="text-base font-bold text-foreground">
                      {isRTL ? 'تطور المعدل التراكمي عبر الفصول الدراسية' : 'Cumulative GPA progression across academic semesters'}
                    </p>
                  </div>
                </div>
              </DialogHeader>
              <div className="mt-6 h-[600px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={gpaHistory} margin={{ top: 20, right: 30, left: 20, bottom: 150 }}>
                    <defs>
                      <linearGradient id="gpaGradientExpanded" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={chartPrimaryColor} stopOpacity={0.4}/>
                        <stop offset="95%" stopColor={chartPrimaryColor} stopOpacity={0.05}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} opacity={0.2} />
                    <XAxis 
                      dataKey="semester" 
                      tick={{ 
                        fontSize: 12, 
                        fill: isDark ? '#f3f4f6' : '#1f2937',
                        fontWeight: 600,
                        fontFamily: 'system-ui, -apple-system, sans-serif',
                        width: 100,
                        textAnchor: 'middle'
                      }}
                      angle={-60}
                      textAnchor="end"
                      height={160}
                      interval={0}
                      stroke={isDark ? '#6b7280' : '#9ca3af'}
                      strokeWidth={2}
                      tickLine={{ stroke: isDark ? '#6b7280' : '#9ca3af', strokeWidth: 2 }}
                      axisLine={{ stroke: isDark ? '#6b7280' : '#9ca3af', strokeWidth: 2 }}
                      tickFormatter={(value) => {
                        // Shorten the label dynamically based on length
                        if (value.length > 25) {
                          // Split into two lines for better readability
                          const parts = value.split(' - ');
                          if (parts.length >= 2) {
                            const yearPart = parts[0];
                            const semPart = parts[1];
                            // Extract just the year and semester number if possible
                            const yearMatch = yearPart.match(/(\d{4}\/\d{4})/);
                            const semMatch = yearPart.match(/\.(\d+)/);
                            if (yearMatch && semMatch) {
                              return `${yearMatch[1]}\n${semPart}`;
                            }
                            // Split long year part
                            if (yearPart.length > 18) {
                              const midPoint = Math.ceil(yearPart.length / 2);
                              return `${yearPart.substring(0, midPoint)}\n${yearPart.substring(midPoint)} - ${semPart}`;
                            }
                            return `${yearPart}\n${semPart}`;
                          }
                          // If can't split by ' - ', try to split by length
                          if (value.length > 35) {
                            const midPoint = Math.ceil(value.length / 2);
                            return `${value.substring(0, midPoint)}\n${value.substring(midPoint)}`;
                          }
                        }
                        // For shorter labels, check if they contain ' - ' and split anyway
                        const parts = value.split(' - ');
                        if (parts.length >= 2 && parts[0].length > 15) {
                          return `${parts[0]}\n${parts[1]}`;
                        }
                        return value;
                      }}
                    />
                    <YAxis 
                      domain={[0, 4]} 
                      tick={{ 
                        fontSize: 14, 
                        fill: isDark ? '#f3f4f6' : '#1f2937',
                        fontWeight: 600
                      }}
                      stroke={isDark ? '#6b7280' : '#9ca3af'}
                      strokeWidth={2}
                      tickLine={{ stroke: isDark ? '#6b7280' : '#9ca3af', strokeWidth: 2 }}
                      axisLine={{ stroke: isDark ? '#6b7280' : '#9ca3af', strokeWidth: 2 }}
                      label={{ 
                        value: isRTL ? 'المعدل التراكمي' : 'GPA', 
                        angle: -90, 
                        position: 'insideLeft',
                        style: { 
                          textAnchor: 'middle',
                          fill: chartTextColor,
                          fontWeight: 600,
                          fontSize: 14
                        }
                      }}
                    />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: isDark ? '#1f2937' : '#ffffff',
                        border: `2px solid ${chartPrimaryColor}`,
                        color: chartTextColor,
                        borderRadius: '12px',
                        padding: '16px',
                        boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
                        fontWeight: 500,
                        fontSize: '14px'
                      }}
                      labelStyle={{ 
                        color: chartTextColor,
                        fontWeight: 700,
                        marginBottom: '10px',
                        fontSize: '16px'
                      }}
                      formatter={(value: number) => [value.toFixed(2), isRTL ? 'المعدل' : 'GPA']}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="gpa" 
                      stroke={chartPrimaryColor} 
                      strokeWidth={4}
                      fill="url(#gpaGradientExpanded)"
                      dot={{ fill: chartPrimaryColor, r: 6, strokeWidth: 3, stroke: isDark ? '#1f2937' : '#ffffff' }}
                      activeDot={{ r: 9, strokeWidth: 3, stroke: chartPrimaryColor }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </MainLayout>
  );
}
