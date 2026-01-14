import { motion } from 'framer-motion';
import { Bot, User, Copy, Check, Sparkles, BookOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguageStore } from '@/stores/languageStore';
import { useAppSettings } from '@/hooks/useAppSettings';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { useState, useMemo, forwardRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ThinkingProcess } from './ThinkingProcess';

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

interface ChatMessageProps {
  role: 'user' | 'assistant';
  content: string;
  isStreaming?: boolean;
  sources?: Source[];
  thinking?: string; // Added thinking process
}

// Function to fix specific content errors (course codes, broken text, etc.)
function fixContentErrors(text: string): string {
  if (!text) return '';
  
  let fixed = text;
  
  // Fix broken course codes like "CIAC.8.B)" to proper format
  // This handles cases where course code is incomplete
  fixed = fixed.replace(/CIAC\.8\.B\)/g, 'CIAC.8.04');
  fixed = fixed.replace(/CIAC\.8\.B([^0-9])/g, 'CIAC.8.04$1');
  
  // Fix broken course name like "CIAC.8. العميق" to full name
  fixed = fixed.replace(/CIAC\.8\.\s*العميق/g, 'مدخل إلى التعلم العميق (CIAC.8.04)');
  
  // Fix broken text "3مر في هذا الأداء" to "استمر في هذا الأداء"
  fixed = fixed.replace(/3مر\s+في\s+هذا\s+الأداء/g, 'استمر في هذا الأداء');
  fixed = fixed.replace(/3مر/g, 'استمر');
  
  // Fix incomplete sentences with missing text before "**ابحث عن"
  // Example: "استمع إلى بودكاست ومحاضرات  **ابحث عن جلسات تدريبية عملية**"
  // Should be: "استمع إلى بودكاست ومحاضرات مسجلة عن مفاهيم الذكاء الاصطناعي. **ابحث عن جلسات تدريبية عملية**"
  fixed = fixed.replace(/استمع\s+إلى\s+بودكاست\s+ومحاضرات\s+\s*\*\*ابحث\s+عن\s+جلسات\s+تدريبية\s+عملية/g, 
    'استمع إلى بودكاست ومحاضرات مسجلة عن مفاهيم الذكاء الاصطناعي وتعلم الآلة. **ابحث عن جلسات تدريبية عملية**');
  
  // Fix any other incomplete course code patterns
  fixed = fixed.replace(/CIAC\.([0-9])\.([A-Z])(\)|$|,|\.|\s)/g, (match, num, letter, end) => {
    // Try to guess the correct code based on context
    if (letter === 'B') return `CIAC.${num}.04${end}`;
    if (letter === 'A') return `CIAC.${num}.01${end}`;
    return match; // Keep original if can't determine
  });
  
  // Fix any broken markdown formatting issues
  // Fix cases where there's text missing before bold markers
  fixed = fixed.replace(/([^\s])\s{2,}\*\*([^\\*]{5,})\*\*/g, '$1. **$2**');
  
  return fixed;
}

// Function to convert markdown tables to formatted lists
function convertTableToList(text: string): string {
  // Match markdown tables
  const tableRegex = /(\|[^|\n]+\|(?:\n\|[:\-| ]+\|)?(?:\n\|[^|\n]+\|)+)/g;
  
  return text.replace(tableRegex, (tableMatch) => {
    const lines = tableMatch.trim().split('\n').filter(line => line.trim());
    
    // Skip if it's not a proper table (less than 2 data rows)
    if (lines.length < 2) return tableMatch;
    
    // Skip separator line (the |---| line)
    const dataLines = lines.filter(line => !/^[\|\s\-:]+$/.test(line));
    
    if (dataLines.length < 2) return tableMatch;
    
    // Extract headers (first line)
    const headerLine = dataLines[0];
    const headers = headerLine.split('|').map(h => h.trim()).filter(h => h);
    
    // Extract data rows (rest)
    const dataRows = dataLines.slice(1).map(line => {
      return line.split('|').map(cell => cell.trim()).filter(cell => cell);
    });
    
    // Convert to formatted list
    let result = '\n\n';
    
    // For simple 2-column tables, use a simple list
    if (headers.length === 2 && dataRows.length > 0 && dataRows[0].length === 2) {
      dataRows.forEach(row => {
        if (row.length >= 2) {
          result += `• **${row[0]}**: ${row[1]}\n`;
        }
      });
      return result + '\n';
    }
    
    // For multi-column tables, create a more structured format
    dataRows.forEach((row, idx) => {
      if (row.length > 0) {
        result += `\n**${row[0] || `عنصر ${idx + 1}`}**:\n`;
        headers.slice(1).forEach((header, colIdx) => {
          if (row[colIdx + 1]) {
            result += `  • ${header}: ${row[colIdx + 1]}\n`;
          }
        });
      }
    });
    
    return result + '\n';
  });
}

