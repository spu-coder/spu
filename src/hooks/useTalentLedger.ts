import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useToast } from '@/hooks/use-toast';

export interface TalentSkill {
  id: string;
  student_id: string;
  assigned_by: string | null;
  name: string;
  name_ar: string | null;
  category: string | null;
  proficiency_level: number;
  is_verified: boolean;
  is_advisor_assigned: boolean;
  source_course_id: string | null;
  created_at: string;
}

export interface TalentProject {
  id: string;
  student_id: string;
  assigned_by: string | null;
  title: string;
  title_ar: string | null;
  description: string | null;
  description_ar: string | null;
  technologies: string[];
  project_url: string | null;
  github_url: string | null;
  is_advisor_assigned: boolean;
  is_verified: boolean;
  related_course_id: string | null;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
}

export interface TalentCertificate {
  id: string;
  student_id: string;
  assigned_by: string | null;
  name: string;
  name_ar: string | null;
  issuer: string;
  issuer_ar: string | null;
  credential_id: string | null;
  credential_url: string | null;
  issue_date: string | null;
  expiry_date: string | null;
  is_advisor_assigned: boolean;
  is_verified: boolean;
  created_at: string;
}

export function useTalentLedger() {
  const { user } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Get student ID
  const { data: studentData } = useQuery({
    queryKey: ['student-for-talent', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data } = await supabase
        .from('students')
        .select('id')
        .eq('user_id', user.id)
        .single();
      return data;
    },
    enabled: !!user?.id,
  });

  // Fetch skills
  const { data: skills = [], isLoading: skillsLoading } = useQuery({
    queryKey: ['talent-skills', studentData?.id],
    queryFn: async () => {
      if (!studentData?.id) return [];
      const { data, error } = await supabase
        .from('talent_skills')
        .select('*')
        .eq('student_id', studentData.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as TalentSkill[];
    },
    enabled: !!studentData?.id,
  });

  // Fetch projects
  const { data: projects = [], isLoading: projectsLoading } = useQuery({
    queryKey: ['talent-projects', studentData?.id],
    queryFn: async () => {
      if (!studentData?.id) return [];
      const { data, error } = await supabase
        .from('talent_projects')
        .select('*')
        .eq('student_id', studentData.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as TalentProject[];
    },
    enabled: !!studentData?.id,
  });

  // Fetch certificates
  const { data: certificates = [], isLoading: certificatesLoading } = useQuery({
    queryKey: ['talent-certificates', studentData?.id],
    queryFn: async () => {
      if (!studentData?.id) return [];
      const { data, error } = await supabase
        .from('talent_certificates')
        .select('*')
        .eq('student_id', studentData.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as TalentCertificate[];
    },
    enabled: !!studentData?.id,
  });

  // Add skill mutation
  const addSkillMutation = useMutation({
    mutationFn: async (skill: Omit<TalentSkill, 'id' | 'student_id' | 'created_at'>) => {
      if (!studentData?.id) throw new Error('No student ID');
      const { data, error } = await supabase
        .from('talent_skills')
        .insert({ ...skill, student_id: studentData.id })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['talent-skills'] });
      toast({ title: 'تمت الإضافة', description: 'تمت إضافة المهارة بنجاح' });
    },
    onError: (error) => {
      toast({ title: 'خطأ', description: error.message, variant: 'destructive' });
    },
  });

  // Add project mutation
  const addProjectMutation = useMutation({
    mutationFn: async (project: Omit<TalentProject, 'id' | 'student_id' | 'created_at'>) => {
      if (!studentData?.id) throw new Error('No student ID');
      const { data, error } = await supabase
        .from('talent_projects')
        .insert({ ...project, student_id: studentData.id })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['talent-projects'] });
      toast({ title: 'تمت الإضافة', description: 'تم إضافة المشروع بنجاح' });
    },
    onError: (error) => {
      toast({ title: 'خطأ', description: error.message, variant: 'destructive' });
    },
  });

  // Add certificate mutation
  const addCertificateMutation = useMutation({
    mutationFn: async (cert: Omit<TalentCertificate, 'id' | 'student_id' | 'created_at'>) => {
      if (!studentData?.id) throw new Error('No student ID');
      const { data, error } = await supabase
        .from('talent_certificates')
        .insert({ ...cert, student_id: studentData.id })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['talent-certificates'] });
      toast({ title: 'تمت الإضافة', description: 'تمت إضافة الشهادة بنجاح' });
    },
    onError: (error) => {
      toast({ title: 'خطأ', description: error.message, variant: 'destructive' });
    },
  });

  // Delete mutations
  const deleteSkillMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('talent_skills').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['talent-skills'] });
      toast({ title: 'تم الحذف', description: 'تم حذف المهارة' });
    },
  });

  const deleteProjectMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('talent_projects').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['talent-projects'] });
      toast({ title: 'تم الحذف', description: 'تم حذف المشروع' });
    },
  });

  const deleteCertificateMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('talent_certificates').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['talent-certificates'] });
      toast({ title: 'تم الحذف', description: 'تم حذف الشهادة' });
    },
  });

  const stats = {
    totalSkills: skills.length,
    verifiedSkills: skills.filter(s => s.is_verified).length,
    advisorAssignedSkills: skills.filter(s => s.is_advisor_assigned).length,
    totalProjects: projects.length,
    totalCertificates: certificates.length,
  };

  return {
    studentId: studentData?.id,
    skills,
    projects,
    certificates,
    stats,
    isLoading: skillsLoading || projectsLoading || certificatesLoading,
    addSkill: addSkillMutation.mutate,
    addProject: addProjectMutation.mutate,
    addCertificate: addCertificateMutation.mutate,
    deleteSkill: deleteSkillMutation.mutate,
    deleteProject: deleteProjectMutation.mutate,
    deleteCertificate: deleteCertificateMutation.mutate,
    isAdding: addSkillMutation.isPending || addProjectMutation.isPending || addCertificateMutation.isPending,
  };
}
