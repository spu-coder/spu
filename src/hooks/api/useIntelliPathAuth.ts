/**
 * @deprecated This hook was designed for a separate backend API.
 * Use useAuthStore from '@/stores/authStore' instead, which uses Supabase Auth.
 * 
 * This file is kept for backward compatibility but delegates to Supabase Auth.
 */
import { useState, useCallback, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useLanguageStore } from '@/stores/languageStore';

interface UserInfo {
  id: string;
  email: string;
  full_name?: string;
  role?: string;
}

export function useIntelliPathAuth() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const { language } = useLanguageStore();
  const isRTL = language === 'ar';

  // Sync with Supabase auth state
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (session?.user) {
          setUser({
            id: session.user.id,
            email: session.user.email || '',
            full_name: session.user.user_metadata?.full_name,
            role: 'student',
          });
        } else {
          setUser(null);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const login = useCallback(async (data: { email: string; password: string }) => {
    setIsLoading(true);
    try {
      const { data: authData, error } = await supabase.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      });

      if (error) throw error;

      if (authData.user) {
        setUser({
          id: authData.user.id,
          email: authData.user.email || '',
          full_name: authData.user.user_metadata?.full_name,
          role: 'student',
        });
      }

      toast({
        title: isRTL ? 'تم تسجيل الدخول بنجاح' : 'Login Successful',
        description: isRTL ? 'مرحباً بك في النظام' : 'Welcome to the system',
        duration: 5000,
      });

      return authData;
    } catch (error: any) {
      toast({
        title: isRTL ? 'خطأ في تسجيل الدخول' : 'Login Error',
        description: error.message || (isRTL ? 'فشل في تسجيل الدخول' : 'Failed to login'),
        variant: 'destructive',
        duration: 5000,
      });
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const register = useCallback(async (data: { email: string; password: string; full_name?: string }) => {
    setIsLoading(true);
    try {
      const { data: authData, error } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          data: {
            full_name: data.full_name,
          },
        },
      });

      if (error) throw error;

      toast({
        title: isRTL ? 'تم إنشاء الحساب' : 'Account Created',
        description: isRTL ? 'تم تسجيلك بنجاح' : 'Registration successful',
        duration: 5000,
      });

      return authData;
    } catch (error: any) {
      toast({
        title: isRTL ? 'خطأ في التسجيل' : 'Registration Error',
        description: error.message || (isRTL ? 'فشل في إنشاء الحساب' : 'Failed to create account'),
        variant: 'destructive',
        duration: 5000,
      });
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const registerStudent = useCallback(async (data: { 
    email: string; 
    password: string; 
    full_name: string;
    student_id: string;
    department?: string;
  }) => {
    setIsLoading(true);
    try {
      const { data: authData, error } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          data: {
            full_name: data.full_name,
            student_id: data.student_id,
            department: data.department || 'هندسة المعلوماتية',
          },
        },
      });

      if (error) throw error;

      toast({
        title: isRTL ? 'تم إنشاء الحساب' : 'Account Created',
        description: isRTL ? 'تم تسجيلك كطالب بنجاح' : 'Student registration successful',
        duration: 5000,
      });

      return authData;
    } catch (error: any) {
      toast({
        title: isRTL ? 'خطأ في التسجيل' : 'Registration Error',
        description: error.message || (isRTL ? 'فشل في إنشاء حساب الطالب' : 'Failed to create student account'),
        variant: 'destructive',
        duration: 5000,
      });
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    toast({
      title: isRTL ? 'تم تسجيل الخروج' : 'Logged Out',
      description: isRTL ? 'نراك قريباً' : 'See you soon',
      duration: 5000,
    });
  }, [toast]);

  const fetchCurrentUser = useCallback(async () => {
    setIsLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session?.user) {
        const userInfo: UserInfo = {
          id: session.user.id,
          email: session.user.email || '',
          full_name: session.user.user_metadata?.full_name,
          role: 'student',
        };
        setUser(userInfo);
        return userInfo;
      }
      
      return null;
    } catch {
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    user,
    isLoading,
    login,
    register,
    registerStudent,
    logout,
    fetchCurrentUser,
  };
}
