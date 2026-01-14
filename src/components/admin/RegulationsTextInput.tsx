import { useState, useRef } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Upload, Loader2, CheckCircle, X, FileText } from 'lucide-react';
import { useLanguageStore } from '@/stores/languageStore';
import { supabase } from '@/integrations/supabase/client';
import { useAuthStore } from '@/stores/authStore';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type DocumentType = 'regulations' | 'course_descriptions' | 'both';

interface Major {
  code: string;
  nameAr: string;
  nameEn: string;
}

const MAJORS: Major[] = [
  { code: 'AI', nameAr: 'هندسة الذكاء الاصطناعي وعلوم البيانات', nameEn: 'AI & Data Science' },
  { code: 'SE', nameAr: 'هندسة البرمجيات ونظم المعلومات الذكية', nameEn: 'Software Engineering' },
  { code: 'SC', nameAr: 'هندسة نظم أمن المعلومات الذكية', nameEn: 'Cybersecurity' },
  { code: 'RO', nameAr: 'هندسة الروبوت والنظم الذكية', nameEn: 'Robotics' },
  { code: 'TL', nameAr: 'هندسة الاتصالات الذكية', nameEn: 'Telecommunications' },
  { code: 'MD', nameAr: 'الهندسة الطبية الذكية', nameEn: 'Biomedical Engineering' },
];

