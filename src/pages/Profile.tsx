import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, useInView } from 'framer-motion';
import { MainLayout } from '@/components/layout/MainLayout';
import { AnimatedBackground } from '@/components/ui/animated-background';
import { ParticlesBackground } from '@/components/ui/particles-background';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useLanguageStore } from '@/stores/languageStore';
import { useAuthStore } from '@/stores/authStore';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAcademicRecord } from '@/hooks/useAcademicRecord';
import { useAvatarUpload } from '@/hooks/useAvatarUpload';
import { User, Save, Camera, GraduationCap, BookOpen, Award, Lock, ShieldCheck, Crown, Loader2, RefreshCw, AlertTriangle, CheckCircle, Clock } from 'lucide-react';

// تخصصات كلية هندسة الذكاء الاصطناعي - الجامعة السورية الخاصة
// خطة 2026 - كلية هندسة الذكاء الاصطناعي
const specializations2026 = [
  { value: 'هندسة البرمجيات ونظم المعلومات الذكية', labelAr: 'هندسة البرمجيات ونظم المعلومات الذكية (خطة 2026)', labelEn: 'Software Engineering and Intelligent Information Systems (Plan 2026)' },
  { value: 'هندسة الذكاء الاصطناعي وعلوم البيانات', labelAr: 'هندسة الذكاء الاصطناعي وعلوم البيانات (خطة 2026)', labelEn: 'Artificial Intelligence Engineering and Data Science (Plan 2026)' },
  { value: 'هندسة نظم أمن المعلومات الذكية', labelAr: 'هندسة نظم أمن المعلومات الذكية (خطة 2026)', labelEn: 'Intelligent Information Security Systems Engineering (Plan 2026)' },
  { value: 'هندسة الروبوت والنظم الذكية', labelAr: 'هندسة الروبوت والنظم الذكية (خطة 2026)', labelEn: 'Robotics and Intelligent Systems Engineering (Plan 2026)' },
  { value: 'هندسة الاتصالات الذكية', labelAr: 'هندسة الاتصالات الذكية (خطة 2026)', labelEn: 'Smart Communications Engineering (Plan 2026)' },
  { value: 'الهندسة الطبية الذكية والمعلوماتية الحيوية', labelAr: 'الهندسة الطبية الذكية والمعلوماتية الحيوية (خطة 2026)', labelEn: 'Smart Medical Engineering and Bioinformatics (Plan 2026)' },
];

// خطة 2022 - كلية الهندسة
const specializations2022 = [
  { value: 'هندسة البرمجيات ونظم المعلومات', labelAr: 'هندسة البرمجيات ونظم المعلومات (خطة 2022)', labelEn: 'Software Engineering and Information Systems (Plan 2022)' },
  { value: 'هندسة الذكاء الصنعي وعلوم البيانات', labelAr: 'هندسة الذكاء الصنعي وعلوم البيانات (خطة 2022)', labelEn: 'Artificial Intelligence Engineering and Data Science (Plan 2022)' },
  { value: 'هندسة أمن النظم والشبكات الحاسوبية', labelAr: 'هندسة أمن النظم والشبكات الحاسوبية (خطة 2022)', labelEn: 'Network and Systems Security Engineering (Plan 2022)' },
  { value: 'هندسة التحكم والروبوت', labelAr: 'هندسة التحكم والروبوت (خطة 2022)', labelEn: 'Control and Robotics Engineering (Plan 2022)' },
  { value: 'هندسة الاتصالات', labelAr: 'هندسة الاتصالات (خطة 2022)', labelEn: 'Communications Engineering (Plan 2022)' },
];

// خطة ما قبل 2022 - خطة قديمة
const specializationsLegacy = [
  { value: 'هندسة المعلوماتية', labelAr: 'هندسة المعلوماتية (خطة قديمة - قبل 2022)', labelEn: 'Information Engineering (Legacy Plan - Before 2022)' },
];

// دمج جميع التخصصات
const SPECIALIZATIONS = [
  ...specializations2026,
  ...specializations2022,
  ...specializationsLegacy,
];