// Function to clean content from unwanted markdown and code references
function cleanContent(text: string): string {
  if (!text) return '';
  
  // First fix specific errors, then clean general issues
  let cleaned = fixContentErrors(text);
  
  // Remove function call patterns like get_my_course_grades(course_name='...')
  cleaned = cleaned.replace(/get_\w+\([^)]*\)/g, '');
  
  // Remove code-like patterns that appear standalone (but keep actual code blocks)
  // Remove lines like "function_name(param='value'): you can use..."
  cleaned = cleaned.replace(/^([a-z_]+)\([^)]*\):.*$/gm, '');
  
  // Remove standalone code function calls in text
  cleaned = cleaned.replace(/\b([a-z_]+)\([^)]*\)(?:\s*[.,:])?/g, '');
  
  // Convert markdown tables to formatted lists (before other markdown fixes)
  cleaned = convertTableToList(cleaned);
  
  // Remove malformed table markers and pipes
  cleaned = cleaned.replace(/\|\s*\|\s*\|/g, '');
  cleaned = cleaned.replace(/^\|\s*[-:| ]+\s*\|/gm, '');
  
  // Remove standalone pipe characters that might be left over
  cleaned = cleaned.replace(/([^\n])\|\s*$/gm, '$1');
  cleaned = cleaned.replace(/^\|\s*([^\n])/gm, '$1');
  
  // Fix malformed bold markers - fix cases like "text**" to "**text**" or remove if malformed
  // Fix cases where ** appears at end of word without opening
  cleaned = cleaned.replace(/([^\*])\*\*(\s|$)/g, '$1 $2');
  
  // Fix cases where ** appears at start of word without closing
  cleaned = cleaned.replace(/(^|\s)\*\*([^\*])/g, '$1$2');
  
  // Remove standalone ** markers on their own lines
  cleaned = cleaned.replace(/^\s*\*\*\s*$/gm, '');
  
  // Clean up ** markers that seem to be formatting mistakes
  // Keep ** for short emphasis (less than 40 chars) but remove for long text
  cleaned = cleaned.replace(/\*\*([^*\n]{40,})\*\*/g, '$1');
  
  // Fix cases where text has ** at the end incorrectly (like "الألعاب**")
  cleaned = cleaned.replace(/(\S+)\*\*(\s|$|\.|,|:)/g, '**$1**$2');
  
  // Remove ** markers that appear at the start/end of lines without proper context
  cleaned = cleaned.replace(/^\*\*\s+/gm, '');
  cleaned = cleaned.replace(/\s+\*\*$/gm, '');
  
  // Fix double spacing
  cleaned = cleaned.replace(/  +/g, ' ');
  
  // Clean up multiple consecutive empty lines
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
  
  // Remove leading/trailing whitespace
  cleaned = cleaned.trim();
  
  // Ensure proper spacing between paragraphs
  cleaned = cleaned.replace(/([.!?])\n([A-Zأ-ي])/g, '$1\n\n$2');
  
  return cleaned;
}

