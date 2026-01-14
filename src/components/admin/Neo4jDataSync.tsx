/**
 * Neo4j Data Sync Component
 * 
 * Admin interface for syncing data between Neo4j and Supabase
 * - Upload Neo4j JSON exports
 * - Manual sync from Neo4j database
 * - View sync status and stats
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Database, Upload, RefreshCw, CheckCircle, XCircle,
  Loader2, FileJson, AlertCircle, ArrowDownToLine, Network, Edit, BookOpen, Search
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useLanguageStore } from '@/stores/languageStore';
import { useAuthStore } from '@/stores/authStore';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useNeo4jQuery } from '@/hooks/api/useNeo4jQuery';

interface SyncStats {
  courses: { inserted: number; updated?: number };
  majors: { inserted: number };
  skills: { inserted: number };
  prerequisites: { inserted: number };
  career_paths: { inserted: number };
}

interface SyncResult {
  success: boolean;
  stats: SyncStats;
  errors: string[];
}

export function Neo4jDataSync() {
  const { language } = useLanguageStore();
  const { userRole } = useAuthStore();
  const isRTL = language === 'ar';
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Check if user is admin
  const isAdmin = userRole === 'admin';

  const [isUploading, setIsUploading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [syncResult, setSyncResult] = useState<SyncResult | null>(null);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);

  // Database stats
  const [dbStats, setDbStats] = useState<{
    courses: number;
    majors: number;
    skills: number;
    prerequisites: number;
    career_paths: number;
  } | null>(null);

  // Courses list from Neo4j
  const [neo4jCourses, setNeo4jCourses] = useState<any[]>([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(false);
  const [searchCourseQuery, setSearchCourseQuery] = useState('');
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<any>(null);
  const [editCourseData, setEditCourseData] = useState({
    code: '',
    name: '',
    name_ar: '',
    credits: 3,
    department: '',
    year_level: 1,
    semester: '',
    hours_theory: '',
    hours_lab: '',
    description: '',
    objectives: '',
    is_bottleneck: false,
  });

  // Load database stats
  const loadDbStats = useCallback(async () => {
    try {
      const [courses, majors, skills, prereqs, careerPaths] = await Promise.all([
        supabase.from('courses').select('id', { count: 'exact', head: true }),
        supabase.from('majors').select('id', { count: 'exact', head: true }),
        supabase.from('skills').select('id', { count: 'exact', head: true }),
        supabase.from('course_prerequisites').select('id', { count: 'exact', head: true }),
        supabase.from('career_paths').select('id', { count: 'exact', head: true }),
      ]);

      setDbStats({
        courses: courses.count || 0,
        majors: majors.count || 0,
        skills: skills.count || 0,
        prerequisites: prereqs.count || 0,
        career_paths: careerPaths.count || 0,
      });
    } catch (error) {
      console.error('Error loading DB stats:', error);
    }
  }, []);

  // Load stats on mount
  useEffect(() => {
    loadDbStats();
  }, []);

  // Use local Neo4j data hook
  const { getCourses, isLoading: isNeo4jLoading } = useNeo4jQuery();

  // Load courses from local Neo4j data
  const loadNeo4jCourses = useCallback(async () => {
    setIsLoadingCourses(true);
    try {
      const courses = await getCourses();
      if (courses) {
        // Transform to expected format
        setNeo4jCourses(Array.isArray(courses) ? courses : [courses]);
      } else {
        setNeo4jCourses([]);
      }
    } catch (error: any) {
      console.error('Error loading Neo4j courses:', error);
      toast.error(isRTL ? 'فشل في تحميل المقررات من البيانات المحلية' : 'Failed to load courses from local data');
    } finally {
      setIsLoadingCourses(false);
    }
  }, [getCourses, isRTL]);

  // Update course in local data (Note: This updates Supabase, not Neo4j directly)
  const updateCourseInNeo4j = async () => {
    if (!editingCourse) return;

    try {
      // Update in Supabase instead of Neo4j (since we're using local data)
      const { error } = await supabase
        .from('courses')
        .update({
          name: editCourseData.name || undefined,
          name_ar: editCourseData.name_ar || undefined,
          credits: editCourseData.credits || undefined,
          department: editCourseData.department || undefined,
          year_level: editCourseData.year_level || undefined,
          semester: editCourseData.semester ? editCourseData.semester.toString() : undefined,
          hours_theory: editCourseData.hours_theory ? parseInt(editCourseData.hours_theory) : undefined,
          hours_lab: editCourseData.hours_lab ? parseInt(editCourseData.hours_lab) : undefined,
          description: editCourseData.description || undefined,
          is_bottleneck: editCourseData.is_bottleneck || undefined,
        })
        .eq('code', editCourseData.code);

      if (error) throw error;

      toast.success(isRTL ? 'تم تحديث المقرر بنجاح' : 'Course updated successfully');
      toast.info(isRTL ? 'ملاحظة: البيانات المحلية للعرض فقط. قم بتحديث Neo4j يدوياً عند الحاجة.' : 'Note: Local data is read-only. Update Neo4j manually when needed.');
      setIsEditDialogOpen(false);
      setEditingCourse(null);
      loadNeo4jCourses();
    } catch (error: any) {
      console.error('Error updating course:', error);
      toast.error(isRTL ? 'فشل في تحديث المقرر' : 'Failed to update course');
    }
  };

  // Handle edit course click
  const handleEditCourse = (course: any) => {
    setEditingCourse(course);
    setEditCourseData({
      code: course.code || '',
      name: course.name || '',
      name_ar: course.name_ar || '',
      credits: course.credits || 3,
      department: course.department || '',
      year_level: course.year_level || 1,
      semester: course.semester?.toString() || '',
      hours_theory: course.hours_theory?.toString() || '',
      hours_lab: course.hours_lab?.toString() || '',
      description: course.description || '',
      objectives: course.objectives || '',
      is_bottleneck: course.is_bottleneck || false,
    });
    setIsEditDialogOpen(true);
  };

  // Filter courses by search
  const filteredCourses = neo4jCourses.filter(course => {
    const query = searchCourseQuery.toLowerCase();
    return (
      course.code?.toLowerCase().includes(query) ||
      course.name?.toLowerCase().includes(query) ||
      course.name_ar?.includes(query) ||
      course.department?.toLowerCase().includes(query)
    );
  });

  // Handle file selection
  const handleFileSelect = (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const validFiles = fileArray.filter(f => f.name.endsWith('.json') || f.name.endsWith('.md'));

    if (validFiles.length === 0) {
      toast.error(isRTL ? 'الرجاء اختيار ملفات JSON أو Markdown' : 'Please select JSON or Markdown files');
      return;
    }

    // Add new files to selected files (avoid duplicates)
    setSelectedFiles(prev => {
      const existingNames = new Set(prev.map(f => f.name));
      const newFiles = validFiles.filter(f => !existingNames.has(f.name));
      return [...prev, ...newFiles];
    });
  };

  // Process and sync Neo4j JSON data locally (no Edge Function needed)
  // Extract courses from text content
  const extractCoursesFromText = (content: string, fileName: string): { courses: any[]; prerequisites: any[] } => {
    const courses: any[] = [];
    const prerequisites: any[] = [];
    
    // Detect department from filename or content
    // اكتشاف القسم من اسم الملف أو المحتوى
    let department = 'هندسة الذكاء الاصطناعي';
    
    // خطة 2026 - كلية هندسة الذكاء الاصطناعي
    if (fileName.includes('برمجيات') || content.includes('هندسة البرمجيات ونظم المعلومات الذكية')) {
      department = 'هندسة البرمجيات ونظم المعلومات الذكية';
    } else if (content.includes('علوم البيانات') || content.includes('الذكاء الاصطناعي وعلوم البيانات') || content.includes('هندسة الذكاء الاصطناعي وعلوم البيانات')) {
      department = 'هندسة الذكاء الاصطناعي وعلوم البيانات';
    } else if (content.includes('أمن المعلومات الذكية') || content.includes('هندسة نظم أمن المعلومات الذكية')) {
      department = 'هندسة نظم أمن المعلومات الذكية';
    } else if (content.includes('الروبوت والنظم الذكية') || content.includes('هندسة الروبوت والنظم الذكية')) {
      department = 'هندسة الروبوت والنظم الذكية';
    } else if (content.includes('الاتصالات الذكية') || content.includes('هندسة الاتصالات الذكية')) {
      department = 'هندسة الاتصالات الذكية';
    } else if (content.includes('طبية') || content.includes('المعلوماتية الحيوية') || content.includes('الهندسة الطبية الذكية')) {
      department = 'الهندسة الطبية الذكية والمعلوماتية الحيوية';
    }
    // خطة 2022 - كلية الهندسة
    else if (content.includes('هندسة البرمجيات ونظم المعلومات') && !content.includes('الذكية')) {
      department = 'هندسة البرمجيات ونظم المعلومات';
    } else if (content.includes('هندسة الذكاء الصنعي وعلوم البيانات')) {
      department = 'هندسة الذكاء الصنعي وعلوم البيانات';
    } else if (content.includes('أمن النظم والشبكات الحاسوبية') || content.includes('هندسة أمن النظم والشبكات الحاسوبية')) {
      department = 'هندسة أمن النظم والشبكات الحاسوبية';
    } else if (content.includes('التحكم والروبوت') || content.includes('هندسة التحكم والروبوت')) {
      department = 'هندسة التحكم والروبوت';
    } else if (content.includes('هندسة الاتصالات') && !content.includes('الذكية')) {
      department = 'هندسة الاتصالات';
    }
    // خطة قديمة - قبل 2022
    else if (content.includes('هندسة المعلوماتية') || content.includes('الهندسة المعلوماتية')) {
      department = 'هندسة المعلوماتية';
    }
    
    // Pattern to match course code (e.g., AIFC.1.01, UR-2-01, AIEC.2.01)
    const courseCodePattern = /([A-Z]{2,5}[\.\s-]?\d+[\.\s-]?\d*[A-Z]?)/g;
    
    // Split content into lines
    const lines = content.split('\n');
    
    let inCourseTable = false;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // Check if we're entering a course table
      if (line.includes('اسم المقرر') || (line.includes('Subject Name') && line.includes('Code'))) {
        inCourseTable = true;
        continue;
      }
      
      // Check if we're exiting a table
      if (line.includes('المجموع') || line.includes('المجموع :')) {
        inCourseTable = false;
        continue;
      }
      
      if (inCourseTable && line) {
        // Split by tab
        const parts = line.split('\t').map(p => p.trim()).filter(p => p);
        
        if (parts.length < 3) continue;
        
        // Find course code in the line
        const codeMatch = line.match(courseCodePattern);
        if (!codeMatch) continue;
        
        const code = codeMatch[0].replace(/\s+/g, '').replace(/-/g, '.');
        const codeIndex = parts.findIndex(p => p.includes(code) || p.match(/^[A-Z]{2,5}[\.\s-]?\d+/));
        
        if (codeIndex === -1) continue;
        
        // Extract course information
        let nameAr = '';
        let nameEn = '';
        let credits = 3;
        let hoursTheory = 2;
        let hoursLab = 0;
        let prerequisite = '';
        let yearLevel = 1;
        
        // Name is usually before code
        if (codeIndex > 0) {
          nameAr = parts[codeIndex - 1] || '';
          if (codeIndex > 1) {
            nameEn = parts[codeIndex - 2] || '';
          }
        }
        
        // Extract numbers from line (hours_theory, hours_lab, credits)
        const numbers: number[] = [];
        for (let j = codeIndex + 1; j < Math.min(codeIndex + 5, parts.length); j++) {
          const num = parseInt(parts[j]);
          if (!isNaN(num)) {
            numbers.push(num);
          }
        }
        
        if (numbers.length >= 3) {
          hoursTheory = numbers[0];
          hoursLab = numbers[1];
          credits = numbers[2];
        } else if (numbers.length === 2) {
          hoursTheory = numbers[0];
          credits = numbers[1];
        } else if (numbers.length === 1) {
          credits = numbers[0];
        }
        
        // Prerequisite is usually after credits
        const prereqStartIndex = codeIndex + numbers.length + 1;
        if (prereqStartIndex < parts.length) {
          prerequisite = parts.slice(prereqStartIndex).join(' ');
        }
        
        // Determine year level from code (digit after first dot)
        const yearMatch = code.match(/\.(\d)\./);
        if (yearMatch) {
          yearLevel = parseInt(yearMatch[1]);
        } else {
          // Try alternative format (UR-2-01)
          const altMatch = code.match(/-(\d)-/);
          if (altMatch) {
            yearLevel = parseInt(altMatch[1]);
          }
        }
        
        // Only add if we have code and name
        if (code && nameAr) {
          // Clean up code format - normalize to consistent format (e.g., AIFC.3.06)
          let cleanCode = code.replace(/\s+/g, '').toUpperCase();
          
          // Replace hyphens with dots
          cleanCode = cleanCode.replace(/-/g, '.');
          
          // Normalize code format
          if (!cleanCode.includes('.')) {
            // If no dots, try to insert after prefix (e.g., AIFC306 -> AIFC.306)
            const prefixMatch = cleanCode.match(/^([A-Z]{2,5})(\d+)$/);
            if (prefixMatch) {
              const prefix = prefixMatch[1];
              const numbers = prefixMatch[2];
              if (numbers.length === 3) {
                // Format: PREFIX306 -> PREFIX.3.06
                cleanCode = `${prefix}.${numbers[0]}.${numbers.slice(1)}`;
              } else if (numbers.length === 2) {
                // Format: PREFIX06 -> PREFIX.0.06
                cleanCode = `${prefix}.${numbers[0]}.${numbers[1]}`;
              } else {
                cleanCode = `${prefix}.${numbers}`;
              }
            }
          } else {
            // Normalize existing dots
            cleanCode = cleanCode.replace(/\.\.+/g, '.').replace(/\.$/, '');
            const parts = cleanCode.split('.');
            if (parts.length >= 3) {
              // Format: PREFIX.YEAR.NUMBER
              const prefix = parts[0];
              const year = parts[1];
              const number = parts.slice(2).join('');
              if (year && number && /^\d$/.test(year) && /^\d{2}$/.test(number)) {
                cleanCode = `${prefix}.${year}.${number}`;
              }
            } else if (parts.length === 2) {
              // Format: PREFIX.YEARNUMBER - try to split
              const prefix = parts[0];
              const rest = parts[1];
              if (rest && rest.length >= 3) {
                const yearMatch = rest.match(/^(\d)(\d{2})$/);
                if (yearMatch) {
                  cleanCode = `${prefix}.${yearMatch[1]}.${yearMatch[2]}`;
                }
              }
            }
          }
          
          courses.push({
            code: cleanCode,
            name_ar: nameAr,
            name_en: nameEn || nameAr,
            credits: credits || 3,
            hours_theory: hoursTheory || 2,
            hours_lab: hoursLab || 0,
            department,
            year_level: yearLevel || 1,
            description_ar: '',
          });
          
          // Extract prerequisite relationships
          if (prerequisite && prerequisite !== 'لا يوجد' && prerequisite !== '-' && prerequisite.trim()) {
            // Look for course codes in prerequisite field
            const prereqCodes = prerequisite.match(courseCodePattern);
            if (prereqCodes) {
              for (const prereqCode of prereqCodes) {
                // Use same normalization logic as course codes
                let cleanPrereqCode = prereqCode.replace(/\s+/g, '').toUpperCase();
                
                // Replace hyphens with dots
                cleanPrereqCode = cleanPrereqCode.replace(/-/g, '.');
                
                // Normalize code format (same as course code normalization)
                if (!cleanPrereqCode.includes('.')) {
                  // If no dots, try to insert after prefix (e.g., AIFC306 -> AIFC.306)
                  const prefixMatch = cleanPrereqCode.match(/^([A-Z]{2,5})(\d+)$/);
                  if (prefixMatch) {
                    const prefix = prefixMatch[1];
                    const numbers = prefixMatch[2];
                    if (numbers.length === 3) {
                      // Format: PREFIX306 -> PREFIX.3.06
                      cleanPrereqCode = `${prefix}.${numbers[0]}.${numbers.slice(1)}`;
                    } else if (numbers.length === 2) {
                      // Format: PREFIX06 -> PREFIX.0.06
                      cleanPrereqCode = `${prefix}.${numbers[0]}.${numbers[1]}`;
                    } else {
                      cleanPrereqCode = `${prefix}.${numbers}`;
                    }
                  }
                } else {
                  // Normalize existing dots
                  cleanPrereqCode = cleanPrereqCode.replace(/\.\.+/g, '.').replace(/\.$/, '');
                  const parts = cleanPrereqCode.split('.');
                  if (parts.length >= 3) {
                    // Format: PREFIX.YEAR.NUMBER
                    const prefix = parts[0];
                    const year = parts[1];
                    const number = parts.slice(2).join('');
                    if (year && number && /^\d$/.test(year) && /^\d{2}$/.test(number)) {
                      cleanPrereqCode = `${prefix}.${year}.${number}`;
                    }
                  } else if (parts.length === 2) {
                    // Format: PREFIX.YEARNUMBER - try to split
                    const prefix = parts[0];
                    const rest = parts[1];
                    if (rest && rest.length >= 3) {
                      const yearMatch = rest.match(/^(\d)(\d{2})$/);
                      if (yearMatch) {
                        cleanPrereqCode = `${prefix}.${yearMatch[1]}.${yearMatch[2]}`;
                      }
                    }
                  }
                }
                prerequisites.push({
                  from: cleanPrereqCode,
                  to: cleanCode,
                });
              }
            }
          }
        }
      }
    }
    
    // Remove duplicates
    const uniqueCourses = Array.from(new Map(courses.map(c => [c.code, c])).values());
    const uniquePrereqs = Array.from(
      new Map(prerequisites.map(p => [`${p.from}-${p.to}`, p])).values()
    );
    
    console.log(`Extracted ${uniqueCourses.length} courses and ${uniquePrereqs.length} prerequisites from ${fileName}`);
    
    return { courses: uniqueCourses, prerequisites: uniquePrereqs };
  };

  const syncNeo4jDataLocally = async (jsonData: any): Promise<{ success: boolean; stats: SyncStats; errors: string[] }> => {
    const errors: string[] = [];
    const stats: SyncStats = {
      courses: { inserted: 0 },
      majors: { inserted: 0 },
      skills: { inserted: 0 },
      prerequisites: { inserted: 0 },
      career_paths: { inserted: 0 },
    };

    try {
      // DEBUG: Log the structure of incoming data
      console.log('=== Neo4j Data Analysis ===');
      console.log('Is Array:', Array.isArray(jsonData));
      console.log('Type:', typeof jsonData);
      console.log('Keys:', Object.keys(jsonData || {}));
      if (Array.isArray(jsonData)) {
        console.log('Array length:', jsonData.length);
        console.log('First 3 items:', jsonData.slice(0, 3));
      } else if (jsonData && typeof jsonData === 'object') {
        Object.keys(jsonData).forEach(key => {
          const val = jsonData[key];
          console.log(`Key "${key}":`, Array.isArray(val) ? `Array(${val.length})` : typeof val, 
            Array.isArray(val) && val.length > 0 ? `First item: ${JSON.stringify(val[0]).substring(0, 200)}` : '');
        });
      }

      // Handle array of items (nodes export format)
      let data = jsonData;
      if (Array.isArray(jsonData)) {
        const items = jsonData;
        
        // Check if this is Neo4j Path format (p.start, p.end, p.segments)
        const isPathFormat = items.some((i: any) => i.p && (i.p.start || i.p.end || i.p.segments));
        const hasNeo4jStructure = items.some((i: any) => i.labels || i.label || i.type || (i.p && i.p.start));
        console.log('Has Neo4j structure:', hasNeo4jStructure);
        console.log('Is Path format:', isPathFormat);
        
        if (isPathFormat) {
          // Extract nodes and relationships from path format
          const allNodes = new Map<string, any>();
          const allRelationships: any[] = [];
          
          items.forEach((item: any) => {
            const path = item.p;
            if (!path) return;
            
            // Extract start node
            if (path.start) {
              const node = path.start;
              const nodeId = node.identity?.toString() || node.elementId || node.id;
              if (nodeId && !allNodes.has(nodeId)) {
                allNodes.set(nodeId, {
                  ...node,
                  properties: node.properties || {},
                  labels: node.labels || [],
                });
              }
            }
            
            // Extract end node
            if (path.end) {
              const node = path.end;
              const nodeId = node.identity?.toString() || node.elementId || node.id;
              if (nodeId && !allNodes.has(nodeId)) {
                allNodes.set(nodeId, {
                  ...node,
                  properties: node.properties || {},
                  labels: node.labels || [],
                });
              }
            }
            
            // Extract relationships from segments
            if (path.segments && Array.isArray(path.segments)) {
              path.segments.forEach((segment: any) => {
                if (segment.relationship) {
                  const rel = segment.relationship;
                  allRelationships.push({
                    type: rel.type || rel.label || '',
                    start: segment.start?.identity || segment.start?.elementId,
                    end: segment.end?.identity || segment.end?.elementId,
                    properties: rel.properties || {},
                  });
                }
              });
            }
          });
          
          // Convert nodes map to arrays grouped by label
          const courses: any[] = [];
          const majors: any[] = [];
          const skills: any[] = [];
          const career_paths: any[] = [];
          const topics: any[] = [];
          const tools: any[] = [];
          
          allNodes.forEach((node: any) => {
            const labels = node.labels || [];
            const props = node.properties || {};
            
            if (labels.includes('Course')) {
              courses.push(node);
            } else if (labels.includes('Major')) {
              majors.push(node);
            } else if (labels.includes('Skill')) {
              skills.push(node);
            } else if (labels.includes('CareerPath') || labels.includes('Career')) {
              career_paths.push(node);
            } else if (labels.includes('Topic')) {
              topics.push(node);
            } else if (labels.includes('Tool')) {
              tools.push(node);
            }
          });
          
          // Extract prerequisite relationships
          const prerequisites = allRelationships.filter((rel: any) => {
            const relType = rel.type || '';
            return relType === 'IS_PREREQUISITE_FOR' || 
                   relType === 'REQUIRES' || 
                   relType === 'IS_PREREQUISITE' ||
                   relType === 'HAS_PREREQUISITE';
          });
          
          data = {
            courses,
            majors,
            skills,
            career_paths,
            topics,
            tools,
            prerequisites,
            prerequisite_rels: prerequisites,
            all_relationships: allRelationships,
          };
          
          console.log('Parsed Path format data counts:', {
            courses: courses.length,
            majors: majors.length,
            skills: skills.length,
            career_paths: career_paths.length,
            topics: topics.length,
            tools: tools.length,
            prerequisites: prerequisites.length,
            total_nodes: allNodes.size,
            total_relationships: allRelationships.length,
          });
        } else {
          // Original format handling
          data = {
            courses: items.filter((i: any) => {
              const props = i.properties || i.data?.properties || i;
              const labels = i.labels || i.label || (Array.isArray(i.label) ? i.label : [i.label]).filter(Boolean);
              return props.code || props.course_code || 
                     labels.includes('Course') || labels.includes('course') ||
                     i.type === 'Course' ||
                     (props.credits && props.code) ||
                     (props.year_level && props.code);
            }),
            majors: items.filter((i: any) => {
              const props = i.properties || i.data?.properties || i;
              const labels = i.labels || i.label || [];
              return props.total_credits || 
                     labels.includes('Major') || labels.includes('major') ||
                     i.type === 'Major' ||
                     props.duration_years;
            }),
            skills: items.filter((i: any) => {
              const labels = i.labels || i.label || [];
              return labels.includes('Skill') || labels.includes('skill') || i.type === 'Skill';
            }),
            career_paths: items.filter((i: any) => {
              const labels = i.labels || i.label || [];
              return labels.includes('CareerPath') || labels.includes('career_path') ||
                     labels.includes('Career') || i.type === 'CareerPath';
            }),
            prerequisites: items.filter((i: any) => {
              const props = i.properties || i.data?.properties || i;
              return (props.from_code && props.to_code) ||
                     (props.from && props.to) ||
                     (props.source && props.target) ||
                     (props.course_code && props.prerequisite_code) ||
                     (i.type === 'IS_PREREQUISITE_FOR' || i.type === 'REQUIRES');
            }),
            edges: items.filter((i: any) => {
              const props = i.properties || i.data?.properties || i;
              const relType = i.type || props.type || i.rel_type;
              return (props.from || props.source || props.from_code) &&
                     (props.to || props.target || props.to_code) &&
                     (relType === 'IS_PREREQUISITE_FOR' || relType === 'REQUIRES' || relType === 'IS_PREREQUISITE');
            }),
            nodes: hasNeo4jStructure ? items : undefined,
          };
          
          console.log('Parsed data counts:', {
            courses: data.courses?.length || 0,
            majors: data.majors?.length || 0,
            skills: data.skills?.length || 0,
            career_paths: data.career_paths?.length || 0,
            prerequisites: data.prerequisites?.length || 0,
            edges: data.edges?.length || 0,
            nodes: data.nodes?.length || 0,
          });
        }
      } else {
        // Not an array - check if it has specific keys
        console.log('Checking object structure...');
        
        // Handle Neo4j complete export format where nodes is an object grouped by label
        if (data.nodes && typeof data.nodes === 'object' && !Array.isArray(data.nodes)) {
          console.log('Detected Neo4j grouped export format');
          const nodesObj = data.nodes;
          
          // Extract courses from nodes.Course
          if (nodesObj.Course && Array.isArray(nodesObj.Course)) {
            data.courses = nodesObj.Course;
            console.log('Found courses:', data.courses.length);
          }
          
          // Extract majors from nodes.Major
          if (nodesObj.Major && Array.isArray(nodesObj.Major)) {
            data.majors = nodesObj.Major;
            console.log('Found majors:', data.majors.length);
          }
          
          // Extract skills from nodes.Skill
          if (nodesObj.Skill && Array.isArray(nodesObj.Skill)) {
            data.skills = nodesObj.Skill;
            console.log('Found skills:', data.skills.length);
          }
          
          // Extract career paths from nodes.CareerPath
          if (nodesObj.CareerPath && Array.isArray(nodesObj.CareerPath)) {
            data.career_paths = nodesObj.CareerPath;
            console.log('Found career_paths:', data.career_paths.length);
          }
          
          // Extract topics from nodes.Topic
          if (nodesObj.Topic && Array.isArray(nodesObj.Topic)) {
            data.topics = nodesObj.Topic;
            console.log('Found topics:', data.topics.length);
          }
          
          // Extract tools from nodes.Tool
          if (nodesObj.Tool && Array.isArray(nodesObj.Tool)) {
            data.tools = nodesObj.Tool;
            console.log('Found tools:', data.tools.length);
          }
        }
        
        // Handle relationships array
        if (data.relationships && Array.isArray(data.relationships)) {
          const getRelType = (r: any) => (r?.type || r?.rel_type || r?.relationship_type || r?.label || r?.kind || '').toString();

          // Filter prerequisite relationships
          data.prerequisite_rels = data.relationships.filter((r: any) => {
            const t = getRelType(r);
            return t === 'IS_PREREQUISITE_FOR' || t === 'REQUIRES' || t === 'IS_PREREQUISITE';
          });
          console.log('Found prerequisite relationships:', data.prerequisite_rels.length);

          // Store all relationships for reference
          data.all_relationships = data.relationships;
        }
        
        if (data.courses) console.log('Total courses to sync:', data.courses.length);
      }

      // 1. Sync Majors
      if (data.majors && Array.isArray(data.majors) && data.majors.length > 0) {
        for (const major of data.majors) {
          const props = major.properties || major;
          const neo4jId = major.identity !== undefined ? parseInt(major.identity.toString(), 10) : 
                          (major.id ? parseInt(major.id.toString(), 10) : 
                          (props?.neo4j_id ? parseInt(props.neo4j_id.toString(), 10) : null));
          
          const { error } = await supabase.from('majors').upsert({
            name: props.name || props.name_ar || `Major ${props.id}`,
            name_en: props.name_en || props.name,
            description: props.description,
            total_credits: props.total_credits,
            duration_years: props.duration_years || 4,
            neo4j_id: neo4jId,
          }, { onConflict: 'name' });

          if (!error) stats.majors.inserted++;
          else errors.push(`Major: ${error.message}`);
          setUploadProgress(prev => Math.min(prev + 5, 90));
        }
      }

      // 2. Sync Skills
      if (data.skills && Array.isArray(data.skills) && data.skills.length > 0) {
        for (const skill of data.skills) {
          const props = skill.properties || skill;
          const neo4jId = skill.identity !== undefined ? parseInt(skill.identity.toString(), 10) : 
                          (skill.id ? parseInt(skill.id.toString(), 10) : 
                          (props?.neo4j_id ? parseInt(props.neo4j_id.toString(), 10) : null));
          
          const { error } = await supabase.from('skills').upsert({
            name: props.name,
            name_ar: props.name_ar,
            description: props.description,
            category: props.category,
            neo4j_id: neo4jId,
          }, { onConflict: 'name' });

          if (!error) stats.skills.inserted++;
          else errors.push(`Skill: ${error.message}`);
        }
      }

      // 2.5 Sync Topics (if provided by export)
      if ((data as any).topics && Array.isArray((data as any).topics) && (data as any).topics.length > 0) {
        for (const topic of (data as any).topics) {
          const props = topic.properties || topic;
          const neo4jId = topic.identity !== undefined ? parseInt(topic.identity.toString(), 10) : 
                          (topic.id ? parseInt(topic.id.toString(), 10) : 
                          (props?.neo4j_id ? parseInt(props.neo4j_id.toString(), 10) : null));
          
          const { error } = await supabase.from('topics').upsert({
            name: props.name || props.title || `Topic ${topic.id}`,
            name_ar: props.name_ar || props.title_ar || null,
            description: props.description || null,
            neo4j_id: neo4jId,
          }, { onConflict: 'name' });
          if (error) errors.push(`Topic: ${error.message}`);
        }
      }

      // 2.6 Sync Tools (if provided by export)
      if ((data as any).tools && Array.isArray((data as any).tools) && (data as any).tools.length > 0) {
        for (const tool of (data as any).tools) {
          const props = tool.properties || tool;
          const neo4jId = tool.identity !== undefined ? parseInt(tool.identity.toString(), 10) : 
                          (tool.id ? parseInt(tool.id.toString(), 10) : 
                          (props?.neo4j_id ? parseInt(props.neo4j_id.toString(), 10) : null));
          
          const { error } = await supabase.from('tools').upsert({
            name: props.name || props.title || `Tool ${tool.id}`,
            name_ar: props.name_ar || props.title_ar || null,
            description: props.description || null,
            category: props.category || null,
            url: props.url || null,
            neo4j_id: neo4jId,
          }, { onConflict: 'name' });
          if (error) errors.push(`Tool: ${error.message}`);
        }
      }

      // 3. Sync Career Paths
      if (data.career_paths && Array.isArray(data.career_paths) && data.career_paths.length > 0) {
        for (const cp of data.career_paths) {
          const props = cp.properties || cp;
          const neo4jId = cp.identity !== undefined ? parseInt(cp.identity.toString(), 10) : 
                          (cp.id ? parseInt(cp.id.toString(), 10) : 
                          (props?.neo4j_id ? parseInt(props.neo4j_id.toString(), 10) : null));
          
          const { error } = await supabase.from('career_paths').upsert({
            name: props.name,
            name_ar: props.name_ar || props.name,
            description: props.description,
            neo4j_id: neo4jId,
          }, { onConflict: 'name' });

          if (!error) stats.career_paths.inserted++;
          else errors.push(`CareerPath: ${error.message}`);
        }
      }

      // 4. Sync Courses
      if (data.courses && Array.isArray(data.courses) && data.courses.length > 0) {
        const totalCourses = data.courses.length;
        for (let i = 0; i < data.courses.length; i++) {
          const course = data.courses[i];
          let props = course.properties || course;
          if (course.data && course.data.properties) {
            props = course.data.properties;
          }
          
          // Extract neo4j_id from various formats
          let neo4jId: number | null = null;
          if (course.identity !== undefined) {
            neo4jId = parseInt(course.identity.toString(), 10);
          } else if (course.id !== undefined) {
            neo4jId = parseInt(course.id.toString(), 10);
          } else if (props.neo4j_id !== undefined) {
            neo4jId = parseInt(props.neo4j_id.toString(), 10);
          } else if (props.id !== undefined && typeof props.id === 'number') {
            neo4jId = props.id;
          }
          
          const courseData: any = {
            code: props.code || props.course_code || props.id,
            name: props.name || props.name_en || props.title,
            name_ar: props.name_ar || props.name_arabic || props.title_ar,
            description: (props.description && props.description.trim?.() ? props.description : null) || props.description_en || props.desc,
            description_ar: props.description_ar || props.desc_ar,
            credits: parseInt(props.credits) || parseInt(props.credit_hours) || parseInt(props.hours) || 3,
            year_level: parseInt(props.year_level) || parseInt(props.year) || parseInt(props.level) || 1,
            semester: props.semester ? parseInt(props.semester) : null,
            department: props.department || props.dept || props.faculty || 'CS',
            hours_theory: props.hours_theory ? parseInt(props.hours_theory) : (props.theory_hours ? parseInt(props.theory_hours) : null),
            hours_lab: props.hours_lab ? parseInt(props.hours_lab) : (props.lab_hours ? parseInt(props.lab_hours) : null),
            objectives_en: props.objectives || props.objectives_en || props.learning_objectives,
            objectives_ar: props.objectives_ar || props.learning_objectives_ar,
            is_bottleneck: props.is_bottleneck === true || props.is_bottleneck === 'True' || props.is_bottleneck === 'true' || props.bottleneck === true,
            critical_path_depth: props.critical_path_depth ? parseInt(props.critical_path_depth) : (props.path_depth ? parseInt(props.path_depth) : 0),
            neo4j_id: neo4jId,
          };

          if (!courseData.code) {
            errors.push(`Course missing code: ${JSON.stringify(props).substring(0, 50)}`);
            continue;
          }
          
          const { error } = await supabase.from('courses').upsert({
            code: courseData.code,
            name: courseData.name || courseData.name_ar || `Course ${courseData.code}`,
            name_ar: courseData.name_ar || courseData.name || null,
            description: courseData.description || null,
            description_ar: courseData.description_ar || null,
            credits: courseData.credits,
            year_level: courseData.year_level,
            semester: courseData.semester?.toString() || null,
            department: courseData.department,
            hours_theory: courseData.hours_theory,
            hours_lab: courseData.hours_lab,
            objectives_en: courseData.objectives_en || null,
            objectives_ar: courseData.objectives_ar || null,
            is_bottleneck: courseData.is_bottleneck || false,
            critical_path_depth: courseData.critical_path_depth || 0,
            neo4j_id: courseData.neo4j_id,
          }, { onConflict: 'code' });

          if (!error) {
            stats.courses.inserted++;
          } else {
            errors.push(`Course ${courseData.code}: ${error.message}`);
          }
          
          // Update progress
          const progress = Math.floor(((i + 1) / totalCourses) * 70) + 10; // 10-80%
          setUploadProgress(progress);
        }
      }

      // 5. Sync Prerequisites
      if (data.prerequisites && Array.isArray(data.prerequisites) && data.prerequisites.length > 0) {
        // Get all courses to build maps
        const { data: coursesData } = await supabase.from('courses').select('id, code, neo4j_id');
        const courseCodeMap = new Map((coursesData || []).map((c: any) => [c.code, c.id]));
        const courseNeo4jMap = new Map<string, string>(); // neo4j_id -> course_id
        
        // Build neo4j_id to course_id map
        (coursesData || []).forEach((c: any) => {
          if (c.neo4j_id) {
            courseNeo4jMap.set(c.neo4j_id.toString(), c.id);
          }
        });

        for (const prereq of data.prerequisites) {
          let courseId: string | undefined;
          let prereqId: string | undefined;
          
          // Check if this is a Path format relationship (has start/end IDs)
          if (prereq.start !== undefined || prereq.end !== undefined) {
            // Path format: use neo4j_id mapping
            const startId = prereq.start?.toString();
            const endId = prereq.end?.toString();
            
            // In IS_PREREQUISITE_FOR: start is prerequisite, end is course
            // In REQUIRES: start is course, end is prerequisite
            const relType = prereq.type || '';
            if (relType === 'IS_PREREQUISITE_FOR' || relType === 'HAS_PREREQUISITE') {
              prereqId = startId ? courseNeo4jMap.get(startId) : undefined;
              courseId = endId ? courseNeo4jMap.get(endId) : undefined;
            } else {
              // Default: assume start is course, end is prerequisite
              courseId = startId ? courseNeo4jMap.get(startId) : undefined;
              prereqId = endId ? courseNeo4jMap.get(endId) : undefined;
            }
          } else {
            // Original format: use code mapping
            const props = prereq.properties || prereq;
            courseId = courseCodeMap.get(props.to_code || prereq.to_code || prereq.course_code);
            prereqId = courseCodeMap.get(props.from_code || prereq.from_code || prereq.prerequisite_code);
          }

          if (courseId && prereqId) {
            const { error } = await supabase.from('course_prerequisites').upsert({
              course_id: courseId,
              prerequisite_id: prereqId,
            }, { onConflict: 'course_id,prerequisite_id', ignoreDuplicates: true });

            if (!error) stats.prerequisites.inserted++;
          }
        }
      }

      // Handle edges array
      if (data.edges && Array.isArray(data.edges) && data.edges.length > 0) {
        const { data: coursesData } = await supabase.from('courses').select('id, code');
        const courseMap = new Map((coursesData || []).map((c: any) => [c.code, c.id]));

        for (const edge of data.edges) {
          const props = edge.properties || edge;
          if (edge.type === 'IS_PREREQUISITE_FOR' || edge.type === 'REQUIRES' || props.type === 'IS_PREREQUISITE_FOR') {
            const courseId = courseMap.get(edge.to || props.to || props.target || edge.to_code);
            const prereqId = courseMap.get(edge.from || props.from || props.source || edge.from_code);

            if (courseId && prereqId) {
              const { error } = await supabase.from('course_prerequisites').upsert({
                course_id: courseId,
                prerequisite_id: prereqId,
              }, { onConflict: 'course_id,prerequisite_id', ignoreDuplicates: true });

              if (!error) stats.prerequisites.inserted++;
            }
          }
        }
      }

      // Handle nodes array
      if (data.nodes && Array.isArray(data.nodes) && data.nodes.length > 0) {
        for (const node of data.nodes) {
          const label = node.label || node.labels?.[0];
          const props = node.properties || node;

          if (label === 'Course' && props.code) {
            const { error } = await supabase.from('courses').upsert({
              code: props.code,
              name: props.name || props.name_ar || `Course ${props.code}`,
              name_ar: props.name_ar,
              description: props.description,
              credits: props.credits || 3,
              year_level: props.year_level || 1,
              department: props.department || 'CS',
            }, { onConflict: 'code' });

            if (!error) stats.courses.inserted++;
          }
        }
      }

      // Handle Neo4j relationships format (from complete export)
      if (data.prerequisite_rels && Array.isArray(data.prerequisite_rels) && data.prerequisite_rels.length > 0) {
        console.log('Processing prerequisite relationships:', data.prerequisite_rels.length);

        const getRelType = (r: any) => (r?.type || r?.rel_type || r?.relationship_type || r?.label || r?.kind || '').toString();
        const getNodeId = (r: any, which: 'start' | 'end'): string | undefined => {
          // Path format: start/end are direct IDs
          if (which === 'start' && r.start !== undefined) {
            return r.start.toString();
          }
          if (which === 'end' && r.end !== undefined) {
            return r.end.toString();
          }
          
          const directKeys = which === 'start'
            ? ['start_node_id', 'startNodeId', 'start_id', 'from_id', 'fromId', 'source_id', 'sourceId', 'from', 'source']
            : ['end_node_id', 'endNodeId', 'end_id', 'to_id', 'toId', 'target_id', 'targetId', 'to', 'target'];

          for (const k of directKeys) {
            const v = (r as any)?.[k];
            if (v !== undefined && v !== null && `${v}`.trim() !== '') return `${v}`;
          }

          const nodeObj = which === 'start' ? r?.start_node : r?.end_node;
          const objKeys = ['id', 'node_id', 'neo4j_id', 'identity'];
          for (const k of objKeys) {
            const v = nodeObj?.[k];
            if (v !== undefined && v !== null && `${v}`.trim() !== '') return `${v}`;
          }

          return undefined;
        };
        
        // Get all courses to build maps by code and neo4j_id
        const { data: coursesData } = await supabase.from('courses').select('id, code, neo4j_id');
        const courseCodeMap = new Map((coursesData || []).map((c: any) => [c.code, c.id]));
        const courseNeo4jMap = new Map<string, string>(); // neo4j_id -> course_id
        
        // Build neo4j_id to course_id map
        (coursesData || []).forEach((c: any) => {
          if (c.neo4j_id) {
            courseNeo4jMap.set(c.neo4j_id.toString(), c.id);
          }
        });
        
        // Build a map from neo4j node id to course code (from the courses we just synced)
        const neo4jIdToCode = new Map<string, string>();
        if (data.courses) {
          for (const course of data.courses) {
            const props = course.properties || course;
            // Try multiple ways to get neo4j_id
            const neo4jId = course.identity?.toString() || course.id?.toString() || props.neo4j_id?.toString();
            if (neo4jId && props.code) {
              neo4jIdToCode.set(neo4jId, props.code);
            }
          }
        }
        console.log('Neo4j ID to Code map size:', neo4jIdToCode.size);
        console.log('Neo4j ID to Course ID map size:', courseNeo4jMap.size);
        
        let prereqProcessed = 0;
        let missingId = 0;
        for (const rel of data.prerequisite_rels) {
          const relType = getRelType(rel);
          const startId = getNodeId(rel, 'start');
          const endId = getNodeId(rel, 'end');

          // Try to get course IDs directly from neo4j_id mapping first
          let startCourseId: string | undefined = startId ? courseNeo4jMap.get(startId) : undefined;
          let endCourseId: string | undefined = endId ? courseNeo4jMap.get(endId) : undefined;
          
          // Fallback: use code mapping
          let startCode: string | undefined =
            rel?.start_node?.properties?.code ||
            (startId ? neo4jIdToCode.get(startId) : undefined) ||
            rel?.from_code ||
            rel?.properties?.from_code;

          let endCode: string | undefined =
            rel?.end_node?.properties?.code ||
            (endId ? neo4jIdToCode.get(endId) : undefined) ||
            rel?.to_code ||
            rel?.properties?.to_code;

          if (!startCode || !endCode) {
            // Some exports only provide IDs; log a couple of samples
            missingId++;
            if (missingId <= 3) {
              console.log('Prereq rel missing codes sample:', { relType, startId, endId, rel });
            }
          }

          // Determine direction
          let prereqId: string | undefined;
          let courseId: string | undefined;
          
          if (relType === 'REQUIRES') {
            // REQUIRES: start is course, end is prerequisite
            courseId = startCourseId || (startCode ? courseCodeMap.get(startCode) : undefined);
            prereqId = endCourseId || (endCode ? courseCodeMap.get(endCode) : undefined);
          } else {
            // IS_PREREQUISITE_FOR / HAS_PREREQUISITE / default: start is prerequisite, end is course
            prereqId = startCourseId || (startCode ? courseCodeMap.get(startCode) : undefined);
            courseId = endCourseId || (endCode ? courseCodeMap.get(endCode) : undefined);
          }

          // Fallback: swap if mapping didn't work (direction could be reversed)
          if (!courseId || !prereqId) {
            const swappedPrereqId = endCourseId || (endCode ? courseCodeMap.get(endCode) : undefined);
            const swappedCourseId = startCourseId || (startCode ? courseCodeMap.get(startCode) : undefined);
            courseId = courseId || swappedCourseId;
            prereqId = prereqId || swappedPrereqId;
          }

          const finalCourseId = courseId;
          const finalPrereqId = prereqId;

          if (finalCourseId && finalPrereqId && finalCourseId !== finalPrereqId) {
            const { error } = await supabase.from('course_prerequisites').upsert({
              course_id: finalCourseId,
              prerequisite_id: finalPrereqId,
            }, { onConflict: 'course_id,prerequisite_id', ignoreDuplicates: true });

            if (!error) {
              stats.prerequisites.inserted++;
              prereqProcessed++;
            }
          }
        }
        console.log('Prerequisites processed:', prereqProcessed, 'missingCodeOrId:', missingId);
        
        // If no prerequisites were processed from export (empty relationships), try fetching from Neo4j directly
        if (prereqProcessed === 0 && missingId > 0) {
          console.log('Relationships in export are empty. Attempting to fetch prerequisites directly from Neo4j...');
          try {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.access_token) {
      const response = await fetch(
                `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/neo4j-query`,
        {
          method: 'POST',
          headers: {
                    'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
                  body: JSON.stringify({
                    operation: 'get_prerequisites',
                  }),
                }
              );

              if (response.ok) {
                const neo4jData = await response.json();
                if (neo4jData.data && Array.isArray(neo4jData.data)) {
                  console.log('Fetched prerequisites from Neo4j:', neo4jData.data.length);
                  const { data: coursesData } = await supabase.from('courses').select('id, code');
                  const courseCodeMap = new Map((coursesData || []).map((c: any) => [c.code, c.id]));

                  for (const prereq of neo4jData.data) {
                    const courseCode = prereq.course_code || prereq.to_code;
                    const prereqCode = prereq.prerequisite_code || prereq.from_code;
                    
                    if (courseCode && prereqCode) {
                      const courseId = courseCodeMap.get(courseCode);
                      const prereqId = courseCodeMap.get(prereqCode);
                      
                      if (courseId && prereqId && courseId !== prereqId) {
                        const { error } = await supabase.from('course_prerequisites').upsert({
                          course_id: courseId,
                          prerequisite_id: prereqId,
                        }, { onConflict: 'course_id,prerequisite_id', ignoreDuplicates: true });

                        if (!error) {
                          stats.prerequisites.inserted++;
                          prereqProcessed++;
                        }
                      }
                    }
                  }
                  console.log('Prerequisites synced from Neo4j:', prereqProcessed);
                }
              } else {
                const errorText = await response.text();
                console.warn('Neo4j query failed:', response.status, errorText);
                // Don't add to errors - just log it, as this is a fallback attempt
                console.log('Note: Could not fetch prerequisites from Neo4j. Export file relationships are empty.');
              }
            }
          } catch (neo4jError: any) {
            console.warn('Failed to fetch prerequisites from Neo4j:', neo4jError);
            // Don't add to errors - just log it, as this is a fallback attempt
            console.log('Note: Could not connect to Neo4j. Export file relationships are empty.');
          }
          
          // Add a warning message about incomplete export
          if (prereqProcessed === 0) {
            errors.push(isRTL 
              ? `⚠️ ملف Export غير مكتمل: العلاقات (170 متطلب) فارغة بدون معلومات العقد. يرجى إعادة تصدير الملف من Neo4j مع تضمين معلومات العقد في العلاقات (start_node/end_node مع id أو properties).`
              : `⚠️ Export file incomplete: Relationships (170 prerequisites) are empty without node information. Please re-export from Neo4j with node information in relationships (start_node/end_node with id or properties).`
            );
          }
        } else if (prereqProcessed === 0 && missingId === 0) {
          // No prerequisite relationships found at all
          console.log('No prerequisite relationships found in export file');
        }
        
        setUploadProgress(95);
      }

      // Handle other relationships if present (topics/tools/skills/majors/career_paths/related courses)
      if (data.all_relationships && Array.isArray(data.all_relationships) && data.all_relationships.length > 0) {
        const rels: any[] = data.all_relationships;
        const getRelType = (r: any) => (r?.type || r?.rel_type || r?.relationship_type || r?.label || r?.kind || '').toString();
        const getNodeId = (r: any, which: 'start' | 'end'): string | undefined => {
          const directKeys = which === 'start'
            ? ['start_node_id', 'startNodeId', 'start_id', 'from_id', 'fromId', 'source_id', 'sourceId', 'start', 'from', 'source']
            : ['end_node_id', 'endNodeId', 'end_id', 'to_id', 'toId', 'target_id', 'targetId', 'end', 'to', 'target'];
          for (const k of directKeys) {
            const v = (r as any)?.[k];
            if (v !== undefined && v !== null && `${v}`.trim() !== '') return `${v}`;
          }
          const nodeObj = which === 'start' ? r?.start_node : r?.end_node;
          const objKeys = ['id', 'node_id', 'neo4j_id', 'identity'];
          for (const k of objKeys) {
            const v = nodeObj?.[k];
            if (v !== undefined && v !== null && `${v}`.trim() !== '') return `${v}`;
          }
          return undefined;
        };

        // Build Supabase ID maps by neo4j_id (best effort)
        const [
          { data: coursesRows },
          { data: topicsRows },
          { data: toolsRows },
          { data: skillsRows },
          { data: majorsRows },
          { data: careerRows },
        ] = await Promise.all([
          supabase.from('courses').select('id, neo4j_id').not('neo4j_id', 'is', null),
          supabase.from('topics').select('id, neo4j_id').not('neo4j_id', 'is', null),
          supabase.from('tools').select('id, neo4j_id').not('neo4j_id', 'is', null),
          supabase.from('skills').select('id, neo4j_id').not('neo4j_id', 'is', null),
          supabase.from('majors').select('id, neo4j_id').not('neo4j_id', 'is', null),
          supabase.from('career_paths').select('id, neo4j_id').not('neo4j_id', 'is', null),
        ]);

        const mapByNeo4j = (rows: any[] | null | undefined) =>
          new Map<number, string>((rows || []).map((r: any) => [Number(r.neo4j_id), r.id]));

        const courseIdByNeo4j = mapByNeo4j(coursesRows as any);
        const topicIdByNeo4j = mapByNeo4j(topicsRows as any);
        const toolIdByNeo4j = mapByNeo4j(toolsRows as any);
        const skillIdByNeo4j = mapByNeo4j(skillsRows as any);
        const majorIdByNeo4j = mapByNeo4j(majorsRows as any);
        const careerIdByNeo4j = mapByNeo4j(careerRows as any);

        let topicsLinked = 0;
        let toolsLinked = 0;
        let skillsLinked = 0;
        let majorsLinked = 0;
        let careersLinked = 0;
        let relatedLinked = 0;

        for (const rel of rels) {
          const t = getRelType(rel);
          const startId = getNodeId(rel, 'start');
          const endId = getNodeId(rel, 'end');
          if (!startId || !endId) continue;

          const s = parseInt(startId, 10);
          const e = parseInt(endId, 10);
          if (Number.isNaN(s) || Number.isNaN(e)) continue;

          if (t === 'COVERS_TOPIC') {
            const courseId = courseIdByNeo4j.get(s) || courseIdByNeo4j.get(e);
            const topicId = topicIdByNeo4j.get(e) || topicIdByNeo4j.get(s);
            if (courseId && topicId) {
              const { error } = await supabase.from('course_topics').upsert(
                { course_id: courseId, topic_id: topicId },
                { onConflict: 'course_id,topic_id', ignoreDuplicates: true }
              );
              if (!error) topicsLinked++;
            }
          } else if (t === 'TEACHES_TOOL') {
            const courseId = courseIdByNeo4j.get(s) || courseIdByNeo4j.get(e);
            const toolId = toolIdByNeo4j.get(e) || toolIdByNeo4j.get(s);
            if (courseId && toolId) {
              const { error } = await supabase.from('course_tools').upsert(
                { course_id: courseId, tool_id: toolId },
                { onConflict: 'course_id,tool_id', ignoreDuplicates: true }
              );
              if (!error) toolsLinked++;
            }
          } else if (t === 'TEACHES_SKILL') {
            const courseId = courseIdByNeo4j.get(s) || courseIdByNeo4j.get(e);
            const skillId = skillIdByNeo4j.get(e) || skillIdByNeo4j.get(s);
            if (courseId && skillId) {
              const { error } = await supabase.from('course_skills').upsert(
                { course_id: courseId, skill_id: skillId },
                { onConflict: 'course_id,skill_id', ignoreDuplicates: true }
              );
              if (!error) skillsLinked++;
            }
          } else if (t === 'BELONGS_TO') {
            const courseId = courseIdByNeo4j.get(s) || courseIdByNeo4j.get(e);
            const majorId = majorIdByNeo4j.get(e) || majorIdByNeo4j.get(s);
            if (courseId && majorId) {
              const { error } = await supabase.from('course_majors').upsert(
                { course_id: courseId, major_id: majorId, is_required: true },
                { onConflict: 'course_id,major_id', ignoreDuplicates: true }
              );
              if (!error) majorsLinked++;
            }
          } else if (t === 'LEADS_TO_CAREER') {
            const courseId = courseIdByNeo4j.get(s) || courseIdByNeo4j.get(e);
            const careerId = careerIdByNeo4j.get(e) || careerIdByNeo4j.get(s);
            if (courseId && careerId) {
              const { error } = await supabase.from('course_career_paths').upsert(
                { course_id: courseId, career_path_id: careerId, importance: null },
                { onConflict: 'course_id,career_path_id', ignoreDuplicates: true }
              );
              if (!error) careersLinked++;
            }
          } else if (t === 'RELATED_TO') {
            const courseA = courseIdByNeo4j.get(s);
            const courseB = courseIdByNeo4j.get(e);
            if (courseA && courseB && courseA !== courseB) {
              const { error } = await supabase.from('course_relations').upsert(
                { course_id: courseA, related_course_id: courseB, relation_type: 'RELATED_TO' },
                { onConflict: 'course_id,related_course_id', ignoreDuplicates: true }
              );
              if (!error) relatedLinked++;
            }
          }
        }

        console.log('Linked relationships:', {
          topicsLinked,
          toolsLinked,
          skillsLinked,
          majorsLinked,
          careersLinked,
          relatedLinked,
        });
      }

      return { success: errors.length === 0, stats, errors };
    } catch (e: any) {
      console.error('Local sync error:', e);
      return { 
        success: false, 
        stats, 
        errors: [...errors, e instanceof Error ? e.message : 'Sync failed'] 
      };
    }
  };

  // Handle file upload with backup and clear (using existing local processing)
  const handleFileUpload = async (files?: File[], options?: { skipBackup?: boolean; skipClear?: boolean }) => {
    const filesToUpload = files || selectedFiles;
    
    if (filesToUpload.length === 0) {
      toast.error(isRTL ? 'الرجاء اختيار ملفات أولاً' : 'Please select files first');
      return;
    }

    // Check admin permissions
    if (!isAdmin) {
      toast.error(isRTL ? 'يجب أن تكون مديراً لرفع الملفات' : 'Admin access required to upload files');
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);
    setSyncResult(null);

    try {
      const jsonFiles = filesToUpload.filter(f => f.name.endsWith('.json'));
      const mdFiles = filesToUpload.filter(f => f.name.endsWith('.md'));
      
      if (jsonFiles.length === 0) {
        throw new Error(isRTL ? 'الرجاء اختيار ملف JSON على الأقل' : 'Please select at least one JSON file');
      }

      // Step 1: Create backup
      let backupCreated = false;
      if (!options?.skipBackup) {
        try {
          setUploadProgress(5);
          toast.info(isRTL ? '📦 جاري إنشاء نسخة احتياطية...' : '📦 Creating backup...');
          
          // Backup only courses and majors (not student_academic_records - that's separate student data)
          const [courses, majors] = await Promise.all([
            supabase.from('courses').select('*'),
            supabase.from('majors').select('*'),
          ]);

          const backupData = {
            timestamp: new Date().toISOString(),
            courses: courses.data || [],
            majors: majors.data || [],
            // NOTE: student_academic_records is NOT backed up here - it's separate student data
          };

          // Download backup as JSON file
          const backupBlob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
          const backupUrl = URL.createObjectURL(backupBlob);
          const backupLink = document.createElement('a');
          backupLink.href = backupUrl;
          backupLink.download = `backup_${Date.now()}.json`;
          backupLink.click();
          URL.revokeObjectURL(backupUrl);
          
          backupCreated = true;
          toast.success(isRTL ? '✅ تم إنشاء النسخة الاحتياطية' : '✅ Backup created');
        } catch (error: any) {
          console.error('Backup error:', error);
          toast.warning(isRTL ? '⚠️ فشل إنشاء النسخة الاحتياطية' : '⚠️ Backup failed');
        }
      }

      // Step 2: Clear database
      if (!options?.skipClear) {
        try {
          setUploadProgress(10);
          toast.info(isRTL ? '🗑️ جاري تفريغ قاعدة البيانات...' : '🗑️ Clearing database...');
          
          // Helper function to delete all records from a table
          const deleteAllFromTable = async <T extends string>(
            tableName: T,
            supabaseClient: typeof supabase
          ) => {
            // Delete in very small batches to avoid URL length issues
            const batchSize = 10; // Very small batches to avoid URL length limits
            let hasMore = true;
            let deletedCount = 0;
            
            while (hasMore) {
              // Get a batch of IDs
              const { data: records, error: selectError } = await supabaseClient
                .from(tableName as any)
                .select('id')
                .limit(batchSize);
              
              if (selectError) {
                console.error(`Error selecting from ${tableName}:`, selectError);
                break;
              }
              
              if (!records || records.length === 0) {
                hasMore = false;
                break;
              }
              
              // Delete this batch - try batch delete first, fallback to one-by-one
              const ids = records.map((r: any) => r.id);
              let deleteSuccess = false;
              
              // Try batch delete
              const { error: deleteError } = await supabaseClient
                .from(tableName as any)
                .delete()
                .in('id', ids);
              
              if (deleteError) {
                console.warn(`Batch delete failed for ${tableName}, trying one-by-one...`);
                // If batch delete fails, delete one by one
                for (const id of ids) {
                  const { error: singleError } = await supabaseClient
                    .from(tableName as any)
                    .delete()
                    .eq('id', id);
                  
                  if (singleError) {
                    console.error(`Error deleting single record from ${tableName}:`, singleError);
                  } else {
                    deletedCount++;
                  }
                }
              } else {
                deletedCount += records.length;
                deleteSuccess = true;
              }
              
              // If we got fewer records than batch size, we're done
              if (records.length < batchSize) {
                hasMore = false;
              }
            }
            
            console.log(`Deleted ${deletedCount} records from ${tableName}`);
          };
          
          // Clear in correct order (respecting foreign keys)
          // NOTE: student_academic_records is NOT deleted - it contains student academic records
          // and is separate from Neo4j course/major data
          await deleteAllFromTable('course_prerequisites', supabase);
          setUploadProgress(15);
          await deleteAllFromTable('enrollments', supabase);
          setUploadProgress(20);
          await deleteAllFromTable('courses', supabase);
          setUploadProgress(25);
          await deleteAllFromTable('majors', supabase);
          setUploadProgress(30);
          
          toast.success(isRTL ? '✅ تم تفريغ قاعدة البيانات' : '✅ Database cleared');
        } catch (error: any) {
          console.error('Clear error:', error);
          toast.warning(isRTL ? '⚠️ فشل تفريغ قاعدة البيانات' : '⚠️ Clear failed');
        }
      }

      setUploadProgress(20);

      // Step 3: Process JSON files using existing syncNeo4jDataLocally function
      let combinedStats: SyncStats = {
        courses: { inserted: 0 },
        majors: { inserted: 0 },
        skills: { inserted: 0 },
        prerequisites: { inserted: 0 },
        career_paths: { inserted: 0 },
      };
      const allErrors: string[] = [];
      const uploadedDocuments: string[] = [];

      for (let i = 0; i < jsonFiles.length; i++) {
        const file = jsonFiles[i];
        setUploadProgress(20 + Math.floor((i / jsonFiles.length) * 60)); // 20-80% for processing
        
        const fileText = await file.text();
        let jsonData;
        
        try {
          jsonData = JSON.parse(fileText);
        } catch (parseError) {
          // Try UTF-8-sig encoding
          const utf8SigText = new TextDecoder('utf-8-sig').decode(new TextEncoder().encode(fileText));
          try {
            jsonData = JSON.parse(utf8SigText);
          } catch {
            throw new Error(isRTL ? `فشل في تحليل ملف JSON: ${file.name}` : `Failed to parse JSON file: ${file.name}`);
          }
        }

        console.log(`Processing file: ${file.name}`, { keys: Object.keys(jsonData), isArray: Array.isArray(jsonData) });

        // Check if this is a content-only file (regulations or course descriptions)
        const keys = Object.keys(jsonData);
        const isContentOnlyFile = keys.length === 1 && keys[0] === 'content' && typeof jsonData.content === 'string';
        
        if (isContentOnlyFile) {
          // Extract courses from text and sync to Neo4j
          console.log('Detected content-only file, extracting courses for Neo4j sync');
          
          try {
            const extractedData = extractCoursesFromText(jsonData.content, file.name);
            console.log(`Extracted ${extractedData.courses.length} courses from ${file.name}`);
            
            if (extractedData.courses.length > 0) {
              // Convert extracted courses to Neo4j format (only courses, not relationships)
              const neo4jFormatData = {
                courses: extractedData.courses.map(course => ({
                  properties: {
                    code: course.code,
                    name: course.name_en || course.name_ar || '',
                    name_ar: course.name_ar || '',
                    name_en: course.name_en || '',
                    credits: course.credits || 3,
                    department: course.department || '',
                    year_level: course.year_level || 1,
                    hours_theory: course.hours_theory || 2,
                    hours_lab: course.hours_lab || 0,
                    description_ar: course.description_ar || '',
                  }
                })),
              };
              
              // First, sync courses to get their IDs
              const result = await syncNeo4jDataLocally(neo4jFormatData);
              
              combinedStats.courses.inserted += result.stats.courses.inserted;
              allErrors.push(...result.errors);
              
              // Then, save prerequisites directly to database using course codes
              if (extractedData.prerequisites.length > 0) {
                // Get course IDs by code
                const { data: coursesData } = await supabase
                  .from('courses')
                  .select('id, code');
                
                // Create multiple lookup maps for flexible matching
                const courseMap = new Map<string, string>(); // code -> id
                const normalizedCourseMap = new Map<string, string>(); // normalized code -> id
                
                (coursesData || []).forEach((c: any) => {
                  const code = c.code?.toString().toUpperCase().trim();
                  if (code) {
                    courseMap.set(code, c.id);
                    // Also create normalized version (remove dots, spaces, hyphens for flexible matching)
                    const normalized = code.replace(/[\.\s-]/g, '').toUpperCase();
                    normalizedCourseMap.set(normalized, c.id);
                  }
                });
                
                // Helper function to normalize course code to standard format
                const normalizeCourseCode = (code: string): string => {
                  if (!code) return '';
                  let cleanCode = code.toString().toUpperCase().trim().replace(/\s+/g, '');
                  
                  // Replace hyphens with dots
                  cleanCode = cleanCode.replace(/-/g, '.');
                  
                  // If already has dots, normalize them
                  if (cleanCode.includes('.')) {
                    cleanCode = cleanCode.replace(/\.\.+/g, '.').replace(/\.$/, '');
                    const parts = cleanCode.split('.');
                    if (parts.length >= 3) {
                      // Format: PREFIX.YEAR.NUMBER
                      const prefix = parts[0];
                      const year = parts[1];
                      const number = parts.slice(2).join('');
                      if (year && number && /^\d$/.test(year) && /^\d{2}$/.test(number)) {
                        return `${prefix}.${year}.${number}`;
                      }
                      return cleanCode;
                    } else if (parts.length === 2) {
                      // Format: PREFIX.YEARNUMBER - try to split
                      const prefix = parts[0];
                      const rest = parts[1];
                      if (rest && rest.length >= 3) {
                        const yearMatch = rest.match(/^(\d)(\d{2})$/);
                        if (yearMatch) {
                          return `${prefix}.${yearMatch[1]}.${yearMatch[2]}`;
                        }
                      }
                      return cleanCode;
                    }
                    return cleanCode;
                  } else {
                    // No dots - try to insert them
                    const prefixMatch = cleanCode.match(/^([A-Z]{2,5})(\d+)$/);
                    if (prefixMatch) {
                      const prefix = prefixMatch[1];
                      const numbers = prefixMatch[2];
                      if (numbers.length === 3) {
                        // Format: PREFIX306 -> PREFIX.3.06
                        return `${prefix}.${numbers[0]}.${numbers.slice(1)}`;
                      } else if (numbers.length === 2) {
                        // Format: PREFIX06 -> PREFIX.0.06
                        return `${prefix}.${numbers[0]}.${numbers[1]}`;
                      }
                    }
                    return cleanCode;
                  }
                };
                
                // Helper function to find course ID with flexible matching
                const findCourseId = (code: string): string | null => {
                  if (!code) return null;
                  
                  // Normalize the input code
                  const normalizedInput = normalizeCourseCode(code);
                  
                  // Try exact match first (both original and normalized)
                  const cleanCode = code.toString().toUpperCase().trim();
                  if (courseMap.has(cleanCode)) {
                    return courseMap.get(cleanCode)!;
                  }
                  if (normalizedInput && courseMap.has(normalizedInput)) {
                    return courseMap.get(normalizedInput)!;
                  }
                  
                  // Try normalized match (without dots/spaces)
                  const normalized = cleanCode.replace(/[\.\s-]/g, '').toUpperCase();
                  if (normalizedCourseMap.has(normalized)) {
                    return normalizedCourseMap.get(normalized)!;
                  }
                  
                  // Try with normalized input (without dots/spaces)
                  const normalizedInputNoDots = normalizedInput.replace(/[\.\s-]/g, '').toUpperCase();
                  if (normalizedInputNoDots && normalizedCourseMap.has(normalizedInputNoDots)) {
                    return normalizedCourseMap.get(normalizedInputNoDots)!;
                  }
                  
                  // Try partial match (in case of formatting differences)
                  for (const [storedCode, id] of courseMap.entries()) {
                    const storedNormalized = storedCode.replace(/[\.\s-]/g, '').toUpperCase();
                    if (storedNormalized === normalized || storedNormalized === normalizedInputNoDots) {
                      return id;
                    }
                    // Also try normalized stored code
                    const normalizedStored = normalizeCourseCode(storedCode);
                    const normalizedStoredNoDots = normalizedStored.replace(/[\.\s-]/g, '').toUpperCase();
                    if (normalizedStoredNoDots === normalized || normalizedStoredNoDots === normalizedInputNoDots) {
                      return id;
                    }
                  }
                  
                  return null;
                };
                
                let prereqsInserted = 0;
                const missingCourses = new Set<string>();
                
                // Helper to search database for missing courses with flexible matching
                const searchCourseInDatabase = async (code: string): Promise<string | null> => {
                  const normalizedCode = normalizeCourseCode(code);
                  const normalizedNoDots = normalizedCode.replace(/[\.\s-]/g, '').toUpperCase();
                  
                  // Try exact match with normalized code
                  const { data: exactMatch } = await supabase
                    .from('courses')
                    .select('id, code')
                    .ilike('code', normalizedCode)
                    .limit(1);
                  
                  if (exactMatch && exactMatch.length > 0) {
                    return exactMatch[0].id;
                  }
                  
                  // Try pattern matching (e.g., AIFC306, AIFC.306, AIFC.3.06)
                  const prefixMatch = normalizedNoDots.match(/^([A-Z]{2,5})(\d+)$/);
                  if (prefixMatch) {
                    const prefix = prefixMatch[1];
                    const numbers = prefixMatch[2];
                    
                    // Try different patterns
                    const patterns = [
                      `${prefix}.${numbers[0]}.${numbers.slice(1)}`, // AIFC.3.06
                      `${prefix}.${numbers}`, // AIFC.306
                      `${prefix}${numbers}`, // AIFC306
                      normalizedCode,
                    ];
                    
                    for (const pattern of patterns) {
                      const { data: patternMatch } = await supabase
                        .from('courses')
                        .select('id, code')
                        .ilike('code', `%${pattern}%`)
                        .limit(5);
                      
                      if (patternMatch && patternMatch.length > 0) {
                        // Find the best match
                        for (const course of patternMatch) {
                          const courseNormalized = normalizeCourseCode(course.code);
                          const courseNormalizedNoDots = courseNormalized.replace(/[\.\s-]/g, '').toUpperCase();
                          if (courseNormalizedNoDots === normalizedNoDots) {
                            return course.id;
                          }
                        }
                      }
                    }
                  }
                  
                  return null;
                };
                
                for (const prereq of extractedData.prerequisites) {
                  let courseId = findCourseId(prereq.to);
                  let prereqId = findCourseId(prereq.from);
                  
                  // If not found, try searching in database
                  if (!courseId) {
                    courseId = await searchCourseInDatabase(prereq.to);
                    if (courseId) {
                      // Update the map for future lookups
                      courseMap.set(normalizeCourseCode(prereq.to), courseId);
                      const normalized = normalizeCourseCode(prereq.to).replace(/[\.\s-]/g, '').toUpperCase();
                      normalizedCourseMap.set(normalized, courseId);
                    }
                  }
                  
                  if (!prereqId) {
                    prereqId = await searchCourseInDatabase(prereq.from);
                    if (prereqId) {
                      // Update the map for future lookups
                      courseMap.set(normalizeCourseCode(prereq.from), prereqId);
                      const normalized = normalizeCourseCode(prereq.from).replace(/[\.\s-]/g, '').toUpperCase();
                      normalizedCourseMap.set(normalized, prereqId);
                    }
                  }
                  
                  if (courseId && prereqId) {
                    const { error } = await supabase
                      .from('course_prerequisites')
                      .upsert({
                        course_id: courseId,
                        prerequisite_id: prereqId,
                      }, { 
                        onConflict: 'course_id,prerequisite_id',
                        ignoreDuplicates: true 
                      });
                    
                    if (!error) {
                      prereqsInserted++;
                    } else {
                      allErrors.push(`Prerequisite ${prereq.from} -> ${prereq.to}: ${error.message}`);
                    }
                  } else {
                    if (!courseId) {
                      missingCourses.add(prereq.to);
                    }
                    if (!prereqId) {
                      missingCourses.add(prereq.from);
                    }
                  }
                }
                
                // Add missing courses errors (only once per unique code)
                for (const code of missingCourses) {
                  const normalizedCode = normalizeCourseCode(code);
                  allErrors.push(`Course code not found in database: ${code} (normalized: ${normalizedCode}) - might be referenced but not extracted from this file or exists with different format`);
                }
                
                combinedStats.prerequisites.inserted += prereqsInserted;
                console.log(`Successfully synced ${result.stats.courses.inserted} courses and ${prereqsInserted} prerequisites to database`);
                if (missingCourses.size > 0) {
                  console.warn(`Warning: ${missingCourses.size} course codes referenced in prerequisites but not found:`, Array.from(missingCourses));
                }
              } else {
                console.log(`Successfully synced ${result.stats.courses.inserted} courses to database`);
              }
            } else {
              // If no courses extracted, save as document
              const { data: { session } } = await supabase.auth.getSession();
              if (!session?.access_token) {
                throw new Error(isRTL ? 'انتهت الجلسة، يرجى تسجيل الدخول مرة أخرى' : 'Session expired, please log in again');
              }

              const fileName = file.name.toLowerCase();
              const isCourseDescriptions = fileName.includes('توصيف') || fileName.includes('course') || fileName.includes('description');
              const category = isCourseDescriptions ? 'course_descriptions' : 'regulations';

              let titleAr = '';
              let titleEn = '';
              let descriptionAr = '';
              let descriptionEn = '';
              let tags: string[] = [];

              if (category === 'course_descriptions') {
                titleAr = 'توصيف المقررات - كلية هندسة الذكاء الاصطناعي';
                titleEn = 'Course Descriptions - AI Faculty';
                descriptionAr = 'توصيف مقررات الخطة الدراسية لكلية هندسة الذكاء الاصطناعي';
                descriptionEn = 'Course descriptions for the study plan of the College of Artificial Intelligence Engineering';
                tags = ['course_descriptions', 'courses', 'ai_faculty', 'academic_courses', 'syllabus'];
              } else {
                titleAr = 'اللائحة الداخلية لكلية هندسة الذكاء الاصطناعي';
                titleEn = 'College Regulations - AI Faculty';
                descriptionAr = 'اللائحة الداخلية والقواعد الأكاديمية لكلية هندسة الذكاء الاصطناعي';
                descriptionEn = 'Internal regulations and academic rules for the College of Artificial Intelligence Engineering';
                tags = ['regulations', 'college', 'ai_faculty', 'academic_rules', 'degree_requirements'];
              }

              const response = await fetch(
                `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/insert-regulations`,
                {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session.access_token}`,
                  },
                  body: JSON.stringify({
                    content: jsonData.content,
                    title_ar: titleAr,
                    title_en: titleEn,
                    description_ar: descriptionAr,
                    description_en: descriptionEn,
                    category: category,
                    tags: tags,
                  }),
                }
              );

              const responseData = await response.json();

              if (!response.ok) {
                throw new Error(responseData.error || (isRTL ? 'فشل في تحميل الملف' : 'Failed to upload file'));
              }

              uploadedDocuments.push(file.name);
            }
          } catch (regError: any) {
            console.error('Error processing content file:', regError);
            allErrors.push(`${file.name}: ${regError.message || (isRTL ? 'فشل في المعالجة' : 'Processing failed')}`);
          }
        } else {
          // Use existing syncNeo4jDataLocally function for Neo4j data
          const result = await syncNeo4jDataLocally(jsonData);
          
          combinedStats.courses.inserted += result.stats.courses.inserted;
          combinedStats.majors.inserted += result.stats.majors.inserted;
          combinedStats.skills.inserted += result.stats.skills.inserted;
          combinedStats.prerequisites.inserted += result.stats.prerequisites.inserted;
          combinedStats.career_paths.inserted += result.stats.career_paths.inserted;
          allErrors.push(...result.errors);
        }
      }

      // Markdown file note
      if (mdFiles.length > 0) {
        console.log('Markdown files selected (not used for structured sync):', mdFiles.map(f => f.name));
      }

      setUploadProgress(100);

      setSyncResult({
        success: allErrors.length === 0,
        stats: combinedStats,
        errors: allErrors,
      });
      setLastSyncTime(new Date().toISOString());

      // Show success messages
      if (uploadedDocuments.length > 0) {
        const docNames = uploadedDocuments.map((name, idx) => `${idx + 1}. ${name}`).join('\n');
        toast.success(
          isRTL
            ? `✅ تم تحميل ${uploadedDocuments.length} ملف وثائق بنجاح!\n\nالملفات:\n${docNames}\n\n⚠️ ملاحظة: هذه الوثائق لا تظهر هنا لأن هذا القسم خاص ببيانات Neo4j فقط (مقررات، تخصصات).\nيمكنك عرض الوثائق المرفوعة من صفحة "RAG Document Upload" في لوحة التحكم.`
            : `✅ Successfully uploaded ${uploadedDocuments.length} document(s)!\n\nFiles:\n${docNames}\n\n⚠️ Note: These documents don't appear here because this section is only for Neo4j data (courses, majors).\nYou can view uploaded documents from the "RAG Document Upload" page in the admin panel.`,
          { duration: 10000 }
        );
        
        // Also show a simple success message
        console.log(`✅ Documents uploaded successfully:`, uploadedDocuments);
        console.log(`📋 Location: rag_documents table in Supabase`);
        console.log(`🔍 View them from: Admin Panel > RAG Document Upload`);
      }

      if (combinedStats.courses.inserted > 0 || combinedStats.majors.inserted > 0) {
        toast.success(
          isRTL
            ? `✅ تم الاستيراد بنجاح: ${combinedStats.courses.inserted} مقرر، ${combinedStats.majors.inserted} تخصص`
            : `✅ Import successful: ${combinedStats.courses.inserted} courses, ${combinedStats.majors.inserted} majors`
        );
      }

      if (allErrors.length === 0 && uploadedDocuments.length === 0 && combinedStats.courses.inserted === 0 && combinedStats.majors.inserted === 0) {
        toast.info(isRTL ? 'ℹ️ لا توجد بيانات للاستيراد' : 'ℹ️ No data to import');
      } else if (allErrors.length > 0) {
        toast.warning(
          isRTL
            ? `⚠️ اكتمل الاستيراد مع بعض الأخطاء (${allErrors.length})`
            : `⚠️ Import completed with some errors (${allErrors.length})`
        );
      }

      if (backupCreated) {
        toast.info(isRTL ? '📦 تم تحميل النسخة الاحتياطية' : '📦 Backup downloaded');
      }

      // Clear selected files after successful upload
      setSelectedFiles([]);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      // Reload database stats to show updated counts
      await loadDbStats();
      
      // If documents were uploaded, refresh the page or show a clear message
      if (uploadedDocuments.length > 0) {
        // Show a summary in console for debugging
        console.log('📄 Uploaded documents summary:', {
          count: uploadedDocuments.length,
          files: uploadedDocuments,
          note: 'These documents are saved in rag_documents table, not in Neo4j sync stats'
        });
      }
    } catch (error: any) {
      console.error('Upload error:', error);
      const errorMessage = error?.message || error?.toString() || (isRTL ? 'فشل رفع الملفات' : 'Failed to upload files');
      toast.error(
        isRTL 
          ? `❌ فشل رفع الملفات: ${errorMessage}` 
          : `❌ Failed to upload files: ${errorMessage}`,
        { duration: 5000 }
      );
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  // Sync from Neo4j database directly
  const syncFromNeo4j = async () => {
    setIsSyncing(true);
    setSyncResult(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('Not authenticated');
      }

      const response = await supabase.functions.invoke('neo4j-query', {
        body: { operation: 'sync_to_supabase' }
      });

      if (response.error) {
        throw response.error;
      }

      const result = response.data?.results?.[0];
      if (result) {
        setSyncResult(result);
        setLastSyncTime(new Date().toISOString());

        if (result.success) {
          toast.success(
            isRTL
              ? `تمت المزامنة: ${result.stats.courses.inserted} مقرر، ${result.stats.prerequisites.inserted} متطلب`
              : `Synced: ${result.stats.courses.inserted} courses, ${result.stats.prerequisites.inserted} prerequisites`
          );
        } else {
          toast.warning(isRTL ? 'اكتملت المزامنة مع بعض الأخطاء' : 'Sync completed with some errors');
        }

        loadDbStats();
      }
    } catch (error) {
      console.error('Sync error:', error);
      toast.error(isRTL ? 'فشلت المزامنة من Neo4j' : 'Failed to sync from Neo4j');
    } finally {
      setIsSyncing(false);
    }
  };

  // Handle drag events
  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    handleFileSelect(e.dataTransfer.files);
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Network className="h-5 w-5 text-primary" />
            {isRTL ? 'مزامنة بيانات Neo4j' : 'Neo4j Data Sync'}
          </h3>
          <p className="text-sm text-muted-foreground mt-1">
            {isRTL
              ? 'رفع ملفات تصدير Neo4j JSON أو المزامنة المباشرة من قاعدة البيانات'
              : 'Upload Neo4j JSON exports or sync directly from the database'}
          </p>
        </div>

        <Button
          onClick={syncFromNeo4j}
          disabled={isSyncing}
          variant="outline"
        >
          {isSyncing ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : (
            <RefreshCw className="h-4 w-4 mr-2" />
          )}
          {isRTL ? 'مزامنة من Neo4j' : 'Sync from Neo4j'}
        </Button>
      </div>

      {/* Database Stats */}
      {dbStats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { key: 'courses', label: isRTL ? 'المقررات' : 'Courses', icon: Database },
            { key: 'majors', label: isRTL ? 'التخصصات' : 'Majors', icon: Database },
            { key: 'skills', label: isRTL ? 'المهارات' : 'Skills', icon: Database },
            { key: 'prerequisites', label: isRTL ? 'المتطلبات' : 'Prerequisites', icon: Network },
            { key: 'career_paths', label: isRTL ? 'المسارات المهنية' : 'Career Paths', icon: Database },
          ].map(({ key, label, icon: Icon }) => (
            <Card key={key} className="bg-muted/50">
              <CardContent className="pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-2xl font-bold">{dbStats[key as keyof typeof dbStats]}</p>
                    <p className="text-xs text-muted-foreground">{label}</p>
                  </div>
                  <Icon className="h-8 w-8 text-muted-foreground/50" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Upload Zone */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileJson className="h-5 w-5" />
            {isRTL ? 'رفع ملفات Neo4j JSON' : 'Upload Neo4j JSON Files'}
          </CardTitle>
          <CardDescription>
            {isRTL
              ? 'اسحب وأفلت ملفات JSON المصدّرة من Neo4j للمزامنة التلقائية'
              : 'Drag and drop Neo4j exported JSON files for automatic sync'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`
              border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-all
              ${dragActive
                ? 'border-primary bg-primary/5'
                : 'border-muted-foreground/25 hover:border-primary/50 hover:bg-muted/50'
              }
            `}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.md"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  handleFileSelect(e.target.files);
                }
              }}
            />

            <motion.div
              animate={{ scale: dragActive ? 1.05 : 1 }}
              className="flex flex-col items-center gap-4"
            >
              <div className={`p-4 rounded-full ${dragActive ? 'bg-primary/10' : 'bg-muted'}`}>
                <Upload className={`h-8 w-8 ${dragActive ? 'text-primary' : 'text-muted-foreground'}`} />
              </div>
              <div>
                <p className="font-medium">
                  {isRTL ? 'اسحب ملفات JSON أو Markdown هنا' : 'Drag JSON or Markdown files here'}
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  {isRTL ? 'أو انقر للاختيار (يدعم ملفات neo4j_complete_export)' : 'or click to select (supports neo4j_complete_export files)'}
                </p>
              </div>
            </motion.div>
          </div>

          {/* Upload Progress */}
          {isUploading && (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>{isRTL ? 'جاري الرفع والمزامنة...' : 'Uploading and syncing...'}</span>
                <span>{uploadProgress}%</span>
              </div>
              <Progress value={uploadProgress} />
            </div>
          )}
          
          {/* Show selected files if not uploading */}
          {!isUploading && selectedFiles.length > 0 && (
            <div className="mt-4 p-3 bg-muted/50 rounded-lg">
              <p className="text-sm font-medium mb-2">{isRTL ? 'الملفات المختارة:' : 'Selected Files:'}</p>
              <div className="space-y-2">
                {selectedFiles.map((file, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 bg-background rounded border border-border">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <FileJson className="h-4 w-4 text-primary shrink-0" />
                      <span className="text-sm font-medium truncate">{file.name}</span>
                      <span className="text-xs text-muted-foreground shrink-0">
                        ({(file.size / 1024 / 1024).toFixed(2)} MB)
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setSelectedFiles(prev => prev.filter((_, i) => i !== idx));
                      }}
                      className="h-6 w-6 p-0 shrink-0"
                    >
                      <XCircle className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
              <Button
                onClick={() => handleFileUpload()}
                disabled={isUploading}
                className="mt-3 w-full"
              >
                <Upload className="h-4 w-4 mr-2" />
                {isRTL ? `رفع ${selectedFiles.length} ملف ومزامنة` : `Upload ${selectedFiles.length} file(s) and sync`}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Sync Result */}
      {syncResult && (
        <Card className={syncResult.success ? 'border-green-500/50' : 'border-yellow-500/50'}>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              {syncResult.success ? (
                <CheckCircle className="h-5 w-5 text-green-500" />
              ) : (
                <AlertCircle className="h-5 w-5 text-yellow-500" />
              )}
              {isRTL ? 'نتيجة المزامنة' : 'Sync Result'}
              {lastSyncTime && (
                <Badge variant="outline" className="ml-auto">
                  {new Date(lastSyncTime).toLocaleTimeString()}
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {[
                { key: 'courses', label: isRTL ? 'المقررات' : 'Courses' },
                { key: 'majors', label: isRTL ? 'التخصصات' : 'Majors' },
                { key: 'skills', label: isRTL ? 'المهارات' : 'Skills' },
                { key: 'prerequisites', label: isRTL ? 'المتطلبات' : 'Prerequisites' },
                { key: 'career_paths', label: isRTL ? 'المسارات' : 'Careers' },
              ].map(({ key, label }) => {
                const stat = syncResult.stats[key as keyof SyncStats];
                const count = stat?.inserted || 0;
                return (
                  <div key={key} className="text-center p-3 bg-muted/50 rounded-lg">
                    <p className="text-xl font-bold text-primary">{count}</p>
                    <p className="text-xs text-muted-foreground">{label}</p>
                  </div>
                );
              })}
            </div>

            {/* Errors */}
            {syncResult.errors.length > 0 && (
              <>
                <Separator />
                <div>
                  <p className="text-sm font-medium text-yellow-600 mb-2 flex items-center gap-2">
                    <XCircle className="h-4 w-4" />
                    {isRTL ? `${syncResult.errors.length} أخطاء` : `${syncResult.errors.length} Errors`}
                  </p>
                  <ScrollArea className="h-24">
                    <ul className="text-xs text-muted-foreground space-y-1">
                      {syncResult.errors.slice(0, 10).map((err, i) => (
                        <li key={i}>• {err}</li>
                      ))}
                      {syncResult.errors.length > 10 && (
                        <li className="text-yellow-600">
                          ... {isRTL ? `و ${syncResult.errors.length - 10} أخطاء أخرى` : `and ${syncResult.errors.length - 10} more`}
                        </li>
                      )}
                    </ul>
                  </ScrollArea>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* Courses Management Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5" />
                {isRTL ? 'إدارة المقررات من Neo4j' : 'Manage Courses from Neo4j'}
              </CardTitle>
              <CardDescription>
                {isRTL
                  ? 'عرض وتعديل المقررات مباشرة من Neo4j ثم المزامنة إلى Supabase'
                  : 'View and edit courses directly from Neo4j then sync to Supabase'}
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={loadNeo4jCourses}
                disabled={isLoadingCourses}
              >
                {isLoadingCourses ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <RefreshCw className="h-4 w-4 mr-2" />
                )}
                {isRTL ? 'تحديث' : 'Refresh'}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className={`absolute ${isRTL ? 'left-3' : 'right-3'} top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground`} />
            <Input
              placeholder={isRTL ? 'ابحث عن مقرر...' : 'Search courses...'}
              value={searchCourseQuery}
              onChange={(e) => setSearchCourseQuery(e.target.value)}
              className={isRTL ? 'pl-10' : 'pr-10'}
            />
          </div>

          {/* Courses Table */}
          {isLoadingCourses ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : filteredCourses.length > 0 ? (
            <ScrollArea className="h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{isRTL ? 'الرمز' : 'Code'}</TableHead>
                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{isRTL ? 'الاسم' : 'Name'}</TableHead>
                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{isRTL ? 'القسم' : 'Department'}</TableHead>
                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{isRTL ? 'الساعات' : 'Credits'}</TableHead>
                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{isRTL ? 'السنة' : 'Year'}</TableHead>
                    <TableHead className={isRTL ? 'text-right' : 'text-left'}>{isRTL ? 'الإجراءات' : 'Actions'}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCourses.map((course) => (
                    <TableRow key={course.code}>
                      <TableCell className="font-mono font-medium">{course.code}</TableCell>
                      <TableCell className={isRTL ? 'text-right' : 'text-left'}>
                        {isRTL ? (course.name_ar || course.name) : course.name}
                      </TableCell>
                      <TableCell className={isRTL ? 'text-right' : 'text-left'}>{course.department || '-'}</TableCell>
                      <TableCell>{course.credits || '-'}</TableCell>
                      <TableCell>{course.year_level || '-'}</TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleEditCourse(course)}
                          className="gap-2"
                        >
                          <Edit className="h-4 w-4" />
                          {isRTL ? 'تعديل' : 'Edit'}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              {isRTL ? 'لا توجد مقررات' : 'No courses found'}
              <br />
              <Button
                variant="link"
                size="sm"
                onClick={loadNeo4jCourses}
                className="mt-2"
              >
                {isRTL ? 'تحميل المقررات من Neo4j' : 'Load courses from Neo4j'}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Course Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>{isRTL ? 'تعديل المقرر في Neo4j' : 'Edit Course in Neo4j'}</DialogTitle>
            <DialogDescription>
              {isRTL
                ? 'قم بتعديل بيانات المقرر في Neo4j، ثم مزامنته إلى Supabase'
                : 'Update course data in Neo4j, then sync to Supabase'}
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="flex-1 -mx-6 px-6">
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{isRTL ? 'رمز المقرر' : 'Course Code'}</Label>
                  <Input
                    value={editCourseData.code}
                    onChange={(e) => setEditCourseData(prev => ({ ...prev, code: e.target.value }))}
                    disabled
                  />
                </div>
                <div className="space-y-2">
                  <Label>{isRTL ? 'عدد الساعات' : 'Credits'}</Label>
                  <Input
                    type="number"
                    value={editCourseData.credits}
                    onChange={(e) => setEditCourseData(prev => ({ ...prev, credits: parseInt(e.target.value) || 3 }))}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>{isRTL ? 'اسم المقرر (إنجليزي)' : 'Course Name (English)'}</Label>
                <Input
                  value={editCourseData.name}
                  onChange={(e) => setEditCourseData(prev => ({ ...prev, name: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>{isRTL ? 'اسم المقرر (عربي)' : 'Course Name (Arabic)'}</Label>
                <Input
                  value={editCourseData.name_ar}
                  onChange={(e) => setEditCourseData(prev => ({ ...prev, name_ar: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>{isRTL ? 'القسم' : 'Department'}</Label>
                <Input
                  value={editCourseData.department}
                  onChange={(e) => setEditCourseData(prev => ({ ...prev, department: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{isRTL ? 'السنة' : 'Year'}</Label>
                  <Input
                    type="number"
                    min="1"
                    max="5"
                    value={editCourseData.year_level}
                    onChange={(e) => setEditCourseData(prev => ({ ...prev, year_level: parseInt(e.target.value) || 1 }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>{isRTL ? 'الفصل' : 'Semester'}</Label>
                  <Input
                    type="number"
                    min="1"
                    max="2"
                    value={editCourseData.semester}
                    onChange={(e) => setEditCourseData(prev => ({ ...prev, semester: e.target.value }))}
                    placeholder={isRTL ? 'اختياري' : 'Optional'}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{isRTL ? 'ساعات نظرية' : 'Theory Hours'}</Label>
                  <Input
                    type="number"
                    value={editCourseData.hours_theory}
                    onChange={(e) => setEditCourseData(prev => ({ ...prev, hours_theory: e.target.value }))}
                    placeholder={isRTL ? 'اختياري' : 'Optional'}
                  />
                </div>
                <div className="space-y-2">
                  <Label>{isRTL ? 'ساعات عملية' : 'Lab Hours'}</Label>
                  <Input
                    type="number"
                    value={editCourseData.hours_lab}
                    onChange={(e) => setEditCourseData(prev => ({ ...prev, hours_lab: e.target.value }))}
                    placeholder={isRTL ? 'اختياري' : 'Optional'}
                  />
                </div>
              </div>
            </div>
          </ScrollArea>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              {isRTL ? 'إلغاء' : 'Cancel'}
            </Button>
            <Button
              variant="outline"
              onClick={async () => {
                await updateCourseInNeo4j();
                // Auto sync to Supabase after update
                await syncFromNeo4j();
              }}
            >
              <RefreshCw className={`h-4 w-4 ${isRTL ? 'mr-2' : 'ml-2'}`} />
              {isRTL ? 'حفظ ومزامنة' : 'Save & Sync'}
            </Button>
            <Button onClick={updateCourseInNeo4j}>
              {isRTL ? 'حفظ' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Instructions */}
      <Card className="bg-muted/30">
        <CardContent className="pt-6">
          <h4 className="font-medium mb-3 flex items-center gap-2">
            <ArrowDownToLine className="h-4 w-4" />
            {isRTL ? 'رفع ملفات Neo4j Export' : 'Upload Neo4j Export Files'}
          </h4>
          <div className="text-sm text-muted-foreground space-y-3">
            <div className="p-3 bg-primary/5 rounded-lg border border-primary/20">
              <p className="font-semibold text-foreground mb-2">
                {isRTL ? '✅ كيفية رفع ملفاتك:' : '✅ How to upload your files:'}
              </p>
              <ol className="list-decimal list-inside space-y-2">
                <li>
              {isRTL
                    ? 'اضغط على منطقة "اسحب ملفات JSON أو Markdown هنا" أعلاه'
                    : 'Click on the "Drag JSON or Markdown files here" area above'}
                </li>
                <li>
              {isRTL
                    ? 'اختر ملف JSON (neo4j_complete_export_*.json) من المسار:'
                    : 'Select your JSON file (neo4j_complete_export_*.json) from the path:'}
                  <code className="block mt-1 p-2 bg-muted rounded text-xs font-mono">
                    C:\Projects\IntelliPath_Project\exports\neo4j\neo4j_complete_export_20251230_213800.json
                  </code>
                </li>
                <li>
              {isRTL
                    ? '(اختياري) اختر أيضاً ملف Markdown (neo4j_complete_export_*.md) لنفس المسار'
                    : '(Optional) Also select the Markdown file (neo4j_complete_export_*.md) from the same path'}
                  <code className="block mt-1 p-2 bg-muted rounded text-xs font-mono">
                    C:\Projects\IntelliPath_Project\exports\neo4j\neo4j_complete_export_20251230_213800.md
                  </code>
                </li>
                <li>
                  {isRTL
                    ? 'سيتم أخذ نسخة احتياطية تلقائية من قاعدة البيانات، ثم تفريغ الجداول، وأخيراً استيراد البيانات الجديدة'
                    : 'An automatic backup will be created, then tables will be cleared, and finally new data will be imported'}
                </li>
                <li className="text-yellow-600 dark:text-yellow-400 font-medium">
                  {isRTL
                    ? '⚠️ تحذير: سيتم حذف جميع البيانات الحالية في الجداول المستهدفة!'
                    : '⚠️ Warning: All current data in target tables will be deleted!'}
                </li>
              </ol>
            </div>
            
            <Separator className="my-4" />
            
            <div>
              <p className="font-semibold text-foreground mb-2">
                {isRTL ? '📋 الحقول المدعومة:' : '📋 Supported Fields:'}
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <p className="font-medium">{isRTL ? 'المقررات:' : 'Courses:'}</p>
                  <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                    <li>code, course_code</li>
                    <li>name, name_en, name_ar</li>
                    <li>credits, credit_hours, hours</li>
                    <li>year_level, year, level</li>
                    <li>semester, department, dept</li>
                    <li>hours_theory, theory_hours</li>
                    <li>hours_lab, lab_hours</li>
                    <li>description, objectives</li>
                  </ul>
                </div>
                <div>
                  <p className="font-medium">{isRTL ? 'العلاقات:' : 'Relationships:'}</p>
                  <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                    <li>prerequisites (from_code, to_code)</li>
                    <li>edges (from, to, type)</li>
                    <li>nodes (labels, properties)</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
