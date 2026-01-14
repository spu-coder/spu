import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useLanguageStore } from '@/stores/languageStore';
import { useThemeStore } from '@/stores/themeStore';
import { supabase } from '@/integrations/supabase/client';
import { selectBestRecordForCourse, isPassingGrade, isFailed } from '@/hooks/useAcademicRecord';
import { 
  BarChart3, TrendingUp, TrendingDown, BookOpen, Clock, Target, 
  Award, Calendar, PieChart, Activity, GraduationCap, Zap, Download, 
  AlertTriangle, Brain, X
} from 'lucide-react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  BarChart, Bar, PieChart as RechartsPie, Pie, Cell, AreaChart, Area
} from 'recharts';
import { useToast } from '@/hooks/use-toast';
import { calculateYearLevel } from '@/utils/yearLevelCalculator';

interface StudentAnalyticsViewProps {
  studentId: string;
  userId: string;
  isOpen: boolean;
  onClose: () => void;
}

interface AcademicRecord {
  academic_year: string;
  semester: string;
  course_code: string;
  course_name: string;
  course_credits: number | null;
  final_grade: number | null;
  letter_grade: string | null;
  cumulative_gpa_points: number | null;
}

export function StudentAnalyticsView({ studentId, userId, isOpen, onClose }: StudentAnalyticsViewProps) {
  const { language } = useLanguageStore();
  const { theme } = useThemeStore();
  const { toast } = useToast();
  const isRTL = language === 'ar';
  const isDark = theme === 'dark';
  
  const [records, setRecords] = useState<AcademicRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [studentName, setStudentName] = useState('');

  // Fetch student data when dialog opens
  React.useEffect(() => {
    if (isOpen && studentId) {
      fetchStudentData();
    }
  }, [isOpen, studentId]);

  const fetchStudentData = async () => {
    setIsLoading(true);
    try {
      // Get student profile
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name, full_name_ar')
        .eq('user_id', userId)
        .single();

      if (profile) {
        setStudentName(isRTL ? (profile.full_name_ar || profile.full_name) : profile.full_name);
      }

      // Get academic records
      const { data: academicData, error } = await supabase
        .from('student_academic_records')
        .select('*')
        .eq('student_id', studentId)
        .order('academic_year', { ascending: true })
        .order('semester', { ascending: true });

      if (error) throw error;
      setRecords(academicData || []);
    } catch (error) {
      console.error('Error fetching student data:', error);
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL ? 'فشل في جلب بيانات الطالب' : 'Failed to fetch student data',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  // Process academic data - use same logic as Analytics page (useAcademicRecord)
  const summary = useMemo(() => {
    if (!records.length) return null;

    // Get latest summary record with official cumulative values (same as Analytics page)
    const latestSummaryRecord = records
      .filter(r => r.cumulative_gpa_points !== null && r.course_code === '__SUMMARY__')
      .sort((a, b) => {
        // Sort by year then semester
        if (a.academic_year !== b.academic_year) {
          return b.academic_year.localeCompare(a.academic_year);
        }
        const semesterOrder: Record<string, number> = {
          'الفصل الأول': 1,
          'الفصل الثاني': 2,
          'الفصل الصيفي': 3,
        };
        return (semesterOrder[b.semester] || 0) - (semesterOrder[a.semester] || 0);
      })[0];

    // Use official values from latest summary record (same as Analytics page)
    const officialGPA = latestSummaryRecord?.cumulative_gpa_points || 0;
    const officialTotalHours = latestSummaryRecord?.total_completed_hours || 0;

    // Filter out summary records and calculate course counts
    const courseRecords = records.filter(r => r.course_code !== '__SUMMARY__');
    
    // Group by semester for history (must be done before filtering)
    const semesters = new Map<string, {
      academic_year: string;
      semester: string;
      courses: Array<{
        course_code: string;
        course_name: string;
        credits: number;
        final_grade: number | null;
        letter_grade: string | null;
      }>;
    }>();

    courseRecords.forEach(record => {
      const key = `${record.academic_year}|${record.semester}`;
      if (!semesters.has(key)) {
        semesters.set(key, {
          academic_year: record.academic_year,
          semester: record.semester,
          courses: [],
        });
      }
      semesters.get(key)!.courses.push({
        course_code: record.course_code,
        course_name: record.course_name,
        credits: record.course_credits || 0,
        final_grade: record.final_grade,
        letter_grade: record.letter_grade,
      });
    });

    // ✅ FIX: Select best record for each course first (to handle retaken courses)
    // Group records by course code
    const courseRecordsMap = new Map<string, typeof courseRecords>();
    courseRecords.forEach(r => {
      if (!courseRecordsMap.has(r.course_code)) {
        courseRecordsMap.set(r.course_code, []);
      }
      courseRecordsMap.get(r.course_code)!.push(r);
    });

    // Select the best record for each course (highest grade, handles retakes)
    const bestRecords = Array.from(courseRecordsMap.values()).map(courseRecords => 
      selectBestRecordForCourse(courseRecords as any)
    );

    // Filter out P (equivalency), W (withdrawn) - same as Analytics page
    const validRecords = bestRecords.filter(r => {
      const letterGrade = r.letter_grade;
      const finalGrade = r.final_grade;
      // Exclude P (equivalency), W (withdrawn), and 60 (P equivalent)
      if (letterGrade === 'P' || letterGrade === 'W' || finalGrade === 60) return false;
      return true;
    });

    // ✅ FIX: Only count as failed if the course is actually failed (not passed)
    // This ensures that retaken courses that were passed are not counted as failed
    const passedCourses = validRecords.filter(c => 
      isPassingGrade(c.letter_grade, c.final_grade)
    );

    const failedCourses = validRecords.filter(c => 
      isFailed(c.letter_grade, c.final_grade) && !isPassingGrade(c.letter_grade, c.final_grade)
    );

    // Get all summary records with cumulative_gpa_points for each semester
    const semesterSummaryRecords = new Map<string, AcademicRecord>();
    records.forEach(r => {
      if (r.course_code === '__SUMMARY__' && r.cumulative_gpa_points !== null) {
        const key = `${r.academic_year}|${r.semester}`;
        // Keep the latest record if there are duplicates
        const existing = semesterSummaryRecords.get(key);
        if (!existing || (existing.academic_year < r.academic_year) || 
            (existing.academic_year === r.academic_year && 
             (existing.semester === 'الفصل الأول' && r.semester !== 'الفصل الأول') ||
             (existing.semester === 'الفصل الثاني' && r.semester === 'الفصل الصيفي'))) {
          semesterSummaryRecords.set(key, r);
        }
      }
    });

    // Sort semesters chronologically
    const sortedSemesterKeys = Array.from(semesters.keys()).sort((a, b) => {
      const [yearA, semA] = a.split('|');
      const [yearB, semB] = b.split('|');
      if (yearA !== yearB) return yearA.localeCompare(yearB);
      const semesterOrder: Record<string, number> = {
        'الفصل الأول': 1,
        'الفصل الثاني': 2,
        'الفصل الصيفي': 3,
      };
      return (semesterOrder[semA] || 0) - (semesterOrder[semB] || 0);
    });

    // Calculate GPA for each semester (for history chart) - use official records
    const semesterSummaries = sortedSemesterKeys.map((key, index) => {
      const sem = semesters.get(key)!;
      
      // Calculate semester GPA directly from course records (most accurate method)
      // This ensures we use the actual grades from the official records
      let totalPoints = 0;
      let totalCredits = 0;
      
      sem.courses.forEach(course => {
        // Include only courses that:
        // 1. Are passed (grade >= 50 or letter grade indicates pass)
        // 2. Are NOT excluded from GPA (not P, W, I)
        // 3. Have a valid grade
        const letterGrade = course.letter_grade;
        const finalGrade = course.final_grade;
        
        // Exclude P (equivalency), W (withdrawn), and 60 (P equivalent)
        if (letterGrade === 'P' || letterGrade === 'W' || finalGrade === 60) return;
        
        // Only include passed courses with valid grades
        if (finalGrade !== null && finalGrade >= 50 && letterGrade !== 'F') {
          const gradePoints = getGradePoints(letterGrade || '', finalGrade);
          totalPoints += gradePoints * course.credits;
          totalCredits += course.credits;
        }
      });
      
      // Calculate semester GPA from courses
      let semesterGPA = totalCredits > 0 ? totalPoints / totalCredits : 0;
      
      // If we have no courses but have an official summary record, use it as fallback
      const summaryRecord = semesterSummaryRecords.get(key);
      const currentCumulativeGPA = summaryRecord?.cumulative_gpa_points ?? null;
      
      if (totalCredits === 0 && currentCumulativeGPA !== null) {
        // If this is the first semester, use cumulative GPA directly
        if (index === 0) {
          semesterGPA = currentCumulativeGPA;
        } else {
          // For later semesters with no courses, try to calculate from difference
          const previousKey = sortedSemesterKeys[index - 1];
          const previousSummaryRecord = semesterSummaryRecords.get(previousKey);
          const previousCumulativeGPA = previousSummaryRecord?.cumulative_gpa_points ?? null;
          
          if (previousCumulativeGPA !== null) {
            const previousTotalCredits = previousSummaryRecord?.total_completed_hours ?? 0;
            const currentTotalCredits = summaryRecord?.total_completed_hours ?? 0;
            
            if (previousTotalCredits > 0 && currentTotalCredits > previousTotalCredits) {
              semesterGPA = ((currentCumulativeGPA * currentTotalCredits) - 
                            (previousCumulativeGPA * previousTotalCredits)) / (currentTotalCredits - previousTotalCredits);
            }
          }
        }
      }

      return {
        ...sem,
        semesterGPA: Math.max(0, Math.min(4, semesterGPA)), // Clamp between 0 and 4
        credits: sem.courses.reduce((sum, c) => sum + (c.credits || 0), 0),
        earnedCredits: sem.courses.filter(c => c.final_grade !== null && c.final_grade >= 60)
          .reduce((sum, c) => sum + (c.credits || 0), 0),
      };
    });

    return {
      cumulativeGPA: officialGPA, // Use official GPA from latest summary (same as Analytics page)
      totalCompletedHours: officialTotalHours, // Use official hours from latest summary (same as Analytics page)
      passedCourses: passedCourses.length,
      failedCourses: failedCourses.length,
      semesters: semesterSummaries,
    };
  }, [records]);

  // GPA History for chart
  const gpaHistory = useMemo(() => {
    if (!summary) return [];
    return summary.semesters
      .filter(s => s.semesterGPA > 0)
      .map((s, index) => ({
        semester: `${index + 1}. ${s.academic_year} - ${s.semester}`,
        gpa: Math.round(s.semesterGPA * 100) / 100,
        credits: s.earnedCredits,
      }));
  }, [summary]);

  // Grade distribution
  const gradeDistribution = useMemo(() => {
    const dist: Record<string, number> = {};
    records.forEach(r => {
      if (r.final_grade !== null && r.final_grade >= 60) {
        const grade = getGradeFromScore(r.final_grade, r.letter_grade);
        dist[grade] = (dist[grade] || 0) + 1;
      }
    });
    return Object.entries(dist).map(([grade, count]) => ({ grade, count }));
  }, [records]);

  const chartTextColor = isDark ? '#e5e7eb' : '#1f2937';
  const chartGridColor = isDark ? '#374151' : '#e5e7eb';
  const chartPrimaryColor = isDark ? '#60a5fa' : '#3b82f6';

  const texts = {
    title: isRTL ? 'التحليلات الكاملة' : 'Complete Analytics',
    currentGpa: isRTL ? 'المعدل التراكمي' : 'Current GPA',
    totalCredits: isRTL ? 'الساعات المنجزة' : 'Total Credits',
    coursesCompleted: isRTL ? 'المقررات المنجزة' : 'Courses Completed',
    remaining: isRTL ? 'المتبقي' : 'Remaining',
    overview: isRTL ? 'نظرة عامة' : 'Overview',
    performance: isRTL ? 'الأداء' : 'Performance',
    trends: isRTL ? 'الاتجاهات' : 'Trends',
    gpaHistory: isRTL ? 'تاريخ المعدل' : 'GPA History',
    gradeDistribution: isRTL ? 'توزيع الدرجات' : 'Grade Distribution',
    courses: isRTL ? 'المقررات' : 'Courses',
    semester: isRTL ? 'الفصل' : 'Semester',
    courseCode: isRTL ? 'رمز المقرر' : 'Course Code',
    courseName: isRTL ? 'اسم المقرر' : 'Course Name',
    credits: isRTL ? 'الساعات' : 'Credits',
    grade: isRTL ? 'الدرجة' : 'Grade',
    close: isRTL ? 'إغلاق' : 'Close',
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-7xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            {texts.title} - {studentName}
            {summary && (
              <Badge variant="secondary" className="ml-2 bg-blue-500/10 text-blue-600 dark:text-blue-400">
                {isRTL ? `السنة ${calculateYearLevel(summary.totalCompletedHours)}` : `Year ${calculateYearLevel(summary.totalCompletedHours)}`}
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            {isRTL ? 'عرض التحليلات الكاملة والأداء الأكاديمي للطالب' : 'View comprehensive analytics and academic performance for the student'}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        ) : !summary ? (
          <div className="text-center py-8">
            <AlertTriangle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">
              {isRTL ? 'لا توجد بيانات أكاديمية متاحة' : 'No academic data available'}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Stats Grid - Same as Analytics page, removed "Remaining" card */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <GraduationCap className="h-4 w-4 text-primary" />
                    <p className="text-sm text-muted-foreground">{texts.currentGpa}</p>
                  </div>
                  <p className="text-2xl font-bold">{summary.cumulativeGPA.toFixed(2)}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <BookOpen className="h-4 w-4 text-primary" />
                    <p className="text-sm text-muted-foreground">{texts.totalCredits}</p>
                  </div>
                  <p className="text-2xl font-bold">{summary.totalCompletedHours}</p>
                  <p className="text-xs text-muted-foreground">/ {summary?.requiredHours || 180}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <Award className="h-4 w-4 text-primary" />
                    <p className="text-sm text-muted-foreground">{texts.coursesCompleted}</p>
                  </div>
                  <p className="text-2xl font-bold">{summary.passedCourses}</p>
                </CardContent>
              </Card>
            </div>

            <Tabs defaultValue="overview" className="space-y-4">
              <TabsList>
                <TabsTrigger value="overview">{texts.overview}</TabsTrigger>
                <TabsTrigger value="performance">{texts.performance}</TabsTrigger>
                <TabsTrigger value="trends">{texts.trends}</TabsTrigger>
              </TabsList>

              <TabsContent value="overview" className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* GPA History */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">{texts.gpaHistory}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={gpaHistory}>
                            <defs>
                              <linearGradient id="gpaGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={chartPrimaryColor} stopOpacity={0.4}/>
                                <stop offset="95%" stopColor={chartPrimaryColor} stopOpacity={0.05}/>
                              </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                            <XAxis dataKey="semester" tick={{ fontSize: 12, fill: chartTextColor }} angle={-45} textAnchor="end" height={80} />
                            <YAxis domain={[0, 4]} tick={{ fontSize: 12, fill: chartTextColor }} />
                            <Tooltip contentStyle={{ backgroundColor: isDark ? '#1f2937' : '#ffffff', color: chartTextColor }} />
                            <Area type="monotone" dataKey="gpa" stroke={chartPrimaryColor} fill="url(#gpaGradient)" />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Grade Distribution */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">{texts.gradeDistribution}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={gradeDistribution}>
                            <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                            <XAxis dataKey="grade" tick={{ fontSize: 12, fill: chartTextColor }} />
                            <YAxis tick={{ fontSize: 12, fill: chartTextColor }} />
                            <Tooltip contentStyle={{ backgroundColor: isDark ? '#1f2937' : '#ffffff', color: chartTextColor }} />
                            <Bar dataKey="count" fill={chartPrimaryColor} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              <TabsContent value="performance" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>{texts.courses}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="max-h-[400px] overflow-y-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{texts.semester}</TableHead>
                            <TableHead>{texts.courseCode}</TableHead>
                            <TableHead>{texts.courseName}</TableHead>
                            <TableHead>{texts.credits}</TableHead>
                            <TableHead>{texts.grade}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {summary.semesters.flatMap(sem =>
                            sem.courses.map((course, idx) => (
                              <TableRow key={`${sem.academic_year}-${sem.semester}-${idx}`}>
                                <TableCell>{sem.academic_year} - {sem.semester}</TableCell>
                                <TableCell>{course.course_code}</TableCell>
                                <TableCell>{course.course_name}</TableCell>
                                <TableCell>{course.credits}</TableCell>
                                <TableCell>
                                  {course.final_grade !== null ? (
                                    <Badge variant={course.final_grade >= 60 ? 'default' : 'destructive'}>
                                      {course.final_grade} {course.letter_grade ? `(${course.letter_grade})` : ''}
                                    </Badge>
                                  ) : (
                                    <span className="text-muted-foreground">-</span>
                                  )}
                                </TableCell>
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="trends" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>{texts.trends}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[300px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={gpaHistory}>
                          <CartesianGrid strokeDasharray="3 3" stroke={chartGridColor} />
                          <XAxis dataKey="semester" tick={{ fontSize: 12, fill: chartTextColor }} angle={-45} textAnchor="end" height={80} />
                          <YAxis domain={[0, 4]} tick={{ fontSize: 12, fill: chartTextColor }} />
                          <Tooltip contentStyle={{ backgroundColor: isDark ? '#1f2937' : '#ffffff', color: chartTextColor }} />
                          <Line type="monotone" dataKey="gpa" stroke={chartPrimaryColor} strokeWidth={2} dot={{ fill: chartPrimaryColor }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        )}

        <div className="flex justify-end">
          <Button variant="outline" onClick={onClose}>
            {texts.close}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Helper functions
// النظام السوري - القرار 300 (2011/2012)
function getGradeFromScore(score: number | null, letterGrade: string | null): string {
  if (letterGrade) return letterGrade;
  if (score === null) return 'N/A';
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

// النظام السوري - القرار 300 (2011/2012)
function getGradePoints(letterGrade: string, finalGrade: number): number {
  const grade = letterGrade.toUpperCase();
  if (grade.includes('A+')) return 4.00;
  if (grade === 'A') return 3.75;
  if (grade.includes('A-')) return 3.50;
  if (grade.includes('B+')) return 3.25;
  if (grade === 'B') return 3.00;
  if (grade.includes('B-')) return 2.75;
  if (grade.includes('C+')) return 2.50;
  if (grade === 'C') return 2.25;
  if (grade.includes('C-')) return 2.00;
  if (grade.includes('D+')) return 1.75;
  if (grade === 'D') return 1.50;
  return 0.00;
}
