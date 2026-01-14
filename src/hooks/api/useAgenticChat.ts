import { useState, useCallback, useRef } from 'react';
import { useToast } from '@/hooks/use-toast';
import { useAuthStore } from '@/stores/authStore';
import { useLanguageStore } from '@/stores/languageStore';
import { supabase } from '@/integrations/supabase/client';

interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  sources?: Source[];
  toolCalls?: ToolCall[];
  thinking?: string; // Added thinking process
  timestamp: Date;
}

interface Source {
  code?: string;
  name?: string;
  title?: string;
  title_ar?: string;
  department?: string;
  category?: string;
  file_name?: string;
  page_number?: number;
  chunk_index?: number;
  score?: number;
  type?: string;
  excerpt?: string;
}

interface ToolCall {
  name: string;
  result: any;
}

interface StudentContext {
  gpa?: number;
  department?: string;
  year_level?: number;
  credits_completed?: number;
  learning_style?: {
    dominant: 'V' | 'A' | 'R' | 'K';
    visual_percentage: number;
    auditory_percentage: number;
    reading_percentage: number;
    kinesthetic_percentage: number;
  };
}

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/agentic-chat`;
const RAG_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/rag-query`;

// Request timeout in milliseconds (120 seconds for agentic chat)
const REQUEST_TIMEOUT = 120000;

// Helper function to add timeout to fetch
async function fetchWithTimeout(
  url: string,
  options: RequestInit,
  abortController: AbortController,
  timeoutMs: number = REQUEST_TIMEOUT
): Promise<Response> {
  return new Promise(async (resolve, reject) => {
    const timeoutId = setTimeout(() => {
      // Abort the request on timeout
      abortController.abort();
      reject(new Error(`Request timeout after ${timeoutMs}ms. يرجى المحاولة مرة أخرى.`));
    }, timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        signal: abortController.signal,
      });
      clearTimeout(timeoutId);
      resolve(response);
    } catch (error: any) {
      clearTimeout(timeoutId);
      
      // If aborted due to timeout, provide specific error
      if (error?.name === 'AbortError' && abortController.signal.aborted) {
        reject(new Error(`Request timeout after ${timeoutMs}ms. يرجى المحاولة مرة أخرى.`));
      } else {
        reject(error);
      }
    }
  });
}

// Detect message language (simple detection based on Arabic vs English characters)
function detectMessageLanguage(text: string): 'ar' | 'en' {
  if (!text || text.trim().length === 0) return 'ar'; // Default to Arabic
  
  // Remove numbers, spaces, and special characters for better detection
  const cleanText = text.replace(/[\d\s\W]/g, '');
  if (cleanText.length === 0) return 'ar'; // If nothing left, default to Arabic
  
  // Count Arabic and English characters
  const arabicChars = cleanText.match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g) || [];
  const englishChars = cleanText.match(/[a-zA-Z]/g) || [];
  
  // If no characters found, default to Arabic
  if (arabicChars.length === 0 && englishChars.length === 0) return 'ar';
  
  // If only Arabic characters, return Arabic
  if (arabicChars.length > 0 && englishChars.length === 0) return 'ar';
  
  // If only English characters, return English (even if message is short)
  if (englishChars.length > 0 && arabicChars.length === 0) return 'en';
  
  // Mixed content: if English is significantly more (at least 1.5x), return English
  if (englishChars.length > arabicChars.length * 1.5) return 'en';
  
  // If Arabic is more or equal, return Arabic
  return arabicChars.length >= englishChars.length ? 'ar' : 'en';
}

