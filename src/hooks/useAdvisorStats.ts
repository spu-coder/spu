import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { calculateYearLevel } from '@/utils/yearLevelCalculator';

interface DepartmentStats {
  department: string;
  totalStudents: number;
  avgGpa: number;
  atRiskCount: number;
}

interface GpaDistribution {
  range: string;
  count: number;
}

interface MonthlyTrend {
  month: string;
  avgGpa: number;
  atRiskCount: number;
}

export const useAdvisorStats = () => {
  const { user, userRole } = useAuthStore();

  const { data: stats, isLoading } = useQuery({
    queryKey: ['advisor-stats', user?.id],
    queryFn: async () => {
      // Get all users with advisor/admin roles to exclude them
      const { data: nonStudents } = await supabase
        .from('user_roles')
        .select('user_id')
        .in('role', ['advisor', 'admin']);

      const nonStudentUserIds = new Set(nonStudents?.map(r => r.user_id) || []);

      // Check if user is admin - admins see all students
      const isAdmin = userRole === 'admin';
      let studentIds: string[] = [];

      // If not admin, get assigned students only
      if (!isAdmin && user?.id) {
        const { data: assignments } = await supabase
          .from('advisor_student_assignments')
          .select('student_id')
          .eq('advisor_id', user.id);

        if (assignments && assignments.length > 0) {
          studentIds = assignments.map(a => a.student_id);
        }
      }

      // Get students with their data
      let studentsQuery = supabase
        .from('students')
        .select(`
          id,
          user_id,
          student_id,
          department,
          gpa,
          year_level,
          total_credits,
          xp_points,
          streak_days
        `);

      // If we have specific student IDs and not admin, filter by them
      if (studentIds.length > 0 && !isAdmin) {
        studentsQuery = studentsQuery.in('id', studentIds);
      }
      // Otherwise, get all students (admin or advisor without assignments)

      const { data: allStudents, error } = await studentsQuery;

      if (error) throw error;

      // Filter out advisors and admins - only keep real students
      const studentList = (allStudents || []).filter(s => {
        // If user_id is null, it's a student without account - include it
        if (!s.user_id) return true;
        // If user_id exists and is NOT in non-student list, include it
        return !nonStudentUserIds.has(s.user_id);
      });

      // Get latest summary records for all students (official GPA and hours - same as Analytics page)
      const studentIdsList = studentList.map(s => s.student_id).filter(Boolean);
      
      const { data: summaryRecords } = await supabase
        .from('student_academic_records')
        .select('student_id, cumulative_gpa_points, total_completed_hours, major, college, academic_year, semester')
        .in('student_id', studentIdsList)
        .not('cumulative_gpa_points', 'is', null)
        .eq('course_code', '__SUMMARY__') // Only get summary records
        .order('academic_year', { ascending: false })
        .order('semester', { ascending: false });

      // Create map of latest summary for each student
      const latestSummaryMap = new Map<string, {
        gpa: number;
        totalHours: number;
        major: string | null;
        college: string | null;
      }>();

      if (summaryRecords) {
        const seen = new Set<string>();
        summaryRecords.forEach(record => {
          if (!seen.has(record.student_id)) {
            seen.add(record.student_id);
            latestSummaryMap.set(record.student_id, {
              gpa: record.cumulative_gpa_points || 0,
              totalHours: record.total_completed_hours || 0,
              major: record.major || null,
              college: record.college || null,
            });
          }
        });
      }

      // Enrich student list with official data from academic records (same as Analytics page)
      const enrichedStudentList = studentList.map(student => {
        const latestSummary = latestSummaryMap.get(student.student_id);
        return {
          ...student,
          // Use official GPA from latest summary record (same as Analytics page)
          gpa: latestSummary?.gpa || student.gpa || 0,
          // Use official total hours from latest summary record (same as Analytics page)
          total_credits: latestSummary?.totalHours || student.total_credits || 0,
        };
      });
      
      // Calculate department statistics using enriched data
      const deptMap = new Map<string, { students: typeof enrichedStudentList }>();
      enrichedStudentList.forEach(s => {
        if (!deptMap.has(s.department)) {
          deptMap.set(s.department, { students: [] });
        }
        deptMap.get(s.department)!.students.push(s);
      });

      const departmentStats: DepartmentStats[] = Array.from(deptMap.entries()).map(([dept, data]) => ({
        department: dept,
        totalStudents: data.students.length,
        avgGpa: data.students.reduce((sum, s) => sum + (s.gpa || 0), 0) / data.students.length || 0,
        atRiskCount: data.students.filter(s => (s.gpa || 0) < 2.0).length,
      }));

      // Calculate GPA distribution using enriched data (official GPA from academic records)
      const gpaRanges = [
        { range: '0-1.0', min: 0, max: 1.0 },
        { range: '1.0-2.0', min: 1.0, max: 2.0 },
        { range: '2.0-2.5', min: 2.0, max: 2.5 },
        { range: '2.5-3.0', min: 2.5, max: 3.0 },
        { range: '3.0-3.5', min: 3.0, max: 3.5 },
        { range: '3.5-4.0', min: 3.5, max: 4.0 },
      ];

      const gpaDistribution: GpaDistribution[] = gpaRanges.map(range => ({
        range: range.range,
        count: enrichedStudentList.filter(s => (s.gpa || 0) >= range.min && (s.gpa || 0) < range.max).length,
      }));

      // Calculate year level distribution - use calculated year level based on completed hours
      const yearDistribution = [1, 2, 3, 4, 5].map(year => ({
        year: `السنة ${year}`,
        yearEn: `Year ${year}`,
        count: enrichedStudentList.filter(s => calculateYearLevel(s.total_credits || 0) === year).length,
      }));

      // Calculate overall statistics using enriched data (official GPA from academic records)
      const totalStudents = enrichedStudentList.length;
      const avgGpa = enrichedStudentList.reduce((sum, s) => sum + (s.gpa || 0), 0) / totalStudents || 0;
      const atRiskStudents = enrichedStudentList.filter(s => (s.gpa || 0) < 2.0).length;
      const excellentStudents = enrichedStudentList.filter(s => (s.gpa || 0) >= 3.5).length;
      const avgCredits = enrichedStudentList.reduce((sum, s) => sum + (s.total_credits || 0), 0) / totalStudents || 0;

      // Risk level distribution using enriched data (official GPA from academic records)
      const riskDistribution = [
        { 
          level: 'high', 
          labelAr: 'خطر عالي', 
          labelEn: 'High Risk',
          count: enrichedStudentList.filter(s => (s.gpa || 0) < 1.5).length,
          color: '#ef4444'
        },
        { 
          level: 'medium', 
          labelAr: 'خطر متوسط', 
          labelEn: 'Medium Risk',
          count: enrichedStudentList.filter(s => (s.gpa || 0) >= 1.5 && (s.gpa || 0) < 2.0).length,
          color: '#f59e0b'
        },
        { 
          level: 'low', 
          labelAr: 'خطر منخفض', 
          labelEn: 'Low Risk',
          count: enrichedStudentList.filter(s => (s.gpa || 0) >= 2.0 && (s.gpa || 0) < 2.5).length,
          color: '#22c55e'
        },
        { 
          level: 'safe', 
          labelAr: 'آمن', 
          labelEn: 'Safe',
          count: enrichedStudentList.filter(s => (s.gpa || 0) >= 2.5).length,
          color: '#3b82f6'
        },
      ];

      // Mock monthly trends (in real app, this would come from historical data)
      const monthlyTrends: MonthlyTrend[] = [
        { month: 'سبتمبر', avgGpa: 2.4, atRiskCount: 12 },
        { month: 'أكتوبر', avgGpa: 2.35, atRiskCount: 14 },
        { month: 'نوفمبر', avgGpa: 2.3, atRiskCount: 16 },
        { month: 'ديسمبر', avgGpa: 2.25, atRiskCount: 18 },
        { month: 'يناير', avgGpa: 2.28, atRiskCount: 17 },
        { month: 'فبراير', avgGpa: 2.32, atRiskCount: 15 },
      ];

      return {
        totalStudents,
        avgGpa,
        atRiskStudents,
        excellentStudents,
        avgCredits,
        departmentStats,
        gpaDistribution,
        yearDistribution,
        riskDistribution,
        monthlyTrends,
        atRiskPercentage: (atRiskStudents / totalStudents) * 100 || 0,
        excellentPercentage: (excellentStudents / totalStudents) * 100 || 0,
      };
    },
    enabled: !!user?.id,
  });

  return {
    stats,
    isLoading,
  };
};
