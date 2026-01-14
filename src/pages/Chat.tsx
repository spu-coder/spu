import { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X, Plus, Trash2, Search, Menu, Brain, StopCircle, ChevronLeft, ChevronRight, Settings, GraduationCap, FileText, Target, Clock, Trophy, FolderGit2, Award } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { AnimatedBackground } from '@/components/ui/animated-background';
import { MainLayout } from '@/components/layout/MainLayout';
import { ChatMessage } from '@/components/chat/ChatMessage';
import { ChatInput } from '@/components/chat/ChatInput';
import { SuggestedQuestions } from '@/components/chat/SuggestedQuestions';
import { TypingIndicator } from '@/components/chat/TypingIndicator';
import { useAgenticChat } from '@/hooks/api/useAgenticChat';
import { useLanguageStore } from '@/stores/languageStore';
import { useAuthStore } from '@/stores/authStore';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAppSettings } from '@/hooks/useAppSettings';
import { useLearningStyleResults } from '@/hooks/useLearningStyleResults';
import { useAcademicRecord } from '@/hooks/useAcademicRecord';
import { cn } from '@/lib/utils';

interface Conversation {
  id: string;
  title: string;
  updated_at: string;
}

export default function Chat() {
  const { t: translate, i18n } = useTranslation();
  const { language } = useLanguageStore();
  const { user } = useAuthStore();
  const { toast } = useToast();
  const { settings, chatName, chatNameAr } = useAppSettings();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const savedMessageIdsRef = useRef<Set<string>>(new Set());
  const lastQueryRef = useRef<string | null>(null);
  const isRTL = language === 'ar';
  
  // Chat logo settings
  const chatLogoUrl = settings?.chat_logo_url || settings?.logo_url;
  const chatLogoBg = settings?.chat_logo_bg || 'hsl(var(--secondary))';
  const chatLogoTransparent = settings?.chat_logo_transparent === 'true';
  const chatLogoSize = Number(settings?.chat_logo_size || '40');
  const chatLogoAnimation = settings?.chat_logo_animation || 'pulse';
  
  const [showSidebar, setShowSidebar] = useState(true);
  const [showConversations, setShowConversations] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [filteredConversations, setFilteredConversations] = useState<Conversation[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [chatMode] = useState<'agentic' | 'rag' | 'simple'>('agentic');
  const [serviceStatus, setServiceStatus] = useState<{
    cacheHit?: boolean;
    memoryCount?: number;
    vectorResults?: number;
  }>({});
  const isSendingRef = useRef(false);
  
  // Advanced features settings - Load from localStorage with fallback to true
  const [showAdvancedSettings, setShowAdvancedSettings] = useState(false);
  const [includeLearningStyle, setIncludeLearningStyle] = useState(() => {
    const saved = localStorage.getItem('chat-include-learning-style');
    return saved !== null ? saved === 'true' : true;
  });
  const [includeAcademicRecords, setIncludeAcademicRecords] = useState(() => {
    const saved = localStorage.getItem('chat-include-academic-records');
    return saved !== null ? saved === 'true' : true;
  });
  const [includeCareerGoals, setIncludeCareerGoals] = useState(() => {
    const saved = localStorage.getItem('chat-include-career-goals');
    return saved !== null ? saved === 'true' : false;
  });
  const [includeStudyPreferences, setIncludeStudyPreferences] = useState(() => {
    const saved = localStorage.getItem('chat-include-study-preferences');
    return saved !== null ? saved === 'true' : false;
  });
  const [includeAchievements, setIncludeAchievements] = useState(() => {
    const saved = localStorage.getItem('chat-include-achievements');
    return saved !== null ? saved === 'true' : false;
  });
  const [includeTalentLedger, setIncludeTalentLedger] = useState(() => {
    const saved = localStorage.getItem('chat-include-talent-ledger');
    return saved !== null ? saved === 'true' : false;
  });
  
  // Save preferences to localStorage when they change
  useEffect(() => {
    localStorage.setItem('chat-include-learning-style', String(includeLearningStyle));
  }, [includeLearningStyle]);
  
  useEffect(() => {
    localStorage.setItem('chat-include-academic-records', String(includeAcademicRecords));
  }, [includeAcademicRecords]);

  useEffect(() => {
    localStorage.setItem('chat-include-career-goals', String(includeCareerGoals));
  }, [includeCareerGoals]);

  useEffect(() => {
    localStorage.setItem('chat-include-study-preferences', String(includeStudyPreferences));
  }, [includeStudyPreferences]);

  useEffect(() => {
    localStorage.setItem('chat-include-achievements', String(includeAchievements));
  }, [includeAchievements]);

  useEffect(() => {
    localStorage.setItem('chat-include-talent-ledger', String(includeTalentLedger));
  }, [includeTalentLedger]);
  
  const { 
    messages, 
    isLoading, 
    isStreaming,
    currentThought,
    toolResults,
    sendMessage, 
    stopGeneration,
    clearMessages, 
    setInitialMessages 
  } = useAgenticChat();

  // Get learning style results to include in student context
  const { latestResult: learningStyleResult } = useLearningStyleResults();
  
  // Get academic records for context - DON'T destructure to avoid closure issues
  const academicData = useAcademicRecord();
  
  // Debug academic data only when actual values change (to avoid excessive logging)
  const prevSummaryRef = useRef<typeof academicData.summary>(null);
  const prevRecordsCountRef = useRef<number>(0);
  const prevIsLoadingRef = useRef<boolean>(true);
  
  useEffect(() => {
    const recordsCount = academicData.records?.length || 0;
    const hasSummary = !!academicData.summary;
    const prevHasSummary = !!prevSummaryRef.current;
    const summaryChanged = hasSummary !== prevHasSummary || 
      (academicData.summary && prevSummaryRef.current && 
       (academicData.summary.cumulativeGPA !== prevSummaryRef.current.cumulativeGPA ||
        academicData.summary.totalCompletedHours !== prevSummaryRef.current.totalCompletedHours));
    const recordsCountChanged = recordsCount !== prevRecordsCountRef.current;
    const loadingFinished = prevIsLoadingRef.current && !academicData.isLoading;
    
    // Only log when there's an actual change (not on every render)
    if (summaryChanged || (recordsCountChanged && recordsCount > 0) || loadingFinished) {
      if (academicData.summary) {
        console.log('✅ [Chat] Summary exists:', {
          gpa: academicData.summary.cumulativeGPA,
          credits: academicData.summary.totalCompletedHours,
          passed: academicData.summary.passedCourses,
          failed: academicData.summary.failedCourses,
          remaining: academicData.summary.remainingHours,
          progress: academicData.summary.progressPercentage,
        });
      } else if (recordsCount > 0 && !academicData.isLoading) {
        console.log('⚠️ [Chat] Records exist but summary is NULL - records length:', recordsCount);
      } else if (!academicData.isLoading && recordsCount === 0) {
        console.log('ℹ️ [Chat] No academic records found');
      }
      
      prevSummaryRef.current = academicData.summary;
      prevRecordsCountRef.current = recordsCount;
      prevIsLoadingRef.current = academicData.isLoading;
    }
  }, [academicData.summary, academicData.records?.length, academicData.isLoading]);

  useEffect(() => {
    i18n.changeLanguage(language);
  }, [language, i18n]);

  // Filter conversations based on search
  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredConversations(conversations);
    } else {
      const filtered = conversations.filter(conv =>
        conv.title?.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredConversations(filtered);
    }
  }, [searchQuery, conversations]);

  // Scroll to bottom when messages change
  const scrollToBottom = useCallback((smooth = true) => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTo({
        top: messagesContainerRef.current.scrollHeight,
        behavior: smooth ? 'smooth' : 'auto',
      });
    } else if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
    }
  }, []);

  useEffect(() => {
    if (messages && messages.length > 0) {
      scrollToBottom(true);
    }
  }, [messages, scrollToBottom]);

  useEffect(() => {
    if (isStreaming) {
      scrollToBottom(true);
    }
  }, [isStreaming, scrollToBottom]);

  // Load conversations
  useEffect(() => {
    if (!user) return;
    
    const loadConversations = async () => {
      const { data, error } = await supabase
        .from('chat_conversations')
        .select('*')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false });
      
      if (error) {
        console.error('Error loading conversations:', error);
        return;
      }
      
      setConversations(data || []);
    };
    
    loadConversations();
    
    // Set up polling for real-time conversation updates
    const pollInterval = setInterval(() => {
      loadConversations();
    }, 10000);

    const handleFocus = () => {
      loadConversations();
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      clearInterval(pollInterval);
      window.removeEventListener('focus', handleFocus);
    };
  }, [user]);

  // Save messages to database when they change - with better error handling
  // Create a hash of message contents to detect changes even when length stays the same
  const messagesContentHash = messages.map(m => 
    `${m.id || ''}:${m.content?.length || 0}:${m.content?.substring(0, 100) || ''}`
  ).join('|');

  useEffect(() => {
    if (!currentConversationId || !messages.length) {
      savedMessageIdsRef.current.clear();
      return;
    }

    let isMounted = true;
    let timeoutId: NodeJS.Timeout;

    const saveMessagesToDB = async () => {
      if (!isMounted) return;
      
      try {
        for (const msg of messages) {
          if (msg.role === 'system' || !msg.content?.trim()) continue;
          
          // Use message ID for tracking (more reliable than content which changes during streaming)
          const messageKey = msg.id || `${msg.content.substring(0, 50)}-${msg.role}`;
          
          // Check if message already exists by ID (if UUID) or by content+role
          let existing: any[] = [];
          if (msg.id && msg.id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
            // If msg.id is a UUID, check by ID
            // Don't select metadata if column doesn't exist
            const { data, error: checkError } = await supabase
              .from('chat_messages')
              .select('id, content')
              .eq('id', msg.id)
              .eq('conversation_id', currentConversationId)
              .limit(1);
            
            if (checkError) {
              // If metadata column doesn't exist, ignore the error and continue
              if (checkError.code === '42703' && checkError.message?.includes('metadata')) {
                console.debug('Metadata column not found, continuing without it');
                // Retry without metadata
                const { data: retryData, error: retryError } = await supabase
                  .from('chat_messages')
                  .select('id, content')
                  .eq('id', msg.id)
                  .eq('conversation_id', currentConversationId)
                  .limit(1);
                
                if (retryError) {
                  console.error('Error checking message by ID:', retryError);
                  continue;
                }
                existing = retryData || [];
              } else {
                console.error('Error checking message by ID:', checkError);
                continue;
              }
            } else {
              existing = data || [];
            }
          } else {
            // Otherwise check by content and role (for messages without UUID)
            // Don't select metadata if column doesn't exist
            const { data, error: checkError } = await supabase
              .from('chat_messages')
              .select('id, content')
              .eq('conversation_id', currentConversationId)
              .eq('role', msg.role)
              .eq('content', msg.content)
              .limit(1);
            
            if (checkError) {
              // If metadata column doesn't exist, try without it
              if (checkError.code === '42703' && checkError.message?.includes('metadata')) {
                // Column doesn't exist, continue without metadata
                console.debug('Metadata column not found, continuing without it');
              } else {
                console.error('Error checking message by content:', checkError);
              }
              continue;
            }
            existing = data || [];
          }
          
          // Prepare metadata with additional message data
          const metadata: Record<string, any> = {};
          if (msg.sources && msg.sources.length > 0) {
            metadata.sources = msg.sources;
          }
          if (msg.toolCalls && msg.toolCalls.length > 0) {
            metadata.toolCalls = msg.toolCalls;
          }
          if (msg.thinking) {
            metadata.thinking = msg.thinking;
          }

          if (existing.length === 0) {
            // Skip if already marked as saved (prevent duplicate inserts)
            if (savedMessageIdsRef.current.has(messageKey)) {
              continue;
            }

            // Insert new message
            const messageData: any = {
              conversation_id: currentConversationId,
              role: msg.role,
              content: msg.content,
            };

            // Use msg.id if it's a valid UUID, otherwise let database generate one
            if (msg.id && msg.id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
              messageData.id = msg.id;
            }

            if (Object.keys(metadata).length > 0) {
              messageData.metadata = metadata;
            }

            const { error } = await supabase.from('chat_messages').insert(messageData);

            if (error) {
              // Handle duplicate key error - try to update instead
              if (error.code === '23505' || error.message?.includes('duplicate key')) {
                // Message already exists, try to update it
                if (msg.id && msg.id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
                  const updateData: any = {
                    content: msg.content,
                  };
                  if (Object.keys(metadata).length > 0) {
                    updateData.metadata = metadata;
                  }
                  
                  const { error: updateError } = await supabase
                    .from('chat_messages')
                    .update(updateData)
                    .eq('id', msg.id)
                    .eq('conversation_id', currentConversationId);
                  
                  if (updateError) {
                    // If metadata column doesn't exist, retry without it
                    if (updateError.code === '42703' && updateError.message?.includes('metadata')) {
                      const { metadata: _, ...updateDataWithoutMetadata } = updateData;
                      await supabase
                        .from('chat_messages')
                        .update(updateDataWithoutMetadata)
                        .eq('id', msg.id)
                        .eq('conversation_id', currentConversationId);
                    } else {
                      console.error('Error updating message after duplicate key error:', updateError);
                    }
                  }
                }
                // Mark as saved even if it was a duplicate (message exists in DB)
                savedMessageIdsRef.current.add(messageKey);
              } else {
                console.error('Error saving message:', error);
              }
              continue;
            }

            // Mark as saved
            savedMessageIdsRef.current.add(messageKey);

            // Update conversation title if user message
            if (msg.role === 'user') {
              const title = msg.content.slice(0, 50) + (msg.content.length > 50 ? '...' : '');
              await supabase
                .from('chat_conversations')
                .update({ title, updated_at: new Date().toISOString() })
                .eq('id', currentConversationId);
              
              // Check for achievements after sending a chat message
              try {
                // Get student_id first
                const { data: studentData } = await supabase
                  .from('students')
                  .select('id')
                  .eq('user_id', user?.id)
                  .single();
                
                if (studentData?.id) {
                  await supabase.functions.invoke('check-achievements', {
                    body: { 
                      student_id: studentData.id,
                      trigger_event: 'chat' 
                    },
                  });
                }
              } catch (error) {
                // Silently fail - achievements check is not critical
                console.debug('Achievements check failed:', error);
              }
            }
          } else {
            // Update existing message (important for streaming messages that change)
            const existingMsg = existing[0];
            // Don't check metadata if column doesn't exist
            const needsUpdate = 
              existingMsg.content !== msg.content ||
              (Object.keys(metadata).length > 0 && JSON.stringify(existingMsg.metadata || {}) !== JSON.stringify(metadata));

            if (needsUpdate) {
              const updateData: any = {
                content: msg.content,
              };

              // Only try to update metadata if column exists
              if (Object.keys(metadata).length > 0) {
                updateData.metadata = metadata;
              }

              const { error: updateError } = await supabase
                .from('chat_messages')
                .update(updateData)
                .eq('id', existingMsg.id);

              if (updateError) {
                // If metadata column doesn't exist, retry without it
                if (updateError.code === '42703' && updateError.message?.includes('metadata')) {
                  const { metadata: _, ...updateDataWithoutMetadata } = updateData;
                  const { error: retryError } = await supabase
                    .from('chat_messages')
                    .update(updateDataWithoutMetadata)
                    .eq('id', existingMsg.id);
                  
                  if (retryError) {
                    console.error('Error updating message (retry without metadata):', retryError);
                    continue;
                  }
                } else {
                  console.error('Error updating message:', updateError);
                  continue;
                }
              }
            }

            // Mark as saved
            savedMessageIdsRef.current.add(messageKey);
          }
        }
        console.log(`✅ [Chat] Saved ${messages.length} messages to database`);
      } catch (error) {
        console.error('Error in saveMessagesToDB:', error);
      }
    };

    // If streaming is active, use longer debounce (saves during streaming)
    // If streaming just finished, save immediately
    const debounceTime = isStreaming ? 3000 : 500;

    // Clear existing timeout
    if (timeoutId) clearTimeout(timeoutId);

    // Debounce to avoid saving too frequently
    timeoutId = setTimeout(() => {
      saveMessagesToDB();
    }, debounceTime);

    return () => {
      isMounted = false;
      if (timeoutId) clearTimeout(timeoutId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages.length, messagesContentHash, currentConversationId, isStreaming]); // Monitor content changes and streaming status

  // Additional effect: Save immediately when streaming ends to ensure final content is saved
  useEffect(() => {
    if (!currentConversationId || !messages.length) return;
    
    // If streaming just ended (was true, now false), save immediately
    if (!isStreaming && messages.length > 0) {
      const saveFinalMessages = async () => {
        try {
          for (const msg of messages) {
            if (msg.role === 'system' || !msg.content?.trim()) continue;
            
            // Only update assistant messages that might have been streaming
            if (msg.role === 'assistant') {
              let existing: any[] = [];
              if (msg.id && msg.id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
                const { data } = await supabase
                  .from('chat_messages')
                  .select('id, content')
                  .eq('id', msg.id)
                  .eq('conversation_id', currentConversationId)
                  .limit(1);
                existing = data || [];
              }
              
              if (existing.length > 0) {
                const existingMsg = existing[0];
                // Update if content is different (final version might be longer)
                if (existingMsg.content !== msg.content) {
                  const updateData: any = { content: msg.content };
                  
                  // Add metadata if available
                  const metadata: Record<string, any> = {};
                  if (msg.sources && msg.sources.length > 0) {
                    metadata.sources = msg.sources;
                  }
                  if (msg.toolCalls && msg.toolCalls.length > 0) {
                    metadata.toolCalls = msg.toolCalls;
                  }
                  if (Object.keys(metadata).length > 0) {
                    updateData.metadata = metadata;
                  }
                  
                  const { error } = await supabase
                    .from('chat_messages')
                    .update(updateData)
                    .eq('id', existingMsg.id);
                  
                  if (!error) {
                    console.log(`✅ [Chat] Final save: Updated message ${msg.id} with ${msg.content.length} characters`);
                  } else {
                    // Try without metadata if error
                    if (error.code === '42703' && error.message?.includes('metadata')) {
                      const { metadata: _, ...updateDataWithoutMetadata } = updateData;
                      await supabase
                        .from('chat_messages')
                        .update(updateDataWithoutMetadata)
                        .eq('id', existingMsg.id);
                    }
                  }
                }
              } else {
                // Insert if doesn't exist
                const messageData: any = {
                  conversation_id: currentConversationId,
                  role: msg.role,
                  content: msg.content,
                };
                
                if (msg.id && msg.id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
                  messageData.id = msg.id;
                }
                
                const metadata: Record<string, any> = {};
                if (msg.sources && msg.sources.length > 0) {
                  metadata.sources = msg.sources;
                }
                if (msg.toolCalls && msg.toolCalls.length > 0) {
                  metadata.toolCalls = msg.toolCalls;
                }
                if (Object.keys(metadata).length > 0) {
                  messageData.metadata = metadata;
                }
                
                const { error: insertError } = await supabase.from('chat_messages').insert(messageData);
                
                if (insertError) {
                  // Handle duplicate key error - try to update instead
                  if (insertError.code === '23505' || insertError.message?.includes('duplicate key')) {
                    if (msg.id && msg.id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
                      const updateData: any = { content: msg.content };
                      if (Object.keys(metadata).length > 0) {
                        updateData.metadata = metadata;
                      }
                      await supabase
                        .from('chat_messages')
                        .update(updateData)
                        .eq('id', msg.id)
                        .eq('conversation_id', currentConversationId);
                      console.log(`✅ [Chat] Final save: Updated message ${msg.id} (was duplicate)`);
                    }
                  } else {
                    console.error('Error inserting message in final save:', insertError);
                  }
                } else {
                  console.log(`✅ [Chat] Final save: Inserted message ${msg.id} with ${msg.content.length} characters`);
                }
              }
            }
          }
          console.log(`✅ [Chat] Final save completed after streaming ended`);
        } catch (error) {
          console.error('Error in final save after streaming:', error);
        }
      };
      
      // Save after a short delay to ensure all state updates are complete
      const timeoutId = setTimeout(saveFinalMessages, 1000);
      return () => clearTimeout(timeoutId);
    }
  }, [isStreaming, currentConversationId, messages]);

  // Save messages when page is about to unload (beforeunload)
  useEffect(() => {
    if (!currentConversationId || !messages.length) return;

    const handleBeforeUnload = async (e: BeforeUnloadEvent) => {
      // Use sendBeacon for reliable sending even if page is closing
      // But we'll also try a synchronous save for critical messages
      try {
        // Save all messages synchronously using navigator.sendBeacon as fallback
        const messagesToSave = messages.filter(m => 
          m.role !== 'system' && m.content?.trim()
        );

        if (messagesToSave.length > 0) {
          // Try to save using fetch with keepalive flag (works better than sendBeacon for Supabase)
          const savePromises = messagesToSave.map(async (msg) => {
            try {
              if (msg.id && msg.id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
                // Check if exists
                const { data } = await supabase
                  .from('chat_messages')
                  .select('id, content')
                  .eq('id', msg.id)
                  .eq('conversation_id', currentConversationId)
                  .limit(1);

                if (data && data.length > 0) {
                  // Update if content is different
                  if (data[0].content !== msg.content) {
                    await supabase
                      .from('chat_messages')
                      .update({ content: msg.content })
                      .eq('id', msg.id);
                  }
                } else {
                  // Insert if doesn't exist
                  const messageData: any = {
                    conversation_id: currentConversationId,
                    role: msg.role,
                    content: msg.content,
                    id: msg.id,
                  };
                  const { error: insertError } = await supabase.from('chat_messages').insert(messageData);
                  
                  // Handle duplicate key error - try to update instead
                  if (insertError && (insertError.code === '23505' || insertError.message?.includes('duplicate key'))) {
                    await supabase
                      .from('chat_messages')
                      .update({ content: msg.content })
                      .eq('id', msg.id)
                      .eq('conversation_id', currentConversationId);
                  }
                }
              }
            } catch (err) {
              console.error('Error saving message on beforeunload:', err);
            }
          });

          // Wait for all saves with a timeout
          await Promise.race([
            Promise.all(savePromises),
            new Promise(resolve => setTimeout(resolve, 2000)), // 2 second timeout
          ]);
        }
      } catch (error) {
        console.error('Error in beforeunload save:', error);
      }
    };

    // Also handle visibility change (when tab becomes hidden)
    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'hidden' && messages.length > 0) {
        // Similar save logic but less urgent
        const messagesToSave = messages.filter(m => 
          m.role !== 'assistant' && m.content?.trim() && 
          !savedMessageIdsRef.current.has(m.id || `${m.content.substring(0, 50)}-${m.role}`)
        );

        if (messagesToSave.length > 0) {
          // Save in background
          messagesToSave.forEach(async (msg) => {
            try {
              if (msg.id && msg.id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
                const { data } = await supabase
                  .from('chat_messages')
                  .select('id')
                  .eq('id', msg.id)
                  .limit(1);

                if (!data || data.length === 0) {
                  const { error: insertError } = await supabase.from('chat_messages').insert({
                    conversation_id: currentConversationId,
                    role: msg.role,
                    content: msg.content,
                    id: msg.id,
                  });
                  
                  // Handle duplicate key error silently (message already exists)
                  if (insertError && (insertError.code === '23505' || insertError.message?.includes('duplicate key'))) {
                    // Message already exists, no need to do anything
                  }
                }
              }
            } catch (err) {
              // Silent fail on visibility change
            }
          });
        }
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [currentConversationId, messages]);

  // Save message to database
  const saveMessage = async (
    conversationId: string,
    role: 'user' | 'assistant',
    content: string,
    metadata?: { sources?: any[]; toolCalls?: any[]; thinking?: string }
  ) => {
    const messageData: any = {
      conversation_id: conversationId,
      role,
      content,
    };

    // Add metadata if provided
    if (metadata && Object.keys(metadata).length > 0) {
      messageData.metadata = metadata;
    }

    const { error } = await supabase.from('chat_messages').insert(messageData);

    if (error) {
      // Handle duplicate key error - try to update instead
      if (error.code === '23505' || error.message?.includes('duplicate key')) {
        // Message already exists, try to update it if we have an ID
        if (messageData.id) {
          const updateData: any = { content };
          if (metadata && Object.keys(metadata).length > 0) {
            updateData.metadata = metadata;
          }
          const { error: updateError } = await supabase
            .from('chat_messages')
            .update(updateData)
            .eq('id', messageData.id)
            .eq('conversation_id', conversationId);
          
          if (updateError) {
            console.error('Error updating message after duplicate key error:', updateError);
            return;
          }
          // Successfully updated
          return;
        }
        // No ID, can't update - message already exists, consider it success
        return;
      }
      
      // Handle metadata column not found error gracefully
      if (error.code === 'PGRST204' && error.message?.includes('metadata')) {
        // Remove metadata and retry without it
        const { metadata: _metadata, ...messageDataWithoutMetadata } = messageData;
        const { error: retryError } = await supabase
          .from('chat_messages')
          .insert(messageDataWithoutMetadata);
        
        if (retryError) {
          // Check if it's a duplicate key error
          if (retryError.code === '23505' || retryError.message?.includes('duplicate key')) {
            // Message already exists, consider it success
            return;
          }
          console.error('Error saving message (retry without metadata):', retryError);
          return;
        }
        // Successfully saved without metadata
        console.debug('Message saved without metadata (column not available)');
      } else {
        console.error('Error saving message:', error);
        return;
      }
    }

    if (role === 'user') {
      const title = content.slice(0, 50) + (content.length > 50 ? '...' : '');
      await supabase
        .from('chat_conversations')
        .update({ title, updated_at: new Date().toISOString() })
        .eq('id', conversationId);
      
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId ? { ...c, title, updated_at: new Date().toISOString() } : c
        ).sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
      );
    }
  };

  // Enhanced send with all services
  const handleSend = useCallback(async (input: string) => {
    if (!user || !input.trim() || isLoading || isStreaming || isSendingRef.current) {
      return;
    }

    // Don't block - data will be sent when ready (even if null initially)
    // Data should always load automatically without blocking user

    // Prevent multiple sends
    isSendingRef.current = true;

    try {
      let convId = currentConversationId;
      setServiceStatus({});

      if (!convId) {
        const { data, error } = await supabase
          .from('chat_conversations')
          .insert({ user_id: user.id })
          .select()
          .single();
        
        if (error) {
          toast({
            variant: 'destructive',
            title: translate('common.error'),
            description: translate('chat.createError'),
          });
          return;
        }
        
        convId = data.id;
        setCurrentConversationId(convId);
        setConversations((prev) => [data, ...prev]);
      }

      // Build student context based on user preferences
      const studentContext: any = {};
      
      // Add learning style information if enabled and available
      if (includeLearningStyle && learningStyleResult) {
        const total = learningStyleResult.visual_score + 
                     learningStyleResult.auditory_score + 
                     learningStyleResult.reading_score + 
                     learningStyleResult.kinesthetic_score;
        
        if (total > 0) {
          studentContext.learning_style = {
            dominant: learningStyleResult.dominant_style,
            visual_percentage: Math.round((learningStyleResult.visual_score / total) * 100),
            auditory_percentage: Math.round((learningStyleResult.auditory_score / total) * 100),
            reading_percentage: Math.round((learningStyleResult.reading_score / total) * 100),
            kinesthetic_percentage: Math.round((learningStyleResult.kinesthetic_score / total) * 100),
          };
        }
      }

      // 🚨 CRITICAL FIX: MANDATORY - Always use the EXACT data from Analytics page (useAcademicRecord hook)
      // This ensures Chat uses the same calculated values as Analytics page (GPA: 2.70, Hours: 164)
      // ⚠️ DATA IS ALWAYS SENT IF AVAILABLE - NOT CONDITIONAL ON includeAcademicRecords
      const currentSummary = academicData.summary;
      const currentStudentId = academicData.studentId;
      const currentDepartment = academicData.department;
      const currentYearLevel = academicData.yearLevel;
      const hasRecords = academicData.hasAcademicRecord;
      
      // Log current state for debugging
      console.log('🔍 [Chat] Academic data state check:', {
        hasSummary: !!currentSummary,
        hasStudentId: !!currentStudentId,
        hasAcademicRecord: hasRecords,
        isLoading: academicData.isLoading,
        summaryGPA: currentSummary?.cumulativeGPA,
        summaryCredits: currentSummary?.totalCompletedHours,
        summaryPassed: currentSummary?.passedCourses,
      });
      
      // ✅ MANDATORY & UNCONDITIONAL: Always include academic records if available
      // This is the Single Source of Truth - same as Analytics page
      // DO NOT check includeAcademicRecords - data MUST be sent if available for accuracy
      if (currentSummary && hasRecords) {
        // 🎯 EXACT SAME DATA AS ANALYTICS PAGE - NO CALCULATIONS, NO GUESSES
        // Ensure all values are properly set (even if 0 - it's still valid data from Analytics!)
        studentContext.gpa = typeof currentSummary.cumulativeGPA === 'number' 
          ? currentSummary.cumulativeGPA 
          : null; // ✅ Official GPA from Analytics calculation (2.70)
        studentContext.credits_completed = typeof currentSummary.totalCompletedHours === 'number'
          ? currentSummary.totalCompletedHours
          : null; // ✅ Official hours from Analytics calculation (164)
        studentContext.student_id = currentStudentId || null;
        studentContext.department = currentSummary.major || currentSummary.college || currentDepartment || null;
        studentContext.major = currentSummary.major || null;
        studentContext.college = currentSummary.college || null;
        studentContext.year_level = currentYearLevel || 1;
        studentContext.required_hours = currentSummary.requiredHours || 180; // Default to 2025/2026 plan
        studentContext.remaining_hours = typeof currentSummary.remainingHours === 'number'
          ? currentSummary.remainingHours
          : null;
        studentContext.passed_courses = typeof currentSummary.passedCourses === 'number'
          ? currentSummary.passedCourses
          : null; // ✅ Official count from Analytics (57)
        studentContext.failed_courses = typeof currentSummary.failedCourses === 'number'
          ? currentSummary.failedCourses
          : null;
        studentContext.progress_percentage = typeof currentSummary.progressPercentage === 'number'
          ? currentSummary.progressPercentage
          : null;
        studentContext.is_graduation_eligible = typeof currentSummary.isGraduationEligible === 'boolean'
          ? currentSummary.isGraduationEligible
          : null;
        
        // ✅ إضافة بيانات الفصول الدراسية (semesters) للتفاصيل الكاملة
        if (currentSummary.semesters && currentSummary.semesters.length > 0) {
          studentContext.semesters = currentSummary.semesters.map(sem => ({
            academic_year: sem.academic_year,
            semester: sem.semester,
            semester_gpa: sem.semesterGPA,
            semester_credits: sem.semesterCredits,
            earned_credits: sem.earnedCredits,
            courses_count: sem.courses.length,
            courses: sem.courses.map(c => ({
              code: c.course_code,
              name: c.course_name,
              credits: c.credits,
              final_grade: c.final_grade,
              letter_grade: c.letter_grade,
              passed: c.isPassed,
              failed: c.isFailed,
              is_equivalent: c.isEquivalent || c.isExcludedFromGPA, // معادلة (P grade)
              is_withdrawn: c.isWithdrawn, // مسحوب (W grade)
            })),
          }));
        }
        
        console.log('✅ [Chat] MANDATORY: Sending EXACT Analytics data (Single Source of Truth):', {
          gpa: studentContext.gpa,
          credits: studentContext.credits_completed,
          passed: studentContext.passed_courses,
          failed: studentContext.failed_courses,
          student_id: studentContext.student_id,
          required_hours: studentContext.required_hours,
          remaining_hours: studentContext.remaining_hours,
        });
      } else {
        // Only log if data loading is complete (not still loading)
        if (!academicData.isLoading) {
          // Minimal fallback - only if no summary but studentId exists
          if (currentStudentId) {
            studentContext.student_id = currentStudentId;
            if (currentDepartment) studentContext.department = currentDepartment;
            if (currentYearLevel) studentContext.year_level = currentYearLevel;
            console.log('⚠️ [Chat] Summary not available, using minimal data:', { currentStudentId });
          } else {
            // Only show warning in development mode - this is expected if user hasn't linked their student ID
            if (import.meta.env.DEV) {
              console.debug('ℹ️ [Chat] No academic data available - user may need to link student ID in profile');
            }
          }
        }
        // Don't log anything if data is still loading
      }

      // Add career goals and skills if enabled
      if (includeCareerGoals && user?.id) {
        try {
          // Get student ID
          const { data: student } = await supabase
            .from('students')
            .select('id')
            .eq('user_id', user.id)
            .maybeSingle();

          if (student?.id) {
            // Get student skills
            const { data: skills } = await supabase
              .from('student_skills')
              .select('*, skills(*)')
              .eq('student_id', student.id);

            if (skills && skills.length > 0) {
              studentContext.skills = skills.map((item: any) => ({
                name: item.skills?.name || item.skills?.name_ar,
                proficiency: item.proficiency_level,
                source: item.source,
              }));
            }

            // Get tracked career paths
            const { data: careerPaths } = await supabase
              .from('student_career_progress')
              .select('*, career_paths(*)')
              .eq('student_id', student.id)
              .eq('is_active', true);

            if (careerPaths && careerPaths.length > 0) {
              studentContext.career_paths = careerPaths.map((cp: any) => ({
                name: cp.career_paths?.name || cp.career_paths?.name_ar,
                progress: cp.progress_percentage,
              }));
            }
          }
        } catch (error) {
          console.error('Error fetching career data:', error);
        }
      }

      // Add achievements if enabled
      if (includeAchievements && user?.id) {
        try {
          const { data: student } = await supabase
            .from('students')
            .select('id')
            .eq('user_id', user.id)
            .maybeSingle();

          if (student?.id) {
            const { data: achievements } = await supabase
              .from('student_achievements')
              .select('*, achievements(*)')
              .eq('student_id', student.id)
              .order('earned_at', { ascending: false })
              .limit(10);

            if (achievements && achievements.length > 0) {
              studentContext.achievements = achievements.map((item: any) => ({
                name: item.achievements?.name || item.achievements?.name_ar,
                description: item.achievements?.description || item.achievements?.description_ar,
                earned_at: item.earned_at,
              }));
            }
          }
        } catch (error) {
          console.error('Error fetching achievements:', error);
        }
      }

      // Add study preferences if enabled
      if (includeStudyPreferences && user?.id) {
        try {
          const { data: preferences, error } = await supabase
            .from('student_preferences')
            .select('*')
            .eq('user_id', user.id)
            .maybeSingle();

          // Ignore errors for table/column not found (table might not exist yet)
          // Suppress all error logging for 404/PGRST errors to reduce console noise
          if (error) {
            // Only log non-404 errors in development mode
            const isTableNotFoundError = 
              error.code === 'PGRST205' || 
              error.code === 'PGRST116' || 
              error.status === 404 || 
              error.code === '42P01' ||
              error.message?.includes('relation') ||
              error.message?.includes('does not exist');
            
            if (!isTableNotFoundError && import.meta.env.DEV) {
              console.debug('Error fetching study preferences:', error);
            }
            // Silently ignore table not found errors
          }

          if (preferences) {
            studentContext.study_preferences = {
              preferred_times: preferences.preferred_study_times,
              duration: preferences.study_duration,
              preferred_days: preferences.preferred_study_days,
              notes: preferences.notes,
            };
          }
        } catch (error: any) {
          // Handle table not found gracefully - silently ignore all 404/PGRST errors
          const isTableNotFoundError = 
            error?.code === 'PGRST116' || 
            error?.code === 'PGRST205' || 
            error?.status === 404 || 
            error?.code === '42P01' ||
            error?.message?.includes('relation') ||
            error?.message?.includes('does not exist');
          
          if (!isTableNotFoundError && import.meta.env.DEV) {
            console.debug('Error fetching study preferences:', error);
          }
          // Silently ignore table not found errors
        }
      }

      // Add talent ledger (projects & certificates) if enabled
      if (includeTalentLedger && user?.id) {
        try {
          const { data: student } = await supabase
            .from('students')
            .select('id')
            .eq('user_id', user.id)
            .maybeSingle();

          if (student?.id) {
            // Get projects
            const { data: projects } = await supabase
              .from('talent_projects')
              .select('*')
              .eq('student_id', student.id)
              .order('created_at', { ascending: false })
              .limit(10);

            // Get certificates
            const { data: certificates } = await supabase
              .from('talent_certificates')
              .select('*')
              .eq('student_id', student.id)
              .order('created_at', { ascending: false })
              .limit(10);

            if ((projects && projects.length > 0) || (certificates && certificates.length > 0)) {
              studentContext.talent_ledger = {
                projects: projects?.map((p: any) => ({
                  title: p.title_ar || p.title,
                  description: p.description_ar || p.description,
                  technologies: p.technologies || [],
                  project_url: p.project_url,
                  github_url: p.github_url,
                  start_date: p.start_date,
                  end_date: p.end_date,
                })) || [],
                certificates: certificates?.map((c: any) => ({
                  name: c.name_ar || c.name,
                  issuer: c.issuer_ar || c.issuer,
                  credential_id: c.credential_id,
                  issue_date: c.issue_date,
                  expiry_date: c.expiry_date,
                  is_verified: c.is_verified,
                })) || [],
              };
            }
          }
        } catch (error) {
          console.error('Error fetching talent ledger:', error);
        }
      }

      // Debug: Log student context to console
      console.log('📊 [handleSend] Final studentContext keys:', Object.keys(studentContext));
      console.log('📊 [handleSend] studentContext.gpa:', studentContext.gpa);
      console.log('📊 [handleSend] studentContext.credits_completed:', studentContext.credits_completed);
      
      if (Object.keys(studentContext).length > 0) {
        console.log('📊 [handleSend] Student Context being sent:', JSON.stringify(studentContext, null, 2));
        if (studentContext.learning_style) {
          console.log('🎓 Learning Style Info:', {
            dominant: studentContext.learning_style.dominant,
            percentages: {
              visual: studentContext.learning_style.visual_percentage + '%',
              auditory: studentContext.learning_style.auditory_percentage + '%',
              reading: studentContext.learning_style.reading_percentage + '%',
              kinesthetic: studentContext.learning_style.kinesthetic_percentage + '%',
            }
          });
        }
        if (studentContext.gpa !== undefined) {
          console.log('📚 Academic Records Info (THIS IS WHAT AI WILL USE):', {
            gpa: studentContext.gpa,
            department: studentContext.department,
            major: studentContext.major,
            year_level: studentContext.year_level,
            credits_completed: studentContext.credits_completed,
            required_hours: studentContext.required_hours,
            remaining_hours: studentContext.remaining_hours,
            passed_courses: studentContext.passed_courses,
            failed_courses: studentContext.failed_courses,
            progress_percentage: studentContext.progress_percentage,
            is_graduation_eligible: studentContext.is_graduation_eligible,
          });
        }
      } else {
        console.log('⚠️ No student context available');
        console.log('Debug info:', {
          includeLearningStyle,
          includeAcademicRecords,
          hasLearningStyle: !!learningStyleResult,
          hasAcademicRecord: academicData.hasAcademicRecord,
          hasSummary: !!academicData.summary,
          summaryData: academicData.summary ? {
            gpa: academicData.summary.cumulativeGPA,
            credits: academicData.summary.totalCompletedHours,
            passedCourses: academicData.summary.passedCourses,
          } : null,
        });
      }

      // Send to Agentic AI with student context
      await sendMessage(input, { 
        mode: chatMode,
        conversationId: convId,
        studentContext: Object.keys(studentContext).length > 0 ? studentContext : undefined,
      });

      // Store query for caching after response completes
      lastQueryRef.current = input;

      scrollToBottom(false);
    } catch (error) {
      console.error('Error in handleSend:', error);
      toast({
        variant: 'destructive',
        title: translate('common.error'),
        description: isRTL ? 'حدث خطأ أثناء الإرسال' : 'An error occurred while sending',
      });
    } finally {
      isSendingRef.current = false;
    }
  }, [user, currentConversationId, chatMode, toast, isRTL, translate,
      sendMessage, isLoading, isStreaming, scrollToBottom, 
      includeLearningStyle, includeCareerGoals, includeAchievements, 
      includeStudyPreferences, includeTalentLedger,
      learningStyleResult, academicData]);

  const handleNewConversation = async () => {
    if (!user) return;
    
    try {
      const { data, error } = await supabase
        .from('chat_conversations')
        .insert({ user_id: user.id })
        .select()
        .single();
      
      if (error) {
        toast({
          variant: 'destructive',
          title: translate('common.error'),
          description: translate('chat.createError'),
        });
        return;
      }
      
      setCurrentConversationId(data.id);
      setConversations((prev) => [data, ...prev]);
      clearMessages();
      setServiceStatus({});
      setShowConversations(false);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: translate('common.error'),
        description: translate('chat.createError'),
      });
    }
  };

  const handleSelectConversation = async (conv: Conversation | null) => {
    if (!conv) {
      setCurrentConversationId(null);
      clearMessages();
      setServiceStatus({});
      return;
    }

    setCurrentConversationId(conv.id);
    
    // Load messages from database
    try {
      const { data: messagesData, error } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('conversation_id', conv.id)
        .order('created_at', { ascending: true });
      
      if (error) {
        console.error('Error loading messages:', error);
        toast({
          variant: 'destructive',
          title: translate('common.error'),
          description: translate('chat.loadError', 'Failed to load messages'),
        });
        return;
      }
      
      // Convert database messages to chat format with metadata
      const loadedMessages = (messagesData || []).map(msg => {
        const message: any = {
          id: msg.id,
          role: msg.role as 'user' | 'assistant' | 'system',
          content: msg.content,
          timestamp: new Date(msg.created_at || new Date().toISOString()),
        };

        // Restore additional data from metadata
        if (msg.metadata) {
          if (msg.metadata.sources) {
            message.sources = msg.metadata.sources;
          }
          if (msg.metadata.toolCalls) {
            message.toolCalls = msg.metadata.toolCalls;
          }
          if (msg.metadata.thinking) {
            message.thinking = msg.metadata.thinking;
          }
        }

        return message;
      });
      
      setInitialMessages(loadedMessages);
      setServiceStatus({});
    } catch (error) {
      console.error('Error in handleSelectConversation:', error);
      toast({
        variant: 'destructive',
        title: translate('common.error'),
        description: translate('chat.loadError', 'Failed to load messages'),
      });
    }
  };

  const handleDeleteConversation = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm(isRTL ? 'هل أنت متأكد من حذف هذه المحادثة؟' : 'Are you sure you want to delete this conversation?')) {
      const { error } = await supabase
        .from('chat_conversations')
        .delete()
        .eq('id', id);
      
      if (error) {
        toast({
          variant: 'destructive',
          title: translate('common.error'),
          description: translate('chat.deleteError'),
        });
        return;
      }
      
      setConversations((prev) => prev.filter((c) => c.id !== id));
      
      if (currentConversationId === id) {
        setCurrentConversationId(null);
        clearMessages();
        setServiceStatus({});
      }
      
      toast({
        title: isRTL ? 'تم الحذف' : 'Deleted',
        description: isRTL ? 'تم حذف المحادثة بنجاح' : 'Conversation deleted successfully',
      });
    }
  };

  return (
    <div className="min-h-screen relative" dir={isRTL ? 'rtl' : 'ltr'}>
      <AnimatedBackground />
      <MainLayout>
        <div className="relative z-10 flex flex-col h-[calc(100vh-8rem)] p-6" dir={isRTL ? 'rtl' : 'ltr'}>
          <div className="flex gap-4 h-full" dir={isRTL ? 'rtl' : 'ltr'}>
            {/* Conversations Sidebar */}
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5 }}
              className={`${isSidebarCollapsed ? 'w-16' : 'w-64'} rounded-xl overflow-hidden bg-white/90 dark:bg-slate-800/85 backdrop-blur-xl border border-gray-200/50 dark:border-white/30 shadow-xl transition-all duration-300 ${
                showSidebar ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className={cn(
                `${isSidebarCollapsed ? 'p-3 flex flex-col items-center gap-3' : 'p-4'} border-b border-gray-200/50 dark:border-white/20`,
                !isSidebarCollapsed && isRTL ? "text-right" : !isSidebarCollapsed ? "text-left" : ""
              )} dir={!isSidebarCollapsed ? (isRTL ? 'rtl' : 'ltr') : undefined}>
                {!isSidebarCollapsed ? (
                  <>
                    <div className={cn(
                      "flex items-center justify-between mb-4",
                      isRTL ? "flex-row-reverse" : "flex-row"
                    )}>
                      <h2 className={cn(
                        "text-lg font-semibold bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent",
                        isRTL ? "text-right" : "text-left"
                      )}>
                        {translate('chat.conversations')}
                      </h2>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowSidebar(false)}
                        className="lg:hidden"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                
                    {/* Search Input */}
                    <div className="mb-3" dir={isRTL ? 'rtl' : 'ltr'}>
                      <div className="relative">
                        <Search className={`absolute top-1/2 transform -translate-y-1/2 ${isRTL ? 'right-3' : 'left-3'} h-4 w-4 text-gray-400`} />
                        <Input
                          type="text"
                          placeholder={isRTL ? 'بحث في المحادثات...' : 'Search conversations...'}
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className={cn(
                            "h-9 text-sm",
                            isRTL ? 'pr-10 pl-3 text-right' : 'pl-10 text-left'
                          )}
                          dir={isRTL ? 'rtl' : 'ltr'}
                          style={{ 
                            direction: isRTL ? 'rtl' : 'ltr',
                            textAlign: isRTL ? 'right' : 'left'
                          }}
                        />
                      </div>
                    </div>
                    
                    <Button
                      onClick={handleNewConversation}
                      className={cn(
                        "w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-500 dark:via-purple-500 dark:to-pink-500 hover:opacity-90 text-white font-medium shadow-lg transition-all",
                        isRTL ? "flex-row-reverse" : "flex-row"
                      )}
                      size="sm"
                      dir={isRTL ? 'rtl' : 'ltr'}
                    >
                      <Plus className="w-4 h-4" />
                      {translate('chat.newChat')}
                    </Button>
                    
                    {/* Collapse Button */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                      className="w-full mt-2 hover:bg-gray-100 dark:hover:bg-slate-700/50 transition-colors"
                    >
                      <ChevronLeft className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} />
                    </Button>
                  </>
                ) : (
                  <>
                    {/* Collapsed Header - Icon */}
                    <motion.div
                      className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-500 dark:via-purple-500 dark:to-pink-500 text-white shadow-lg mb-2"
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.95 }}
                    >
                      <Sparkles className="w-5 h-5" />
                    </motion.div>
                    
                    {/* New Chat Button - Collapsed */}
                    <motion.div
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.95 }}
                    >
                      <Button
                        onClick={handleNewConversation}
                        className="w-10 h-10 rounded-lg bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-500 dark:via-purple-500 dark:to-pink-500 hover:opacity-90 text-white shadow-lg transition-all p-0 flex items-center justify-center"
                        size="sm"
                        title={translate('chat.newChat')}
                      >
                        <Plus className="w-5 h-5" />
                      </Button>
                    </motion.div>
                    
                    {/* Expand Button */}
                    <motion.div
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.95 }}
                      className="mt-auto"
                    >
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                        className="w-10 h-10 rounded-lg hover:bg-gray-100 dark:hover:bg-slate-700/50 transition-colors p-0 flex items-center justify-center"
                        title={isRTL ? 'توسيع' : 'Expand'}
                      >
                        <ChevronRight className={`w-5 h-5 ${isRTL ? 'rotate-180' : ''}`} />
                      </Button>
                    </motion.div>
                  </>
                )}
              </div>
              {isSidebarCollapsed ? (
                /* Collapsed Conversations List */
                <div className="flex flex-col items-center gap-2 p-2 overflow-y-auto h-[calc(100vh-20rem)]">
                  {filteredConversations.slice(0, 8).map((conv) => (
                    <motion.div
                      key={conv.id}
                      whileHover={{ scale: 1.15 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => handleSelectConversation(conv)}
                      className={`relative w-10 h-10 rounded-lg cursor-pointer transition-all flex items-center justify-center ${
                        currentConversationId === conv.id
                          ? 'bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-500 dark:via-purple-500 dark:to-pink-500 text-white shadow-lg ring-2 ring-indigo-500/50 dark:ring-purple-500/50'
                          : 'bg-gray-100 dark:bg-slate-700/50 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-slate-600/50'
                      }`}
                      title={conv.title || translate('chat.newChat')}
                    >
                      {currentConversationId === conv.id && (
                        <motion.div
                          className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500/30 via-purple-500/30 to-pink-500/30"
                          animate={{
                            opacity: [0.5, 1, 0.5],
                          }}
                          transition={{
                            duration: 2,
                            repeat: Infinity,
                            ease: "easeInOut",
                          }}
                        />
                      )}
                      <span className="relative z-10 text-xs font-semibold">
                        {conv.title?.[0]?.toUpperCase() || '💬'}
                      </span>
                    </motion.div>
                  ))}
                  {filteredConversations.length > 8 && (
                    <div className="text-xs text-gray-400 dark:text-gray-500 text-center px-2">
                      +{filteredConversations.length - 8}
                    </div>
                  )}
                </div>
              ) : (
              <div className="overflow-y-auto h-[calc(100vh-20rem)]">
                {filteredConversations.length === 0 ? (
                  <div className="p-4 text-center text-gray-600 dark:text-gray-400">
                    <p className="text-sm">
                      {searchQuery ? (isRTL ? 'لا توجد نتائج' : 'No results') : translate('chat.noConversations')}
                    </p>
                    {!searchQuery && (
                      <p className="text-xs mt-2">{translate('chat.noConversationsDescription')}</p>
                    )}
                  </div>
                ) : (
                  <div className="p-2 space-y-1">
                    {filteredConversations.map((conv) => (
                      <motion.div
                        key={conv.id}
                        whileHover={{ scale: 1.02 }}
                        onClick={() => handleSelectConversation(conv)}
                        className={`p-3 rounded-lg cursor-pointer transition-all group relative ${
                          currentConversationId === conv.id
                            ? 'bg-indigo-100 dark:bg-purple-900/50 text-indigo-700 dark:text-purple-300 shadow-lg ring-2 ring-indigo-500/50 dark:ring-purple-500/50'
                            : 'hover:bg-gray-100 dark:hover:bg-slate-700/50 text-gray-700 dark:text-gray-300'
                        }`}
                      >
                        {/* Glow effect for active conversation */}
                        {currentConversationId === conv.id && (
                          <motion.div
                            className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500/20 via-purple-500/20 to-pink-500/20 dark:from-cyan-500/20 dark:via-purple-500/20 dark:to-pink-500/20"
                            animate={{
                              opacity: [0.3, 0.6, 0.3],
                            }}
                            transition={{
                              duration: 2,
                              repeat: Infinity,
                              ease: "easeInOut",
                            }}
                          />
                        )}
                        <div className={cn(
                          "flex items-center justify-between relative z-10",
                          isRTL ? "flex-row-reverse" : "flex-row"
                        )} dir={isRTL ? 'rtl' : 'ltr'}>
                          <div className="flex-1 min-w-0" dir={isRTL ? 'rtl' : 'ltr'}>
                            <p className={cn(
                              "text-sm font-medium truncate",
                              isRTL ? "text-right" : "text-left"
                            )}>
                              {conv.title || translate('chat.newChat')}
                            </p>
                            <p className={cn(
                              "text-xs text-gray-500 dark:text-gray-400 mt-1",
                              isRTL ? "text-right" : "text-left"
                            )}>
                              {new Date(conv.updated_at).toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US')}
                            </p>
                          </div>
                          <button
                            onClick={(e) => handleDeleteConversation(conv.id, e)}
                            className={cn(
                              "opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-red-100 dark:hover:bg-red-900/50 rounded",
                              isRTL ? "mr-auto" : "ml-auto"
                            )}
                          >
                            <Trash2 className="w-4 h-4 text-red-600 dark:text-red-400" />
                          </button>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
              )}
            </motion.div>

            {/* Chat Area */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="flex-1 flex flex-col"
            >
              <Card className="h-full flex flex-col overflow-hidden relative bg-white/90 dark:bg-slate-800/85 backdrop-blur-xl border border-gray-200/50 dark:border-white/30 shadow-xl">
                {/* Header */}
                <div className={cn(
                  "flex items-center justify-between gap-2 border-b border-gray-200/50 dark:border-white/20 px-4 py-3",
                  isRTL ? "flex-row-reverse" : "flex-row"
                )} dir={isRTL ? 'rtl' : 'ltr'}>
                  <div className={cn(
                    "flex items-center gap-3",
                    isRTL ? "flex-row-reverse" : "flex-row"
                  )}>
                    <motion.div
                      className="flex items-center justify-center rounded-full overflow-hidden"
                      style={{ 
                        backgroundColor: chatLogoTransparent ? 'transparent' : chatLogoBg,
                        width: `${Math.max(chatLogoSize, 48)}px`,
                        height: `${Math.max(chatLogoSize, 48)}px`,
                        minWidth: `${Math.max(chatLogoSize, 48)}px`,
                        minHeight: `${Math.max(chatLogoSize, 48)}px`
                      }}
                      animate={
                        chatLogoAnimation === 'pulse' ? { scale: [1, 1.05, 1] } :
                        chatLogoAnimation === 'bounce' ? { y: [0, -4, 0] } :
                        chatLogoAnimation === 'spin' ? { rotate: [0, 360] } :
                        chatLogoAnimation === 'scale' ? { scale: [1, 1.1, 1] } :
                        chatLogoAnimation === 'float' ? { y: [0, -6, 0] } :
                        {}
                      }
                      transition={
                        chatLogoAnimation === 'spin' ? { duration: 3, repeat: Infinity, ease: 'linear' } :
                        chatLogoAnimation !== 'none' ? { duration: 2, repeat: Infinity, ease: 'easeInOut' } :
                        {}
                      }
                    >
                      {chatLogoUrl ? (
                        <img 
                          src={chatLogoUrl} 
                          alt="Chat Logo" 
                          className="object-contain"
                          style={{ 
                            width: `${Math.max(chatLogoSize, 48) * 0.7}px`,
                            height: `${Math.max(chatLogoSize, 48) * 0.7}px`
                          }}
                        />
                      ) : (
                        <Brain className="h-6 w-6 text-white" />
                      )}
                    </motion.div>
                    <div dir={isRTL ? 'rtl' : 'ltr'}>
                      <h2 className={cn(
                        "text-base font-semibold text-foreground",
                        isRTL ? "text-right" : "text-left"
                      )}>{isRTL ? chatNameAr : chatName}</h2>
                      <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                        {isLoading || isStreaming ? (
                          <>
                            <motion.span
                              className="w-2 h-2 rounded-full bg-blue-500"
                              animate={{ opacity: [1, 0.5, 1], scale: [1, 1.2, 1] }}
                              transition={{ duration: 1.5, repeat: Infinity }}
                            />
                            <motion.span
                              key={currentThought || 'thinking'}
                              initial={{ opacity: 0, y: -5 }}
                              animate={{ opacity: 1, y: 0 }}
                            >
                              {currentThought ? (
                                <>
                                  {isRTL ? (
                                    currentThought
                                  ) : (
                                    currentThought === 'التخطيط...' ? 'Planning...' :
                                    currentThought === 'التنفيذ...' ? 'Executing...' :
                                    currentThought === 'المراجعة...' ? 'Reviewing...' :
                                    currentThought.startsWith('تنفيذ أداة:') ? `Executing tool: ${currentThought.split(':')[1]?.trim()}` :
                                    currentThought
                                  )}
                                </>
                              ) : (
                                <>
                                  {toolResults.length > 0 ? (
                                    isRTL ? `جاري التنفيذ (${toolResults.length} أداة)` : `Executing (${toolResults.length} tools)`
                                  ) : (
                                    isRTL ? 'جاري التفكير...' : 'Thinking...'
                                  )}
                                </>
                              )}
                            </motion.span>
                          </>
                        ) : (
                          <div className="flex items-center gap-2" dir="rtl">
                            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                            <span>متصل</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  <div className={cn(
                    "flex items-center gap-3",
                    isRTL ? "flex-row-reverse" : "flex-row"
                  )}>
                    {isStreaming && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={stopGeneration}
                        className={cn(
                          "text-destructive hover:text-destructive gap-1",
                          isRTL ? "flex-row-reverse" : "flex-row"
                        )}
                        dir={isRTL ? 'rtl' : 'ltr'}
                      >
                        <StopCircle className="h-4 w-4" />
                        {isRTL ? 'إيقاف' : 'Stop'}
                      </Button>
                    )}

                    {/* Sidebar Toggle */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowSidebar(!showSidebar)}
                      className="lg:hidden"
                    >
                      <Menu className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Services Status */}
                {(serviceStatus.cacheHit || serviceStatus.memoryCount || serviceStatus.vectorResults) && (
                  <div className={cn(
                    "flex flex-wrap gap-2 px-4 py-2 bg-muted/30 border-b border-gray-200/50 dark:border-white/20",
                    isRTL ? "flex-row-reverse" : "flex-row"
                  )} dir={isRTL ? 'rtl' : 'ltr'}>
                    {serviceStatus.cacheHit && (
                      <div className={cn(
                        "text-xs px-2 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300",
                        isRTL ? "text-right" : "text-left"
                      )}>
                        {isRTL ? 'من الذاكرة المؤقتة' : 'Cached'}
                      </div>
                    )}
                    {serviceStatus.memoryCount && serviceStatus.memoryCount > 0 && (
                      <div className={cn(
                        "text-xs px-2 py-1 rounded-full bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300",
                        isRTL ? "text-right" : "text-left"
                      )}>
                        {serviceStatus.memoryCount} {isRTL ? 'ذكريات' : 'memories'}
                      </div>
                    )}
                    {serviceStatus.vectorResults && serviceStatus.vectorResults > 0 && (
                      <div className={cn(
                        "text-xs px-2 py-1 rounded-full bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300",
                        isRTL ? "text-right" : "text-left"
                      )}>
                        {serviceStatus.vectorResults} {isRTL ? 'نتائج' : 'results'}
                      </div>
                    )}
                  </div>
                )}

                {/* Messages */}
                <div 
                  ref={messagesContainerRef}
                  className="flex-1 overflow-y-auto p-6 space-y-4 scroll-smooth"
                  style={{ scrollBehavior: 'smooth' }}
                  dir={isRTL ? 'rtl' : 'ltr'}
                >
                  {!messages || !Array.isArray(messages) || messages.length === 0 ? (
                    <SuggestedQuestions onSelect={handleSend} />
                  ) : (
                    <AnimatePresence mode="popLayout">
                      {Array.isArray(messages) && messages.filter(m => m.role !== 'system').map((msg, i, filtered) => {
                        if (!msg || typeof msg !== 'object') return null;
                        const isLastMessage = i === filtered.length - 1;
                        const isStreamingMessage = isLastMessage && isStreaming && msg.role === 'assistant';
                        
                        return (
                          <ChatMessage
                            key={msg.id || `${msg.role}-${i}`}
                            role={msg.role as 'user' | 'assistant'}
                            content={msg.content}
                            isStreaming={isStreamingMessage}
                            sources={(msg as any).sources}
                            thinking={(msg as any).thinking}
                          />
                        );
                      })}
                    </AnimatePresence>
                  )}
                  
                  {(isLoading || isStreaming) && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="mb-4"
                    >
                      <TypingIndicator />
                    </motion.div>
                  )}
                  
                  <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <div className="border-t border-gray-200/50 dark:border-white/20 bg-white/50 dark:bg-slate-800/50 backdrop-blur-xl">
                  <ChatInput
                    onSend={handleSend}
                    isLoading={isLoading || isStreaming}
                    disabled={isLoading || isStreaming}
                    onAdvancedSettingsClick={() => setShowAdvancedSettings(true)}
                    activeFeaturesCount={[
                      includeLearningStyle, 
                      includeAcademicRecords,
                      includeCareerGoals,
                      includeStudyPreferences,
                      includeAchievements,
                      includeTalentLedger
                    ].filter(Boolean).length}
                  />
                </div>
              </Card>
            </motion.div>
          </div>
        </div>
      </MainLayout>

      {/* Advanced Settings Dialog */}
      <Dialog open={showAdvancedSettings} onOpenChange={setShowAdvancedSettings}>
        <DialogContent className={cn(
          "sm:max-w-4xl max-h-[90vh] overflow-y-auto p-6",
          isRTL && "[&>button]:left-4 [&>button]:right-auto"
        )} dir={isRTL ? 'rtl' : 'ltr'}>
          <DialogHeader className={cn(isRTL ? "text-right" : "text-left")} dir={isRTL ? 'rtl' : 'ltr'}>
            <DialogTitle className={cn(
              "flex items-center gap-3",
              isRTL ? "flex-row-reverse text-right" : "flex-row text-left"
            )}>
              <div className="p-2 rounded-lg bg-gradient-to-br from-indigo-500/20 to-purple-500/20 flex-shrink-0">
                <Settings className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <span className="bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent text-xl font-bold">
                {i18n.language === 'ar' ? 'مميزات متقدمة' : 'Advanced Features'}
              </span>
            </DialogTitle>
            <DialogDescription className={cn(
              "text-sm text-muted-foreground mt-2",
              isRTL ? "text-right" : "text-left"
            )}>
              {i18n.language === 'ar' ? 'تخصيص الميزات والبيانات المرسلة للذكاء الاصطناعي' : 'Customize features and data sent to AI'}
            </DialogDescription>
          </DialogHeader>
          
          {/* Grid Layout: 2 columns for better spacing */}
          <div className={cn(
            "grid grid-cols-1 md:grid-cols-2 gap-5 py-4",
            isRTL ? "text-right" : "text-left"
          )} dir={isRTL ? 'rtl' : 'ltr'}>
            {/* Learning Style Option */}
            <div 
              className={cn(
                "p-5 rounded-xl border-2 transition-all duration-200 cursor-pointer flex flex-col h-full",
                includeLearningStyle
                  ? "border-indigo-500/50 dark:border-indigo-400/50 bg-gradient-to-br from-indigo-50/50 to-purple-50/50 dark:from-indigo-950/20 dark:to-purple-950/20 shadow-md"
                  : "border-gray-200/50 dark:border-white/20 bg-gradient-to-br from-gray-50/30 to-gray-50/30 dark:from-gray-950/10 dark:to-gray-950/10 hover:border-indigo-300/50 dark:hover:border-indigo-700/50"
              )}
              onClick={() => learningStyleResult && setIncludeLearningStyle(!includeLearningStyle)}
              dir={isRTL ? 'rtl' : 'ltr'}
            >
              <div className={cn(
                "flex items-start gap-3 mb-3",
                isRTL ? "flex-row-reverse" : "flex-row"
              )}>
                <Checkbox
                  id="learning-style"
                  checked={includeLearningStyle}
                  onCheckedChange={(checked) => learningStyleResult && setIncludeLearningStyle(checked as boolean)}
                  disabled={!learningStyleResult}
                  className="h-5 w-5 border-2 mt-0.5 flex-shrink-0"
                  onClick={(e) => e.stopPropagation()}
                />
                <div className={cn(
                  "p-2.5 rounded-lg flex-shrink-0",
                  includeLearningStyle 
                    ? "bg-gradient-to-br from-indigo-500/20 to-purple-500/20" 
                    : "bg-gray-100/50 dark:bg-gray-800/50"
                )}>
                  <Brain className={cn(
                    "h-5 w-5",
                    includeLearningStyle 
                      ? "text-indigo-600 dark:text-indigo-400" 
                      : "text-gray-400 dark:text-gray-500"
                  )} />
                </div>
                <Label htmlFor="learning-style" className={cn(
                  "text-base font-semibold cursor-pointer flex-1 leading-tight",
                  isRTL ? "text-right" : "text-left"
                )}>
                  {i18n.language === 'ar' ? 'نمط التعلم' : 'Learning Style'}
                </Label>
              </div>
              
              {learningStyleResult?.dominant_style && (
                <Badge 
                  variant="outline" 
                  className={cn(
                    "text-xs mb-3 w-fit",
                    isRTL ? "mr-0" : "ml-0",
                    includeLearningStyle
                      ? "bg-indigo-100/50 dark:bg-indigo-900/20 border-indigo-300/50 dark:border-indigo-700/50 text-indigo-700 dark:text-indigo-300"
                      : "bg-gray-100/50 dark:bg-gray-800/50 border-gray-300/50 dark:border-gray-700/50"
                  )}
                >
                  {learningStyleResult.dominant_style === 'V' ? (i18n.language === 'ar' ? '👁️ بصري' : '👁️ Visual') : 
                   learningStyleResult.dominant_style === 'A' ? (i18n.language === 'ar' ? '👂 سمعي' : '👂 Auditory') : 
                   learningStyleResult.dominant_style === 'R' ? (i18n.language === 'ar' ? '📖 قرائي' : '📖 Reading') : 
                   (i18n.language === 'ar' ? '✋ حركي' : '✋ Kinesthetic')}
                </Badge>
              )}
              
              <p className={cn(
                "text-sm text-muted-foreground leading-relaxed mt-auto",
                isRTL ? "text-right" : "text-left"
              )}>
                {i18n.language === 'ar' ? 'لتخصيص الإجابات حسب طريقة تعلمك المفضلة' : 'To customize answers according to your preferred learning style'}
              </p>
              
              {!learningStyleResult && (
                <p className={cn(
                  "text-xs text-amber-600 dark:text-amber-400 mt-2 font-medium",
                  isRTL ? "text-right" : "text-left"
                )}>
                  ⚠️ {i18n.language === 'ar' ? 'قم بإجراء اختبار نمط التعلم أولاً' : 'Please take the learning style test first'}
                </p>
              )}
            </div>

            {/* Academic Records Option */}
            <div 
              className={cn(
                "p-5 rounded-xl border-2 transition-all duration-200 cursor-pointer flex flex-col h-full",
                includeAcademicRecords
                  ? "border-emerald-500/50 dark:border-emerald-400/50 bg-gradient-to-br from-emerald-50/50 to-teal-50/50 dark:from-emerald-950/20 dark:to-teal-950/20 shadow-md"
                  : "border-gray-200/50 dark:border-white/20 bg-gradient-to-br from-gray-50/30 to-gray-50/30 dark:from-gray-950/10 dark:to-gray-950/10 hover:border-emerald-300/50 dark:hover:border-emerald-700/50"
              )}
              onClick={() => academicData.hasAcademicRecord && setIncludeAcademicRecords(!includeAcademicRecords)}
              dir={isRTL ? 'rtl' : 'ltr'}
            >
              <div className={cn(
                "flex items-start gap-3 mb-3",
                isRTL ? "flex-row-reverse" : "flex-row"
              )}>
                <Checkbox
                  id="academic-records"
                  checked={includeAcademicRecords}
                  onCheckedChange={(checked) => academicData.hasAcademicRecord && setIncludeAcademicRecords(checked as boolean)}
                  disabled={!academicData.hasAcademicRecord}
                  className="h-5 w-5 border-2 mt-0.5 flex-shrink-0"
                  onClick={(e) => e.stopPropagation()}
                />
                <div className={cn(
                  "p-2.5 rounded-lg flex-shrink-0",
                  includeAcademicRecords 
                    ? "bg-gradient-to-br from-emerald-500/20 to-teal-500/20" 
                    : "bg-gray-100/50 dark:bg-gray-800/50"
                )}>
                  <GraduationCap className={cn(
                    "h-5 w-5",
                    includeAcademicRecords 
                      ? "text-emerald-600 dark:text-emerald-400" 
                      : "text-gray-400 dark:text-gray-500"
                  )} />
                </div>
                <Label htmlFor="academic-records" className={cn(
                  "text-base font-semibold cursor-pointer flex-1 leading-tight",
                  isRTL ? "text-right" : "text-left"
                )}>
                  {i18n.language === 'ar' ? 'السجلات الأكاديمية' : 'Academic Records'}
                </Label>
              </div>

              {academicData.hasAcademicRecord && academicData.summary && (
                <div className={cn(
                  "flex flex-wrap gap-2 mb-3",
                  isRTL ? "flex-row-reverse" : "flex-row"
                )}>
                  <Badge 
                    variant="outline" 
                    className={cn(
                      "text-xs font-medium",
                      includeAcademicRecords
                        ? "bg-emerald-100/50 dark:bg-emerald-900/20 border-emerald-300/50 dark:border-emerald-700/50 text-emerald-700 dark:text-emerald-300"
                        : "bg-gray-100/50 dark:bg-gray-800/50 border-gray-300/50 dark:border-gray-700/50"
                    )}
                  >
                    {i18n.language === 'ar' ? 'معدل' : 'GPA'}: {academicData.summary.cumulativeGPA.toFixed(2)}
                  </Badge>
                  <Badge 
                    variant="outline" 
                    className={cn(
                      "text-xs font-medium",
                      includeAcademicRecords
                        ? "bg-emerald-100/50 dark:bg-emerald-900/20 border-emerald-300/50 dark:border-emerald-700/50 text-emerald-700 dark:text-emerald-300"
                        : "bg-gray-100/50 dark:bg-gray-800/50 border-gray-300/50 dark:border-gray-700/50"
                    )}
                  >
                    {i18n.language === 'ar' ? 'ساعات' : 'Hours'}: {academicData.summary.totalCompletedHours}
                  </Badge>
                </div>
              )}
              
              <p className={cn(
                "text-sm text-muted-foreground leading-relaxed mt-auto",
                isRTL ? "text-right" : "text-left"
              )}>
                {i18n.language === 'ar' ? 'لإعطاء إجابات مبنية على معدلك والمقررات التي درستها' : 'To give answers based on your GPA and the courses you have studied'}
              </p>
              
              {!academicData.hasAcademicRecord && (
                <p className={cn(
                  "text-xs text-amber-600 dark:text-amber-400 mt-2 font-medium",
                  isRTL ? "text-right" : "text-left"
                )}>
                  ⚠️ {i18n.language === 'ar' ? 'قم بتحميل سجلك الأكاديمي أولاً' : 'Please upload your academic record first'}
                </p>
              )}
            </div>

            {/* Career Goals Option */}
            <div 
              className={cn(
                "p-5 rounded-xl border-2 transition-all duration-200 cursor-pointer flex flex-col h-full",
                includeCareerGoals
                  ? "border-amber-500/50 dark:border-amber-400/50 bg-gradient-to-br from-amber-50/50 to-orange-50/50 dark:from-amber-950/20 dark:to-orange-950/20 shadow-md"
                  : "border-gray-200/50 dark:border-white/20 bg-gradient-to-br from-gray-50/30 to-gray-50/30 dark:from-gray-950/10 dark:to-gray-950/10 hover:border-amber-300/50 dark:hover:border-amber-700/50"
              )}
              onClick={() => setIncludeCareerGoals(!includeCareerGoals)}
              dir={isRTL ? 'rtl' : 'ltr'}
            >
              <div className={cn(
                "flex items-start gap-3 mb-3",
                isRTL ? "flex-row-reverse" : "flex-row"
              )}>
                <Checkbox
                  id="career-goals"
                  checked={includeCareerGoals}
                  onCheckedChange={(checked) => setIncludeCareerGoals(checked as boolean)}
                  className="h-5 w-5 border-2 mt-0.5 flex-shrink-0"
                  onClick={(e) => e.stopPropagation()}
                />
                <div className={cn(
                  "p-2.5 rounded-lg flex-shrink-0",
                  includeCareerGoals 
                    ? "bg-gradient-to-br from-amber-500/20 to-orange-500/20" 
                    : "bg-gray-100/50 dark:bg-gray-800/50"
                )}>
                  <Target className={cn(
                    "h-5 w-5",
                    includeCareerGoals 
                      ? "text-amber-600 dark:text-amber-400" 
                      : "text-gray-400 dark:text-gray-500"
                  )} />
                </div>
                <Label htmlFor="career-goals" className={cn(
                  "text-base font-semibold cursor-pointer flex-1 leading-tight",
                  isRTL ? "text-right" : "text-left"
                )}>
                  {i18n.language === 'ar' ? 'الأهداف المهنية' : 'Professional Goals'}
                </Label>
              </div>
              
              <p className={cn(
                "text-sm text-muted-foreground leading-relaxed mt-auto",
                isRTL ? "text-right" : "text-left"
              )}>
                {i18n.language === 'ar' ? 'لتقديم نصائح مخصصة لمسارك المهني بناءً على مهاراتك' : 'To provide personalized advice for your career path based on your skills'}
              </p>
            </div>

            {/* Study Preferences Option */}
            <div 
              className={cn(
                "p-5 rounded-xl border-2 transition-all duration-200 cursor-pointer flex flex-col h-full",
                includeStudyPreferences
                  ? "border-blue-500/50 dark:border-blue-400/50 bg-gradient-to-br from-blue-50/50 to-cyan-50/50 dark:from-blue-950/20 dark:to-cyan-950/20 shadow-md"
                  : "border-gray-200/50 dark:border-white/20 bg-gradient-to-br from-gray-50/30 to-gray-50/30 dark:from-gray-950/10 dark:to-gray-950/10 hover:border-blue-300/50 dark:hover:border-blue-700/50"
              )}
              onClick={() => setIncludeStudyPreferences(!includeStudyPreferences)}
              dir={isRTL ? 'rtl' : 'ltr'}
            >
              <div className={cn(
                "flex items-start gap-3 mb-3",
                isRTL ? "flex-row-reverse" : "flex-row"
              )}>
                <Checkbox
                  id="study-preferences"
                  checked={includeStudyPreferences}
                  onCheckedChange={(checked) => setIncludeStudyPreferences(checked as boolean)}
                  className="h-5 w-5 border-2 mt-0.5 flex-shrink-0"
                  onClick={(e) => e.stopPropagation()}
                />
                <div className={cn(
                  "p-2.5 rounded-lg flex-shrink-0",
                  includeStudyPreferences 
                    ? "bg-gradient-to-br from-blue-500/20 to-cyan-500/20" 
                    : "bg-gray-100/50 dark:bg-gray-800/50"
                )}>
                  <Clock className={cn(
                    "h-5 w-5",
                    includeStudyPreferences 
                      ? "text-blue-600 dark:text-blue-400" 
                      : "text-gray-400 dark:text-gray-500"
                  )} />
                </div>
                <Label htmlFor="study-preferences" className={cn(
                  "text-base font-semibold cursor-pointer flex-1 leading-tight",
                  isRTL ? "text-right" : "text-left"
                )}>
                  {i18n.language === 'ar' ? 'تفضيلات الدراسة' : 'Study Preferences'}
                </Label>
              </div>
              
              <p className={cn(
                "text-sm text-muted-foreground leading-relaxed mt-auto",
                isRTL ? "text-right" : "text-left"
              )}>
                {i18n.language === 'ar' ? 'لتخصيص جداول الدراسة حسب أوقاتك وأسلوبك المفضل' : 'To customize study schedules according to your preferred times and style'}
              </p>
            </div>

            {/* Achievements Option */}
            <div 
              className={cn(
                "p-5 rounded-xl border-2 transition-all duration-200 cursor-pointer flex flex-col h-full",
                includeAchievements
                  ? "border-purple-500/50 dark:border-purple-400/50 bg-gradient-to-br from-purple-50/50 to-pink-50/50 dark:from-purple-950/20 dark:to-pink-950/20 shadow-md"
                  : "border-gray-200/50 dark:border-white/20 bg-gradient-to-br from-gray-50/30 to-gray-50/30 dark:from-gray-950/10 dark:to-gray-950/10 hover:border-purple-300/50 dark:hover:border-purple-700/50"
              )}
              onClick={() => setIncludeAchievements(!includeAchievements)}
              dir={isRTL ? 'rtl' : 'ltr'}
            >
              <div className={cn(
                "flex items-start gap-3 mb-3",
                isRTL ? "flex-row-reverse" : "flex-row"
              )}>
                <Checkbox
                  id="achievements"
                  checked={includeAchievements}
                  onCheckedChange={(checked) => setIncludeAchievements(checked as boolean)}
                  className="h-5 w-5 border-2 mt-0.5 flex-shrink-0"
                  onClick={(e) => e.stopPropagation()}
                />
                <div className={cn(
                  "p-2.5 rounded-lg flex-shrink-0",
                  includeAchievements 
                    ? "bg-gradient-to-br from-purple-500/20 to-pink-500/20" 
                    : "bg-gray-100/50 dark:bg-gray-800/50"
                )}>
                  <Trophy className={cn(
                    "h-5 w-5",
                    includeAchievements 
                      ? "text-purple-600 dark:text-purple-400" 
                      : "text-gray-400 dark:text-gray-500"
                  )} />
                </div>
                <Label htmlFor="achievements" className={cn(
                  "text-base font-semibold cursor-pointer flex-1 leading-tight",
                  isRTL ? "text-right" : "text-left"
                )}>
                  {i18n.language === 'ar' ? 'الإنجازات' : 'Achievements'}
                </Label>
              </div>
              
              <p className={cn(
                "text-sm text-muted-foreground leading-relaxed mt-auto",
                isRTL ? "text-right" : "text-left"
              )}>
                {i18n.language === 'ar' ? 'لاستخدام إنجازاتك الأكاديمية في تقديم توجيهات مخصصة' : 'To use your academic achievements to provide personalized guidance'}
              </p>
            </div>

            {/* Talent Ledger Option */}
            <div 
              className={cn(
                "p-5 rounded-xl border-2 transition-all duration-200 cursor-pointer flex flex-col h-full",
                includeTalentLedger
                  ? "border-teal-500/50 dark:border-teal-400/50 bg-gradient-to-br from-teal-50/50 to-cyan-50/50 dark:from-teal-950/20 dark:to-cyan-950/20 shadow-md"
                  : "border-gray-200/50 dark:border-white/20 bg-gradient-to-br from-gray-50/30 to-gray-50/30 dark:from-gray-950/10 dark:to-gray-950/10 hover:border-teal-300/50 dark:hover:border-teal-700/50"
              )}
              onClick={() => setIncludeTalentLedger(!includeTalentLedger)}
              dir={isRTL ? 'rtl' : 'ltr'}
            >
              <div className={cn(
                "flex items-start gap-3 mb-3",
                isRTL ? "flex-row-reverse" : "flex-row"
              )}>
                <Checkbox
                  id="talent-ledger"
                  checked={includeTalentLedger}
                  onCheckedChange={(checked) => setIncludeTalentLedger(checked as boolean)}
                  className="h-5 w-5 border-2 mt-0.5 flex-shrink-0"
                  onClick={(e) => e.stopPropagation()}
                />
                <div className={cn(
                  "p-2.5 rounded-lg flex-shrink-0",
                  includeTalentLedger 
                    ? "bg-gradient-to-br from-teal-500/20 to-cyan-500/20" 
                    : "bg-gray-100/50 dark:bg-gray-800/50"
                )}>
                  <FolderGit2 className={cn(
                    "h-5 w-5",
                    includeTalentLedger 
                      ? "text-teal-600 dark:text-teal-400" 
                      : "text-gray-400 dark:text-gray-500"
                  )} />
                </div>
                <Label htmlFor="talent-ledger" className={cn(
                  "text-base font-semibold cursor-pointer flex-1 leading-tight",
                  isRTL ? "text-right" : "text-left"
                )}>
                  {i18n.language === 'ar' ? 'سجل المواهب' : 'Talent Log'}
                </Label>
              </div>
              
              <p className={cn(
                "text-sm text-muted-foreground leading-relaxed mt-auto",
                isRTL ? "text-right" : "text-left"
              )}>
                {i18n.language === 'ar' ? 'لتخصيص النصائح بناءً على مشاريعك البرمجية والشهادات' : 'To customize advice based on your programming projects and certificates'}
              </p>
            </div>
          </div>

          {/* Info Box */}
          <div className={cn(
            "mt-6 p-4 rounded-lg bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/50 dark:border-blue-800/50",
            isRTL ? "text-right" : "text-left"
          )} dir={isRTL ? 'rtl' : 'ltr'}>
            <div className={cn(
              "flex items-start gap-3",
              isRTL ? "flex-row-reverse" : "flex-row"
            )}>
              <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
              <p className={cn(
                "text-sm text-blue-700 dark:text-blue-300 leading-relaxed",
                isRTL ? "text-right" : "text-left"
              )}>
                <strong className="font-semibold">{i18n.language === 'ar' ? 'ملاحظة:' : 'Note:'}</strong>{' '}
                {i18n.language === 'ar' 
                  ? 'هذه المعلومات تُرسل بشكل خفي مع كل رسالة لمساعدة المرشد الذكي على تقديم إجابات مخصصة لك. يمكنك تغيير هذه الإعدادات في أي وقت.' 
                  : 'This information is sent discreetly with each message to help the smart advisor provide personalized answers for you. You can change these settings at any time.'}
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
