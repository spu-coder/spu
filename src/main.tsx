import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import "./i18n";
import { registerSW } from 'virtual:pwa-register';

// Prevent stuck old UI by forcing PWA to pick up new deployments
if (import.meta.env.PROD) {
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      const savedLanguage = localStorage.getItem('intellipath-language');
      const language = savedLanguage ? JSON.parse(savedLanguage).state?.language || 'ar' : 'ar';
      const isRTL = language === 'ar';
      
      const message = isRTL 
        ? 'تتوفر نسخة جديدة من التطبيق. هل تريد تحديث الصفحة الآن؟'
        : 'A new version of the app is available. Would you like to update the page now?';
      
      const shouldReload = window.confirm(message);
      if (shouldReload) updateSW(true);
    },
    onOfflineReady() {
      // Service worker is ready
    },
    onRegisterError(error) {
      // Silently handle registration errors in development
      if (import.meta.env.DEV) {
        console.debug('[PWA] Service worker registration skipped in development mode');
        return;
      }
      console.error('[PWA] Service worker registration error:', error);
    },
  });
}

// Suppress connection refused errors in development mode
if (import.meta.env.DEV) {
  // Suppress network errors for localhost:8080 in development
  window.addEventListener('error', (event) => {
    const message = event.message || '';
    if (message.includes('localhost:8080') || message.includes('ERR_CONNECTION_REFUSED')) {
      event.preventDefault();
      return false;
    }
  }, true);

  // Also suppress unhandled promise rejections for connection errors
  window.addEventListener('unhandledrejection', (event) => {
    const reason = event.reason?.toString() || '';
    if (reason.includes('localhost:8080') || reason.includes('ERR_CONNECTION_REFUSED')) {
      event.preventDefault();
      return false;
    }
  });
}

createRoot(document.getElementById("root")!).render(<App />);
