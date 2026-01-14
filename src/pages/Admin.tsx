import { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardGlass, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AnimatedBackground } from '@/components/ui/animated-background';
import { useAuthStore } from '@/stores/authStore';
import { supabase } from '@/integrations/supabase/client';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  Users, BookOpen, Settings, Shield, Search, Plus, Edit, Trash2, 
  BarChart3, Activity, Database, Bell, Lock, Globe,
  Download, RefreshCw, CheckCircle, XCircle, AlertTriangle, Send, Upload, Palette, GraduationCap, Network,   Trophy,
  MessageSquare, UserPlus, Info, FileSpreadsheet, Filter,
  Crown, Medal, Star, Clock
} from 'lucide-react';
import { StudentImportCenter } from '@/components/admin/StudentImportCenter';
import { CourseDataImport } from '@/components/admin/CourseDataImport';
import { AdvisorAssignments } from '@/components/admin/AdvisorAssignments';
import { RAGDocumentUpload } from '@/components/admin/RAGDocumentUpload';
import { Neo4jDataSync } from '@/components/admin/Neo4jDataSync';
import { AppCustomization } from '@/components/admin/AppCustomization';
import { StudyPlansManagement } from '@/components/admin/StudyPlansManagement';
import { DegreePlanManager } from '@/components/admin/DegreePlanManager';
import { RegulationsTextInput } from '@/components/admin/RegulationsTextInput';
import { SpecializationRequests } from '@/components/admin/SpecializationRequests';
import { usePeerMatching } from '@/hooks/usePeerMatching';
import { useQuery } from '@tanstack/react-query';
import { AchievementsManagement } from '@/components/admin/AchievementsManagement';
import { ChatSettings } from '@/components/admin/ChatSettings';
import { useLanguageStore } from '@/stores/languageStore';
import { useAdminUsers, useAdminCourses, useSendNotification } from '@/hooks/useAdminData';
import { toast } from 'sonner';
import { useLeaderboard } from '@/hooks/useLeaderboard';
import { cn } from '@/lib/utils';

interface Course {
  id: string;
  code: string;
  name: string;
  name_ar: string | null;
  department: string;
  credits: number;
  is_active: boolean;
  created_at: string;
}

