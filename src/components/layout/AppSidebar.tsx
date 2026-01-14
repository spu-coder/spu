import { useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  MessageSquare,
  Network,
  Trophy,
  BookOpen,
  Target,
  User,
  Settings,
  Shield,
  Users,
  Lightbulb,
  Calculator,
  Sparkles,
  AlertTriangle,
  Mail,
  CalendarDays,
  Info,
  Heart,
  UserPlus,
  BarChart3,
  Upload,
  Database,
  Palette,
  GraduationCap,
} from 'lucide-react';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  SidebarHeader,
  useSidebar,
} from '@/components/ui/sidebar';
import { useLanguageStore } from '@/stores/languageStore';
import { useAuthStore } from '@/stores/authStore';
import { useAppSettings } from '@/hooks/useAppSettings';
import { cn } from '@/lib/utils';
import { useState } from 'react';

const studentNavItems = [
  {
    titleAr: 'لوحة التحكم',
    titleEn: 'Dashboard',
    icon: LayoutDashboard,
    url: '/dashboard',
  },
  {
    titleAr: 'المرشد الذكي',
    titleEn: 'AI Advisor',
    icon: MessageSquare,
    url: '/chat',
  },
  {
    titleAr: 'خريطة المعرفة',
    titleEn: 'Knowledge Graph',
    icon: Network,
    url: '/knowledge-graph',
  },
  {
    titleAr: 'الإنجازات',
    titleEn: 'Achievements',
    icon: Trophy,
    url: '/achievements',
  },
  {
    titleAr: 'المقررات',
    titleEn: 'Courses',
    icon: BookOpen,
    url: '/courses',
  },
  {
    titleAr: 'المسار المهني',
    titleEn: 'Career Path',
    icon: Target,
    url: '/career',
  },
  {
    titleAr: 'أسلوب التعلم',
    titleEn: 'Learning Style',
    icon: Lightbulb,
    url: '/learning-style',
  },
  {
    titleAr: 'محاكي القرارات',
    titleEn: 'Academic Tools',
    icon: Calculator,
    url: '/simulator',
  },
  {
    titleAr: 'التحليلات',
    titleEn: 'Analytics',
    icon: BarChart3,
    url: '/analytics',
  },
  {
    titleAr: 'سجل المواهب',
    titleEn: 'Talent Ledger',
    icon: Sparkles,
    url: '/talent-ledger',
  },
  {
    titleAr: 'المواعيد النهائية',
    titleEn: 'Deadlines',
    icon: CalendarDays,
    url: '/deadlines',
  },
  {
    titleAr: 'مطابقة الأقران',
    titleEn: 'Peer Matching',
    icon: UserPlus,
    url: '/peer-matching',
  },
  {
    titleAr: 'فحص الصحة',
    titleEn: 'Wellness',
    icon: Heart,
    url: '/wellness',
  },
  {
    titleAr: 'الرسائل',
    titleEn: 'Messages',
    icon: Mail,
    url: '/messages',
  },
];

const advisorNavItems = [
  {
    titleAr: 'لوحة التحكم',
    titleEn: 'Dashboard',
    icon: LayoutDashboard,
    url: '/dashboard',
  },
  {
    titleAr: 'الإنذار المبكر',
    titleEn: 'Early Warning',
    icon: AlertTriangle,
    url: '/advisor-dashboard',
  },
  {
    titleAr: 'المرشد الذكي',
    titleEn: 'AI Advisor',
    icon: MessageSquare,
    url: '/chat',
  },
  {
    titleAr: 'فحص الصحة',
    titleEn: 'Wellness',
    icon: Heart,
    url: '/wellness',
  },
  {
    titleAr: 'الرسائل',
    titleEn: 'Messages',
    icon: Mail,
    url: '/messages',
  },
  {
    titleAr: 'مطابقة الأقران',
    titleEn: 'Peer Matching',
    icon: UserPlus,
    url: '/peer-matching',
  },
  {
    titleAr: 'تحليلات الدردشة',
    titleEn: 'Chat Analytics',
    icon: BarChart3,
    url: '/chat-analytics',
  },
  {
    titleAr: 'المواعيد النهائية',
    titleEn: 'Deadlines',
    icon: CalendarDays,
    url: '/deadlines',
  },
];

const adminNavItems = [
  {
    titleAr: 'إدارة النظام',
    titleEn: 'System Admin',
    icon: Settings,
    url: '/admin',
  },
  {
    titleAr: 'مزامنة البيانات',
    titleEn: 'Data Sync',
    icon: Users,
    url: '/sync-management',
  },
];