// Generate formatting instructions to fix AI response issues
function getFormattingInstructions(lang: 'ar' | 'en'): string {
  if (lang === 'ar') {
    return `

[توجيهات تنسيق خفية - أولوية قصوى]

⚠️ قواعد تنسيق صارمة:
1. **الجداول (Tables)**: 
   - تجنب استخدام الجداول إذا كان المحتوى معقداً أو يحتوي على نص عربي طويل
   - إذا كان لابد من استخدام جدول، استخدم قائمة نقطية (bullet points) بدلاً منه
   - كل صف في الجدول يجب أن يبدأ وينتهي بـ | بدون كسر أسطر داخل الخلايا
   - إذا كان هناك احتمال لحدوث مشاكل في التنسيق، استخدم قائمة نقطية بدلاً من الجدول

2. **المصادر (Sources)**:
   - يجب ذكر المصادر دائماً في نهاية الإجابة
   - استخدم قسم "📚 المصادر" أو "🔗 المراجع"
   - اذكر اسم المستند أو رمز المقرر أو المصدر المستخدم

3. **الطول والسرعة**:
   - أجب بشكل مختصر ومباشر (3-5 فقرات كحد أقصى)
   - لا تطيل في المقدمات - اذهب مباشرة للإجابة
   - إذا كانت الإجابة معقدة، قسّمها لأقسام واضحة مع عناوين

4. **الإكمال**:
   - أكمل الإجابة بشكل كامل قبل إرسالها
   - لا توقف الإجابة في منتصف الجملة أو الفقرة
   - تأكد من أن الإجابة تحتوي على بداية ووسط ونهاية واضحة

5. **التنسيق العام**:
   - استخدم عناوين واضحة (### للعناوين الفرعية)
   - استخدم قوائم نقطية بسيطة بدلاً من الجداول المعقدة
   - تجنب الرموز المعقدة أو التنسيق الذي قد يسبب مشاكل في العرض
`;
  } else {
    return `

[Hidden Formatting Instructions - Top Priority]

⚠️ Strict Formatting Rules:
1. **Tables**: 
   - Avoid using tables if content is complex or contains long text
   - If you must use a table, prefer bullet points instead
   - Each row must start and end with | without line breaks inside cells
   - If there's any risk of formatting issues, use bullet points instead of tables

2. **Sources**:
   - Always mention sources at the end of your response
   - Use a "📚 Sources" or "🔗 References" section
   - Include document names, course codes, or source identifiers

3. **Length & Speed**:
   - Keep responses concise and direct (3-5 paragraphs maximum)
   - Don't prolong introductions - go straight to the answer
   - If the answer is complex, break it into clear sections with headings

4. **Completeness**:
   - Complete your answer fully before sending
   - Don't stop mid-sentence or mid-paragraph
   - Ensure the answer has clear beginning, middle, and end

5. **General Formatting**:
   - Use clear headings (### for subheadings)
   - Use simple bullet points instead of complex tables
   - Avoid complex symbols or formatting that may cause display issues
`;
  }
}

