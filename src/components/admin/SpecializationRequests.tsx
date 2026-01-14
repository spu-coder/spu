import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useLanguageStore } from '@/stores/languageStore';
import { useAuthStore } from '@/stores/authStore';
import { useToast } from '@/hooks/use-toast';
import { 
  CheckCircle, XCircle, Clock, AlertTriangle, RefreshCw, 
  User, GraduationCap, FileText, Eye, Calendar, Search, 
  Filter, Download, Edit, Info
} from 'lucide-react';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';

interface SpecializationRequest {
  id: string;
  student_id: string;
  user_id: string;
  current_specialization: string;
  requested_specialization: string;
  reason: string | null;
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  created_at: string;
}

interface StudentInfo {
  id: string;
  student_id: string;
  department: string | null;
  major: string | null;
  gpa: number | null;
  year_level: number;
  user_id?: string;
  full_name?: string;
  full_name_ar?: string | null;
}

interface SpecializationMismatch {
  student_id: string;
  student_number: string;
  profile_specialization: string | null;
  record_specialization: string | null;
  student_name: string;
  gpa: number | null;
  year_level: number | null;
  user_id: string;
}

// Mapping for major names to handle historical name changes
// خريطة أسماء التخصصات للتعامل مع التغييرات التاريخية
const MAJOR_NAME_MAPPING: Record<string, string> = {
  // خطة 2022 -> خطة 2026
  'هندسة البرمجيات ونظم المعلومات': 'هندسة البرمجيات ونظم المعلومات الذكية',
  'هندسة الذكاء الصنعي وعلوم البيانات': 'هندسة الذكاء الاصطناعي وعلوم البيانات',
  'هندسة أمن النظم والشبكات الحاسوبية': 'هندسة نظم أمن المعلومات الذكية',
  'هندسة التحكم والروبوت': 'هندسة الروبوت والنظم الذكية',
  'هندسة الاتصالات': 'هندسة الاتصالات الذكية',
  
  // خطة قديمة -> خطة 2026
  'الهندسة المعلوماتية/هندسة أمن النظم والشبكات الحاسوبية': 'هندسة نظم أمن المعلومات الذكية',
  'الهندسة المعلوماتية/هندسة البرمجيات ونظم المعلومات': 'هندسة البرمجيات ونظم المعلومات الذكية',
  'الهندسة المعلوماتية/هندسة الذكاء الصنعي وعلوم البيانات': 'هندسة الذكاء الاصطناعي وعلوم البيانات',
  'هندسة المعلوماتية': 'هندسة البرمجيات ونظم المعلومات الذكية', // افتراضي للتخصص القديم
  'هندسة حاسوب (اختصاص عام)': 'هندسة البرمجيات ونظم المعلومات الذكية',
  'هندسة الحاسوب و المعلوماتية': 'هندسة البرمجيات ونظم المعلومات الذكية',
  'هندسة الاتصالات و الشبكات': 'هندسة الاتصالات الذكية',
};

// Helper function to normalize specialization names for comparison
// دالة مساعدة لتطبيع أسماء التخصصات للمقارنة
function normalizeSpecialization(spec: string | null | undefined): string {
  if (!spec) return '';
  
  // Trim and normalize spaces
  let normalized = spec.trim();
  
  // First, check if we have a direct mapping for historical name changes
  // التحقق من وجود تطابق مباشر للتغييرات التاريخية
  if (MAJOR_NAME_MAPPING[normalized]) {
    normalized = MAJOR_NAME_MAPPING[normalized];
  }
  
  // Normalize Arabic characters
  normalized = normalized
    .replace(/\s+/g, ' ')
    .replace(/[إأآا]/g, 'ا') // Normalize Arabic alef variants
    .replace(/ى/g, 'ي') // Normalize Arabic ya variants
    .replace(/ة/g, 'ه') // Normalize Arabic ta marbuta
    .replace(/\//g, '/') // Normalize slashes
    .trim();
  
  // Remove common prefixes that may cause mismatches
  // إزالة البادئات الشائعة التي قد تسبب عدم التطابق
  normalized = normalized
    .replace(/^الهندسة\s*المعلوماتية\s*\/?\s*/i, '') // Remove "الهندسة المعلوماتية/"
    .replace(/^الهندسة\s*/i, '') // Remove "الهندسة" at start
    .trim();
  
  // Remove common suffixes/variations
  // إزالة اللواحق والاختلافات الشائعة
  normalized = normalized
    .replace(/\s*\([^)]*\)\s*$/g, '') // Remove text in parentheses at end like "(اختصاص عام)"
    .replace(/\s*الذكية\s*$/g, '') // Remove trailing "الذكية" for comparison
    .replace(/\s*الذكاء\s*الاصطناعي\s*/g, 'الذكاء الصنعي') // Normalize AI terms
    .trim();
  
  return normalized.toLowerCase();
}

// Enhanced comparison function that checks if two specializations are equivalent
// دالة مقارنة محسّنة للتحقق من التكافؤ بين التخصصات
function areSpecializationsEquivalent(spec1: string | null | undefined, spec2: string | null | undefined): boolean {
  if (!spec1 || !spec2) return false;
  
  // Check mapping first - if both map to the same value, they're equivalent
  const mapped1 = MAJOR_NAME_MAPPING[spec1.trim()] || spec1;
  const mapped2 = MAJOR_NAME_MAPPING[spec2.trim()] || spec2;
  
  if (mapped1 === mapped2 && mapped1 !== spec1 && mapped2 !== spec2) {
    return true; // Both map to the same specialization
  }
  
  // Normalize both
  const norm1 = normalizeSpecialization(spec1);
  const norm2 = normalizeSpecialization(spec2);
  
  // Exact match after normalization
  if (norm1 === norm2) return true;
  
  // Check if normalized versions match after mapping
  const normMapped1 = normalizeSpecialization(mapped1);
  const normMapped2 = normalizeSpecialization(mapped2);
  if (normMapped1 === normMapped2) return true;
  
  // Check if one contains the other (handles cases like "البرمجيات ونظم المعلومات" vs "هندسة البرمجيات ونظم المعلومات")
  if (norm1.includes(norm2) || norm2.includes(norm1)) {
    // Make sure it's a meaningful match (not just one word)
    const words1 = norm1.split(/\s+/).filter(w => w.length > 2);
    const words2 = norm2.split(/\s+/).filter(w => w.length > 2);
    
    if (words1.length >= 2 && words2.length >= 2) {
      // Check if they share at least 70% of significant words
      const commonWords = words1.filter(w => words2.includes(w));
      const similarity = commonWords.length / Math.max(words1.length, words2.length);
      return similarity >= 0.7;
    }
  }
  
  // Check similarity using mapped versions
  if (normMapped1.includes(normMapped2) || normMapped2.includes(normMapped1)) {
    const words1 = normMapped1.split(/\s+/).filter(w => w.length > 2);
    const words2 = normMapped2.split(/\s+/).filter(w => w.length > 2);
    
    if (words1.length >= 2 && words2.length >= 2) {
      const commonWords = words1.filter(w => words2.includes(w));
      const similarity = commonWords.length / Math.max(words1.length, words2.length);
      return similarity >= 0.7;
    }
  }
  
  return false;
}

