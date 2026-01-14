import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { MainLayout } from '@/components/layout/MainLayout';
import { AnimatedBackground } from '@/components/ui/animated-background';
import { useAuthStore } from '@/stores/authStore';
import { supabase } from '@/integrations/supabase/client';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardGlass, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { useLanguageStore } from '@/stores/languageStore';
import { useToast } from '@/hooks/use-toast';
import { useAdvisorStats } from '@/hooks/useAdvisorStats';
import { useEarlyWarning } from '@/hooks/useEarlyWarning';
import { useAdvisorStudents, AdvisorStudent } from '@/hooks/useAdvisorStudents';
import { usePeerMatching } from '@/hooks/usePeerMatching';
import { StudentAnalyticsView } from '@/components/advisor/StudentAnalyticsView';
import { exportAdvisorStatsToExcel, exportStudentListToExcel } from '@/utils/excelExport';
import { useQuery } from '@tanstack/react-query';
import { 
  AlertTriangle, TrendingDown, TrendingUp, Users, Search, Filter,
  Bell, Mail, MessageSquare, Eye, ChevronDown, ChevronUp,
  GraduationCap, BookOpen, Clock, Target, CheckCircle2, XCircle,
  BarChart3, PieChart, Activity, Send, UserCheck, AlertCircle, Award, Download,
  Network, Plus, Settings, Info, UserPlus
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, PieChart as RechartsPie, Pie, Cell, AreaChart, Area } from 'recharts';

type RiskLevel = 'high' | 'medium' | 'low';

const interventions = {
  high: [
    { ar: 'جلسة إرشاد عاجلة', en: 'Urgent counseling session' },
    { ar: 'خطة تحسين أكاديمي', en: 'Academic improvement plan' },
    { ar: 'تخفيف العبء الدراسي', en: 'Course load reduction' },
    { ar: 'إشعار ولي الأمر', en: 'Parent notification' },
  ],
  medium: [
    { ar: 'جلسة متابعة', en: 'Follow-up meeting' },
    { ar: 'دروس تقوية', en: 'Tutoring sessions' },
    { ar: 'مراقبة الحضور', en: 'Attendance monitoring' },
  ],
  low: [
    { ar: 'تشجيع ودعم', en: 'Encouragement and support' },
    { ar: 'مراجعة دورية', en: 'Periodic review' },
  ],
};

// Group Members List Component
function GroupMembersListView({ groupId, onRemove, isRTL }: { groupId: string; onRemove: (studentId: string) => void; isRTL: boolean }) {
  const { data: members = [], isLoading, error } = useQuery({
    queryKey: ['group-members-advisor', groupId],
    queryFn: async () => {
      if (!groupId) return [];
      
      try {
        // First get all members - simple query without joins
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

        // Get students with their data - separate query
        const { data: studentsData, error: studentsError } = await supabase
          .from('students')
          .select('id, student_id, department, user_id')
          .in('id', studentIds);
        
        if (studentsError) {
          console.error('Error fetching students:', studentsError);
          throw studentsError;
        }

        if (!studentsData || studentsData.length === 0) {
          return membersData.map((m: any) => ({
            ...m,
            students: null,
          }));
        }

        // Get user IDs for profiles
        const userIds = studentsData.map(s => s.user_id).filter(Boolean);
        
        // Get profiles - separate query
        let profileMap = new Map();
        if (userIds.length > 0) {
          const { data: profilesData, error: profilesError } = await supabase
            .from('profiles')
            .select('user_id, full_name, full_name_ar, avatar_url')
            .in('user_id', userIds);
          
          if (profilesError) {
            console.error('Error fetching profiles:', profilesError);
            // Don't throw - continue without profiles
          } else if (profilesData) {
            profileMap = new Map(profilesData.map(p => [p.user_id, p]));
          }
        }

        // Combine all data
        return membersData.map((member: any) => {
          const student = studentsData.find((s: any) => s.id === member.student_id);
          const profile = student?.user_id ? profileMap.get(student.user_id) : null;

          return {
            ...member,
            students: student ? {
              id: student.id,
              student_id: student.student_id,
              department: student.department,
              profiles: profile || null,
            } : null,
          };
        });
      } catch (err: any) {
        console.error('Error in GroupMembersListView query:', err);
        // Return empty array on error instead of throwing
        return [];
      }
    },
    enabled: !!groupId,
    retry: 1,
  });

  if (isLoading) {
    return <div className="text-center py-4">{isRTL ? 'جاري التحميل...' : 'Loading...'}</div>;
  }

  if (error) {
    console.error('Error loading group members:', error);
    return <p className="text-sm text-red-500 text-center py-4">{isRTL ? 'حدث خطأ في تحميل الأعضاء' : 'Error loading members'}</p>;
  }

  if (members.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-4">{isRTL ? 'لا يوجد أعضاء' : 'No members'}</p>;
  }

  return (
    <div className="space-y-2">
      {members.map((member: any) => {
        const student = member.students;
        const profile = student?.profiles;
        const memberName = isRTL && profile?.full_name_ar ? profile.full_name_ar : profile?.full_name || student?.student_id || 'Unknown';
        
        return (
          <div key={member.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
            <div className="flex items-center gap-3">
              <Avatar className="h-10 w-10">
                <AvatarImage src={profile?.avatar_url || undefined} />
                <AvatarFallback>{memberName.charAt(0)}</AvatarFallback>
              </Avatar>
              <div>
                <p className="text-sm font-medium">{memberName}</p>
                {student?.student_id && (
                  <p className="text-xs text-muted-foreground">{student.student_id}</p>
                )}
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onRemove(student?.id)}
            >
              <XCircle className="h-4 w-4 text-red-500" />
            </Button>
          </div>
        );
      })}
    </div>
  );
}