export default function Profile() {
  const { language } = useLanguageStore();
  const { user, userRole } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isRTL = language === 'ar';

  // Get academic record data - only for students
  const { studentId, summary, hasAcademicRecord, isLoading: academicLoading, yearLevel } = useAcademicRecord();
  const { uploadAvatar, isUploading: isAvatarUploading } = useAvatarUpload(user?.id);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Initialize formData from profile if available, otherwise use empty strings
  const [formData, setFormData] = useState<{
    full_name: string;
    full_name_ar: string;
    phone: string;
  }>(() => ({
    full_name: '',
    full_name_ar: '',
    phone: '',
  }));

  // Specialization change request state
  const [showSpecializationDialog, setShowSpecializationDialog] = useState(false);
  const [newSpecialization, setNewSpecialization] = useState('');
  const [changeReason, setChangeReason] = useState('');
  const [isSubmittingRequest, setIsSubmittingRequest] = useState(false);

  // Fetch student data for specialization
  const { data: studentData } = useQuery({
    queryKey: ['student-profile', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from('students')
        .select('id, department, major, student_id')
        .eq('user_id', user.id)
        .maybeSingle();
      
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id && (userRole === 'student' || !userRole),
  });

  // Fetch pending specialization change requests
  const { data: pendingRequest } = useQuery({
    queryKey: ['specialization-request', user?.id],
    queryFn: async () => {
      if (!user?.id || !studentData?.id) return null;
      const { data, error } = await supabase
        .from('specialization_change_requests')
        .select('*')
        .eq('student_id', studentData.id)
        .eq('status', 'pending')
        .maybeSingle();
      
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id && !!studentData?.id,
  });

  // Submit specialization change request
  const submitSpecializationRequest = async () => {
    if (!user?.id || !studentData?.id || !newSpecialization) return;

    setIsSubmittingRequest(true);
    try {
      const { error } = await supabase
        .from('specialization_change_requests')
        .insert({
          student_id: studentData.id,
          user_id: user.id,
          current_specialization: studentData.department || studentData.major || '',
          requested_specialization: newSpecialization,
          reason: changeReason,
        });

      if (error) throw error;

      toast({
        title: isRTL ? 'تم إرسال الطلب' : 'Request Submitted',
        description: isRTL 
          ? 'سيتم مراجعة طلبك من قبل الإدارة'
          : 'Your request will be reviewed by administration',
      });

      setShowSpecializationDialog(false);
      setNewSpecialization('');
      setChangeReason('');
      queryClient.invalidateQueries({ queryKey: ['specialization-request'] });
    } catch (error) {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL ? 'فشل إرسال الطلب' : 'Failed to submit request',
        variant: 'destructive',
      });
    } finally {
      setIsSubmittingRequest(false);
    }
  };

  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile', user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();
      
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  // Update formData when profile data is loaded or changes
  useEffect(() => {
    if (profile) {
      setFormData({
        full_name: profile.full_name || '',
        full_name_ar: profile.full_name_ar ?? '',
        phone: profile.phone ?? '',
      });
    } else if (!isLoading && user?.id) {
      // Reset to empty if profile doesn't exist yet (new user)
      setFormData({
        full_name: '',
        full_name_ar: '',
        phone: '',
      });
    }
  }, [profile, isLoading, user?.id]);

  const updateProfile = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (!user?.id || !user?.email) throw new Error('Not authenticated');
      
      // Prepare data for upsert
      const updateData = {
        user_id: user.id,
        email: user.email,
        full_name: (data.full_name || '').trim(),
        full_name_ar: (data.full_name_ar || '').trim() || null,
        // Save phone - trim if not empty, otherwise save as null
        phone: (data.phone || '').trim() || null,
      };
      
      const { error } = await supabase
        .from('profiles')
        .upsert(updateData, {
          onConflict: 'user_id'
        });
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile', user?.id] });
      toast({
        title: isRTL ? 'تم الحفظ' : 'Saved',
        description: isRTL ? 'تم تحديث الملف الشخصي بنجاح' : 'Profile updated successfully',
      });
    },
    onError: () => {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL ? 'فشل تحديث الملف الشخصي' : 'Failed to update profile',
        variant: 'destructive',
      });
    },
  });

  const handleSave = () => {
    updateProfile.mutate(formData);
  };

  // Handle avatar upload
  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await uploadAvatar(file);
    }
  };

  // Get role display text
  const getRoleDisplay = () => {
    if (userRole === 'admin') {
      return { ar: 'مدير النظام', en: 'System Admin', icon: Crown, color: 'bg-red-500' };
    }
    if (userRole === 'advisor') {
      return { ar: 'مشرف أكاديمي', en: 'Academic Advisor', icon: ShieldCheck, color: 'bg-blue-500' };
    }
    return { ar: 'طالب', en: 'Student', icon: GraduationCap, color: 'bg-primary' };
  };

  const roleInfo = getRoleDisplay();
  const isStudent = userRole === 'student' || !userRole;

  // Refs for scroll animations
  const headerRef = useRef(null);
  const contentRef = useRef(null);
  const headerInView = useInView(headerRef, { once: true, amount: 0.3 });
  const contentInView = useInView(contentRef, { once: true, amount: 0.2 });

  if (isLoading) {
    return (
      <div className="min-h-screen relative">
        <AnimatedBackground />
        <div className="flex items-center justify-center h-screen">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative" dir={isRTL ? 'rtl' : 'ltr'}>
      <AnimatedBackground />
      <MainLayout>
        <div className="relative z-10 min-h-full">
          {/* Particles Background */}
          <div className="absolute inset-0">
            <ParticlesBackground particleCount={60} />
          </div>
          
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12" ref={contentRef}>
            {/* Header with Role Badge */}
            <motion.div
              ref={headerRef}
              initial={{ opacity: 0, y: 30 }}
              animate={headerInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="mb-8 sm:mb-12"
            >
              <div className="relative overflow-hidden rounded-3xl border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md p-6 sm:p-8 shadow-xl">
                {/* Animated Background Gradient */}
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 dark:from-cyan-500/15 dark:via-purple-500/15 dark:to-pink-500/15" />
                
                {/* Glowing Border Effect */}
                <div className="absolute inset-0 rounded-3xl opacity-0 hover:opacity-100 transition-opacity duration-300">
                  <div className="absolute inset-0 rounded-3xl bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                </div>
                
                <div className="relative z-10 flex flex-col sm:flex-row items-center sm:items-start gap-6">
                  <motion.div
                    className="relative group"
                    whileHover={{ scale: 1.05 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 20 }}
                  >
                    <Avatar className="h-24 w-24 sm:h-28 sm:w-28 border-4 border-white dark:border-slate-700 shadow-xl">
                      <AvatarImage src={profile?.avatar_url || ''} />
                      <AvatarFallback className={`text-3xl text-white ${roleInfo.color}`}>
                        {(profile?.full_name || user?.email || 'U')[0].toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleAvatarChange}
                      accept="image/*"
                      className="hidden"
                    />
                    <motion.div
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                    >
                      <Button 
                        size="icon" 
                        variant="secondary" 
                        className="absolute -bottom-1 -end-1 h-9 w-9 rounded-full bg-white dark:bg-slate-800 shadow-lg opacity-90 group-hover:opacity-100 transition-opacity border-2 border-indigo-500/30 dark:border-cyan-500/30"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isAvatarUploading}
                      >
                        {isAvatarUploading ? (
                          <Loader2 className="h-4 w-4 animate-spin text-indigo-600 dark:text-cyan-400" />
                        ) : (
                          <Camera className="h-4 w-4 text-indigo-600 dark:text-cyan-400" />
                        )}
                      </Button>
                    </motion.div>
                  </motion.div>
                  <div className="flex-1 text-center sm:text-start">
                    <div className="flex flex-col sm:flex-row items-center sm:items-center gap-3 mb-2">
                      <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">
                        {isRTL ? profile?.full_name_ar : profile?.full_name || user?.email}
                      </h1>
                      <Badge className={`${roleInfo.color} text-white flex items-center gap-1.5 px-3 py-1 shadow-lg`}>
                        <roleInfo.icon className="h-3.5 w-3.5" />
                        {isRTL ? roleInfo.ar : roleInfo.en}
                      </Badge>
                    </div>
                    <p className="text-gray-600 dark:text-gray-300">{user?.email}</p>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Academic Identity Card - ONLY for Students */}
            {isStudent && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={contentInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                transition={{ duration: 0.5, delay: 0.3 }}
                className="mb-6"
              >
                <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-indigo-500/30 dark:hover:border-cyan-500/30 transition-all duration-300">
                  {/* Animated Background Gradient */}
                  <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 dark:from-cyan-500/15 dark:via-purple-500/15 dark:to-pink-500/15" />
                  
                  {/* Glowing Border Effect */}
                  <div className="absolute inset-0 rounded-lg opacity-0 hover:opacity-100 transition-opacity duration-300">
                    <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                  </div>
                  
                  <CardHeader className="relative z-10">
                    <CardTitle className="flex items-center gap-2">
                      <motion.div
                        className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center shadow-lg"
                        whileHover={{ rotate: 10, scale: 1.1 }}
                      >
                        <GraduationCap className="h-5 w-5 text-white" />
                      </motion.div>
                      {isRTL ? 'الهوية الأكاديمية' : 'Academic Identity'}
                    </CardTitle>
                    <CardDescription>
                      {isRTL ? 'الرقم الجامعي الخاص بك - لا يمكن تغييره' : 'Your university ID - cannot be changed'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4 relative z-10">
                    {/* Student ID - Read Only */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2">
                        <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                        {isRTL ? 'الرقم الجامعي' : 'University ID'}
                      </Label>
                      <div className="relative">
                        <Input
                          value={studentId || ''}
                          disabled
                          className="bg-muted font-mono text-lg font-bold tracking-wider"
                        />
                        <Badge className="absolute end-2 top-1/2 -translate-y-1/2 bg-primary/10 text-primary">
                          {isRTL ? 'ثابت' : 'Fixed'}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {isRTL 
                          ? 'تم تحديد الرقم الجامعي عند إنشاء الحساب ولا يمكن تغييره'
                          : 'University ID was set during registration and cannot be changed'}
                      </p>
                    </div>

                    {/* Specialization Section */}
                    <div className="space-y-3 pt-4 border-t">
                      <div className="flex items-center justify-between">
                        <Label className="flex items-center gap-2">
                          <BookOpen className="h-3.5 w-3.5 text-muted-foreground" />
                          {isRTL ? 'التخصص' : 'Specialization'}
                        </Label>
                        {pendingRequest && (
                          <Badge variant="secondary" className="flex items-center gap-1 bg-yellow-500/10 text-yellow-600">
                            <Clock className="h-3 w-3" />
                            {isRTL ? 'طلب قيد المراجعة' : 'Request Pending'}
                          </Badge>
                        )}
                      </div>
                      
                      <div className="p-4 rounded-lg bg-muted/50 space-y-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-semibold text-sm">
                              {studentData?.department || studentData?.major || summary?.major || (isRTL ? 'غير محدد' : 'Not specified')}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {isRTL ? 'كلية هندسة الذكاء الاصطناعي' : 'Faculty of AI Engineering'}
                            </p>
                            {yearLevel && (
                              <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                                {isRTL ? `السنة ${yearLevel}` : `Year ${yearLevel}`}
                              </p>
                            )}
                          </div>
                          
                          {!pendingRequest && (
                            <Dialog open={showSpecializationDialog} onOpenChange={setShowSpecializationDialog}>
                              <DialogTrigger asChild>
                                <Button variant="outline" size="sm" className="gap-1">
                                  <RefreshCw className="h-3 w-3" />
                                  {isRTL ? 'طلب تغيير' : 'Request Change'}
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="max-w-md">
                                <DialogHeader>
                                  <DialogTitle>{isRTL ? 'طلب تغيير التخصص' : 'Request Specialization Change'}</DialogTitle>
                                  <DialogDescription>
                                    {isRTL 
                                      ? 'سيتم مراجعة طلبك من قبل الإدارة والتحقق من مطابقته للسجلات الأكاديمية'
                                      : 'Your request will be reviewed by administration and verified against academic records'}
                                  </DialogDescription>
                                </DialogHeader>
                                
                                <div className="space-y-4 py-4">
                                  <div className="space-y-2">
                                    <Label>{isRTL ? 'التخصص الحالي' : 'Current Specialization'}</Label>
                                    <Input 
                                      value={studentData?.department || studentData?.major || ''} 
                                      disabled 
                                      className="bg-muted"
                                    />
                                  </div>
                                  
                                  <div className="space-y-2">
                                    <Label>{isRTL ? 'التخصص الجديد المطلوب' : 'Requested New Specialization'}</Label>
                                    <Select value={newSpecialization} onValueChange={setNewSpecialization}>
                                      <SelectTrigger>
                                        <SelectValue placeholder={isRTL ? 'اختر التخصص' : 'Select Specialization'} />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {SPECIALIZATIONS.filter(s => s.value !== (studentData?.department || studentData?.major)).map((spec) => (
                                          <SelectItem key={spec.value} value={spec.value}>
                                            {isRTL ? spec.labelAr : spec.labelEn}
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  
                                  <div className="space-y-2">
                                    <Label>{isRTL ? 'سبب التغيير (اختياري)' : 'Reason for Change (Optional)'}</Label>
                                    <Textarea
                                      value={changeReason}
                                      onChange={(e) => setChangeReason(e.target.value)}
                                      placeholder={isRTL ? 'اكتب سبب طلب التغيير...' : 'Write the reason for change request...'}
                                      className="min-h-20"
                                    />
                                  </div>
                                  
                                  <div className="flex items-start gap-2 p-3 rounded-lg bg-yellow-500/10 text-yellow-700 dark:text-yellow-400">
                                    <AlertTriangle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                                    <p className="text-xs">
                                      {isRTL 
                                        ? 'سيتم التحقق من التخصص الجديد مع سجلاتك الأكاديمية. قد يتم رفض الطلب إذا لم يتطابق مع السجلات.'
                                        : 'The new specialization will be verified against your academic records. The request may be rejected if it does not match records.'}
                                    </p>
                                  </div>
                                </div>
                                
                                <DialogFooter>
                                  <Button variant="outline" onClick={() => setShowSpecializationDialog(false)}>
                                    {isRTL ? 'إلغاء' : 'Cancel'}
                                  </Button>
                                  <Button 
                                    onClick={submitSpecializationRequest}
                                    disabled={!newSpecialization || isSubmittingRequest}
                                  >
                                    {isSubmittingRequest ? (
                                      <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                      isRTL ? 'إرسال الطلب' : 'Submit Request'
                                    )}
                                  </Button>
                                </DialogFooter>
                              </DialogContent>
                            </Dialog>
                          )}
                        </div>
                        
                        {pendingRequest && (
                          <div className="flex items-center gap-2 p-2 rounded bg-yellow-500/5 text-xs">
                            <Clock className="h-3.5 w-3.5 text-yellow-600" />
                            <span className="text-muted-foreground">
                              {isRTL ? 'التخصص المطلوب:' : 'Requested:'} <span className="font-medium">{pendingRequest.requested_specialization}</span>
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Academic Summary if has records */}
                    {hasAcademicRecord && summary && (
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 pt-4 border-t">
                        <div className="text-center p-3 rounded-lg bg-muted/50">
                          <p className="text-xs text-muted-foreground">{isRTL ? 'الكلية' : 'College'}</p>
                          <p className="font-semibold text-sm">{summary.college}</p>
                        </div>
                        <div className="text-center p-3 rounded-lg bg-muted/50">
                          <p className="text-xs text-muted-foreground">{isRTL ? 'المعدل التراكمي' : 'GPA'}</p>
                          <p className="font-bold text-lg text-primary">{summary.cumulativeGPA.toFixed(2)}</p>
                        </div>
                        <div className="text-center p-3 rounded-lg bg-muted/50">
                          <p className="text-xs text-muted-foreground">{isRTL ? 'الساعات المنجزة' : 'Credits'}</p>
                          <p className="font-bold text-lg">{summary.totalCompletedHours} / {summary.requiredHours || 180}</p>
                        </div>
                      </div>
                    )}

                    {/* Progress to Graduation */}
                    {hasAcademicRecord && summary && (
                      <div className="space-y-2 pt-2">
                        <div className="flex items-center justify-between text-sm">
                          <span className="flex items-center gap-2">
                            <Award className="h-4 w-4 text-primary" />
                            {isRTL ? 'التقدم نحو التخرج' : 'Progress to Graduation'}
                          </span>
                          <span className="font-bold">{summary.progressPercentage.toFixed(1)}%</span>
                        </div>
                        <Progress value={summary.progressPercentage} className="h-3" />
                        <div className="flex items-center justify-between gap-3 flex-wrap">
                          <Badge 
                            variant="outline" 
                            className="text-xs font-medium bg-muted/50 border-muted-foreground/20 flex items-center gap-1.5"
                          >
                            <Clock className="h-3 w-3" />
                            <span>{isRTL ? 'ساعات متبقية:' : 'Remaining:'}</span>
                            <span className="font-bold">{summary.remainingHours}</span>
                          </Badge>
                          {summary.isGraduationEligible ? (
                            <Badge 
                              variant="default" 
                              className="text-xs font-medium bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white border-0 shadow-lg flex items-center gap-1.5"
                            >
                              <CheckCircle className="h-3 w-3" />
                              {isRTL ? 'مؤهل للتخرج' : 'Eligible for Graduation'}
                            </Badge>
                          ) : (
                            <Badge 
                              variant="default" 
                              className="text-xs font-medium bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white border-0 shadow-lg flex items-center gap-1.5"
                            >
                              <AlertTriangle className="h-3 w-3" />
                              {isRTL 
                                ? `تحتاج معدل ≥ 2.0 و ${summary.remainingHours} ساعة` 
                                : `Need GPA ≥ 2.0 & ${summary.remainingHours} credits`}
                            </Badge>
                          )}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {/* Admin/Advisor Info Card */}
            {!isStudent && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={contentInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
                transition={{ duration: 0.5, delay: 0.4 }}
                className="mb-6"
              >
                <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl transition-all duration-300">
                  {/* Animated Background Gradient */}
                  <div className={`absolute inset-0 bg-gradient-to-br ${userRole === 'admin' ? 'from-red-500/10 via-rose-500/10 to-pink-500/10' : 'from-blue-500/10 via-cyan-500/10 to-teal-500/10'} dark:${userRole === 'admin' ? 'from-red-500/15 via-rose-500/15 to-pink-500/15' : 'from-blue-500/15 via-cyan-500/15 to-teal-500/15'}`} />
                  
                  {/* Glowing Border Effect */}
                  <div className="absolute inset-0 rounded-lg opacity-0 hover:opacity-100 transition-opacity duration-300">
                    <div className={`absolute inset-0 rounded-lg bg-gradient-to-r ${userRole === 'admin' ? 'from-red-500 to-rose-500' : 'from-blue-500 to-cyan-500'} blur-xl opacity-30 dark:opacity-40`} />
                  </div>
                  
                  <CardHeader className="relative z-10">
                    <CardTitle className="flex items-center gap-2">
                      <motion.div
                        className={`w-10 h-10 rounded-xl bg-gradient-to-br ${userRole === 'admin' ? 'from-red-500 to-rose-500' : 'from-blue-500 to-cyan-500'} flex items-center justify-center shadow-lg`}
                        whileHover={{ rotate: 10, scale: 1.1 }}
                      >
                        <roleInfo.icon className="h-5 w-5 text-white" />
                      </motion.div>
                      {isRTL 
                        ? (userRole === 'admin' ? 'حساب مدير النظام' : 'حساب المشرف الأكاديمي')
                        : (userRole === 'admin' ? 'System Admin Account' : 'Academic Advisor Account')}
                    </CardTitle>
                    <CardDescription>
                      {isRTL 
                        ? (userRole === 'admin' ? 'لديك صلاحيات إدارة كاملة للنظام' : 'لديك صلاحيات الإشراف على الطلاب')
                        : (userRole === 'admin' ? 'You have full system administration privileges' : 'You have student supervision privileges')}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="relative z-10">
                    <div className="flex items-center gap-3 p-4 rounded-lg bg-muted/50">
                      <roleInfo.icon className={`h-8 w-8 text-${userRole === 'admin' ? 'red' : 'blue'}-500`} />
                      <div>
                        <p className="font-semibold text-gray-900 dark:text-white">{isRTL ? roleInfo.ar : roleInfo.en}</p>
                        <p className="text-sm text-gray-600 dark:text-gray-300">
                          {isRTL 
                            ? 'هذا الحساب ليس له هوية أكاديمية طلابية'
                            : 'This account does not have a student academic identity'}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {/* Personal Information Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={contentInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
              transition={{ duration: 0.5, delay: 0.2 }}
              className="mb-6"
            >
              <Card className="relative overflow-hidden border border-gray-200/50 dark:border-white/30 bg-white/90 dark:bg-slate-800/80 backdrop-blur-md shadow-xl hover:shadow-2xl hover:border-indigo-500/30 dark:hover:border-cyan-500/30 transition-all duration-300">
                {/* Animated Background Gradient */}
                <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/10 via-purple-500/10 to-pink-500/10 dark:from-cyan-500/15 dark:via-purple-500/15 dark:to-pink-500/15" />
                
                {/* Glowing Border Effect */}
                <div className="absolute inset-0 rounded-lg opacity-0 hover:opacity-100 transition-opacity duration-300">
                  <div className="absolute inset-0 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 blur-xl opacity-30 dark:opacity-40" />
                </div>
                
                <CardHeader className="relative z-10">
                  <CardTitle className="flex items-center gap-2">
                    <motion.div
                      className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center shadow-lg"
                      whileHover={{ rotate: 10, scale: 1.1 }}
                    >
                      <User className="h-5 w-5 text-white" />
                    </motion.div>
                    {isRTL ? 'الملف الشخصي' : 'Profile'}
                  </CardTitle>
                  <CardDescription>
                    {isRTL ? 'تحديث معلوماتك الشخصية' : 'Update your personal information'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 relative z-10">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="full_name" className="text-gray-900 dark:text-white/80">{isRTL ? 'الاسم الكامل (بالإنجليزية)' : 'Full Name (English)'}</Label>
                      <Input
                        id="full_name"
                        value={formData.full_name}
                        onChange={(e) => setFormData(prev => ({ ...prev, full_name: e.target.value }))}
                        placeholder="John Doe"
                        dir="ltr"
                        className="bg-white dark:bg-slate-700/50 border-gray-200 dark:border-white/10 text-gray-900 dark:text-white focus:border-indigo-500 dark:focus:border-cyan-500"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="full_name_ar" className="text-gray-900 dark:text-white/80">{isRTL ? 'الاسم الكامل (بالعربية)' : 'Full Name (Arabic)'}</Label>
                      <Input
                        id="full_name_ar"
                        value={formData.full_name_ar}
                        onChange={(e) => setFormData(prev => ({ ...prev, full_name_ar: e.target.value }))}
                        placeholder="الاسم الكامل"
                        dir="rtl"
                        className="bg-white dark:bg-slate-700/50 border-gray-200 dark:border-white/10 text-gray-900 dark:text-white focus:border-indigo-500 dark:focus:border-cyan-500"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-gray-900 dark:text-white/80">{isRTL ? 'البريد الإلكتروني' : 'Email'}</Label>
                    <Input 
                      id="email" 
                      value={user?.email || ''} 
                      disabled 
                      className="bg-muted dark:bg-slate-700/30"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone" className="text-gray-900 dark:text-white/80">{isRTL ? 'رقم الهاتف' : 'Phone Number'}</Label>
                    <Input
                      id="phone"
                      value={formData.phone}
                      onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                      placeholder="+963 9XX XXX XXX"
                      dir="ltr"
                      className="bg-white dark:bg-slate-700/50 border-gray-200 dark:border-white/10 text-gray-900 dark:text-white focus:border-indigo-500 dark:focus:border-cyan-500"
                    />
                  </div>
                  <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                    <Button 
                      onClick={handleSave} 
                      disabled={updateProfile.isPending} 
                      className="w-full bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-cyan-500 dark:via-purple-500 dark:to-pink-500 text-white font-medium shadow-lg hover:shadow-xl transition-all gap-2"
                    >
                      <Save className="h-4 w-4" />
                      {updateProfile.isPending ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          {isRTL ? 'جاري الحفظ...' : 'Saving...'}
                        </>
                      ) : (
                        isRTL ? 'حفظ التغييرات' : 'Save Changes'
                      )}
                    </Button>
                  </motion.div>
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </div>
      </MainLayout>
    </div>
  );
}
