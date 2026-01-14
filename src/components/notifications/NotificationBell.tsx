import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, Check, CheckCheck, X, AlertTriangle, Info, Award, BookOpen, Clock, Mail, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useNotifications } from '@/hooks/useNotifications';
import { useLanguageStore } from '@/stores/languageStore';
import { formatDistanceToNow } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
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

const NotificationBell = () => {
  const { language, t } = useLanguageStore();
  const { toast } = useToast();
  const { unifiedNotifications, unreadCount, markAsRead, markAllAsRead, deleteNotification, deleteAll } = useNotifications();
  const [open, setOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [deleteItemType, setDeleteItemType] = useState<'notification' | 'message' | null>(null);
  const isRTL = language === 'ar';

  const getNotificationIcon = (type: string, notificationType?: 'notification' | 'message') => {
    if (notificationType === 'message') {
      return <Mail className="w-5 h-5 text-blue-500" />;
    }
    
    switch (type) {
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-yellow-500" />;
      case 'success':
        return <Award className="w-5 h-5 text-green-500" />;
      case 'course':
        return <BookOpen className="w-5 h-5 text-blue-500" />;
      default:
        return <Info className="w-5 h-5 text-primary" />;
    }
  };

  const handleDelete = async (id: string, type: 'notification' | 'message', e?: React.MouseEvent) => {
    e?.stopPropagation();
    setDeleteItemId(id);
    setDeleteItemType(type);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = async () => {
    if (!deleteItemId || !deleteItemType) return;

    try {
      await deleteNotification(deleteItemId, deleteItemType);
      toast({
        title: isRTL ? 'تم الحذف' : 'Deleted',
        description: isRTL ? 'تم حذف الإشعار بنجاح' : 'Notification deleted successfully',
      });
    } catch (error) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL ? 'فشل حذف الإشعار' : 'Failed to delete notification',
        variant: 'destructive',
      });
    } finally {
      setDeleteDialogOpen(false);
      setDeleteItemId(null);
      setDeleteItemType(null);
    }
  };

  const handleDeleteAll = async () => {
    try {
      await deleteAll();
      toast({
        title: isRTL ? 'تم الحذف' : 'Deleted',
        description: isRTL ? 'تم حذف جميع الإشعارات' : 'All notifications deleted successfully',
      });
    } catch (error) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL ? 'فشل حذف الإشعارات' : 'Failed to delete notifications',
        variant: 'destructive',
      });
    }
  };

  const formatTime = (dateString: string) => {
    return formatDistanceToNow(new Date(dateString), {
      addSuffix: true,
      locale: isRTL ? ar : enUS,
    });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-9 w-9">
          <Bell className="h-5 w-5" />
          <AnimatePresence>
            {unreadCount > 0 && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                className={cn(
                  "absolute rounded-full bg-red-500 text-white text-xs font-semibold flex items-center justify-center min-w-[18px] h-[18px] px-1",
                  isRTL ? "-top-1 -left-1" : "-top-1 -right-1"
                )}
              >
                {unreadCount > 9 ? '9+' : unreadCount}
              </motion.div>
            )}
          </AnimatePresence>
        </Button>
      </PopoverTrigger>
      <PopoverContent 
        align={isRTL ? 'end' : 'end'}
        side="bottom"
        sideOffset={8}
        className={cn(
          "w-[320px] max-w-[calc(100vw-2rem)] p-0 shadow-xl border-border/50",
          "bg-background/95 backdrop-blur-xl"
        )}
        dir={isRTL ? 'rtl' : 'ltr'}
      >
        <div 
          className={cn(
            "flex items-center justify-between p-4 border-b border-border/50",
            isRTL ? "bg-gradient-to-l from-background to-muted/30" : "bg-gradient-to-r from-background to-muted/30"
          )} 
          dir={isRTL ? 'rtl' : 'ltr'}
        >
          {isRTL ? (
            <>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={markAllAsRead}
                    className={cn(
                      "text-xs text-muted-foreground hover:text-foreground transition-colors",
                      "hover:bg-muted/50 rounded-lg px-2 py-1 flex-row-reverse gap-1"
                    )}
                    dir="rtl"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>{t('قراءة الكل', 'Mark all read')}</span>
                  </Button>
                )}
                {unifiedNotifications.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleDeleteAll}
                    className={cn(
                      "text-xs text-muted-foreground hover:text-destructive transition-colors",
                      "hover:bg-muted/50 rounded-lg px-2 py-1 flex-row-reverse gap-1"
                    )}
                    dir="rtl"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t('حذف الكل', 'Delete all')}</span>
                  </Button>
                )}
              </div>
              <h3 
                className="font-semibold text-base bg-gradient-to-l from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent"
                dir="rtl"
              >
                {t('الإشعارات', 'Notifications')}
              </h3>
            </>
          ) : (
            <>
              <h3 
                className="font-semibold text-base bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent"
                dir="ltr"
              >
                {t('الإشعارات', 'Notifications')}
              </h3>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={markAllAsRead}
                    className={cn(
                      "text-xs text-muted-foreground hover:text-foreground transition-colors",
                      "hover:bg-muted/50 rounded-lg px-2 py-1 gap-1"
                    )}
                    dir="ltr"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>{t('قراءة الكل', 'Mark all read')}</span>
                  </Button>
                )}
                {unifiedNotifications.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleDeleteAll}
                    className={cn(
                      "text-xs text-muted-foreground hover:text-destructive transition-colors",
                      "hover:bg-muted/50 rounded-lg px-2 py-1 gap-1"
                    )}
                    dir="ltr"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t('حذف الكل', 'Delete all')}</span>
                  </Button>
                )}
              </div>
            </>
          )}
        </div>

        <ScrollArea className={cn(
          "h-[400px] max-h-[calc(100vh-140px)]",
          isRTL ? "pl-2" : "pr-2"
        )} dir={isRTL ? 'rtl' : 'ltr'}>
          {unifiedNotifications.length === 0 ? (
            <div className={cn(
              "flex flex-col items-center justify-center h-full py-12 px-4",
              "text-muted-foreground"
            )} dir={isRTL ? 'rtl' : 'ltr'}>
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.3 }}
                className="relative"
              >
                <Bell className="w-16 h-16 mb-4 opacity-30" />
                <div className="absolute inset-0 bg-primary/5 rounded-full blur-xl" />
              </motion.div>
              <p className="text-sm font-medium mt-2" dir={isRTL ? 'rtl' : 'ltr'}>
                {t('لا توجد إشعارات', 'No notifications')}
              </p>
              <p className="text-xs text-muted-foreground/70 mt-1" dir={isRTL ? 'rtl' : 'ltr'}>
                {t('ستظهر الإشعارات هنا عند توفرها', 'Notifications will appear here when available')}
              </p>
            </div>
          ) : (
            <div className={cn(
              "divide-y divide-border/50",
              isRTL ? "pl-1" : "pr-1"
            )} dir={isRTL ? 'rtl' : 'ltr'}>
              <AnimatePresence>
                {unifiedNotifications.map((notification, index) => (
                  <motion.div
                    key={notification.id}
                    initial={{ opacity: 0, x: isRTL ? 20 : -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: isRTL ? -20 : 20 }}
                    transition={{ duration: 0.2, delay: index * 0.03 }}
                    className={cn(
                      'p-3 hover:bg-muted/50 transition-all duration-200 cursor-pointer group relative',
                      isRTL 
                        ? 'pr-3 pl-1 border-r-2 border-transparent hover:border-r-primary/30'
                        : 'pl-3 pr-1 border-l-2 border-transparent hover:border-l-primary/30',
                      !notification.is_read && (
                        isRTL 
                          ? 'bg-primary/5 border-r-2 border-r-primary/50'
                          : 'bg-primary/5 border-l-2 border-l-primary/50'
                      )
                    )}
                    onClick={() => markAsRead(notification.id, notification.type)}
                    dir={isRTL ? 'rtl' : 'ltr'}
                  >
                    <div className={cn(
                      "flex gap-3",
                      isRTL ? "flex-row-reverse" : ""
                    )}>
                      <div className={cn(
                        "flex-shrink-0 flex items-center justify-center",
                        "w-10 h-10 rounded-xl",
                        "bg-gradient-to-br from-muted to-muted/70",
                        "group-hover:from-muted group-hover:to-muted/90",
                        "shadow-sm group-hover:shadow-md",
                        "transition-all duration-200",
                        "border border-border/30 group-hover:border-border/50",
                        isRTL ? "ml-3" : "mr-3"
                      )}>
                        {getNotificationIcon(notification.type === 'message' ? 'message' : 'info', notification.type)}
                      </div>
                      <div className="flex-1 min-w-0 overflow-hidden">
                        <div className={cn(
                          "flex items-start gap-2 mb-1",
                          isRTL ? "flex-row-reverse" : ""
                        )}>
                          <p className={cn(
                            "font-semibold text-sm text-foreground leading-snug",
                            "line-clamp-2 flex-1",
                            isRTL ? "text-right" : "text-left"
                          )}>
                            {notification.type === 'message' && notification.sender ? (
                              <>
                                {isRTL && notification.sender.full_name_ar 
                                  ? notification.sender.full_name_ar 
                                  : notification.sender.full_name}
                                {': '}
                                {isRTL && notification.title_ar ? notification.title_ar : notification.title}
                              </>
                            ) : (
                              isRTL && notification.title_ar ? notification.title_ar : notification.title
                            )}
                          </p>
                          {!notification.is_read && (
                            <motion.span
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              className={cn(
                                "w-2 h-2 rounded-full bg-primary flex-shrink-0 mt-1",
                                "ring-2 ring-primary/20"
                              )}
                            />
                          )}
                        </div>
                        <p className={cn(
                          "text-sm text-muted-foreground leading-relaxed",
                          "line-clamp-2 mt-1",
                          isRTL ? "text-right" : "text-left"
                        )}>
                          {isRTL && notification.message_ar ? notification.message_ar : notification.message}
                        </p>
                        <div className={cn(
                          "flex items-center gap-1 mt-2 text-xs text-muted-foreground/70",
                          isRTL ? "flex-row-reverse justify-end" : ""
                        )}>
                          <Clock className="w-3 h-3 flex-shrink-0" />
                          <span className="font-medium">
                            {formatTime(notification.created_at)}
                          </span>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className={cn(
                          "h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity",
                          "text-muted-foreground hover:text-destructive",
                          "shrink-0"
                        )}
                        onClick={(e) => handleDelete(notification.id, notification.type, e)}
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
      
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent dir={isRTL ? 'rtl' : 'ltr'}>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isRTL ? 'حذف الإشعار' : 'Delete Notification'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isRTL 
                ? 'هل أنت متأكد من حذف هذا الإشعار؟ لا يمكن التراجع عن هذا الإجراء.'
                : 'Are you sure you want to delete this notification? This action cannot be undone.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className={isRTL ? 'flex-row-reverse' : ''}>
            <AlertDialogCancel>
              {isRTL ? 'إلغاء' : 'Cancel'}
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isRTL ? 'حذف' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Popover>
  );
};

export default NotificationBell;