const adminManagementItems = [
  {
    titleAr: 'المستخدمين',
    titleEn: 'Users',
    icon: Users,
    url: '/admin?tab=users',
  },
  {
    titleAr: 'المقررات',
    titleEn: 'Courses',
    icon: BookOpen,
    url: '/admin?tab=courses',
  },
  {
    titleAr: 'استيراد الطلاب والسجلات',
    titleEn: 'Import Students & Records',
    icon: Upload,
    url: '/admin?tab=import-students',
  },
  {
    titleAr: 'استيراد المقررات',
    titleEn: 'Import Courses',
    icon: BookOpen,
    url: '/admin?tab=import-courses',
  },
  {
    titleAr: 'تعيينات المشرفين',
    titleEn: 'Advisor Assignments',
    icon: Shield,
    url: '/admin?tab=assignments',
  },
  {
    titleAr: 'قاعدة المعرفة',
    titleEn: 'Knowledge Base',
    icon: Database,
    url: '/admin?tab=rag-documents',
  },
  {
    titleAr: 'مزامنة Neo4j',
    titleEn: 'Neo4j Sync',
    icon: Network,
    url: '/admin?tab=neo4j-sync',
  },
  {
    titleAr: 'تخصيص المظهر',
    titleEn: 'Customization',
    icon: Palette,
    url: '/admin?tab=customization',
  },
  {
    titleAr: 'طلبات التخصص',
    titleEn: 'Specialization Requests',
    icon: GraduationCap,
    url: '/admin?tab=specialization-requests',
  },
  {
    titleAr: 'الإعدادات',
    titleEn: 'Settings',
    icon: Settings,
    url: '/admin?tab=settings',
  },
];


