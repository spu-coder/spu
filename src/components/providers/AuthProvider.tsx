import { useEffect, useRef } from 'react';
import type { User } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';

// Priority order: admin > advisor > student (higher = more privileges)
const ROLE_PRIORITY: Record<string, number> = {
  admin: 100,
  advisor: 50,
  student: 10,
};

const getHighestRole = (roles: { role: string }[]): 'student' | 'advisor' | 'admin' | null => {
  if (!roles || roles.length === 0) return null;
  
  let highestRole: string | null = null;
  let highestPriority = -1;
  
  for (const r of roles) {
    const priority = ROLE_PRIORITY[r.role] ?? 0;
    if (priority > highestPriority) {
      highestPriority = priority;
      highestRole = r.role;
    }
  }
  
  return highestRole as 'student' | 'advisor' | 'admin' | null;
};

const fetchAndSetRole = async (userId: string, setUserRole: (role: 'student' | 'advisor' | 'admin' | null) => void) => {
  try {
    const { data: rolesData, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId);
    
    if (error) {
      // Silently handle permission errors - default to student role
      if (error.code === 'PGRST301' || error.code === '42501' || error.status === 403) {
        if (import.meta.env.DEV) {
          console.debug('[AuthProvider] Role fetch permission restriction (defaulting to student)');
        }
        setUserRole('student');
        return;
      }
      // Only log unexpected errors
      if (import.meta.env.DEV) {
        console.debug('Error fetching roles:', error);
      }
      // Default to student on any error
      setUserRole('student');
      return;
    }
    
    if (rolesData && rolesData.length > 0) {
      const highestRole = getHighestRole(rolesData);
      if (import.meta.env.DEV) {
        console.debug('User roles:', rolesData, '-> Highest:', highestRole);
      }
      setUserRole(highestRole);
    } else {
      // Default to student role if no role assigned
      setUserRole('student');
    }
  } catch (err: any) {
    // Silently handle errors and default to student role
    if (import.meta.env.DEV) {
      console.debug('Error in fetchAndSetRole:', err);
    }
    setUserRole('student');
  }
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { setUser, setSession, setIsLoading, setUserRole } = useAuthStore();
  const queryClient = useQueryClient();
  const rolesFetchedRef = useRef<string | null>(null);
  const linkAttemptedRef = useRef<string | null>(null);
  const syncIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Ensure profile and student records exist
  const ensureRecordsExist = async (authUser: User): Promise<void> => {
    const metadata = authUser.user_metadata as any;
    const studentId = metadata?.student_id ? String(metadata.student_id) : '';
    const fullName = metadata?.full_name || '';
    const fullNameAr = metadata?.full_name_ar || '';
    const email = authUser.email || '';
    const phone = metadata?.phone || null;
    const department = metadata?.department || 'غير محدد';

    // Only log in development and when actually creating/updating records
    if (import.meta.env.DEV) {
      console.debug('[AuthProvider] Ensuring records for user:', authUser.id);
    }

    try {
      // 1. Check and create profile
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('id')
        .eq('user_id', authUser.id)
        .maybeSingle();

      if (!existingProfile) {
        console.log('[AuthProvider] Creating profile...');
        await supabase.from('profiles').insert({
          user_id: authUser.id,
          full_name: fullName || email.split('@')[0],
          full_name_ar: fullNameAr || null,
          email: email,
          phone: phone,
        });
      }

      // 2. Check and create student record
      const { data: existingStudent } = await supabase
        .from('students')
        .select('id, student_id')
        .eq('user_id', authUser.id)
        .maybeSingle();

      if (!existingStudent && studentId && /^\d{7,10}$/.test(studentId)) {
        console.log('[AuthProvider] Creating student record...');
        await supabase.from('students').insert({
          user_id: authUser.id,
          student_id: studentId,
          department: department,
          major: department,
          year_level: 1,
          gpa: 0,
          total_credits: 0,
          xp_points: 0,
          level: 1,
          streak_days: 0,
        });
      } else if (existingStudent && studentId && existingStudent.student_id !== studentId) {
        // Update student_id if different
        console.log('[AuthProvider] Updating student_id...');
        await supabase.from('students')
          .update({ student_id: studentId, department: department })
          .eq('id', existingStudent.id);
      }

      // 3. Ensure student role exists (use upsert to handle race conditions)
      const { data: existingStudentRole, error: roleCheckError } = await supabase
        .from('user_roles')
        .select('id')
        .eq('user_id', authUser.id)
        .eq('role', 'student')
        .maybeSingle();

      // Silently handle role check errors (might be RLS restrictions)
      if (roleCheckError && import.meta.env.DEV) {
        console.debug('[AuthProvider] Role check note:', roleCheckError.message);
      }

      if (!existingStudentRole) {
        if (import.meta.env.DEV) {
          console.debug('[AuthProvider] Attempting to assign student role...');
        }
        // Use upsert to avoid 409 conflicts in case of race conditions
        // Note: This may fail due to RLS, but the trigger should create it automatically
        const { error: upsertError } = await supabase.from('user_roles').upsert({
          user_id: authUser.id,
          role: 'student',
        }, { onConflict: 'user_id,role' });
        
        // Silently ignore 403 errors (RLS restriction) - trigger will handle it
        // After migration, this should work, but we still handle gracefully
        if (upsertError) {
          const isPermissionError = 
            upsertError.code === 'PGRST301' || 
            upsertError.code === '42501' || 
            upsertError.status === 403 ||
            upsertError.message?.includes('403') ||
            upsertError.message?.includes('Forbidden');
          
          if (!isPermissionError && import.meta.env.DEV) {
            // Only log non-permission errors in development
            console.debug('[AuthProvider] Role assignment note:', upsertError.message);
          }
        }
      }

    } catch (err: any) {
      // Only log unexpected errors, not RLS permission errors
      if (err?.code !== 'PGRST301' && err?.code !== '42501' && err?.status !== 403) {
        console.error('[AuthProvider] Error ensuring records:', err);
      } else if (import.meta.env.DEV) {
        console.debug('[AuthProvider] Permission restriction (expected):', err?.message);
      }
    }
  };

  const ensureStudentLinked = async (authUser: User): Promise<void> => {
    const studentIdMeta = (authUser.user_metadata as any)?.student_id;
    const fullNameMeta = (authUser.user_metadata as any)?.full_name;

    const normalizedStudentId =
      typeof studentIdMeta === 'string' || typeof studentIdMeta === 'number'
        ? String(studentIdMeta)
        : '';

    if (!/^\d{7,10}$/.test(normalizedStudentId)) return;

    if (linkAttemptedRef.current === authUser.id) return;
    linkAttemptedRef.current = authUser.id;

    try {
      const { data: existingStudent, error: studentErr } = await supabase
        .from('students')
        .select('id, student_id')
        .eq('user_id', authUser.id)
        .maybeSingle();

      if (studentErr) {
        console.warn('Error checking student link:', studentErr);
      }

      if (existingStudent?.student_id && /^\d{7,10}$/.test(existingStudent.student_id)) {
        // Already linked - refresh data
        queryClient.invalidateQueries({ queryKey: ['student-settings', authUser.id] });
        queryClient.invalidateQueries({ queryKey: ['academic-records'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        return;
      }

      const { data, error } = await supabase.functions.invoke('link-student', {
        body: {
          student_id: normalizedStudentId,
          full_name: typeof fullNameMeta === 'string' ? fullNameMeta : '',
        },
      });

      if (error) {
        console.warn('Auto link-student failed:', error);
        return;
      }

      if (data?.success) {
        queryClient.invalidateQueries({ queryKey: ['student-link', authUser.id] });
        queryClient.invalidateQueries({ queryKey: ['student-settings', authUser.id] });
        queryClient.invalidateQueries({ queryKey: ['academic-records'] });
        queryClient.invalidateQueries({ queryKey: ['academic-records-count'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });

        window.dispatchEvent(new CustomEvent('intellipath:student-linked'));
      }
    } catch (err) {
      console.warn('Auto student linking error:', err);
    }
  };

  // Check achievements on login
  const checkAchievementsOnLogin = async (authUser: User) => {
    try {
      // Get student_id
      const { data: student } = await supabase
        .from('students')
        .select('id')
        .eq('user_id', authUser.id)
        .single();
      
      if (student?.id) {
        // Check achievements with login trigger
        await supabase.functions.invoke('check-achievements', {
          body: {
            student_id: student.id,
            trigger_event: 'login',
          },
        });
      }
    } catch (err) {
      // Silently fail - achievements check is not critical
      if (import.meta.env.DEV) {
        console.debug('[AuthProvider] Achievements check on login failed:', err);
      }
    }
  };

  // Periodic sync function - runs every minute
  const periodicSync = async (authUser: User) => {
    // Silent periodic sync - only log errors
    try {
      // Refresh all relevant queries
      queryClient.invalidateQueries({ queryKey: ['student-settings'] });
      queryClient.invalidateQueries({ queryKey: ['academic-records'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['enrollments'] });
      queryClient.invalidateQueries({ queryKey: ['deadlines'] });
      queryClient.invalidateQueries({ queryKey: ['achievements'] });
      
      // Ensure records are up to date (silently)
      await ensureRecordsExist(authUser);
      
    } catch (err) {
      console.error('[AuthProvider] Periodic sync error:', err);
    }
  };

  useEffect(() => {
    let isMounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!isMounted) return;

      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        if (rolesFetchedRef.current !== session.user.id) {
          rolesFetchedRef.current = session.user.id;
          setTimeout(() => {
            if (isMounted) {
              fetchAndSetRole(session.user.id, setUserRole);
              void ensureRecordsExist(session.user);
              void ensureStudentLinked(session.user);
              // Check achievements on login
              void checkAchievementsOnLogin(session.user);
            }
          }, 0);
        } else {
          setTimeout(() => {
            if (isMounted) {
              void ensureStudentLinked(session.user);
            }
          }, 0);
        }

        // Start periodic sync (every 60 seconds)
        if (!syncIntervalRef.current) {
          syncIntervalRef.current = setInterval(() => {
            if (isMounted && session.user) {
              periodicSync(session.user);
            }
          }, 60000); // 60 seconds
        }
      } else {
        rolesFetchedRef.current = null;
        linkAttemptedRef.current = null;
        setUserRole(null);
        
        // Clear sync interval
        if (syncIntervalRef.current) {
          clearInterval(syncIntervalRef.current);
          syncIntervalRef.current = null;
        }
      }

      setIsLoading(false);
    });

    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!isMounted) return;

      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user && rolesFetchedRef.current !== session.user.id) {
        rolesFetchedRef.current = session.user.id;
        await fetchAndSetRole(session.user.id, setUserRole);
        await ensureRecordsExist(session.user);
      }

      if (session?.user) {
        await ensureStudentLinked(session.user);
        
        // Start periodic sync
        if (!syncIntervalRef.current) {
          syncIntervalRef.current = setInterval(() => {
            if (isMounted && session.user) {
              periodicSync(session.user);
            }
          }, 60000);
        }
      }

      setIsLoading(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
      if (syncIntervalRef.current) {
        clearInterval(syncIntervalRef.current);
        syncIntervalRef.current = null;
      }
    };
  }, [queryClient, setIsLoading, setSession, setUser, setUserRole]);

  return <>{children}</>;
}
