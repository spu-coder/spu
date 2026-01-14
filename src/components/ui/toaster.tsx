import { useToast } from "@/hooks/use-toast";
import { Toast, ToastClose, ToastDescription, ToastProvider, ToastTitle, ToastViewport } from "@/components/ui/toast";
import { useLanguageStore } from "@/stores/languageStore";

export function Toaster() {
  const { toasts } = useToast();
  const { language } = useLanguageStore();
  const isRTL = language === 'ar';

  return (
    <ToastProvider duration={5000}>
      {toasts.map(function ({ id, title, description, action, ...props }) {
        return (
          <Toast key={id} {...props} dir={isRTL ? 'rtl' : 'ltr'}>
            <div className="grid gap-1">
              {title && <ToastTitle>{title}</ToastTitle>}
              {description && <ToastDescription>{description}</ToastDescription>}
            </div>
            {action}
            <ToastClose dir={isRTL ? 'rtl' : 'ltr'} />
          </Toast>
        );
      })}
      <ToastViewport dir={isRTL ? 'rtl' : 'ltr'} />
    </ToastProvider>
  );
}