// Helper function to parse academic year (e.g., "2024/2025" -> { start: 2024, end: 2025 })
// دالة مساعدة لتحليل السنة الأكاديمية
function parseAcademicYear(year: string): { start: number; end: number } | null {
  const match = year.match(/(\d{4})\/(\d{4})/);
  if (!match) return null;
  return { start: parseInt(match[1]), end: parseInt(match[2]) };
}

// Helper function to get semester order (1 = الفصل الأول, 2 = الفصل الثاني, 3 = الفصل الصيفي)
// دالة مساعدة للحصول على ترتيب الفصل
function getSemesterOrder(semester: string): number {
  const normalized = semester.trim().toLowerCase();
  
  // Check for first semester (الفصل الأول)
  // التحقق من الفصل الأول
  if (normalized.includes('الأول') || 
      normalized.includes('first') || 
      normalized.includes('fall') || 
      normalized.includes('خريف') ||
      normalized.includes('1') ||
      normalized.startsWith('الفصل 1') ||
      normalized.startsWith('الفصل الأول')) {
    return 1;
  }
  
  // Check for second semester (الفصل الثاني)
  // التحقق من الفصل الثاني
  if (normalized.includes('الثاني') || 
      normalized.includes('second') || 
      normalized.includes('spring') || 
      normalized.includes('ربيع') ||
      normalized.includes('2') ||
      normalized.startsWith('الفصل 2') ||
      normalized.startsWith('الفصل الثاني')) {
    return 2;
  }
  
  // Check for summer semester (الفصل الصيفي)
  // التحقق من الفصل الصيفي
  if (normalized.includes('الصيفي') || 
      normalized.includes('summer') || 
      normalized.includes('صيف') ||
      normalized.includes('صيفي')) {
    return 3;
  }
  
  return 0; // Unknown semester
}

// Compare two academic records to determine which is more recent
// مقارنة سجلين أكاديميين لتحديد الأحدث
function compareAcademicRecords(
  a: { academic_year: string; semester: string },
  b: { academic_year: string; semester: string }
): number {
  const yearA = parseAcademicYear(a.academic_year);
  const yearB = parseAcademicYear(b.academic_year);
  
  // If we can't parse years, fall back to string comparison
  if (!yearA || !yearB) {
    if (a.academic_year !== b.academic_year) {
      return b.academic_year.localeCompare(a.academic_year); // Descending
    }
    const orderA = getSemesterOrder(a.semester);
    const orderB = getSemesterOrder(b.semester);
    return orderB - orderA; // Descending (higher order = more recent)
  }
  
  // Compare by year first (more recent year = higher)
  if (yearA.start !== yearB.start) {
    return yearB.start - yearA.start; // Descending
  }
  
  // Same year, compare by semester
  const orderA = getSemesterOrder(a.semester);
  const orderB = getSemesterOrder(b.semester);
  return orderB - orderA; // Descending (higher order = more recent)
}

