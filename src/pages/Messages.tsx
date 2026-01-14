import { useState } from 'react';
import { motion } from 'framer-motion';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { useLanguageStore } from '@/stores/languageStore';
import { useAuthStore } from '@/stores/authStore';
import { useMessages } from '@/hooks/useMessages';
import { useToast } from '@/hooks/use-toast';
import { 
  Inbox, Send, Mail, Plus, User, Clock, Check, CheckCheck,
  MessageSquare, Search, Users, GraduationCap, UserCog, Shield, Trash2, X
} from 'lucide-react';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';

export default function Messages() {
  const { language } = useLanguageStore();
  const { user, userRole } = useAuthStore();
  const { toast } = useToast();
  const { inbox, sent, advisors, allUsers, usersByRole, unreadCount, isLoading, isLoadingUsers, usersError, sendMessage, markAsRead, deleteMessage, deleteAllMessages } = useMessages();
  const isRTL = language === 'ar';
  const canSendToAll = userRole === 'admin' || userRole === 'advisor';

  const [showCompose, setShowCompose] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<any>(null);
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [sendToAll, setSendToAll] = useState(false);
  const [newMessage, setNewMessage] = useState({
    receiver_id: '',
    subject: '',
    content: ''
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [recipientSearchQuery, setRecipientSearchQuery] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteAllDialogOpen, setDeleteAllDialogOpen] = useState(false);
  const [messageToDelete, setMessageToDelete] = useState<string | null>(null);
  const [deleteType, setDeleteType] = useState<'inbox' | 'sent' | null>(null);

  const handleSend = async () => {
    // Determine recipient IDs
    let recipientIds: string[] = [];
    
    if (sendToAll) {
      // Send to all users
      recipientIds = allUsers.map(u => u.user_id);
    } else if (selectedRecipients.length > 0) {
      // Send to selected recipients
      recipientIds = selectedRecipients;
    } else if (newMessage.receiver_id) {
      // Fallback to single recipient for backward compatibility
      recipientIds = [newMessage.receiver_id];
    }

    if (recipientIds.length === 0 || !newMessage.content.trim()) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL ? 'يرجى اختيار مستلم واحد على الأقل وكتابة الرسالة' : 'Please select at least one recipient and write a message',
        variant: 'destructive'
      });
      return;
    }

    try {
      await sendMessage.mutateAsync({
        receiver_ids: recipientIds,
        subject: newMessage.subject,
        content: newMessage.content,
      });
      toast({
        title: isRTL ? 'تم الإرسال' : 'Sent',
        description: isRTL 
          ? `تم إرسال الرسالة إلى ${recipientIds.length} مستلم` 
          : `Message sent to ${recipientIds.length} recipient(s)`
      });
      setShowCompose(false);
      setNewMessage({ receiver_id: '', subject: '', content: '' });
      setSelectedRecipients([]);
      setRecipientSearchQuery('');
    } catch (error) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL ? 'فشل إرسال الرسالة' : 'Failed to send message',
        variant: 'destructive'
      });
    }
  };

  const toggleRecipient = (userId: string) => {
    setSelectedRecipients(prev => 
      prev.includes(userId)
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  const handleSelectRole = (role: 'students' | 'advisors' | 'admins') => {
    const roleUsers = usersByRole[role].map(u => u.user_id);
    setSelectedRecipients(prev => {
      const newSet = new Set([...prev, ...roleUsers]);
      return Array.from(newSet);
    });
  };

  const handleDeselectRole = (role: 'students' | 'advisors' | 'admins') => {
    const roleUsers = usersByRole[role].map(u => u.user_id);
    setSelectedRecipients(prev => prev.filter(id => !roleUsers.includes(id)));
  };

  const handleSelectAll = (checked: boolean | "indeterminate") => {
    const isChecked = checked === true;
    setSendToAll(isChecked);
    if (isChecked) {
      setSelectedRecipients([]);
    }
  };

  const handleOpenMessage = async (message: any) => {
    setSelectedMessage(message);
    if (!message.is_read && message.receiver_id === user?.id) {
      await markAsRead.mutateAsync(message.id);
    }
  };

  const formatDate = (dateString: string) => {
    return format(new Date(dateString), 'PPp', { locale: isRTL ? ar : enUS });
  };

  const handleDeleteMessage = async (messageId: string) => {
    setMessageToDelete(messageId);
    setDeleteDialogOpen(true);
  };

  const confirmDeleteMessage = async () => {
    if (!messageToDelete) return;

    try {
      await deleteMessage.mutateAsync(messageToDelete);
      toast({
        title: isRTL ? 'تم الحذف' : 'Deleted',
        description: isRTL ? 'تم حذف الرسالة بنجاح' : 'Message deleted successfully',
      });
      setDeleteDialogOpen(false);
      setMessageToDelete(null);
    } catch (error) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL ? 'فشل حذف الرسالة' : 'Failed to delete message',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteAll = (type: 'inbox' | 'sent') => {
    setDeleteType(type);
    setDeleteAllDialogOpen(true);
  };

  const confirmDeleteAll = async () => {
    if (!deleteType) return;

    try {
      await deleteAllMessages.mutateAsync(deleteType);
      toast({
        title: isRTL ? 'تم الحذف' : 'Deleted',
        description: isRTL 
          ? `تم حذف جميع الرسائل ${deleteType === 'inbox' ? 'الواردة' : 'المرسلة'}`
          : `All ${deleteType} messages deleted successfully`,
      });
      setDeleteAllDialogOpen(false);
      setDeleteType(null);
    } catch (error) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL ? 'فشل حذف الرسائل' : 'Failed to delete messages',
        variant: 'destructive',
      });
    }
  };

  const texts = {
    title: isRTL ? 'الرسائل' : 'Messages',
    inbox: isRTL ? 'البريد الوارد' : 'Inbox',
    sent: isRTL ? 'المرسلة' : 'Sent',
    compose: isRTL ? 'رسالة جديدة' : 'New Message',
    to: isRTL ? 'إلى' : 'To',
    subject: isRTL ? 'الموضوع' : 'Subject',
    message: isRTL ? 'الرسالة' : 'Message',
    send: isRTL ? 'إرسال' : 'Send',
    cancel: isRTL ? 'إلغاء' : 'Cancel',
    noMessages: isRTL ? 'لا توجد رسائل' : 'No messages',
    search: isRTL ? 'بحث...' : 'Search...',
    selectAdvisor: isRTL ? 'اختر المشرف' : 'Select advisor',
    from: isRTL ? 'من' : 'From',
    selectRecipients: isRTL ? 'اختر المستلمين' : 'Select Recipients',
    sendToAll: isRTL ? 'إرسال للكل' : 'Send to All',
    searchRecipients: isRTL ? 'بحث عن المستلمين...' : 'Search recipients...',
    students: isRTL ? 'الطلاب' : 'Students',
    advisors: isRTL ? 'المرشدين' : 'Advisors',
    admins: isRTL ? 'المشرفين' : 'Admins',
    selectAll: isRTL ? 'اختيار الكل' : 'Select All',
    selected: isRTL ? 'محدد' : 'Selected',
    recipients: isRTL ? 'مستلم' : 'recipient',
    delete: isRTL ? 'حذف' : 'Delete',
    deleteAll: isRTL ? 'حذف الكل' : 'Delete All',
  };

  // Filter users by search query
  const filteredUsers = allUsers.filter(user =>
    user.full_name.toLowerCase().includes(recipientSearchQuery.toLowerCase()) ||
    user.email.toLowerCase().includes(recipientSearchQuery.toLowerCase())
  );

  const filteredUsersByRole = {
    students: filteredUsers.filter(u => u.role === 'student'),
    advisors: filteredUsers.filter(u => u.role === 'advisor'),
    admins: filteredUsers.filter(u => u.role === 'admin'),
  };

  const filteredInbox = inbox.filter(m => 
    m.subject?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (m.sender?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
     m.sender?.full_name_ar?.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredSent = sent.filter(m =>
    m.subject?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    m.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (m.receiver?.full_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
     m.receiver?.full_name_ar?.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <MainLayout>
      <div className="p-4 md:p-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-2">
              <MessageSquare className="h-7 w-7 text-primary" />
              {texts.title}
            </h1>
            {unreadCount > 0 && (
              <Badge variant="destructive" className="mt-2">
                {unreadCount} {isRTL ? 'غير مقروءة' : 'unread'}
              </Badge>
            )}
          </div>
          <Dialog open={showCompose} onOpenChange={setShowCompose}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                {texts.compose}
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{texts.compose}</DialogTitle>
                <DialogDescription>
                  {isRTL ? 'اكتب رسالة جديدة وأرسلها للمستخدمين' : 'Write and send a new message to users'}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                {/* Recipients Selection */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-sm font-medium">{texts.selectRecipients}</label>
                    {(selectedRecipients.length > 0 || sendToAll) && (
                      <Badge variant="secondary">
                        {sendToAll 
                          ? allUsers.length 
                          : selectedRecipients.length
                        } {texts.selected}
                      </Badge>
                    )}
                  </div>
                  
                  {/* Send to All Option - Only for admins and advisors */}
                  {canSendToAll && (
                    <div className="mb-3 p-3 border rounded-lg">
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="send-to-all"
                          checked={sendToAll}
                          onCheckedChange={handleSelectAll}
                        />
                        <label 
                          htmlFor="send-to-all" 
                          className="text-sm font-medium cursor-pointer flex items-center gap-2"
                        >
                          <Users className="h-4 w-4" />
                          {texts.sendToAll} ({allUsers.length} {texts.recipients})
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Quick Role Selection */}
                  {!sendToAll && (
                    <div className="flex gap-2 mb-3 flex-wrap">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const allSelected = usersByRole.students.every(u => selectedRecipients.includes(u.user_id));
                          if (allSelected) {
                            handleDeselectRole('students');
                          } else {
                            handleSelectRole('students');
                          }
                        }}
                        className="gap-2"
                      >
                        <GraduationCap className="h-4 w-4" />
                        {texts.students} ({usersByRole.students.length})
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const allSelected = usersByRole.advisors.every(u => selectedRecipients.includes(u.user_id));
                          if (allSelected) {
                            handleDeselectRole('advisors');
                          } else {
                            handleSelectRole('advisors');
                          }
                        }}
                        className="gap-2"
                      >
                        <UserCog className="h-4 w-4" />
                        {texts.advisors} ({usersByRole.advisors.length})
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const allSelected = usersByRole.admins.every(u => selectedRecipients.includes(u.user_id));
                          if (allSelected) {
                            handleDeselectRole('admins');
                          } else {
                            handleSelectRole('admins');
                          }
                        }}
                        className="gap-2"
                      >
                        <Shield className="h-4 w-4" />
                        {texts.admins} ({usersByRole.admins.length})
                      </Button>
                    </div>
                  )}

                  {/* Search Recipients */}
                  {!sendToAll && (
                    <>
                      <div className="relative mb-3">
                        <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder={texts.searchRecipients}
                          value={recipientSearchQuery}
                          onChange={(e) => setRecipientSearchQuery(e.target.value)}
                          className="ps-9"
                        />
                      </div>

                      {/* Users List by Role */}
                      <div className="max-h-64 overflow-y-auto border rounded-lg p-3 space-y-4">
                        {isLoadingUsers ? (
                          <div className="text-center text-muted-foreground py-4">
                            {isRTL ? 'جاري التحميل...' : 'Loading...'}
                          </div>
                        ) : (
                          <>
                            {/* Students */}
                            {filteredUsersByRole.students.length > 0 && (
                              <div>
                                <div className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
                                  <GraduationCap className="h-4 w-4" />
                                  {texts.students} ({filteredUsersByRole.students.length})
                                </div>
                                <div className="space-y-2">
                                  {filteredUsersByRole.students.map((userItem) => (
                                    <div key={userItem.user_id} className="flex items-center gap-2 p-2 hover:bg-muted rounded">
                                      <Checkbox
                                        checked={selectedRecipients.includes(userItem.user_id)}
                                        onCheckedChange={() => toggleRecipient(userItem.user_id)}
                                      />
                                      <div className="flex-1 min-w-0">
                                        <div className="font-medium truncate">{userItem.full_name}</div>
                                        <div className="text-xs text-muted-foreground truncate">{userItem.email}</div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Advisors */}
                            {filteredUsersByRole.advisors.length > 0 && (
                              <div>
                                <div className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
                                  <UserCog className="h-4 w-4" />
                                  {texts.advisors} ({filteredUsersByRole.advisors.length})
                                </div>
                                <div className="space-y-2">
                                  {filteredUsersByRole.advisors.map((userItem) => (
                                    <div key={userItem.user_id} className="flex items-center gap-2 p-2 hover:bg-muted rounded">
                                      <Checkbox
                                        checked={selectedRecipients.includes(userItem.user_id)}
                                        onCheckedChange={() => toggleRecipient(userItem.user_id)}
                                      />
                                      <div className="flex-1 min-w-0">
                                        <div className="font-medium truncate">{userItem.full_name}</div>
                                        <div className="text-xs text-muted-foreground truncate">{userItem.email}</div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Admins */}
                            {filteredUsersByRole.admins.length > 0 && (
                              <div>
                                <div className="flex items-center gap-2 mb-2 text-sm font-medium text-muted-foreground">
                                  <Shield className="h-4 w-4" />
                                  {texts.admins} ({filteredUsersByRole.admins.length})
                                </div>
                                <div className="space-y-2">
                                  {filteredUsersByRole.admins.map((userItem) => (
                                    <div key={userItem.user_id} className="flex items-center gap-2 p-2 hover:bg-muted rounded">
                                      <Checkbox
                                        checked={selectedRecipients.includes(userItem.user_id)}
                                        onCheckedChange={() => toggleRecipient(userItem.user_id)}
                                      />
                                      <div className="flex-1 min-w-0">
                                        <div className="font-medium truncate">{userItem.full_name}</div>
                                        <div className="text-xs text-muted-foreground truncate">{userItem.email}</div>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {filteredUsers.length === 0 && !isLoadingUsers && (
                              <div className="text-center text-muted-foreground py-4">
                                {usersError ? (
                                  <div className="space-y-2">
                                    <p className="text-destructive">
                                      {isRTL ? 'حدث خطأ في جلب المستخدمين' : 'Error loading users'}
                                    </p>
                                    <p className="text-xs">
                                      {isRTL ? 'يرجى المحاولة مرة أخرى' : 'Please try again'}
                                    </p>
                                  </div>
                                ) : (
                                  <div>
                                    <p>{isRTL ? 'لا يوجد مستخدمين' : 'No users found'}</p>
                                    {allUsers.length === 0 && (
                                      <p className="text-xs mt-1">
                                        {isRTL ? 'لا يوجد مستخدمين آخرين في النظام' : 'No other users in the system'}
                                      </p>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* Subject */}
                <div>
                  <label className="text-sm font-medium mb-2 block">{texts.subject}</label>
                  <Input
                    value={newMessage.subject}
                    onChange={(e) => setNewMessage(prev => ({ ...prev, subject: e.target.value }))}
                    placeholder={texts.subject}
                  />
                </div>

                {/* Message Content */}
                <div>
                  <label className="text-sm font-medium mb-2 block">{texts.message}</label>
                  <Textarea
                    value={newMessage.content}
                    onChange={(e) => setNewMessage(prev => ({ ...prev, content: e.target.value }))}
                    placeholder={texts.message}
                    rows={5}
                  />
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => {
                    setShowCompose(false);
                    setSelectedRecipients([]);
                    setSendToAll(false);
                    setRecipientSearchQuery('');
                  }}>
                    {texts.cancel}
                  </Button>
                  <Button onClick={handleSend} disabled={sendMessage.isPending} className="gap-2">
                    <Send className="h-4 w-4" />
                    {texts.send}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={texts.search}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="ps-9"
          />
        </div>

        {/* Tabs */}
        <Tabs defaultValue="inbox" className="space-y-4">
          <div className="flex items-center justify-between">
            <TabsList>
              <TabsTrigger value="inbox" className="gap-2">
                <Inbox className="h-4 w-4" />
                {texts.inbox}
                {unreadCount > 0 && (
                  <Badge variant="secondary" className="ms-1">{unreadCount}</Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="sent" className="gap-2">
                <Send className="h-4 w-4" />
                {texts.sent}
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="inbox" className="space-y-3">
            {filteredInbox.length > 0 && (
              <div className="flex justify-end mb-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDeleteAll('inbox')}
                  className="gap-2"
                  disabled={deleteAllMessages.isPending}
                >
                  <Trash2 className="h-4 w-4" />
                  {texts.deleteAll}
                </Button>
              </div>
            )}
            {isLoading ? (
              <Card><CardContent className="p-8 text-center text-muted-foreground">Loading...</CardContent></Card>
            ) : filteredInbox.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-muted-foreground">
                  <Mail className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  {texts.noMessages}
                </CardContent>
              </Card>
            ) : (
              filteredInbox.map((message) => (
                <motion.div
                  key={message.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <Card 
                    className={`cursor-pointer transition-all hover:shadow-md group ${!message.is_read ? 'border-primary bg-primary/5' : ''}`}
                    onClick={() => handleOpenMessage(message)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <div className="p-2 rounded-full bg-primary/10 shrink-0">
                            <User className="h-4 w-4 text-primary" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className={`font-medium truncate ${!message.is_read ? 'text-foreground' : 'text-muted-foreground'}`}>
                                {isRTL && message.sender?.full_name_ar ? message.sender.full_name_ar : (message.sender?.full_name || 'Unknown')}
                              </span>
                              {!message.is_read && (
                                <Badge variant="default" className="text-xs">
                                  {isRTL ? 'جديد' : 'New'}
                                </Badge>
                              )}
                            </div>
                            <p className={`text-sm truncate ${!message.is_read ? 'font-medium' : ''}`}>
                              {message.subject || (isRTL ? 'بدون موضوع' : 'No subject')}
                            </p>
                            <p className="text-sm text-muted-foreground truncate">{message.content}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {formatDate(message.created_at)}
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteMessage(message.id);
                            }}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))
            )}
          </TabsContent>

          <TabsContent value="sent" className="space-y-3">
            {filteredSent.length > 0 && (
              <div className="flex justify-end mb-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleDeleteAll('sent')}
                  className="gap-2"
                  disabled={deleteAllMessages.isPending}
                >
                  <Trash2 className="h-4 w-4" />
                  {texts.deleteAll}
                </Button>
              </div>
            )}
            {filteredSent.length === 0 ? (
              <Card>
                <CardContent className="p-8 text-center text-muted-foreground">
                  <Send className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  {texts.noMessages}
                </CardContent>
              </Card>
            ) : (
              filteredSent.map((message) => (
                <motion.div
                  key={message.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <Card 
                    className="cursor-pointer transition-all hover:shadow-md group"
                    onClick={() => setSelectedMessage(message)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <div className="p-2 rounded-full bg-muted shrink-0">
                            <User className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <span className="font-medium text-muted-foreground">
                              {isRTL ? 'إلى: ' : 'To: '}{isRTL && message.receiver?.full_name_ar ? message.receiver.full_name_ar : (message.receiver?.full_name || 'Unknown')}
                            </span>
                            <p className="text-sm truncate">
                              {message.subject || (isRTL ? 'بدون موضوع' : 'No subject')}
                            </p>
                            <p className="text-sm text-muted-foreground truncate">{message.content}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            {message.is_read ? (
                              <CheckCheck className="h-3 w-3 text-primary" />
                            ) : (
                              <Check className="h-3 w-3" />
                            )}
                            {formatDate(message.created_at)}
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteMessage(message.id);
                            }}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))
            )}
          </TabsContent>
        </Tabs>

        {/* Message Detail Dialog */}
        <Dialog open={!!selectedMessage} onOpenChange={() => setSelectedMessage(null)}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {selectedMessage?.subject || (isRTL ? 'بدون موضوع' : 'No subject')}
              </DialogTitle>
              <DialogDescription>
                {isRTL ? 'تفاصيل الرسالة' : 'Message details'}
              </DialogDescription>
            </DialogHeader>
            {selectedMessage && (
              <div className="space-y-4 mt-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <User className="h-4 w-4" />
                  <span>
                    {texts.from}: {isRTL && selectedMessage.sender?.full_name_ar ? selectedMessage.sender.full_name_ar : (selectedMessage.sender?.full_name || 'Unknown')}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  <span>{formatDate(selectedMessage.created_at)}</span>
                </div>
                <div className="border-t pt-4">
                  <p className="whitespace-pre-wrap">{selectedMessage.content}</p>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        {/* Delete Message Dialog */}
        <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <AlertDialogContent dir={isRTL ? 'rtl' : 'ltr'}>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {isRTL ? 'حذف الرسالة' : 'Delete Message'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {isRTL 
                  ? 'هل أنت متأكد من حذف هذه الرسالة؟ لا يمكن التراجع عن هذا الإجراء.'
                  : 'Are you sure you want to delete this message? This action cannot be undone.'}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className={isRTL ? 'flex-row-reverse' : ''}>
              <AlertDialogCancel>
                {isRTL ? 'إلغاء' : 'Cancel'}
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmDeleteMessage}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={deleteMessage.isPending}
              >
                {isRTL ? 'حذف' : 'Delete'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Delete All Messages Dialog */}
        <AlertDialog open={deleteAllDialogOpen} onOpenChange={setDeleteAllDialogOpen}>
          <AlertDialogContent dir={isRTL ? 'rtl' : 'ltr'}>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {isRTL ? 'حذف جميع الرسائل' : 'Delete All Messages'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {isRTL 
                  ? `هل أنت متأكد من حذف جميع الرسائل ${deleteType === 'inbox' ? 'الواردة' : 'المرسلة'}؟ لا يمكن التراجع عن هذا الإجراء.`
                  : `Are you sure you want to delete all ${deleteType} messages? This action cannot be undone.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className={isRTL ? 'flex-row-reverse' : ''}>
              <AlertDialogCancel>
                {isRTL ? 'إلغاء' : 'Cancel'}
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={confirmDeleteAll}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                disabled={deleteAllMessages.isPending}
              >
                {isRTL ? 'حذف الكل' : 'Delete All'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </MainLayout>
  );
}
