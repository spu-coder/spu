import { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppSettings } from '@/hooks/useAppSettings';
import { useLanguageStore } from '@/stores/languageStore';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Upload, Palette, Save, Loader2, MessageSquare, X, Sparkles, Zap } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';

export function AppCustomization() {
  const { language } = useLanguageStore();
  const isRTL = language === 'ar';
  const { toast } = useToast();
  const { settings, logoUrl, uploadLogo, updateSetting, isLoading } = useAppSettings();
  const [isUploading, setIsUploading] = useState(false);
  const [isUploadingChatLogo, setIsUploadingChatLogo] = useState(false);
  const [appName, setAppName] = useState(settings?.app_name || 'IntelliPath');
  const [appNameAr, setAppNameAr] = useState(settings?.app_name_ar || 'IntelliPath');
  const [chatName, setChatName] = useState(settings?.chat_name || 'The Intelligent Academic Guide');
  const [chatNameAr, setChatNameAr] = useState(settings?.chat_name_ar || 'المرشد الأكاديمي الذكي');
  const [chatShortName, setChatShortName] = useState(settings?.chat_short_name || 'SPU');
  const [chatShortNameAr, setChatShortNameAr] = useState(settings?.chat_short_name_ar || 'SPU');
  const [chatLogoBg, setChatLogoBg] = useState(settings?.chat_logo_bg || '#00B4A2');
  const [chatLogoTransparent, setChatLogoTransparent] = useState(settings?.chat_logo_transparent === 'true');
  const [chatLogoSize, setChatLogoSize] = useState(settings?.chat_logo_size || '48');
  const [logoAnimation, setLogoAnimation] = useState(settings?.logo_animation || 'none');
  const [nameAnimation, setNameAnimation] = useState(settings?.name_animation || 'none');
  const [chatLogoAnimation, setChatLogoAnimation] = useState(settings?.chat_logo_animation || 'pulse');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatLogoInputRef = useRef<HTMLInputElement>(null);

  // Update state when settings change
  useEffect(() => {
    if (settings) {
      setAppName(settings?.app_name || 'IntelliPath');
      setAppNameAr(settings?.app_name_ar || 'IntelliPath');
      setChatName(settings?.chat_name || 'The Intelligent Academic Guide');
      setChatNameAr(settings?.chat_name_ar || 'المرشد الأكاديمي الذكي');
      setChatShortName(settings?.chat_short_name || 'SPU');
      setChatShortNameAr(settings?.chat_short_name_ar || 'SPU');
      setChatLogoBg(settings?.chat_logo_bg || '#00B4A2');
      setChatLogoTransparent(settings?.chat_logo_transparent === 'true');
      setChatLogoSize(settings?.chat_logo_size || '48');
      setLogoAnimation(settings?.logo_animation || 'none');
      setNameAnimation(settings?.name_animation || 'none');
      setChatLogoAnimation(settings?.chat_logo_animation || 'pulse');
    }
  }, [settings]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    await uploadLogo(file);
    setIsUploading(false);
  };

  const handleChatLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingChatLogo(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `chat-logo.${fileExt}`;
      const filePath = `logo/${fileName}`;

      await supabase.storage.from('app-assets').remove([filePath]);

      const { error: uploadError } = await supabase.storage
        .from('app-assets')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('app-assets')
        .getPublicUrl(filePath);

      await updateSetting.mutateAsync({ key: 'chat_logo_url', value: publicUrl });
      toast({
        title: isRTL ? 'تم الرفع' : 'Uploaded',
        description: isRTL ? 'تم رفع شعار الدردشة بنجاح' : 'Chat logo uploaded successfully',
      });
    } catch (error: any) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
    setIsUploadingChatLogo(false);
  };

  const handleDeleteChatLogo = async () => {
    try {
      await supabase.storage.from('app-assets').remove(['logo/chat-logo.png', 'logo/chat-logo.jpg', 'logo/chat-logo.svg']);
      await updateSetting.mutateAsync({ key: 'chat_logo_url', value: '' });
      toast({
        title: isRTL ? 'تم الحذف' : 'Deleted',
        description: isRTL ? 'تم حذف شعار الدردشة' : 'Chat logo deleted',
      });
    } catch (error: any) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const handleSaveChatLogoBg = async () => {
    await updateSetting.mutateAsync({ key: 'chat_logo_bg', value: chatLogoBg });
  };

  const handleSaveChatLogoTransparent = async (transparent: boolean) => {
    setChatLogoTransparent(transparent);
    await updateSetting.mutateAsync({ key: 'chat_logo_transparent', value: transparent.toString() });
  };

  const handleSaveChatLogoSize = async () => {
    await updateSetting.mutateAsync({ key: 'chat_logo_size', value: chatLogoSize });
  };

  const handleSaveNames = async () => {
    await updateSetting.mutateAsync({ key: 'app_name', value: appName });
    await updateSetting.mutateAsync({ key: 'app_name_ar', value: appNameAr });
  };

  const handleSaveChatNames = async () => {
    await updateSetting.mutateAsync({ key: 'chat_name', value: chatName });
    await updateSetting.mutateAsync({ key: 'chat_name_ar', value: chatNameAr });
    await updateSetting.mutateAsync({ key: 'chat_short_name', value: chatShortName });
    await updateSetting.mutateAsync({ key: 'chat_short_name_ar', value: chatShortNameAr });
  };

  const handleSaveAnimations = async () => {
    await updateSetting.mutateAsync({ key: 'logo_animation', value: logoAnimation });
    await updateSetting.mutateAsync({ key: 'name_animation', value: nameAnimation });
    await updateSetting.mutateAsync({ key: 'chat_logo_animation', value: chatLogoAnimation });
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Palette className="h-5 w-5" />
          {isRTL ? 'تخصيص المظهر' : 'App Customization'}
        </CardTitle>
        <CardDescription>
          {isRTL 
            ? 'تخصيص شعار التطبيق واسمه (مدير النظام فقط)'
            : 'Customize app logo and name (Admin only)'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Logo Upload */}
        <div className="space-y-4">
          <Label>{isRTL ? 'شعار التطبيق' : 'App Logo'}</Label>
          <div className="flex items-center gap-4">
            <div className="relative">
              {logoUrl ? (
                <img 
                  src={logoUrl} 
                  alt="App Logo" 
                  className="h-20 w-20 rounded-xl object-contain"
                  style={{ background: 'transparent' }}
                />
              ) : (
                <div className="h-20 w-20 rounded-xl bg-primary text-primary-foreground text-2xl font-bold flex items-center justify-center">
                  IP
                </div>
              )}
            </div>
            <div className="space-y-2">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleLogoUpload}
                accept="image/*"
                className="hidden"
              />
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="gap-2"
              >
                {isUploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {isRTL ? 'رفع شعار جديد' : 'Upload New Logo'}
              </Button>
              <p className="text-xs text-muted-foreground">
                {isRTL 
                  ? 'PNG, JPG أو SVG. الحد الأقصى 2 ميغابايت'
                  : 'PNG, JPG or SVG. Max 2MB'}
              </p>
            </div>
          </div>
        </div>

        {/* App Name */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="appName">{isRTL ? 'اسم التطبيق (بالإنجليزية)' : 'App Name (English)'}</Label>
            <Input
              id="appName"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              placeholder="IntelliPath"
              dir="ltr"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="appNameAr">{isRTL ? 'اسم التطبيق (بالعربية)' : 'App Name (Arabic)'}</Label>
            <Input
              id="appNameAr"
              value={appNameAr}
              onChange={(e) => setAppNameAr(e.target.value)}
              placeholder="المسار الذكي"
              dir="rtl"
            />
          </div>
        </div>

        <Button 
          onClick={handleSaveNames} 
          disabled={updateSetting.isPending}
          className="gap-2"
        >
          {updateSetting.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {isRTL ? 'حفظ اسم التطبيق' : 'Save App Name'}
        </Button>

        {/* Chat Names */}
        <Separator />
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-secondary" />
            <Label className="text-base font-semibold">
              {isRTL ? 'أسماء الدردشة' : 'Chat Names'}
            </Label>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="chatName">{isRTL ? 'اسم الدردشة (بالإنجليزية)' : 'Chat Name (English)'}</Label>
              <Input
                id="chatName"
                value={chatName}
                onChange={(e) => setChatName(e.target.value)}
                placeholder="The Intelligent Academic Guide"
                dir="ltr"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="chatNameAr">{isRTL ? 'اسم الدردشة (بالعربية)' : 'Chat Name (Arabic)'}</Label>
              <Input
                id="chatNameAr"
                value={chatNameAr}
                onChange={(e) => setChatNameAr(e.target.value)}
                placeholder="المرشد الأكاديمي الذكي"
                dir="rtl"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="chatShortName">{isRTL ? 'الاسم المختصر (بالإنجليزية)' : 'Short Name (English)'}</Label>
              <Input
                id="chatShortName"
                value={chatShortName}
                onChange={(e) => setChatShortName(e.target.value)}
                placeholder="SPU"
                dir="ltr"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="chatShortNameAr">{isRTL ? 'الاسم المختصر (بالعربية)' : 'Short Name (Arabic)'}</Label>
              <Input
                id="chatShortNameAr"
                value={chatShortNameAr}
                onChange={(e) => setChatShortNameAr(e.target.value)}
                placeholder="SPU"
                dir="ltr"
              />
            </div>
          </div>

          <Button 
            onClick={handleSaveChatNames} 
            disabled={updateSetting.isPending}
            className="gap-2"
          >
            {updateSetting.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {isRTL ? 'حفظ أسماء الدردشة' : 'Save Chat Names'}
          </Button>
        </div>

        {/* Animation Settings */}
        <Separator />
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-secondary" />
            <Label className="text-base font-semibold">
              {isRTL ? 'إعدادات الأنيميشن' : 'Animation Settings'}
            </Label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="logoAnimation">{isRTL ? 'أنيميشن الشعار الرئيسي' : 'Main Logo Animation'}</Label>
              <Select value={logoAnimation} onValueChange={setLogoAnimation}>
                <SelectTrigger id="logoAnimation">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{isRTL ? 'بدون أنيميشن' : 'None'}</SelectItem>
                  <SelectItem value="pulse">{isRTL ? 'نبض' : 'Pulse'}</SelectItem>
                  <SelectItem value="bounce">{isRTL ? 'نط' : 'Bounce'}</SelectItem>
                  <SelectItem value="spin">{isRTL ? 'دوران' : 'Spin'}</SelectItem>
                  <SelectItem value="scale">{isRTL ? 'تكبير/تصغير' : 'Scale'}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="nameAnimation">{isRTL ? 'أنيميشن الاسم' : 'Name Animation'}</Label>
              <Select value={nameAnimation} onValueChange={setNameAnimation}>
                <SelectTrigger id="nameAnimation">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{isRTL ? 'بدون أنيميشن' : 'None'}</SelectItem>
                  <SelectItem value="gradient">{isRTL ? 'تدرج لوني' : 'Gradient'}</SelectItem>
                  <SelectItem value="fade">{isRTL ? 'تلاشي' : 'Fade'}</SelectItem>
                  <SelectItem value="slide">{isRTL ? 'انزلاق' : 'Slide'}</SelectItem>
                  <SelectItem value="glow">{isRTL ? 'توهج' : 'Glow'}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="chatLogoAnimation">{isRTL ? 'أنيميشن شعار الدردشة' : 'Chat Logo Animation'}</Label>
              <Select value={chatLogoAnimation} onValueChange={setChatLogoAnimation}>
                <SelectTrigger id="chatLogoAnimation">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{isRTL ? 'بدون أنيميشن' : 'None'}</SelectItem>
                  <SelectItem value="pulse">{isRTL ? 'نبض' : 'Pulse'}</SelectItem>
                  <SelectItem value="bounce">{isRTL ? 'نط' : 'Bounce'}</SelectItem>
                  <SelectItem value="spin">{isRTL ? 'دوران' : 'Spin'}</SelectItem>
                  <SelectItem value="scale">{isRTL ? 'تكبير/تصغير' : 'Scale'}</SelectItem>
                  <SelectItem value="float">{isRTL ? 'طفو' : 'Float'}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button 
            onClick={handleSaveAnimations} 
            disabled={updateSetting.isPending}
            className="gap-2"
          >
            {updateSetting.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {isRTL ? 'حفظ إعدادات الأنيميشن' : 'Save Animation Settings'}
          </Button>
        </div>

        {/* Chat Logo Settings */}
        <div className="border-t pt-6 space-y-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-secondary" />
            <Label className="text-base font-semibold">
              {isRTL ? 'إعدادات شعار الدردشة' : 'Chat Logo Settings'}
            </Label>
          </div>
          
          <div className="flex items-center gap-4">
            <div 
              className="relative flex items-center justify-center rounded-full shadow-lg overflow-hidden"
              style={{ 
                backgroundColor: chatLogoTransparent ? 'transparent' : chatLogoBg,
                width: `${chatLogoSize}px`,
                height: `${chatLogoSize}px`,
                minWidth: `${chatLogoSize}px`,
                minHeight: `${chatLogoSize}px`
              }}
            >
              {settings?.chat_logo_url ? (
                <>
                  <img 
                    src={settings.chat_logo_url} 
                    alt="Chat Logo" 
                    className="object-contain"
                    style={{ 
                      width: `${Number(chatLogoSize) * 0.625}px`,
                      height: `${Number(chatLogoSize) * 0.625}px`
                    }}
                  />
                  <button
                    onClick={handleDeleteChatLogo}
                    className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center hover:bg-destructive/90 transition-colors"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </>
              ) : (
                <span className="text-white text-2xl">🤖</span>
              )}
            </div>
            
            <div className="space-y-2">
              <input
                type="file"
                ref={chatLogoInputRef}
                onChange={handleChatLogoUpload}
                accept="image/png,image/svg+xml"
                className="hidden"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => chatLogoInputRef.current?.click()}
                disabled={isUploadingChatLogo}
                className="gap-2"
              >
                {isUploadingChatLogo ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {isRTL ? 'رفع شعار الدردشة' : 'Upload Chat Logo'}
              </Button>
              <p className="text-xs text-muted-foreground">
                {isRTL ? 'PNG أو SVG بخلفية شفافة' : 'PNG or SVG with transparent background'}
              </p>
            </div>
          </div>

          {/* Transparent Background Toggle */}
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <Label>{isRTL ? 'خلفية شفافة' : 'Transparent Background'}</Label>
              <p className="text-xs text-muted-foreground">
                {isRTL 
                  ? 'إزالة الخلفية الملونة لعرض الشعار بشفافية كاملة'
                  : 'Remove colored background for fully transparent logo'}
              </p>
            </div>
            <Switch
              checked={chatLogoTransparent}
              onCheckedChange={handleSaveChatLogoTransparent}
            />
          </div>

          {/* Background Color Picker - Only show if not transparent */}
          {!chatLogoTransparent && (
            <div className="flex items-center gap-4">
              <Label>{isRTL ? 'لون خلفية الشعار' : 'Logo Background Color'}</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={chatLogoBg}
                  onChange={(e) => setChatLogoBg(e.target.value)}
                  className="h-10 w-10 rounded-lg cursor-pointer border-2 border-border"
                />
                <Input
                  value={chatLogoBg}
                  onChange={(e) => setChatLogoBg(e.target.value)}
                  placeholder="#00B4A2"
                  className="w-28"
                  dir="ltr"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSaveChatLogoBg}
                  disabled={updateSetting.isPending}
                >
                  {isRTL ? 'حفظ' : 'Save'}
                </Button>
              </div>
            </div>
          )}

          {/* Logo Size Control */}
          <div className="flex items-center gap-4">
            <Label htmlFor="logoSize">{isRTL ? 'حجم الشعار (بالبكسل)' : 'Logo Size (px)'}</Label>
            <div className="flex items-center gap-2">
              <Input
                id="logoSize"
                type="number"
                min="24"
                max="128"
                value={chatLogoSize}
                onChange={(e) => setChatLogoSize(e.target.value)}
                className="w-24"
                dir="ltr"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={handleSaveChatLogoSize}
                disabled={updateSetting.isPending}
              >
                {isRTL ? 'حفظ' : 'Save'}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {isRTL ? '24-128 بكسل' : '24-128 px'}
            </p>
          </div>
        </div>

        {/* Preview */}
        <div className="border rounded-lg p-4 bg-muted/50">
          <Label className="mb-3 block">{isRTL ? 'معاينة' : 'Preview'}</Label>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground overflow-hidden">
              {logoUrl ? (
                <img src={logoUrl} alt="Logo" className="h-full w-full object-cover" />
              ) : (
                <span className="text-lg font-bold">IP</span>
              )}
            </div>
            <span className="text-xl font-bold">
              {isRTL ? appNameAr : appName}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
