import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useLanguageStore } from '@/stores/languageStore';

interface AppSettings {
  logo_url?: string;
  app_name?: string;
  app_name_ar?: string;
  chat_logo_url?: string;
  chat_logo_bg?: string;
  chat_logo_transparent?: string;
  chat_logo_size?: string;
  chat_name?: string;
  chat_name_ar?: string;
  chat_short_name?: string;
  chat_short_name_ar?: string;
  logo_animation?: string;
  name_animation?: string;
  chat_logo_animation?: string;
  // Chat AI Settings
  chat_model?: string;
  chat_temperature?: string;
  chat_max_tokens?: string;
  chat_max_iterations?: string;
  chat_streaming?: string;
  chat_enable_tools?: string;
  chat_system_prompt?: string;
}

export function useAppSettings() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { language } = useLanguageStore();
  const isRTL = language === 'ar';

  const { data: settings, isLoading } = useQuery({
    queryKey: ['app-settings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('app_settings')
        .select('key, value');
      
      if (error) throw error;
      
      // Convert array to object
      const settingsObj: AppSettings = {};
      data?.forEach((item: { key: string; value: unknown }) => {
        const value = item.value as { value?: string };
        if (item.key === 'logo_url') settingsObj.logo_url = value?.value;
        if (item.key === 'app_name') settingsObj.app_name = value?.value;
        if (item.key === 'app_name_ar') settingsObj.app_name_ar = value?.value;
        if (item.key === 'chat_logo_url') settingsObj.chat_logo_url = value?.value;
        if (item.key === 'chat_logo_bg') settingsObj.chat_logo_bg = value?.value;
        if (item.key === 'chat_logo_transparent') settingsObj.chat_logo_transparent = value?.value;
        if (item.key === 'chat_logo_size') settingsObj.chat_logo_size = value?.value;
        if (item.key === 'chat_name') settingsObj.chat_name = value?.value;
        if (item.key === 'chat_name_ar') settingsObj.chat_name_ar = value?.value;
        if (item.key === 'chat_short_name') settingsObj.chat_short_name = value?.value;
        if (item.key === 'chat_short_name_ar') settingsObj.chat_short_name_ar = value?.value;
        if (item.key === 'logo_animation') settingsObj.logo_animation = value?.value;
        if (item.key === 'name_animation') settingsObj.name_animation = value?.value;
        if (item.key === 'chat_logo_animation') settingsObj.chat_logo_animation = value?.value;
        // Chat AI Settings
        if (item.key === 'chat_model') settingsObj.chat_model = value?.value;
        if (item.key === 'chat_temperature') settingsObj.chat_temperature = value?.value;
        if (item.key === 'chat_max_tokens') settingsObj.chat_max_tokens = value?.value;
        if (item.key === 'chat_max_iterations') settingsObj.chat_max_iterations = value?.value;
        if (item.key === 'chat_streaming') settingsObj.chat_streaming = value?.value;
        if (item.key === 'chat_enable_tools') settingsObj.chat_enable_tools = value?.value;
        if (item.key === 'chat_system_prompt') settingsObj.chat_system_prompt = value?.value;
      });
      
      return settingsObj;
    },
  });

  const updateSetting = useMutation({
    mutationFn: async ({ key, value }: { key: string; value: string }) => {
      const { error } = await supabase
        .from('app_settings')
        .upsert(
          { key, value: { value }, updated_at: new Date().toISOString() },
          { onConflict: 'key' }
        );
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['app-settings'] });
      toast({
        title: isRTL ? 'تم الحفظ' : 'Saved',
        description: isRTL ? 'تم تحديث الإعدادات بنجاح' : 'Settings updated successfully',
      });
    },
    onError: (error) => {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const uploadLogo = async (file: File): Promise<string | null> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `logo.${fileExt}`;
    const filePath = `logo/${fileName}`;

    // Delete old logo if exists
    await supabase.storage.from('app-assets').remove([filePath]);

    const { error: uploadError } = await supabase.storage
      .from('app-assets')
      .upload(filePath, file, { upsert: true });

    if (uploadError) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: uploadError.message,
        variant: 'destructive',
      });
      return null;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('app-assets')
      .getPublicUrl(filePath);

    // Save the URL to settings
    await updateSetting.mutateAsync({ key: 'logo_url', value: publicUrl });

    return publicUrl;
  };

  return {
    settings,
    isLoading,
    updateSetting,
    uploadLogo,
    logoUrl: settings?.logo_url,
    appName: settings?.app_name || 'IntelliPath',
    appNameAr: settings?.app_name_ar || 'IntelliPath',
    chatName: settings?.chat_name || 'Intelligent Academic Advisor',
    chatNameAr: settings?.chat_name_ar || 'المرشد الأكاديمي الذكي',
    chatShortName: settings?.chat_short_name || 'SPU',
    chatShortNameAr: settings?.chat_short_name_ar || 'SPU',
  };
}
