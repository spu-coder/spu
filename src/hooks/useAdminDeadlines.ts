import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';

export interface AdminDeadlineInput {
  title: string;
  title_ar?: string;
  description?: string;
  academic_period?: string;
  start_date: string;
  end_date: string;
  category?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  student_ids?: string[]; // إذا كان فارغاً، يتم إضافة الموعد لجميع الطلاب
  course_id?: string;
  reminder_days?: number;
}

export const useAdminDeadlines = () => {
  const { user, userRole } = useAuthStore();
  const queryClient = useQueryClient();

  const addDeadlineForStudents = useMutation({
    mutationFn: async (data: AdminDeadlineInput) => {
      if (!user?.id) throw new Error('Not authenticated');
      
      // التحقق من الصلاحيات
      if (userRole !== 'admin' && userRole !== 'advisor') {
        throw new Error('Unauthorized: Admin or Advisor role required');
      }

      // إذا لم يتم تحديد طلاب، نحصل على جميع الطلاب المتاحين
      let targetStudentIds: string[] = [];
      
      if (data.student_ids && data.student_ids.length > 0) {
        targetStudentIds = data.student_ids;
      } else {
        // الحصول على جميع الطلاب المتاحين
        const { data: nonStudents } = await supabase
          .from('user_roles')
          .select('user_id')
          .in('role', ['advisor', 'admin']);

        const nonStudentUserIds = new Set(nonStudents?.map(r => r.user_id) || []);

        // إذا كان المشرف، نحصل على الطلاب المخصصين له فقط
        if (userRole === 'advisor') {
          const { data: assignments } = await supabase
            .from('advisor_student_assignments')
            .select('student_id')
            .eq('advisor_id', user.id);

          if (assignments && assignments.length > 0) {
            targetStudentIds = assignments.map(a => a.student_id);
          } else {
            // إذا لم يكن لديه طلاب مخصصين، نحصل على جميع الطلاب
            const { data: allStudents } = await supabase
              .from('students')
              .select('id, user_id');

            if (allStudents) {
              targetStudentIds = allStudents
                .filter(s => !s.user_id || !nonStudentUserIds.has(s.user_id))
                .map(s => s.id);
            }
          }
        } else {
          // إذا كان أدمن، نحصل على جميع الطلاب
          const { data: allStudents } = await supabase
            .from('students')
            .select('id, user_id');

          if (allStudents) {
            targetStudentIds = allStudents
              .filter(s => !s.user_id || !nonStudentUserIds.has(s.user_id))
              .map(s => s.id);
          }
        }
      }

      if (targetStudentIds.length === 0) {
        throw new Error('No students found to assign deadline to');
      }

      // تحديد الحالة بناءً على التاريخ
      const now = new Date();
      const endDate = new Date(data.end_date);
      const status = endDate < now ? 'expired' : 'current';

      // إضافة الموعد لكل طالب
      const deadlinesToInsert = targetStudentIds.map(studentId => ({
        student_id: studentId,
        title: data.title,
        title_ar: data.title_ar || null,
        description: data.description || null,
        academic_period: data.academic_period || null,
        start_date: data.start_date,
        end_date: data.end_date,
        due_date: data.end_date, // للحفاظ على التوافق
        category: data.category || 'general',
        priority: data.priority || 'medium',
        is_advisor_assigned: true,
        assigned_by: user.id,
        reminder_days: data.reminder_days || 3,
        course_id: data.course_id || null,
        status: status,
      }));

      const { error } = await supabase
        .from('deadlines')
        .insert(deadlinesToInsert);

      if (error) throw error;

      return { count: targetStudentIds.length };
    },
    onSuccess: () => {
      // تحديث جميع استعلامات المواعيد
      queryClient.invalidateQueries({ queryKey: ['deadlines'] });
    },
  });

  return {
    addDeadlineForStudents,
  };
};