export const ChatMessage = forwardRef<HTMLDivElement, ChatMessageProps>(({ role, content, isStreaming, sources = [], thinking }, ref) => {
  const { language } = useLanguageStore();
  const { settings } = useAppSettings();
  const isUser = role === 'user';
  const isRTL = language === 'ar';
  const [copied, setCopied] = useState(false);

  // Chat logo settings for assistant messages
  const chatLogoUrl = settings?.chat_logo_url || settings?.logo_url;
  const chatLogoBg = settings?.chat_logo_bg || 'hsl(var(--secondary))';
  const chatLogoTransparent = settings?.chat_logo_transparent === 'true';
  // Use larger size for messages - at least 40px, but respect user settings if larger
  const userLogoSize = settings?.chat_logo_size ? Number(settings.chat_logo_size) : null;
  const chatLogoSize = Math.max(userLogoSize || 42, 40);
  const chatLogoAnimation = settings?.chat_logo_animation || 'pulse';

  // Clean and process content
  const cleanedContent = useMemo(() => {
    if (!content) return '';
    return cleanContent(content);
  }, [content]);

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={cn(
        'group flex gap-3 py-3',
        isUser ? 'flex-row-reverse' : 'flex-row'
      )}
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* Avatar */}
      <motion.div
        className={cn(
          'flex shrink-0 items-center justify-center rounded-full overflow-hidden',
          isUser 
            ? 'h-9 w-9 shadow-md bg-gradient-to-br from-primary to-primary/80 text-primary-foreground' 
            : ''
        )}
        style={!isUser ? {
          backgroundColor: chatLogoTransparent ? 'transparent' : chatLogoBg,
          width: `${chatLogoSize}px`,
          height: `${chatLogoSize}px`,
          minWidth: `${chatLogoSize}px`,
          minHeight: `${chatLogoSize}px`
        } : {}}
        animate={!isUser ? (
          chatLogoAnimation === 'pulse' ? { scale: [1, 1.05, 1] } :
          chatLogoAnimation === 'bounce' ? { y: [0, -4, 0] } :
          chatLogoAnimation === 'spin' ? { rotate: [0, 360] } :
          chatLogoAnimation === 'scale' ? { scale: [1, 1.1, 1] } :
          chatLogoAnimation === 'float' ? { y: [0, -6, 0] } :
          {}
        ) : {}}
        transition={!isUser ? (
          chatLogoAnimation === 'spin' ? { duration: 3, repeat: Infinity, ease: 'linear' } :
          chatLogoAnimation !== 'none' ? { duration: 2, repeat: Infinity, ease: 'easeInOut' } :
          { type: "spring", stiffness: 400 }
        ) : { type: "spring", stiffness: 400 }}
        whileHover={{ scale: 1.05 }}
      >
        {isUser ? (
          <User className="h-4 w-4" />
        ) : (
          chatLogoUrl ? (
            <img 
              src={chatLogoUrl} 
              alt="Chat Logo" 
              className="object-contain"
              style={{ 
                width: `${chatLogoSize * 0.85}px`,
                height: `${chatLogoSize * 0.85}px`
              }}
            />
          ) : (
            <motion.div
              className="bg-gradient-to-br from-cyan-500 to-secondary text-white flex h-9 w-9 items-center justify-center rounded-full"
              animate={isStreaming ? { rotate: [0, 10, -10, 0] } : {}}
              transition={{ duration: 0.5, repeat: isStreaming ? Infinity : 0 }}
            >
              <Sparkles className="h-4 w-4" />
            </motion.div>
          )
        )}
      </motion.div>

      {/* Message */}
      <div className={cn(
        "flex flex-col gap-1 min-w-0",
        isRTL ? "items-end" : "items-start",
        isUser ? "max-w-[85%]" : "max-w-[90%]"
      )}>
        <motion.div
          className={cn(
            'relative rounded-2xl px-4 py-3 overflow-hidden w-full',
            isUser
              ? 'bg-gradient-to-br from-primary to-primary/80 text-primary-foreground rounded-tr-md'
              : 'bg-card/60 border border-border/20 backdrop-blur-sm rounded-tl-md'
          )}
          whileHover={{ scale: 1.002 }}
          transition={{ type: "spring", stiffness: 400 }}
          dir={isRTL ? 'rtl' : 'ltr'}
        >
          <div 
            className={cn(
              "prose prose-sm max-w-none break-words",
              isUser ? "prose-invert" : "dark:prose-invert",
              "prose-p:my-2 prose-headings:my-3 prose-ul:my-2 prose-ol:my-2"
            )} 
            style={{ 
              wordBreak: 'break-word', 
              overflowWrap: 'anywhere',
              direction: isRTL ? 'rtl' : 'ltr',
              textAlign: isRTL ? 'right' : 'left',
              fontFamily: isRTL ? 'var(--font-arabic), system-ui' : 'system-ui'
            }}
          >
            {isUser ? (
              <p 
                className="m-0 whitespace-pre-wrap text-sm leading-relaxed break-words" 
                style={{ 
                  wordBreak: 'break-word', 
                  overflowWrap: 'anywhere',
                  direction: isRTL ? 'rtl' : 'ltr',
                  textAlign: isRTL ? 'right' : 'left'
                }}
              >
                {content}
              </p>
            ) : (
              <ReactMarkdown
                remarkPlugins={[remarkMath]}
                rehypePlugins={[rehypeKatex]}
                skipHtml={true}
                unwrapDisallowed={true}
                allowedElements={['p', 'ul', 'ol', 'li', 'code', 'pre', 'strong', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'a', 'blockquote', 'br', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr']}
                components={{
                  p: ({ children }) => {
                    // Check if paragraph is empty or contains only whitespace
                    const content = String(children).trim();
                    if (!content || content === '') return null;
                    
                    return (
                      <p 
                        className="m-0 mb-3 last:mb-0 text-sm leading-relaxed break-words" 
                        style={{ 
                          wordBreak: 'break-word', 
                          overflowWrap: 'anywhere',
                          direction: isRTL ? 'rtl' : 'ltr',
                          textAlign: isRTL ? 'right' : 'left',
                          lineHeight: '1.7'
                        }}
                      >
                        {children}
                      </p>
                    );
                  },
                  ul: ({ children }) => (
                    <ul 
                      className={cn(
                        "my-3 space-y-1.5",
                        isRTL ? "mr-6 ml-0" : "ml-6 mr-0",
                        "list-disc"
                      )}
                      style={{ direction: isRTL ? 'rtl' : 'ltr' }}
                    >
                      {children}
                    </ul>
                  ),
                  ol: ({ children }) => (
                    <ol 
                      className={cn(
                        "my-3 space-y-1.5",
                        isRTL ? "mr-6 ml-0" : "ml-6 mr-0",
                        "list-decimal"
                      )}
                      style={{ direction: isRTL ? 'rtl' : 'ltr' }}
                    >
                      {children}
                    </ol>
                  ),
                  li: ({ children }) => (
                    <li 
                      className={cn(
                        "text-sm leading-relaxed",
                        isRTL ? "mr-2" : "ml-2"
                      )}
                      style={{ direction: isRTL ? 'rtl' : 'ltr', textAlign: isRTL ? 'right' : 'left' }}
                    >
                      {children}
                    </li>
                  ),
                  code: ({ className, children, ...props }: any) => {
                    const isInline = !className;
                    if (isInline) {
                      return (
                        <code 
                          className="rounded bg-muted/50 px-1.5 py-0.5 text-xs font-mono" 
                          style={{ direction: 'ltr', textAlign: 'left' }}
                        >
                          {children}
                        </code>
                      );
                    }
                    return (
                      <code 
                        className={cn("rounded-lg bg-muted/30 p-3 block text-xs font-mono overflow-x-auto", className)}
                        style={{ direction: 'ltr', textAlign: 'left' }}
                        {...props}
                      >
                        {children}
                      </code>
                    );
                  },
                  pre: ({ children }) => (
                    <pre 
                      className="my-3 overflow-x-auto rounded-lg bg-muted/30 p-3 backdrop-blur-sm text-xs break-words whitespace-pre-wrap border border-border/20"
                      style={{ direction: 'ltr', textAlign: 'left' }}
                    >
                      {children}
                    </pre>
                  ),
                  strong: ({ children }) => (
                    <strong className="font-semibold text-secondary">{children}</strong>
                  ),
                  em: ({ children }) => <em className="italic">{children}</em>,
                  h1: ({ children }) => (
                    <h1 
                      className={cn(
                        "text-lg font-bold mb-3 mt-4 first:mt-0",
                        isRTL ? "text-right" : "text-left"
                      )}
                      style={{ direction: isRTL ? 'rtl' : 'ltr', textAlign: isRTL ? 'right' : 'left' }}
                    >
                      {children}
                    </h1>
                  ),
                  h2: ({ children }) => (
                    <h2 
                      className={cn(
                        "text-base font-bold mb-2 mt-3 first:mt-0",
                        isRTL ? "text-right" : "text-left"
                      )}
                      style={{ direction: isRTL ? 'rtl' : 'ltr', textAlign: isRTL ? 'right' : 'left' }}
                    >
                      {children}
                    </h2>
                  ),
                  h3: ({ children }) => (
                    <h3 
                      className={cn(
                        "text-sm font-semibold mb-2 mt-3 first:mt-0",
                        isRTL ? "text-right" : "text-left"
                      )}
                      style={{ direction: isRTL ? 'rtl' : 'ltr', textAlign: isRTL ? 'right' : 'left' }}
                    >
                      {children}
                    </h3>
                  ),
                  h4: ({ children }) => (
                    <h4 
                      className={cn(
                        "text-sm font-medium mb-2 mt-2 first:mt-0",
                        isRTL ? "text-right" : "text-left"
                      )}
                      style={{ direction: isRTL ? 'rtl' : 'ltr', textAlign: isRTL ? 'right' : 'left' }}
                    >
                      {children}
                    </h4>
                  ),
                  h5: ({ children }) => (
                    <h5 
                      className={cn(
                        "text-xs font-semibold mb-1.5 mt-2 first:mt-0",
                        isRTL ? "text-right" : "text-left"
                      )}
                      style={{ direction: isRTL ? 'rtl' : 'ltr', textAlign: isRTL ? 'right' : 'left' }}
                    >
                      {children}
                    </h5>
                  ),
                  h6: ({ children }) => (
                    <h6 
                      className={cn(
                        "text-xs font-medium mb-1 mt-2 first:mt-0",
                        isRTL ? "text-right" : "text-left"
                      )}
                      style={{ direction: isRTL ? 'rtl' : 'ltr', textAlign: isRTL ? 'right' : 'left' }}
                    >
                      {children}
                    </h6>
                  ),
                  a: ({ href, children }) => (
                    <a 
                      href={href} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="text-secondary underline hover:no-underline"
                    >
                      {children}
                    </a>
                  ),
                  blockquote: ({ children }) => (
                    <blockquote 
                      className={cn(
                        "my-2 italic text-muted-foreground border-secondary/50",
                        isRTL ? "border-l-2 pl-3 pr-0" : "border-r-2 pr-3 pl-0"
                      )}
                      style={{ direction: isRTL ? 'rtl' : 'ltr' }}
                    >
                      {children}
                    </blockquote>
                  ),
                  table: ({ children }) => (
                    <div className={cn(
                      "overflow-x-auto my-4",
                      "rounded-lg border border-border/50",
                      "bg-gradient-to-br from-card/80 to-card/60",
                      "shadow-lg shadow-black/5",
                      "backdrop-blur-sm",
                      isRTL ? "text-right" : "text-left"
                    )} dir={isRTL ? 'rtl' : 'ltr'}>
                      <div className="min-w-full inline-block">
                        <table className={cn(
                          "w-full border-collapse",
                          "table-auto"
                        )} style={{ tableLayout: 'auto', minWidth: '100%' }}>
                          {children}
                        </table>
                      </div>
                    </div>
                  ),
                  thead: ({ children }) => (
                    <thead className={cn(
                      "bg-gradient-to-r from-primary/10 via-primary/8 to-primary/5",
                      "border-b-2 border-primary/30",
                      isRTL ? "text-right" : "text-left"
                    )}>
                      {children}
                    </thead>
                  ),
                  tbody: ({ children }) => (
                    <tbody className={cn(
                      "bg-card/40 divide-y divide-border/30",
                      isRTL ? "text-right" : "text-left"
                    )}>
                      {children}
                    </tbody>
                  ),
                  tr: ({ children }) => (
                    <tr className={cn(
                      "hover:bg-muted/50 transition-colors duration-150",
                      "border-b border-border/30 last:border-b-0",
                      "even:bg-muted/20"
                    )}>
                      {children}
                    </tr>
                  ),
                  th: ({ children, align: propAlign, className, ...props }: any) => {
                    // Detect alignment from props.align (from markdown table alignment)
                    // Markdown uses: left (default), center (:---:), right (---:)
                    const align = propAlign || (isRTL ? 'right' : 'left');
                    const isCenter = align === 'center';
                    const isRight = align === 'right';
                    
                    return (
                      <th 
                        className={cn(
                          "px-5 py-3.5 text-xs font-bold text-foreground",
                          "uppercase tracking-wider",
                          "border-b-2 border-primary/40",
                          "first:rounded-tl-lg last:rounded-tr-lg",
                          isRTL ? "last:rounded-tl-lg last:rounded-tr-none first:rounded-tr-lg first:rounded-tl-none" : "",
                          isCenter ? "text-center" : isRight ? "text-right" : isRTL ? "text-right" : "text-left",
                          className
                        )}
                        style={{ 
                          textAlign: isCenter ? 'center' : (isRight ? 'right' : (isRTL ? 'right' : 'left')), 
                          direction: isRTL ? 'rtl' : 'ltr',
                          whiteSpace: 'nowrap',
                          fontWeight: 600
                        }}
                        align={align}
                        {...props}
                      >
                        {children}
                      </th>
                    );
                  },
                  td: ({ children, align: propAlign, className, ...props }: any) => {
                    // Check if content should wrap (for longer text)
                    const content = String(children || '').trim();
                    const isNumeric = /^[\d\s\-+.,%]+$/.test(content);
                    const shouldWrap = content.length > 35 || (content.includes(' ') && content.length > 25);
                    
                    // Detect alignment from props.align (from markdown table alignment)
                    // Markdown uses: left (default), center (:---:), right (---:)
                    const align = propAlign || (isRTL ? 'right' : 'left');
                    const isCenter = align === 'center';
                    const isRight = align === 'right';
                    
                    // Determine final alignment
                    // Priority: markdown align > numeric detection > RTL/LTR
                    let finalAlign: 'left' | 'center' | 'right';
                    if (isCenter) {
                      finalAlign = 'center';
                    } else if (isRight) {
                      finalAlign = 'right';
                    } else if (isNumeric && !propAlign) {
                      // Auto-align numbers to right if no explicit alignment
                      finalAlign = 'right';
                    } else {
                      finalAlign = isRTL ? 'right' : 'left';
                    }
                    
                    return (
                      <td 
                        className={cn(
                          "px-5 py-3 text-sm text-foreground/90",
                          shouldWrap ? "whitespace-normal break-words" : "whitespace-nowrap",
                          isNumeric && "font-mono tabular-nums",
                          isCenter ? "text-center" : isRight ? "text-right" : isRTL ? "text-right" : "text-left",
                          className
                        )}
                        style={{ 
                          textAlign: finalAlign, 
                          direction: isRTL ? 'rtl' : 'ltr',
                          wordBreak: shouldWrap ? 'break-word' : 'normal',
                          lineHeight: shouldWrap ? '1.6' : '1.4',
                          verticalAlign: 'middle'
                        }}
                        align={align}
                        {...props}
                      >
                        {children}
                      </td>
                    );
                  },
                  hr: () => (
                    <hr className="my-3 border-border/30" />
                  ),
                }}
              >
                {cleanedContent}
              </ReactMarkdown>
            )}
          </div>
          
          {/* Streaming indicator */}
          {isStreaming && (
            <motion.div 
              className={cn(
                "flex gap-1 mt-2",
                isRTL ? "flex-row-reverse" : "flex-row"
              )}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
            >
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className="h-1.5 w-1.5 rounded-full bg-secondary"
                  animate={{
                    y: [0, -4, 0],
                    opacity: [0.5, 1, 0.5],
                  }}
                  transition={{
                    duration: 0.6,
                    repeat: Infinity,
                    delay: i * 0.15,
                  }}
                />
              ))}
            </motion.div>
          )}
        </motion.div>
        
        {/* Thinking Process Section - DISABLED for faster response */}
        {/* {!isUser && thinking && (
          <ThinkingProcess thinking={thinking} />
        )} */}

        {/* Sources Section */}
        {!isUser && sources && sources.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.1 }}
            className={cn(
              "mt-4 pt-4 border-t border-border/30",
              isRTL ? "text-right" : "text-left"
            )}
            dir={isRTL ? 'rtl' : 'ltr'}
          >
            <div className={cn(
              "flex items-center gap-2 mb-3",
              isRTL ? "flex-row-reverse" : "flex-row"
            )}>
              <BookOpen className="h-4 w-4 text-primary" />
              <h4 className="text-xs font-semibold text-foreground">
                {isRTL ? '📌 المصادر' : '📌 Sources'}
              </h4>
            </div>
            <div className={cn(
              "space-y-2",
              isRTL ? "text-right" : "text-left"
            )}>
              {sources
                .sort((a, b) => (b.score || 0) - (a.score || 0)) // Sort by relevance score
                .filter(source => (source.score || 0) > 0.2) // Only show sources with decent relevance
                .map((source, idx) => {
                // Build comprehensive source display name
                const displayName = source.title_ar || source.title || source.name || source.code || `المصدر ${idx + 1}`;
                
                // Build detailed source information
                const sourceTypeLabel = source.type || source.category;
                const sourceInfo: string[] = [];
                
                if (source.code) {
                  sourceInfo.push(`رمز: ${source.code}`);
                }
                if (source.category) {
                  const categoryMap: Record<string, string> = {
                    'regulations': 'اللائحة الداخلية',
                    'course_descriptions': 'توصيف المقررات',
                    'faq': 'الأسئلة الشائعة',
                    'general': 'مستند عام'
                  };
                  sourceInfo.push(categoryMap[source.category] || source.category);
                }
                if (source.file_name) {
                  sourceInfo.push(`الملف: ${source.file_name}`);
                }
                if (source.page_number) {
                  sourceInfo.push(`الصفحة: ${source.page_number}`);
                }
                if (source.department) {
                  sourceInfo.push(`القسم: ${source.department}`);
                }
                
                // Calculate relevance percentage (normalize score)
                const relevancePercent = source.score 
                  ? source.score > 1 
                    ? Math.min(Math.round((source.score / 30) * 100), 100) // Normalize high scores
                    : Math.round(source.score * 100)
                  : 0;
                
                return (
                  <Card
                    key={idx}
                    className={cn(
                      "p-3 bg-muted/40 border-border/30 hover:bg-muted/60 transition-colors",
                      isRTL ? "text-right" : "text-left"
                    )}
                    dir={isRTL ? 'rtl' : 'ltr'}
                  >
                    <div className="space-y-2">
                      {/* Source Title */}
                      <div className="font-semibold text-foreground text-sm leading-tight">
                        {displayName}
                      </div>
                      
                      {/* Source Details */}
                      {sourceInfo.length > 0 && (
                        <div className="text-muted-foreground text-xs flex flex-wrap gap-2 items-center">
                          {source.code && (
                            <span className={cn(
                              "px-2 py-0.5 rounded bg-primary/10 text-primary font-mono text-[11px]",
                              isRTL ? "mr-0" : "ml-0"
                            )}>
                              {source.code}
                            </span>
                          )}
                          {sourceInfo.map((info, infoIdx) => (
                            <span key={infoIdx} className="text-muted-foreground/80">
                              {info}
                            </span>
                          ))}
                        </div>
                      )}
                      
                      {/* Source Excerpt (if available) */}
                      {source.excerpt && (
                        <div className="text-xs text-muted-foreground/70 italic line-clamp-2 leading-relaxed">
                          "{source.excerpt}"
                        </div>
                      )}
                      
                      {/* Relevance Score */}
                      {relevancePercent > 0 && (
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                            <div 
                              className={cn(
                                "h-full transition-all",
                                relevancePercent >= 70 ? "bg-green-500" :
                                relevancePercent >= 50 ? "bg-primary" :
                                "bg-yellow-500"
                              )}
                              style={{ width: `${relevancePercent}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-muted-foreground font-medium min-w-[40px]">
                            {isRTL 
                              ? `${relevancePercent}% صلة` 
                              : `${relevancePercent}% match`
                            }
                          </span>
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* Copy button - now available for both user and assistant messages */}
        {content && !isStreaming && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className={cn(
              "opacity-0 group-hover:opacity-100 transition-opacity",
              isRTL ? "flex-row-reverse" : "flex-row"
            )}
          >
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCopy}
              className={cn(
                "h-6 px-2 text-xs text-muted-foreground hover:text-foreground gap-1",
                isRTL ? "flex-row-reverse" : "flex-row"
              )}
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3" />
                  <span>{isRTL ? 'تم النسخ' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>{isRTL ? 'نسخ' : 'Copy'}</span>
                </>
              )}
            </Button>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
});

ChatMessage.displayName = 'ChatMessage';
