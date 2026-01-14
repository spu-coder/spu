import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { usePushNotifications } from './usePushNotifications';
import { useLanguageStore } from '@/stores/languageStore';

interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  subject: string | null;
  content: string;
  is_read: boolean;
  created_at: string;
  sender?: {
    full_name: string;
    full_name_ar?: string | null;
    email: string;
  };
  receiver?: {
    full_name: string;
    full_name_ar?: string | null;
    email: string;
  };
}

interface SendMessageData {
  receiver_id: string;
  receiver_ids?: string[]; // For multiple recipients
  subject?: string;
  content: string;
}

export interface UserForMessaging {
  user_id: string;
  full_name: string;
  email: string;
  role: 'student' | 'advisor' | 'admin';
}

export const useMessages = () => {
  const { user } = useAuthStore();
  const { language } = useLanguageStore();
  const { notifyImportant, isEnabled } = usePushNotifications();
  const queryClient = useQueryClient();

  // Fetch all messages (sent and received)
  const { data: messages = [], isLoading } = useQuery({
    queryKey: ['messages', user?.id],
    queryFn: async (): Promise<Message[]> => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch sender/receiver profiles
      const userIds = new Set<string>();
      data?.forEach(msg => {
        userIds.add(msg.sender_id);
        userIds.add(msg.receiver_id);
      });

      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name, full_name_ar, email')
        .in('user_id', Array.from(userIds));

      const profileMap = new Map(profiles?.map(p => [p.user_id, p]));

      return (data || []).map(msg => {
        const senderProfile = profileMap.get(msg.sender_id);
        const receiverProfile = profileMap.get(msg.receiver_id);
        
        return {
          ...msg,
          sender: {
            full_name: senderProfile?.full_name || 'Unknown',
            full_name_ar: senderProfile?.full_name_ar || null,
            email: senderProfile?.email || ''
          },
          receiver: {
            full_name: receiverProfile?.full_name || 'Unknown',
            full_name_ar: receiverProfile?.full_name_ar || null,
            email: receiverProfile?.email || ''
          }
        };
      }) as Message[];
    },
    enabled: !!user?.id,
  });

  // Realtime subscription for new messages
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel('messages-realtime')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `receiver_id=eq.${user.id}`
        },
        async (payload) => {
          console.log('New message received:', payload);
          
          // Invalidate queries to refresh data
          queryClient.invalidateQueries({ queryKey: ['messages'] });
          
          // Send push notification for new message
          if (isEnabled && payload.new) {
            const newMessage = payload.new as any;
            
            // Get sender name
            const { data: senderProfile } = await supabase
              .from('profiles')
              .select('full_name')
              .eq('user_id', newMessage.sender_id)
              .single();
            
            const senderName = senderProfile?.full_name || 'Unknown';
            const isAr = language === 'ar';
            
            notifyImportant(
              `📨 رسالة جديدة من ${senderName}`,
              `📨 New message from ${senderName}`,
              newMessage.subject || (isAr ? 'رسالة جديدة' : 'New message'),
              newMessage.subject || 'New message'
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, queryClient, isEnabled, language, notifyImportant]);

  // Send a new message (supports multiple recipients)
  const sendMessage = useMutation({
    mutationFn: async (data: SendMessageData) => {
      if (!user?.id) throw new Error('Not authenticated');

      // Support both single and multiple recipients
      const recipientIds = data.receiver_ids && data.receiver_ids.length > 0 
        ? data.receiver_ids 
        : (data.receiver_id ? [data.receiver_id] : []);

      if (recipientIds.length === 0) {
        throw new Error('No recipients specified');
      }

      // Insert multiple messages for each recipient
      const messagesToInsert = recipientIds.map(receiver_id => ({
        sender_id: user.id,
        receiver_id,
        subject: data.subject || null,
        content: data.content,
      }));

      const { error } = await supabase
        .from('messages')
        .insert(messagesToInsert);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages'] });
    },
  });

  // Mark message as read
  const markAsRead = useMutation({
    mutationFn: async (messageId: string) => {
      const { error } = await supabase
        .from('messages')
        .update({ is_read: true })
        .eq('id', messageId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages'] });
    },
  });

  // Delete a message
  const deleteMessage = useMutation({
    mutationFn: async (messageId: string) => {
      const { error } = await supabase
        .from('messages')
        .delete()
        .eq('id', messageId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages'] });
    },
  });

  // Delete all messages (inbox or sent)
  const deleteAllMessages = useMutation({
    mutationFn: async (type: 'inbox' | 'sent') => {
      if (!user?.id) throw new Error('Not authenticated');

      if (type === 'inbox') {
        const { error } = await supabase
          .from('messages')
          .delete()
          .eq('receiver_id', user.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('messages')
          .delete()
          .eq('sender_id', user.id);

        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages'] });
    },
  });

  // Get advisors list for messaging (deprecated - use allUsers instead)
  const { data: advisors = [] } = useQuery({
    queryKey: ['advisors'],
    queryFn: async () => {
      const { data: advisorRoles } = await supabase
        .from('user_roles')
        .select('user_id')
        .in('role', ['advisor', 'admin']);

      if (!advisorRoles?.length) return [];

      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name, email')
        .in('user_id', advisorRoles.map(r => r.user_id));

      return profiles || [];
    },
  });

  // Get all users for messaging (students, advisors, admins) with roles
  const { data: allUsers = [], isLoading: isLoadingUsers, error: usersError } = useQuery({
    queryKey: ['allUsersForMessaging', user?.id],
    queryFn: async (): Promise<UserForMessaging[]> => {
      if (!user?.id) return [];

      try {
        // Get all profiles
        const { data: profiles, error: profilesError } = await supabase
          .from('profiles')
          .select('user_id, full_name, email')
          .neq('user_id', user.id); // Exclude current user

        if (profilesError) {
          console.error('Error fetching profiles:', profilesError);
          throw profilesError;
        }
        
        if (!profiles || profiles.length === 0) {
          console.log('No profiles found');
          return [];
        }

        // Get all user roles
        const { data: roles, error: rolesError } = await supabase
          .from('user_roles')
          .select('user_id, role');

        if (rolesError) {
          console.error('Error fetching roles:', rolesError);
          throw rolesError;
        }

        // Create a map of user_id to role
        const roleMap = new Map<string, 'student' | 'advisor' | 'admin'>();
        if (roles) {
          roles.forEach(r => {
            roleMap.set(r.user_id, r.role as 'student' | 'advisor' | 'admin');
          });
        }

        // Combine profiles with roles, default to 'student' if no role found
        const usersWithRoles = profiles.map(profile => ({
          user_id: profile.user_id,
          full_name: profile.full_name || profile.email || 'Unknown',
          email: profile.email || '',
          role: roleMap.get(profile.user_id) || 'student',
        }));

        console.log('Loaded users for messaging:', usersWithRoles.length);
        return usersWithRoles;
      } catch (error) {
        console.error('Error in allUsersForMessaging query:', error);
        throw error;
      }
    },
    enabled: !!user?.id,
    retry: 2,
  });

  // Group users by role for easier UI display
  const usersByRole = {
    students: allUsers.filter(u => u.role === 'student'),
    advisors: allUsers.filter(u => u.role === 'advisor'),
    admins: allUsers.filter(u => u.role === 'admin'),
  };

  const inbox = messages.filter(m => m.receiver_id === user?.id);
  const sent = messages.filter(m => m.sender_id === user?.id);
  const unreadCount = inbox.filter(m => !m.is_read).length;

  return {
    messages,
    inbox,
    sent,
    unreadCount,
    advisors, // Deprecated - use allUsers instead
    allUsers,
    usersByRole,
    isLoading: isLoading || isLoadingUsers,
    isLoadingUsers,
    usersError,
    sendMessage,
    markAsRead,
    deleteMessage,
    deleteAllMessages,
  };
};
