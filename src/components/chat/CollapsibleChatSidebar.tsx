import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MessageSquare, Plus, Trash2, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useLanguageStore } from '@/stores/languageStore';
import { cn } from '@/lib/utils';

interface Conversation {
  id: string;
  title: string;
  updated_at: string;
}

interface CollapsibleChatSidebarProps {
  conversations: Conversation[];
  currentConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  isOpen: boolean;
  onToggle: () => void;
}

// Fuzzy search function
function fuzzySearch(query: string, text: string): boolean {
  if (!query) return true;
  const normalizedQuery = query.toLowerCase().trim();
  const normalizedText = text.toLowerCase();
  if (normalizedText.includes(normalizedQuery)) return true;
  const queryWords = normalizedQuery.split(/\s+/);
  return queryWords.every(word => normalizedText.includes(word));
}

export function CollapsibleChatSidebar({
  conversations,
  currentConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  isOpen,
  onToggle,
}: CollapsibleChatSidebarProps) {
  const { t, language } = useLanguageStore();
  const isRTL = language === 'ar';
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const filteredConversations = useMemo(() => {
    if (!searchQuery.trim()) return conversations;
    return conversations.filter(conv => fuzzySearch(searchQuery, conv.title || ''));
  }, [conversations, searchQuery]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(isRTL ? 'ar-SA' : 'en-US', {
      month: 'numeric',
      day: 'numeric',
      year: 'numeric',
    });
  };

  return (
    <div className="relative h-full flex">
      {/* Toggle Button */}
      <motion.button
        onClick={onToggle}
        className={cn(
          "absolute top-4 z-30 flex h-7 w-7 items-center justify-center rounded-full bg-card/90 backdrop-blur-sm border border-border/30 hover:bg-muted transition-colors shadow-md",
          isRTL 
            ? (isOpen ? "left-[calc(100%-2rem)]" : "left-2") 
            : (isOpen ? "right-[calc(100%-2rem)]" : "right-2")
        )}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
      >
        {isRTL ? (
          isOpen ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />
        ) : (
          isOpen ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />
        )}
      </motion.button>

      {/* Sidebar Content */}
      <AnimatePresence mode="wait">
        {isOpen && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 280, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="h-full overflow-hidden"
          >
            <div className={cn(
              "flex h-full w-[280px] flex-col bg-[hsl(var(--chat-sidebar))]",
              isRTL ? "border-l border-border/20" : "border-r border-border/20"
            )}>
              {/* Header */}
              <div className="p-4 border-b border-border/20">
                <h3 className="font-semibold text-secondary text-base">
                  {t('المحادثات', 'Conversations')}
                </h3>
              </div>

              {/* Search Bar */}
              <div className="px-3 py-3">
                <div className="relative">
                  <Search className={cn(
                    "absolute top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground",
                    isRTL ? "right-3" : "left-3"
                  )} />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('بحث في المحادثات...', 'Search conversations...')}
                    className={cn(
                      "bg-muted/30 border-border/20 rounded-xl h-9 text-sm",
                      isRTL ? "pr-9 pl-8" : "pl-9 pr-8"
                    )}
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className={cn(
                        "absolute top-1/2 -translate-y-1/2 h-5 w-5 flex items-center justify-center rounded-full hover:bg-muted",
                        isRTL ? "left-2" : "right-2"
                      )}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* New Conversation Button */}
              <div className="px-3 pb-3">
                <Button
                  onClick={onNewConversation}
                  className="w-full gap-2 bg-gradient-to-r from-cyan-500 to-secondary hover:from-cyan-500/90 hover:to-secondary/90 text-white shadow-lg rounded-xl h-10 font-medium"
                >
                  <Plus className="h-4 w-4" />
                  {t('محادثة جديدة', 'New Chat')}
                </Button>
              </div>

              {/* Conversations List */}
              <ScrollArea className="flex-1 px-2">
                <div className="space-y-1 pb-4">
                  {filteredConversations.length === 0 ? (
                    <div className="py-8 text-center text-sm text-muted-foreground">
                      <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-40" />
                      {searchQuery 
                        ? t('لا توجد نتائج', 'No results found')
                        : t('لا توجد محادثات', 'No conversations')}
                    </div>
                  ) : (
                    filteredConversations.map((conversation, index) => (
                      <motion.div
                        key={conversation.id}
                        initial={{ opacity: 0, x: isRTL ? 15 : -15 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: index * 0.02 }}
                        className={cn(
                          'group flex items-center gap-2 rounded-xl p-3 transition-all cursor-pointer relative',
                          currentConversationId === conversation.id
                            ? 'bg-secondary/15 border border-secondary/30'
                            : 'hover:bg-muted/30'
                        )}
                        onClick={() => onSelectConversation(conversation.id)}
                        onMouseEnter={() => setHoveredId(conversation.id)}
                        onMouseLeave={() => setHoveredId(null)}
                      >
                        <div className="flex-1 overflow-hidden min-w-0">
                          <p className="truncate text-sm font-medium text-foreground/90">
                            {conversation.title || t('محادثة جديدة', 'New Conversation')}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {formatDate(conversation.updated_at)}
                          </p>
                        </div>
                        
                        {/* Delete button */}
                        <AnimatePresence>
                          {hoveredId === conversation.id && (
                            <motion.button
                              initial={{ opacity: 0, scale: 0.8 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.8 }}
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteConversation(conversation.id);
                              }}
                              className="h-7 w-7 flex items-center justify-center rounded-lg bg-destructive/10 hover:bg-destructive/20 text-destructive transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </motion.button>
                          )}
                        </AnimatePresence>
                      </motion.div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