export function useAgenticChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [currentThought, setCurrentThought] = useState<string>('');
  const [currentThinking, setCurrentThinking] = useState<string>(''); // For thinking process accumulation
  const [toolResults, setToolResults] = useState<ToolCall[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);
  const { toast } = useToast();
  const { user } = useAuthStore();
  const { language } = useLanguageStore();

  // Local message helpers (used for cached responses / UI consistency)
  const addLocalUserMessage = useCallback((content: string) => {
    const msg: Message = {
      id: Date.now().toString(),
      role: 'user',
      content,
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, msg]);
    return msg;
  }, []);

  const addLocalAssistantMessage = useCallback((content: string, extras?: { sources?: Source[]; toolCalls?: ToolCall[] }) => {
    const msg: Message = {
      id: (Date.now() + 1).toString(),
      role: 'assistant',
      content,
      sources: extras?.sources,
      toolCalls: extras?.toolCalls,
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, msg]);
    return msg;
  }, []);

  const sendMessage = useCallback(async (
    input: string,
    options?: {
      mode?: 'agentic' | 'rag' | 'simple';
      studentContext?: StudentContext;
      conversationId?: string;
    }
  ) => {
    const mode = options?.mode || 'agentic';
    const url = mode === 'rag' ? RAG_URL : CHAT_URL;
    
    // Validate URL
    if (!url || !url.startsWith('http')) {
      const errorMsg = `Invalid chat URL: ${url}. Please check VITE_SUPABASE_URL environment variable.`;
      console.error(`[AgenticChat] ${errorMsg}`);
      toast({
        title: 'خطأ في الإعدادات',
        description: 'عنوان الخادم غير صحيح. يرجى التحقق من الإعدادات.',
        variant: 'destructive',
      });
      throw new Error(errorMsg);
    }

    // Add user message
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
      timestamp: new Date(),
    };
    setMessages(prev => [...prev, userMessage]);
    setIsLoading(true);
    setIsStreaming(true);
    setCurrentThought('');
    // setCurrentThinking(''); // Disabled - thinking process not used
    setToolResults([]);

    // Create abort controller
    abortControllerRef.current = new AbortController();

    // Get current session token for authentication
      const { data: { session } } = await supabase.auth.getSession();
      const authToken = session?.access_token || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

      // Detect user message language - prioritize user's message language over system language
      const userMessageLanguage = detectMessageLanguage(input);
      // Always prioritize user's message language - if they write in English, respond in English
      // If they write in Arabic, use system language (which is likely Arabic)
      const responseLanguage = userMessageLanguage === 'en' ? 'en' : language;
      
      console.log(`[Language Detection] Input: "${input.substring(0, 50)}", Detected: ${userMessageLanguage}, System: ${language}, Response: ${responseLanguage}`);
      
      // Get formatting instructions based on response language
      const formattingInstructions = getFormattingInstructions(responseLanguage);
      
      // Combine user input with hidden formatting instructions
      // These instructions guide the AI but won't be visible to the user
      const enhancedUserMessage = input + formattingInstructions;
      
      console.log(`[AgenticChat] Sending request to: ${url}`);
      console.log(`[AgenticChat] Request payload:`, {
        messagesCount: messages.length + 1,
        mode,
        hasStudentContext: !!options?.studentContext,
        language: responseLanguage,
      });
      
      const requestStartTime = Date.now();
      let response: Response;
      
      try {
        console.log(`[AgenticChat] Starting fetch with ${REQUEST_TIMEOUT}ms timeout...`);
        response = await fetchWithTimeout(
          url,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({
              messages: messages.map(m => ({ role: m.role, content: m.content })).concat([
                { role: 'user', content: enhancedUserMessage }
              ]),
              mode,
              student_context: options?.studentContext,
              conversation_id: options?.conversationId,
              language: responseLanguage, // Use detected user message language or system language
              user_message_language: userMessageLanguage, // Also send detected language for backend reference
            }),
          },
          abortControllerRef.current,
          REQUEST_TIMEOUT
        );

        const requestDuration = Date.now() - requestStartTime;
        console.log(`[AgenticChat] Response received in ${requestDuration}ms, status: ${response.status}`);
      } catch (fetchError: any) {
        const requestDuration = Date.now() - requestStartTime;
        console.error(`[AgenticChat] Fetch failed after ${requestDuration}ms:`, {
          name: fetchError?.name,
          message: fetchError?.message,
          cause: fetchError?.cause,
        });
        
        // Check if it's a timeout
        if (fetchError?.message?.includes('timeout')) {
          toast({
            title: 'انتهت المهلة الزمنية',
            description: 'استغرق الرد وقتاً طويلاً. قد تكون هناك مشكلة في الخادم. يرجى المحاولة مرة أخرى.',
            variant: 'destructive',
          });
          throw new Error('Request timeout - الخادم لم يرد في الوقت المحدد');
        }
        
        // Check if request was aborted
        if (fetchError?.name === 'AbortError' || abortControllerRef.current?.signal.aborted) {
          console.log('[AgenticChat] Request was aborted');
          throw fetchError;
        }
        
        // Network error
        toast({
          title: 'خطأ في الاتصال',
          description: 'فشل الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مرة أخرى.',
          variant: 'destructive',
        });
        throw new Error('Network error - فشل الاتصال بالخادم');
      }

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unable to read error response');
        let errorData: any = {};
        try {
          errorData = JSON.parse(errorText);
        } catch {
          errorData = { error: errorText || `HTTP ${response.status}` };
        }

        console.error(`[AgenticChat] Error response (${response.status}):`, errorData);

        if (response.status === 429) {
          toast({
            title: 'تم تجاوز الحد المسموح',
            description: 'يرجى المحاولة لاحقاً',
            variant: 'destructive',
          });
          throw new Error('Rate limit exceeded');
        }

        if (response.status === 402) {
          toast({
            title: 'رصيد غير كافٍ',
            description: 'يرجى إضافة رصيد لاستخدام الذكاء الاصطناعي',
            variant: 'destructive',
          });
          throw new Error('Payment required');
        }

        const errorMessage = errorData.error || errorData.message || `فشل الإرسال (${response.status})`;
        toast({
          title: 'خطأ',
          description: errorMessage,
          variant: 'destructive',
        });
        throw new Error(errorMessage);
      }

      if (!response.body) {
        console.error('[AgenticChat] No response body received');
        toast({
          title: 'خطأ',
          description: 'لم يتم استلام رد من الخادم',
          variant: 'destructive',
        });
        throw new Error('No response body');
      }

      console.log('[AgenticChat] Starting to read response stream...');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantContent = '';
      // let thinkingContent = ''; // Disabled - thinking process not used to improve response speed
      let sources: Source[] = [];
      const tools: ToolCall[] = [];
      const assistantMessageId = (Date.now() + 1).toString();
      let streamDone = false;
      let chunksReceived = 0;
      let lastChunkTime = Date.now();

      // Stream timeout (5 minutes max)
      const streamTimeout = setTimeout(() => {
        console.warn('[AgenticChat] Stream timeout - closing stream after 5 minutes');
        reader.cancel();
        streamDone = true;
      }, 5 * 60 * 1000);

      let lastActivityTime = Date.now();
      const INACTIVITY_TIMEOUT = 120000; // 120 seconds (2 minutes) of no activity = timeout
      let inactivityCheckInterval: NodeJS.Timeout | null = null;

      try {
        // Stream reading loop
        while (true) {
          // Check if stream was cancelled due to inactivity before reading
          if (streamDone) {
            clearTimeout(streamTimeout);
            if (inactivityCheckInterval) clearInterval(inactivityCheckInterval);
            console.log('[AgenticChat] Stream marked as done (inactivity timeout), saving content...');
            
            // Save final content when stream ends due to inactivity
            if (assistantContent.trim()) {
              setMessages(prev => {
                const existing = prev.find(m => m.id === assistantMessageId);
                if (existing) {
                  return prev.map(m =>
                    m.id === assistantMessageId
                      ? { ...m, content: assistantContent, sources, toolCalls: tools }
                      : m
                  );
                }
                return prev;
              });
            }
            break;
          }
          
          // Read with timeout protection
          let readResult: ReadableStreamReadResult<Uint8Array>;
          try {
            readResult = await reader.read();
          } catch (error: any) {
            // If read fails (e.g., stream cancelled), treat as done
            console.log('[AgenticChat] Stream read cancelled or failed:', error?.message || error);
            // Save content and exit
            if (assistantContent.trim()) {
              setMessages(prev => {
                const existing = prev.find(m => m.id === assistantMessageId);
                if (existing) {
                  return prev.map(m =>
                    m.id === assistantMessageId
                      ? { ...m, content: assistantContent, sources, toolCalls: tools }
                      : m
                  );
                }
                return prev;
              });
            }
            break;
          }
          
          const { done, value } = readResult;
          
          if (done) {
            clearTimeout(streamTimeout);
            if (inactivityCheckInterval) clearInterval(inactivityCheckInterval);
            console.log(`[AgenticChat] Stream completed. Total chunks: ${chunksReceived}, Content length: ${assistantContent.length}`);
            
            // Final update to ensure last content is saved
            if (assistantContent.trim()) {
              setMessages(prev => {
                const existing = prev.find(m => m.id === assistantMessageId);
                if (existing) {
                  return prev.map(m =>
                    m.id === assistantMessageId
                      ? { ...m, content: assistantContent, sources, toolCalls: tools }
                      : m
                  );
                }
                return prev;
              });
            }
            break;
          }
          
          if (streamDone) {
            clearTimeout(streamTimeout);
            if (inactivityCheckInterval) clearInterval(inactivityCheckInterval);
            console.log('[AgenticChat] Stream marked as done, exiting...');
            break;
          }
          
          chunksReceived++;
          lastActivityTime = Date.now();
          const chunkDelay = Date.now() - lastChunkTime;
          lastChunkTime = Date.now();
          
          if (chunksReceived === 1) {
            console.log('[AgenticChat] First chunk received, starting stream processing...');
            
            // Start inactivity check
            inactivityCheckInterval = setInterval(() => {
              const inactiveTime = Date.now() - lastActivityTime;
              if (inactiveTime > INACTIVITY_TIMEOUT && !streamDone) {
                console.warn(`[AgenticChat] Stream inactive for ${inactiveTime}ms - ending stream`);
                // End stream if inactive for too long
                streamDone = true;
                reader.cancel().catch(err => console.warn('[AgenticChat] Error cancelling reader:', err));
                clearInterval(inactivityCheckInterval!);
              }
            }, 5000);
          }

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n');

          for (const line of lines) {
          // Handle [DONE] message to stop streaming
          if (line.trim() === 'data: [DONE]' || line.trim() === '[DONE]' || line.trim().endsWith('[DONE]')) {
            streamDone = true;
            // Ensure final content is saved before exiting
            if (assistantContent.trim()) {
              setMessages(prev => {
                const existing = prev.find(m => m.id === assistantMessageId);
                if (existing) {
                  return prev.map(m =>
                    m.id === assistantMessageId
                      ? { ...m, content: assistantContent, sources, toolCalls: tools }
                      : m
                  );
                }
                return prev;
              });
            }
            break; // Exit the inner loop when stream is done
          }
          
          if (line.startsWith('data: ') && line !== 'data: [DONE]') {
            const jsonStr = line.slice(6).trim();
            if (!jsonStr || jsonStr === '[DONE]') continue;

            try {
              const data = JSON.parse(jsonStr);

              // Thinking process removed completely
              if (data.type === 'thinking' && data.thinking) {
                // Skip thinking chunks completely
                continue;
              }

              // Handle tool results
              if (data.type === 'tool_result') {
                tools.push({ name: data.tool, result: data.result });
                setToolResults([...tools]);
                setCurrentThought(language === 'ar' ? `تنفيذ أداة: ${data.tool}` : `Executing tool: ${data.tool}`);
              }
              // Handle tool calls
              else if (data.type === 'tool_call') {
                const toolCalls = data.tool_calls || [];
                // Process tool calls if needed
              }
              // Handle sources
              else if (data.type === 'sources') {
                sources = data.sources;
              }
              // Handle content
              else if (data.content || (data.type === 'content' && data.content)) {
                const content = data.content;
                if (content) {
                  assistantContent += content;

                  // Update thoughts based on content markers
                  if (data.content.includes('[PLAN]')) {
                    setCurrentThought(language === 'ar' ? 'التخطيط...' : 'Planning...');
                  } else if (data.content.includes('[EXECUTE]')) {
                    setCurrentThought(language === 'ar' ? 'التنفيذ...' : 'Executing...');
                  } else if (data.content.includes('[REFLECT]')) {
                    setCurrentThought(language === 'ar' ? 'المراجعة...' : 'Reviewing...');
                  } else if (data.content.includes('[ANSWER]')) {
                    setCurrentThought('');
                  }

                  // Update assistant message
                  setMessages(prev => {
                    const existing = prev.find(m => m.id === assistantMessageId);
                    if (existing) {
                      return prev.map(m =>
                        m.id === assistantMessageId
                          ? { ...m, content: assistantContent, sources, toolCalls: tools }
                          : m
                      );
                    }
                    return [
                      ...prev,
                      {
                        id: assistantMessageId,
                        role: 'assistant',
                        content: assistantContent,
                        sources,
                        toolCalls: tools,
                        timestamp: new Date(),
                      },
                    ];
                  });
                }
              }
              // Handle standard OpenAI format
              else if (data.choices?.[0]?.delta?.content) {
                assistantContent += data.choices[0].delta.content;

                setMessages(prev => {
                  const existing = prev.find(m => m.id === assistantMessageId);
                  if (existing) {
                    return prev.map(m =>
                      m.id === assistantMessageId
                        ? { ...m, content: assistantContent }
                        : m
                    );
                  }
                  return [
                    ...prev,
                    {
                      id: assistantMessageId,
                      role: 'assistant',
                      content: assistantContent,
                      timestamp: new Date(),
                    },
                  ];
                });
              }
            } catch (e) {
              // Log parse errors for debugging
              if (e instanceof Error && jsonStr.length > 0) {
                console.warn(`[AgenticChat] Failed to parse JSON chunk:`, jsonStr.substring(0, 100), e.message);
              }
            }
          } else if (line.trim() && !line.startsWith('data:')) {
            // Handle non-data lines (might be empty lines or partial data)
            // This can happen if stream is interrupted
            console.debug(`[AgenticChat] Received non-data line:`, line.substring(0, 50));
          }
        }
        
        // Break from outer loop if stream is done
        if (streamDone) break;
      }
      
      // Cleanup
      clearTimeout(streamTimeout);
      if (inactivityCheckInterval) clearInterval(inactivityCheckInterval);

      setCurrentThought('');
      // setCurrentThinking(''); // Disabled - thinking process not used
      
      // Final check - ensure content is saved even if stream didn't complete properly
      if (assistantContent.trim() && chunksReceived > 0) {
        setMessages(prev => {
          const existing = prev.find(m => m.id === assistantMessageId);
          if (existing && existing.content !== assistantContent) {
            // Update if content changed
            return prev.map(m =>
              m.id === assistantMessageId
                        ? { ...m, content: assistantContent, sources, toolCalls: tools }
                : m
            );
          }
          return prev;
        });
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        console.log('[AgenticChat] Request aborted by user');
        // Save partial content if available
        if (assistantContent.trim()) {
          setMessages(prev => {
            const existing = prev.find(m => m.id === assistantMessageId);
            if (existing) {
              return prev.map(m =>
                m.id === assistantMessageId
                  ? { ...m, content: assistantContent + '\n\n[الإجابة غير مكتملة - تم الإلغاء]' }
                  : m
              );
            }
            return prev;
          });
        }
      } else {
        console.error('[AgenticChat] Error details:', {
          name: error.name,
          message: error.message,
          stack: error.stack,
        });
        
        // Save partial content if available
        if (assistantContent.trim() && chunksReceived > 0) {
          console.log('[AgenticChat] Saving partial content before error');
          setMessages(prev => {
            const existing = prev.find(m => m.id === assistantMessageId);
            if (existing) {
              return prev.map(m =>
                m.id === assistantMessageId
                  ? { ...m, content: assistantContent + '\n\n[⚠️ تم انقطاع الاتصال - الإجابة غير مكتملة]' }
                  : m
              );
            }
            return prev;
          });
        }
        
        toast({
          title: 'خطأ',
          description: error.message || 'حدث خطأ أثناء الإرسال. تحقق من اتصال الإنترنت وحاول مرة أخرى.',
          variant: 'destructive',
        });
      }
    } finally {
      setIsLoading(false);
      setIsStreaming(false);
      abortControllerRef.current = null;
      console.log('[AgenticChat] Request finished, states reset');
    }
  }, [messages, toast, language, user]);

  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsStreaming(false);
      setIsLoading(false);
    }
  }, []);

  const clearMessages = useCallback(() => {
    setMessages([]);
    setToolResults([]);
    setCurrentThought('');
    // setCurrentThinking(''); // Disabled - thinking process not used
  }, []);

  const setInitialMessages = useCallback((msgs: Message[]) => {
    setMessages(msgs);
  }, []);

  return {
    messages,
    isLoading,
    isStreaming,
    currentThought,
    currentThinking,
    toolResults,
    sendMessage,
    stopGeneration,
    clearMessages,
    setInitialMessages,
    addLocalUserMessage,
    addLocalAssistantMessage,
  };
}
