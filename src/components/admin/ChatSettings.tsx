import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppSettings } from '@/hooks/useAppSettings';
import { useLanguageStore } from '@/stores/languageStore';
import { useToast } from '@/hooks/use-toast';
import { MessageSquare, Save, Loader2, Settings, Bot, Thermometer, Code, FileText, AlertCircle, Info } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export function ChatSettings() {
  const { language } = useLanguageStore();
  const isRTL = language === 'ar';
  const { toast } = useToast();
  const { settings, updateSetting, isLoading } = useAppSettings();

  // Chat AI Model Settings
  const [chatModel, setChatModel] = useState(settings?.chat_model || 'google/gemini-2.5-flash');
  const [chatTemperature, setChatTemperature] = useState(settings?.chat_temperature || '0.2');
  const [chatMaxTokens, setChatMaxTokens] = useState(settings?.chat_max_tokens || '4000');
  const [chatSystemPrompt, setChatSystemPrompt] = useState(
    settings?.chat_system_prompt || 
    `أنت "IntelliPath" - المرشد الأكاديمي الذكي للجامعة السورية الخاصة (SPU)، متخصص في مساعدة طلاب كلية هندسة الذكاء الاصطناعي.

## دورك:
- تقديم النصائح الأكاديمية المخصصة للطلاب
- المساعدة في التخطيط للمقررات واختيارها
- شرح المتطلبات الأكاديمية والمتطلبات المسبقة للمقررات
- تقديم نصائح لتحسين المعدل التراكمي
- المساعدة في التخطيط للمسار المهني
- الإجابة على الأسئلة المتعلقة بالحياة الجامعية

## إرشادات مهمة:
1. كن ودوداً ومشجعاً دائماً
2. قدم إجابات واضحة ومختصرة
3. استخدم اللغة العربية الفصحى مع لمسة عصرية
4. عندما يُسأل عن مقرر معين، اشرح أهميته ومتطلباته
5. شجع الطالب على السؤال والاستفسار
6. قدم نصائح عملية قابلة للتطبيق
7. إذا لم تكن متأكداً من معلومة، اعترف بذلك واقترح مصدراً موثوقاً

## أقسام كلية هندسة الذكاء الاصطناعي في SPU (خطة 2026):
- قسم هندسة البرمجيات ونظم المعلومات الذكية
- قسم هندسة الذكاء الاصطناعي وعلوم البيانات
- قسم هندسة نظم أمن المعلومات الذكية
- قسم هندسة الروبوت والنظم الذكية
- قسم هندسة الاتصالات الذكية
- قسم الهندسة الطبية الذكية والمعلوماتية الحيوية

## أقسام كلية الهندسة في SPU (خطة 2022):
- قسم الهندسة المعلوماتية (ويضم: هندسة البرمجيات ونظم المعلومات، هندسة الذكاء الصنعي وعلوم البيانات، هندسة أمن النظم والشبكات الحاسوبية)
- قسم هندسة التحكم والروبوت
- قسم هندسة الاتصالات

## نظام الدرجات:
A (90-100), B+ (85-89), B (80-84), C+ (75-79), C (70-74), D+ (65-69), D (60-64), F (<60)

ابدأ دائماً بتحية الطالب وتقديم المساعدة.`
  );

  // Chat Behavior Settings
  const [chatMaxIterations, setChatMaxIterations] = useState(settings?.chat_max_iterations || '5');
  const [chatStreaming, setChatStreaming] = useState(settings?.chat_streaming === 'true' || settings?.chat_streaming === undefined);
  const [chatEnableTools, setChatEnableTools] = useState(settings?.chat_enable_tools === 'true' || settings?.chat_enable_tools === undefined);

  // Update state when settings change
  useEffect(() => {
    if (settings) {
      setChatModel(settings?.chat_model || 'google/gemini-2.5-flash');
      setChatTemperature(settings?.chat_temperature || '0.2');
      setChatMaxTokens(settings?.chat_max_tokens || '4000');
      setChatMaxIterations(settings?.chat_max_iterations || '5');
      setChatStreaming(settings?.chat_streaming === 'true' || settings?.chat_streaming === undefined);
      setChatEnableTools(settings?.chat_enable_tools === 'true' || settings?.chat_enable_tools === undefined);
      if (settings?.chat_system_prompt) {
        setChatSystemPrompt(settings.chat_system_prompt);
      }
    }
  }, [settings]);

  const handleSaveAll = async () => {
    try {
      // Validate inputs
      const temperature = parseFloat(chatTemperature);
      if (isNaN(temperature) || temperature < 0 || temperature > 2) {
        toast({
          title: isRTL ? 'خطأ في القيمة' : 'Invalid Value',
          description: isRTL ? 'درجة الحرارة يجب أن تكون بين 0 و 2' : 'Temperature must be between 0 and 2',
          variant: 'destructive',
        });
        return;
      }

      const maxTokens = parseInt(chatMaxTokens);
      if (isNaN(maxTokens) || maxTokens < 100 || maxTokens > 32000) {
        toast({
          title: isRTL ? 'خطأ في القيمة' : 'Invalid Value',
          description: isRTL ? 'عدد الرموز الأقصى يجب أن يكون بين 100 و 32000' : 'Max tokens must be between 100 and 32000',
          variant: 'destructive',
        });
        return;
      }

      const maxIterations = parseInt(chatMaxIterations);
      if (isNaN(maxIterations) || maxIterations < 1 || maxIterations > 20) {
        toast({
          title: isRTL ? 'خطأ في القيمة' : 'Invalid Value',
          description: isRTL ? 'عدد التكرارات الأقصى يجب أن يكون بين 1 و 20' : 'Max iterations must be between 1 and 20',
          variant: 'destructive',
        });
        return;
      }

      // Save all settings
      await updateSetting.mutateAsync({ key: 'chat_model', value: chatModel });
      await updateSetting.mutateAsync({ key: 'chat_temperature', value: chatTemperature });
      await updateSetting.mutateAsync({ key: 'chat_max_tokens', value: chatMaxTokens });
      await updateSetting.mutateAsync({ key: 'chat_max_iterations', value: chatMaxIterations });
      await updateSetting.mutateAsync({ key: 'chat_streaming', value: chatStreaming.toString() });
      await updateSetting.mutateAsync({ key: 'chat_enable_tools', value: chatEnableTools.toString() });
      await updateSetting.mutateAsync({ key: 'chat_system_prompt', value: chatSystemPrompt });

      toast({
        title: isRTL ? 'تم الحفظ' : 'Saved',
        description: isRTL ? 'تم حفظ إعدادات الدردشة بنجاح' : 'Chat settings saved successfully',
      });
    } catch (error: any) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  };

  const handleResetToDefaults = () => {
    if (confirm(isRTL ? 'هل تريد إعادة تعيين جميع الإعدادات إلى القيم الافتراضية؟' : 'Reset all settings to defaults?')) {
      setChatModel('google/gemini-2.5-flash');
      setChatTemperature('0.2');
      setChatMaxTokens('4000');
      setChatMaxIterations('5');
      setChatStreaming(true);
      setChatEnableTools(true);
      setChatSystemPrompt(`أنت "IntelliPath" - المستشار الأكاديمي الذكي للجامعة السورية الخاصة (SPU)، متخصص في مساعدة طلاب كلية هندسة الذكاء الاصطناعي.

## دورك:
- تقديم النصائح الأكاديمية المخصصة للطلاب
- المساعدة في التخطيط للمقررات واختيارها
- شرح المتطلبات الأكاديمية والمتطلبات المسبقة للمقررات
- تقديم نصائح لتحسين المعدل التراكمي
- المساعدة في التخطيط للمسار المهني
- الإجابة على الأسئلة المتعلقة بالحياة الجامعية

## إرشادات مهمة:
1. كن ودوداً ومشجعاً دائماً
2. قدم إجابات واضحة ومختصرة
3. استخدم اللغة العربية الفصحى مع لمسة عصرية
4. عندما يُسأل عن مقرر معين، اشرح أهميته ومتطلباته
5. شجع الطالب على السؤال والاستفسار
6. قدم نصائح عملية قابلة للتطبيق
7. إذا لم تكن متأكداً من معلومة، اعترف بذلك واقترح مصدراً موثوقاً

## أقسام كلية هندسة الذكاء الاصطناعي في SPU (خطة 2026):
- قسم هندسة البرمجيات ونظم المعلومات الذكية
- قسم هندسة الذكاء الاصطناعي وعلوم البيانات
- قسم هندسة نظم أمن المعلومات الذكية
- قسم هندسة الروبوت والنظم الذكية
- قسم هندسة الاتصالات الذكية
- قسم الهندسة الطبية الذكية والمعلوماتية الحيوية

## أقسام كلية الهندسة في SPU (خطة 2022):
- قسم الهندسة المعلوماتية (ويضم: هندسة البرمجيات ونظم المعلومات، هندسة الذكاء الصنعي وعلوم البيانات، هندسة أمن النظم والشبكات الحاسوبية)
- قسم هندسة التحكم والروبوت
- قسم هندسة الاتصالات

## نظام الدرجات:
A (90-100), B+ (85-89), B (80-84), C+ (75-79), C (70-74), D+ (65-69), D (60-64), F (<60)

ابدأ دائماً بتحية الطالب وتقديم المساعدة.`);
    }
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
          <MessageSquare className="h-5 w-5" />
          {isRTL ? 'إعدادات الدردشة' : 'Chat Settings'}
        </CardTitle>
        <CardDescription>
          {isRTL 
            ? 'تكوين نموذج الذكاء الاصطناعي وسلوك الدردشة (مدير النظام فقط)'
            : 'Configure AI model and chat behavior (Admin only)'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Info Alert */}
        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>{isRTL ? 'معلومات مهمة' : 'Important Information'}</AlertTitle>
          <AlertDescription>
            {isRTL 
              ? 'التغييرات في هذه الإعدادات ستؤثر على سلوك الذكاء الاصطناعي في الدردشة. تأكد من فهم التأثيرات قبل التعديل.'
              : 'Changes to these settings will affect AI behavior in chat. Make sure you understand the implications before modifying.'}
          </AlertDescription>
        </Alert>

        {/* AI Model Settings */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-secondary" />
            <Label className="text-base font-semibold">
              {isRTL ? 'إعدادات نموذج الذكاء الاصطناعي' : 'AI Model Settings'}
            </Label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="chatModel">{isRTL ? 'النموذج' : 'Model'}</Label>
              <Input
                id="chatModel"
                value={chatModel}
                onChange={(e) => setChatModel(e.target.value)}
                placeholder="google/gemini-2.5-flash"
                dir="ltr"
              />
              <p className="text-xs text-muted-foreground">
                {isRTL ? 'مثال: google/gemini-2.5-flash, openai/gpt-4o' : 'Examples: google/gemini-2.5-flash, openai/gpt-4o'}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="chatTemperature" className="flex items-center gap-2">
                <Thermometer className="h-4 w-4" />
                {isRTL ? 'درجة الحرارة' : 'Temperature'}
              </Label>
              <Input
                id="chatTemperature"
                type="number"
                min="0"
                max="2"
                step="0.1"
                value={chatTemperature}
                onChange={(e) => setChatTemperature(e.target.value)}
                dir="ltr"
              />
              <p className="text-xs text-muted-foreground">
                {isRTL 
                  ? '0.0 = دقيق، 2.0 = إبداعي (القيمة الموصى بها: 0.2)'
                  : '0.0 = precise, 2.0 = creative (Recommended: 0.2)'}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="chatMaxTokens">{isRTL ? 'الحد الأقصى للرموز' : 'Max Tokens'}</Label>
              <Input
                id="chatMaxTokens"
                type="number"
                min="100"
                max="32000"
                value={chatMaxTokens}
                onChange={(e) => setChatMaxTokens(e.target.value)}
                dir="ltr"
              />
              <p className="text-xs text-muted-foreground">
                {isRTL 
                  ? 'الحد الأقصى لطول الاستجابة (القيمة الموصى بها: 4000)'
                  : 'Maximum response length (Recommended: 4000)'}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="chatMaxIterations">{isRTL ? 'الحد الأقصى للتكرارات' : 'Max Iterations'}</Label>
              <Input
                id="chatMaxIterations"
                type="number"
                min="1"
                max="20"
                value={chatMaxIterations}
                onChange={(e) => setChatMaxIterations(e.target.value)}
                dir="ltr"
              />
              <p className="text-xs text-muted-foreground">
                {isRTL 
                  ? 'عدد المحاولات القصوى للذكاء الاصطناعي (القيمة الموصى بها: 5)'
                  : 'Maximum AI reasoning iterations (Recommended: 5)'}
              </p>
            </div>
          </div>
        </div>

        <Separator />

        {/* Chat Behavior Settings */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-secondary" />
            <Label className="text-base font-semibold">
              {isRTL ? 'إعدادات سلوك الدردشة' : 'Chat Behavior Settings'}
            </Label>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 rounded-lg border">
              <div className="space-y-1">
                <Label htmlFor="chatStreaming">{isRTL ? 'البث المباشر' : 'Streaming'}</Label>
                <p className="text-xs text-muted-foreground">
                  {isRTL 
                    ? 'عرض الاستجابة بشكل تدريجي أثناء الإنشاء'
                    : 'Display response progressively as it\'s being generated'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="chatStreaming"
                  checked={chatStreaming}
                  onChange={(e) => setChatStreaming(e.target.checked)}
                  className="h-5 w-5 rounded border-border cursor-pointer"
                />
              </div>
            </div>

            <div className="flex items-center justify-between p-4 rounded-lg border">
              <div className="space-y-1">
                <Label htmlFor="chatEnableTools">{isRTL ? 'تفعيل الأدوات' : 'Enable Tools'}</Label>
                <p className="text-xs text-muted-foreground">
                  {isRTL 
                    ? 'السماح للذكاء الاصطناعي باستخدام الأدوات (بحث، قاعدة المعرفة، إلخ)'
                    : 'Allow AI to use tools (search, knowledge base, etc.)'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="chatEnableTools"
                  checked={chatEnableTools}
                  onChange={(e) => setChatEnableTools(e.target.checked)}
                  className="h-5 w-5 rounded border-border cursor-pointer"
                />
              </div>
            </div>
          </div>
        </div>

        <Separator />

        {/* System Prompt */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-secondary" />
            <Label className="text-base font-semibold">
              {isRTL ? 'النص التوجيهي للنظام' : 'System Prompt'}
            </Label>
          </div>

          <div className="space-y-2">
            <Textarea
              id="chatSystemPrompt"
              value={chatSystemPrompt}
              onChange={(e) => setChatSystemPrompt(e.target.value)}
              rows={15}
              className="font-mono text-sm"
              dir={isRTL ? 'rtl' : 'ltr'}
            />
            <p className="text-xs text-muted-foreground">
              {isRTL 
                ? 'النص التوجيهي الذي يحدد دور وشخصية الذكاء الاصطناعي'
                : 'The prompt that defines the AI\'s role and personality'}
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 pt-4 border-t">
          <Button 
            onClick={handleSaveAll} 
            disabled={updateSetting.isPending}
            className="gap-2"
          >
            {updateSetting.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {isRTL ? 'حفظ جميع الإعدادات' : 'Save All Settings'}
          </Button>

          <Button 
            variant="outline"
            onClick={handleResetToDefaults}
            disabled={updateSetting.isPending}
            className="gap-2"
          >
            {isRTL ? 'إعادة تعيين' : 'Reset to Defaults'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}