export function RegulationsTextInput() {
  const { language } = useLanguageStore();
  const { user } = useAuthStore();
  const isRTL = language === 'ar';
  
  const [documentType, setDocumentType] = useState<DocumentType>('regulations');
  const [selectedMajor, setSelectedMajor] = useState<string>('all'); // 'all' means split by majors
  const [content, setContent] = useState('');
  const [titleAr, setTitleAr] = useState('اللائحة الداخلية لكلية هندسة الذكاء الاصطناعي');
  const [titleEn, setTitleEn] = useState('College Regulations - AI Faculty');
  const [descriptionAr, setDescriptionAr] = useState('اللائحة الداخلية والقواعد الأكاديمية لكلية هندسة الذكاء الاصطناعي - متطلبات الكلية والأقسام');
  const [descriptionEn, setDescriptionEn] = useState('Internal regulations and academic rules for the College of Artificial Intelligence Engineering - Faculty and Department Requirements');
  const [courseContent, setCourseContent] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [previewSections, setPreviewSections] = useState<Record<string, string> | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const courseFileInputRef = useRef<HTMLInputElement>(null);

  const handleInsert = async () => {
    // التحقق من المحتوى حسب نوع الوثيقة
    if (documentType === 'regulations' && !content.trim()) {
      toast.error(isRTL ? 'يرجى إدخال محتوى اللائحة' : 'Please enter regulations content');
      return;
    }
    
    if (documentType === 'course_descriptions' && !courseContent.trim()) {
      toast.error(isRTL ? 'يرجى إدخال محتوى توصيف المقررات' : 'Please enter course descriptions content');
      return;
    }
    
    if (documentType === 'both' && (!content.trim() || !courseContent.trim())) {
      toast.error(isRTL ? 'يرجى إدخال محتوى كل من اللائحة وتوصيف المقررات' : 'Please enter both regulations and course descriptions content');
      return;
    }

    if (!user) {
      toast.error(isRTL ? 'يرجى تسجيل الدخول' : 'Please log in');
      return;
    }

    setIsLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        toast.error(isRTL ? 'انتهت الجلسة، يرجى تسجيل الدخول مرة أخرى' : 'Session expired, please log in again');
        setIsLoading(false);
        return;
      }

      const results = [];
      let insertedCount = 0;

      // إدراج اللائحة إذا كانت مطلوبة
      if (documentType === 'regulations' || documentType === 'both') {
        const regulationsContent = content.trim();
        if (!regulationsContent) {
          throw new Error(isRTL ? 'محتوى اللائحة فارغ' : 'Regulations content is empty');
        }

        // إذا تم اختيار "كل التخصصات"، نقسم المحتوى
        if (selectedMajor === 'all') {
          const sections = splitContentByMajors(regulationsContent);
          const majorsToProcess = Object.keys(sections).filter(key => key !== 'general');
          
          if (majorsToProcess.length === 0) {
            // لا توجد أقسام محددة، نستخدم المحتوى كاملاً
            const response = await fetch(
              `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/insert-regulations`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${session.access_token}`,
                },
                body: JSON.stringify({
                  content: regulationsContent,
                  title_ar: titleAr.trim() || 'اللائحة الداخلية لكلية هندسة الذكاء الاصطناعي',
                  title_en: titleEn.trim() || 'College Regulations - AI Faculty',
                  description_ar: descriptionAr.trim() || 'اللائحة الداخلية والقواعد الأكاديمية',
                  description_en: descriptionEn.trim() || 'Internal regulations and academic rules',
                  category: 'regulations',
                  major_code: null,
                  tags: ['regulations', 'college', 'academic_rules', 'degree_requirements'],
                }),
              }
            );
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || (isRTL ? 'فشل في إدراج اللائحة' : 'Failed to insert regulations'));
            insertedCount++;
          } else {
            // إدراج كل قسم كوثيقة منفصلة
            for (const majorCode of majorsToProcess) {
              const major = MAJORS.find(m => m.code === majorCode);
              if (!major || !sections[majorCode]) continue;

              const response = await fetch(
                `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/insert-regulations`,
                {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session.access_token}`,
                  },
                  body: JSON.stringify({
                    content: sections[majorCode],
                    title_ar: `${titleAr.trim()} - ${major.nameAr}`,
                    title_en: `${titleEn.trim()} - ${major.nameEn}`,
                    description_ar: `${descriptionAr.trim()} - ${major.nameAr}`,
                    description_en: `${descriptionEn.trim()} - ${major.nameEn}`,
                    category: 'regulations',
                    major_code: majorCode,
                    tags: ['regulations', 'college', majorCode.toLowerCase(), 'academic_rules', 'degree_requirements'],
                  }),
                }
              );
              const data = await response.json();
              if (!response.ok) {
                console.error(`Failed to insert regulations for ${majorCode}:`, data.error);
                continue;
              }
              insertedCount++;
            }
          }
        } else {
          // إدراج لتخصص محدد
          const major = MAJORS.find(m => m.code === selectedMajor);
          const response = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/insert-regulations`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${session.access_token}`,
              },
              body: JSON.stringify({
                content: regulationsContent,
                title_ar: major ? `${titleAr.trim()} - ${major.nameAr}` : titleAr.trim() || 'اللائحة الداخلية لكلية هندسة الذكاء الاصطناعي',
                title_en: major ? `${titleEn.trim()} - ${major.nameEn}` : titleEn.trim() || 'College Regulations - AI Faculty',
                description_ar: major ? `${descriptionAr.trim()} - ${major.nameAr}` : descriptionAr.trim() || 'اللائحة الداخلية والقواعد الأكاديمية',
                description_en: major ? `${descriptionEn.trim()} - ${major.nameEn}` : descriptionEn.trim() || 'Internal regulations and academic rules',
                category: 'regulations',
                major_code: selectedMajor,
                tags: ['regulations', 'college', selectedMajor.toLowerCase(), 'academic_rules', 'degree_requirements'],
              }),
            }
          );
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || (isRTL ? 'فشل في إدراج اللائحة' : 'Failed to insert regulations'));
          insertedCount++;
        }

        results.push('regulations');
      }

      // إدراج توصيف المقررات إذا كان مطلوباً
      if (documentType === 'course_descriptions' || documentType === 'both') {
        const courseContentText = courseContent.trim();
        if (!courseContentText) {
          throw new Error(isRTL ? 'محتوى توصيف المقررات فارغ' : 'Course descriptions content is empty');
        }

        // إذا تم اختيار "كل التخصصات"، نقسم المحتوى
        if (selectedMajor === 'all') {
          const sections = splitContentByMajors(courseContentText);
          const majorsToProcess = Object.keys(sections).filter(key => key !== 'general');
          
          if (majorsToProcess.length === 0) {
            const response = await fetch(
              `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/insert-regulations`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${session.access_token}`,
                },
                body: JSON.stringify({
                  content: courseContentText,
                  title_ar: 'توصيف المقررات - كلية هندسة الذكاء الاصطناعي',
                  title_en: 'Course Descriptions - AI Faculty',
                  description_ar: 'توصيف مقررات الخطة الدراسية لكلية هندسة الذكاء الاصطناعي',
                  description_en: 'Course descriptions for the study plan of the College of Artificial Intelligence Engineering',
                  category: 'course_descriptions',
                  major_code: null,
                  tags: ['course_descriptions', 'courses', 'academic_courses', 'syllabus'],
                }),
              }
            );
            const data = await response.json();
            if (!response.ok) throw new Error(data.error || (isRTL ? 'فشل في إدراج توصيف المقررات' : 'Failed to insert course descriptions'));
            insertedCount++;
          } else {
            for (const majorCode of majorsToProcess) {
              const major = MAJORS.find(m => m.code === majorCode);
              if (!major || !sections[majorCode]) continue;

              const response = await fetch(
                `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/insert-regulations`,
                {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session.access_token}`,
                  },
                  body: JSON.stringify({
                    content: sections[majorCode],
                    title_ar: `توصيف المقررات - ${major.nameAr}`,
                    title_en: `Course Descriptions - ${major.nameEn}`,
                    description_ar: `توصيف مقررات الخطة الدراسية - ${major.nameAr}`,
                    description_en: `Course descriptions for the study plan - ${major.nameEn}`,
                    category: 'course_descriptions',
                    major_code: majorCode,
                    tags: ['course_descriptions', 'courses', majorCode.toLowerCase(), 'academic_courses', 'syllabus'],
                  }),
                }
              );
              const data = await response.json();
              if (!response.ok) {
                console.error(`Failed to insert course descriptions for ${majorCode}:`, data.error);
                continue;
              }
              insertedCount++;
            }
          }
        } else {
          const major = MAJORS.find(m => m.code === selectedMajor);
          const response = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/insert-regulations`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${session.access_token}`,
              },
              body: JSON.stringify({
                content: courseContentText,
                title_ar: major ? `توصيف المقررات - ${major.nameAr}` : 'توصيف المقررات - كلية هندسة الذكاء الاصطناعي',
                title_en: major ? `Course Descriptions - ${major.nameEn}` : 'Course Descriptions - AI Faculty',
                description_ar: major ? `توصيف مقررات الخطة الدراسية - ${major.nameAr}` : 'توصيف مقررات الخطة الدراسية لكلية هندسة الذكاء الاصطناعي',
                description_en: major ? `Course descriptions for the study plan - ${major.nameEn}` : 'Course descriptions for the study plan of the College of Artificial Intelligence Engineering',
                category: 'course_descriptions',
                major_code: selectedMajor,
                tags: ['course_descriptions', 'courses', selectedMajor.toLowerCase(), 'academic_courses', 'syllabus'],
              }),
            }
          );
          const data = await response.json();
          if (!response.ok) throw new Error(data.error || (isRTL ? 'فشل في إدراج توصيف المقررات' : 'Failed to insert course descriptions'));
          insertedCount++;
        }

        results.push('course_descriptions');
      }

      // رسالة نجاح
      if (selectedMajor === 'all' && insertedCount > 1) {
        toast.success(
          isRTL 
            ? `تم إدراج ${insertedCount} وثيقة بنجاح! سيتم معالجتها تلقائياً لتكون متاحة في قاعدة المعرفة.`
            : `${insertedCount} documents inserted successfully! They will be automatically processed and available in the knowledge base.`
        );
      } else if (results.length === 2) {
        toast.success(
          isRTL 
            ? 'تم إدراج اللائحة وتوصيف المقررات بنجاح! سيتم معالجتهما تلقائياً لتكون متاحة في قاعدة المعرفة.'
            : 'Both regulations and course descriptions inserted successfully! They will be automatically processed and available in the knowledge base.'
        );
      } else if (results.includes('regulations')) {
        toast.success(
          isRTL 
            ? 'تم إدراج اللائحة بنجاح! سيتم معالجتها تلقائياً لتكون متاحة في قاعدة المعرفة.'
            : 'Regulations inserted successfully! They will be automatically processed and available in the knowledge base.'
        );
      } else {
        toast.success(
          isRTL 
            ? 'تم إدراج توصيف المقررات بنجاح! سيتم معالجته تلقائياً ليكون متاحاً في قاعدة المعرفة.'
            : 'Course descriptions inserted successfully! They will be automatically processed and available in the knowledge base.'
        );
      }

      // Clear form
      if (documentType === 'regulations' || documentType === 'both') {
        setContent('');
      }
      if (documentType === 'course_descriptions' || documentType === 'both') {
        setCourseContent('');
      }
      
    } catch (error: any) {
      console.error('Error inserting documents:', error);
      toast.error(error.message || (isRTL ? 'حدث خطأ أثناء الإدراج' : 'An error occurred while inserting documents'));
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * قراءة الملف بترميز UTF-8 بشكل صحيح للعربية
   */
  const readFileAsUTF8 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        try {
          const text = e.target?.result as string;
          if (!text) {
            reject(new Error('Failed to read file content'));
            return;
          }
          resolve(text);
        } catch (error) {
          reject(error);
        }
      };
      
      reader.onerror = () => {
        reject(new Error('Error reading file'));
      };
      
      // قراءة الملف كـ UTF-8
      reader.readAsText(file, 'UTF-8');
    });
  };

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Only allow text files
    if (!file.type.includes('text') && !file.name.endsWith('.txt') && !file.name.endsWith('.md')) {
      toast.error(isRTL ? 'يرجى اختيار ملف نصي (.txt أو .md)' : 'Please select a text file (.txt or .md)');
      return;
    }

    try {
      setIsLoading(true);
      // استخدام FileReader مع UTF-8 للتعامل الصحيح مع النصوص العربية
      const text = await readFileAsUTF8(file);
      
      // التحقق من أن النص لم يُقطع
      if (text.length === 0) {
        throw new Error(isRTL ? 'الملف فارغ أو لا يمكن قراءته' : 'File is empty or cannot be read');
      }
      
      setContent(text);
      toast.success(
        isRTL 
          ? `تم تحميل الملف بنجاح (${text.length.toLocaleString()} حرف)`
          : `File loaded successfully (${text.length.toLocaleString()} characters)`
      );
    } catch (error: any) {
      console.error('Error reading file:', error);
      toast.error(error.message || (isRTL ? 'حدث خطأ أثناء قراءة الملف' : 'Error reading file'));
    } finally {
      setIsLoading(false);
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleCourseFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.includes('text') && !file.name.endsWith('.txt') && !file.name.endsWith('.md')) {
      toast.error(isRTL ? 'يرجى اختيار ملف نصي (.txt أو .md)' : 'Please select a text file (.txt or .md)');
      return;
    }

    try {
      setIsLoading(true);
      const text = await readFileAsUTF8(file);
      
      if (text.length === 0) {
        throw new Error(isRTL ? 'الملف فارغ أو لا يمكن قراءته' : 'File is empty or cannot be read');
      }
      
      setCourseContent(text);
      toast.success(
        isRTL 
          ? `تم تحميل ملف التوصيف بنجاح (${text.length.toLocaleString()} حرف)`
          : `Course descriptions file loaded successfully (${text.length.toLocaleString()} characters)`
      );
    } catch (error: any) {
      console.error('Error reading course file:', error);
      toast.error(error.message || (isRTL ? 'حدث خطأ أثناء قراءة الملف' : 'Error reading file'));
    } finally {
      setIsLoading(false);
      if (courseFileInputRef.current) {
        courseFileInputRef.current.value = '';
      }
    }
  };

  const handleClear = () => {
    setContent('');
    setCourseContent('');
    toast.success(isRTL ? 'تم مسح النص' : 'Text cleared');
  };

  /**
   * تقسيم المحتوى الكبير حسب التخصصات - نسخة محسّنة
   * Split large content by majors - Enhanced version
   */
  const splitContentByMajors = (text: string): Record<string, string> => {
    const sections: Record<string, string> = {};
    const lines = text.split('\n');
    let currentMajor: string | null = null;
    let currentContent: string[] = [];
    let inMajorSection = false;

    // أنماط محسّنة وأكثر شمولية للبحث عن بداية قسم تخصص
    const majorPatterns: Array<{ pattern: RegExp; code: string; name: string }> = [
      // AI patterns - أنماط الذكاء الاصطناعي
      { pattern: /^(?:#+\s*)?(?:قسم|تخصص|specialization|major|department|برنامج)[\s:،\-]*(?:هندسة\s+)?(?:الذكاء\s+الاصطناعي|الذكاء\s+الصنعي|AI|Artificial\s+Intelligence|Data\s+Science)/i, code: 'AI', name: 'الذكاء الاصطناعي' },
      { pattern: /^#+\s*(?:الذكاء\s+الاصطناعي|الذكاء\s+الصنعي|AI|Artificial\s+Intelligence)/i, code: 'AI', name: 'الذكاء الاصطناعي' },
      { pattern: /^##\s*(?:هندسة\s+)?(?:الذكاء\s+الاصطناعي|الذكاء\s+الصنعي)/i, code: 'AI', name: 'الذكاء الاصطناعي' },
      { pattern: /^[IVX]+[\.\)]\s*(?:الذكاء\s+الاصطناعي|الذكاء\s+الصنعي|AI)/i, code: 'AI', name: 'الذكاء الاصطناعي' },
      // SE patterns - أنماط هندسة البرمجيات
      { pattern: /^(?:#+\s*)?(?:قسم|تخصص|specialization|major|department|برنامج)[\s:،\-]*(?:هندسة\s+)?(?:البرمجيات|SE|Software\s+Engineering|نظم\s+المعلومات)/i, code: 'SE', name: 'هندسة البرمجيات' },
      { pattern: /^#+\s*(?:البرمجيات|SE|Software\s+Engineering)/i, code: 'SE', name: 'هندسة البرمجيات' },
      { pattern: /^##\s*(?:هندسة\s+)?(?:البرمجيات|نظم\s+المعلومات)/i, code: 'SE', name: 'هندسة البرمجيات' },
      { pattern: /^[IVX]+[\.\)]\s*(?:البرمجيات|SE)/i, code: 'SE', name: 'هندسة البرمجيات' },
      // SC patterns - أنماط أمن المعلومات
      { pattern: /^(?:#+\s*)?(?:قسم|تخصص|specialization|major|department|برنامج)[\s:،\-]*(?:هندسة\s+)?(?:أمن\s+المعلومات|SC|Cybersecurity|Security|الأمن\s+السيبراني)/i, code: 'SC', name: 'أمن المعلومات' },
      { pattern: /^#+\s*(?:أمن\s+المعلومات|SC|Cybersecurity|الأمن\s+السيبراني)/i, code: 'SC', name: 'أمن المعلومات' },
      { pattern: /^##\s*(?:هندسة\s+)?(?:أمن\s+المعلومات|الأمن\s+السيبراني)/i, code: 'SC', name: 'أمن المعلومات' },
      { pattern: /^[IVX]+[\.\)]\s*(?:أمن\s+المعلومات|SC)/i, code: 'SC', name: 'أمن المعلومات' },
      // RO patterns - أنماط الروبوت
      { pattern: /^(?:#+\s*)?(?:قسم|تخصص|specialization|major|department|برنامج)[\s:،\-]*(?:هندسة\s+)?(?:الروبوت|RO|Robotics|الأنظمة\s+الذكية)/i, code: 'RO', name: 'الروبوت' },
      { pattern: /^#+\s*(?:الروبوت|RO|Robotics)/i, code: 'RO', name: 'الروبوت' },
      { pattern: /^##\s*(?:هندسة\s+)?(?:الروبوت)/i, code: 'RO', name: 'الروبوت' },
      { pattern: /^[IVX]+[\.\)]\s*(?:الروبوت|RO)/i, code: 'RO', name: 'الروبوت' },
      // TL patterns - أنماط الاتصالات
      { pattern: /^(?:#+\s*)?(?:قسم|تخصص|specialization|major|department|برنامج)[\s:،\-]*(?:هندسة\s+)?(?:الاتصالات|TL|Telecommunications|الاتصالات\s+الذكية)/i, code: 'TL', name: 'الاتصالات' },
      { pattern: /^#+\s*(?:الاتصالات|TL|Telecommunications)/i, code: 'TL', name: 'الاتصالات' },
      { pattern: /^##\s*(?:هندسة\s+)?(?:الاتصالات)/i, code: 'TL', name: 'الاتصالات' },
      { pattern: /^[IVX]+[\.\)]\s*(?:الاتصالات|TL)/i, code: 'TL', name: 'الاتصالات' },
      // MD patterns - أنماط الهندسة الطبية
      { pattern: /^(?:#+\s*)?(?:قسم|تخصص|specialization|major|department|برنامج)[\s:،\-]*(?:الهندسة\s+الطبية|MD|Biomedical|الطبية\s+الذكية)/i, code: 'MD', name: 'الهندسة الطبية' },
      { pattern: /^#+\s*(?:الهندسة\s+الطبية|MD|Biomedical)/i, code: 'MD', name: 'الهندسة الطبية' },
      { pattern: /^##\s*(?:الهندسة\s+الطبية)/i, code: 'MD', name: 'الهندسة الطبية' },
      { pattern: /^[IVX]+[\.\)]\s*(?:الهندسة\s+الطبية|MD)/i, code: 'MD', name: 'الهندسة الطبية' },
    ];

    // أنماط للكشف عن نهاية قسم (بداية قسم جديد أو فصل جديد)
    const sectionEndPatterns = [
      /^(?:#+\s*)?(?:قسم|تخصص|specialization|major|department|برنامج)/i,
      /^#+\s*(?:الفصل|Chapter|Part|الجزء)/i,
      /^={3,}$/, // خطوط فاصلة
      /^-{3,}$/,
    ];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmedLine = line.trim();
      
      // تخطي الأسطر الفارغة في البداية
      if (!trimmedLine && !currentMajor && currentContent.length === 0) {
        continue;
      }

      let foundMajor = false;
      
      // البحث عن بداية قسم جديد
      for (const { pattern, code } of majorPatterns) {
        if (pattern.test(trimmedLine)) {
          // حفظ المحتوى السابق إذا كان موجوداً
          if (currentMajor && currentContent.length > 0) {
            const existingContent = sections[currentMajor] || '';
            const contentToAdd = currentContent.join('\n').trim();
            if (contentToAdd.length > 50) {
              sections[currentMajor] = existingContent 
                ? (existingContent + '\n\n' + contentToAdd).trim()
                : contentToAdd;
            }
          }
          // بدء قسم جديد
          currentMajor = code;
          currentContent = [line];
          inMajorSection = true;
          foundMajor = true;
          break;
        }
      }

      if (!foundMajor) {
        // التحقق من نهاية القسم (بداية قسم آخر)
        if (currentMajor && inMajorSection) {
          let isSectionEnd = false;
          for (const endPattern of sectionEndPatterns) {
            if (endPattern.test(trimmedLine) && i > 0) {
              // تحقق من أن هذا ليس نفس التخصص
              let isNewMajor = false;
              for (const { pattern, code } of majorPatterns) {
                if (pattern.test(trimmedLine) && code !== currentMajor) {
                  isNewMajor = true;
                  break;
                }
              }
              if (isNewMajor) {
                isSectionEnd = true;
                break;
              }
            }
          }
          
          if (isSectionEnd) {
            // حفظ القسم الحالي
            const existingContent = sections[currentMajor] || '';
            const contentToAdd = currentContent.join('\n').trim();
            if (contentToAdd.length > 50) {
              sections[currentMajor] = existingContent 
                ? (existingContent + '\n\n' + contentToAdd).trim()
                : contentToAdd;
            }
            currentContent = [];
            currentMajor = null;
            inMajorSection = false;
            // إعادة معالجة السطر الحالي
            i--;
            continue;
          }
        }

        if (currentMajor) {
          currentContent.push(line);
        } else {
          // محتوى عام قبل أي قسم - نضعه في قسم "عام"
          if (!sections['general']) {
            sections['general'] = '';
          }
          if (trimmedLine) {
            sections['general'] += (sections['general'] ? '\n' : '') + line;
          }
        }
      }
    }

    // حفظ آخر قسم
    if (currentMajor && currentContent.length > 0) {
      const existingContent = sections[currentMajor] || '';
      const contentToAdd = currentContent.join('\n').trim();
      if (contentToAdd.length > 50) {
        sections[currentMajor] = existingContent 
          ? (existingContent + '\n\n' + contentToAdd).trim()
          : contentToAdd;
      }
    }

    // تنظيف الأقسام الفارغة أو الصغيرة جداً
    Object.keys(sections).forEach(key => {
      const content = sections[key]?.trim() || '';
      if (content.length < 100) { // زيادة الحد الأدنى إلى 100 حرف
        delete sections[key];
      }
    });

    return sections;
  };

  /**
   * معاينة التقسيم قبل الإدراج
   */
  const handlePreviewSplit = () => {
    if (selectedMajor !== 'all') {
      toast.info(isRTL ? 'المعاينة متاحة فقط عند اختيار "كل التخصصات"' : 'Preview is only available when "All Majors" is selected');
      return;
    }

    let contentToSplit = '';
    if (documentType === 'regulations' || documentType === 'both') {
      contentToSplit = content.trim();
    }
    if (documentType === 'course_descriptions' || documentType === 'both') {
      if (contentToSplit) {
        contentToSplit += '\n\n---\n\n' + courseContent.trim();
      } else {
        contentToSplit = courseContent.trim();
      }
    }

    if (!contentToSplit) {
      toast.error(isRTL ? 'لا يوجد محتوى للمعاينة' : 'No content to preview');
      return;
    }

    const sections = splitContentByMajors(contentToSplit);
    setPreviewSections(sections);
    setShowPreview(true);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  const estimatedSize = new Blob([content]).size;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{isRTL ? 'إدراج اللائحة الداخلية وتوصيف المقررات' : 'Insert Regulations and Course Descriptions'}</CardTitle>
        <CardDescription>
          {isRTL
            ? 'أدخل نص اللائحة الداخلية و/أو توصيف المقررات مباشرة هنا. سيتم إدراجهما تلقائياً في قاعدة المعرفة.'
            : 'Enter the college internal regulations and/or course descriptions text directly here. They will be automatically inserted into the knowledge base.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label>{isRTL ? 'نوع الوثيقة' : 'Document Type'}</Label>
          <Select value={documentType} onValueChange={(value: DocumentType) => setDocumentType(value)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="regulations">{isRTL ? 'اللائحة الداخلية فقط' : 'Regulations Only'}</SelectItem>
              <SelectItem value="course_descriptions">{isRTL ? 'توصيف المقررات فقط' : 'Course Descriptions Only'}</SelectItem>
              <SelectItem value="both">{isRTL ? 'كلاهما (اللائحة + التوصيف)' : 'Both (Regulations + Course Descriptions)'}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>{isRTL ? 'التخصص' : 'Major'}</Label>
          <Select value={selectedMajor} onValueChange={setSelectedMajor}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {isRTL ? 'كل التخصصات (تقسيم تلقائي)' : 'All Majors (Auto Split)'}
              </SelectItem>
              {MAJORS.map((major) => (
                <SelectItem key={major.code} value={major.code}>
                  {isRTL ? major.nameAr : major.nameEn} ({major.code})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {isRTL 
              ? 'اختر "كل التخصصات" لتقسيم الملف الكبير تلقائياً حسب التخصصات، أو اختر تخصصاً محدداً'
              : 'Select "All Majors" to automatically split a large file by majors, or select a specific major'}
          </p>
        </div>
        {(documentType === 'regulations' || documentType === 'both') && (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{isRTL ? 'العنوان (عربي) - اللائحة *' : 'Title (Arabic) - Regulations *'}</Label>
                <Input
                  value={titleAr}
                  onChange={(e) => setTitleAr(e.target.value)}
                  placeholder={isRTL ? 'اللائحة الداخلية للكلية' : 'College Regulations'}
                />
              </div>
              <div className="space-y-2">
                <Label>{isRTL ? 'العنوان (إنجليزي) - اللائحة *' : 'Title (English) - Regulations *'}</Label>
                <Input
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  placeholder="College Regulations"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{isRTL ? 'الوصف (عربي) - اللائحة' : 'Description (Arabic) - Regulations'}</Label>
                <Input
                  value={descriptionAr}
                  onChange={(e) => setDescriptionAr(e.target.value)}
                  placeholder={isRTL ? 'وصف مختصر للائحة' : 'Brief description'}
                />
              </div>
              <div className="space-y-2">
                <Label>{isRTL ? 'الوصف (إنجليزي) - اللائحة' : 'Description (English) - Regulations'}</Label>
                <Input
                  value={descriptionEn}
                  onChange={(e) => setDescriptionEn(e.target.value)}
                  placeholder="Brief description"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>
                  {isRTL ? 'محتوى اللائحة *' : 'Regulations Content *'}
                  <span className="text-muted-foreground text-sm ml-2">
                    ({content.length.toLocaleString()} {isRTL ? 'حرف' : 'characters'} • ~{formatFileSize(new Blob([content]).size)})
                  </span>
                </Label>
                <div className="flex gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.md,.text"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isLoading}
                  >
                    <FileText className="h-4 w-4 mr-2" />
                    {isRTL ? 'تحميل ملف اللائحة' : 'Load Regulations File'}
                  </Button>
                  {content && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setContent('')}
                      disabled={isLoading}
                    >
                      <X className="h-4 w-4 mr-2" />
                      {isRTL ? 'مسح' : 'Clear'}
                    </Button>
                  )}
                </div>
              </div>
              <ScrollArea className="h-[400px] w-full rounded-md border">
                <Textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={isRTL 
                    ? 'الصق نص اللائحة الداخلية هنا... أو استخدم زر "تحميل ملف" لتحميل ملف نصي' 
                    : 'Paste the internal regulations text here... or use "Load File" button to load a text file'}
                  className="font-mono text-sm min-h-[380px] resize-none border-0 focus-visible:ring-0"
                  style={{ height: 'auto' }}
                />
              </ScrollArea>
              <p className="text-xs text-muted-foreground">
                {isRTL
                  ? 'يمكنك نسخ ولصق النص مباشرة من الملف الأصلي، أو تحميل ملف نصي (.txt أو .md). سيتم معالجته تلقائياً وإنشاء chunks وembeddings.'
                  : 'You can copy and paste text directly from the original file, or load a text file (.txt or .md). It will be automatically processed to create chunks and embeddings.'}
              </p>
            </div>
          </>
        )}

        {(documentType === 'course_descriptions' || documentType === 'both') && (
          <>
            {documentType === 'both' && <div className="border-t my-4" />}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>
                  {isRTL ? 'محتوى توصيف المقررات *' : 'Course Descriptions Content *'}
                  <span className="text-muted-foreground text-sm ml-2">
                    ({courseContent.length.toLocaleString()} {isRTL ? 'حرف' : 'characters'} • ~{formatFileSize(new Blob([courseContent]).size)})
                  </span>
                </Label>
                <div className="flex gap-2">
                  <input
                    ref={courseFileInputRef}
                    type="file"
                    accept=".txt,.md,.text"
                    onChange={handleCourseFileSelect}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => courseFileInputRef.current?.click()}
                    disabled={isLoading}
                  >
                    <FileText className="h-4 w-4 mr-2" />
                    {isRTL ? 'تحميل ملف التوصيف' : 'Load Course Descriptions File'}
                  </Button>
                  {courseContent && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setCourseContent('')}
                      disabled={isLoading}
                    >
                      <X className="h-4 w-4 mr-2" />
                      {isRTL ? 'مسح' : 'Clear'}
                    </Button>
                  )}
                </div>
              </div>
              <ScrollArea className="h-[400px] w-full rounded-md border">
                <Textarea
                  value={courseContent}
                  onChange={(e) => setCourseContent(e.target.value)}
                  placeholder={isRTL 
                    ? 'الصق نص توصيف المقررات هنا... أو استخدم زر "تحميل ملف" لتحميل ملف نصي' 
                    : 'Paste the course descriptions text here... or use "Load File" button to load a text file'}
                  className="font-mono text-sm min-h-[380px] resize-none border-0 focus-visible:ring-0"
                  style={{ height: 'auto' }}
                />
              </ScrollArea>
              <p className="text-xs text-muted-foreground">
                {isRTL
                  ? 'يمكنك نسخ ولصق النص مباشرة من الملف الأصلي، أو تحميل ملف نصي (.txt أو .md). سيتم معالجته تلقائياً وإنشاء chunks وembeddings.'
                  : 'You can copy and paste text directly from the original file, or load a text file (.txt or .md). It will be automatically processed to create chunks and embeddings.'}
              </p>
            </div>
          </>
        )}

        {selectedMajor === 'all' && (content.trim() || courseContent.trim()) && (
          <div className="flex gap-2">
            <Button
              onClick={handlePreviewSplit}
              variant="outline"
              disabled={isLoading}
              className="flex-1"
            >
              <FileText className="h-4 w-4 mr-2" />
              {isRTL ? 'معاينة التقسيم' : 'Preview Split'}
            </Button>
            {showPreview && previewSections && (
              <Button
                onClick={() => setShowPreview(false)}
                variant="ghost"
                size="sm"
              >
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        )}

        {showPreview && previewSections && (
          <Card className="border-primary">
            <CardHeader>
              <CardTitle className="text-lg">
                {isRTL ? 'معاينة التقسيم' : 'Split Preview'}
              </CardTitle>
              <CardDescription>
                {isRTL 
                  ? `تم العثور على ${Object.keys(previewSections).length} قسم`
                  : `Found ${Object.keys(previewSections).length} sections`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 max-h-[400px] overflow-y-auto">
                {Object.entries(previewSections).map(([key, sectionContent]) => {
                  const major = MAJORS.find(m => m.code === key);
                  const contentLength = sectionContent.length;
                  const lineCount = sectionContent.split('\n').length;
                  
                  return (
                    <div key={key} className="border rounded-lg p-3 bg-muted/50">
                      <div className="flex items-center justify-between mb-2">
                        <div className="font-semibold">
                          {major 
                            ? (isRTL ? major.nameAr : major.nameEn) + ` (${key})`
                            : key === 'general' 
                            ? (isRTL ? 'محتوى عام' : 'General Content')
                            : key}
                        </div>
                        <Badge variant="outline">
                          {contentLength.toLocaleString()} {isRTL ? 'حرف' : 'chars'} • {lineCount} {isRTL ? 'سطر' : 'lines'}
                        </Badge>
                      </div>
                      <ScrollArea className="h-[150px] w-full rounded-md border bg-background p-2">
                        <pre className="text-xs font-mono whitespace-pre-wrap break-words">
                          {sectionContent.substring(0, 500)}
                          {sectionContent.length > 500 && (isRTL ? '... (مزيد)' : '... (more)')}
                        </pre>
                      </ScrollArea>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        <Button
          onClick={handleInsert}
          disabled={isLoading || 
            (documentType === 'regulations' && !content.trim()) ||
            (documentType === 'course_descriptions' && !courseContent.trim()) ||
            (documentType === 'both' && (!content.trim() || !courseContent.trim()))}
          className="w-full"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              {isRTL ? 'جاري الإدراج...' : 'Inserting...'}
            </>
          ) : (
            <>
              <Upload className="h-4 w-4 mr-2" />
              {isRTL 
                ? documentType === 'both' 
                  ? 'إدراج اللائحة والتوصيف في قاعدة المعرفة'
                  : documentType === 'course_descriptions'
                  ? 'إدراج التوصيف في قاعدة المعرفة'
                  : 'إدراج اللائحة في قاعدة المعرفة'
                : documentType === 'both'
                ? 'Insert Both into Knowledge Base'
                : documentType === 'course_descriptions'
                ? 'Insert Course Descriptions into Knowledge Base'
                : 'Insert Regulations into Knowledge Base'}
            </>
          )}
        </Button>

        <div className="bg-muted p-4 rounded-lg text-sm">
          <h4 className="font-semibold mb-2">
            {isRTL ? 'ملاحظات:' : 'Notes:'}
          </h4>
          <ul className="list-disc list-inside space-y-1 text-muted-foreground">
            <li>
              {isRTL
                ? 'سيتم حفظ اللائحة كوثيقة RAG في قاعدة البيانات'
                : 'The regulations will be saved as a RAG document in the database'}
            </li>
            <li>
              {isRTL
                ? 'سيتم تقسيم النص إلى chunks وإنشاء embeddings تلقائياً'
                : 'The text will be automatically chunked and embeddings will be generated'}
            </li>
            <li>
              {isRTL
                ? 'ستكون الوثيقة قابلة للبحث من خلال المرشد الأكاديمي'
                : 'The document will be searchable through the Academic Advisor'}
            </li>
            <li>
              {isRTL
                ? 'إذا كانت الوثيقة موجودة مسبقاً، سيتم تحديثها'
                : 'If the document already exists, it will be updated'}
            </li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