export function AppSidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { state } = useSidebar();
  const { t, language } = useLanguageStore();
  const { userRole } = useAuthStore();
  const { logoUrl, appName, appNameAr } = useAppSettings();
  const collapsed = state === 'collapsed';

  // RTL: sidebar on right, LTR: sidebar on left
  const sidebarSide = language === 'ar' ? 'right' : 'left';

  const isActive = (url: string) => {
    if (url.includes('?tab=')) {
      const [path, tab] = url.split('?tab=');
      const currentTab = new URLSearchParams(location.search).get('tab');
      return location.pathname === path && currentTab === tab;
    }
    return location.pathname === url;
  };

  const renderNavItems = (items: typeof studentNavItems, groupLabel?: { ar: string; en: string }) => (
    <SidebarGroup>
      {groupLabel && !collapsed && (
        <SidebarGroupLabel className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent font-semibold">
          {t(groupLabel.ar, groupLabel.en)}
        </SidebarGroupLabel>
      )}
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.url}>
              <SidebarMenuButton
                onClick={() => navigate(item.url)}
                isActive={isActive(item.url)}
                tooltip={collapsed ? t(item.titleAr, item.titleEn) : undefined}
                className={cn(
                  'transition-all duration-200',
                  isActive(item.url) && 'bg-sidebar-accent'
                )}
              >
                <item.icon className={cn(
                  "h-5 w-5 shrink-0 transition-all duration-200",
                  isActive(item.url) 
                    ? "text-indigo-600 dark:text-cyan-400" 
                    : "text-indigo-600/70 dark:text-cyan-400/70 group-hover/menu-button:text-indigo-600 dark:group-hover/menu-button:text-cyan-400"
                )} />
                {!collapsed && (
                  <span className={cn(
                    "flex-1 transition-all duration-200",
                    isActive(item.url)
                      ? "bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent font-medium"
                      : "text-sidebar-foreground/70 group-hover/menu-button:bg-gradient-to-r group-hover/menu-button:from-indigo-600 group-hover/menu-button:via-purple-600 group-hover/menu-button:to-pink-600 dark:group-hover/menu-button:from-cyan-400 dark:group-hover/menu-button:via-purple-400 dark:group-hover/menu-button:to-pink-400 group-hover/menu-button:bg-clip-text group-hover/menu-button:text-transparent"
                  )}>
                    {t(item.titleAr, item.titleEn)}
                  </span>
                )}
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  );

  return (
    <Sidebar
      side={sidebarSide}
      collapsible="icon"
      className="border-sidebar-border"
    >
      <SidebarContent className="p-2 pt-20">
        {/* Student Navigation - Only show for students */}
        {userRole === 'student' && renderNavItems(studentNavItems, { ar: 'القائمة الرئيسية', en: 'Main Menu' })}

        {/* Advisor Navigation */}
        {(userRole === 'advisor' || userRole === 'admin') && (
          renderNavItems(advisorNavItems, { ar: 'المرشد', en: 'Advisor' })
        )}

        {/* Admin Navigation */}
        {userRole === 'admin' && (
          <>
            {renderNavItems(adminNavItems, { ar: 'الإدارة', en: 'Admin' })}
            <SidebarGroup>
              <SidebarGroupLabel className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent font-semibold">
                {t('إدارة النظام', 'System Management')}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {adminManagementItems.map((item) => (
                    <SidebarMenuItem key={item.url}>
                      <SidebarMenuButton
                        onClick={() => navigate(item.url)}
                        isActive={isActive(item.url)}
                        tooltip={collapsed ? t(item.titleAr, item.titleEn) : undefined}
                        className={cn(
                          'transition-all duration-200',
                          isActive(item.url) && 'bg-sidebar-accent'
                        )}
                      >
                        <item.icon className={cn(
                          "h-5 w-5 shrink-0 transition-all duration-200",
                          isActive(item.url) 
                            ? "text-indigo-600 dark:text-cyan-400" 
                            : "text-indigo-600/70 dark:text-cyan-400/70 group-hover/menu-button:text-indigo-600 dark:group-hover/menu-button:text-cyan-400"
                        )} />
                        {!collapsed && (
                          <span className={cn(
                            "flex-1 transition-all duration-200",
                            isActive(item.url)
                              ? "bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent font-medium"
                              : "text-sidebar-foreground/70 group-hover/menu-button:bg-gradient-to-r group-hover/menu-button:from-indigo-600 group-hover/menu-button:via-purple-600 group-hover/menu-button:to-pink-600 dark:group-hover/menu-button:from-cyan-400 dark:group-hover/menu-button:via-purple-400 dark:group-hover/menu-button:to-pink-400 group-hover/menu-button:bg-clip-text group-hover/menu-button:text-transparent"
                          )}>
                            {t(item.titleAr, item.titleEn)}
                          </span>
                        )}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => navigate('/profile')}
              tooltip={collapsed ? t('الملف الشخصي', 'Profile') : undefined}
              className="transition-all duration-200"
            >
              <User className="h-5 w-5 shrink-0 transition-all duration-200 text-indigo-600/70 dark:text-cyan-400/70 group-hover/menu-button:text-indigo-600 dark:group-hover/menu-button:text-cyan-400" />
              {!collapsed && (
                <span className="flex-1 text-sidebar-foreground/70 group-hover/menu-button:bg-gradient-to-r group-hover/menu-button:from-indigo-600 group-hover/menu-button:via-purple-600 group-hover/menu-button:to-pink-600 dark:group-hover/menu-button:from-cyan-400 dark:group-hover/menu-button:via-purple-400 dark:group-hover/menu-button:to-pink-400 group-hover/menu-button:bg-clip-text group-hover/menu-button:text-transparent transition-all duration-200">
                  {t('الملف الشخصي', 'Profile')}
                </span>
              )}
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => navigate('/settings')}
              tooltip={collapsed ? t('الإعدادات', 'Settings') : undefined}
              className="transition-all duration-200"
            >
              <Settings className="h-5 w-5 shrink-0 transition-all duration-200 text-indigo-600/70 dark:text-cyan-400/70 group-hover/menu-button:text-indigo-600 dark:group-hover/menu-button:text-cyan-400" />
              {!collapsed && (
                <span className="flex-1 text-sidebar-foreground/70 group-hover/menu-button:bg-gradient-to-r group-hover/menu-button:from-indigo-600 group-hover/menu-button:via-purple-600 group-hover/menu-button:to-pink-600 dark:group-hover/menu-button:from-cyan-400 dark:group-hover/menu-button:via-purple-400 dark:group-hover/menu-button:to-pink-400 group-hover/menu-button:bg-clip-text group-hover/menu-button:text-transparent transition-all duration-200">
                  {t('الإعدادات', 'Settings')}
                </span>
              )}
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={() => navigate('/about')}
              tooltip={collapsed ? t('حول النظام', 'About') : undefined}
              className="transition-all duration-200"
            >
              <Info className="h-5 w-5 shrink-0 transition-all duration-200 text-indigo-600/70 dark:text-cyan-400/70 group-hover/menu-button:text-indigo-600 dark:group-hover/menu-button:text-cyan-400" />
              {!collapsed && (
                <span className="flex-1 text-sidebar-foreground/70 group-hover/menu-button:bg-gradient-to-r group-hover/menu-button:from-indigo-600 group-hover/menu-button:via-purple-600 group-hover/menu-button:to-pink-600 dark:group-hover/menu-button:from-cyan-400 dark:group-hover/menu-button:via-purple-400 dark:group-hover/menu-button:to-pink-400 group-hover/menu-button:bg-clip-text group-hover/menu-button:text-transparent transition-all duration-200">
                  {t('حول النظام', 'About')}
                </span>
              )}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