export function SpecializationRequests() {
  const { language } = useLanguageStore();
  const { user } = useAuthStore();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const isRTL = language === 'ar';

  const [selectedRequest, setSelectedRequest] = useState<SpecializationRequest | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [reviewAction, setReviewAction] = useState<'approve' | 'reject'>('approve');
  
  // Filter states
  const [requestSearchQuery, setRequestSearchQuery] = useState('');
  const [requestStatusFilter, setRequestStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [requestSpecializationFilter, setRequestSpecializationFilter] = useState<string>('all');
  
  // Mismatch filter states
  const [mismatchSearchQuery, setMismatchSearchQuery] = useState('');
  const [mismatchProfileFilter, setMismatchProfileFilter] = useState<string>('all');
  const [mismatchRecordFilter, setMismatchRecordFilter] = useState<string>('all');
  
  // Selected mismatch for update
  const [selectedMismatch, setSelectedMismatch] = useState<SpecializationMismatch | null>(null);
  const [isUpdateMismatchOpen, setIsUpdateMismatchOpen] = useState(false);
  const [selectedSpecialization, setSelectedSpecialization] = useState<string>('');

  // Fetch specialization change requests
  const { data: requests = [], isLoading: requestsLoading, refetch: refetchRequests } = useQuery({
    queryKey: ['specialization-requests'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('specialization_change_requests')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as SpecializationRequest[];
    },
  });

  // Fetch student info for requests with profiles
  const { data: studentsMap = {} } = useQuery({
    queryKey: ['students-for-requests', requests.map(r => r.student_id)],
    queryFn: async () => {
      if (requests.length === 0) return {};
      
      const studentIds = [...new Set(requests.map(r => r.student_id))];
      const userIds = [...new Set(requests.map(r => r.user_id))];
      
      const { data: students, error: studentsError } = await supabase
        .from('students')
        .select('id, student_id, department, major, gpa, year_level, user_id')
        .in('id', studentIds);
      
      if (studentsError) throw studentsError;
      
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, full_name, full_name_ar')
        .in('user_id', userIds);
      
      const profilesMap: Record<string, { full_name: string; full_name_ar: string | null }> = {};
      profiles?.forEach(p => { profilesMap[p.user_id] = p; });
      
      const map: Record<string, StudentInfo & { user_id?: string; full_name?: string; full_name_ar?: string | null }> = {};
      students?.forEach(s => { 
        const profile = profilesMap[s.user_id];
        map[s.id] = { 
          ...s, 
          full_name: profile?.full_name,
          full_name_ar: profile?.full_name_ar,
        }; 
      });
      return map;
    },
    enabled: requests.length > 0,
  });

  // Fetch specialization mismatches (students table vs academic records)
  const { data: mismatches = [], isLoading: mismatchesLoading, refetch: refetchMismatches } = useQuery({
    queryKey: ['specialization-mismatches'],
    queryFn: async () => {
      try {
        // Get students with their profile specializations
        // Use a more efficient query with limit to prevent timeout
        const { data: students, error: studentsError } = await supabase
          .from('students')
          .select(`
            id,
            student_id,
            department,
            major,
            user_id,
            gpa,
            year_level
          `)
          .not('student_id', 'is', null)
          .limit(5000); // Limit to prevent timeout with very large datasets
        
        if (studentsError) {
          console.error('Error fetching students:', studentsError);
          throw studentsError;
        }

        if (!students || students.length === 0) {
          console.debug('No students found');
          return [];
        }

        // Get student IDs to filter records
        const studentIds = students.map(s => s.student_id).filter(Boolean) as string[];
        
        if (studentIds.length === 0) {
          console.debug('No student IDs found');
          return [];
        }

        // Get academic records with academic_year and semester to find the most recent by academic period
        // الحصول على السجلات الأكاديمية مع السنة والفصل لتحديد الأحدث حسب الفترة الأكاديمية
        // Get ALL records with major (not just summary) to ensure we have the latest data
        // جلب جميع السجلات التي تحتوي على major (وليس فقط الملخص) لضمان الحصول على أحدث البيانات
        // Use batching to avoid Supabase .in() limit (usually 100-1000 items)
        const batchSize = 500; // Safe batch size for Supabase .in()
        const allRecords: Array<{ student_id: string; major: string; academic_year: string; semester: string }> = [];
        let recordsError: any = null;
        
        // Get all records with major for all students (not limited to __SUMMARY__)
        // جلب جميع السجلات التي تحتوي على major لجميع الطلاب (غير محدودة بـ __SUMMARY__)
        // Order by academic_year and semester descending to get most recent first
        // الترتيب حسب academic_year و semester تنازلياً للحصول على الأحدث أولاً
        for (let i = 0; i < studentIds.length; i += batchSize) {
          const batch = studentIds.slice(i, i + batchSize);
          const { data: batchRecords, error: batchError } = await supabase
            .from('student_academic_records')
            .select('student_id, major, academic_year, semester')
            .in('student_id', batch)
            .not('major', 'is', null)
            .not('academic_year', 'is', null)
            .not('semester', 'is', null)
            .order('academic_year', { ascending: false })
            .order('semester', { ascending: false });
          
          if (batchError) {
            console.warn('Error fetching batch of records:', batchError);
            recordsError = batchError;
            break;
          } else if (batchRecords) {
            allRecords.push(...batchRecords);
          }
        }
        
        const records = allRecords;
        
        if (recordsError && records.length === 0) {
          console.error('Error fetching academic records:', recordsError);
          // Don't throw - return empty array to allow page to load without mismatches
          // This is a performance optimization - mismatches are not critical
          return [];
        }

        // Get profiles for names
        const userIds = students?.map(s => s.user_id).filter(Boolean) || [];
        let profilesMap: Record<string, { full_name: string; full_name_ar: string | null }> = {};
        
        if (userIds.length > 0) {
          const { data: profiles, error: profilesError } = await supabase
            .from('profiles')
            .select('user_id, full_name, full_name_ar')
            .in('user_id', userIds);
          
          if (profilesError) {
            console.warn('Error fetching profiles:', profilesError);
          } else if (profiles) {
            profiles.forEach(p => { 
              profilesMap[p.user_id] = p; 
            });
          }
        }

        // Create a map of academic record specializations (use most recent by academic year and semester)
        // إنشاء خريطة لتخصصات السجلات الأكاديمية (استخدام الأحدث حسب السنة والفصل الأكاديمي)
        const recordSpecMap: Record<string, string> = {};
        if (records && records.length > 0) {
          // Group all records by student_id first
          // تجميع جميع السجلات حسب student_id أولاً
          const studentRecordsGroups = new Map<string, Array<{ major: string; academic_year: string; semester: string }>>();
          
          records.forEach(r => {
            if (r.major && r.student_id && r.academic_year && r.semester) {
              const trimmedMajor = r.major.trim();
              if (!trimmedMajor) return;
              
              if (!studentRecordsGroups.has(r.student_id)) {
                studentRecordsGroups.set(r.student_id, []);
              }
              studentRecordsGroups.get(r.student_id)!.push({
                major: trimmedMajor,
                academic_year: r.academic_year.trim(),
                semester: r.semester.trim()
              });
            }
          });
          
          // For each student, find the most recent record by sorting and taking the first
          // لكل طالب، العثور على أحدث سجل عن طريق الترتيب وأخذ الأول
          studentRecordsGroups.forEach((recordsList, studentId) => {
            if (recordsList.length === 0) return;
            
            // Sort records by academic period (most recent first)
            // ترتيب السجلات حسب الفترة الأكاديمية (الأحدث أولاً)
            recordsList.sort((a, b) => {
              return compareAcademicRecords(
                { academic_year: b.academic_year, semester: b.semester },
                { academic_year: a.academic_year, semester: a.semester }
              );
            });
            
            // Take the most recent record's major
            // أخذ major من أحدث سجل
            const mostRecent = recordsList[0];
            recordSpecMap[studentId] = mostRecent.major;
          });
        }

        // Find mismatches using normalized comparison
        const result: SpecializationMismatch[] = [];
        
        if (students && students.length > 0) {
          students.forEach(student => {
            // Convert student_id to string for consistent comparison
            const studentIdStr = String(student.student_id || '').trim();
            
            if (!studentIdStr) return;
            
            const recordSpec = recordSpecMap[studentIdStr];
            const profileSpec = (student.department || student.major || '').trim();
            
            // Skip if no record specialization (student has no academic records)
            if (!recordSpec) return;
            
            // Skip if profile specialization is empty (student profile doesn't have specialization)
            if (!profileSpec) return;
            
            // Use enhanced comparison to catch variations and historical name changes
            // استخدام مقارنة محسّنة للتعامل مع الاختلافات والتغييرات التاريخية
            if (areSpecializationsEquivalent(profileSpec, recordSpec)) {
              return; // Skip - they are equivalent despite different names
            }

            const profile = profilesMap[student.user_id || ''];
            result.push({
              student_id: student.id,
              student_number: studentIdStr,
              profile_specialization: profileSpec,
              record_specialization: recordSpec,
              student_name: isRTL ? (profile?.full_name_ar || profile?.full_name || '') : (profile?.full_name || ''),
              gpa: student.gpa,
              year_level: student.year_level,
              user_id: student.user_id || '',
            });
          });
        }

        console.debug(`Found ${result.length} specialization mismatches`);
        return result;
      } catch (error) {
        console.error('Error in specialization mismatch detection:', error);
        return [];
      }
    },
  });

  // Review request mutation
  const reviewMutation = useMutation({
    mutationFn: async ({ requestId, status, notes }: { requestId: string; status: 'approved' | 'rejected'; notes: string }) => {
      if (!selectedRequest) throw new Error('No request selected');

      // Update the request status first
      const { error } = await supabase
        .from('specialization_change_requests')
        .update({
          status,
          review_notes: notes,
          reviewed_by: user?.id,
          reviewed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', requestId);
      
      if (error) throw error;

      // If approved, update the student's department and academic records
      if (status === 'approved') {
        // Update students table
        const { error: updateError } = await supabase
          .from('students')
          .update({ 
            department: selectedRequest.requested_specialization,
            major: selectedRequest.requested_specialization,
          })
          .eq('id', selectedRequest.student_id);
        
        if (updateError) throw updateError;

        // Get student_id (student number) for updating academic records
        const { data: studentData } = await supabase
          .from('students')
          .select('student_id')
          .eq('id', selectedRequest.student_id)
          .single();

        if (studentData?.student_id) {
          // Update all academic records for this student
          const { error: recordsError } = await supabase
            .from('student_academic_records')
            .update({ 
              major: selectedRequest.requested_specialization,
              updated_at: new Date().toISOString(),
            })
            .eq('student_id', studentData.student_id);
          
          if (recordsError) {
            console.error('Error updating academic records:', recordsError);
            // Don't throw - student table was updated successfully
          }
        }
      }
    },
    onSuccess: () => {
      toast({
        title: isRTL ? 'تم بنجاح' : 'Success',
        description: reviewAction === 'approve'
          ? (isRTL ? 'تمت الموافقة على الطلب' : 'Request approved')
          : (isRTL ? 'تم رفض الطلب' : 'Request rejected'),
      });
      setIsReviewOpen(false);
      setSelectedRequest(null);
      setReviewNotes('');
      queryClient.invalidateQueries({ queryKey: ['specialization-requests'] });
      queryClient.invalidateQueries({ queryKey: ['specialization-mismatches'] });
    },
    onError: () => {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL ? 'فشل في معالجة الطلب' : 'Failed to process request',
        variant: 'destructive',
      });
    },
  });

  // Update mismatch mutation
  const updateMismatchMutation = useMutation({
    mutationFn: async ({ studentId, specialization, studentNumber }: { studentId: string; specialization: string; studentNumber: string }) => {
      // Update students table
      const { error } = await supabase
        .from('students')
        .update({ 
          department: specialization,
          major: specialization,
        })
        .eq('id', studentId);
      
      if (error) throw error;

      // Update academic records as well
      const { error: recordsError } = await supabase
        .from('student_academic_records')
        .update({ 
          major: specialization,
          updated_at: new Date().toISOString(),
        })
        .eq('student_id', studentNumber);
      
      if (recordsError) {
        console.error('Error updating academic records:', recordsError);
        // Don't throw - student table was updated successfully
      }
    },
    onSuccess: () => {
      toast({
        title: isRTL ? 'تم بنجاح' : 'Success',
        description: isRTL ? 'تم تحديث تخصص الطالب بنجاح' : 'Student specialization updated successfully',
      });
      setIsUpdateMismatchOpen(false);
      setSelectedMismatch(null);
      setSelectedSpecialization('');
      queryClient.invalidateQueries({ queryKey: ['specialization-mismatches'] });
      queryClient.invalidateQueries({ queryKey: ['specialization-requests'] });
      refetchMismatches();
    },
    onError: (error: any) => {
      toast({
        title: isRTL ? 'خطأ' : 'Error',
        description: isRTL 
          ? `فشل في تحديث التخصص: ${error.message || 'حدث خطأ غير متوقع'}`
          : `Failed to update specialization: ${error.message || 'An unexpected error occurred'}`,
        variant: 'destructive',
      });
    },
  });

  const handleUpdateMismatch = (mismatch: SpecializationMismatch) => {
    setSelectedMismatch(mismatch);
    setSelectedSpecialization(mismatch.record_specialization || '');
    setIsUpdateMismatchOpen(true);
  };

  const submitMismatchUpdate = () => {
    if (!selectedMismatch || !selectedSpecialization) {
      toast({
        title: isRTL ? 'تحذير' : 'Warning',
        description: isRTL ? 'يرجى اختيار تخصص' : 'Please select a specialization',
        variant: 'destructive',
      });
      return;
    }
    updateMismatchMutation.mutate({
      studentId: selectedMismatch.student_id,
      specialization: selectedSpecialization,
      studentNumber: selectedMismatch.student_number,
    });
  };

  const handleReview = (request: SpecializationRequest, action: 'approve' | 'reject') => {
    setSelectedRequest(request);
    setReviewAction(action);
    setReviewNotes('');
    setIsReviewOpen(true);
  };

  const submitReview = () => {
    if (!selectedRequest) return;
    reviewMutation.mutate({
      requestId: selectedRequest.id,
      status: reviewAction === 'approve' ? 'approved' : 'rejected',
      notes: reviewNotes,
    });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary" className="bg-yellow-500/10 text-yellow-600 gap-1"><Clock className="h-3 w-3" />{isRTL ? 'قيد المراجعة' : 'Pending'}</Badge>;
      case 'approved':
        return <Badge variant="secondary" className="bg-green-500/10 text-green-600 gap-1"><CheckCircle className="h-3 w-3" />{isRTL ? 'موافق' : 'Approved'}</Badge>;
      case 'rejected':
        return <Badge variant="secondary" className="bg-red-500/10 text-red-600 gap-1"><XCircle className="h-3 w-3" />{isRTL ? 'مرفوض' : 'Rejected'}</Badge>;
      default:
        return null;
    }
  };

  // Get unique specializations for filters
  const allSpecializations = useMemo(() => {
    const specs = new Set<string>();
    requests.forEach(r => {
      if (r.current_specialization) specs.add(r.current_specialization);
      if (r.requested_specialization) specs.add(r.requested_specialization);
    });
    return Array.from(specs).sort();
  }, [requests]);

  const mismatchProfileSpecs = useMemo(() => {
    const specs = new Set<string>();
    mismatches.forEach(m => {
      if (m.profile_specialization) specs.add(m.profile_specialization);
    });
    return Array.from(specs).sort();
  }, [mismatches]);

  const mismatchRecordSpecs = useMemo(() => {
    const specs = new Set<string>();
    mismatches.forEach(m => {
      if (m.record_specialization) specs.add(m.record_specialization);
    });
    return Array.from(specs).sort();
  }, [mismatches]);

  // Filter requests
  const filteredRequests = useMemo(() => {
    let filtered = requests;

    // Status filter
    if (requestStatusFilter !== 'all') {
      filtered = filtered.filter(r => r.status === requestStatusFilter);
    }

    // Specialization filter
    if (requestSpecializationFilter !== 'all') {
      filtered = filtered.filter(r => 
        r.current_specialization === requestSpecializationFilter || 
        r.requested_specialization === requestSpecializationFilter
      );
    }

    // Search filter
    if (requestSearchQuery) {
      const query = requestSearchQuery.toLowerCase();
      filtered = filtered.filter(r => {
        const student = studentsMap[r.student_id];
        const studentName = isRTL 
          ? (student?.full_name_ar || student?.full_name || '').toLowerCase()
          : (student?.full_name || '').toLowerCase();
        return (
          student?.student_id?.toLowerCase().includes(query) ||
          studentName.includes(query) ||
          r.current_specialization?.toLowerCase().includes(query) ||
          r.requested_specialization?.toLowerCase().includes(query) ||
          r.reason?.toLowerCase().includes(query)
        );
      });
    }

    return filtered;
  }, [requests, requestStatusFilter, requestSpecializationFilter, requestSearchQuery, studentsMap, isRTL]);

  // Filter mismatches
  const filteredMismatches = useMemo(() => {
    let filtered = mismatches;

    // Profile specialization filter
    if (mismatchProfileFilter !== 'all') {
      filtered = filtered.filter(m => m.profile_specialization === mismatchProfileFilter);
    }

    // Record specialization filter
    if (mismatchRecordFilter !== 'all') {
      filtered = filtered.filter(m => m.record_specialization === mismatchRecordFilter);
    }

    // Search filter
    if (mismatchSearchQuery) {
      const query = mismatchSearchQuery.toLowerCase();
      filtered = filtered.filter(m =>
        m.student_number?.toLowerCase().includes(query) ||
        m.student_name?.toLowerCase().includes(query) ||
        m.profile_specialization?.toLowerCase().includes(query) ||
        m.record_specialization?.toLowerCase().includes(query)
      );
    }

    return filtered;
  }, [mismatches, mismatchProfileFilter, mismatchRecordFilter, mismatchSearchQuery]);

  const pendingRequests = filteredRequests.filter(r => r.status === 'pending');
  const processedRequests = filteredRequests.filter(r => r.status !== 'pending');

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="bg-yellow-500/5 border-yellow-500/20">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2 rounded-lg bg-yellow-500/10">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{pendingRequests.length}</p>
                <p className="text-xs text-muted-foreground">{isRTL ? 'طلبات معلقة' : 'Pending Requests'}</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card className="bg-green-500/5 border-green-500/20">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-500/10">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{requests.filter(r => r.status === 'approved').length}</p>
                <p className="text-xs text-muted-foreground">{isRTL ? 'موافق عليها' : 'Approved'}</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <Card className="bg-red-500/5 border-red-500/20">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2 rounded-lg bg-red-500/10">
                <XCircle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{requests.filter(r => r.status === 'rejected').length}</p>
                <p className="text-xs text-muted-foreground">{isRTL ? 'مرفوضة' : 'Rejected'}</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <Card className="bg-orange-500/5 border-orange-500/20">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="p-2 rounded-lg bg-orange-500/10">
                <AlertTriangle className="h-5 w-5 text-orange-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{mismatches.length}</p>
                <p className="text-xs text-muted-foreground">{isRTL ? 'عدم تطابق' : 'Mismatches'}</p>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Tabs for Requests and Mismatches */}
      <Tabs defaultValue="pending" className="space-y-4">
        <TabsList>
          <TabsTrigger value="pending" className="gap-2">
            <Clock className="h-4 w-4" />
            {isRTL ? 'طلبات معلقة' : 'Pending'} ({pendingRequests.length})
          </TabsTrigger>
          <TabsTrigger value="processed" className="gap-2">
            <FileText className="h-4 w-4" />
            {isRTL ? 'طلبات سابقة' : 'Processed'} ({processedRequests.length})
          </TabsTrigger>
          <TabsTrigger value="mismatches" className="gap-2">
            <AlertTriangle className="h-4 w-4" />
            {isRTL ? 'عدم تطابق التخصص' : 'Mismatches'} ({mismatches.length})
          </TabsTrigger>
        </TabsList>

        {/* Pending Requests */}
        <TabsContent value="pending">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <RefreshCw className="h-5 w-5 text-primary" />
                      {isRTL ? 'طلبات تغيير التخصص المعلقة' : 'Pending Specialization Change Requests'}
                    </CardTitle>
                    <CardDescription>
                      {isRTL ? 'مراجعة وقبول أو رفض طلبات الطلاب' : 'Review and approve or reject student requests'}
                    </CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => refetchRequests()}>
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                </div>
                
                {/* Filters */}
                <div className="flex flex-col sm:flex-row gap-3 mt-2">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder={isRTL ? 'بحث بالرقم الجامعي، الاسم، أو التخصص...' : 'Search by ID, name, or specialization...'}
                      value={requestSearchQuery}
                      onChange={(e) => setRequestSearchQuery(e.target.value)}
                      className={isRTL ? 'pr-10' : 'pl-10'}
                      dir={isRTL ? 'rtl' : 'ltr'}
                    />
                  </div>
                  <Select value={requestStatusFilter} onValueChange={(v: any) => setRequestStatusFilter(v)}>
                    <SelectTrigger className="w-full sm:w-[180px]">
                      <Filter className="h-4 w-4 mr-2" />
                      <SelectValue placeholder={isRTL ? 'فلترة حسب الحالة' : 'Filter by status'} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{isRTL ? 'جميع الحالات' : 'All Status'}</SelectItem>
                      <SelectItem value="pending">{isRTL ? 'قيد المراجعة' : 'Pending'}</SelectItem>
                      <SelectItem value="approved">{isRTL ? 'موافق' : 'Approved'}</SelectItem>
                      <SelectItem value="rejected">{isRTL ? 'مرفوض' : 'Rejected'}</SelectItem>
                    </SelectContent>
                  </Select>
                  {allSpecializations.length > 0 && (
                    <Select value={requestSpecializationFilter} onValueChange={setRequestSpecializationFilter}>
                      <SelectTrigger className="w-full sm:w-[180px]">
                        <GraduationCap className="h-4 w-4 mr-2" />
                        <SelectValue placeholder={isRTL ? 'فلترة حسب التخصص' : 'Filter by specialization'} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{isRTL ? 'جميع التخصصات' : 'All Specializations'}</SelectItem>
                        {allSpecializations.map(spec => (
                          <SelectItem key={spec} value={spec}>{spec}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {requestsLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full" />)}
                </div>
              ) : pendingRequests.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <CheckCircle className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>{isRTL ? 'لا توجد طلبات معلقة' : 'No pending requests'}</p>
                  {(requestSearchQuery || requestStatusFilter !== 'all' || requestSpecializationFilter !== 'all') && (
                    <p className="text-xs mt-2">
                      {isRTL ? 'جرب تغيير الفلترات للعثور على المزيد من النتائج' : 'Try changing filters to find more results'}
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="text-sm text-muted-foreground mb-2">
                    {isRTL ? `عرض ${pendingRequests.length} من ${requests.filter(r => r.status === 'pending').length} طلب معلق` : `Showing ${pendingRequests.length} of ${requests.filter(r => r.status === 'pending').length} pending requests`}
                  </div>
                  <AnimatePresence>
                    {pendingRequests.map((request, index) => {
                      const student = studentsMap[request.student_id];
                      return (
                        <motion.div
                          key={request.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -10 }}
                          transition={{ delay: index * 0.05 }}
                          className="p-4 rounded-lg border bg-muted/30 space-y-3"
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3">
                              <div className="p-2 rounded-lg bg-primary/10">
                                <User className="h-5 w-5 text-primary" />
                              </div>
                              <div>
                                <p className="font-medium">{student?.student_id || 'N/A'}</p>
                                {student && (
                                  <>
                                    <p className="text-sm font-semibold text-foreground mt-1">
                                      {isRTL 
                                        ? (student.full_name_ar || student.full_name || 'غير متوفر') 
                                        : (student.full_name || 'N/A')}
                                    </p>
                                    <p className="text-xs text-muted-foreground mt-1">
                                      {isRTL ? `المعدل: ${student.gpa?.toFixed(2) || 'N/A'} | السنة: ${student.year_level}` : `GPA: ${student.gpa?.toFixed(2) || 'N/A'} | Year: ${student.year_level}`}
                                    </p>
                                  </>
                                )}
                                <p className="text-xs text-muted-foreground flex items-center gap-1 mt-1">
                                  <Calendar className="h-3 w-3" />
                                  {format(new Date(request.created_at), 'PPp', { locale: isRTL ? ar : undefined })}
                                </p>
                              </div>
                            </div>
                            {getStatusBadge(request.status)}
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                            <div className="p-3 rounded bg-muted/50">
                              <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                                <GraduationCap className="h-3 w-3" />
                                {isRTL ? 'التخصص الحالي' : 'Current Specialization'}
                              </p>
                              <p className="font-medium">{request.current_specialization || '-'}</p>
                            </div>
                            <div className="p-3 rounded bg-primary/5 border border-primary/20">
                              <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                                <GraduationCap className="h-3 w-3" />
                                {isRTL ? 'التخصص المطلوب' : 'Requested Specialization'}
                              </p>
                              <p className="font-medium text-primary">{request.requested_specialization}</p>
                            </div>
                          </div>

                          {request.reason && (
                            <div className="p-3 rounded bg-muted/30 text-sm">
                              <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                                <Info className="h-3 w-3" />
                                {isRTL ? 'سبب الطلب' : 'Reason'}
                              </p>
                              <p className="whitespace-pre-wrap">{request.reason}</p>
                            </div>
                          )}

                          <div className="flex gap-2 pt-2">
                            <Button 
                              size="sm" 
                              className="gap-1 bg-green-600 hover:bg-green-700"
                              onClick={() => handleReview(request, 'approve')}
                            >
                              <CheckCircle className="h-4 w-4" />
                              {isRTL ? 'موافقة' : 'Approve'}
                            </Button>
                            <Button 
                              size="sm" 
                              variant="destructive"
                              className="gap-1"
                              onClick={() => handleReview(request, 'reject')}
                            >
                              <XCircle className="h-4 w-4" />
                              {isRTL ? 'رفض' : 'Reject'}
                            </Button>
                            <Button 
                              size="sm" 
                              variant="outline"
                              className="gap-1"
                              onClick={() => {
                                setSelectedRequest(request);
                                setIsReviewOpen(true);
                                setReviewAction('approve');
                              }}
                            >
                              <Eye className="h-4 w-4" />
                              {isRTL ? 'عرض التفاصيل' : 'View Details'}
                            </Button>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Processed Requests */}
        <TabsContent value="processed">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5 text-primary" />
                      {isRTL ? 'الطلبات المعالجة' : 'Processed Requests'}
                    </CardTitle>
                    <CardDescription>
                      {isRTL ? 'عرض جميع الطلبات التي تمت معالجتها' : 'View all processed requests'}
                    </CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => refetchRequests()}>
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                </div>
                {/* Filters */}
                <div className="flex flex-col sm:flex-row gap-3 mt-2">
                  <div className="relative flex-1">
                    <Search className={`absolute ${isRTL ? 'right' : 'left'}-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground`} />
                    <Input
                      placeholder={isRTL ? 'بحث بالرقم الجامعي، الاسم، أو التخصص...' : 'Search by ID, name, or specialization...'}
                      value={requestSearchQuery}
                      onChange={(e) => setRequestSearchQuery(e.target.value)}
                      className={isRTL ? 'pr-10' : 'pl-10'}
                      dir={isRTL ? 'rtl' : 'ltr'}
                    />
                  </div>
                  <Select value={requestStatusFilter} onValueChange={(v: any) => setRequestStatusFilter(v)}>
                    <SelectTrigger className="w-full sm:w-[180px]">
                      <Filter className="h-4 w-4 mr-2" />
                      <SelectValue placeholder={isRTL ? 'فلترة حسب الحالة' : 'Filter by status'} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{isRTL ? 'جميع الحالات' : 'All Status'}</SelectItem>
                      <SelectItem value="approved">{isRTL ? 'موافق' : 'Approved'}</SelectItem>
                      <SelectItem value="rejected">{isRTL ? 'مرفوض' : 'Rejected'}</SelectItem>
                    </SelectContent>
                  </Select>
                  {allSpecializations.length > 0 && (
                    <Select value={requestSpecializationFilter} onValueChange={setRequestSpecializationFilter}>
                      <SelectTrigger className="w-full sm:w-[180px]">
                        <GraduationCap className="h-4 w-4 mr-2" />
                        <SelectValue placeholder={isRTL ? 'فلترة حسب التخصص' : 'Filter by specialization'} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{isRTL ? 'جميع التخصصات' : 'All Specializations'}</SelectItem>
                        {allSpecializations.map(spec => (
                          <SelectItem key={spec} value={spec}>{spec}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {processedRequests.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <FileText className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>{isRTL ? 'لا توجد طلبات معالجة' : 'No processed requests'}</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <div className="text-sm text-muted-foreground mb-2">
                    {isRTL ? `عرض ${processedRequests.length} من ${requests.filter(r => r.status !== 'pending').length} طلب معالج` : `Showing ${processedRequests.length} of ${requests.filter(r => r.status !== 'pending').length} processed requests`}
                  </div>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{isRTL ? 'الرقم الجامعي' : 'Student ID'}</TableHead>
                        <TableHead>{isRTL ? 'اسم الطالب' : 'Student Name'}</TableHead>
                        <TableHead>{isRTL ? 'من' : 'From'}</TableHead>
                        <TableHead>{isRTL ? 'إلى' : 'To'}</TableHead>
                        <TableHead>{isRTL ? 'الحالة' : 'Status'}</TableHead>
                        <TableHead>{isRTL ? 'ملاحظات المراجعة' : 'Review Notes'}</TableHead>
                        <TableHead>{isRTL ? 'تاريخ الطلب' : 'Request Date'}</TableHead>
                        <TableHead>{isRTL ? 'تاريخ المراجعة' : 'Review Date'}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {processedRequests.map(request => {
                        const student = studentsMap[request.student_id];
                        return (
                          <TableRow key={request.id} className="hover:bg-muted/50">
                            <TableCell className="font-mono font-medium">{student?.student_id || 'N/A'}</TableCell>
                            <TableCell className="font-medium">
                              {isRTL 
                                ? (student?.full_name_ar || student?.full_name || '-') 
                                : (student?.full_name || '-')}
                            </TableCell>
                            <TableCell className="text-sm">{request.current_specialization}</TableCell>
                            <TableCell className="text-sm font-medium text-primary">{request.requested_specialization}</TableCell>
                            <TableCell>{getStatusBadge(request.status)}</TableCell>
                            <TableCell className="text-xs max-w-xs">
                              {request.review_notes ? (
                                <div className="truncate" title={request.review_notes}>
                                  {request.review_notes}
                                </div>
                              ) : (
                                <span className="text-muted-foreground">-</span>
                              )}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {format(new Date(request.created_at), 'PPp', { locale: isRTL ? ar : undefined })}
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {request.reviewed_at 
                                ? format(new Date(request.reviewed_at), 'PPp', { locale: isRTL ? ar : undefined })
                                : <span className="text-muted-foreground">-</span>
                              }
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Mismatches Tab */}
        <TabsContent value="mismatches">
          <Card className="border-orange-500/20">
            <CardHeader>
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-orange-600">
                      <AlertTriangle className="h-5 w-5" />
                      {isRTL ? 'تنبيهات عدم تطابق التخصص' : 'Specialization Mismatch Alerts'}
                    </CardTitle>
                    <CardDescription>
                      {isRTL 
                        ? 'الطلاب الذين لا يتطابق تخصصهم في الملف الشخصي مع سجلاتهم الأكاديمية'
                        : 'Students whose profile specialization does not match their academic records'}
                    </CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => refetchMismatches()}>
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                </div>
                {/* Filters */}
                <div className="flex flex-col sm:flex-row gap-3 mt-2">
                  <div className="relative flex-1">
                    <Search className={`absolute ${isRTL ? 'right' : 'left'}-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground`} />
                    <Input
                      placeholder={isRTL ? 'بحث بالرقم الجامعي أو الاسم...' : 'Search by ID or name...'}
                      value={mismatchSearchQuery}
                      onChange={(e) => setMismatchSearchQuery(e.target.value)}
                      className={isRTL ? 'pr-10' : 'pl-10'}
                      dir={isRTL ? 'rtl' : 'ltr'}
                    />
                  </div>
                  {mismatchProfileSpecs.length > 0 && (
                    <Select value={mismatchProfileFilter} onValueChange={setMismatchProfileFilter}>
                      <SelectTrigger className="w-full sm:w-[180px]">
                        <Filter className="h-4 w-4 mr-2" />
                        <SelectValue placeholder={isRTL ? 'تخصص الملف الشخصي' : 'Profile Specialization'} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{isRTL ? 'جميع التخصصات' : 'All Specializations'}</SelectItem>
                        {mismatchProfileSpecs.map(spec => (
                          <SelectItem key={spec} value={spec}>{spec}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  {mismatchRecordSpecs.length > 0 && (
                    <Select value={mismatchRecordFilter} onValueChange={setMismatchRecordFilter}>
                      <SelectTrigger className="w-full sm:w-[180px]">
                        <Filter className="h-4 w-4 mr-2" />
                        <SelectValue placeholder={isRTL ? 'تخصص السجل' : 'Record Specialization'} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{isRTL ? 'جميع التخصصات' : 'All Specializations'}</SelectItem>
                        {mismatchRecordSpecs.map(spec => (
                          <SelectItem key={spec} value={spec}>{spec}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {mismatchesLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map(i => <Skeleton key={i} className="h-16 w-full" />)}
                </div>
              ) : filteredMismatches.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <CheckCircle className="h-12 w-12 mx-auto mb-3 text-green-500 opacity-50" />
                  <p>{isRTL ? 'لا توجد حالات عدم تطابق' : 'No mismatches found'}</p>
                  {(mismatchSearchQuery || mismatchProfileFilter !== 'all' || mismatchRecordFilter !== 'all') ? (
                    <p className="text-xs mt-1">
                      {isRTL ? 'جرب تغيير الفلترات للعثور على المزيد من النتائج' : 'Try changing filters to find more results'}
                    </p>
                  ) : (
                    <p className="text-xs mt-1">{isRTL ? 'جميع التخصصات متطابقة' : 'All specializations match'}</p>
                  )}
                </div>
              ) : (
                <>
                  <div className="text-sm text-muted-foreground mb-2">
                    {isRTL ? `عرض ${filteredMismatches.length} من ${mismatches.length} حالة عدم تطابق` : `Showing ${filteredMismatches.length} of ${mismatches.length} mismatches`}
                  </div>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{isRTL ? 'الرقم الجامعي' : 'Student ID'}</TableHead>
                          <TableHead>{isRTL ? 'اسم الطالب' : 'Student Name'}</TableHead>
                          <TableHead>{isRTL ? 'المعدل' : 'GPA'}</TableHead>
                          <TableHead>{isRTL ? 'السنة' : 'Year'}</TableHead>
                          <TableHead>{isRTL ? 'تخصص الملف الشخصي' : 'Profile Specialization'}</TableHead>
                          <TableHead>{isRTL ? 'تخصص السجل' : 'Record Specialization'}</TableHead>
                          <TableHead className="text-center">{isRTL ? 'إجراءات' : 'Actions'}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredMismatches.map(mismatch => (
                          <TableRow key={mismatch.student_id} className="bg-orange-500/5 hover:bg-orange-500/10">
                            <TableCell className="font-mono font-medium">{mismatch.student_number}</TableCell>
                            <TableCell className="font-medium">{mismatch.student_name || '-'}</TableCell>
                            <TableCell>
                              {mismatch.gpa !== null ? (
                                <Badge variant="outline" className="bg-blue-500/10">
                                  {mismatch.gpa.toFixed(2)}
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground">-</span>
                              )}
                            </TableCell>
                            <TableCell>
                              {mismatch.year_level !== null ? (
                                <Badge variant="outline">
                                  {mismatch.year_level}
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground">-</span>
                              )}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-500/20">
                                {mismatch.profile_specialization}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/20">
                                {mismatch.record_specialization}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-center">
                              <Button
                                size="sm"
                                variant="outline"
                                className="gap-1"
                                onClick={() => handleUpdateMismatch(mismatch)}
                              >
                                <Edit className="h-3 w-3" />
                                {isRTL ? 'تحديث' : 'Update'}
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Review Dialog */}
      <Dialog open={isReviewOpen} onOpenChange={setIsReviewOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {reviewAction === 'approve' ? (
                <CheckCircle className="h-5 w-5 text-green-600" />
              ) : (
                <XCircle className="h-5 w-5 text-red-600" />
              )}
              {reviewAction === 'approve' 
                ? (isRTL ? 'تأكيد الموافقة على الطلب' : 'Confirm Approval')
                : (isRTL ? 'تأكيد رفض الطلب' : 'Confirm Rejection')}
            </DialogTitle>
            <DialogDescription>
              {reviewAction === 'approve'
                ? (isRTL ? 'سيتم تحديث تخصص الطالب في جدول الطلاب والسجلات الأكاديمية تلقائياً' : 'Student specialization will be updated automatically in students table and academic records')
                : (isRTL ? 'سيبقى تخصص الطالب كما هو ولن يتم تحديثه' : 'Student specialization will remain unchanged')}
            </DialogDescription>
          </DialogHeader>

          {selectedRequest && (
            <div className="space-y-4 py-4">
              {(() => {
                const student = studentsMap[selectedRequest.student_id];
                return (
                  <div className="p-4 rounded-lg bg-muted/30 border">
                    <div className="flex items-center gap-3 mb-3">
                      <User className="h-5 w-5 text-primary" />
                      <div>
                        <p className="font-semibold">{student?.student_id || 'N/A'}</p>
                        {student && (
                          <p className="text-sm text-muted-foreground">
                            {isRTL 
                              ? (student.full_name_ar || student.full_name || 'غير متوفر') 
                              : (student.full_name || 'N/A')}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}
              
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="p-3 rounded bg-muted/50">
                  <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                    <GraduationCap className="h-3 w-3" />
                    {isRTL ? 'التخصص الحالي' : 'Current Specialization'}
                  </p>
                  <p className="font-medium">{selectedRequest.current_specialization}</p>
                </div>
                <div className="p-3 rounded bg-primary/5 border border-primary/20">
                  <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                    <GraduationCap className="h-3 w-3" />
                    {isRTL ? 'التخصص المطلوب' : 'Requested Specialization'}
                  </p>
                  <p className="font-medium text-primary">{selectedRequest.requested_specialization}</p>
                </div>
              </div>

              {selectedRequest.reason && (
                <div className="p-3 rounded bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800">
                  <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                    <Info className="h-3 w-3" />
                    {isRTL ? 'سبب الطلب' : 'Request Reason'}
                  </p>
                  <p className="text-sm whitespace-pre-wrap">{selectedRequest.reason}</p>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-medium">{isRTL ? 'ملاحظات المراجعة (اختياري)' : 'Review Notes (Optional)'}</label>
                <Textarea
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder={isRTL ? 'أضف ملاحظات للطالب حول هذا القرار...' : 'Add notes for the student about this decision...'}
                  className="min-h-24"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsReviewOpen(false)}>
              {isRTL ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              onClick={submitReview}
              disabled={reviewMutation.isPending}
              className={reviewAction === 'approve' ? 'bg-green-600 hover:bg-green-700' : ''}
              variant={reviewAction === 'reject' ? 'destructive' : 'default'}
            >
              {reviewMutation.isPending ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : reviewAction === 'approve' ? (
                isRTL ? 'تأكيد الموافقة' : 'Confirm Approval'
              ) : (
                isRTL ? 'تأكيد الرفض' : 'Confirm Rejection'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Update Mismatch Dialog */}
      <Dialog open={isUpdateMismatchOpen} onOpenChange={setIsUpdateMismatchOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit className="h-5 w-5 text-primary" />
              {isRTL ? 'تحديث تخصص الطالب' : 'Update Student Specialization'}
            </DialogTitle>
            <DialogDescription>
              {isRTL 
                ? 'سيتم تحديث تخصص الطالب في جدول الطلاب والسجلات الأكاديمية'
                : 'Student specialization will be updated in students table and academic records'}
            </DialogDescription>
          </DialogHeader>

          {selectedMismatch && (
            <div className="space-y-4 py-4">
              <div className="p-4 rounded-lg bg-muted/30 border">
                <div className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-primary" />
                    <span className="font-semibold">{selectedMismatch.student_number}</span>
                  </div>
                  <p className="text-muted-foreground">{selectedMismatch.student_name || '-'}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 rounded bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800">
                  <p className="text-xs text-muted-foreground mb-1">{isRTL ? 'تخصص الملف الشخصي' : 'Profile Specialization'}</p>
                  <p className="font-medium text-red-600 dark:text-red-400">{selectedMismatch.profile_specialization}</p>
                </div>
                <div className="p-3 rounded bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800">
                  <p className="text-xs text-muted-foreground mb-1">{isRTL ? 'تخصص السجل الأكاديمي' : 'Academic Record Specialization'}</p>
                  <p className="font-medium text-green-600 dark:text-green-400">{selectedMismatch.record_specialization}</p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">
                  {isRTL ? 'اختر التخصص الجديد' : 'Select New Specialization'}
                </label>
                <Select value={selectedSpecialization} onValueChange={setSelectedSpecialization}>
                  <SelectTrigger>
                    <SelectValue placeholder={isRTL ? 'اختر تخصص...' : 'Select specialization...'} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={selectedMismatch.profile_specialization || ''}>
                      {selectedMismatch.profile_specialization} {isRTL ? '(تخصص الملف الشخصي)' : '(Profile)'}
                    </SelectItem>
                    <SelectItem value={selectedMismatch.record_specialization || ''}>
                      {selectedMismatch.record_specialization} {isRTL ? '(تخصص السجل)' : '(Record)'}
                    </SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {isRTL 
                    ? 'سيتم تحديث كلا الجدولين (الطلاب والسجلات الأكاديمية) بالتخصص المحدد'
                    : 'Both tables (students and academic records) will be updated with the selected specialization'}
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsUpdateMismatchOpen(false)}>
              {isRTL ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              onClick={submitMismatchUpdate}
              disabled={updateMismatchMutation.isPending || !selectedSpecialization}
              className="gap-2"
            >
              {updateMismatchMutation.isPending ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Edit className="h-4 w-4" />
              )}
              {isRTL ? 'تحديث التخصص' : 'Update Specialization'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
