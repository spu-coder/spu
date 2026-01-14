import { useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useAdminDeadlines } from '@/hooks/useAdminDeadlines';
import { useAdvisorStudents } from '@/hooks/useAdvisorStudents';
import { useLanguageStore } from '@/stores/languageStore';
import { toast } from 'sonner';
import { Plus, Clock, Users, Search, Loader2, Trash2, Edit, Calendar } from 'lucide-react';
import { AddDeadlineDialog } from '@/components/deadlines/AddDeadlineDialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Checkbox } from '@/components/ui/checkbox';

interface Deadline {
  id: string;
  title: string;
  title_ar: string | null;
  description: string | null;
  due_date: string;
  start_date: string | null;
  end_date: string | null;
  academic_period: string | null;
  status: string | null;
  priority: string | null;
  category: string | null;
  is_advisor_assigned: boolean | null;
  assigned_by: string | null;
  created_at: string;
  student_id: string;
  course_id: string | null;
  student?: {
    student_id: string;
    user_id: string | null;
  } | null;
  course?: {
    name: string;
    name_ar: string | null;
    code: string;
  } | null;
  assigned_by_profile?: {
    full_name: string;
    full_name_ar: string | null;
  } | null;
}

export function AdminDeadlinesManager() {
  const { language, t } = useLanguageStore();
  const isRTL = language === 'ar';
  const { addDeadlineForStudents } = useAdminDeadlines();
  const { data: advisorStudents = [] } = useAdvisorStudents();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  // Fetch all deadlines assigned by admins/advisors
  const { data: deadlines = [], isLoading, refetch } = useQuery({
    queryKey: ['deadlines', 'admin'],
    queryFn: async (): Promise<Deadline[]> => {
      const { data, error } = await supabase
        .from('deadlines')
        .select(`
          id,
          title,
          title_ar,
          description,
          due_date,
          start_date,
          end_date,
          academic_period,
          status,
          priority,
          category,
          is_advisor_assigned,
          assigned_by,
          created_at,
          student_id,
          course_id,
          student:students(student_id, user_id),
          course:courses(name, name_ar, code),
          assigned_by_profile:profiles!deadlines_assigned_by_fkey(full_name, full_name_ar)
        `)
        .eq('is_advisor_assigned', true)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data || []) as unknown as Deadline[];
    },
  });

  // Refetch deadlines when they are updated
  useEffect(() => {
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (event?.query?.queryKey?.[0] === 'deadlines') {
        refetch();
      }
    });
    return unsubscribe;
  }, [queryClient, refetch]);

  // Get student profiles for display
  const studentUserIds = deadlines
    .map(d => d.student?.user_id)
    .filter((id): id is string => id !== null && id !== undefined);

  const { data: studentProfiles = [] } = useQuery({
    queryKey: ['student-profiles', studentUserIds],
    queryFn: async () => {
      if (studentUserIds.length === 0) return [];
      const { data } = await supabase
        .from('profiles')
        .select('user_id, full_name, full_name_ar')
        .in('user_id', studentUserIds);
      return data || [];
    },
    enabled: studentUserIds.length > 0,
  });

  const profileMap = new Map(studentProfiles.map(p => [p.user_id, p]));

  // Filter deadlines
  const filteredDeadlines = deadlines.filter(deadline => {
    const matchesSearch = 
      deadline.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (deadline.title_ar?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false) ||
      deadline.student?.student_id?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      deadline.course?.code?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'all' || deadline.status === statusFilter;
    const matchesPriority = priorityFilter === 'all' || deadline.priority === priorityFilter;

    return matchesSearch && matchesStatus && matchesPriority;
  });

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString(isRTL ? 'ar-SY' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusBadge = (status: string | null) => {
    switch (status) {
      case 'current':
        return <Badge variant="default" className="bg-green-500/10 text-green-600 dark:text-green-400">{isRTL ? 'حالية' : 'Current'}</Badge>;
      case 'expired':
        return <Badge variant="destructive">{isRTL ? 'منتهية' : 'Expired'}</Badge>;
      case 'completed':
        return <Badge variant="secondary">{isRTL ? 'مكتملة' : 'Completed'}</Badge>;
      default:
        return <Badge variant="outline">{status || '-'}</Badge>;
    }
  };

  const getPriorityBadge = (priority: string | null) => {
    switch (priority) {
      case 'urgent':
        return <Badge variant="destructive">{isRTL ? 'عاجل' : 'Urgent'}</Badge>;
      case 'high':
        return <Badge className="bg-orange-500/10 text-orange-600 dark:text-orange-400">{isRTL ? 'عالية' : 'High'}</Badge>;
      case 'medium':
        return <Badge variant="secondary">{isRTL ? 'متوسطة' : 'Medium'}</Badge>;
      case 'low':
        return <Badge variant="outline">{isRTL ? 'منخفضة' : 'Low'}</Badge>;
      default:
        return <Badge variant="outline">{priority || '-'}</Badge>;
    }
  };

  const getStudentName = (deadline: Deadline) => {
    if (!deadline.student?.user_id) return deadline.student?.student_id || '-';
    const profile = profileMap.get(deadline.student.user_id);
    return isRTL 
      ? (profile?.full_name_ar || profile?.full_name || deadline.student.student_id)
      : (profile?.full_name || deadline.student.student_id);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                {isRTL ? 'إدارة المواعيد النهائية' : 'Deadlines Management'}
              </CardTitle>
              <CardDescription>
                {isRTL 
                  ? 'عرض وإدارة جميع المواعيد النهائية المخصصة للطلاب'
                  : 'View and manage all deadlines assigned to students'}
              </CardDescription>
            </div>
            <AddDeadlineDialog
              open={isAddDialogOpen}
              onOpenChange={(open) => {
                setIsAddDialogOpen(open);
                if (!open) {
                  // Refetch deadlines when dialog closes
                  refetch();
                }
              }}
              trigger={
                <Button className="gap-2">
                  <Plus className="h-4 w-4" />
                  {isRTL ? 'إضافة موعد نهائي' : 'Add Deadline'}
                </Button>
              }
            />
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className={`flex flex-col md:flex-row gap-4 ${isRTL ? 'md:flex-row-reverse' : ''}`}>
            <div className="relative flex-1">
              <Search className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground`} />
              <Input
                placeholder={isRTL ? 'البحث في المواعيد...' : 'Search deadlines...'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={isRTL ? 'pl-10' : 'pr-10'}
                dir={isRTL ? 'rtl' : 'ltr'}
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full md:w-[180px]">
                <SelectValue placeholder={isRTL ? 'الحالة' : 'Status'} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{isRTL ? 'جميع الحالات' : 'All Statuses'}</SelectItem>
                <SelectItem value="current">{isRTL ? 'حالية' : 'Current'}</SelectItem>
                <SelectItem value="expired">{isRTL ? 'منتهية' : 'Expired'}</SelectItem>
                <SelectItem value="completed">{isRTL ? 'مكتملة' : 'Completed'}</SelectItem>
              </SelectContent>
            </Select>
            <Select value={priorityFilter} onValueChange={setPriorityFilter}>
              <SelectTrigger className="w-full md:w-[180px]">
                <SelectValue placeholder={isRTL ? 'الأولوية' : 'Priority'} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{isRTL ? 'جميع الأولويات' : 'All Priorities'}</SelectItem>
                <SelectItem value="urgent">{isRTL ? 'عاجل' : 'Urgent'}</SelectItem>
                <SelectItem value="high">{isRTL ? 'عالية' : 'High'}</SelectItem>
                <SelectItem value="medium">{isRTL ? 'متوسطة' : 'Medium'}</SelectItem>
                <SelectItem value="low">{isRTL ? 'منخفضة' : 'Low'}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Statistics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4">
                <div className="text-2xl font-bold">{deadlines.length}</div>
                <div className="text-sm text-muted-foreground">{isRTL ? 'إجمالي المواعيد' : 'Total Deadlines'}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-2xl font-bold text-green-600">{deadlines.filter(d => d.status === 'current').length}</div>
                <div className="text-sm text-muted-foreground">{isRTL ? 'حالية' : 'Current'}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-2xl font-bold text-red-600">{deadlines.filter(d => d.status === 'expired').length}</div>
                <div className="text-sm text-muted-foreground">{isRTL ? 'منتهية' : 'Expired'}</div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="text-2xl font-bold text-blue-600">{deadlines.filter(d => d.status === 'completed').length}</div>
                <div className="text-sm text-muted-foreground">{isRTL ? 'مكتملة' : 'Completed'}</div>
              </CardContent>
            </Card>
          </div>

          {/* Deadlines Table */}
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : filteredDeadlines.length === 0 ? (
            <div className="text-center py-12">
              <Clock className="h-12 w-12 mx-auto text-muted-foreground mb-4 opacity-50" />
              <p className="text-muted-foreground">
                {isRTL ? 'لا توجد مواعيد نهائية' : 'No deadlines found'}
              </p>
            </div>
          ) : (
            <ScrollArea className="h-[600px] rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{isRTL ? 'العنوان' : 'Title'}</TableHead>
                    <TableHead>{isRTL ? 'الطالب' : 'Student'}</TableHead>
                    <TableHead>{isRTL ? 'المقرر' : 'Course'}</TableHead>
                    <TableHead>{isRTL ? 'تاريخ البداية' : 'Start Date'}</TableHead>
                    <TableHead>{isRTL ? 'تاريخ النهاية' : 'End Date'}</TableHead>
                    <TableHead>{isRTL ? 'الحالة' : 'Status'}</TableHead>
                    <TableHead>{isRTL ? 'الأولوية' : 'Priority'}</TableHead>
                    <TableHead>{isRTL ? 'المخصص من' : 'Assigned By'}</TableHead>
                    <TableHead>{isRTL ? 'الفترة الأكاديمية' : 'Academic Period'}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredDeadlines.map((deadline) => (
                    <TableRow key={deadline.id}>
                      <TableCell>
                        <div>
                          <div className="font-medium">
                            {isRTL ? (deadline.title_ar || deadline.title) : deadline.title}
                          </div>
                          {deadline.description && (
                            <div className="text-sm text-muted-foreground line-clamp-1">
                              {deadline.description}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Users className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm">{getStudentName(deadline)}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {deadline.course ? (
                          <Badge variant="outline">
                            {deadline.course.code}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-3 w-3 text-muted-foreground" />
                          <span className="text-sm">{formatDate(deadline.start_date)}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          <span className="text-sm">{formatDate(deadline.end_date || deadline.due_date)}</span>
                        </div>
                      </TableCell>
                      <TableCell>{getStatusBadge(deadline.status)}</TableCell>
                      <TableCell>{getPriorityBadge(deadline.priority)}</TableCell>
                      <TableCell>
                        {deadline.assigned_by_profile ? (
                          <span className="text-sm">
                            {isRTL 
                              ? (deadline.assigned_by_profile.full_name_ar || deadline.assigned_by_profile.full_name)
                              : deadline.assigned_by_profile.full_name}
                          </span>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {deadline.academic_period ? (
                          <Badge variant="outline">{deadline.academic_period}</Badge>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
