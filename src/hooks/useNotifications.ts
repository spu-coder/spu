import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { RealtimePostgresChangesPayload } from '@supabase/supabase-js';

interface Notification {
  id: string;
  user_id: string;
  title: string;
  title_ar: string | null;
  message: string;
  message_ar: string | null;
  type: string;
  is_read: boolean;
  link: string | null;
  created_at: string;
}

interface UnifiedNotification {
  id: string;
  type: 'notification' | 'message';
  title: string;
  title_ar: string | null;
  message: string;
  message_ar: string | null;
  is_read: boolean;
  created_at: string;
  link?: string | null;
  sender?: {
    full_name: string;
    full_name_ar?: string | null;
  };
  messageId?: string; // For messages, to enable deletion
}

export const useNotifications = () => {
  const { user } = useAuthStore();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unifiedNotifications, setUnifiedNotifications] = useState<UnifiedNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch notifications and messages
  const fetchNotifications = async () => {
    if (!user) return;

    try {
      // Fetch notifications
      const { data: notificationsData, error: notificationsError } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (notificationsError) throw notificationsError;

      // Fetch messages
      const { data: messagesData, error: messagesError } = await supabase
        .from('messages')
        .select('*')
        .eq('receiver_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (messagesError) throw messagesError;

      // Fetch sender profiles for messages
      const senderIds = [...new Set((messagesData || []).map(m => m.sender_id))];
      const { data: senderProfiles } = await supabase
        .from('profiles')
        .select('user_id, full_name, full_name_ar')
        .in('user_id', senderIds);

      const senderMap = new Map(senderProfiles?.map(p => [p.user_id, p]) || []);

      setNotifications(notificationsData || []);

      // Combine notifications and messages into unified list
      const unified: UnifiedNotification[] = [];

      // Add notifications
      (notificationsData || []).forEach(notif => {
        unified.push({
          id: notif.id,
          type: 'notification',
          title: notif.title,
          title_ar: notif.title_ar,
          message: notif.message,
          message_ar: notif.message_ar,
          is_read: notif.is_read,
          created_at: notif.created_at,
          link: notif.link,
        });
      });

      // Add messages
      (messagesData || []).forEach(msg => {
        const senderProfile = senderMap.get(msg.sender_id);
        unified.push({
          id: `msg-${msg.id}`,
          type: 'message',
          title: msg.subject || 'New message',
          title_ar: msg.subject || 'رسالة جديدة',
          message: msg.content,
          message_ar: null,
          is_read: msg.is_read,
          created_at: msg.created_at,
          sender: senderProfile ? {
            full_name: senderProfile.full_name || 'Unknown',
            full_name_ar: senderProfile.full_name_ar || null,
          } : undefined,
          messageId: msg.id,
        });
      });

      // Sort by created_at descending
      unified.sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      setUnifiedNotifications(unified);
      setUnreadCount(unified.filter(n => !n.is_read).length);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Mark notification or message as read
  const markAsRead = async (notificationId: string, type?: 'notification' | 'message') => {
    try {
      // If type is not provided, try to determine from ID
      if (!type) {
        type = notificationId.startsWith('msg-') ? 'message' : 'notification';
      }

      if (type === 'message') {
        const messageId = notificationId.replace('msg-', '');
        const { error } = await supabase
          .from('messages')
          .update({ is_read: true })
          .eq('id', messageId);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('notifications')
          .update({ is_read: true })
          .eq('id', notificationId);

        if (error) throw error;

        setNotifications(prev =>
          prev.map(n => (n.id === notificationId ? { ...n, is_read: true } : n))
        );
      }

      // Update unified notifications
      setUnifiedNotifications(prev => {
        const updated = prev.map(n => 
          n.id === notificationId ? { ...n, is_read: true } : n
        );
        const newUnread = updated.filter(n => !n.is_read).length;
        setUnreadCount(newUnread);
        return updated;
      });
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  // Mark all as read
  const markAllAsRead = async () => {
    if (!user) return;

    try {
      // Mark all notifications as read
      const { error: notifError } = await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user.id)
        .eq('is_read', false);

      if (notifError) throw notifError;

      // Mark all messages as read
      const { error: msgError } = await supabase
        .from('messages')
        .update({ is_read: true })
        .eq('receiver_id', user.id)
        .eq('is_read', false);

      if (msgError) throw msgError;

      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnifiedNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };

  // Delete a notification or message
  const deleteNotification = async (id: string, type: 'notification' | 'message') => {
    try {
      if (type === 'message') {
        // Extract message ID from unified ID
        const messageId = id.replace('msg-', '');
        const { error } = await supabase
          .from('messages')
          .delete()
          .eq('id', messageId);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('notifications')
          .delete()
          .eq('id', id);

        if (error) throw error;
      }

      // Update local state and recalculate unread count
      setUnifiedNotifications(prev => {
        const filtered = prev.filter(n => n.id !== id);
        const newUnread = filtered.filter(n => !n.is_read).length;
        setUnreadCount(newUnread);
        return filtered;
      });
      
      if (type === 'notification') {
        setNotifications(prev => prev.filter(n => n.id !== id));
      }
    } catch (error) {
      console.error('Error deleting notification:', error);
      throw error;
    }
  };

  // Delete all notifications and messages
  const deleteAll = async () => {
    if (!user) return;

    try {
      // Delete all notifications
      const { error: notifError } = await supabase
        .from('notifications')
        .delete()
        .eq('user_id', user.id);

      if (notifError) throw notifError;

      // Delete all received messages
      const { error: msgError } = await supabase
        .from('messages')
        .delete()
        .eq('receiver_id', user.id);

      if (msgError) throw msgError;

      setNotifications([]);
      setUnifiedNotifications([]);
      setUnreadCount(0);
    } catch (error) {
      console.error('Error deleting all notifications:', error);
      throw error;
    }
  };

  // Subscribe to realtime updates
  useEffect(() => {
    if (!user) return;

    fetchNotifications();

    const channel = supabase
      .channel('notifications-changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`,
        },
        async (payload: RealtimePostgresChangesPayload<Notification>) => {
          const newNotification = payload.new as Notification;
          setNotifications(prev => [newNotification, ...prev]);
          
          // Add to unified notifications
          setUnifiedNotifications(prev => [{
            id: newNotification.id,
            type: 'notification',
            title: newNotification.title,
            title_ar: newNotification.title_ar,
            message: newNotification.message,
            message_ar: newNotification.message_ar,
            is_read: newNotification.is_read,
            created_at: newNotification.created_at,
            link: newNotification.link,
          }, ...prev].sort((a, b) => 
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          ));
          
          setUnreadCount(prev => prev + 1);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${user.id}`,
        },
        async (payload) => {
          const newMessage = payload.new as any;
          
          // Fetch sender profile
          const { data: senderProfile } = await supabase
            .from('profiles')
            .select('user_id, full_name, full_name_ar')
            .eq('user_id', newMessage.sender_id)
            .single();
          
          const sender = senderProfile ? {
            full_name: senderProfile.full_name || 'Unknown',
            full_name_ar: senderProfile.full_name_ar || null,
          } : undefined;
          
          // Add to unified notifications
          setUnifiedNotifications(prev => [{
            id: `msg-${newMessage.id}`,
            type: 'message',
            title: newMessage.subject || 'New message',
            title_ar: newMessage.subject || 'رسالة جديدة',
            message: newMessage.content,
            message_ar: null,
            is_read: newMessage.is_read,
            created_at: newMessage.created_at,
            sender,
            messageId: newMessage.id,
          }, ...prev].sort((a, b) => 
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          ));
          
          if (!newMessage.is_read) {
            setUnreadCount(prev => prev + 1);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  return {
    notifications,
    unifiedNotifications,
    unreadCount,
    isLoading,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    deleteAll,
    refetch: fetchNotifications,
  };
};