// Admin Group Members List Component
function AdminGroupMembersList({ groupId, onRemove, isRTL }: { groupId: string; onRemove: (studentId: string) => void; isRTL: boolean }) {
  const { data: members = [], isLoading, refetch } = useQuery({
    queryKey: ['group-members-admin', groupId],
    queryFn: async () => {
      // First get all members
      const { data: membersData, error: membersError } = await supabase
        .from('study_group_members')
        .select('id, student_id, role, joined_at')
        .eq('group_id', groupId)
        .order('joined_at', { ascending: true });
      
      if (membersError) {
        console.error('Error fetching members:', membersError);
        throw membersError;
      }
      
      if (!membersData || membersData.length === 0) {
        return [];
      }

      // Get student IDs
      const studentIds = membersData.map(m => m.student_id).filter(Boolean);
      
      if (studentIds.length === 0) {
        return [];
      }

      // Get students with profiles
      const { data: studentsData, error: studentsError } = await supabase
        .from('students')
        .select(`
          id,
          student_id,
          department,
          major,
          year_level,
          gpa,
          user_id
        `)
        .in('id', studentIds);
      
      if (studentsError) {
        console.error('Error fetching students:', studentsError);
        throw studentsError;
      }

      // Get user IDs for profiles
      const userIds = studentsData?.map(s => s.user_id).filter(Boolean) || [];
      
      if (userIds.length === 0) {
        return membersData.map((m: any) => ({
          ...m,
          student: studentsData?.find((s: any) => s.id === m.student_id),
          profile: null,
        }));
      }

      // Get profiles
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, full_name, full_name_ar, avatar_url')
        .in('user_id', userIds);
      
      if (profilesError) {
        console.error('Error fetching profiles:', profilesError);
        // Continue even if profiles fail
      }

      // Combine data
      return membersData.map((member: any) => {
        const student = studentsData?.find((s: any) => s.id === member.student_id);
        const profile = profilesData?.find((p: any) => p.user_id === student?.user_id);
        
        return {
          ...member,
          student,
          profile,
        };
      });
    },
    enabled: !!groupId,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });

  // Refetch when groupId changes
  useEffect(() => {
    if (groupId) {
      refetch();
    }
  }, [groupId, refetch]);

  if (isLoading) {
    return (
      <div className="text-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
        <p className="text-sm text-muted-foreground mt-4">{isRTL ? 'جاري تحميل الأعضاء...' : 'Loading members...'}</p>
      </div>
    );
  }

  if (members.length === 0) {
    return (
      <div className="text-center py-8">
        <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4 opacity-50" />
        <p className="text-sm text-muted-foreground">{isRTL ? 'لا يوجد أعضاء في هذه المجموعة' : 'No members in this group'}</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {members.map((member: any) => {
        const student = member.student;
        const profile = member.profile;
        const memberName = isRTL && profile?.full_name_ar ? profile.full_name_ar : (profile?.full_name || student?.student_id || 'عضو غير معروف');
        const roleLabel = member.role === 'owner' 
          ? (isRTL ? 'المالك' : 'Owner')
          : member.role === 'admin'
          ? (isRTL ? 'مدير' : 'Admin')
          : (isRTL ? 'عضو' : 'Member');
        
        return (
          <div key={member.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted/70 transition-colors">
            <div className="flex items-center gap-3 flex-1">
              <Avatar className="h-10 w-10">
                <AvatarImage src={profile?.avatar_url || undefined} />
                <AvatarFallback className="bg-primary/10 text-primary">
                  {memberName.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium truncate">{memberName}</p>
                  <Badge variant={member.role === 'owner' ? 'default' : member.role === 'admin' ? 'secondary' : 'outline'} className="text-xs">
                    {roleLabel}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-2 mt-1">
                  {student?.student_id && (
                    <p className="text-xs text-muted-foreground">{isRTL ? 'الرقم الجامعي:' : 'ID:'} {student.student_id}</p>
                  )}
                  {student?.department && (
                    <p className="text-xs text-muted-foreground">• {student.department}</p>
                  )}
                  {student?.major && (
                    <p className="text-xs text-muted-foreground">• {student.major}</p>
                  )}
                  {student?.year_level && (
                    <p className="text-xs text-muted-foreground">• {isRTL ? `السنة ${student.year_level}` : `Year ${student.year_level}`}</p>
                  )}
                </div>
                {member.joined_at && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {isRTL ? 'انضم في:' : 'Joined:'} {new Date(member.joined_at).toLocaleDateString(isRTL ? 'ar-SA' : 'en-US')}
                  </p>
                )}
              </div>
            </div>
            {member.role !== 'owner' && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  if (confirm(isRTL ? `هل تريد إزالة ${memberName} من المجموعة؟` : `Remove ${memberName} from group?`)) {
                    onRemove(student.id);
                  }
                }}
                className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20"
              >
                <XCircle className="h-4 w-4" />
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}

// Admin Add Member List Component
function AdminAddMemberList({ 
  peers, 
  groupId, 
  onAdd, 
  isRTL 
}: { 
  peers: any[]; 
  groupId: string; 
  onAdd: (studentId: string) => void; 
  isRTL: boolean;
}) {
  const { data: currentMembers = [] } = useQuery({
    queryKey: ['group-members-admin', groupId],
    queryFn: async () => {
      const { data } = await supabase
        .from('study_group_members')
        .select('student_id')
        .eq('group_id', groupId);
      return data?.map(m => m.student_id) || [];
    },
    enabled: !!groupId,
  });

  const availablePeers = peers.filter(p => !currentMembers.includes(p.id));

  if (availablePeers.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-4">{isRTL ? 'لا يوجد طلاب متاحين' : 'No available students'}</p>;
  }

  return (
    <div className="space-y-2">
      {availablePeers.map((peer) => {
        const peerName = isRTL && peer.nameAr ? peer.nameAr : peer.name;
        
        return (
          <div
            key={peer.id}
            className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <Avatar className="h-10 w-10">
                <AvatarImage src={peer.avatarUrl || undefined} />
                <AvatarFallback>{peerName.charAt(0)}</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-medium">{peerName}</p>
                <p className="text-xs text-muted-foreground">{peer.studentId || ''} • {peer.department}</p>
              </div>
            </div>
            <Button
              size="sm"
              onClick={() => onAdd(peer.id)}
            >
              <UserPlus className="h-4 w-4 mr-2" />
              {isRTL ? 'إضافة' : 'Add'}
            </Button>
          </div>
        );
      })}
    </div>
  );
}

const Admin = () => {
  const { language, t } = useLanguageStore();
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const isRTL = language === 'ar';
  const [searchParams, setSearchParams] = useSearchParams();
  const currentTab = searchParams.get('tab');
  
  const { users, isLoading: usersLoading, updateUserRole } = useAdminUsers();
  const { courses, isLoading: coursesLoading, addCourse, updateCourse, deleteCourse, refetch: refetchCourses } = useAdminCourses();
  const { sendNotification, sendBulkNotifications } = useSendNotification();
  const { studyGroups, addMember, removeMember, deleteGroup, peers, isLoading: groupsLoading } = usePeerMatching();

  const [searchQuery, setSearchQuery] = useState('');
  const [profile, setProfile] = useState<{ full_name: string; full_name_ar: string | null; avatar_url: string | null } | null>(null);

  // Fetch admin profile
  useEffect(() => {
    const fetchProfile = async () => {
      if (!user) return;
      const { data } = await supabase
        .from('profiles')
        .select('full_name, full_name_ar, avatar_url')
        .eq('user_id', user.id)
        .maybeSingle();
      if (data) setProfile(data);
    };
    fetchProfile();
  }, [user]);

  // Get greeting
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return isRTL ? 'صباح الخير' : 'Good Morning';
    if (hour < 18) return isRTL ? 'مساء الخير' : 'Good Afternoon';
    return isRTL ? 'مساء الخير' : 'Good Evening';
  };

  const displayName = isRTL 
    ? (profile?.full_name_ar || profile?.full_name || user?.email?.split('@')[0] || 'مدير')
    : (profile?.full_name || user?.email?.split('@')[0] || 'Admin');
  const [selectedRole, setSelectedRole] = useState('all');
  const [isAddCourseOpen, setIsAddCourseOpen] = useState(false);
  const [isEditCourseOpen, setIsEditCourseOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [isNotifyOpen, setIsNotifyOpen] = useState(false);
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState(currentTab || '');
  const [selectedGroupForManagement, setSelectedGroupForManagement] = useState<any>(null);
  const [showGroupMembersDialog, setShowGroupMembersDialog] = useState(false);
  const [showAddMemberDialog, setShowAddMemberDialog] = useState(false);
  
  // Study Groups filters and search
  const [groupSearchQuery, setGroupSearchQuery] = useState('');
  const [groupCourseFilter, setGroupCourseFilter] = useState<string>('all');
  const [groupStatusFilter, setGroupStatusFilter] = useState<string>('all');
  const [groupViewMode, setGroupViewMode] = useState<'grid' | 'table'>('grid');
  
  // Courses management state
  const [courseSearchQuery, setCourseSearchQuery] = useState('');
  const [selectedDepartmentFilter, setSelectedDepartmentFilter] = useState('all');
  const [departments, setDepartments] = useState<string[]>([]);
  const [isCSVImportOpen, setIsCSVImportOpen] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvImportMode, setCsvImportMode] = useState<'add' | 'update' | 'both'>('both');

  // Update active tab when URL changes
  useEffect(() => {
    const tab = searchParams.get('tab') || '';
    setActiveTab(tab);
  }, [searchParams]);

  // Update URL when tab changes
  const handleTabChange = (value: string) => {
    setActiveTab(value);
    setSearchParams({ tab: value });
  };

  // Admin action cards configuration
  const adminActions = [
    { 
      icon: Users, 
      labelAr: 'المستخدمين', 
      labelEn: 'Users', 
      path: '/admin?tab=users', 
      gradient: 'from-blue-500 to-cyan-500', 
      shadow: 'shadow-blue-500/20' 
    },
    { 
      icon: BookOpen, 
      labelAr: 'المقررات', 
      labelEn: 'Courses', 
      path: '/admin?tab=courses', 
      gradient: 'from-emerald-500 to-teal-600', 
      shadow: 'shadow-emerald-500/20' 
    },
    { 
      icon: Upload, 
      labelAr: 'استيراد الطلاب والسجلات', 
      labelEn: 'Import Students & Records', 
      path: '/admin?tab=import-students', 
      gradient: 'from-purple-500 to-pink-600', 
      shadow: 'shadow-purple-500/20' 
    },
    { 
      icon: FileSpreadsheet, 
      labelAr: 'استيراد المقررات', 
      labelEn: 'Import Courses', 
      path: '/admin?tab=import-courses', 
      gradient: 'from-indigo-500 to-blue-600', 
      shadow: 'shadow-indigo-500/20' 
    },
    { 
      icon: Shield, 
      labelAr: 'تعيينات المشرفين', 
      labelEn: 'Advisor Assignments', 
      path: '/admin?tab=assignments', 
      gradient: 'from-amber-500 to-orange-600', 
      shadow: 'shadow-amber-500/20' 
    },
    { 
      icon: Database, 
      labelAr: 'قاعدة المعرفة', 
      labelEn: 'Knowledge Base', 
      path: '/admin?tab=rag-documents', 
      gradient: 'from-violet-500 to-purple-600', 
      shadow: 'shadow-violet-500/20' 
    },
    { 
      icon: Network, 
      labelAr: 'مزامنة Neo4j', 
      labelEn: 'Neo4j Sync', 
      path: '/admin?tab=neo4j-sync', 
      gradient: 'from-cyan-500 to-blue-600', 
      shadow: 'shadow-cyan-500/20' 
    },
    { 
      icon: Palette, 
      labelAr: 'تخصيص المظهر', 
      labelEn: 'Customization', 
      path: '/admin?tab=customization', 
      gradient: 'from-pink-500 to-rose-600', 
      shadow: 'shadow-pink-500/20' 
    },
    { 
      icon: GraduationCap, 
      labelAr: 'طلبات التخصص', 
      labelEn: 'Specialization Requests', 
      path: '/admin?tab=specialization-requests', 
      gradient: 'from-green-500 to-emerald-600', 
      shadow: 'shadow-green-500/20' 
    },
    { 
      icon: Trophy, 
      labelAr: 'الإنجازات', 
      labelEn: 'Achievements', 
      path: '/admin?tab=achievements', 
      gradient: 'from-yellow-500 to-orange-600', 
      shadow: 'shadow-yellow-500/20' 
    },
    { 
      icon: Users, 
      labelAr: 'مجموعات الدراسة', 
      labelEn: 'Study Groups', 
      path: '/admin?tab=study-groups', 
      gradient: 'from-teal-500 to-cyan-600', 
      shadow: 'shadow-teal-500/20' 
    },
    { 
      icon: MessageSquare, 
      labelAr: 'إعدادات الدردشة', 
      labelEn: 'Chat Settings', 
      path: '/admin?tab=chat-settings', 
      gradient: 'from-indigo-500 to-purple-600', 
      shadow: 'shadow-indigo-500/20' 
    },
    { 
      icon: Settings, 
      labelAr: 'الإعدادات', 
      labelEn: 'Settings', 
      path: '/admin?tab=settings', 
      gradient: 'from-slate-500 to-gray-600', 
      shadow: 'shadow-slate-500/20' 
    },
    { 
      icon: GraduationCap, 
      labelAr: 'الخطط الدراسية', 
      labelEn: 'Study Plans', 
      path: '/admin?tab=study-plans', 
      gradient: 'from-blue-600 to-indigo-700', 
      shadow: 'shadow-blue-600/20' 
    },
  ];

  // New course form state
  const [newCourse, setNewCourse] = useState({
    code: '',
    name: '',
    name_ar: '',
    department: '',
    credits: 3,
    year_level: 1,
    semester: '',
    hours_theory: 2,
    hours_lab: 0,
    description: '',
    description_ar: '',
    is_active: true,
  });
  
  // Fetch unique departments from courses
  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        const { data, error } = await supabase
          .from('courses')
          .select('department')
          .not('department', 'is', null);
        
        if (error) throw error;
        
        const uniqueDepartments = [...new Set((data || []).map(c => c.department))].sort();
        setDepartments(uniqueDepartments);
      } catch (error) {
        console.error('Error fetching departments:', error);
      }
    };
    
    fetchDepartments();
  }, [courses]);

  // Notification form state
  const [notification, setNotification] = useState({
    title: '',
    title_ar: '',
    message: '',
    message_ar: '',
    type: 'info',
  });

  const stats = [
    { label: isRTL ? 'إجمالي المستخدمين' : 'Total Users', value: users.length.toString(), icon: Users, color: 'text-blue-500 dark:text-blue-400', bg: 'bg-blue-500/10 dark:bg-blue-500/20', gradient: 'from-blue-500 to-cyan-500' },
    { label: isRTL ? 'المقررات النشطة' : 'Active Courses', value: courses.filter(c => c.is_active).length.toString(), icon: BookOpen, color: 'text-green-500 dark:text-green-400', bg: 'bg-green-500/10 dark:bg-green-500/20', gradient: 'from-green-500 to-emerald-500' },
    { label: isRTL ? 'المشرفين' : 'Advisors', value: users.filter(u => u.role === 'advisor').length.toString(), icon: Shield, color: 'text-purple-500 dark:text-purple-400', bg: 'bg-purple-500/10 dark:bg-purple-500/20', gradient: 'from-purple-500 to-pink-500' },
    { label: isRTL ? 'الطلاب' : 'Students', value: users.filter(u => u.role === 'student').length.toString(), icon: Activity, color: 'text-orange-500 dark:text-orange-400', bg: 'bg-orange-500/10 dark:bg-orange-500/20', gradient: 'from-orange-500 to-red-500' },
  ];

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.full_name.includes(searchQuery) || user.email.includes(searchQuery);
    const matchesRole = selectedRole === 'all' || user.role === selectedRole;
    return matchesSearch && matchesRole;
  });
  
  // Filter courses based on search and department
  const filteredCourses = courses.filter(course => {
    const matchesSearch = !courseSearchQuery || 
      course.code.toLowerCase().includes(courseSearchQuery.toLowerCase()) ||
      course.name.toLowerCase().includes(courseSearchQuery.toLowerCase()) ||
      (course.name_ar && course.name_ar.includes(courseSearchQuery)) ||
      course.department.toLowerCase().includes(courseSearchQuery.toLowerCase());
    const matchesDepartment = selectedDepartmentFilter === 'all' || course.department === selectedDepartmentFilter;
    return matchesSearch && matchesDepartment;
  });
  
  // Calculate course statistics
  const courseStats = {
    total: courses.length,
    active: courses.filter(c => c.is_active).length,
    inactive: courses.filter(c => !c.is_active).length,
    byDepartment: departments.reduce((acc, dept) => {
      acc[dept] = courses.filter(c => c.department === dept).length;
      return acc;
    }, {} as Record<string, number>),
  };

  const getRoleBadge = (role: string) => {
    const styles = {
      student: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
      advisor: 'bg-purple-500/10 text-purple-500 border-purple-500/20',
      admin: 'bg-red-500/10 text-red-500 border-red-500/20',
    };
    const labels = { student: 'طالب', advisor: 'مشرف', admin: 'مدير' };
    return <Badge variant="outline" className={styles[role as keyof typeof styles]}>{labels[role as keyof typeof labels]}</Badge>;
  };

  const handleAddCourse = async () => {
    if (!newCourse.code || !newCourse.name || !newCourse.department) {
      toast.error('الرجاء ملء جميع الحقول المطلوبة');
      return;
    }
    try {
      await addCourse(newCourse);
      setIsAddCourseOpen(false);
      setNewCourse({ 
        code: '', 
        name: '', 
        name_ar: '', 
        department: '', 
        credits: 3,
        year_level: 1,
        semester: '',
        hours_theory: 2,
        hours_lab: 0,
        description: '',
        description_ar: '',
        is_active: true,
      });
    } catch (error) {
      // Error handled in hook
    }
  };

  const handleEditCourse = (course: Course) => {
    setEditingCourse(course);
    setNewCourse({
      code: course.code,
      name: course.name,
      name_ar: course.name_ar || '',
      department: course.department,
      credits: course.credits,
      year_level: (course as any).year_level || 1,
      semester: (course as any).semester || '',
      hours_theory: (course as any).hours_theory || 2,
      hours_lab: (course as any).hours_lab || 0,
      description: (course as any).description || '',
      description_ar: (course as any).description_ar || '',
      is_active: course.is_active,
    });
    setIsEditCourseOpen(true);
  };

  const handleUpdateCourse = async () => {
    if (!editingCourse || !newCourse.code || !newCourse.name || !newCourse.department) {
      toast.error(isRTL ? 'الرجاء ملء جميع الحقول المطلوبة' : 'Please fill all required fields');
      return;
    }
    try {
      await updateCourse(editingCourse.id, {
        code: newCourse.code,
        name: newCourse.name,
        name_ar: newCourse.name_ar || null,
        department: newCourse.department,
        credits: newCourse.credits,
        year_level: newCourse.year_level,
        semester: newCourse.semester || null,
        hours_theory: newCourse.hours_theory,
        hours_lab: newCourse.hours_lab,
        description: newCourse.description || null,
        description_ar: newCourse.description_ar || null,
        is_active: newCourse.is_active,
      });
      setIsEditCourseOpen(false);
      setEditingCourse(null);
      setNewCourse({ 
        code: '', 
        name: '', 
        name_ar: '', 
        department: '', 
        credits: 3,
        year_level: 1,
        semester: '',
        hours_theory: 2,
        hours_lab: 0,
        description: '',
        description_ar: '',
        is_active: true,
      });
    } catch (error) {
      // Error handled in hook
    }
  };
  
  // CSV Import/Export functions
  const downloadCSVTemplate = () => {
    const headers = ['code', 'name', 'name_ar', 'department', 'credits', 'year_level', 'semester', 'hours_theory', 'hours_lab', 'description', 'description_ar', 'is_active'];
    const csvContent = headers.join(',') + '\n' + 
      'CS101,Introduction to Programming,مقدمة في البرمجة,هندسة المعلوماتية,3,1,fall,2,2,Basic programming concepts,مفاهيم البرمجة الأساسية,true';
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'courses_template.csv';
    link.click();
    toast.success(isRTL ? 'تم تحميل القالب بنجاح' : 'Template downloaded successfully');
  };
  
  const exportCoursesToCSV = () => {
    const headers = ['code', 'name', 'name_ar', 'department', 'credits', 'year_level', 'semester', 'hours_theory', 'hours_lab', 'description', 'description_ar', 'is_active'];
    const rows = courses.map(c => [
      c.code,
      c.name,
      c.name_ar || '',
      c.department,
      c.credits.toString(),
      (c as any).year_level?.toString() || '1',
      (c as any).semester || '',
      (c as any).hours_theory?.toString() || '2',
      (c as any).hours_lab?.toString() || '0',
      (c as any).description || '',
      (c as any).description_ar || '',
      c.is_active ? 'true' : 'false',
    ]);
    
    const csvContent = [headers, ...rows].map(row => 
      row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')
    ).join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `courses_export_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    toast.success(isRTL ? `تم تصدير ${courses.length} مقرر بنجاح` : `Exported ${courses.length} courses successfully`);
  };
  
  const parseCSV = (csvText: string): any[] => {
    const lines = csvText.split('\n').filter(line => line.trim());
    if (lines.length < 2) return [];
    
    // Parse headers
    const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));
    const rows: any[] = [];
    
    // Simple CSV parser - handles quoted fields
    const parseLine = (line: string): string[] => {
      const result: string[] = [];
      let current = '';
      let inQuotes = false;
      
      for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++; // Skip next quote
          } else {
            inQuotes = !inQuotes;
          }
        } else if (char === ',' && !inQuotes) {
          result.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      result.push(current.trim());
      return result;
    };
    
    for (let i = 1; i < lines.length; i++) {
      const values = parseLine(lines[i]);
      if (values.length < headers.length) continue;
      
      const row: any = {};
      headers.forEach((header, index) => {
        row[header] = (values[index] || '').replace(/^"|"$/g, '').replace(/""/g, '"');
      });
      rows.push(row);
    }
    
    return rows;
  };
  
  const handleCSVImport = async () => {
    if (!csvFile) {
      toast.error(isRTL ? 'الرجاء اختيار ملف CSV' : 'Please select a CSV file');
      return;
    }
    
    try {
      const text = await csvFile.text();
      const rows = parseCSV(text);
      
      if (rows.length === 0) {
        toast.error(isRTL ? 'الملف فارغ أو غير صحيح' : 'File is empty or invalid');
        return;
      }
      
      let successCount = 0;
      let errorCount = 0;
      const errors: string[] = [];
      
      for (const row of rows) {
        try {
          const courseData: any = {
            code: row.code?.trim(),
            name: row.name?.trim(),
            name_ar: row.name_ar?.trim() || null,
            department: row.department?.trim(),
            credits: parseInt(row.credits) || 3,
            year_level: parseInt(row.year_level) || 1,
            semester: row.semester?.trim() || null,
            hours_theory: parseInt(row.hours_theory) || 2,
            hours_lab: parseInt(row.hours_lab) || 0,
            description: row.description?.trim() || null,
            description_ar: row.description_ar?.trim() || null,
            is_active: row.is_active?.toLowerCase() === 'true' || row.is_active === '1',
          };
          
          if (!courseData.code || !courseData.name || !courseData.department) {
            errors.push(`${row.code || 'Unknown'}: Missing required fields`);
            errorCount++;
            continue;
          }
          
          // Check if course exists
          const { data: existing } = await supabase
            .from('courses')
            .select('id')
            .eq('code', courseData.code)
            .maybeSingle();
          
          if (existing) {
            if (csvImportMode === 'add') {
              errors.push(`${courseData.code}: Already exists (skipped)`);
              errorCount++;
              continue;
            }
            // Update existing
            const { error } = await supabase
              .from('courses')
              .update(courseData)
              .eq('code', courseData.code);
            if (error) throw error;
            successCount++;
          } else {
            if (csvImportMode === 'update') {
              errors.push(`${courseData.code}: Not found (skipped)`);
              errorCount++;
              continue;
            }
            // Insert new
            const { error } = await supabase
              .from('courses')
              .insert(courseData);
            if (error) throw error;
            successCount++;
          }
        } catch (error: any) {
          errors.push(`${row.code || 'Unknown'}: ${error.message}`);
          errorCount++;
        }
      }
      
      // Refresh courses
      await refetchCourses();
      
      if (successCount > 0) {
        toast.success(isRTL ? `تم ${csvImportMode === 'both' ? 'إضافة/تحديث' : csvImportMode === 'add' ? 'إضافة' : 'تحديث'} ${successCount} مقرر بنجاح` : `Successfully ${csvImportMode === 'both' ? 'added/updated' : csvImportMode === 'add' ? 'added' : 'updated'} ${successCount} courses`);
      }
      
      if (errorCount > 0) {
        toast.warning(isRTL ? `فشل ${errorCount} مقرر. تحقق من الأخطاء أدناه` : `${errorCount} courses failed. Check errors below`);
        console.error('Import errors:', errors);
      }
      
      setIsCSVImportOpen(false);
      setCsvFile(null);
    } catch (error: any) {
      toast.error(isRTL ? `فشل استيراد الملف: ${error.message}` : `Import failed: ${error.message}`);
    }
  };

  const handleSendNotification = async () => {
    if (!notification.title || !notification.message) {
      toast.error('الرجاء ملء عنوان ورسالة الإشعار');
      return;
    }
    
    if (selectedUsers.length === 0) {
      toast.error('الرجاء اختيار مستخدم واحد على الأقل');
      return;
    }

    try {
      await sendBulkNotifications(selectedUsers, notification);
      setIsNotifyOpen(false);
      setSelectedUsers([]);
      setNotification({ title: '', title_ar: '', message: '', message_ar: '', type: 'info' });
    } catch (error) {
      // Error handled in hook
    }
  };

  const toggleUserSelection = (userId: string) => {
    setSelectedUsers(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const selectAllUsers = () => {
    if (selectedUsers.length === filteredUsers.length) {
      setSelectedUsers([]);
    } else {
      setSelectedUsers(filteredUsers.map(u => u.user_id));
    }
  };

  return (
    <MainLayout>
      <AnimatedBackground />
      <div className="relative min-h-screen">
        <div className="container mx-auto space-y-6 p-4 md:p-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="relative z-10 space-y-6"
          >
            {/* Welcome Header */}
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="relative"
            >
              <CardGlass className="relative overflow-hidden border-primary/20">
                <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-secondary/5 to-primary/5" />
                <CardContent className="relative p-6 md:p-8">
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <Avatar className="h-16 w-16 md:h-20 md:w-20 border-2 border-primary/30">
                        <AvatarImage src={profile?.avatar_url || undefined} />
                        <AvatarFallback className="bg-gradient-to-br from-primary to-secondary text-white text-xl md:text-2xl">
                          {displayName.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-primary via-purple-500 to-pink-500 bg-clip-text text-transparent">
                          {getGreeting()}, {displayName} 👋
                        </h1>
                        <p className="text-muted-foreground mt-1">
                          {isRTL ? 'لوحة إدارة النظام الكاملة' : 'Complete System Administration Dashboard'}
                        </p>
                      </div>
                    </div>
                    {!currentTab && (
                      <div className="flex gap-2">
                        <Dialog open={isNotifyOpen} onOpenChange={setIsNotifyOpen}>
                          <DialogTrigger asChild>
                            <Button 
                              variant="outline" 
                              size="sm" 
                              disabled={selectedUsers.length === 0}
                              className="transition-all hover:shadow-md hover:-translate-y-0.5"
                            >
                              <Send className={`w-4 h-4 ${isRTL ? 'mr-2' : 'ml-2'}`} />
                              {t('إرسال إشعار', 'Send Notification')} ({selectedUsers.length})
                            </Button>
                          </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{t('إرسال إشعار جماعي', 'Send Bulk Notification')}</DialogTitle>
                    <DialogDescription>{t('سيتم إرسال الإشعار للمستخدمين المحددين', 'Notification will be sent to selected users')}</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label>{t('العنوان (عربي)', 'Title (Arabic)')}</Label>
                      <Input 
                        value={notification.title_ar}
                        onChange={(e) => setNotification(prev => ({ ...prev, title_ar: e.target.value, title: e.target.value }))}
                        placeholder="عنوان الإشعار"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>{t('الرسالة (عربي)', 'Message (Arabic)')}</Label>
                      <Input 
                        value={notification.message_ar}
                        onChange={(e) => setNotification(prev => ({ ...prev, message_ar: e.target.value, message: e.target.value }))}
                        placeholder="نص الإشعار"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>{t('النوع', 'Type')}</Label>
                      <Select value={notification.type} onValueChange={(v) => setNotification(prev => ({ ...prev, type: v }))}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="info">{t('معلومات', 'Info')}</SelectItem>
                          <SelectItem value="warning">{t('تحذير', 'Warning')}</SelectItem>
                          <SelectItem value="success">{t('نجاح', 'Success')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsNotifyOpen(false)}>{t('إلغاء', 'Cancel')}</Button>
                    <Button 
                      onClick={handleSendNotification}
                      className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-500 dark:via-purple-500 dark:to-pink-500 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-0.5"
                    >
                      <Send className={`w-4 h-4 ${isRTL ? 'mr-2' : 'ml-2'}`} />
                      {t('إرسال', 'Send')}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
                      </div>
                    )}
                  </div>
                </CardContent>
              </CardGlass>
            </motion.div>

            {/* Stats Cards */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="grid grid-cols-2 md:grid-cols-4 gap-4"
            >
              {stats.map((stat, index) => (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, y: 20, scale: 0.9 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ delay: index * 0.1, duration: 0.3 }}
                  whileHover={{ scale: 1.05, y: -5 }}
                  className="cursor-pointer"
                >
                  <CardGlass className="hover:shadow-xl transition-all duration-300 overflow-hidden relative group">
                    <div className={`absolute inset-0 bg-gradient-to-br ${stat.gradient} opacity-0 group-hover:opacity-10 transition-opacity duration-300`} />
                    <CardContent className="p-5 relative z-10">
                      <div className={`flex items-center gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
                        <div className={`p-3 rounded-xl ${stat.bg} shadow-md group-hover:shadow-lg transition-all duration-300`}>
                          <stat.icon className={`w-6 h-6 ${stat.color}`} />
                        </div>
                        <div className={`flex-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                          <p className="text-3xl font-bold text-foreground mb-1">{stat.value}</p>
                          <p className="text-xs md:text-sm text-muted-foreground font-medium">{stat.label}</p>
                        </div>
                      </div>
                    </CardContent>
                  </CardGlass>
                </motion.div>
              ))}
            </motion.div>

            {/* Quick Actions Cards - Only show when no tab is selected */}
            {!currentTab && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.2 }}
                className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4"
              >
                {adminActions.map((action, i) => (
                  <motion.div
                    key={action.path}
                    initial={{ opacity: 0, y: 20, rotateX: -15 }}
                    animate={{ opacity: 1, y: 0, rotateX: 0 }}
                    transition={{ delay: 0.2 + i * 0.08, type: "spring", stiffness: 100 }}
                    whileHover={{ 
                      y: -8, 
                      scale: 1.05,
                      rotateX: 5,
                      rotateY: i % 2 === 0 ? 5 : -5,
                    }}
                    whileTap={{ scale: 0.98 }}
                    style={{ transformStyle: 'preserve-3d', perspective: '1000px' }}
                  >
                    <div
                      className={`cursor-pointer transition-all duration-500 group relative overflow-hidden rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border border-white/20 dark:border-white/10 shadow-xl ${action.shadow} hover:shadow-2xl`}
                      onClick={() => navigate(action.path)}
                    >
                      {/* Animated gradient background */}
                      <div className={`absolute inset-0 bg-gradient-to-br ${action.gradient} opacity-0 group-hover:opacity-10 transition-opacity duration-500`} />
                      
                      {/* Shine effect */}
                      <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                        <div className="absolute inset-0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000 bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                      </div>
                      
                      <CardContent className="flex flex-col items-center gap-3 p-6 text-center relative z-10">
                        <motion.div 
                          className={`rounded-2xl bg-gradient-to-br ${action.gradient} p-4 text-white shadow-lg ${action.shadow}`}
                          whileHover={{ rotate: [0, -10, 10, 0], scale: 1.1 }}
                          transition={{ duration: 0.5 }}
                        >
                          <action.icon className="h-7 w-7" />
                        </motion.div>
                        <span className="text-sm font-bold">{isRTL ? action.labelAr : action.labelEn}</span>
                      </CardContent>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            )}

            {/* Main Content Tabs - Only show when a tab is selected */}
            {currentTab && (
              <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
              <div className="flex items-center justify-between mb-4">
                <Button
                  variant="outline"
                  onClick={() => navigate('/admin')}
                  className="mb-4"
                >
                  {isRTL ? '← العودة إلى لوحة التحكم' : '← Back to Dashboard'}
                </Button>
              </div>
              <TabsList className="bg-muted/50 dark:bg-muted/30 p-1 backdrop-blur-sm border border-border/50 shadow-sm flex flex-row flex-wrap w-full gap-1 h-auto overflow-x-auto">
                <TabsTrigger value="users" className="flex items-center justify-center gap-2 whitespace-nowrap">
                  <Users className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">{t('المستخدمين', 'Users')}</span>
                </TabsTrigger>
                <TabsTrigger value="courses" className="flex items-center justify-center gap-2 whitespace-nowrap">
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">{t('المقررات', 'Courses')}</span>
                </TabsTrigger>
                <TabsTrigger value="import-students" className="flex items-center justify-center gap-2 whitespace-nowrap">
                  <Upload className="w-4 h-4 shrink-0" />
                  <span className="hidden md:inline">{t('استيراد الطلاب والسجلات', 'Import Students & Records')}</span>
                </TabsTrigger>
                <TabsTrigger value="import-courses" className="flex items-center justify-center gap-2 whitespace-nowrap">
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span className="hidden md:inline">{t('استيراد المقررات', 'Import Courses')}</span>
                </TabsTrigger>
                <TabsTrigger value="assignments" className="flex items-center justify-center gap-2 whitespace-nowrap">
                  <Shield className="w-4 h-4 shrink-0" />
                  <span className="hidden md:inline">{t('تعيينات المشرفين', 'Advisor Assignments')}</span>
                </TabsTrigger>
                <TabsTrigger value="rag-documents" className="flex items-center justify-center gap-2 whitespace-nowrap">
                  <Database className="w-4 h-4 shrink-0" />
                  <span className="hidden md:inline">{t('قاعدة المعرفة', 'Knowledge Base')}</span>
                </TabsTrigger>
                <TabsTrigger value="neo4j-sync" className="flex items-center justify-center gap-2 whitespace-nowrap">
                  <Network className="w-4 h-4 shrink-0" />
                  <span className="hidden md:inline">{t('مزامنة Neo4j', 'Neo4j Sync')}</span>
                </TabsTrigger>
                <TabsTrigger value="customization" className="flex items-center justify-center gap-2 whitespace-nowrap">
                  <Palette className="w-4 h-4 shrink-0" />
                  <span className="hidden md:inline">{t('تخصيص المظهر', 'Customization')}</span>
                </TabsTrigger>
                <TabsTrigger value="specialization-requests" className="flex items-center justify-center gap-2 whitespace-nowrap">
                  <GraduationCap className="w-4 h-4 shrink-0" />
                  <span className="hidden lg:inline">{t('طلبات التخصص', 'Specialization Requests')}</span>
                </TabsTrigger>
                <TabsTrigger value="achievements" className="flex items-center justify-center gap-2 whitespace-nowrap">
                  <Trophy className="w-4 h-4 shrink-0" />
                  <span className="hidden md:inline">{t('الإنجازات', 'Achievements')}</span>
                </TabsTrigger>
                <TabsTrigger value="study-groups" className="flex items-center justify-center gap-2 whitespace-nowrap">
                  <Users className="w-4 h-4 shrink-0" />
                  <span className="hidden md:inline">{t('مجموعات الدراسة', 'Study Groups')}</span>
                </TabsTrigger>
                <TabsTrigger value="study-plans" className="flex items-center justify-center gap-2 whitespace-nowrap">
                  <GraduationCap className="w-4 h-4 shrink-0" />
                  <span className="hidden md:inline">{t('الخطط الدراسية', 'Study Plans')}</span>
                </TabsTrigger>
                <TabsTrigger value="degree-plan-manager" className="flex items-center justify-center gap-2 whitespace-nowrap">
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span className="hidden md:inline">{t('إدارة المقررات', 'Degree Plan Manager')}</span>
                </TabsTrigger>
                <TabsTrigger value="chat-settings" className="flex items-center justify-center gap-2 whitespace-nowrap">
                  <MessageSquare className="w-4 h-4 shrink-0" />
                  <span className="hidden md:inline">{t('إعدادات الدردشة', 'Chat Settings')}</span>
                </TabsTrigger>
                <TabsTrigger value="settings" className="flex items-center justify-center gap-2 whitespace-nowrap">
                  <Settings className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">{t('الإعدادات', 'Settings')}</span>
                </TabsTrigger>
                <TabsTrigger value="top-students" className="flex items-center justify-center gap-2 whitespace-nowrap">
                  <Trophy className="w-4 h-4 shrink-0" />
                  <span className="hidden md:inline">{t('الطلاب المتميزون', 'Top Students')}</span>
                </TabsTrigger>
                <TabsTrigger value="deadlines" className="flex items-center justify-center gap-2 whitespace-nowrap">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span className="hidden md:inline">{t('المواعيد النهائية', 'Deadlines')}</span>
                </TabsTrigger>
              </TabsList>

            {/* Import Students + Academic Records (merged) */}
            <TabsContent value="import-students">
              <StudentImportCenter />
            </TabsContent>

            {/* Import Courses Tab */}
            <TabsContent value="import-courses">
              <CourseDataImport />
            </TabsContent>

            {/* Advisor Assignments Tab */}
            <TabsContent value="assignments">
              <AdvisorAssignments />
            </TabsContent>

            {/* RAG Knowledge Base Tab */}
            <TabsContent value="rag-documents" className="space-y-6">
              <RegulationsTextInput />
              <RAGDocumentUpload />
            </TabsContent>

            {/* Neo4j Data Sync Tab */}
            <TabsContent value="neo4j-sync">
              <Neo4jDataSync />
            </TabsContent>

            {/* App Customization Tab */}
            <TabsContent value="customization">
              <AppCustomization />
            </TabsContent>

            {/* Chat Settings Tab */}
            <TabsContent value="chat-settings">
              <ChatSettings />
            </TabsContent>

            {/* Specialization Requests Tab */}
            <TabsContent value="specialization-requests">
              <SpecializationRequests />
            </TabsContent>

            {/* Achievements Management Tab */}
            <TabsContent value="achievements">
              <AchievementsManagement />
            </TabsContent>

            {/* Top Students Tab */}
            <TabsContent value="top-students">
              <TopStudentsSection isRTL={isRTL} />
            </TabsContent>

            {/* Users Tab */}
            <TabsContent value="users">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
              >
                <Card className="bg-card/80 dark:bg-card/50 backdrop-blur-xl border-border/50 shadow-lg">
                <CardHeader>
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                      <CardTitle>{t('إدارة المستخدمين', 'User Management')}</CardTitle>
                      <CardDescription>{t('عرض وإدارة جميع مستخدمي النظام', 'View and manage all system users')}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {/* Filters */}
                  <div className={`flex flex-col md:flex-row gap-4 mb-6 ${isRTL ? 'md:flex-row-reverse' : ''}`}>
                    <div className="relative flex-1">
                      <Search className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground`} />
                      <Input
                        placeholder={t('admin.users.search', 'Search users...')}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className={isRTL ? 'pl-10' : 'pr-10'}
                        dir={isRTL ? 'rtl' : 'ltr'}
                      />
                    </div>
                    <Select value={selectedRole} onValueChange={setSelectedRole}>
                      <SelectTrigger className="w-full md:w-40">
                        <SelectValue placeholder={t('الدور', 'Role')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{t('الكل', 'All')}</SelectItem>
                        <SelectItem value="student">{t('طلاب', 'Students')}</SelectItem>
                        <SelectItem value="advisor">{t('مشرفين', 'Advisors')}</SelectItem>
                        <SelectItem value="admin">{t('مدراء', 'Admins')}</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button variant="outline" size="sm" onClick={selectAllUsers}>
                      {selectedUsers.length === filteredUsers.length ? t('إلغاء التحديد', 'Deselect All') : t('تحديد الكل', 'Select All')}
                    </Button>
                  </div>

                  {/* Users Table */}
                  {usersLoading ? (
                    <div className="space-y-3">
                      {[1, 2, 3].map(i => (
                        <Skeleton key={i} className="h-16 w-full" />
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-border overflow-hidden">
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-muted/50 dark:bg-muted/30">
                              <TableHead className={`w-12 ${isRTL ? 'text-right' : 'text-left'}`}></TableHead>
                              <TableHead className={`min-w-[200px] ${isRTL ? 'text-right' : 'text-left'}`}>{isRTL ? 'المستخدم' : 'User'}</TableHead>
                              <TableHead className={`min-w-[100px] ${isRTL ? 'text-right' : 'text-left'}`}>{isRTL ? 'الدور' : 'Role'}</TableHead>
                              <TableHead className={`min-w-[180px] ${isRTL ? 'text-right' : 'text-left'}`}>{isRTL ? 'القسم' : 'Department'}</TableHead>
                              <TableHead className={`min-w-[120px] ${isRTL ? 'text-right' : 'text-left'}`}>{isRTL ? 'الإجراءات' : 'Actions'}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {filteredUsers.map((user) => (
                              <TableRow key={user.id} className="hover:bg-muted/30 transition-colors">
                                <TableCell className="w-12">
                                  <input
                                    type="checkbox"
                                    checked={selectedUsers.includes(user.user_id)}
                                    onChange={() => toggleUserSelection(user.user_id)}
                                    className="rounded border-border cursor-pointer"
                                  />
                                </TableCell>
                                <TableCell className="min-w-[200px]">
                                  <div className={isRTL ? 'text-right' : 'text-left'}>
                                    <p className="font-medium text-foreground">{user.full_name}</p>
                                    <p className="text-sm text-muted-foreground truncate">{user.email}</p>
                                  </div>
                                </TableCell>
                                <TableCell className="min-w-[100px]">
                                  {getRoleBadge(user.role)}
                                </TableCell>
                                <TableCell className={`min-w-[180px] text-muted-foreground ${isRTL ? 'text-right' : 'text-left'}`}>
                                  {user.department || '-'}
                                </TableCell>
                                <TableCell className="min-w-[120px]">
                                  <Select 
                                    value={user.role} 
                                    onValueChange={(value) => updateUserRole(user.user_id, value as 'student' | 'advisor' | 'admin')}
                                  >
                                    <SelectTrigger className="w-full min-w-[100px] h-8">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="student">{t('طالب', 'Student')}</SelectItem>
                                      <SelectItem value="advisor">{t('مشرف', 'Advisor')}</SelectItem>
                                      <SelectItem value="admin">{t('مدير', 'Admin')}</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </TableCell>
                              </TableRow>
                            ))}
                            {filteredUsers.length === 0 && (
                              <TableRow>
                                <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                                  {isRTL ? 'لا يوجد مستخدمون' : 'No users found'}
                                </TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
              </motion.div>
            </TabsContent>

            {/* Courses Tab */}
            <TabsContent value="courses">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="space-y-4"
              >
                {/* Course Statistics */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <CardGlass>
                    <CardContent className="p-4">
                      <div className={`flex items-center gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
                        <div className="p-2 rounded-lg bg-blue-500/10 dark:bg-blue-500/20">
                          <BookOpen className="w-5 h-5 text-blue-500 dark:text-blue-400" />
                        </div>
                        <div className={`flex-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                          <p className="text-2xl font-bold">{courseStats.total}</p>
                          <p className="text-xs text-muted-foreground">{t('إجمالي المقررات', 'Total Courses')}</p>
                        </div>
                      </div>
                    </CardContent>
                  </CardGlass>
                  <CardGlass>
                    <CardContent className="p-4">
                      <div className={`flex items-center gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
                        <div className="p-2 rounded-lg bg-green-500/10 dark:bg-green-500/20">
                          <CheckCircle className="w-5 h-5 text-green-500 dark:text-green-400" />
                        </div>
                        <div className={`flex-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                          <p className="text-2xl font-bold">{courseStats.active}</p>
                          <p className="text-xs text-muted-foreground">{t('مقررات نشطة', 'Active Courses')}</p>
                        </div>
                      </div>
                    </CardContent>
                  </CardGlass>
                  <CardGlass>
                    <CardContent className="p-4">
                      <div className={`flex items-center gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
                        <div className="p-2 rounded-lg bg-red-500/10 dark:bg-red-500/20">
                          <XCircle className="w-5 h-5 text-red-500 dark:text-red-400" />
                        </div>
                        <div className={`flex-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                          <p className="text-2xl font-bold">{courseStats.inactive}</p>
                          <p className="text-xs text-muted-foreground">{t('مقررات غير نشطة', 'Inactive Courses')}</p>
                        </div>
                      </div>
                    </CardContent>
                  </CardGlass>
                  <CardGlass>
                    <CardContent className="p-4">
                      <div className={`flex items-center gap-3 ${isRTL ? 'flex-row-reverse' : ''}`}>
                        <div className="p-2 rounded-lg bg-purple-500/10 dark:bg-purple-500/20">
                          <BarChart3 className="w-5 h-5 text-purple-500 dark:text-purple-400" />
                        </div>
                        <div className={`flex-1 ${isRTL ? 'text-right' : 'text-left'}`}>
                          <p className="text-2xl font-bold">{departments.length}</p>
                          <p className="text-xs text-muted-foreground">{t('أقسام', 'Departments')}</p>
                        </div>
                      </div>
                    </CardContent>
                  </CardGlass>
                </div>

                <Card className="bg-card/80 dark:bg-card/50 backdrop-blur-xl border-border/50 shadow-lg">
                <CardHeader>
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                      <CardTitle>{t('إدارة المقررات', 'Course Management')}</CardTitle>
                      <CardDescription>{t('عرض وإدارة جميع المقررات الدراسية', 'View and manage all courses')}</CardDescription>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={downloadCSVTemplate}
                        className="gap-2"
                      >
                        <FileSpreadsheet className="w-4 h-4" />
                        {t('تحميل قالب CSV', 'Download CSV Template')}
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={exportCoursesToCSV}
                        className="gap-2"
                      >
                        <Download className="w-4 h-4" />
                        {t('تصدير CSV', 'Export CSV')}
                      </Button>
                      <Dialog open={isCSVImportOpen} onOpenChange={setIsCSVImportOpen}>
                        <DialogTrigger asChild>
                          <Button variant="outline" size="sm" className="gap-2">
                            <Upload className="w-4 h-4" />
                            {t('استيراد CSV', 'Import CSV')}
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>{t('استيراد مقررات من CSV', 'Import Courses from CSV')}</DialogTitle>
                            <DialogDescription>{t('قم برفع ملف CSV لإضافة أو تحديث المقررات', 'Upload a CSV file to add or update courses')}</DialogDescription>
                          </DialogHeader>
                          <div className="space-y-4 py-4">
                            <div className="space-y-2">
                              <Label>{t('وضع الاستيراد', 'Import Mode')}</Label>
                              <Select value={csvImportMode} onValueChange={(v: 'add' | 'update' | 'both') => setCsvImportMode(v)}>
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="add">{t('إضافة فقط', 'Add Only')}</SelectItem>
                                  <SelectItem value="update">{t('تحديث فقط', 'Update Only')}</SelectItem>
                                  <SelectItem value="both">{t('إضافة وتحديث', 'Add & Update')}</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-2">
                              <Label>{t('ملف CSV', 'CSV File')}</Label>
                              <Input 
                                type="file" 
                                accept=".csv"
                                onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                              />
                            </div>
                          </div>
                          <DialogFooter>
                            <Button variant="outline" onClick={() => setIsCSVImportOpen(false)}>{t('إلغاء', 'Cancel')}</Button>
                            <Button onClick={handleCSVImport} disabled={!csvFile}>
                              {t('استيراد', 'Import')}
                            </Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                      <Dialog open={isAddCourseOpen} onOpenChange={setIsAddCourseOpen}>
                        <DialogTrigger asChild>
                          <Button className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-500 dark:via-purple-500 dark:to-pink-500 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-0.5">
                            <Plus className={`w-4 h-4 ${isRTL ? 'mr-2' : 'ml-2'}`} />
                            {t('إضافة مقرر', 'Add Course')}
                          </Button>
                        </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>{t('إضافة مقرر جديد', 'Add New Course')}</DialogTitle>
                          <DialogDescription>{t('أدخل بيانات المقرر الجديد', 'Enter new course details')}</DialogDescription>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                          <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                              <Label>{t('رمز المقرر', 'Course Code')}</Label>
                              <Input 
                                placeholder="CS101"
                                value={newCourse.code}
                                onChange={(e) => setNewCourse(prev => ({ ...prev, code: e.target.value }))}
                              />
                            </div>
                            <div className="space-y-2">
                              <Label>{t('عدد الساعات', 'Credits')}</Label>
                              <Input 
                                type="number" 
                                placeholder="3"
                                value={newCourse.credits}
                                onChange={(e) => setNewCourse(prev => ({ ...prev, credits: parseInt(e.target.value) || 3 }))}
                              />
                            </div>
                          </div>
                          <div className="space-y-2">
                            <Label>{t('اسم المقرر (إنجليزي)', 'Course Name (English)')}</Label>
                            <Input 
                              placeholder="Introduction to Programming"
                              value={newCourse.name}
                              onChange={(e) => setNewCourse(prev => ({ ...prev, name: e.target.value }))}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>{t('اسم المقرر (عربي)', 'Course Name (Arabic)')}</Label>
                            <Input 
                              placeholder="مقدمة في البرمجة"
                              value={newCourse.name_ar}
                              onChange={(e) => setNewCourse(prev => ({ ...prev, name_ar: e.target.value }))}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>{t('القسم', 'Department')}</Label>
                            <Select value={newCourse.department} onValueChange={(v) => setNewCourse(prev => ({ ...prev, department: v }))}>
                              <SelectTrigger>
                                <SelectValue placeholder={t('اختر القسم', 'Select Department')} />
                              </SelectTrigger>
                              <SelectContent>
                                {departments.length > 0 ? (
                                  departments.map(dept => (
                                    <SelectItem key={dept} value={dept}>{dept}</SelectItem>
                                  ))
                                ) : (
                                  <SelectItem value="" disabled>{t('لا توجد أقسام متاحة', 'No departments available')}</SelectItem>
                                )}
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        <DialogFooter>
                          <Button variant="outline" onClick={() => setIsAddCourseOpen(false)}>{t('إلغاء', 'Cancel')}</Button>
                          <Button onClick={handleAddCourse}>
                            {t('إضافة', 'Add')}
                          </Button>
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {/* Search and Filters */}
                  <div className={`flex flex-col md:flex-row gap-4 mb-6 ${isRTL ? 'md:flex-row-reverse' : ''}`}>
                    <div className="relative flex-1">
                      <Search className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground`} />
                      <Input
                        placeholder={t('ابحث عن المقررات...', 'Search courses...')}
                        value={courseSearchQuery}
                        onChange={(e) => setCourseSearchQuery(e.target.value)}
                        className={isRTL ? 'pl-10' : 'pr-10'}
                        dir={isRTL ? 'rtl' : 'ltr'}
                      />
                    </div>
                    <Select value={selectedDepartmentFilter} onValueChange={setSelectedDepartmentFilter}>
                      <SelectTrigger className="w-full md:w-48">
                        <SelectValue placeholder={t('جميع الأقسام', 'All Departments')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{t('جميع الأقسام', 'All Departments')}</SelectItem>
                        {departments.map(dept => (
                          <SelectItem key={dept} value={dept}>{dept}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Edit Course Dialog */}
                  <Dialog open={isEditCourseOpen} onOpenChange={setIsEditCourseOpen}>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>{t('تعديل المقرر', 'Edit Course')}</DialogTitle>
                        <DialogDescription>{t('قم بتعديل بيانات المقرر', 'Update course details')}</DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-2">
                            <Label>{t('رمز المقرر', 'Course Code')}</Label>
                            <Input 
                              placeholder="CS101"
                              value={newCourse.code}
                              onChange={(e) => setNewCourse(prev => ({ ...prev, code: e.target.value }))}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>{t('عدد الساعات', 'Credits')}</Label>
                            <Input 
                              type="number" 
                              placeholder="3"
                              value={newCourse.credits}
                              onChange={(e) => setNewCourse(prev => ({ ...prev, credits: parseInt(e.target.value) || 3 }))}
                            />
                          </div>
                        </div>
                        <div className="space-y-2">
                          <Label>{t('اسم المقرر (إنجليزي)', 'Course Name (English)')}</Label>
                          <Input 
                            placeholder="Introduction to Programming"
                            value={newCourse.name}
                            onChange={(e) => setNewCourse(prev => ({ ...prev, name: e.target.value }))}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>{t('اسم المقرر (عربي)', 'Course Name (Arabic)')}</Label>
                          <Input 
                            placeholder="مقدمة في البرمجة"
                            value={newCourse.name_ar}
                            onChange={(e) => setNewCourse(prev => ({ ...prev, name_ar: e.target.value }))}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>{t('القسم', 'Department')}</Label>
                          <Select value={newCourse.department} onValueChange={(v) => setNewCourse(prev => ({ ...prev, department: v }))}>
                            <SelectTrigger>
                              <SelectValue placeholder={t('اختر القسم', 'Select Department')} />
                            </SelectTrigger>
                            <SelectContent>
                              {/* خطة 2026 - كلية هندسة الذكاء الاصطناعي */}
                              <SelectItem value="هندسة البرمجيات ونظم المعلومات الذكية">هندسة البرمجيات ونظم المعلومات الذكية</SelectItem>
                              <SelectItem value="هندسة الذكاء الاصطناعي وعلوم البيانات">هندسة الذكاء الاصطناعي وعلوم البيانات</SelectItem>
                              <SelectItem value="هندسة نظم أمن المعلومات الذكية">هندسة نظم أمن المعلومات الذكية</SelectItem>
                              <SelectItem value="هندسة الروبوت والنظم الذكية">هندسة الروبوت والنظم الذكية</SelectItem>
                              <SelectItem value="هندسة الاتصالات الذكية">هندسة الاتصالات الذكية</SelectItem>
                              <SelectItem value="الهندسة الطبية الذكية والمعلوماتية الحيوية">الهندسة الطبية الذكية والمعلوماتية الحيوية</SelectItem>
                              {/* خطة 2022 - كلية الهندسة */}
                              <SelectItem value="هندسة البرمجيات ونظم المعلومات">هندسة البرمجيات ونظم المعلومات (2022)</SelectItem>
                              <SelectItem value="هندسة الذكاء الصنعي وعلوم البيانات">هندسة الذكاء الصنعي وعلوم البيانات (2022)</SelectItem>
                              <SelectItem value="هندسة أمن النظم والشبكات الحاسوبية">هندسة أمن النظم والشبكات الحاسوبية (2022)</SelectItem>
                              <SelectItem value="هندسة التحكم والروبوت">هندسة التحكم والروبوت (2022)</SelectItem>
                              <SelectItem value="هندسة الاتصالات">هندسة الاتصالات (2022)</SelectItem>
                              {/* خطة قديمة */}
                              <SelectItem value="هندسة المعلوماتية">هندسة المعلوماتية (قبل 2022)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => { setIsEditCourseOpen(false); setEditingCourse(null); setNewCourse({ code: '', name: '', name_ar: '', department: '', credits: 3 }); }}>{t('إلغاء', 'Cancel')}</Button>
                        <Button onClick={handleUpdateCourse}>
                          {t('حفظ التغييرات', 'Save Changes')}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                  {coursesLoading ? (
                    <div className="space-y-3">
                      {[1, 2, 3].map(i => (
                        <Skeleton key={i} className="h-16 w-full" />
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-border overflow-hidden">
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-muted/50 dark:bg-muted/30">
                              <TableHead className={`min-w-[120px] ${isRTL ? 'text-right' : 'text-left'}`}>{isRTL ? 'رمز المقرر' : 'Code'}</TableHead>
                              <TableHead className={`min-w-[250px] ${isRTL ? 'text-right' : 'text-left'}`}>{isRTL ? 'اسم المقرر' : 'Name'}</TableHead>
                              <TableHead className={`min-w-[200px] ${isRTL ? 'text-right' : 'text-left'}`}>{isRTL ? 'القسم' : 'Department'}</TableHead>
                              <TableHead className={`w-20 ${isRTL ? 'text-right' : 'text-left'}`}>{isRTL ? 'الساعات' : 'Credits'}</TableHead>
                              <TableHead className={`min-w-[100px] ${isRTL ? 'text-right' : 'text-left'}`}>{isRTL ? 'الحالة' : 'Status'}</TableHead>
                              <TableHead className={`w-20 ${isRTL ? 'text-right' : 'text-left'}`}>{isRTL ? 'الإجراءات' : 'Actions'}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {filteredCourses.map((course) => (
                              <TableRow key={course.id} className="hover:bg-muted/30 transition-colors">
                                <TableCell className="min-w-[120px] font-mono font-medium">{course.code}</TableCell>
                                <TableCell className={`min-w-[250px] font-medium text-foreground ${isRTL ? 'text-right' : 'text-left'}`}>
                                  {isRTL && course.name_ar ? course.name_ar : course.name}
                                </TableCell>
                                <TableCell className={`min-w-[200px] text-muted-foreground ${isRTL ? 'text-right' : 'text-left'}`}>
                                  {course.department}
                                </TableCell>
                                <TableCell className="w-20 text-center">{course.credits}</TableCell>
                                <TableCell className="min-w-[100px]">
                                  {course.is_active ? (
                                    <Badge className="bg-green-500/10 text-green-500 border-green-500/20 dark:bg-green-500/20 dark:text-green-400">
                                      <CheckCircle className={`w-3 h-3 ${isRTL ? 'mr-1' : 'ml-1'}`} />
                                      {isRTL ? 'نشط' : 'Active'}
                                    </Badge>
                                  ) : (
                                    <Badge className="bg-red-500/10 text-red-500 border-red-500/20 dark:bg-red-500/20 dark:text-red-400">
                                      <XCircle className={`w-3 h-3 ${isRTL ? 'mr-1' : 'ml-1'}`} />
                                      {isRTL ? 'غير نشط' : 'Inactive'}
                                    </Badge>
                                  )}
                                </TableCell>
                                <TableCell className="w-20">
                                  <div className="flex items-center gap-1">
                                    <Button 
                                      variant="ghost" 
                                      size="icon" 
                                      className="h-8 w-8 text-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                                      onClick={() => handleEditCourse(course)}
                                      title={t('تعديل', 'Edit')}
                                    >
                                      <Edit className="w-4 h-4" />
                                    </Button>
                                    <Button 
                                      variant="ghost" 
                                      size="icon" 
                                      className="h-8 w-8 text-red-500 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                                      onClick={() => deleteCourse(course.id)}
                                      title={t('حذف', 'Delete')}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </div>
                                </TableCell>
                              </TableRow>
                            ))}
                            {filteredCourses.length === 0 && (
                              <TableRow>
                                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                                  {courses.length === 0 
                                    ? (isRTL ? 'لا توجد مقررات' : 'No courses found')
                                    : (isRTL ? 'لا توجد مقررات تطابق البحث' : 'No courses match the search')
                                  }
                                </TableCell>
                              </TableRow>
                            )}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
              </motion.div>
            </TabsContent>

            {/* Settings Tab */}
            <TabsContent value="study-plans">
              <StudyPlansManagement />
            </TabsContent>

            <TabsContent value="degree-plan-manager">
              <DegreePlanManager />
            </TabsContent>

            <TabsContent value="settings">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="space-y-6"
              >
                <div className="grid md:grid-cols-3 gap-6">
                  <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 }}
                    className="h-full"
                  >
                    <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-indigo-500/30 dark:hover:border-cyan-500/30 transition-all duration-300 flex flex-col h-full">
                      <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 dark:from-cyan-500/15 dark:via-purple-500/15 dark:to-pink-500/15" />
                      <div className="absolute inset-0 rounded-lg opacity-0 hover:opacity-100 transition-opacity duration-300">
                        <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                      </div>
                      <CardHeader className="relative z-10">
                        <CardTitle className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <motion.div
                            className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center shadow-lg"
                            whileHover={{ rotate: 10, scale: 1.1 }}
                          >
                            <Globe className="h-5 w-5 text-white" />
                          </motion.div>
                          {t('إعدادات عامة', 'General Settings')}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4 relative z-10 flex-1">
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('اسم الموقع', 'Site Name')}</Label>
                          <Input defaultValue="IntelliPath" className="w-32 bg-white dark:bg-slate-700 border-indigo-200/50 dark:border-indigo-500/30 focus:border-indigo-500 dark:focus:border-indigo-400" dir="ltr" />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('اللغة الافتراضية', 'Default Language')}</Label>
                          <Select defaultValue="ar">
                            <SelectTrigger className="w-24 bg-white dark:bg-slate-700 border-indigo-200/50 dark:border-indigo-500/30 focus:border-indigo-500 dark:focus:border-indigo-400">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="bg-white dark:bg-slate-800 border-indigo-200/50 dark:border-indigo-500/30">
                              <SelectItem value="ar" className="focus:bg-indigo-500/20 dark:focus:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400">عربي</SelectItem>
                              <SelectItem value="en" className="focus:bg-indigo-500/20 dark:focus:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400">English</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="h-full"
                  >
                    <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-indigo-500/30 dark:hover:border-cyan-500/30 transition-all duration-300 flex flex-col h-full">
                      <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 dark:from-cyan-500/15 dark:via-purple-500/15 dark:to-pink-500/15" />
                      <div className="absolute inset-0 rounded-lg opacity-0 hover:opacity-100 transition-opacity duration-300">
                        <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                      </div>
                      <CardHeader className="relative z-10">
                        <CardTitle className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <motion.div
                            className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-pink-500 flex items-center justify-center shadow-lg"
                            whileHover={{ rotate: 10, scale: 1.1 }}
                          >
                            <Lock className="h-5 w-5 text-white" />
                          </motion.div>
                          {t('إعدادات الأمان', 'Security Settings')}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4 relative z-10 flex-1">
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('المصادقة الثنائية', 'Two-Factor Auth')}</Label>
                          <Switch defaultChecked />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('مهلة الجلسة (دقائق)', 'Session Timeout')}</Label>
                          <Input type="number" defaultValue="30" className="w-20 bg-white dark:bg-slate-700 border-indigo-200/50 dark:border-indigo-500/30 focus:border-indigo-500 dark:focus:border-indigo-400" dir="ltr" />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('محاولات تسجيل الدخول', 'Login Attempts')}</Label>
                          <Input type="number" defaultValue="5" className="w-20 bg-white dark:bg-slate-700 border-indigo-200/50 dark:border-indigo-500/30 focus:border-indigo-500 dark:focus:border-indigo-400" dir="ltr" />
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.3 }}
                    className="h-full"
                  >
                    <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-indigo-500/30 dark:hover:border-cyan-500/30 transition-all duration-300 flex flex-col h-full">
                      <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 dark:from-cyan-500/15 dark:via-purple-500/15 dark:to-pink-500/15" />
                      <div className="absolute inset-0 rounded-lg opacity-0 hover:opacity-100 transition-opacity duration-300">
                        <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                      </div>
                      <CardHeader className="relative z-10">
                        <CardTitle className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <motion.div
                            className="w-10 h-10 rounded-xl bg-gradient-to-br from-yellow-500 to-orange-500 flex items-center justify-center shadow-lg"
                            whileHover={{ rotate: 10, scale: 1.1 }}
                          >
                            <Bell className="h-5 w-5 text-white" />
                          </motion.div>
                          {t('إعدادات الإشعارات', 'Notification Settings')}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4 relative z-10 flex-1">
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('إشعارات البريد', 'Email Notifications')}</Label>
                          <Switch defaultChecked />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('الإشعارات الفورية', 'Push Notifications')}</Label>
                          <Switch defaultChecked />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('التقارير الأسبوعية', 'Weekly Reports')}</Label>
                          <Switch />
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                </div>

                {/* Admin and Advisor Settings */}
                <div className="grid md:grid-cols-2 gap-6">
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                    className="h-full"
                  >
                    <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-indigo-500/30 dark:hover:border-cyan-500/30 transition-all duration-300 flex flex-col h-full">
                      <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 dark:from-cyan-500/15 dark:via-purple-500/15 dark:to-pink-500/15" />
                      <div className="absolute inset-0 rounded-lg opacity-0 hover:opacity-100 transition-opacity duration-300">
                        <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                      </div>
                      <CardHeader className="relative z-10">
                        <CardTitle className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <motion.div
                            className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center shadow-lg"
                            whileHover={{ rotate: 10, scale: 1.1 }}
                          >
                            <Crown className="h-5 w-5 text-white" />
                          </motion.div>
                          {t('إعدادات الأدمن', 'Admin Settings')}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4 relative z-10 flex-1">
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('إدارة المستخدمين', 'User Management')}</Label>
                          <Switch defaultChecked />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('إدارة المقررات', 'Course Management')}</Label>
                          <Switch defaultChecked />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('إدارة قاعدة المعرفة', 'Knowledge Base Management')}</Label>
                          <Switch defaultChecked />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('مزامنة Neo4j', 'Neo4j Sync')}</Label>
                          <Switch defaultChecked />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('إدارة الإنجازات', 'Achievements Management')}</Label>
                          <Switch defaultChecked />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('إدارة طلبات التخصص', 'Specialization Requests')}</Label>
                          <Switch defaultChecked />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('إدارة مجموعات الدراسة', 'Study Groups Management')}</Label>
                          <Switch defaultChecked />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('إدارة المواعيد النهائية', 'Deadlines Management')}</Label>
                          <Switch defaultChecked />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('الوصول الكامل', 'Full Access')}</Label>
                          <Switch defaultChecked />
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>

                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                    className="h-full"
                  >
                    <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-indigo-500/30 dark:hover:border-cyan-500/30 transition-all duration-300 flex flex-col h-full">
                      <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 dark:from-cyan-500/15 dark:via-purple-500/15 dark:to-pink-500/15" />
                      <div className="absolute inset-0 rounded-lg opacity-0 hover:opacity-100 transition-opacity duration-300">
                        <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                      </div>
                      <CardHeader className="relative z-10">
                        <CardTitle className={`flex items-center gap-2 ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <motion.div
                            className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg"
                            whileHover={{ rotate: 10, scale: 1.1 }}
                          >
                            <Shield className="h-5 w-5 text-white" />
                          </motion.div>
                          {t('إعدادات المشرفين', 'Advisor Settings')}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4 relative z-10 flex-1">
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('إدارة الطلاب المعينين', 'Assigned Students Management')}</Label>
                          <Switch defaultChecked />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('عرض التقارير والتحليلات', 'View Reports & Analytics')}</Label>
                          <Switch defaultChecked />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('إرسال الإشعارات', 'Send Notifications')}</Label>
                          <Switch defaultChecked />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('عرض محادثات الطلاب', 'View Student Chats')}</Label>
                          <Switch defaultChecked />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('إدارة التعيينات', 'Manage Assignments')}</Label>
                          <Switch defaultChecked />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('عرض الإحصائيات', 'View Statistics')}</Label>
                          <Switch defaultChecked />
                        </div>
                        <div className={`flex items-center justify-between ${isRTL ? 'flex-row-reverse' : ''}`}>
                          <Label>{t('الوصول المحدود', 'Limited Access')}</Label>
                          <Switch defaultChecked />
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                </div>

                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.6 }}
                  className={`flex ${isRTL ? 'justify-start' : 'justify-end'}`}
                >
                  <Button 
                    onClick={() => toast.success(t('تم حفظ الإعدادات بنجاح', 'Settings saved successfully'))}
                    className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-500 dark:via-purple-500 dark:to-pink-500 text-white shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-0.5"
                  >
                    {t('حفظ الإعدادات', 'Save Settings')}
                  </Button>
                </motion.div>
              </motion.div>
            </TabsContent>

            {/* Study Groups Management Tab */}
            <TabsContent value="study-groups" className="space-y-4">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
              >
                <Card className="bg-card/80 dark:bg-card/50 backdrop-blur-xl border-border/50 shadow-lg">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Users className="w-5 h-5 text-primary" />
                      {t('إدارة مجموعات الدراسة', 'Study Groups Management')}
                    </CardTitle>
                    <CardDescription>
                      {t('إدارة جميع مجموعات الدراسة وإضافة/إزالة الأعضاء', 'Manage all study groups and add/remove members')}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {groupsLoading ? (
                      <div className="text-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                        <p className="text-muted-foreground mt-4">{t('جاري التحميل...', 'Loading...')}</p>
                      </div>
                    ) : studyGroups.length === 0 ? (
                      <div className="text-center py-8">
                        <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                        <p className="text-muted-foreground">
                          {t('لا توجد مجموعات دراسية', 'No study groups found')}
                        </p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {studyGroups.map((group) => (
                          <Card key={group.id} className="hover:shadow-lg transition-shadow">
                            <CardHeader>
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <CardTitle className="text-lg">
                                    {isRTL && group.name_ar ? group.name_ar : group.name}
                                  </CardTitle>
                                  <CardDescription className="mt-1 line-clamp-2">
                                    {group.description || t('لا يوجد وصف', 'No description')}
                                  </CardDescription>
                                </div>
                                <Badge variant="secondary">
                                  <Users className="h-3 w-3 mr-1" />
                                  {group.members_count}/{group.max_members}
                                </Badge>
                              </div>
                            </CardHeader>
                            <CardContent className="space-y-3">
                              {group.course_name && (
                                <Badge variant="outline">
                                  <BookOpen className="h-3 w-3 mr-1" />
                                  {group.course_name}
                                </Badge>
                              )}
                              <div className="flex gap-2 pt-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="flex-1"
                                  onClick={() => {
                                    setSelectedGroupForManagement(group);
                                    setShowGroupMembersDialog(true);
                                  }}
                                >
                                  <Info className="h-4 w-4 mr-2" />
                                  {t('الأعضاء', 'Members')}
                                </Button>
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => {
                                    if (confirm(t('هل تريد حذف هذه المجموعة؟', 'Are you sure you want to delete this group?'))) {
                                      deleteGroup(group.id);
                                    }
                                  }}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </CardContent>
                          </Card>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>

              {/* Group Members Management Dialog */}
              <Dialog open={showGroupMembersDialog} onOpenChange={setShowGroupMembersDialog}>
                <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
                  <DialogHeader>
                    <DialogTitle className="flex items-center justify-between">
                      <span>
                        {t('إدارة أعضاء المجموعة', 'Manage Group Members')} - {selectedGroupForManagement && (isRTL && selectedGroupForManagement.name_ar ? selectedGroupForManagement.name_ar : selectedGroupForManagement.name)}
                      </span>
                    </DialogTitle>
                    <DialogDescription>
                      {selectedGroupForManagement && `${selectedGroupForManagement.members_count}/${selectedGroupForManagement.max_members} ${t('عضو', 'members')}`}
                    </DialogDescription>
                  </DialogHeader>
                  
                  {selectedGroupForManagement && (
                    <div className="space-y-4 mt-4">
                      <div className="flex justify-between items-center">
                        <h4 className="font-semibold">
                          {t('الأعضاء الحاليون', 'Current Members')} ({selectedGroupForManagement.members_count}/{selectedGroupForManagement.max_members})
                        </h4>
                        {selectedGroupForManagement.members_count < selectedGroupForManagement.max_members && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setShowAddMemberDialog(true)}
                          >
                            <Plus className="h-4 w-4 mr-2" />
                            {t('إضافة عضو', 'Add Member')}
                          </Button>
                        )}
                      </div>
                      
                      <AdminGroupMembersList 
                        groupId={selectedGroupForManagement.id}
                        onRemove={(studentId: string) => {
                          removeMember({ groupId: selectedGroupForManagement.id, studentId });
                        }}
                        isRTL={isRTL}
                      />
                    </div>
                  )}
                </DialogContent>
              </Dialog>

              {/* Add Member Dialog */}
              <Dialog open={showAddMemberDialog} onOpenChange={setShowAddMemberDialog}>
                <DialogContent className="max-w-lg">
                  <DialogHeader>
                    <DialogTitle>{t('إضافة عضو إلى المجموعة', 'Add Member to Group')}</DialogTitle>
                    <DialogDescription>
                      {t('اختر طالباً لإضافته إلى هذه المجموعة', 'Select a student to add to this group')}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 mt-4 max-h-96 overflow-y-auto">
                    {selectedGroupForManagement && (
                      <AdminAddMemberList
                        peers={peers}
                        groupId={selectedGroupForManagement.id}
                        onAdd={(studentId: string) => {
                          addMember({ groupId: selectedGroupForManagement.id, studentId });
                          setShowAddMemberDialog(false);
                        }}
                        isRTL={isRTL}
                      />
                    )}
                  </div>
                </DialogContent>
              </Dialog>
            </TabsContent>
          </Tabs>
            )}
        </motion.div>
        </div>
      </div>
    </MainLayout>
  );
};

// Top Students Section Component
function TopStudentsSection({ isRTL }: { isRTL: boolean }) {
  const [sortBy, setSortBy] = useState<'xp' | 'achievements' | 'level' | 'gpa'>('xp');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [yearLevelFilter, setYearLevelFilter] = useState<string>('all');
  const [gpaFilter, setGpaFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [departments, setDepartments] = useState<string[]>([]);

  // Get all students with filtering (excluding admins and advisors)
  const { data: allStudents, isLoading: studentsLoading } = useQuery({
    queryKey: ['top-students-all', departmentFilter, yearLevelFilter, gpaFilter],
    queryFn: async () => {
      // Get all users with advisor/admin roles to exclude them
      const { data: nonStudents } = await supabase
        .from('user_roles')
        .select('user_id')
        .in('role', ['advisor', 'admin']);

      const nonStudentUserIds = new Set(nonStudents?.map(r => r.user_id) || []);

      // Get all students
      let studentsQuery = supabase
        .from('students')
        .select('id, user_id, xp_points, level, department, gpa, year_level, student_id')
        .order('xp_points', { ascending: false });

      const { data: students, error } = await studentsQuery;

      if (error) throw error;
      if (!students || students.length === 0) return [];

      // Filter out advisors and admins - only keep real students
      let studentList = students.filter(s => {
        if (!s.user_id) return true;
        return !nonStudentUserIds.has(s.user_id);
      });

      // Apply filters
      if (departmentFilter !== 'all') {
        studentList = studentList.filter(s => s.department === departmentFilter);
      }

      if (yearLevelFilter !== 'all') {
        const year = parseInt(yearLevelFilter);
        studentList = studentList.filter(s => s.year_level === year);
      }

      if (gpaFilter !== 'all') {
        if (gpaFilter === 'excellent') {
          studentList = studentList.filter(s => (s.gpa || 0) >= 3.5);
        } else if (gpaFilter === 'good') {
          studentList = studentList.filter(s => (s.gpa || 0) >= 2.5 && (s.gpa || 0) < 3.5);
        } else if (gpaFilter === 'average') {
          studentList = studentList.filter(s => (s.gpa || 0) >= 2.0 && (s.gpa || 0) < 2.5);
        } else if (gpaFilter === 'low') {
          studentList = studentList.filter(s => (s.gpa || 0) < 2.0);
        }
      }

      // Get unique departments
      const uniqueDepartments = Array.from(new Set(students.map(s => s.department).filter(Boolean)));
      setDepartments(uniqueDepartments);

      return studentList;
    },
  });

  // Get achievements count for all students
  const { data: achievementsData } = useQuery({
    queryKey: ['top-students-achievements-count', allStudents?.map(s => s.id)],
    queryFn: async () => {
      if (!allStudents || allStudents.length === 0) return new Map();
      
      const studentIds = allStudents.map(s => s.id).filter(Boolean);
      const { data: achievements } = await supabase
        .from('student_achievements')
        .select('student_id')
        .in('student_id', studentIds);

      const achievementsCountMap = new Map<string, number>();
      achievements?.forEach(a => {
        const count = achievementsCountMap.get(a.student_id) || 0;
        achievementsCountMap.set(a.student_id, count + 1);
      });

      return achievementsCountMap;
    },
    enabled: !!allStudents && allStudents.length > 0,
  });

  // Get profiles for all students
  const { data: profilesData } = useQuery({
    queryKey: ['top-students-profiles', allStudents?.map(s => s.user_id)],
    queryFn: async () => {
      if (!allStudents || allStudents.length === 0) return [];
      
      const userIds = allStudents.map(s => s.user_id).filter(Boolean);
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name, full_name_ar, avatar_url')
        .in('user_id', userIds);

      return profiles || [];
    },
    enabled: !!allStudents && allStudents.length > 0,
  });

  // Process and sort students
  const processedStudents = useMemo(() => {
    if (!allStudents || allStudents.length === 0) return [];

    let students = allStudents.map((s, index) => {
      const profile = profilesData?.find(p => p.user_id === s.user_id);
      return {
        rank: index + 1,
        studentId: s.id,
        userId: s.user_id,
        name: profile?.full_name || 'Unknown',
        nameAr: profile?.full_name_ar,
        avatarUrl: profile?.avatar_url,
        xp: s.xp_points || 0,
        level: s.level || 1,
        achievementsCount: achievementsData?.get(s.id) || 0,
        department: s.department || '',
        gpa: s.gpa || 0,
        yearLevel: s.year_level || 1,
      };
    });

    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      students = students.filter(s => 
        s.name.toLowerCase().includes(query) ||
        (s.nameAr && s.nameAr.toLowerCase().includes(query)) ||
        (s.studentIdNumber && s.studentIdNumber.toLowerCase().includes(query))
      );
    }

    // Sort by selected criteria
    students.sort((a, b) => {
      switch (sortBy) {
        case 'xp':
          return b.xp - a.xp;
        case 'achievements':
          return b.achievementsCount - a.achievementsCount;
        case 'level':
          return b.level - a.level;
        case 'gpa':
          return b.gpa - a.gpa;
        default:
          return b.xp - a.xp;
      }
    });

    // Update ranks
    students.forEach((s, index) => {
      s.rank = index + 1;
    });

    return students;
  }, [allStudents, profilesData, achievementsData, sortBy, searchQuery]);

  const isLoading = studentsLoading;

  if (isLoading) {
    return (
      <CardGlass>
        <CardContent className="flex items-center justify-center py-12">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
            <p className="text-muted-foreground">{isRTL ? 'جاري التحميل...' : 'Loading...'}</p>
          </div>
        </CardContent>
      </CardGlass>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <CardGlass>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            {isRTL ? 'فلترة الطلاب' : 'Filter Students'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {/* Search */}
            <div className="lg:col-span-2">
              <Label>{isRTL ? 'بحث' : 'Search'}</Label>
              <div className="relative mt-1">
                <Search className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground`} />
                <Input
                  placeholder={isRTL ? 'ابحث بالاسم أو الرقم الجامعي...' : 'Search by name or student ID...'}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={isRTL ? 'pl-10' : 'pr-10'}
                />
              </div>
            </div>

            {/* Sort By */}
            <div>
              <Label>{isRTL ? 'ترتيب حسب' : 'Sort By'}</Label>
              <Select value={sortBy} onValueChange={(v: 'xp' | 'achievements' | 'level' | 'gpa') => setSortBy(v)}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="xp">{isRTL ? 'النقاط (XP)' : 'XP Points'}</SelectItem>
                  <SelectItem value="achievements">{isRTL ? 'الإنجازات' : 'Achievements'}</SelectItem>
                  <SelectItem value="level">{isRTL ? 'المستوى' : 'Level'}</SelectItem>
                  <SelectItem value="gpa">{isRTL ? 'المعدل التراكمي' : 'GPA'}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Department Filter */}
            <div>
              <Label>{isRTL ? 'القسم' : 'Department'}</Label>
              <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{isRTL ? 'جميع الأقسام' : 'All Departments'}</SelectItem>
                  {departments.map(dept => (
                    <SelectItem key={dept} value={dept}>{dept}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Year Level Filter */}
            <div>
              <Label>{isRTL ? 'السنة الدراسية' : 'Year Level'}</Label>
              <Select value={yearLevelFilter} onValueChange={setYearLevelFilter}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{isRTL ? 'جميع السنوات' : 'All Years'}</SelectItem>
                  <SelectItem value="1">{isRTL ? 'السنة الأولى' : 'Year 1'}</SelectItem>
                  <SelectItem value="2">{isRTL ? 'السنة الثانية' : 'Year 2'}</SelectItem>
                  <SelectItem value="3">{isRTL ? 'السنة الثالثة' : 'Year 3'}</SelectItem>
                  <SelectItem value="4">{isRTL ? 'السنة الرابعة' : 'Year 4'}</SelectItem>
                  <SelectItem value="5">{isRTL ? 'السنة الخامسة' : 'Year 5'}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* GPA Filter */}
            <div>
              <Label>{isRTL ? 'المعدل التراكمي' : 'GPA'}</Label>
              <Select value={gpaFilter} onValueChange={setGpaFilter}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{isRTL ? 'جميع المعدلات' : 'All GPAs'}</SelectItem>
                  <SelectItem value="excellent">{isRTL ? 'ممتاز (3.5+)' : 'Excellent (3.5+)'}</SelectItem>
                  <SelectItem value="good">{isRTL ? 'جيد (2.5-3.5)' : 'Good (2.5-3.5)'}</SelectItem>
                  <SelectItem value="average">{isRTL ? 'متوسط (2.0-2.5)' : 'Average (2.0-2.5)'}</SelectItem>
                  <SelectItem value="low">{isRTL ? 'منخفض (<2.0)' : 'Low (<2.0)'}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </CardGlass>

      {/* Top Students List */}
      <CardGlass>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" />
              {isRTL ? 'قائمة الطلاب المتميزين' : 'Top Students List'}
            </div>
            <Badge variant="secondary">
              {processedStudents.length} {isRTL ? 'طالب' : 'students'}
            </Badge>
          </CardTitle>
          <CardDescription>
            {isRTL 
              ? `الطلاب مرتبون حسب ${sortBy === 'xp' ? 'النقاط' : sortBy === 'achievements' ? 'الإنجازات' : sortBy === 'level' ? 'المستوى' : 'المعدل التراكمي'}`
              : `Students sorted by ${sortBy === 'xp' ? 'XP Points' : sortBy === 'achievements' ? 'Achievements' : sortBy === 'level' ? 'Level' : 'GPA'}`
            }
          </CardDescription>
        </CardHeader>
        <CardContent>
          {processedStudents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Users className="h-16 w-16 text-muted-foreground mb-4" />
              <p className="text-muted-foreground text-center">
                {isRTL ? 'لا توجد نتائج' : 'No results found'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {processedStudents.map((student, index) => (
              <motion.div
                key={student.studentId}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, delay: index * 0.05 }}
                className={cn(
                  'flex items-center gap-4 rounded-xl p-4 transition-all',
                  student.rank <= 3 
                    ? 'bg-gradient-to-r from-amber-500/10 via-yellow-500/5 to-transparent border border-amber-500/20' 
                    : 'glass'
                )}
              >
                <div className={cn(
                  'flex h-12 w-12 items-center justify-center rounded-xl font-bold shadow-lg flex-shrink-0',
                  student.rank === 1 && 'bg-gradient-to-br from-amber-400 to-yellow-600 text-white',
                  student.rank === 2 && 'bg-gradient-to-br from-slate-400 to-gray-500 text-white',
                  student.rank === 3 && 'bg-gradient-to-br from-amber-600 to-orange-700 text-white',
                  student.rank > 3 && 'bg-muted text-muted-foreground'
                )}>
                  {student.rank <= 3 ? (
                    <Crown className="h-6 w-6" />
                  ) : (
                    <span className="text-lg">#{student.rank}</span>
                  )}
                </div>
                <Avatar className="h-12 w-12 border-2 border-border flex-shrink-0">
                  <AvatarImage src={student.avatarUrl || undefined} />
                  <AvatarFallback className="bg-gradient-to-br from-primary/20 to-secondary/20">
                    {(isRTL && student.nameAr ? student.nameAr : student.name).charAt(0).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-foreground truncate">
                    {isRTL && student.nameAr ? student.nameAr : student.name}
                  </div>
                  <div className="flex items-center gap-3 mt-1 flex-wrap">
                    <p className="text-xs text-muted-foreground">
                      {isRTL ? `المستوى ${student.level}` : `Level ${student.level}`}
                    </p>
                    <span className="text-xs text-muted-foreground">•</span>
                    <p className="text-xs text-muted-foreground">
                      {student.achievementsCount} {isRTL ? 'إنجاز' : 'achievements'}
                    </p>
                    {student.department && (
                      <>
                        <span className="text-xs text-muted-foreground">•</span>
                        <p className="text-xs text-muted-foreground">{student.department}</p>
                      </>
                    )}
                    {student.gpa > 0 && (
                      <>
                        <span className="text-xs text-muted-foreground">•</span>
                        <p className="text-xs text-muted-foreground">
                          GPA: {student.gpa.toFixed(2)}
                        </p>
                      </>
                    )}
                  </div>
                </div>
                <div className="text-end flex-shrink-0">
                  <p className="font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent text-lg">
                    {sortBy === 'xp' ? student.xp.toLocaleString() : 
                     sortBy === 'achievements' ? student.achievementsCount :
                     sortBy === 'level' ? student.level :
                     student.gpa.toFixed(2)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {sortBy === 'xp' ? 'XP' : 
                     sortBy === 'achievements' ? (isRTL ? 'إنجاز' : 'achievements') :
                     sortBy === 'level' ? (isRTL ? 'المستوى' : 'Level') :
                     'GPA'}
                  </p>
                </div>
              </motion.div>
              ))}
            </div>
          )}
        </CardContent>
      </CardGlass>
    </div>
  );
}

export default Admin;
