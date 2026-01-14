import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { useToast } from '@/hooks/use-toast';
import { useLanguageStore } from '@/stores/languageStore';

export interface PeerData {
  id: string;
  studentId: string;
  userId: string;
  name: string;
  nameAr: string | null;
  department: string;
  major: string | null;
  yearLevel: number;
  gpa: number | null;
  xpPoints: number;
  avatarUrl: string | null;
  // Calculated fields
  compatibility: number;
  sharedCourses: string[];
  learningStyle: string | null;
  online: boolean;
}

export interface StudyGroup {
  id: string;
  name: string;
  name_ar: string | null;
  description: string | null;
  course_id: string | null;
  course_name?: string;
  creator_id: string;
  creator_name?: string | null;
  creator_name_ar?: string | null;
  max_members: number;
  is_public: boolean;
  meeting_link: string | null;
  meeting_location: string | null;
  next_meeting_at: string | null;
  members_count: number;
  is_member: boolean;
}

export interface PeerConnection {
  id: string;
  requester_id: string;
  target_id: string;
  status: 'pending' | 'accepted' | 'rejected';
  message: string | null;
  created_at: string;
  peer?: PeerData;
}

export function usePeerMatching() {
  const { user, userRole } = useAuthStore();
  const { toast } = useToast();
  const { language } = useLanguageStore();
  const queryClient = useQueryClient();
  const isRTL = language === 'ar';
  const isAdvisor = userRole === 'advisor' || userRole === 'admin';
  const isAdmin = userRole === 'admin';

  // Get current student data (null for advisors)
  const { data: currentStudent } = useQuery({
    queryKey: ['current-student-peer', user?.id],
    queryFn: async () => {
      if (!user?.id || isAdvisor) return null;
      const { data } = await supabase
        .from('students')
        .select('id, student_id, department, major, year_level, gpa')
        .eq('user_id', user.id)
        .single();
      return data;
    },
    enabled: !!user?.id && !isAdvisor,
  });

  // Get current student's courses
  const { data: myCourses = [] } = useQuery({
    queryKey: ['my-courses-peer', currentStudent?.student_id],
    queryFn: async () => {
      if (!currentStudent?.student_id) return [];
      const { data } = await supabase
        .from('student_academic_records')
        .select('course_code')
        .eq('student_id', currentStudent.student_id)
        .not('letter_grade', 'eq', 'W');
      return data?.map(d => d.course_code) || [];
    },
    enabled: !!currentStudent?.student_id,
  });

  // Fetch all potential peers (all students for advisors, excluding current student for regular students)
  const { data: peers = [], isLoading: peersLoading, error: peersError } = useQuery({
    queryKey: ['peers', currentStudent?.id, myCourses, isAdvisor],
    queryFn: async () => {
      // For advisors, get all students. For students, exclude themselves
      let query = supabase
        .from('students')
        .select('id, student_id, user_id, department, major, year_level, gpa, xp_points');

      // For advisors, get assigned students only. For regular students, exclude themselves
      if (isAdvisor && user?.id) {
        // Get advisor's assigned students
        const { data: assignments } = await supabase
          .from('advisor_student_assignments')
          .select('student_id')
          .eq('advisor_id', user.id);
        
        const studentIds = assignments?.map(a => a.student_id) || [];
        if (studentIds.length > 0) {
          query = query.in('id', studentIds);
        } else {
          // If no assignments, return empty (advisor has no students)
          return [];
        }
      } else if (currentStudent?.id) {
        query = query.neq('id', currentStudent.id);
      } else {
        // No current student and not advisor - return empty
        return [];
      }

      const { data: students, error } = await query.limit(50);

      if (error) {
        console.error('Error fetching peers:', error);
        throw error;
      }
      
      console.log('[usePeerMatching] Found students:', students?.length || 0, {
        isAdvisor,
        currentStudentId: currentStudent?.id,
        totalStudents: students?.length
      });
      
      if (!students || students.length === 0) {
        console.log('[usePeerMatching] No students found');
        return [];
      }

      // Get profiles for students
      const userIds = students.map(s => s.user_id).filter(Boolean);
      let profileMap = new Map();
      if (userIds.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('user_id, full_name, full_name_ar, avatar_url')
          .in('user_id', userIds);
        
        if (profilesError) {
          console.error('Error fetching profiles:', profilesError);
          // Continue without profiles - will skip students without profiles later
        } else {
          profileMap = new Map(profiles?.map(p => [p.user_id, p]) || []);
        }
      }

      // Get their courses for matching (optional - don't fail if no courses)
      const studentIds = students.map(s => s.student_id).filter(Boolean);
      const coursesByStudent = new Map<string, string[]>();
      
      if (studentIds.length > 0) {
        const { data: allRecords } = await supabase
          .from('student_academic_records')
          .select('student_id, course_code')
          .in('student_id', studentIds)
          .not('letter_grade', 'eq', 'W');

        allRecords?.forEach(r => {
          if (r.student_id && r.course_code) {
            if (!coursesByStudent.has(r.student_id)) {
              coursesByStudent.set(r.student_id, []);
            }
            coursesByStudent.get(r.student_id)!.push(r.course_code);
          }
        });
      }

      // Calculate compatibility for each peer
      const peersWithProfiles = students.map(s => {
        const profile = profileMap.get(s.user_id);
        if (!profile) {
          console.log('[usePeerMatching] Skipping student without profile:', s.student_id);
          return null; // Skip students without profiles
        }
        const peerCourses = coursesByStudent.get(s.student_id) || [];
        const sharedCourses = currentStudent ? myCourses.filter(c => peerCourses.includes(c)) : [];
        
        // Compatibility calculation (skip for advisors or if no current student)
        let compatibility = 50; // Default for advisors viewing students
        if (currentStudent) {
          compatibility = 0;
          // Same major = +30
          if (s.major === currentStudent.major) compatibility += 30;
          // Same department = +20
          if (s.department === currentStudent.department) compatibility += 20;
          // Same year level = +20
          if (s.year_level === currentStudent.year_level) compatibility += 20;
          // Shared courses (each = +5, max 30)
          compatibility += Math.min(sharedCourses.length * 5, 30);
        }
        
        return {
          id: s.id,
          studentId: s.student_id,
          userId: s.user_id,
          name: profile?.full_name || 'Unknown',
          nameAr: profile?.full_name_ar,
          department: s.department,
          major: s.major,
          yearLevel: s.year_level,
          gpa: s.gpa,
          xpPoints: s.xp_points || 0,
          avatarUrl: profile?.avatar_url,
          compatibility: Math.min(compatibility, 100),
          sharedCourses,
          learningStyle: null,
          online: Math.random() > 0.5, // Simplified - would need real presence system
        } as PeerData;
      }).filter((p): p is PeerData => p !== null);
      
      console.log('[usePeerMatching] Final peers count:', peersWithProfiles.length);
      
      return peersWithProfiles.sort((a, b) => b.compatibility - a.compatibility);
    },
    enabled: !!currentStudent?.id || (isAdvisor && !!user?.id),
  });

  // Fetch connections (for advisors, get all connections for their students)
  const { data: connections = [], isLoading: connectionsLoading } = useQuery({
    queryKey: ['peer-connections', currentStudent?.id, isAdvisor, user?.id],
    queryFn: async () => {
      if (isAdvisor && user?.id) {
        // Get all students assigned to this advisor
        const { data: assignments } = await supabase
          .from('advisor_student_assignments')
          .select('student_id')
          .eq('advisor_id', user.id);
        
        const studentIds = assignments?.map(a => a.student_id) || [];
        if (studentIds.length === 0) return [];
        
        // Get all connections for these students
        const { data, error } = await supabase
          .from('peer_connections')
          .select('*')
          .or(`requester_id.in.(${studentIds.join(',')}),target_id.in.(${studentIds.join(',')})`)
          .order('created_at', { ascending: false });
        if (error) throw error;
        return data as PeerConnection[];
      }
      
      if (!currentStudent?.id) return [];
      const { data, error } = await supabase
        .from('peer_connections')
        .select('*')
        .or(`requester_id.eq.${currentStudent.id},target_id.eq.${currentStudent.id}`)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as PeerConnection[];
    },
    enabled: (!!currentStudent?.id || (isAdvisor && !!user?.id)),
  });

  // Fetch study groups (for admins, get all groups; for advisors, get groups of their students; for students, get public groups)
  const { data: studyGroups = [], isLoading: groupsLoading } = useQuery({
    queryKey: ['study-groups', currentStudent?.id, isAdvisor, isAdmin, user?.id],
    queryFn: async () => {
      let groupsQuery = supabase
        .from('study_groups')
        .select(`
          *,
          courses:course_id (name, name_ar),
          study_group_members (student_id)
        `);
      
      // Admins see all groups without restrictions
      if (isAdmin && user?.id) {
        // No filter - get all groups
      } else if (isAdvisor && user?.id) {
        // Get groups created by advisor or groups with members from advisor's assigned students
        const { data: assignments } = await supabase
          .from('advisor_student_assignments')
          .select('student_id')
          .eq('advisor_id', user.id);
        
        const studentIds = assignments?.map(a => a.student_id) || [];
        
        if (studentIds.length > 0) {
          // Get groups where advisor's students are members
          const { data: memberGroups } = await supabase
            .from('study_group_members')
            .select('group_id')
            .in('student_id', studentIds);
          
          const groupIds = memberGroups?.map(m => m.group_id) || [];
          
          // Get all groups (including public and groups with advisor's students)
          if (groupIds.length > 0) {
            groupsQuery = groupsQuery.or(`id.in.(${groupIds.join(',')}),is_public.eq.true`);
          } else {
            groupsQuery = groupsQuery.eq('is_public', true);
          }
        } else {
          // No assigned students, only get public groups
          groupsQuery = groupsQuery.eq('is_public', true);
        }
      } else if (currentStudent?.id) {
        groupsQuery = groupsQuery.eq('is_public', true);
      } else {
        return [];
      }
      
      const { data: groups, error } = await groupsQuery.order('created_at', { ascending: false });
      
      if (error) throw error;

      if (!groups || groups.length === 0) return [];

      // Get creator IDs that are not null
      const creatorIds = groups.map(g => g.creator_id).filter(Boolean) as string[];
      
      // Fetch creator information if there are any creators
      const creatorMap = new Map<string, { full_name: string | null; full_name_ar: string | null }>();
      if (creatorIds.length > 0) {
        // First, get students with their user_ids
        const { data: creators } = await supabase
          .from('students')
          .select('id, user_id')
          .in('id', creatorIds);
        
        if (creators) {
          // Get user IDs for profiles
          const userIds = creators.map(c => c.user_id).filter(Boolean) as string[];
          
          if (userIds.length > 0) {
            // Get profiles separately
            const { data: profiles } = await supabase
              .from('profiles')
              .select('user_id, full_name, full_name_ar')
              .in('user_id', userIds);
            
            // Create profile map
            const profileMap = new Map(
              profiles?.map(p => [p.user_id, { full_name: p.full_name, full_name_ar: p.full_name_ar }]) || []
            );
            
            // Map creators to their profiles
            creators.forEach((creator: any) => {
              const profile = creator.user_id ? profileMap.get(creator.user_id) : null;
              creatorMap.set(creator.id, {
                full_name: profile?.full_name || null,
                full_name_ar: profile?.full_name_ar || null,
              });
            });
          } else {
            // No user_ids, set empty profiles
            creators.forEach((creator: any) => {
              creatorMap.set(creator.id, {
                full_name: null,
                full_name_ar: null,
              });
            });
          }
        }
      }

      return groups?.map(g => {
        const course = Array.isArray(g.courses) ? g.courses[0] : g.courses;
        
        // Get creator info from map
        const creatorInfo = g.creator_id ? creatorMap.get(g.creator_id) : null;
        
        return {
          ...g,
          course_name: course?.name || null,
          course_name_ar: course?.name_ar || null,
          members_count: Array.isArray(g.study_group_members) ? g.study_group_members.length : 0,
          is_member: currentStudent ? (Array.isArray(g.study_group_members) && g.study_group_members.some((m: any) => m.student_id === currentStudent.id) || false) : false,
          creator_name: creatorInfo?.full_name || 'Unknown',
          creator_name_ar: creatorInfo?.full_name_ar || null,
        };
      }) as StudyGroup[];
    },
    enabled: (!!currentStudent?.id || (isAdvisor && !!user?.id)),
  });

  // Connect mutation (for advisors, can create connections between their students)
  const connectMutation = useMutation({
    mutationFn: async ({ targetId, message, requesterId }: { targetId: string; message?: string; requesterId?: string }) => {
      // For advisors, use provided requesterId. For students, use currentStudent
      const actualRequesterId = (isAdvisor && requesterId) ? requesterId : currentStudent?.id;
      if (!actualRequesterId) throw new Error(isAdvisor ? 'Please select a student' : 'No student');
      
      const { data, error } = await supabase
        .from('peer_connections')
        .insert({
          requester_id: actualRequesterId,
          target_id: targetId,
          message: message || (isAdvisor ? 'تم إنشاء الاتصال بواسطة المرشد' : undefined),
          status: 'accepted', // Auto-accept for advisor-created connections
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['peer-connections'] });
      toast({ title: isRTL ? 'تم الإرسال' : 'Sent', description: isRTL ? 'تم إرسال طلب التواصل' : 'Connection request sent' });
    },
    onError: (error) => {
      toast({ title: isRTL ? 'خطأ' : 'Error', description: error.message, variant: 'destructive' });
    },
  });

  // Respond to connection
  const respondMutation = useMutation({
    mutationFn: async ({ connectionId, accept }: { connectionId: string; accept: boolean }) => {
      const { error } = await supabase
        .from('peer_connections')
        .update({ status: accept ? 'accepted' : 'rejected' })
        .eq('id', connectionId);
      if (error) throw error;
    },
    onSuccess: (_, { accept }) => {
      queryClient.invalidateQueries({ queryKey: ['peer-connections'] });
      toast({ title: accept ? (isRTL ? 'تم القبول' : 'Accepted') : (isRTL ? 'تم الرفض' : 'Rejected') });
    },
  });

  // Join group mutation
  const joinGroupMutation = useMutation({
    mutationFn: async (groupId: string) => {
      if (!currentStudent?.id) throw new Error('No student');
      const { error } = await supabase
        .from('study_group_members')
        .insert({
          group_id: groupId,
          student_id: currentStudent.id,
          role: 'member',
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study-groups'] });
      toast({ title: isRTL ? 'تم الانضمام' : 'Joined', description: isRTL ? 'تم الانضمام للمجموعة بنجاح' : 'Successfully joined the group' });
    },
  });

  // Create group mutation (for advisors, creator_id can be null or a selected student)
  const createGroupMutation = useMutation({
    mutationFn: async (group: { name: string; name_ar?: string; description?: string; course_id?: string; max_members?: number; is_public?: boolean; meeting_link?: string; meeting_location?: string; selected_student_ids?: string[] }) => {
      // For advisors, allow creating groups without being a member
      const creatorId = currentStudent?.id || null;
      
      const { data, error } = await supabase
        .from('study_groups')
        .insert({
          name: group.name,
          name_ar: group.name_ar,
          description: group.description,
          course_id: group.course_id,
          max_members: group.max_members || 10,
          is_public: group.is_public ?? true,
          meeting_link: group.meeting_link,
          meeting_location: group.meeting_location,
          creator_id: creatorId,
          // Note: advisor_id may not exist in schema, but we'll try to set it if available
        })
        .select()
        .single();
      if (error) throw error;
      
      // Add creator as owner if exists
      if (creatorId) {
        await supabase.from('study_group_members').insert({
          group_id: data.id,
          student_id: creatorId,
          role: 'owner',
        });
      }
      
      // Add selected students for advisors
      if (isAdvisor && group.selected_student_ids && group.selected_student_ids.length > 0) {
        const members = group.selected_student_ids.map(studentId => ({
          group_id: data.id,
          student_id: studentId,
          role: 'member' as const,
        }));
        await supabase.from('study_group_members').insert(members);
      }
      
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study-groups'] });
      toast({ title: isRTL ? 'تم الإنشاء' : 'Created', description: isRTL ? 'تم إنشاء المجموعة بنجاح' : 'Group created successfully' });
    },
  });

  const acceptedConnections = connections.filter(c => c.status === 'accepted');
  const pendingConnections = connections.filter(c => c.status === 'pending');

  // Send message to connected peer
  const sendMessageMutation = useMutation({
    mutationFn: async ({ peerUserId, content, subject }: { peerUserId: string; content: string; subject?: string }) => {
      if (!user?.id) throw new Error(isRTL ? 'غير مصرح' : 'Not authenticated');
      if (!peerUserId) throw new Error(isRTL ? 'المستخدم المستلم غير محدد' : 'Receiver not specified');
      
      const { error } = await supabase
        .from('messages')
        .insert({
          sender_id: user.id,
          receiver_id: peerUserId,
          subject: subject || null,
          content,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages'] });
      toast({ title: isRTL ? 'تم الإرسال' : 'Sent', description: isRTL ? 'تم إرسال الرسالة بنجاح' : 'Message sent successfully' });
    },
    onError: (error) => {
      toast({ title: isRTL ? 'خطأ' : 'Error', description: error.message, variant: 'destructive' });
    },
  });

  // Leave group mutation
  const leaveGroupMutation = useMutation({
    mutationFn: async (groupId: string) => {
      if (!currentStudent?.id) throw new Error('No student');
      const { error } = await supabase
        .from('study_group_members')
        .delete()
        .eq('group_id', groupId)
        .eq('student_id', currentStudent.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study-groups'] });
      toast({ title: isRTL ? 'تم المغادرة' : 'Left Group', description: isRTL ? 'تم مغادرة المجموعة' : 'You left the group' });
    },
  });

  // Delete group mutation (only for creator/admin)
  const deleteGroupMutation = useMutation({
    mutationFn: async (groupId: string) => {
      const { error } = await supabase
        .from('study_groups')
        .delete()
        .eq('id', groupId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study-groups'] });
      toast({ title: isRTL ? 'تم الحذف' : 'Deleted', description: isRTL ? 'تم حذف المجموعة' : 'Group deleted' });
    },
  });

  // Update group mutation
  const updateGroupMutation = useMutation({
    mutationFn: async ({ groupId, updates }: { groupId: string; updates: Partial<StudyGroup> }) => {
      const { error } = await supabase
        .from('study_groups')
        .update({
          name: updates.name,
          name_ar: updates.name_ar || null,
          description: updates.description || null,
          max_members: updates.max_members,
          meeting_link: updates.meeting_link || null,
          meeting_location: updates.meeting_location || null,
          next_meeting_at: updates.next_meeting_at || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', groupId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study-groups'] });
      toast({ title: isRTL ? 'تم التحديث' : 'Updated', description: isRTL ? 'تم تحديث المجموعة' : 'Group updated' });
    },
  });

  // Add member to group (for owner/admin/advisor)
  const addMemberMutation = useMutation({
    mutationFn: async ({ groupId, studentId, role }: { groupId: string; studentId: string; role?: 'member' | 'admin' }) => {
      const { error } = await supabase
        .from('study_group_members')
        .insert({
          group_id: groupId,
          student_id: studentId,
          role: role || 'member',
        });
      if (error) {
        // If member already exists, that's okay
        if (error.code !== '23505') throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study-groups'] });
      queryClient.invalidateQueries({ queryKey: ['group-members'] });
      queryClient.invalidateQueries({ queryKey: ['group-members-advisor'] });
      queryClient.invalidateQueries({ queryKey: ['group-members-admin'] });
      toast({ title: isRTL ? 'تمت الإضافة' : 'Added', description: isRTL ? 'تم إضافة العضو إلى المجموعة' : 'Member added to group' });
    },
    onError: (error: any) => {
      if (error.code === '23505') {
        toast({ title: isRTL ? 'تنبيه' : 'Notice', description: isRTL ? 'العضو موجود بالفعل في المجموعة' : 'Member already in group' });
      } else {
        toast({ title: isRTL ? 'خطأ' : 'Error', description: error.message, variant: 'destructive' });
      }
    },
  });

  // Remove member from group (for owner/admin)
  const removeMemberMutation = useMutation({
    mutationFn: async ({ groupId, studentId }: { groupId: string; studentId: string }) => {
      const { error } = await supabase
        .from('study_group_members')
        .delete()
        .eq('group_id', groupId)
        .eq('student_id', studentId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['study-groups'] });
      queryClient.invalidateQueries({ queryKey: ['group-members'] });
      queryClient.invalidateQueries({ queryKey: ['group-members-advisor'] });
      queryClient.invalidateQueries({ queryKey: ['group-members-admin'] });
      toast({ title: isRTL ? 'تم الطرد' : 'Removed', description: isRTL ? 'تم طرد العضو من المجموعة' : 'Member removed from group' });
    },
  });


  return {
    currentStudent,
    peers,
    connections,
    acceptedConnections,
    pendingConnections,
    studyGroups,
    isLoading: peersLoading || connectionsLoading || groupsLoading,
    peersError,
    connect: connectMutation.mutate,
    respondToConnection: respondMutation.mutate,
    joinGroup: joinGroupMutation.mutate,
    leaveGroup: leaveGroupMutation.mutate,
    createGroup: createGroupMutation.mutate,
    updateGroup: updateGroupMutation.mutate,
    deleteGroup: deleteGroupMutation.mutate,
    addMember: addMemberMutation.mutate,
    removeMember: removeMemberMutation.mutate,
    sendMessage: sendMessageMutation.mutate,
    isConnecting: connectMutation.isPending,
    isSendingMessage: sendMessageMutation.isPending,
    isAddingMember: addMemberMutation.isPending,
  };
}
