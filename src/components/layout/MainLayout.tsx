import { useEffect } from 'react';
import { SidebarProvider, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from './AppSidebar';
import { Navbar } from './Navbar';
import { MobileNavigation } from './MobileNavigation';
import { PushNotificationPrompt } from '@/components/notifications/PushNotificationPrompt';
import { useAcademicRecord } from '@/hooks/useAcademicRecord';
import { useAuthStore } from '@/stores/authStore';

interface MainLayoutProps {
  children: React.ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  const { user } = useAuthStore();
  
  // 🚨 MANDATORY & SILENT: Pre-load academic records on mount
  // This ensures data is always available for Chat and Analytics without user intervention
  const { refetch } = useAcademicRecord();
  
  useEffect(() => {
    // Silently fetch academic records when user is authenticated
    // No notifications, no blocking - just background data loading
    if (user?.id) {
      // Pre-fetch academic records silently in the background
      // This ensures Chat always has access to the same data as Analytics
      refetch().catch(err => {
        // Silent failure - no toast notifications
        console.debug('[MainLayout] Silent academic records pre-fetch:', err);
      });
    }
  }, [user?.id, refetch]);

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="flex flex-col">
        <Navbar />
        <main className="flex-1 overflow-auto pb-20 md:pb-0 pt-16">
          {children}
        </main>
        <MobileNavigation />
      </SidebarInset>
      <PushNotificationPrompt />
    </SidebarProvider>
  );
}