// Add Member List Component
function AddMemberToListView({ 
  advisorStudents, 
  peers, 
  existingMemberIds, 
  groupId, 
  onAdd, 
  isRTL 
}: { 
  advisorStudents: AdvisorStudent[]; 
  peers: any[]; 
  existingMemberIds: string[]; 
  groupId: string; 
  onAdd: (studentId: string) => void; 
  isRTL: boolean;
}) {
  const { data: currentMembers = [], error } = useQuery({
    queryKey: ['group-members-advisor-ids', groupId],
    queryFn: async () => {
      if (!groupId) return [];
      try {
        const { data, error: queryError } = await supabase
          .from('study_group_members')
          .select('student_id')
          .eq('group_id', groupId);
        
        if (queryError) {
          console.error('Error fetching member IDs:', queryError);
          return [];
        }
        
        return data?.map(m => m.student_id).filter(Boolean) || [];
      } catch (err) {
        console.error('Error in AddMemberToListView query:', err);
        return [];
      }
    },
    enabled: !!groupId,
    retry: 1,
  });

  const availableStudents = advisorStudents.filter(s => 
    !currentMembers.includes(s.id) && peers.some(p => p.id === s.id)
  );

  if (availableStudents.length === 0) {
    return <p className="text-sm text-muted-foreground text-center py-4">{isRTL ? 'لا يوجد طلاب متاحين' : 'No available students'}</p>;
  }

  return (
    <div className="space-y-2">
      {availableStudents.map((student) => {
        const peer = peers.find(p => p.id === student.id);
        const studentName = isRTL ? student.nameAr : student.name;
        
        return (
          <div
            key={student.id}
            className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/50 transition-colors"
          >
            <div className="flex items-center gap-3">
              <Avatar className="h-10 w-10">
                <AvatarFallback>{studentName.charAt(0)}</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-medium">{studentName}</p>
                <p className="text-xs text-muted-foreground">{student.studentId} • {isRTL ? student.departmentAr : student.department}</p>
              </div>
            </div>
            <Button
              size="sm"
              onClick={() => onAdd(student.id)}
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

export default function AdvisorDashboard() {
  const { language } = useLanguageStore();
  const { toast } = useToast();
  const { user } = useAuthStore();
  const { stats, isLoading: statsLoading } = useAdvisorStats();
  const { runCheck: runEarlyWarning, isLoading: warningLoading, result: warningResult } = useEarlyWarning();
  const { data: advisorStudents = [], isLoading: studentsLoading } = useAdvisorStudents();
  const { studyGroups, addMember, removeMember, deleteGroup, peers, isLoading: groupsLoading } = usePeerMatching();
  const isRTL = language === 'ar';

  // Use real data if available, otherwise fall back to empty array (not mock data)
  const students: AdvisorStudent[] = advisorStudents;
  const [profile, setProfile] = useState<{ full_name: string; full_name_ar: string | null; avatar_url: string | null } | null>(null);
  const [selectedStudentForAnalytics, setSelectedStudentForAnalytics] = useState<{ studentId: string; userId: string } | null>(null);
  const [selectedGroupForManagement, setSelectedGroupForManagement] = useState<any>(null);
  const [showGroupMembersDialog, setShowGroupMembersDialog] = useState(false);
  const [showAddMemberDialog, setShowAddMemberDialog] = useState(false);

  // Fetch advisor profile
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
    ? (profile?.full_name_ar || profile?.full_name || user?.email?.split('@')[0] || 'مشرف')
    : (profile?.full_name || user?.email?.split('@')[0] || 'Advisor');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRisk, setFilterRisk] = useState<string>('all');
  const [filterDept, setFilterDept] = useState<string>('all');
  const [selectedStudent, setSelectedStudent] = useState<AdvisorStudent | null>(null);
  const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
  const [showNotificationDialog, setShowNotificationDialog] = useState(false);
  const [notificationMessage, setNotificationMessage] = useState('');

  const filteredStudents = students.filter(student => {
    const name = isRTL ? student.nameAr : student.name;
    const matchesSearch = name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         student.studentId.includes(searchQuery);
    const matchesRisk = filterRisk === 'all' || student.riskLevel === filterRisk;
    const matchesDept = filterDept === 'all' || student.department === filterDept;
    return matchesSearch && matchesRisk && matchesDept;
  });

  const riskCounts = {
    high: students.filter(s => s.riskLevel === 'high').length,
    medium: students.filter(s => s.riskLevel === 'medium').length,
    low: students.filter(s => s.riskLevel === 'low').length,
  };

  const departments = [...new Set(students.map(s => s.department))];

  const pieData = [
    { name: isRTL ? 'خطر عالي' : 'High Risk', value: riskCounts.high, color: '#ef4444' },
    { name: isRTL ? 'خطر متوسط' : 'Medium Risk', value: riskCounts.medium, color: '#f59e0b' },
    { name: isRTL ? 'خطر منخفض' : 'Low Risk', value: riskCounts.low, color: '#22c55e' },
  ];

  const getRiskBadge = (level: RiskLevel) => {
    const config = {
      high: { class: 'bg-red-500 text-white', icon: AlertTriangle, text: isRTL ? 'عالي' : 'High' },
      medium: { class: 'bg-yellow-500 text-white', icon: AlertCircle, text: isRTL ? 'متوسط' : 'Medium' },
      low: { class: 'bg-green-500 text-white', icon: CheckCircle2, text: isRTL ? 'منخفض' : 'Low' },
    };
    const { class: className, icon: Icon, text } = config[level];
    return (
      <Badge className={`${className} gap-1`}>
        <Icon className="h-3 w-3" />
        {text}
      </Badge>
    );
  };

  const toggleStudentSelection = (id: string) => {
    setSelectedStudents(prev =>
      prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
    );
  };

  const handleSendNotification = () => {
    if (!notificationMessage.trim()) return;
    toast({
      title: isRTL ? 'تم الإرسال' : 'Sent',
      description: isRTL
        ? `تم إرسال الإشعار إلى ${selectedStudents.length} طالب`
        : `Notification sent to ${selectedStudents.length} students`,
    });
    setShowNotificationDialog(false);
    setNotificationMessage('');
    setSelectedStudents([]);
  };

  const texts = {
    title: isRTL ? 'لوحة المشرف الأكاديمي' : 'Advisor Dashboard',
    subtitle: isRTL ? 'نظام الإنذار المبكر ومتابعة الطلاب' : 'Early Warning System & Student Monitoring',
    overview: isRTL ? 'نظرة عامة' : 'Overview',
    students: isRTL ? 'الطلاب' : 'Students',
    analytics: isRTL ? 'التحليلات' : 'Analytics',
    totalStudents: isRTL ? 'إجمالي الطلاب' : 'Total Students',
    atRisk: isRTL ? 'معرضون للخطر' : 'At Risk',
    needsAttention: isRTL ? 'يحتاجون انتباه' : 'Needs Attention',
    onTrack: isRTL ? 'على المسار الصحيح' : 'On Track',
    search: isRTL ? 'بحث عن طالب...' : 'Search students...',
    allRiskLevels: isRTL ? 'جميع مستويات الخطر' : 'All Risk Levels',
    allDepartments: isRTL ? 'جميع الأقسام' : 'All Departments',
    sendNotification: isRTL ? 'إرسال إشعار' : 'Send Notification',
    selectedStudents: isRTL ? 'الطلاب المحددون' : 'Selected Students',
    gpa: isRTL ? 'المعدل' : 'GPA',
    attendance: isRTL ? 'الحضور' : 'Attendance',
    riskFactors: isRTL ? 'عوامل الخطر' : 'Risk Factors',
    interventions: isRTL ? 'التدخلات المقترحة' : 'Suggested Interventions',
    contact: isRTL ? 'معلومات التواصل' : 'Contact Info',
    performance: isRTL ? 'الأداء الأكاديمي' : 'Academic Performance',
    viewDetails: isRTL ? 'عرض التفاصيل' : 'View Details',
    gpaHistory: isRTL ? 'تاريخ المعدل' : 'GPA History',
    courses: isRTL ? 'المقررات' : 'Courses',
    failing: isRTL ? 'راسب' : 'Failing',
    message: isRTL ? 'الرسالة' : 'Message',
    send: isRTL ? 'إرسال' : 'Send',
  };

  return (
    <MainLayout>
      <AnimatedBackground />
      <div className="relative min-h-screen">
        <div className="p-4 md:p-6 space-y-6">
          {/* Welcome Header */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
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
                        {texts.subtitle}
                      </p>
                    </div>
                  </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Button 
                        variant="default" 
                        className="gap-2"
                        onClick={runEarlyWarning}
                        disabled={warningLoading}
                      >
                        <AlertTriangle className="h-4 w-4" />
                        {warningLoading 
                          ? (isRTL ? 'جاري الفحص...' : 'Checking...')
                          : (isRTL ? 'فحص الإنذار المبكر' : 'Run Early Warning')
                        }
                      </Button>
                      <Button 
                        variant="outline" 
                        className="gap-2"
                        onClick={() => {
                          if (stats) {
                            exportAdvisorStatsToExcel(stats, language);
                            toast({
                              title: isRTL ? 'تم التصدير' : 'Exported',
                              description: isRTL ? 'تم تصدير الإحصائيات بنجاح' : 'Statistics exported successfully'
                            });
                          }
                        }}
                      >
                        <Download className="h-4 w-4" />
                        {isRTL ? 'تصدير Excel' : 'Export Excel'}
                      </Button>
                      {selectedStudents.length > 0 && (
                        <Button onClick={() => setShowNotificationDialog(true)} className="gap-2">
                          <Bell className="h-4 w-4" />
                          {texts.sendNotification} ({selectedStudents.length})
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </CardGlass>
            </motion.div>

          {/* Stats Cards */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="grid grid-cols-2 md:grid-cols-4 gap-4"
          >
            <CardGlass className="relative overflow-hidden group hover:shadow-lg transition-all">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-purple-500/10 opacity-0 group-hover:opacity-100 transition-opacity" />
              <CardContent className="p-4 relative">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-xl bg-primary/10">
                    <Users className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-2xl font-bold">{students.length}</p>
                    <p className="text-xs text-muted-foreground">{texts.totalStudents}</p>
                  </div>
                </div>
              </CardContent>
            </CardGlass>
          <CardGlass className="relative overflow-hidden group hover:shadow-lg transition-all border-red-200 dark:border-red-900">
            <div className="absolute inset-0 bg-gradient-to-br from-red-500/10 to-red-600/10 opacity-0 group-hover:opacity-100 transition-opacity" />
            <CardContent className="p-4 relative">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-red-500/10">
                  <AlertTriangle className="h-5 w-5 text-red-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-red-500">{riskCounts.high}</p>
                  <p className="text-xs text-muted-foreground">{texts.atRisk}</p>
                </div>
              </div>
            </CardContent>
          </CardGlass>
          <CardGlass className="relative overflow-hidden group hover:shadow-lg transition-all border-yellow-200 dark:border-yellow-900">
            <div className="absolute inset-0 bg-gradient-to-br from-yellow-500/10 to-yellow-600/10 opacity-0 group-hover:opacity-100 transition-opacity" />
            <CardContent className="p-4 relative">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-yellow-500/10">
                  <AlertCircle className="h-5 w-5 text-yellow-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-yellow-500">{riskCounts.medium}</p>
                  <p className="text-xs text-muted-foreground">{texts.needsAttention}</p>
                </div>
              </div>
            </CardContent>
          </CardGlass>
          <CardGlass className="relative overflow-hidden group hover:shadow-lg transition-all border-green-200 dark:border-green-900">
            <div className="absolute inset-0 bg-gradient-to-br from-green-500/10 to-green-600/10 opacity-0 group-hover:opacity-100 transition-opacity" />
            <CardContent className="p-4 relative">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-green-500/10">
                  <CheckCircle2 className="h-5 w-5 text-green-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold text-green-500">{riskCounts.low}</p>
                  <p className="text-xs text-muted-foreground">{texts.onTrack}</p>
                </div>
              </div>
            </CardContent>
          </CardGlass>
          </motion.div>

          <Tabs defaultValue="students" className="space-y-6">
          <TabsList>
            <TabsTrigger value="students" className="gap-2">
              <Users className="h-4 w-4" />
              {texts.students}
            </TabsTrigger>
            <TabsTrigger value="analytics" className="gap-2">
              <BarChart3 className="h-4 w-4" />
              {texts.analytics}
            </TabsTrigger>
            <TabsTrigger value="groups" className="gap-2">
              <Network className="h-4 w-4" />
              {isRTL ? 'إدارة المجموعات' : 'Study Groups'}
            </TabsTrigger>
          </TabsList>

          {/* Students Tab */}
          <TabsContent value="students" className="space-y-4">
            {/* Filters */}
            <CardGlass>
              <CardContent className="p-4">
                <div className="flex flex-col md:flex-row gap-4">
                  <div className="relative flex-1">
                    <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder={texts.search}
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="ps-9"
                    />
                  </div>
                  <Select value={filterRisk} onValueChange={setFilterRisk}>
                    <SelectTrigger className="w-full md:w-[180px]">
                      <SelectValue placeholder={texts.allRiskLevels} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{texts.allRiskLevels}</SelectItem>
                      <SelectItem value="high">{isRTL ? 'خطر عالي' : 'High Risk'}</SelectItem>
                      <SelectItem value="medium">{isRTL ? 'خطر متوسط' : 'Medium Risk'}</SelectItem>
                      <SelectItem value="low">{isRTL ? 'خطر منخفض' : 'Low Risk'}</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={filterDept} onValueChange={setFilterDept}>
                    <SelectTrigger className="w-full md:w-[200px]">
                      <SelectValue placeholder={texts.allDepartments} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{texts.allDepartments}</SelectItem>
                      {departments.map(dept => (
                        <SelectItem key={dept} value={dept}>{dept}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </CardGlass>

            {/* Students List */}
            {studentsLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => (
                  <CardGlass key={i}>
                    <CardContent className="p-4">
                      <div className="flex items-center gap-4">
                        <Skeleton className="h-12 w-12 rounded" />
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-4 w-48" />
                          <Skeleton className="h-3 w-32" />
                        </div>
                      </div>
                    </CardContent>
                  </CardGlass>
                ))}
              </div>
            ) : filteredStudents.length === 0 ? (
              <CardGlass>
                <CardContent className="p-8 text-center">
                  <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">
                    {isRTL ? 'لا يوجد طلاب مربوطين بك حالياً' : 'No students assigned to you yet'}
                  </p>
                </CardContent>
              </CardGlass>
            ) : (
              <div className="space-y-3">
                {filteredStudents.map(student => (
                <motion.div
                  key={student.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <CardGlass className={`transition-all ${
                    student.riskLevel === 'high' ? 'border-red-300 dark:border-red-800' :
                    student.riskLevel === 'medium' ? 'border-yellow-300 dark:border-yellow-800' : ''
                  }`}>
                    <CardContent className="p-4">
                      <div className="flex items-start gap-4">
                        <Checkbox
                          checked={selectedStudents.includes(student.id)}
                          onCheckedChange={() => toggleStudentSelection(student.id)}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-3">
                            <div>
                              <h4 className="font-semibold flex items-center gap-2">
                                {isRTL ? student.nameAr : student.name}
                                {getRiskBadge(student.riskLevel)}
                              </h4>
                              <p className="text-sm text-muted-foreground">
                                {student.studentId} • {isRTL ? student.departmentAr : student.department}
                                {student.year_level && (
                                  <span className="ml-2">
                                    • {isRTL ? `السنة ${student.year_level}` : `Year ${student.year_level}`}
                                  </span>
                                )}
                              </p>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setSelectedStudent(student)}
                                className="gap-1"
                              >
                                <Eye className="h-4 w-4" />
                                {texts.viewDetails}
                              </Button>
                              <Button
                                variant="default"
                                size="sm"
                                onClick={() => setSelectedStudentForAnalytics({ 
                                  studentId: student.student_id, 
                                  userId: student.user_id 
                                })}
                                className="gap-1"
                              >
                                <BarChart3 className="h-4 w-4" />
                                {isRTL ? 'التحليلات الكاملة' : 'Full Analytics'}
                              </Button>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div>
                              <p className="text-xs text-muted-foreground mb-1">{texts.gpa}</p>
                              <div className="flex items-center gap-2">
                                <span className={`text-lg font-bold ${
                                  student.gpa < 2.0 ? 'text-red-500' :
                                  student.gpa < 2.5 ? 'text-yellow-500' : 'text-green-500'
                                }`}>
                                  {student.gpa.toFixed(2)}
                                </span>
                                {student.gpa < student.previousGpa ? (
                                  <TrendingDown className="h-4 w-4 text-red-500" />
                                ) : (
                                  <TrendingUp className="h-4 w-4 text-green-500" />
                                )}
                              </div>
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground mb-1">{texts.attendance}</p>
                              <div className="flex items-center gap-2">
                                <span className={`font-semibold ${
                                  student.attendanceRate < 70 ? 'text-red-500' :
                                  student.attendanceRate < 85 ? 'text-yellow-500' : 'text-green-500'
                                }`}>
                                  {student.attendanceRate}%
                                </span>
                              </div>
                            </div>
                            <div>
                              <p className="text-xs text-muted-foreground mb-1">{texts.courses}</p>
                              <span>{student.enrolledCourses}</span>
                              {student.failingCourses > 0 && (
                                <Badge variant="destructive" className="ms-2 text-xs">
                                  {student.failingCourses} {texts.failing}
                                </Badge>
                              )}
                            </div>
                            <div className="flex gap-2">
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <Mail className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MessageSquare className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>

                          {student.riskFactors.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1">
                              {student.riskFactors.slice(0, 3).map((factor, i) => (
                                <Badge key={i} variant="outline" className="text-xs">
                                  {factor}
                                </Badge>
                              ))}
                              {student.riskFactors.length > 3 && (
                                <Badge variant="outline" className="text-xs">
                                  +{student.riskFactors.length - 3}
                                </Badge>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </CardGlass>
                </motion.div>
              ))}
              </div>
            )}
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-6">
            {/* Summary Stats */}
            {stats && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/5">
                  <CardContent className="p-4 text-center">
                    <p className="text-3xl font-bold text-blue-600">{stats.totalStudents}</p>
                    <p className="text-sm text-muted-foreground">{isRTL ? 'إجمالي الطلاب' : 'Total Students'}</p>
                  </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-green-500/10 to-green-600/5">
                  <CardContent className="p-4 text-center">
                    <p className="text-3xl font-bold text-green-600">{stats.avgGpa.toFixed(2)}</p>
                    <p className="text-sm text-muted-foreground">{isRTL ? 'متوسط المعدل' : 'Average GPA'}</p>
                  </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-yellow-500/10 to-yellow-600/5">
                  <CardContent className="p-4 text-center">
                    <p className="text-3xl font-bold text-yellow-600">{stats.atRiskPercentage.toFixed(1)}%</p>
                    <p className="text-sm text-muted-foreground">{isRTL ? 'نسبة المعرضين للخطر' : 'At Risk %'}</p>
                  </CardContent>
                </Card>
                <Card className="bg-gradient-to-br from-purple-500/10 to-purple-600/5">
                  <CardContent className="p-4 text-center">
                    <p className="text-3xl font-bold text-purple-600">{stats.excellentStudents}</p>
                    <p className="text-sm text-muted-foreground">{isRTL ? 'طلاب متفوقون' : 'Excellent Students'}</p>
                  </CardContent>
                </Card>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Risk Distribution */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <PieChart className="h-5 w-5 text-primary" />
                    {isRTL ? 'توزيع مستويات الخطر' : 'Risk Level Distribution'}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[250px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <RechartsPie>
                        <Pie
                          data={stats?.riskDistribution || pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={80}
                          paddingAngle={5}
                          dataKey={stats ? 'count' : 'value'}
                          label={({ name, value, count }) => `${isRTL && stats ? (stats.riskDistribution.find(r => r.count === count)?.labelAr || name) : name}: ${count || value}`}
                        >
                          {(stats?.riskDistribution || pieData).map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </RechartsPie>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* GPA Distribution */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <BarChart3 className="h-5 w-5 text-primary" />
                    {isRTL ? 'توزيع المعدلات' : 'GPA Distribution'}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[250px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats?.gpaDistribution || []}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="range" fontSize={10} />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Department Stats */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <GraduationCap className="h-5 w-5 text-primary" />
                    {isRTL ? 'إحصائيات الأقسام' : 'Department Statistics'}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[250px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats?.departmentStats || []} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" domain={[0, 4]} />
                        <YAxis type="category" dataKey="department" width={100} fontSize={10} />
                        <Tooltip />
                        <Bar dataKey="avgGpa" fill="hsl(var(--secondary))" radius={[0, 4, 4, 0]} name={isRTL ? 'متوسط المعدل' : 'Avg GPA'} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Monthly Trends */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Activity className="h-5 w-5 text-primary" />
                    {isRTL ? 'اتجاهات المعدل الشهرية' : 'Monthly GPA Trends'}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[250px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={stats?.monthlyTrends || []}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="month" fontSize={10} />
                        <YAxis domain={[0, 4]} />
                        <Tooltip />
                        <Area
                          type="monotone"
                          dataKey="avgGpa"
                          stroke="hsl(var(--primary))"
                          fill="hsl(var(--primary) / 0.2)"
                          name={isRTL ? 'متوسط المعدل' : 'Avg GPA'}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              {/* Year Level Distribution */}
              <Card className="md:col-span-2">
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Users className="h-5 w-5 text-primary" />
                    {isRTL ? 'توزيع الطلاب حسب السنة الدراسية' : 'Students by Year Level'}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[200px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats?.yearDistribution || []}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey={isRTL ? 'year' : 'yearEn'} />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="count" fill="hsl(var(--secondary))" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Study Groups Management Tab */}
          <TabsContent value="groups" className="space-y-4">
            <CardGlass>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Network className="h-5 w-5" />
                  {isRTL ? 'إدارة مجموعات الدراسة' : 'Study Groups Management'}
                </CardTitle>
                <CardDescription>
                  {isRTL ? 'إدارة مجموعات الدراسة وإضافة/إزالة الأعضاء' : 'Manage study groups and add/remove members'}
                </CardDescription>
              </CardHeader>
            <CardContent>
              {groupsLoading ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                  <p className="text-muted-foreground mt-4">{isRTL ? 'جاري التحميل...' : 'Loading...'}</p>
                </div>
              ) : studyGroups.length === 0 ? (
                  <div className="text-center py-8">
                    <Network className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">
                      {isRTL ? 'لا توجد مجموعات دراسية' : 'No study groups found'}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {studyGroups.map((group) => {
                      const advisorStudentsInGroup = students.filter(s => 
                        peers.some(p => p.id === s.id)
                      );
                      
                      return (
                        <CardGlass key={group.id} className="hover:shadow-lg transition-shadow">
                          <CardHeader>
                            <div className="flex items-start justify-between">
                              <div>
                                <CardTitle className="text-lg">
                                  {isRTL && group.name_ar ? group.name_ar : group.name}
                                </CardTitle>
                                <CardDescription className="mt-1">
                                  {group.description || (isRTL ? 'لا يوجد وصف' : 'No description')}
                                </CardDescription>
                              </div>
                              <Badge variant="secondary">
                                <Users className="h-3 w-3 mr-1" />
                                {group.members_count}/{group.max_members}
                              </Badge>
                            </div>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              {group.course_name && (
                                <Badge variant="outline">
                                  <BookOpen className="h-3 w-3 mr-1" />
                                  {group.course_name}
                                </Badge>
                              )}
                            </div>
                            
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
                                <Users className="h-4 w-4 mr-2" />
                                {isRTL ? 'الأعضاء' : 'Members'}
                              </Button>
                              <Button
                                variant="destructive"
                                size="sm"
                                onClick={() => {
                                  if (confirm(isRTL ? 'هل تريد حذف هذه المجموعة؟' : 'Are you sure you want to delete this group?')) {
                                    deleteGroup(group.id);
                                  }
                                }}
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </div>
                          </CardContent>
                        </CardGlass>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </CardGlass>
          </TabsContent>
        </Tabs>

        {/* Group Members Management Dialog */}
        <Dialog open={showGroupMembersDialog} onOpenChange={setShowGroupMembersDialog}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between">
                <span>
                  {isRTL ? 'إدارة أعضاء المجموعة' : 'Manage Group Members'} - {selectedGroupForManagement && (isRTL && selectedGroupForManagement.name_ar ? selectedGroupForManagement.name_ar : selectedGroupForManagement.name)}
                </span>
              </DialogTitle>
              <DialogDescription>
                {selectedGroupForManagement && `${selectedGroupForManagement.members_count}/${selectedGroupForManagement.max_members} ${isRTL ? 'عضو' : 'members'}`}
              </DialogDescription>
            </DialogHeader>
            
            {selectedGroupForManagement && (
              <div className="space-y-4 mt-4">
                <div className="flex justify-between items-center">
                  <h4 className="font-semibold">
                    {isRTL ? 'الأعضاء الحاليون' : 'Current Members'} ({selectedGroupForManagement.members_count}/{selectedGroupForManagement.max_members})
                  </h4>
                  {selectedGroupForManagement.members_count < selectedGroupForManagement.max_members && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowAddMemberDialog(true)}
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      {isRTL ? 'إضافة عضو' : 'Add Member'}
                    </Button>
                  )}
                </div>
                
                <GroupMembersListView 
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
              <DialogTitle>{isRTL ? 'إضافة عضو إلى المجموعة' : 'Add Member to Group'}</DialogTitle>
              <DialogDescription>
                {isRTL ? 'اختر طالباً لإضافته إلى هذه المجموعة' : 'Select a student to add to this group'}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 mt-4 max-h-96 overflow-y-auto">
              {selectedGroupForManagement && (
                <AddMemberToListView
                  advisorStudents={students}
                  peers={peers}
                  existingMemberIds={[]}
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

        {/* Student Analytics View */}
        {selectedStudentForAnalytics && (
          <StudentAnalyticsView
            studentId={selectedStudentForAnalytics.studentId}
            userId={selectedStudentForAnalytics.userId}
            isOpen={!!selectedStudentForAnalytics}
            onClose={() => setSelectedStudentForAnalytics(null)}
          />
        )}

        {/* Student Detail Dialog */}
        <Dialog open={!!selectedStudent} onOpenChange={() => setSelectedStudent(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            {selectedStudent && (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    {isRTL ? selectedStudent.nameAr : selectedStudent.name}
                    {getRiskBadge(selectedStudent.riskLevel)}
                  </DialogTitle>
                  <DialogDescription>
                    {selectedStudent.studentId} • {isRTL ? selectedStudent.departmentAr : selectedStudent.department}
                    {selectedStudent.year_level && (
                      <span className="ml-2">
                        • {isRTL ? `السنة ${selectedStudent.year_level}` : `Year ${selectedStudent.year_level}`}
                      </span>
                    )}
                  </DialogDescription>
                </DialogHeader>

                <div className="space-y-6">
                  {/* Stats */}
                  <div className="grid grid-cols-3 gap-4">
                    <div className="p-4 rounded-lg bg-muted text-center">
                      <p className={`text-2xl font-bold ${
                        selectedStudent.gpa < 2.0 ? 'text-red-500' : 'text-green-500'
                      }`}>
                        {selectedStudent.gpa.toFixed(2)}
                      </p>
                      <p className="text-xs text-muted-foreground">{texts.gpa}</p>
                    </div>
                    <div className="p-4 rounded-lg bg-muted text-center">
                      <p className={`text-2xl font-bold ${
                        selectedStudent.attendanceRate < 70 ? 'text-red-500' : ''
                      }`}>
                        {selectedStudent.attendanceRate}%
                      </p>
                      <p className="text-xs text-muted-foreground">{texts.attendance}</p>
                    </div>
                    <div className="p-4 rounded-lg bg-muted text-center">
                      <p className="text-2xl font-bold">{selectedStudent.missedAssignments}</p>
                      <p className="text-xs text-muted-foreground">{isRTL ? 'واجبات ناقصة' : 'Missing'}</p>
                    </div>
                  </div>

                  {/* GPA History Chart */}
                  {selectedStudent.gpaHistory && selectedStudent.gpaHistory.length > 0 && (
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="text-sm">{texts.gpaHistory}</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="h-[150px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={selectedStudent.gpaHistory}>
                              <CartesianGrid strokeDasharray="3 3" />
                              <XAxis dataKey="semester" fontSize={12} />
                              <YAxis domain={[0, 4]} fontSize={12} />
                              <Tooltip />
                              <Line
                                type="monotone"
                                dataKey="gpa"
                                stroke="hsl(var(--primary))"
                                strokeWidth={2}
                                dot={{ fill: 'hsl(var(--primary))' }}
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Risk Factors */}
                  <div>
                    <h4 className="font-medium mb-2 flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-red-500" />
                      {texts.riskFactors}
                    </h4>
                    <div className="flex flex-wrap gap-2">
                      {selectedStudent.riskFactors.map((factor, i) => (
                        <Badge key={i} variant="destructive">{factor}</Badge>
                      ))}
                    </div>
                  </div>

                  {/* Interventions */}
                  <div>
                    <h4 className="font-medium mb-2 flex items-center gap-2">
                      <Target className="h-4 w-4 text-blue-500" />
                      {texts.interventions}
                    </h4>
                    <ul className="space-y-2">
                      {interventions[selectedStudent.riskLevel].map((intervention, i) => (
                        <li key={i} className="flex items-center gap-2 text-sm">
                          <CheckCircle2 className="h-4 w-4 text-green-500" />
                          {isRTL ? intervention.ar : intervention.en}
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Contact */}
                  <div>
                    <h4 className="font-medium mb-2">{texts.contact}</h4>
                    <div className="space-y-1 text-sm">
                      <p className="flex items-center gap-2">
                        <Mail className="h-4 w-4 text-muted-foreground" />
                        {selectedStudent.email}
                      </p>
                      {selectedStudent.phone && (
                        <p className="flex items-center gap-2">
                          <MessageSquare className="h-4 w-4 text-muted-foreground" />
                          {selectedStudent.phone}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button className="flex-1 gap-2">
                      <Mail className="h-4 w-4" />
                      {isRTL ? 'إرسال بريد' : 'Send Email'}
                    </Button>
                    <Button variant="outline" className="flex-1 gap-2">
                      <MessageSquare className="h-4 w-4" />
                      {isRTL ? 'جدولة اجتماع' : 'Schedule Meeting'}
                    </Button>
                  </div>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>

        {/* Batch Notification Dialog */}
        <Dialog open={showNotificationDialog} onOpenChange={setShowNotificationDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{texts.sendNotification}</DialogTitle>
              <DialogDescription>
                {isRTL
                  ? `إرسال إشعار إلى ${selectedStudents.length} طالب`
                  : `Send notification to ${selectedStudents.length} students`}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">{texts.message}</label>
                <Textarea
                  value={notificationMessage}
                  onChange={e => setNotificationMessage(e.target.value)}
                  placeholder={isRTL ? 'اكتب رسالتك هنا...' : 'Write your message here...'}
                  rows={4}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setShowNotificationDialog(false)}>
                  {isRTL ? 'إلغاء' : 'Cancel'}
                </Button>
                <Button onClick={handleSendNotification} className="gap-2">
                  <Send className="h-4 w-4" />
                  {texts.send}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
        </div>
      </div>
    </MainLayout>
  );
}
