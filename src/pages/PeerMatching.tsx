import { useState, useEffect } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { CardGlass, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useLanguageStore } from '@/stores/languageStore';
import { useAuthStore } from '@/stores/authStore';
import { motion, AnimatePresence } from 'framer-motion';
import { usePeerMatching } from '@/hooks/usePeerMatching';
import { usePeerMatchingAI } from '@/hooks/usePeerMatchingAI';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { 
  Users, UserPlus, Search, BookOpen, MessageSquare, 
  Star, Sparkles, Brain, Calendar, MapPin, Loader2,
  CheckCircle, XCircle, Plus, Zap, Heart, Send, Copy,
  TrendingUp, Shield, Award, Video, Clock, RefreshCw, Info, Settings, AlertTriangle
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

function PeerMatching() {
  const { language } = useLanguageStore();
  const { toast } = useToast();
  const isRTL = language === 'ar';
  
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showAIRecommendations, setShowAIRecommendations] = useState(false);
  const [showCompatibility, setShowCompatibility] = useState<string | null>(null);
  const [showMessages, setShowMessages] = useState(false);
  const [selectedPeer, setSelectedPeer] = useState<string | null>(null);
  const [selectedPeerUserId, setSelectedPeerUserId] = useState<string | null>(null);
  const [connectionMessage, setConnectionMessage] = useState('');
  const [messageContent, setMessageContent] = useState('');
  const [messageSubject, setMessageSubject] = useState('');
  const [newGroup, setNewGroup] = useState({ name: '', name_ar: '', description: '', max_members: 10 });
  const [selectedGroup, setSelectedGroup] = useState<any>(null);
  const [showGroupDetails, setShowGroupDetails] = useState(false);
  const [showManageGroups, setShowManageGroups] = useState(false);
  const [showSendMessageDialog, setShowSendMessageDialog] = useState(false);
  const [showEditGroup, setShowEditGroup] = useState(false);
  const [editGroupData, setEditGroupData] = useState<any>(null);
  const [showAddMemberDialog, setShowAddMemberDialog] = useState(false);
  const [selectedMemberForMessage, setSelectedMemberForMessage] = useState<{userId: string; name: string} | null>(null);

  const { 
    currentStudent,
    peers, 
    connections, 
    acceptedConnections,
    pendingConnections,
    studyGroups, 
    isLoading, 
    connect,
    respondToConnection,
    joinGroup,
    leaveGroup,
    createGroup,
    updateGroup,
    deleteGroup,
    removeMember,
    addMember,
    sendMessage,
    isConnecting,
    isSendingMessage,
    isAddingMember,
    peersError
  } = usePeerMatching();

  // Get members for selected group
  const { data: groupMembers = [] } = useQuery({
    queryKey: ['group-members', selectedGroup?.id],
    queryFn: async () => {
      if (!selectedGroup?.id) return [];
      
      // First get all members
      const { data: membersData, error: membersError } = await supabase
        .from('study_group_members')
        .select('id, student_id, role, joined_at')
        .eq('group_id', selectedGroup.id)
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

      // Get students with their data
      const { data: studentsData, error: studentsError } = await supabase
        .from('students')
        .select(`
          id,
          student_id,
          department,
          major,
          year_level,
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
          students: studentsData?.find((s: any) => s.id === m.student_id),
        }));
      }

      // Get profiles
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, full_name, full_name_ar, avatar_url')
        .in('user_id', userIds);
      
      if (profilesError) {
        console.error('Error fetching profiles:', profilesError);
        throw profilesError;
      }

      const profileMap = new Map(profilesData?.map(p => [p.user_id, p]) || []);

      // Combine all data
      return membersData.map((member: any) => {
        const student = studentsData?.find((s: any) => s.id === member.student_id);
        const profile = student?.user_id ? profileMap.get(student.user_id) : null;

        return {
          ...member,
          students: student ? {
            id: student.id,
            student_id: student.student_id,
            department: student.department,
            major: student.major,
            year_level: student.year_level,
            profiles: profile || null,
          } : null,
        };
      });
    },
    enabled: !!selectedGroup?.id,
  });

  const { user, userRole } = useAuthStore();
  const isAdmin = userRole === 'admin' || userRole === 'advisor';

  const {
    recommendPeers,
    suggestMessages,
    analyzeCompatibility,
    recommendGroups,
    isLoading: aiLoading
  } = usePeerMatchingAI();

  const [aiRecommendations, setAIRecommendations] = useState<any>(null);
  const [messageSuggestions, setMessageSuggestions] = useState<any>(null);
  const [compatibilityData, setCompatibilityData] = useState<any>(null);

  const filteredPeers = peers.filter(peer => {
    const name = isRTL && peer.nameAr ? peer.nameAr : peer.name;
    return name.toLowerCase().includes(searchQuery.toLowerCase());
  });

  const texts = {
    title: isRTL ? 'مطابقة الأقران الذكية' : 'Smart Peer Matching',
    subtitle: isRTL ? 'ابحث عن شركاء دراسة متوافقين بمساعدة الذكاء الاصطناعي' : 'Find compatible study partners with AI assistance',
    findPeers: isRTL ? 'البحث عن أقران' : 'Find Peers',
    studyGroups: isRTL ? 'مجموعات الدراسة' : 'Study Groups',
    myConnections: isRTL ? 'اتصالاتي' : 'My Connections',
    aiInsights: isRTL ? 'رؤى الذكاء الاصطناعي' : 'AI Insights',
    search: isRTL ? 'ابحث عن زميل...' : 'Search for a peer...',
    compatibility: isRTL ? 'التوافق' : 'Compatibility',
    sharedCourses: isRTL ? 'المقررات المشتركة' : 'Shared Courses',
    connect: isRTL ? 'تواصل' : 'Connect',
    message: isRTL ? 'رسالة' : 'Message',
    joinGroup: isRTL ? 'انضم' : 'Join',
    createGroup: isRTL ? 'إنشاء مجموعة' : 'Create Group',
    members: isRTL ? 'عضو' : 'members',
    nextSession: isRTL ? 'الجلسة القادمة' : 'Next Session',
    location: isRTL ? 'المكان' : 'Location',
    online: isRTL ? 'متصل' : 'Online',
    pending: isRTL ? 'معلق' : 'Pending',
    accepted: isRTL ? 'مقبول' : 'Accepted',
    accept: isRTL ? 'قبول' : 'Accept',
    reject: isRTL ? 'رفض' : 'Reject',
    noResults: isRTL ? 'لا توجد نتائج' : 'No results',
    groupName: isRTL ? 'اسم المجموعة' : 'Group Name',
    description: isRTL ? 'الوصف' : 'Description',
    maxMembers: isRTL ? 'أقصى عدد للأعضاء' : 'Max Members',
    create: isRTL ? 'إنشاء' : 'Create',
    cancel: isRTL ? 'إلغاء' : 'Cancel',
    aiRecommend: isRTL ? 'توصيات الذكاء الاصطناعي' : 'AI Recommendations',
    analyzeMatch: isRTL ? 'تحليل التوافق' : 'Analyze Match',
    suggestMessage: isRTL ? 'اقتراح رسالة' : 'Suggest Message',
    sendRequest: isRTL ? 'إرسال طلب' : 'Send Request',
    sendMessage: isRTL ? 'إرسال رسالة' : 'Send Message',
    messageTo: isRTL ? 'رسالة إلى' : 'Message to',
    subject: isRTL ? 'الموضوع' : 'Subject',
    content: isRTL ? 'المحتوى' : 'Content',
    leaveGroup: isRTL ? 'مغادرة المجموعة' : 'Leave Group',
    manageGroup: isRTL ? 'إدارة المجموعة' : 'Manage Group',
    deleteGroup: isRTL ? 'حذف المجموعة' : 'Delete Group',
    editGroup: isRTL ? 'تعديل المجموعة' : 'Edit Group',
    removeMember: isRTL ? 'طرد عضو' : 'Remove Member',
    groupDetails: isRTL ? 'تفاصيل المجموعة' : 'Group Details',
    members: isRTL ? 'الأعضاء' : 'Members',
    owner: isRTL ? 'مالك' : 'Owner',
    admin: isRTL ? 'مدير' : 'Admin',
    member: isRTL ? 'عضو' : 'Member',
    manageAllGroups: isRTL ? 'إدارة جميع المجموعات' : 'Manage All Groups',
    viewDetails: isRTL ? 'عرض التفاصيل' : 'View Details',
    save: isRTL ? 'حفظ' : 'Save',
  };

  const getCompatibilityColor = (score: number) => {
    if (score >= 85) return 'text-green-500';
    if (score >= 70) return 'text-yellow-500';
    return 'text-orange-500';
  };

  const handleGetAIRecommendations = async () => {
    if (!currentStudent?.id) {
      toast({ 
        title: isRTL ? 'خطأ' : 'Error', 
        description: isRTL ? 'الطالب الحالي غير موجود' : 'Current student not found',
        variant: 'destructive' 
      });
      return;
    }
    try {
      const result = await recommendPeers.mutateAsync(currentStudent.id);
      setAIRecommendations(result);
      setShowAIRecommendations(true);
      if (result.recommendations.length === 0) {
        toast({
          title: isRTL ? 'تنبيه' : 'Notice',
          description: isRTL ? result.summary_ar : result.summary_en,
          variant: 'default'
        });
      }
    } catch (error: any) {
      console.error('Error getting AI recommendations:', error);
      toast({ 
        title: isRTL ? 'خطأ' : 'Error', 
        description: error.message || (isRTL ? 'فشل في الحصول على التوصيات' : 'Failed to get recommendations'),
        variant: 'destructive' 
      });
    }
  };

  const handleGetMessageSuggestions = async () => {
    if (!currentStudent?.id) {
      toast({ 
        title: isRTL ? 'خطأ' : 'Error', 
        description: isRTL ? 'الطالب الحالي غير موجود' : 'Current student not found',
        variant: 'destructive' 
      });
      return;
    }
    try {
      const result = await suggestMessages.mutateAsync(currentStudent.id);
      setMessageSuggestions(result);
      setShowMessages(true);
      if (result.messages.length === 0) {
        toast({
          title: isRTL ? 'تنبيه' : 'Notice',
          description: isRTL ? 'خدمة اقتراح الرسائل غير متاحة حالياً' : 'Message suggestion service is not available',
          variant: 'default'
        });
      }
    } catch (error: any) {
      console.error('Error getting message suggestions:', error);
      toast({ 
        title: isRTL ? 'خطأ' : 'Error', 
        description: error.message || (isRTL ? 'فشل في الحصول على اقتراحات الرسائل' : 'Failed to get message suggestions'),
        variant: 'destructive' 
      });
    }
  };

  const handleAnalyzeCompatibility = async (targetId: string) => {
    if (!currentStudent?.id) return;
    setShowCompatibility(targetId);
    try {
      const result = await analyzeCompatibility.mutateAsync({ 
        studentId: currentStudent.id, 
        targetId 
      });
      setCompatibilityData(result);
    } catch (error) {
      toast({ title: isRTL ? 'خطأ' : 'Error', variant: 'destructive' });
    }
  };

  const handleConnectWithMessage = (peerId: string) => {
    connect({ targetId: peerId, message: connectionMessage || undefined });
    setConnectionMessage('');
    setSelectedPeer(null);
  };

  const handleCreateGroup = () => {
    if (!newGroup.name) return;
    createGroup({
      name: newGroup.name,
      name_ar: newGroup.name_ar || undefined,
      description: newGroup.description || undefined,
      max_members: newGroup.max_members,
      is_public: true,
    });
    setShowCreateGroup(false);
    setNewGroup({ name: '', name_ar: '', description: '', max_members: 10 });
  };

  const copyMessage = (msg: string) => {
    navigator.clipboard.writeText(msg);
    toast({ title: isRTL ? 'تم النسخ' : 'Copied!' });
  };

  if (isLoading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center space-y-4">
            <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
            <p className="text-muted-foreground">{isRTL ? 'جاري التحميل...' : 'Loading...'}</p>
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="p-4 md:p-6 space-y-6">
        {/* Header */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-cyan-500/10 via-blue-500/10 to-purple-500/10 p-6 md:p-8"
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-cyan-500/20 to-transparent rounded-full blur-3xl" />
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-gradient-to-tr from-purple-500/20 to-transparent rounded-full blur-3xl" />
          
          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg">
                <Users className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-2xl md:text-3xl font-bold bg-gradient-to-r from-cyan-500 to-purple-600 bg-clip-text text-transparent">
                  {texts.title}
                </h1>
                <p className="text-muted-foreground">{texts.subtitle}</p>
              </div>
            </div>
            
            <div className="flex flex-wrap gap-3">
              <Badge variant="secondary" className="text-sm bg-cyan-500/10">
                <Users className="h-3 w-3 mr-1" />
                {peers.length} {isRTL ? 'زميل متاح' : 'peers available'}
              </Badge>
              <Badge variant="secondary" className="text-sm bg-green-500/10">
                <Heart className="h-3 w-3 mr-1" />
                {acceptedConnections.length} {isRTL ? 'اتصال' : 'connections'}
              </Badge>
              <Badge variant="secondary" className="text-sm bg-purple-500/10">
                <Award className="h-3 w-3 mr-1" />
                {studyGroups.length} {isRTL ? 'مجموعة' : 'groups'}
              </Badge>
            </div>
          </div>

          {/* AI Actions */}
          <div className="relative mt-6 flex flex-wrap gap-3">
            <Button 
              onClick={handleGetAIRecommendations}
              disabled={aiLoading}
              className="bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700"
            >
              {recommendPeers.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Brain className="h-4 w-4 mr-2" />
              )}
              {texts.aiRecommend}
            </Button>
            <Button 
              onClick={handleGetMessageSuggestions}
              disabled={aiLoading}
              variant="outline"
              className="border-purple-500/50 hover:bg-purple-500/10"
            >
              {suggestMessages.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <MessageSquare className="h-4 w-4 mr-2" />
              )}
              {texts.suggestMessage}
            </Button>
          </div>
        </motion.div>

        {/* AI Recommendations Dialog */}
        <Dialog open={showAIRecommendations} onOpenChange={setShowAIRecommendations}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Brain className="h-5 w-5 text-purple-500" />
                {texts.aiRecommend}
              </DialogTitle>
              <DialogDescription>
                {isRTL ? aiRecommendations?.summary_ar : aiRecommendations?.summary_en}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              {aiRecommendations?.recommendations?.map((rec: any, i: number) => {
                const peer = peers.find(p => p.id === rec.peer_id);
                if (!peer) return null;
                return (
                  <motion.div
                    key={rec.peer_id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="p-4 rounded-xl bg-gradient-to-r from-purple-500/10 to-pink-500/10 border border-purple-500/20"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-12 w-12">
                          <AvatarImage src={peer.avatarUrl || undefined} />
                          <AvatarFallback className="bg-gradient-to-br from-purple-500 to-pink-600 text-white">
                            {peer.name.charAt(0)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <h4 className="font-semibold">{isRTL && peer.nameAr ? peer.nameAr : peer.name}</h4>
                          <p className="text-sm text-muted-foreground">{peer.department}</p>
                        </div>
                      </div>
                      <Badge className="bg-purple-500">
                        {rec.compatibility_score}% {isRTL ? 'توافق' : 'match'}
                      </Badge>
                    </div>
                    <div className="mt-3 space-y-2">
                      <div className="flex flex-wrap gap-1">
                        {(isRTL ? rec.reasons_ar : rec.reasons_en)?.map((reason: string, j: number) => (
                          <Badge key={j} variant="outline" className="text-xs">
                            <CheckCircle className="h-3 w-3 mr-1 text-green-500" />
                            {reason}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <Button 
                      size="sm" 
                      className="mt-3"
                      onClick={() => connect({ targetId: peer.id })}
                      disabled={isConnecting}
                    >
                      <UserPlus className="h-4 w-4 mr-2" />
                      {texts.connect}
                    </Button>
                  </motion.div>
                );
              })}
            </div>
          </DialogContent>
        </Dialog>

        {/* Message Suggestions Dialog */}
        <Dialog open={showMessages} onOpenChange={setShowMessages}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-blue-500" />
                {texts.suggestMessage}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              {messageSuggestions?.messages?.map((msg: any, i: number) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="p-4 rounded-xl bg-muted/50 border space-y-2"
                >
                  <Badge variant="secondary" className="capitalize">{msg.tone}</Badge>
                  <p className="text-sm">{isRTL ? msg.message_ar : msg.message_en}</p>
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => copyMessage(isRTL ? msg.message_ar : msg.message_en)}
                  >
                    <Copy className="h-3 w-3 mr-1" />
                    {isRTL ? 'نسخ' : 'Copy'}
                  </Button>
                </motion.div>
              ))}
            </div>
          </DialogContent>
        </Dialog>

        {/* Compatibility Analysis Dialog */}
        <Dialog open={!!showCompatibility} onOpenChange={() => { setShowCompatibility(null); setCompatibilityData(null); }}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-green-500" />
                {texts.analyzeMatch}
              </DialogTitle>
            </DialogHeader>
            {analyzeCompatibility.isPending ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : compatibilityData ? (
              <div className="space-y-4 mt-4">
                {/* Overall Score */}
                <div className="text-center">
                  <div className="text-5xl font-bold text-primary">{compatibilityData.overall_score}%</div>
                  <p className="text-muted-foreground">{isRTL ? 'التوافق العام' : 'Overall Compatibility'}</p>
                </div>
                
                {/* Breakdown */}
                <div className="grid grid-cols-3 gap-4">
                  {Object.entries(compatibilityData.breakdown || {}).map(([key, value]) => (
                    <div key={key} className="text-center p-3 rounded-lg bg-muted/50">
                      <div className="text-xl font-bold">{value as number}%</div>
                      <p className="text-xs text-muted-foreground capitalize">{key.replace('_', ' ')}</p>
                    </div>
                  ))}
                </div>

                {/* Strengths */}
                <div>
                  <h4 className="font-semibold text-green-500 mb-2 flex items-center gap-2">
                    <CheckCircle className="h-4 w-4" />
                    {isRTL ? 'نقاط القوة' : 'Strengths'}
                  </h4>
                  <div className="flex flex-wrap gap-1">
                    {(isRTL ? compatibilityData.strengths_ar : compatibilityData.strengths_en)?.map((s: string, i: number) => (
                      <Badge key={i} variant="outline" className="text-green-600">{s}</Badge>
                    ))}
                  </div>
                </div>

                {/* Summary */}
                <Alert>
                  <Brain className="h-4 w-4" />
                  <AlertDescription>
                    {isRTL ? compatibilityData.summary_ar : compatibilityData.summary_en}
                  </AlertDescription>
                </Alert>
              </div>
            ) : null}
          </DialogContent>
        </Dialog>

        <Tabs defaultValue="peers" className="space-y-6">
          <TabsList className={`grid w-full ${isAdmin ? 'grid-cols-4' : 'grid-cols-3'} bg-muted/50 backdrop-blur-sm`}>
            <TabsTrigger value="peers" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-blue-600 data-[state=active]:text-white">
              <Search className="h-4 w-4 mr-2" />
              {texts.findPeers}
            </TabsTrigger>
            <TabsTrigger value="groups" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-blue-600 data-[state=active]:text-white">
              <Users className="h-4 w-4 mr-2" />
              {texts.studyGroups}
            </TabsTrigger>
            <TabsTrigger value="connections" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500 data-[state=active]:to-blue-600 data-[state=active]:text-white">
              <UserPlus className="h-4 w-4 mr-2" />
              {texts.myConnections}
              {pendingConnections.length > 0 && (
                <Badge variant="destructive" className="ml-1 text-xs">{pendingConnections.length}</Badge>
              )}
            </TabsTrigger>
            {isAdmin && (
              <TabsTrigger value="admin" className="data-[state=active]:bg-gradient-to-r data-[state=active]:from-red-500 data-[state=active]:to-orange-600 data-[state=active]:text-white">
                <Shield className="h-4 w-4 mr-2" />
                {isRTL ? 'الإدارة' : 'Admin'}
              </TabsTrigger>
            )}
          </TabsList>

          {/* Find Peers Tab */}
          <TabsContent value="peers" className="space-y-6">
            <CardGlass>
              <CardContent className="p-4">
                <div className="relative">
                  <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder={texts.search}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="ps-9 bg-background/50"
                  />
                </div>
              </CardContent>
            </CardGlass>

            {peersError ? (
              <CardGlass className="border-red-500/30">
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <AlertTriangle className="h-16 w-16 text-red-500 mb-4" />
                  <p className="text-red-500 font-semibold mb-2">
                    {isRTL ? 'خطأ في تحميل الأقران' : 'Error Loading Peers'}
                  </p>
                  <p className="text-muted-foreground text-sm text-center">
                    {isRTL 
                      ? 'حدث خطأ أثناء تحميل قائمة الأقران. يرجى تحديث الصفحة والمحاولة مرة أخرى.'
                      : 'An error occurred while loading peers. Please refresh the page and try again.'}
                  </p>
                  <p className="text-xs text-muted-foreground mt-2">
                    {peersError instanceof Error ? peersError.message : 'Unknown error'}
                  </p>
                </CardContent>
              </CardGlass>
            ) : filteredPeers.length === 0 ? (
              <CardGlass>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Users className="h-16 w-16 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground mb-2">{texts.noResults}</p>
                  {peers.length === 0 && !isLoading && (
                    <p className="text-sm text-muted-foreground text-center">
                      {isRTL 
                        ? 'لا يوجد طلاب آخرين في النظام حالياً. تأكد من وجود بيانات طلاب في قاعدة البيانات.'
                        : 'No other students found in the system. Make sure there are student records in the database.'}
                    </p>
                  )}
                </CardContent>
              </CardGlass>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <AnimatePresence>
                  {filteredPeers.map((peer, index) => (
                    <motion.div
                      key={peer.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ delay: index * 0.05 }}
                    >
                      <CardGlass className="hover:shadow-xl transition-all hover:scale-[1.02] overflow-hidden">
                        <CardContent className="p-5">
                          <div className="flex items-start justify-between mb-4">
                            <div className="flex items-center gap-3">
                              <div className="relative">
                                <Avatar className="h-12 w-12 ring-2 ring-background">
                                  <AvatarImage src={peer.avatarUrl || undefined} />
                                  <AvatarFallback className="bg-gradient-to-br from-cyan-500 to-blue-600 text-white">
                                    {(isRTL && peer.nameAr ? peer.nameAr : peer.name).charAt(0)}
                                  </AvatarFallback>
                                </Avatar>
                                {peer.online && (
                                  <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-background animate-pulse" />
                                )}
                              </div>
                              <div>
                                <h3 className="font-semibold">{isRTL && peer.nameAr ? peer.nameAr : peer.name}</h3>
                                <p className="text-xs text-muted-foreground">{peer.department}</p>
                                {peer.major && (
                                  <p className="text-xs text-muted-foreground">{peer.major}</p>
                                )}
                              </div>
                            </div>
                            <div className={`flex items-center gap-1 ${getCompatibilityColor(peer.compatibility)}`}>
                              <Sparkles className="h-4 w-4" />
                              <span className="font-bold text-lg">{peer.compatibility}%</span>
                            </div>
                          </div>

                          <div className="mb-4">
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-muted-foreground">{texts.compatibility}</span>
                              <span className={getCompatibilityColor(peer.compatibility)}>{peer.compatibility}%</span>
                            </div>
                            <Progress value={peer.compatibility} className="h-2" />
                          </div>

                          {peer.sharedCourses.length > 0 && (
                            <div className="mb-4">
                              <div className="text-xs text-muted-foreground mb-2 flex items-center gap-1">
                                <BookOpen className="h-3 w-3" />
                                {texts.sharedCourses}
                              </div>
                              <div className="flex flex-wrap gap-1">
                                {peer.sharedCourses.slice(0, 3).map(course => (
                                  <Badge key={course} variant="secondary" className="text-xs bg-cyan-500/10 text-cyan-700 dark:text-cyan-300">
                                    {course}
                                  </Badge>
                                ))}
                                {peer.sharedCourses.length > 3 && (
                                  <Badge variant="outline" className="text-xs">
                                    +{peer.sharedCourses.length - 3}
                                  </Badge>
                                )}
                              </div>
                            </div>
                          )}

                          {/* Stats Row */}
                          <div className="flex items-center gap-4 text-xs text-muted-foreground mb-4">
                            <div className="flex items-center gap-1">
                              <Star className="h-3 w-3 text-yellow-500" />
                              {peer.xpPoints} XP
                            </div>
                            <div className="flex items-center gap-1">
                              <Award className="h-3 w-3 text-blue-500" />
                              Year {peer.yearLevel}
                            </div>
                            {peer.gpa && (
                              <div className="flex items-center gap-1">
                                <TrendingUp className="h-3 w-3 text-green-500" />
                                GPA {peer.gpa.toFixed(2)}
                              </div>
                            )}
                          </div>

                          <div className="flex gap-2">
                            <Dialog>
                              <DialogTrigger asChild>
                                <Button 
                                  className="flex-1 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700"
                                  onClick={() => {
                                    setSelectedPeer(peer.id);
                                    setConnectionMessage('');
                                  }}
                                >
                                  <UserPlus className="h-4 w-4 mr-2" />
                                  {texts.connect}
                                </Button>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader>
                                  <DialogTitle>{texts.sendRequest}</DialogTitle>
                                </DialogHeader>
                                <div className="space-y-4 mt-4">
                                  <div className="space-y-2">
                                    <Label>{texts.message}</Label>
                                    <Textarea
                                      value={connectionMessage}
                                      onChange={(e) => setConnectionMessage(e.target.value)}
                                      placeholder={isRTL ? 'أضف رسالة شخصية...' : 'Add a personal message...'}
                                      rows={3}
                                    />
                                  </div>
                                  <Button 
                                    className="w-full"
                                    onClick={() => handleConnectWithMessage(peer.id)}
                                    disabled={isConnecting}
                                  >
                                    <Send className="h-4 w-4 mr-2" />
                                    {texts.sendRequest}
                                  </Button>
                                </div>
                              </DialogContent>
                            </Dialog>
                            <Button 
                              variant="outline" 
                              size="icon"
                              onClick={() => handleAnalyzeCompatibility(peer.id)}
                            >
                              <Brain className="h-4 w-4" />
                            </Button>
                          </div>
                        </CardContent>
                      </CardGlass>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </TabsContent>

          {/* Study Groups Tab */}
          <TabsContent value="groups" className="space-y-6">
            <div className="flex justify-between items-center">
              {isAdmin && (
                <Button 
                  variant="outline" 
                  onClick={() => setShowManageGroups(!showManageGroups)}
                >
                  <Shield className="h-4 w-4 mr-2" />
                  {texts.manageAllGroups}
                </Button>
              )}
              <div className="flex gap-2 ms-auto">
                <Dialog open={showCreateGroup} onOpenChange={setShowCreateGroup}>
                <DialogTrigger asChild>
                  <Button className="bg-gradient-to-r from-cyan-500 to-blue-600">
                    <Plus className="h-4 w-4 mr-2" />
                    {texts.createGroup}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{texts.createGroup}</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>{texts.groupName}</Label>
                      <Input 
                        value={newGroup.name} 
                        onChange={e => setNewGroup(p => ({ ...p, name: e.target.value }))} 
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>{isRTL ? 'الاسم بالعربية' : 'Arabic Name'}</Label>
                      <Input 
                        value={newGroup.name_ar} 
                        onChange={e => setNewGroup(p => ({ ...p, name_ar: e.target.value }))} 
                        dir="rtl"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>{texts.description}</Label>
                      <Textarea 
                        value={newGroup.description} 
                        onChange={e => setNewGroup(p => ({ ...p, description: e.target.value }))} 
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>{texts.maxMembers}</Label>
                      <Input 
                        type="number" 
                        value={newGroup.max_members} 
                        onChange={e => setNewGroup(p => ({ ...p, max_members: parseInt(e.target.value) || 10 }))} 
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={() => setShowCreateGroup(false)}>{texts.cancel}</Button>
                      <Button onClick={handleCreateGroup}>{texts.create}</Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
              </div>
            </div>

            {studyGroups.length === 0 ? (
              <CardGlass>
                <CardContent className="flex flex-col items-center justify-center py-12">
                  <Users className="h-16 w-16 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">
                    {isRTL ? 'لا توجد مجموعات دراسية بعد' : 'No study groups yet'}
                  </p>
                  <Button className="mt-4" onClick={() => setShowCreateGroup(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    {texts.createGroup}
                  </Button>
                </CardContent>
              </CardGlass>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {studyGroups.map((group, index) => (
                  <motion.div
                    key={group.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1 }}
                  >
                    <CardGlass className="hover:shadow-xl transition-all overflow-hidden">
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between">
                          <div className="flex-1 min-w-0">
                            <CardTitle className="text-lg">
                              {isRTL && group.name_ar ? group.name_ar : group.name}
                            </CardTitle>
                            <CardDescription className="mt-1">
                              {group.course_name || group.description}
                            </CardDescription>
                            <CardDescription className="mt-1 text-xs">
                              {isRTL 
                                ? `أنشأها: ${group.creator_name_ar || group.creator_name || (currentStudent?.id === group.creator_id ? 'أنت' : 'غير معروف')}` 
                                : `Created by: ${group.creator_name || (currentStudent?.id === group.creator_id ? 'You' : 'Unknown')}`}
                            </CardDescription>
                          </div>
                          <Badge variant="secondary" className="bg-blue-500/10 shrink-0">
                            <Users className="h-3 w-3 mr-1" />
                            {group.members_count}/{group.max_members}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="flex flex-wrap gap-3 text-sm">
                          {group.next_meeting_at && (
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <Calendar className="h-4 w-4 text-primary" />
                              {new Date(group.next_meeting_at).toLocaleDateString()}
                            </div>
                          )}
                          {group.meeting_location && (
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <MapPin className="h-4 w-4 text-primary" />
                              {group.meeting_location}
                            </div>
                          )}
                          {group.meeting_link && (
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <Video className="h-4 w-4 text-primary" />
                              {isRTL ? 'اجتماع افتراضي' : 'Virtual Meeting'}
                            </div>
                          )}
                        </div>
                        
                        <div className="flex gap-2">
                          <Button 
                            className="flex-1"
                            variant={group.is_member ? "secondary" : "default"}
                            onClick={() => !group.is_member && joinGroup(group.id)}
                            disabled={group.is_member || group.members_count >= group.max_members}
                          >
                            {group.is_member ? (
                              <>
                                <CheckCircle className="h-4 w-4 mr-2" />
                                {isRTL ? 'منضم' : 'Joined'}
                              </>
                            ) : group.members_count >= group.max_members ? (
                              <>{isRTL ? 'المجموعة ممتلئة' : 'Group Full'}</>
                            ) : (
                              <>
                                <UserPlus className="h-4 w-4 mr-2" />
                                {texts.joinGroup}
                              </>
                            )}
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() => {
                              setSelectedGroup(group);
                              setShowGroupDetails(true);
                            }}
                          >
                            <Info className="h-4 w-4" />
                          </Button>
                        </div>
                        
                        {(group.is_member || group.creator_id === currentStudent?.id || isAdmin) && (
                          <Button 
                            variant="outline"
                            className="w-full mt-2"
                            onClick={() => {
                              if (group.creator_id === currentStudent?.id || isAdmin) {
                                if (confirm(isRTL ? 'هل تريد حذف هذه المجموعة؟' : 'Are you sure you want to delete this group?')) {
                                  deleteGroup(group.id);
                                }
                              } else {
                                if (confirm(isRTL ? 'هل تريد مغادرة هذه المجموعة؟' : 'Are you sure you want to leave this group?')) {
                                  leaveGroup(group.id);
                                }
                              }
                            }}
                          >
                            {group.creator_id === currentStudent?.id || isAdmin ? (
                              <>
                                <XCircle className="h-4 w-4 mr-2" />
                                {texts.deleteGroup}
                              </>
                            ) : (
                              <>
                                <XCircle className="h-4 w-4 mr-2" />
                                {texts.leaveGroup}
                              </>
                            )}
                          </Button>
                        )}
                      </CardContent>
                    </CardGlass>
                  </motion.div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* My Connections Tab */}
          <TabsContent value="connections" className="space-y-6">
            {/* Pending Requests */}
            {pendingConnections.length > 0 && (
              <div className="space-y-4">
                <h3 className="font-semibold flex items-center gap-2">
                  <Clock className="h-4 w-4 text-yellow-500" />
                  {isRTL ? 'طلبات معلقة' : 'Pending Requests'} ({pendingConnections.length})
                </h3>
                <div className="grid gap-3">
                  {pendingConnections.map((conn) => {
                    const peer = peers.find(p => p.id === conn.requester_id || p.id === conn.target_id);
                    const isIncoming = conn.target_id === currentStudent?.id;
                    
                    return (
                      <motion.div
                        key={conn.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                      >
                        <CardGlass className="border-yellow-500/30">
                          <CardContent className="p-4 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <Avatar className="h-10 w-10">
                                <AvatarFallback className="bg-gradient-to-br from-yellow-500 to-orange-500 text-white">
                                  {peer?.name?.charAt(0) || '?'}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="font-medium">{peer?.name || 'Unknown'}</p>
                                <p className="text-xs text-muted-foreground">
                                  {isIncoming 
                                    ? (isRTL ? 'طلب وارد' : 'Incoming request')
                                    : (isRTL ? 'طلب مرسل' : 'Sent request')
                                  }
                                </p>
                                {conn.message && (
                                  <p className="text-sm text-muted-foreground mt-1 italic">"{conn.message}"</p>
                                )}
                              </div>
                            </div>
                            {isIncoming && (
                              <div className="flex gap-2">
                                <Button 
                                  size="sm" 
                                  onClick={() => respondToConnection({ connectionId: conn.id, accept: true })}
                                  className="bg-green-500 hover:bg-green-600"
                                >
                                  <CheckCircle className="h-4 w-4" />
                                </Button>
                                <Button 
                                  size="sm" 
                                  variant="destructive"
                                  onClick={() => respondToConnection({ connectionId: conn.id, accept: false })}
                                >
                                  <XCircle className="h-4 w-4" />
                                </Button>
                              </div>
                            )}
                          </CardContent>
                        </CardGlass>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Accepted Connections */}
            <div className="space-y-4">
              <h3 className="font-semibold flex items-center gap-2">
                <Heart className="h-4 w-4 text-green-500" />
                {isRTL ? 'الأقران المتصلون' : 'Connected Peers'} ({acceptedConnections.length})
              </h3>
              
              {acceptedConnections.length === 0 ? (
                <CardGlass>
                  <CardContent className="flex flex-col items-center justify-center py-12">
                    <Users className="h-16 w-16 text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">
                      {isRTL ? 'لا توجد اتصالات بعد' : 'No connections yet'}
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">
                      {isRTL ? 'ابدأ بالتواصل مع أقران جدد!' : 'Start connecting with peers!'}
                    </p>
                  </CardContent>
                </CardGlass>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {acceptedConnections.map((conn) => {
                    const peer = peers.find(p => 
                      p.id === (conn.requester_id === currentStudent?.id ? conn.target_id : conn.requester_id)
                    );
                    
                    return (
                      <motion.div
                        key={conn.id}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                      >
                        <CardGlass className="border-green-500/30 hover:shadow-lg transition-all">
                          <CardContent className="p-4">
                            <div className="flex items-center gap-3">
                              <Avatar className="h-12 w-12">
                                <AvatarImage src={peer?.avatarUrl || undefined} />
                                <AvatarFallback className="bg-gradient-to-br from-green-500 to-emerald-600 text-white">
                                  {peer?.name?.charAt(0) || '?'}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex-1">
                                <p className="font-medium">{isRTL && peer?.nameAr ? peer.nameAr : peer?.name}</p>
                                <p className="text-xs text-muted-foreground">{peer?.department}</p>
                              </div>
                              <Badge variant="secondary" className="bg-green-500/10 text-green-600">
                                <CheckCircle className="h-3 w-3 mr-1" />
                                {texts.accepted}
                              </Badge>
                            </div>
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="w-full mt-3"
                              onClick={() => {
                                setSelectedPeerUserId(peer?.userId);
                                setSelectedPeer(isRTL && peer?.nameAr ? peer.nameAr : peer?.name);
                                setShowSendMessageDialog(true);
                                setMessageSubject('');
                                setMessageContent('');
                              }}
                            >
                              <MessageSquare className="h-4 w-4 mr-2" />
                              {texts.sendMessage}
                            </Button>
                          </CardContent>
                        </CardGlass>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>
          </TabsContent>

          {/* Admin Management Tab */}
          {isAdmin && (
            <TabsContent value="admin" className="space-y-6">
              <CardGlass>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="h-5 w-5 text-red-500" />
                    {isRTL ? 'إدارة الأقران والمجموعات' : 'Peer & Groups Management'}
                  </CardTitle>
                  <CardDescription>
                    {isRTL ? 'إدارة جميع طلبات التواصل والمجموعات الدراسية' : 'Manage all connection requests and study groups'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Statistics */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <CardGlass>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground">{isRTL ? 'إجمالي الطلاب' : 'Total Students'}</p>
                        <p className="text-2xl font-bold">{peers.length + 1}</p>
                      </CardContent>
                    </CardGlass>
                    <CardGlass>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground">{isRTL ? 'اتصالات معلقة' : 'Pending Connections'}</p>
                        <p className="text-2xl font-bold text-yellow-500">{pendingConnections.length}</p>
                      </CardContent>
                    </CardGlass>
                    <CardGlass>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground">{isRTL ? 'اتصالات مقبولة' : 'Accepted Connections'}</p>
                        <p className="text-2xl font-bold text-green-500">{acceptedConnections.length}</p>
                      </CardContent>
                    </CardGlass>
                    <CardGlass>
                      <CardContent className="p-4">
                        <p className="text-sm text-muted-foreground">{isRTL ? 'المجموعات الدراسية' : 'Study Groups'}</p>
                        <p className="text-2xl font-bold text-blue-500">{studyGroups.length}</p>
                      </CardContent>
                    </CardGlass>
                  </div>

                  {/* All Connections Management */}
                  <div>
                    <h3 className="font-semibold mb-4">{isRTL ? 'جميع طلبات التواصل' : 'All Connection Requests'}</h3>
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {connections.length === 0 ? (
                        <p className="text-sm text-muted-foreground">{isRTL ? 'لا توجد طلبات' : 'No requests'}</p>
                      ) : (
                        connections.map((conn) => {
                          const requesterPeer = peers.find(p => p.id === conn.requester_id);
                          const targetPeer = peers.find(p => p.id === conn.target_id);
                          
                          return (
                            <CardGlass key={conn.id} className="border-l-4 border-l-blue-500">
                              <CardContent className="p-3">
                                <div className="flex items-center justify-between">
                                  <div>
                                    <p className="text-sm font-medium">
                                      {isRTL && requesterPeer?.nameAr ? requesterPeer.nameAr : requesterPeer?.name || 'Unknown'} 
                                      {' → '}
                                      {isRTL && targetPeer?.nameAr ? targetPeer.nameAr : targetPeer?.name || 'Unknown'}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      <Badge variant={conn.status === 'accepted' ? 'default' : conn.status === 'pending' ? 'secondary' : 'destructive'} className="text-xs">
                                        {conn.status === 'accepted' ? (isRTL ? 'مقبول' : 'Accepted') : 
                                         conn.status === 'pending' ? (isRTL ? 'معلق' : 'Pending') : 
                                         (isRTL ? 'مرفوض' : 'Rejected')}
                                      </Badge>
                                      {' • '}
                                      {new Date(conn.created_at).toLocaleDateString()}
                                    </p>
                                    {conn.message && (
                                      <p className="text-xs text-muted-foreground mt-1 italic">"{conn.message}"</p>
                                    )}
                                  </div>
                                </div>
                              </CardContent>
                            </CardGlass>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* All Groups Management */}
                  <div>
                    <h3 className="font-semibold mb-4">{isRTL ? 'جميع المجموعات الدراسية' : 'All Study Groups'}</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {studyGroups.map((group) => (
                        <CardGlass key={group.id} className="border-l-4 border-l-purple-500">
                          <CardHeader className="pb-2">
                            <div className="flex items-start justify-between">
                              <div>
                                <CardTitle className="text-base">
                                  {isRTL && group.name_ar ? group.name_ar : group.name}
                                </CardTitle>
                                <CardDescription className="text-xs">
                                  {isRTL 
                                    ? `أنشأها ${group.creator_name_ar || group.creator_name || (currentStudent?.id === group.creator_id ? (isRTL ? 'أنت' : 'You') : (isRTL ? 'غير معروف' : 'Unknown'))}` 
                                    : `Created by ${group.creator_name || (currentStudent?.id === group.creator_id ? 'You' : 'Unknown')}`}
                                </CardDescription>
                              </div>
                              <Badge variant="secondary">
                                {group.members_count}/{group.max_members}
                              </Badge>
                            </div>
                          </CardHeader>
                          <CardContent className="space-y-2">
                            <p className="text-xs text-muted-foreground line-clamp-2">{group.description}</p>
                            <div className="flex gap-2 pt-2">
                              <Button
                                variant="outline"
                                size="sm"
                                className="flex-1"
                                onClick={() => {
                                  setSelectedGroup(group);
                                  setShowGroupDetails(true);
                                }}
                              >
                                <Info className="h-3 w-3 mr-1" />
                                {texts.viewDetails}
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
                                <XCircle className="h-3 w-3" />
                              </Button>
                            </div>
                          </CardContent>
                        </CardGlass>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </CardGlass>
            </TabsContent>
          )}
        </Tabs>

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
              {peers.filter(peer => {
                // Filter out students who are already members
                return !groupMembers.some((m: any) => m.students?.id === peer.id);
              }).length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  {isRTL ? 'لا يوجد طلاب متاحين للإضافة' : 'No available students to add'}
                </p>
              ) : (
                peers
                  .filter(peer => {
                    // Filter out students who are already members
                    return !groupMembers.some((m: any) => m.students?.id === peer.id);
                  })
                  .map((peer) => {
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
                            <p className="text-xs text-muted-foreground">{peer.department}</p>
                          </div>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => {
                            if (selectedGroup) {
                              addMember({ groupId: selectedGroup.id, studentId: peer.id });
                              setShowAddMemberDialog(false);
                            }
                          }}
                          disabled={isAddingMember || selectedGroup?.members_count >= selectedGroup?.max_members}
                        >
                          <UserPlus className="h-4 w-4 mr-2" />
                          {isRTL ? 'إضافة' : 'Add'}
                        </Button>
                      </div>
                    );
                  })
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* Send Message Dialog */}
        <Dialog open={showSendMessageDialog} onOpenChange={setShowSendMessageDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{texts.sendMessage}</DialogTitle>
              <DialogDescription>
                {texts.messageTo}: {selectedPeer || selectedMemberForMessage?.name}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>{texts.subject}</Label>
                <Input
                  value={messageSubject}
                  onChange={(e) => setMessageSubject(e.target.value)}
                  placeholder={isRTL ? 'موضوع الرسالة (اختياري)' : 'Message subject (optional)'}
                />
              </div>
              <div className="space-y-2">
                <Label>{texts.content}</Label>
                <Textarea
                  value={messageContent}
                  onChange={(e) => setMessageContent(e.target.value)}
                  placeholder={isRTL ? 'اكتب رسالتك هنا...' : 'Write your message here...'}
                  rows={5}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => {
                  setShowSendMessageDialog(false);
                  setMessageContent('');
                  setMessageSubject('');
                }}>
                  {texts.cancel}
                </Button>
                <Button 
                  onClick={() => {
                    const targetUserId = selectedPeerUserId || selectedMemberForMessage?.userId;
                    if (messageContent.trim() && targetUserId) {
                      sendMessage({
                        peerUserId: targetUserId,
                        content: messageContent,
                        subject: messageSubject || undefined,
                      });
                      setShowSendMessageDialog(false);
                      setMessageContent('');
                      setMessageSubject('');
                      setSelectedPeerUserId(null);
                      setSelectedMemberForMessage(null);
                    }
                  }}
                  disabled={!messageContent.trim() || isSendingMessage || !(selectedPeerUserId || selectedMemberForMessage?.userId)}
                >
                  <Send className="h-4 w-4 mr-2" />
                  {texts.sendMessage}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Group Details Dialog */}
        <Dialog open={showGroupDetails} onOpenChange={setShowGroupDetails}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between">
                <span>{selectedGroup && (isRTL && selectedGroup.name_ar ? selectedGroup.name_ar : selectedGroup.name)}</span>
                {(selectedGroup?.creator_id === currentStudent?.id || isAdmin) && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditGroupData({
                        id: selectedGroup.id,
                        name: selectedGroup.name,
                        name_ar: selectedGroup.name_ar || '',
                        description: selectedGroup.description || '',
                        max_members: selectedGroup.max_members,
                        meeting_link: selectedGroup.meeting_link || '',
                        meeting_location: selectedGroup.meeting_location || '',
                        next_meeting_at: selectedGroup.next_meeting_at ? new Date(selectedGroup.next_meeting_at).toISOString().slice(0, 16) : '',
                      });
                      setShowEditGroup(true);
                    }}
                  >
                    <Settings className="h-4 w-4 mr-2" />
                    {texts.editGroup}
                  </Button>
                )}
              </DialogTitle>
              <DialogDescription>{selectedGroup?.description}</DialogDescription>
            </DialogHeader>
            <div className="space-y-6 mt-4">
              {selectedGroup && (
                <>
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-semibold">{texts.members} ({selectedGroup.members_count}/{selectedGroup.max_members})</h4>
                      {(selectedGroup?.creator_id === currentStudent?.id || isAdmin) && selectedGroup.members_count < selectedGroup.max_members && (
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
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {groupMembers.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-4">
                          {isRTL ? 'لا يوجد أعضاء' : 'No members'}
                        </p>
                      ) : (
                        groupMembers.map((member: any) => {
                          const student = member.students;
                          const profile = Array.isArray(student?.profiles) ? student.profiles[0] : student?.profiles;
                          const isCreator = selectedGroup.creator_id === student?.id;
                          const canRemove = (selectedGroup.creator_id === currentStudent?.id || isAdmin) && !isCreator && student?.id !== currentStudent?.id;
                          const canMessage = profile?.user_id && profile.user_id !== user?.id;
                          const memberName = isRTL && profile?.full_name_ar ? profile.full_name_ar : profile?.full_name || 'Unknown';
                          
                          return (
                            <div key={member.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted/70 transition-colors">
                              <div className="flex items-center gap-3 flex-1 min-w-0">
                                <Avatar className="h-10 w-10">
                                  <AvatarImage src={profile?.avatar_url || undefined} />
                                  <AvatarFallback className="text-sm">
                                    {memberName.charAt(0)}
                                  </AvatarFallback>
                                </Avatar>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium truncate">
                                    {memberName}
                                  </p>
                                  {student?.student_id && (
                                    <p className="text-xs text-muted-foreground">
                                      {student.student_id}
                                    </p>
                                  )}
                                  <div className="flex items-center gap-2 mt-1">
                                    {member.role === 'owner' && (
                                      <Badge variant="secondary" className="text-xs bg-yellow-500/10 text-yellow-700">
                                        {texts.owner}
                                      </Badge>
                                    )}
                                    {member.role === 'admin' && (
                                      <Badge variant="secondary" className="text-xs bg-blue-500/10 text-blue-700">
                                        {texts.admin}
                                      </Badge>
                                    )}
                                    {member.role === 'member' && (
                                      <Badge variant="outline" className="text-xs">
                                        {texts.member}
                                      </Badge>
                                    )}
                                    {student?.department && (
                                      <span className="text-xs text-muted-foreground">
                                        {student.department}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {canMessage && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setSelectedMemberForMessage({
                                        userId: profile.user_id,
                                        name: memberName
                                      });
                                      setShowSendMessageDialog(true);
                                      setMessageSubject('');
                                      setMessageContent('');
                                    }}
                                    title={isRTL ? 'إرسال رسالة' : 'Send Message'}
                                  >
                                    <MessageSquare className="h-4 w-4 text-blue-500" />
                                  </Button>
                                )}
                                {canRemove && (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      if (confirm(isRTL ? `هل تريد طرد ${memberName} من المجموعة؟` : `Remove ${memberName} from group?`)) {
                                        removeMember({ groupId: selectedGroup.id, studentId: student.id });
                                      }
                                    }}
                                    title={isRTL ? 'طرد عضو' : 'Remove Member'}
                                  >
                                    <XCircle className="h-4 w-4 text-red-500" />
                                  </Button>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                  
                  {selectedGroup.next_meeting_at && (
                    <div className="p-4 bg-blue-500/10 rounded-lg border border-blue-500/20">
                      <div className="flex items-center gap-2 mb-2">
                        <Calendar className="h-4 w-4 text-blue-500" />
                        <span className="font-semibold">{texts.nextSession}</span>
                      </div>
                      <p>{new Date(selectedGroup.next_meeting_at).toLocaleString()}</p>
                      {selectedGroup.meeting_location && (
                        <div className="flex items-center gap-2 mt-2">
                          <MapPin className="h-4 w-4 text-blue-500" />
                          <span>{selectedGroup.meeting_location}</span>
                        </div>
                      )}
                      {selectedGroup.meeting_link && (
                        <a 
                          href={selectedGroup.meeting_link} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 mt-2 text-blue-500 hover:underline"
                        >
                          <Video className="h-4 w-4" />
                          {isRTL ? 'رابط الاجتماع' : 'Meeting Link'}
                        </a>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* Edit Group Dialog */}
        <Dialog open={showEditGroup} onOpenChange={setShowEditGroup}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{texts.editGroup}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>{texts.groupName}</Label>
                <Input 
                  value={editGroupData?.name || ''} 
                  onChange={e => setEditGroupData({ ...editGroupData, name: e.target.value })} 
                />
              </div>
              <div className="space-y-2">
                <Label>{isRTL ? 'الاسم بالعربية' : 'Arabic Name'}</Label>
                <Input 
                  value={editGroupData?.name_ar || ''} 
                  onChange={e => setEditGroupData({ ...editGroupData, name_ar: e.target.value })} 
                  dir="rtl"
                />
              </div>
              <div className="space-y-2">
                <Label>{texts.description}</Label>
                <Textarea 
                  value={editGroupData?.description || ''} 
                  onChange={e => setEditGroupData({ ...editGroupData, description: e.target.value })} 
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label>{texts.maxMembers}</Label>
                <Input 
                  type="number" 
                  value={editGroupData?.max_members || 10} 
                  onChange={e => setEditGroupData({ ...editGroupData, max_members: parseInt(e.target.value) || 10 })} 
                />
              </div>
              <div className="space-y-2">
                <Label>{isRTL ? 'رابط الاجتماع (اختياري)' : 'Meeting Link (Optional)'}</Label>
                <Input 
                  value={editGroupData?.meeting_link || ''} 
                  onChange={e => setEditGroupData({ ...editGroupData, meeting_link: e.target.value })} 
                  placeholder="https://..."
                />
              </div>
              <div className="space-y-2">
                <Label>{isRTL ? 'مكان الاجتماع (اختياري)' : 'Meeting Location (Optional)'}</Label>
                <Input 
                  value={editGroupData?.meeting_location || ''} 
                  onChange={e => setEditGroupData({ ...editGroupData, meeting_location: e.target.value })} 
                />
              </div>
              <div className="space-y-2">
                <Label>{isRTL ? 'موعد الاجتماع القادم (اختياري)' : 'Next Meeting Date (Optional)'}</Label>
                <Input 
                  type="datetime-local"
                  value={editGroupData?.next_meeting_at || ''} 
                  onChange={e => setEditGroupData({ ...editGroupData, next_meeting_at: e.target.value })} 
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => {
                  setShowEditGroup(false);
                  setEditGroupData(null);
                }}>
                  {texts.cancel}
                </Button>
                <Button 
                  onClick={() => {
                    if (editGroupData?.name) {
                      updateGroup({
                        groupId: editGroupData.id,
                        updates: {
                          ...editGroupData,
                          next_meeting_at: editGroupData.next_meeting_at ? new Date(editGroupData.next_meeting_at).toISOString() : null,
                        }
                      });
                      setShowEditGroup(false);
                      setEditGroupData(null);
                      setShowGroupDetails(false);
                    }
                  }}
                >
                  {texts.save}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </MainLayout>
  );
}

export default PeerMatching;
