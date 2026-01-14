/**
 * RAG Document Upload Component
 * 
 * Admin interface for uploading documents to the knowledge base
 * Features:
 * - Drag & drop multi-file upload
 * - Batch upload with progress per file
 * - Real-time progress tracking
 * - Robust error handling
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Upload, FileText, Image, Archive, X, CheckCircle, XCircle,
  AlertCircle, Loader2, RefreshCw, Trash2, Eye, Database,
  FileSpreadsheet, FileImage, File, Search, Filter, Clock, Zap,
  BookOpen, GraduationCap, Pause, Play, Square, BarChart3, Target,
  Info, Calendar, Hash, Tag, FileType, Layers, ChevronLeft, ChevronRight,
  Globe, Lock, ExternalLink, FileCheck, ImageIcon, Table2, Download,
  ArrowUpDown, ArrowUp, ArrowDown, FileDown, Copy, CheckCircle2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { useLanguageStore } from '@/stores/languageStore';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { ar, enUS } from 'date-fns/locale';

interface RAGDocument {
  id: string;
  user_id: string;
  title: string;
  title_ar: string | null;
  file_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  original_name: string | null;
  description: string | null;
  description_ar: string | null;
  category: string;
  tags: string[] | null;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'partial';
  chunk_count: number | null;
  ocr_applied: boolean | null;
  has_embeddings: boolean | null;
  embedding_model: string | null;
  embedding_dimensions: number | null;
  pages_count: number | null;
  tables_extracted: number | null;
  images_extracted: number | null;
  processing_started_at: string | null;
  processing_completed_at: string | null;
  error_message: string | null;
  source_type: string | null;
  source_url: string | null;
  is_public: boolean | null;
  is_active: boolean | null;
  created_at: string;
  updated_at: string;
}

interface FileUploadState {
  file: File;
  status: 'waiting' | 'uploading' | 'processing' | 'completed' | 'failed';
  progress: number;
  chunks?: number;
  error?: string;
  documentId?: string;
  startTime?: number;
  endTime?: number;
}

interface UploadResult {
  id: string;
  file_name: string;
  status: string;
  chunks: number;
  size: number;
}

interface UploadError {
  file: string;
  error: string;
}

const CATEGORIES = [
  { value: 'general', label: 'عام', labelEn: 'General' },
  { value: 'academic_plan', label: 'خطط دراسية', labelEn: 'Academic Plans' },
  { value: 'regulations', label: 'أنظمة ولوائح', labelEn: 'Regulations' },
  { value: 'announcements', label: 'إعلانات', labelEn: 'Announcements' },
  { value: 'courses', label: 'مقررات', labelEn: 'Courses' },
  { value: 'guides', label: 'أدلة إرشادية', labelEn: 'Guides' },
  { value: 'forms', label: 'نماذج', labelEn: 'Forms' },
  { value: 'neo4j_export', label: 'بيانات الـ Graph', labelEn: 'Neo4j/Graph Data' },
  { value: 'prerequisites', label: 'متطلبات سابقة', labelEn: 'Prerequisites' },
  { value: 'decisions', label: 'قرارات جامعية', labelEn: 'University Decisions' },
  { value: 'knowledge_base', label: 'قاعدة معرفة', labelEn: 'Knowledge Base' },
];

const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

const formatDuration = (ms: number): string => {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
};

const getFileIcon = (mimeType: string, fileName?: string) => {
  if (mimeType.startsWith('image/')) return FileImage;
  if (mimeType.includes('pdf')) return FileText;
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel')) return FileSpreadsheet;
  if (mimeType.includes('zip')) return Archive;
  if (mimeType.includes('json') || fileName?.endsWith('.json')) return Database;
  if (mimeType.includes('markdown') || fileName?.endsWith('.md')) return FileText;
  return File;
};

const getStatusBadge = (status: string, isRTL: boolean) => {
  const styles = {
    pending: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
    processing: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
    completed: 'bg-green-500/10 text-green-500 border-green-500/20',
    failed: 'bg-red-500/10 text-red-500 border-red-500/20',
    partial: 'bg-orange-500/10 text-orange-500 border-orange-500/20',
  };
  const labels = {
    pending: isRTL ? 'قيد الانتظار' : 'Pending',
    processing: isRTL ? 'جاري المعالجة' : 'Processing',
    completed: isRTL ? 'مكتمل' : 'Completed',
    failed: isRTL ? 'فشل' : 'Failed',
    partial: isRTL ? 'جزئي' : 'Partial',
  };
  return (
    <Badge variant="outline" className={styles[status as keyof typeof styles]}>
      {labels[status as keyof typeof labels]}
    </Badge>
  );
};

const getUploadStatusIcon = (status: FileUploadState['status']) => {
  switch (status) {
    case 'waiting': return <Clock className="w-4 h-4 text-muted-foreground" />;
    case 'uploading': return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
    case 'processing': return <Zap className="w-4 h-4 text-amber-500 animate-pulse" />;
    case 'completed': return <CheckCircle className="w-4 h-4 text-green-500" />;
    case 'failed': return <XCircle className="w-4 h-4 text-red-500" />;
  }
};

const getUploadStatusLabel = (status: FileUploadState['status'], isRTL: boolean) => {
  const labels = {
    waiting: isRTL ? 'في الانتظار' : 'Waiting',
    uploading: isRTL ? 'جاري الرفع' : 'Uploading',
    processing: isRTL ? 'جاري المعالجة' : 'Processing',
    completed: isRTL ? 'مكتمل' : 'Completed',
    failed: isRTL ? 'فشل' : 'Failed',
  };
  return labels[status];
};

export function RAGDocumentUpload() {
  const { language, t } = useLanguageStore();
  const isRTL = language === 'ar';
  const dateLocale = isRTL ? ar : enUS;
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [fileStates, setFileStates] = useState<FileUploadState[]>([]);
  
  // Documents list
  const [documents, setDocuments] = useState<RAGDocument[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [totalDocs, setTotalDocs] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(20);
  const [selectedDocument, setSelectedDocument] = useState<RAGDocument | null>(null);
  const [isDetailDialogOpen, setIsDetailDialogOpen] = useState(false);
  
  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [fileTypeFilter, setFileTypeFilter] = useState<string>('all');
  const [embeddingsFilter, setEmbeddingsFilter] = useState<string>('all');
  const [ocrFilter, setOcrFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'created_at' | 'file_size' | 'chunk_count' | 'title'>('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  
  // Upload metadata
  const [metadata, setMetadata] = useState({
    category: 'general',
    tags: '',
    description: '',
    is_public: true,
  });

  // Stats
  const [stats, setStats] = useState<{
    total: number;
    by_status: Record<string, number>;
    by_category: Record<string, number>;
    by_type: Record<string, number>;
  } | null>(null);

  // Process all state
  const [isProcessingAll, setIsProcessingAll] = useState(false);
  const [processAllProgress, setProcessAllProgress] = useState({ processed: 0, total: 0, failed: 0 });

  // Course PDF extraction state
  const [coursePdfFiles, setCoursePdfFiles] = useState<File[]>([]);
  const [isExtractingCourse, setIsExtractingCourse] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentFileIndex, setCurrentFileIndex] = useState(0);
  const [extractionProgress, setExtractionProgress] = useState<{
    current: number;
    total: number;
    success: number;
    failed: number;
    accuracy?: string;
    model?: string;
  }>({ current: 0, total: 0, success: 0, failed: 0 });
  const [courseExtractionResults, setCourseExtractionResults] = useState<Array<{
    file: string;
    success: boolean;
    course?: any;
    error?: string;
    accuracy?: string;
    model?: string;
    match_score?: number;
  }>>([]);
  const [updateExisting, setUpdateExisting] = useState(true);

  // Upload summary
  const uploadSummary = {
    total: fileStates.length,
    waiting: fileStates.filter(f => f.status === 'waiting').length,
    uploading: fileStates.filter(f => f.status === 'uploading').length,
    processing: fileStates.filter(f => f.status === 'processing').length,
    completed: fileStates.filter(f => f.status === 'completed').length,
    failed: fileStates.filter(f => f.status === 'failed').length,
  };

  // Load documents - with fallback to direct Supabase query
  const loadDocuments = useCallback(async () => {
    setIsLoadingDocs(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setIsLoadingDocs(false);
        return;
      }

      // Try Edge Function first
      try {
        const params = new URLSearchParams({
          action: 'list',
          page: currentPage.toString(),
          page_size: '20',
        });
        
        if (statusFilter !== 'all') params.set('status', statusFilter);
        if (categoryFilter !== 'all') params.set('category', categoryFilter);
        if (searchQuery) params.set('search', searchQuery);

        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/rag-upload?${params}`,
          {
            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },
          }
        );

        if (response.ok) {
          const data = await response.json();
          if (!data.error) {
            setDocuments(data.documents || []);
            setTotalDocs(data.total || 0);
            setIsLoadingDocs(false);
            return;
          }
        }
      } catch (edgeError) {
        console.log('Edge function failed, using direct query:', edgeError);
      }

      // Fallback: Direct Supabase query (works locally)
      let query = supabase
        .from('rag_documents')
        .select('*', { count: 'exact' });

      // Apply filters
      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }
      if (categoryFilter !== 'all') {
        query = query.eq('category', categoryFilter);
      }
      if (fileTypeFilter !== 'all') {
        const fileTypePattern = fileTypeFilter === 'pdf' ? 'application/pdf' :
                               fileTypeFilter === 'image' ? 'image/%' :
                               fileTypeFilter === 'document' ? 'application/vnd.openxmlformats-officedocument%' :
                               fileTypeFilter === 'spreadsheet' ? 'application/vnd.ms-excel%' :
                               fileTypeFilter === 'presentation' ? 'application/vnd.ms-powerpoint%' :
                               fileTypeFilter;
        query = query.like('file_type', fileTypePattern);
      }
      if (embeddingsFilter === 'yes') {
        query = query.eq('has_embeddings', true);
      } else if (embeddingsFilter === 'no') {
        query = query.eq('has_embeddings', false);
      }
      if (ocrFilter === 'yes') {
        query = query.eq('ocr_applied', true);
      } else if (ocrFilter === 'no') {
        query = query.eq('ocr_applied', false);
      }
      if (searchQuery) {
        query = query.or(`title.ilike.%${searchQuery}%,title_ar.ilike.%${searchQuery}%,file_name.ilike.%${searchQuery}%,description.ilike.%${searchQuery}%,description_ar.ilike.%${searchQuery}%`);
      }

      const { data: documents, count, error } = await query
        .order(sortBy, { ascending: sortOrder === 'asc' })
        .range((currentPage - 1) * pageSize, currentPage * pageSize - 1);

      if (error) throw error;

      setDocuments(documents || []);
      setTotalDocs(count || 0);
    } catch (error) {
      console.error('Error loading documents:', error);
      toast.error(isRTL ? 'فشل تحميل المستندات' : 'Failed to load documents');
    } finally {
      setIsLoadingDocs(false);
    }
  }, [currentPage, statusFilter, categoryFilter, fileTypeFilter, embeddingsFilter, ocrFilter, searchQuery, sortBy, sortOrder, isRTL, pageSize]);

  // Load stats - with fallback to direct Supabase query
  const loadStats = useCallback(async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      // Try Edge Function first
      try {
        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/rag-upload?action=stats`,
          {
            headers: {
              Authorization: `Bearer ${session.access_token}`,
            },
          }
        );

        if (response.ok) {
          const data = await response.json();
          if (!data.error) {
            setStats(data);
            return;
          }
        }
      } catch (edgeError) {
        console.log('Edge function failed, using direct query:', edgeError);
      }

      // Fallback: Direct Supabase query (works locally)
      const { data: documents, error } = await supabase
        .from('rag_documents')
        .select('status, category, file_type');

      if (error) throw error;

      const summary = {
        total: documents?.length || 0,
        by_status: {} as Record<string, number>,
        by_category: {} as Record<string, number>,
        by_type: {} as Record<string, number>,
      };

      documents?.forEach(doc => {
        // Status
        if (doc.status) {
          summary.by_status[doc.status] = (summary.by_status[doc.status] || 0) + 1;
        }
        // Category
        if (doc.category) {
          summary.by_category[doc.category] = (summary.by_category[doc.category] || 0) + 1;
        }
        // File type
        if (doc.file_type) {
          const typeKey = doc.file_type.split('/')[1] || doc.file_type;
          summary.by_type[typeKey] = (summary.by_type[typeKey] || 0) + 1;
        }
      });

      setStats(summary);
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  }, []);

  // Load on mount and when filters change
  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  // Load stats on mount
  useEffect(() => {
    loadStats();
  }, [loadStats]);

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

  // Handle drop
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const files = Array.from(e.dataTransfer.files);
    addFiles(files);
  }, []);

  // Add files to state
  const addFiles = (files: File[]) => {
    const newFileStates: FileUploadState[] = files.map(file => ({
      file,
      status: 'waiting' as const,
      progress: 0,
    }));
    setFileStates(prev => [...prev, ...newFileStates]);
  };

  // Handle file selection
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    addFiles(files);
    // Reset input so the same file can be selected again
    e.target.value = '';
  };

  // Remove file from selection
  const removeFile = (index: number) => {
    setFileStates(prev => prev.filter((_, i) => i !== index));
  };

  // Clear all completed/failed files
  const clearCompleted = () => {
    setFileStates(prev => prev.filter(f => f.status === 'waiting' || f.status === 'uploading' || f.status === 'processing'));
  };

  // Upload a single file
  const uploadSingleFile = async (
    file: File, 
    index: number, 
    accessToken: string
  ): Promise<{ success: boolean; result?: UploadResult; error?: string }> => {
    const updateState = (updates: Partial<FileUploadState>) => {
      setFileStates(prev => prev.map((f, i) => 
        i === index ? { ...f, ...updates } : f
      ));
    };

    try {
      updateState({ status: 'uploading', progress: 10, startTime: Date.now() });

      const formData = new FormData();
      formData.append('files', file);
      formData.append('metadata', JSON.stringify({
        category: metadata.category,
        tags: metadata.tags.split(',').map(t => t.trim()).filter(Boolean),
        description: metadata.description,
        is_public: metadata.is_public,
      }));

      updateState({ progress: 30 });

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/rag-upload?action=upload`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          body: formData,
        }
      );

      updateState({ status: 'processing', progress: 60 });

      const data = await response.json();

      if (!response.ok || (data.error && !data.results)) {
        throw new Error(data.message || data.error || 'Upload failed');
      }

      if (data.errors && data.errors.length > 0) {
        throw new Error(data.errors[0].error);
      }

      const result = data.results?.[0];
      if (result) {
        updateState({ 
          status: 'completed', 
          progress: 100, 
          chunks: result.chunks,
          documentId: result.id,
          endTime: Date.now()
        });
        return { success: true, result };
      } else {
        throw new Error('No result returned');
      }

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      updateState({ 
        status: 'failed', 
        progress: 0, 
        error: errorMessage,
        endTime: Date.now()
      });
      return { success: false, error: errorMessage };
    }
  };

  // Upload all files in batches
  const handleUpload = async () => {
    const waitingFiles = fileStates.filter(f => f.status === 'waiting');
    if (waitingFiles.length === 0) {
      toast.error(isRTL ? 'لا توجد ملفات للرفع' : 'No files to upload');
      return;
    }

    setIsUploading(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('Not authenticated');
      }

      let successCount = 0;
      let failCount = 0;

      // Upload files one by one for reliability
      for (let i = 0; i < fileStates.length; i++) {
        const fileState = fileStates[i];
        if (fileState.status !== 'waiting') continue;

        const result = await uploadSingleFile(fileState.file, i, session.access_token);
        
        if (result.success) {
          successCount++;
          toast.success(
            isRTL 
              ? `✓ ${fileState.file.name} (${result.result?.chunks || 0} أجزاء)` 
              : `✓ ${fileState.file.name} (${result.result?.chunks || 0} chunks)`,
            { duration: 2000 }
          );
        } else {
          failCount++;
          toast.error(
            isRTL 
              ? `✗ ${fileState.file.name}: ${result.error}` 
              : `✗ ${fileState.file.name}: ${result.error}`,
            { duration: 3000 }
          );
        }

        // Small delay between files to avoid overwhelming the server
        await new Promise(resolve => setTimeout(resolve, 300));
      }

      // Final summary
      if (successCount > 0 || failCount > 0) {
        toast.success(
          isRTL 
            ? `اكتمل الرفع: ${successCount} نجح، ${failCount} فشل` 
            : `Upload complete: ${successCount} succeeded, ${failCount} failed`,
          { duration: 5000 }
        );
      }

      // Reload documents and stats
      loadDocuments();
      loadStats();

    } catch (error) {
      console.error('Upload error:', error);
      toast.error(isRTL ? 'فشل رفع الملفات' : 'Failed to upload files');
    } finally {
      setIsUploading(false);
    }
  };

  // Handle course file selection - support PDF, DOCX, DOC
  const handleCoursePdfSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const validFiles = files.filter(f => {
      const fileName = f.name.toLowerCase();
      const validExtensions = ['.pdf', '.docx', '.doc'];
      const validMimeTypes = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword'
      ];
      return validExtensions.some(ext => fileName.endsWith(ext)) || 
             validMimeTypes.includes(f.type);
    });
    setCoursePdfFiles(prev => [...prev, ...validFiles]);
  };

  // Remove course PDF file
  const removeCoursePdf = (index: number) => {
    setCoursePdfFiles(prev => prev.filter((_, i) => i !== index));
  };

  // Extract course information from PDF/DOCX
  const extractCourseFromPdf = async (file: File, index: number): Promise<{ success: boolean; course?: any; error?: string; accuracy?: string; model?: string; match_score?: number }> => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        throw new Error('Not authenticated');
      }

      const formData = new FormData();
      formData.append('file', file);
      formData.append('update_existing', updateExisting.toString());

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/extract-course-pdf`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok || data.error) {
        throw new Error(data.message || data.error || 'Extraction failed');
      }

      // Calculate match score based on completeness
      const course = data.course || {};
      const fields = ['code', 'name', 'name_ar', 'department', 'credits', 'objectives_ar', 'description_ar'];
      const filledFields = fields.filter(f => course[f]).length;
      const matchScore = Math.round((filledFields / fields.length) * 100);

      return { 
        success: true, 
        course: course,
        accuracy: data.extraction_accuracy || 'high',
        model: data.model || 'gpt-4o',
        match_score: matchScore
      };
    } catch (error: any) {
      console.error('Extract course error:', error);
      return { success: false, error: error.message || 'Failed to extract course' };
    }
  };

  // Process all course files with pause/resume support
  const handleExtractCourses = async () => {
    if (coursePdfFiles.length === 0) {
      toast.error(isRTL ? 'لا توجد ملفات للمقررات' : 'No course files selected');
      return;
    }

    setIsExtractingCourse(true);
    setIsPaused(false);
    setCourseExtractionResults([]);
    setCurrentFileIndex(0);
    setExtractionProgress({
      current: 0,
      total: coursePdfFiles.length,
      success: 0,
      failed: 0
    });

    try {
      const results: Array<{ file: string; success: boolean; course?: any; error?: string; accuracy?: string; model?: string; match_score?: number }> = [];

      for (let i = 0; i < coursePdfFiles.length; i++) {
        // Check for pause
        while (isPaused && isExtractingCourse) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }

        if (!isExtractingCourse) break; // Cancelled

        setCurrentFileIndex(i + 1);
        const file = coursePdfFiles[i];
        
        const result = await extractCourseFromPdf(file, i);
        
        results.push({
          file: file.name,
          ...result
        });

        // Update progress
        setExtractionProgress(prev => ({
          ...prev,
          current: i + 1,
          success: result.success ? prev.success + 1 : prev.success,
          failed: !result.success ? prev.failed + 1 : prev.failed,
          accuracy: result.accuracy || prev.accuracy,
          model: result.model || prev.model
        }));

        setCourseExtractionResults([...results]);

        if (result.success) {
          toast.success(
            isRTL 
              ? `✓ تم استخراج معلومات المقرر: ${result.course?.code || file.name} (${result.match_score}%)` 
              : `✓ Course extracted: ${result.course?.code || file.name} (${result.match_score}%)`,
            { duration: 2000 }
          );
        } else {
          toast.error(
            isRTL 
              ? `✗ فشل استخراج: ${file.name}` 
              : `✗ Failed: ${file.name}`,
            { duration: 3000 }
          );
        }

        // Small delay between files
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      // Final summary
      const successCount = results.filter(r => r.success).length;
      const failCount = results.filter(r => !r.success).length;
      const avgMatchScore = results.filter(r => r.success && r.match_score)
        .reduce((sum, r) => sum + (r.match_score || 0), 0) / successCount || 0;

      toast.success(
        isRTL 
          ? `اكتمل الاستخراج: ${successCount} نجح، ${failCount} فشل (متوسط الدقة: ${Math.round(avgMatchScore)}%)` 
          : `Extraction complete: ${successCount} succeeded, ${failCount} failed (Avg accuracy: ${Math.round(avgMatchScore)}%)`,
        { duration: 5000 }
      );

    } catch (error) {
      console.error('Extract courses error:', error);
      toast.error(isRTL ? 'فشل استخراج معلومات المقررات' : 'Failed to extract courses');
    } finally {
      setIsExtractingCourse(false);
      setIsPaused(false);
    }
  };

  // Pause/resume extraction
  const handlePauseResume = () => {
    setIsPaused(!isPaused);
    toast.info(isRTL ? (isPaused ? 'استئناف الاستخراج' : 'إيقاف الاستخراج') : (isPaused ? 'Resuming...' : 'Paused'));
  };

  // Stop extraction
  const handleStopExtraction = () => {
    setIsExtractingCourse(false);
    setIsPaused(false);
    toast.warning(isRTL ? 'تم إيقاف الاستخراج' : 'Extraction stopped');
  };

  // Delete document
  const handleDelete = async (documentId: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/rag-upload?action=delete&id=${documentId}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        }
      );

      const data = await response.json();
      if (data.error) throw new Error(data.message);

      toast.success(isRTL ? 'تم حذف المستند' : 'Document deleted');
      loadDocuments();
      loadStats();
    } catch (error) {
      console.error('Delete error:', error);
      toast.error(isRTL ? 'فشل حذف المستند' : 'Failed to delete document');
    }
  };

  // Reprocess document
  const handleReprocess = async (documentId: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/rag-upload?action=reprocess`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ document_id: documentId }),
        }
      );

      const data = await response.json();
      if (data.error) throw new Error(data.message);

      toast.success(isRTL ? 'تمت إعادة المعالجة' : 'Document reprocessed');
      loadDocuments();
    } catch (error) {
      console.error('Reprocess error:', error);
      toast.error(isRTL ? 'فشلت إعادة المعالجة' : 'Failed to reprocess');
    }
  };

  // Process all pending documents
  const handleProcessAll = async () => {
    setIsProcessingAll(true);
    setProcessAllProgress({ processed: 0, total: 0, failed: 0 });
    
    let totalProcessed = 0;
    let totalFailed = 0;
    let remaining = 1;
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setIsProcessingAll(false);
        return;
      }

      while (remaining > 0) {
        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/rag-upload?action=process-all`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${session.access_token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ batch_size: 1 }),
          }
        );

        const data = await response.json();
        
        if (data.error) {
          console.error('Process error:', data.message);
          break;
        }

        totalProcessed += data.processed || 0;
        totalFailed += data.failed || 0;
        remaining = data.remaining || 0;

        setProcessAllProgress({
          processed: totalProcessed,
          total: totalProcessed + remaining + totalFailed,
          failed: totalFailed,
        });

        if (data.results && data.results.length > 0) {
          const result = data.results[0];
          if (result.status === 'completed') {
            toast.success(
              isRTL 
                ? `✓ ${result.file_name} (${result.chunks || 0} أجزاء)` 
                : `✓ ${result.file_name} (${result.chunks || 0} chunks)`,
              { duration: 2000 }
            );
          } else if (result.status === 'failed') {
            toast.error(
              isRTL 
                ? `✗ ${result.file_name}: ${result.error}` 
                : `✗ ${result.file_name}: ${result.error}`,
              { duration: 3000 }
            );
          }
        }

        if (remaining > 0) {
          await new Promise(resolve => setTimeout(resolve, 500));
        }
      }

      if (totalProcessed > 0 || totalFailed > 0) {
        toast.success(
          isRTL 
            ? `اكتملت المعالجة: ${totalProcessed} ناجح، ${totalFailed} فشل` 
            : `Processing complete: ${totalProcessed} succeeded, ${totalFailed} failed`,
          { duration: 5000 }
        );
      } else {
        toast.info(isRTL ? 'لا توجد مستندات للمعالجة' : 'No documents to process');
      }

      loadDocuments();
      loadStats();
    } catch (error) {
      console.error('Process all error:', error);
      toast.error(isRTL ? 'فشلت معالجة المستندات' : 'Failed to process documents');
    } finally {
      setIsProcessingAll(false);
    }
  };

  const pendingCount = stats?.by_status?.pending || 0;

  // Handle view details
  const handleViewDetails = (doc: RAGDocument) => {
    setSelectedDocument(doc);
    setIsDetailDialogOpen(true);
  };

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [statusFilter, categoryFilter, fileTypeFilter, embeddingsFilter, ocrFilter, searchQuery, sortBy, sortOrder]);

  // Handle download document
  const handleDownload = async (doc: RAGDocument) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        toast.error(isRTL ? 'يجب تسجيل الدخول' : 'Please login');
        return;
      }

      const { data, error } = await supabase.storage
        .from('rag-documents')
        .download(doc.file_path);

      if (error) throw error;

      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = doc.file_name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success(isRTL ? 'تم تحميل الملف' : 'File downloaded');
    } catch (error: any) {
      console.error('Download error:', error);
      toast.error(isRTL ? 'فشل تحميل الملف' : 'Failed to download file');
    }
  };

  // Handle copy file path
  const handleCopyPath = async (path: string) => {
    try {
      await navigator.clipboard.writeText(path);
      toast.success(isRTL ? 'تم نسخ المسار' : 'Path copied to clipboard');
    } catch (error) {
      toast.error(isRTL ? 'فشل النسخ' : 'Failed to copy');
    }
  };

  // Handle export to CSV
  const handleExportCSV = () => {
    if (documents.length === 0) {
      toast.error(isRTL ? 'لا توجد بيانات للتصدير' : 'No data to export');
      return;
    }

    const headers = isRTL 
      ? ['اسم الملف', 'العنوان', 'التصنيف', 'الحالة', 'الأجزاء', 'الصفحات', 'الحجم', 'تاريخ الإنشاء']
      : ['File Name', 'Title', 'Category', 'Status', 'Chunks', 'Pages', 'Size', 'Created At'];
    
    const rows = documents.map(doc => [
      doc.file_name,
      doc.title_ar || doc.title,
      CATEGORIES.find(c => c.value === doc.category)?.[isRTL ? 'label' : 'labelEn'] || doc.category,
      doc.status,
      doc.chunk_count || 0,
      doc.pages_count || 0,
      formatFileSize(doc.file_size),
      format(new Date(doc.created_at), 'PP', { locale: dateLocale })
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const BOM = '\uFEFF';
    const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rag-documents-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast.success(isRTL ? 'تم تصدير البيانات' : 'Data exported successfully');
  };

  // Toggle sort order
  const handleSort = (field: typeof sortBy) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  const labels = {
    title: isRTL ? 'قاعدة المعرفة RAG' : 'RAG Knowledge Base',
    subtitle: isRTL ? 'رفع وإدارة مستندات قاعدة المعرفة للذكاء الاصطناعي' : 'Upload and manage AI knowledge base documents',
    uploadTab: isRTL ? 'رفع مستندات' : 'Upload Documents',
    documentsTab: isRTL ? 'المستندات' : 'Documents',
    statsTab: isRTL ? 'الإحصائيات' : 'Statistics',
    dropzone: isRTL ? 'اسحب وأفلت الملفات هنا أو انقر للاختيار' : 'Drag and drop files here or click to select',
    supportedFormats: isRTL ? 'الأنواع المدعومة: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, صور, TXT, CSV, JSON, ZIP' : 'Supported: PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, Images, TXT, CSV, JSON, ZIP',
    maxSize: isRTL ? 'الحد الأقصى: 1GB لكل ملف' : 'Max size: 1GB per file',
    category: isRTL ? 'التصنيف' : 'Category',
    tags: isRTL ? 'الوسوم (مفصولة بفواصل)' : 'Tags (comma separated)',
    description: isRTL ? 'الوصف' : 'Description',
    public: isRTL ? 'متاح للجميع' : 'Public',
    upload: isRTL ? 'رفع الملفات' : 'Upload Files',
    uploading: isRTL ? 'جاري الرفع...' : 'Uploading...',
    selectedFiles: isRTL ? 'الملفات المحددة' : 'Selected Files',
    results: isRTL ? 'نتائج الرفع' : 'Upload Results',
    search: isRTL ? 'بحث...' : 'Search...',
    filter: isRTL ? 'تصفية' : 'Filter',
    all: isRTL ? 'الكل' : 'All',
    noDocuments: isRTL ? 'لا توجد مستندات' : 'No documents',
    refresh: isRTL ? 'تحديث' : 'Refresh',
    delete: isRTL ? 'حذف' : 'Delete',
    reprocess: isRTL ? 'إعادة المعالجة' : 'Reprocess',
    confirmDelete: isRTL ? 'هل أنت متأكد من حذف هذا المستند؟' : 'Are you sure you want to delete this document?',
    chunks: isRTL ? 'أجزاء' : 'chunks',
    totalDocuments: isRTL ? 'إجمالي المستندات' : 'Total Documents',
    byStatus: isRTL ? 'حسب الحالة' : 'By Status',
    byCategory: isRTL ? 'حسب التصنيف' : 'By Category',
    byType: isRTL ? 'حسب النوع' : 'By Type',
    processAll: isRTL ? 'معالجة جميع المعلقة' : 'Process All Pending',
    processingAll: isRTL ? 'جاري المعالجة...' : 'Processing...',
    clearCompleted: isRTL ? 'مسح المكتملة' : 'Clear Completed',
    noResults: isRTL ? 'لا توجد نتائج حتى الآن' : 'No results yet',
    viewDetails: isRTL ? 'عرض التفاصيل' : 'View Details',
    documentDetails: isRTL ? 'تفاصيل المستند' : 'Document Details',
    fileName: isRTL ? 'اسم الملف' : 'File Name',
    filePath: isRTL ? 'مسار الملف' : 'File Path',
    fileSize: isRTL ? 'حجم الملف' : 'File Size',
    fileType: isRTL ? 'نوع الملف' : 'File Type',
    description: isRTL ? 'الوصف' : 'Description',
    tags: isRTL ? 'الوسوم' : 'Tags',
    processingTime: isRTL ? 'وقت المعالجة' : 'Processing Time',
    startedAt: isRTL ? 'تاريخ البدء' : 'Started At',
    completedAt: isRTL ? 'تاريخ الإكمال' : 'Completed At',
    embeddingModel: isRTL ? 'نموذج التضمين' : 'Embedding Model',
    embeddingDimensions: isRTL ? 'أبعاد التضمين' : 'Embedding Dimensions',
    pagesCount: isRTL ? 'عدد الصفحات' : 'Pages Count',
    tablesExtracted: isRTL ? 'الجداول المستخرجة' : 'Tables Extracted',
    imagesExtracted: isRTL ? 'الصور المستخرجة' : 'Images Extracted',
    sourceType: isRTL ? 'نوع المصدر' : 'Source Type',
    sourceUrl: isRTL ? 'رابط المصدر' : 'Source URL',
    isPublic: isRTL ? 'عام' : 'Public',
    isActive: isRTL ? 'نشط' : 'Active',
    createdAt: isRTL ? 'تاريخ الإنشاء' : 'Created At',
    updatedAt: isRTL ? 'آخر تحديث' : 'Updated At',
    filters: isRTL ? 'الفلاتر' : 'Filters',
    fileTypeFilter: isRTL ? 'نوع الملف' : 'File Type',
    embeddingsFilter: isRTL ? 'التضمينات' : 'Embeddings',
    ocrFilter: isRTL ? 'OCR' : 'OCR',
    yes: isRTL ? 'نعم' : 'Yes',
    no: isRTL ? 'لا' : 'No',
    showMore: isRTL ? 'عرض المزيد' : 'Show More',
    showLess: isRTL ? 'عرض أقل' : 'Show Less',
    previousPage: isRTL ? 'الصفحة السابقة' : 'Previous',
    nextPage: isRTL ? 'الصفحة التالية' : 'Next',
    page: isRTL ? 'صفحة' : 'Page',
    of: isRTL ? 'من' : 'of',
    totalResults: isRTL ? 'إجمالي النتائج' : 'Total Results',
    allFileTypes: isRTL ? 'جميع الأنواع' : 'All Types',
    pdf: isRTL ? 'PDF' : 'PDF',
    images: isRTL ? 'صور' : 'Images',
    documents: isRTL ? 'مستندات' : 'Documents',
    spreadsheets: isRTL ? 'جداول' : 'Spreadsheets',
    presentations: isRTL ? 'عروض' : 'Presentations',
    withEmbeddings: isRTL ? 'مع تضمينات' : 'With Embeddings',
    withoutEmbeddings: isRTL ? 'بدون تضمينات' : 'Without Embeddings',
    withOcr: isRTL ? 'مع OCR' : 'With OCR',
    withoutOcr: isRTL ? 'بدون OCR' : 'Without OCR',
    processing: isRTL ? 'جاري المعالجة' : 'Processing',
    partial: isRTL ? 'جزئي' : 'Partial',
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Database className="w-6 h-6 text-primary" />
            {labels.title}
          </h2>
          <p className="text-muted-foreground mt-1">{labels.subtitle}</p>
        </div>
        <div className="flex gap-2">
          {pendingCount > 0 && (
            <Button 
              onClick={handleProcessAll} 
              disabled={isProcessingAll}
              variant="default" 
              size="sm"
              className="bg-amber-600 hover:bg-amber-700"
            >
              {isProcessingAll ? (
                <>
                  <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                  {labels.processingAll}
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4 ml-2" />
                  {labels.processAll} ({pendingCount})
                </>
              )}
            </Button>
          )}
          <Button onClick={() => { loadDocuments(); loadStats(); }} variant="outline" size="sm">
            <RefreshCw className="w-4 h-4 ml-2" />
            {labels.refresh}
          </Button>
        </div>
      </div>

      {/* Processing Progress Bar */}
      {isProcessingAll && processAllProgress.total > 0 && (
        <Card className="bg-amber-500/10 border-amber-500/30">
          <CardContent className="py-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium">
                {isRTL ? 'جاري معالجة المستندات...' : 'Processing documents...'}
              </span>
              <span className="text-sm text-muted-foreground">
                {processAllProgress.processed} / {processAllProgress.total}
                {processAllProgress.failed > 0 && (
                  <span className="text-red-500 mr-2">
                    ({processAllProgress.failed} {isRTL ? 'فشل' : 'failed'})
                  </span>
                )}
              </span>
            </div>
            <Progress 
              value={(processAllProgress.processed / processAllProgress.total) * 100} 
              className="h-2"
            />
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="upload" className="space-y-4">
        <TabsList className="bg-muted/50 p-1">
          <TabsTrigger value="upload" className="flex items-center gap-2">
            <Upload className="w-4 h-4" />
            {labels.uploadTab}
          </TabsTrigger>
          <TabsTrigger value="course-pdfs" className="flex items-center gap-2">
            <BookOpen className="w-4 h-4" />
            {isRTL ? 'توصيف المقررات PDF' : 'Course PDFs'}
          </TabsTrigger>
          <TabsTrigger value="documents" className="flex items-center gap-2">
            <FileText className="w-4 h-4" />
            {labels.documentsTab}
            {stats && <Badge variant="secondary" className="ml-1">{stats.total}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="stats" className="flex items-center gap-2">
            <Database className="w-4 h-4" />
            {labels.statsTab}
          </TabsTrigger>
        </TabsList>

        {/* Course PDFs Tab */}
        <TabsContent value="course-pdfs">
          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="w-5 h-5" />
                {isRTL ? 'استخراج معلومات المقررات من PDF' : 'Extract Course Information from PDF'}
              </CardTitle>
                <CardDescription>
                {isRTL 
                  ? 'رفع ملفات PDF/DOCX/DOC لتوصيف المقررات واستخراج المعلومات المنظمة تلقائياً بدقة عالية وحفظها في قاعدة البيانات'
                  : 'Upload PDF/DOCX/DOC course description files to automatically extract structured information with high accuracy and save to database'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Options */}
              <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                <Label htmlFor="update-existing" className="flex items-center gap-2 cursor-pointer">
                  <Switch
                    id="update-existing"
                    checked={updateExisting}
                    onCheckedChange={setUpdateExisting}
                  />
                  <span>
                    {isRTL 
                      ? 'تحديث المقررات الموجودة مسبقاً' 
                      : 'Update existing courses'}
                  </span>
                </Label>
                <Badge variant="outline">
                  {isRTL 
                    ? updateExisting ? 'سيتم التحديث' : 'سيتم التخطي'
                    : updateExisting ? 'Will update' : 'Will skip'}
                </Badge>
              </div>

              {/* File Dropzone */}
              <div
                className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${
                  'border-primary/50 hover:border-primary'
                }`}
                onClick={() => {
                  const input = document.createElement('input');
                  input.type = 'file';
                  input.accept = '.pdf,.docx,.doc';
                  input.multiple = true;
                  input.onchange = (e) => {
                    const target = e.target as HTMLInputElement;
                    const files = Array.from(target.files || []);
                    setCoursePdfFiles(prev => [...prev, ...files]);
                  };
                  input.click();
                }}
              >
                <input
                  type="file"
                  multiple
                  accept=".pdf,.docx,.doc"
                  className="hidden"
                  onChange={handleCoursePdfSelect}
                />
                <BookOpen className={`w-12 h-12 mx-auto mb-4 text-primary`} />
                <p className="text-foreground font-medium">
                  {isRTL ? 'اضغط أو اسحب ملفات المقررات هنا' : 'Click or drag course files here'}
                </p>
                <p className="text-sm text-muted-foreground mt-2">
                  {isRTL ? 'يتم دعم: PDF, DOCX, DOC' : 'Supported: PDF, DOCX, DOC'}
                </p>
              </div>

              {/* Selected Files */}
              {coursePdfFiles.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>
                      {isRTL ? 'الملفات المحددة' : 'Selected Files'} ({coursePdfFiles.length})
                    </Label>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setCoursePdfFiles([])}
                      disabled={isExtractingCourse}
                    >
                      <X className="w-4 h-4" />
                      {isRTL ? 'مسح الكل' : 'Clear All'}
                    </Button>
                  </div>
                  
                  <ScrollArea className="h-64 border rounded-lg">
                    <div className="p-2 space-y-2">
                      {coursePdfFiles.map((file, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-3 rounded-lg border bg-muted/30"
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <FileText className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium truncate">{file.name}</p>
                              <p className="text-xs text-muted-foreground">{formatFileSize(file.size)}</p>
                            </div>
                          </div>
                          {!isExtractingCourse && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => removeCoursePdf(index)}
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </div>
              )}

              {/* Progress Bar with Stats */}
              {isExtractingCourse && (
                <Card className="bg-muted/50 border-border/50">
                  <CardContent className="pt-6">
                    <div className="space-y-4">
                      {/* Progress Info */}
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">
                          {isRTL 
                            ? `جاري معالجة ${extractionProgress.current} من ${extractionProgress.total}` 
                            : `Processing ${extractionProgress.current} of ${extractionProgress.total}`}
                        </span>
                        <div className="flex items-center gap-4 text-xs">
                          {extractionProgress.model && (
                            <Badge variant="outline" className="gap-1">
                              <Target className="w-3 h-3" />
                              {extractionProgress.model}
                            </Badge>
                          )}
                          {extractionProgress.accuracy && (
                            <Badge variant="outline" className="gap-1">
                              <BarChart3 className="w-3 h-3" />
                              {extractionProgress.accuracy}
                            </Badge>
                          )}
                        </div>
                      </div>
                      
                      {/* Progress Bar */}
                      <Progress 
                        value={(extractionProgress.current / extractionProgress.total) * 100} 
                        className="h-3"
                      />
                      
                      {/* Stats */}
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <div className="flex items-center gap-4">
                          <span className="flex items-center gap-1">
                            <CheckCircle className="w-3 h-3 text-green-500" />
                            {isRTL ? 'نجح:' : 'Success:'} {extractionProgress.success}
                          </span>
                          <span className="flex items-center gap-1">
                            <XCircle className="w-3 h-3 text-red-500" />
                            {isRTL ? 'فشل:' : 'Failed:'} {extractionProgress.failed}
                          </span>
                        </div>
                        <span>
                          {Math.round((extractionProgress.current / extractionProgress.total) * 100)}%
                        </span>
                      </div>
                      
                      {/* Control Buttons */}
                      <div className="flex items-center justify-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handlePauseResume}
                          disabled={!isExtractingCourse}
                        >
                          {isPaused ? (
                            <>
                              <Play className="w-4 h-4 ml-2" />
                              {isRTL ? 'استئناف' : 'Resume'}
                            </>
                          ) : (
                            <>
                              <Pause className="w-4 h-4 ml-2" />
                              {isRTL ? 'إيقاف مؤقت' : 'Pause'}
                            </>
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleStopExtraction}
                          disabled={!isExtractingCourse}
                          className="text-red-500 hover:text-red-600"
                        >
                          <Square className="w-4 h-4 ml-2" />
                          {isRTL ? 'إيقاف' : 'Stop'}
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Extract Button */}
              <Button
                className="w-full"
                onClick={handleExtractCourses}
                disabled={isExtractingCourse || coursePdfFiles.length === 0}
              >
                {isExtractingCourse ? (
                  <>
                    <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                    {isRTL ? 'جاري الاستخراج...' : 'Extracting...'}
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4 ml-2" />
                    {isRTL 
                      ? `استخراج معلومات المقررات (${coursePdfFiles.length})` 
                      : `Extract Course Information (${coursePdfFiles.length})`}
                  </>
                )}
              </Button>

              {/* Results */}
              {courseExtractionResults.length > 0 && (
                <div className="space-y-2">
                  <Label>
                    {isRTL ? 'نتائج الاستخراج' : 'Extraction Results'}
                  </Label>
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {courseExtractionResults.map((result, index) => (
                      <div
                        key={index}
                        className={`p-3 rounded-lg border ${
                          result.success
                            ? 'bg-green-500/5 border-green-500/30'
                            : 'bg-red-500/5 border-red-500/30'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              {result.success ? (
                                <CheckCircle className="w-4 h-4 text-green-500 flex-shrink-0" />
                              ) : (
                                <XCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                              )}
                              <p className="text-sm font-medium truncate">{result.file}</p>
                            </div>
                            {result.success && result.course && (
                              <div className="mt-2 space-y-2">
                                <div className="text-xs text-muted-foreground space-y-1">
                                  <p><strong>{isRTL ? 'الرمز:' : 'Code:'}</strong> {result.course.code}</p>
                                  <p><strong>{isRTL ? 'الاسم:' : 'Name:'}</strong> {result.course.name_ar || result.course.name}</p>
                                  {result.course.department && (
                                    <p><strong>{isRTL ? 'القسم:' : 'Department:'}</strong> {result.course.department}</p>
                                  )}
                                </div>
                                {/* Accuracy Stats */}
                                <div className="flex items-center gap-2 flex-wrap">
                                  {result.match_score !== undefined && (
                                    <Badge variant="outline" className="gap-1">
                                      <Target className="w-3 h-3" />
                                      {isRTL ? 'دقة التطابق:' : 'Match:'} {result.match_score}%
                                    </Badge>
                                  )}
                                  {result.model && (
                                    <Badge variant="outline" className="gap-1 text-xs">
                                      {result.model}
                                    </Badge>
                                  )}
                                  {result.accuracy && (
                                    <Badge variant="outline" className="gap-1 text-xs">
                                      {isRTL ? 'دقة عالية' : result.accuracy}
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            )}
                            {result.error && (
                              <p className="mt-2 text-xs text-red-500">{result.error}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Upload Tab */}
        <TabsContent value="upload">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Upload Area */}
            <Card className="bg-card/50 backdrop-blur-sm border-border/50">
              <CardHeader>
                <CardTitle>{labels.uploadTab}</CardTitle>
                <CardDescription>{labels.supportedFormats}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Dropzone */}
                <div
                  className={`relative border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${
                    dragActive
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50'
                  }`}
                  onDragEnter={handleDrag}
                  onDragLeave={handleDrag}
                  onDragOver={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={handleFileSelect}
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.json,.xml,.md,.png,.jpg,.jpeg,.webp,.gif,.tiff,.zip"
                  />
                  <Upload className={`w-12 h-12 mx-auto mb-4 ${dragActive ? 'text-primary' : 'text-muted-foreground'}`} />
                  <p className="text-foreground font-medium">{labels.dropzone}</p>
                  <p className="text-sm text-muted-foreground mt-2">{labels.maxSize}</p>
                </div>

                {/* Selected Files with Progress */}
                {fileStates.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>{labels.selectedFiles} ({fileStates.length})</Label>
                      {(uploadSummary.completed > 0 || uploadSummary.failed > 0) && (
                        <Button variant="ghost" size="sm" onClick={clearCompleted}>
                          <X className="w-4 h-4 ml-1" />
                          {labels.clearCompleted}
                        </Button>
                      )}
                    </div>
                    
                    {/* Upload Summary */}
                    {isUploading && (
                      <div className="flex items-center gap-4 text-sm p-2 bg-muted/50 rounded-lg">
                        <span className="flex items-center gap-1">
                          <CheckCircle className="w-4 h-4 text-green-500" />
                          {uploadSummary.completed}
                        </span>
                        <span className="flex items-center gap-1">
                          <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />
                          {uploadSummary.uploading + uploadSummary.processing}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-4 h-4 text-muted-foreground" />
                          {uploadSummary.waiting}
                        </span>
                        <span className="flex items-center gap-1">
                          <XCircle className="w-4 h-4 text-red-500" />
                          {uploadSummary.failed}
                        </span>
                      </div>
                    )}

                    <ScrollArea className="h-64 border rounded-lg">
                      <div className="p-2 space-y-2">
                        {fileStates.map((fileState, index) => {
                          const FileIcon = getFileIcon(fileState.file.type, fileState.file.name);
                          const duration = fileState.startTime && fileState.endTime 
                            ? fileState.endTime - fileState.startTime 
                            : null;
                          
                          return (
                            <motion.div
                              key={index}
                              initial={{ opacity: 0, y: 10 }}
                              animate={{ opacity: 1, y: 0 }}
                              className={`p-3 rounded-lg border ${
                                fileState.status === 'completed' ? 'bg-green-500/5 border-green-500/30' :
                                fileState.status === 'failed' ? 'bg-red-500/5 border-red-500/30' :
                                fileState.status === 'uploading' || fileState.status === 'processing' ? 'bg-blue-500/5 border-blue-500/30' :
                                'bg-muted/30 border-border/50'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                  <FileIcon className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                                  <div className="min-w-0 flex-1">
                                    <p className="text-sm font-medium truncate">{fileState.file.name}</p>
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                      <span>{formatFileSize(fileState.file.size)}</span>
                                      {fileState.chunks !== undefined && (
                                        <span>• {fileState.chunks} {labels.chunks}</span>
                                      )}
                                      {duration && (
                                        <span>• {formatDuration(duration)}</span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <div className="flex items-center gap-1">
                                    {getUploadStatusIcon(fileState.status)}
                                    <span className="text-xs text-muted-foreground">
                                      {getUploadStatusLabel(fileState.status, isRTL)}
                                    </span>
                                  </div>
                                  {fileState.status === 'waiting' && !isUploading && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-6 w-6"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        removeFile(index);
                                      }}
                                    >
                                      <X className="w-4 h-4" />
                                    </Button>
                                  )}
                                </div>
                              </div>
                              
                              {/* Progress bar */}
                              {(fileState.status === 'uploading' || fileState.status === 'processing') && (
                                <Progress 
                                  value={fileState.progress} 
                                  className="h-1 mt-2"
                                />
                              )}
                              
                              {/* Error message */}
                              {fileState.error && (
                                <p className="text-xs text-red-500 mt-2">{fileState.error}</p>
                              )}
                            </motion.div>
                          );
                        })}
                      </div>
                    </ScrollArea>
                  </div>
                )}

                {/* Metadata */}
                <div className="space-y-3">
                  <div>
                    <Label>{labels.category}</Label>
                    <Select
                      value={metadata.category}
                      onValueChange={(value) => setMetadata(prev => ({ ...prev, category: value }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map(cat => (
                          <SelectItem key={cat.value} value={cat.value}>
                            {isRTL ? cat.label : cat.labelEn}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div>
                    <Label>{labels.tags}</Label>
                    <Input
                      value={metadata.tags}
                      onChange={(e) => setMetadata(prev => ({ ...prev, tags: e.target.value }))}
                      placeholder={isRTL ? 'مثال: خطة دراسية, هندسة, 2024' : 'Example: study plan, engineering, 2024'}
                    />
                  </div>
                  
                  <div>
                    <Label>{labels.description}</Label>
                    <Textarea
                      value={metadata.description}
                      onChange={(e) => setMetadata(prev => ({ ...prev, description: e.target.value }))}
                      rows={2}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <Label>{labels.public}</Label>
                    <Switch
                      checked={metadata.is_public}
                      onCheckedChange={(checked) => setMetadata(prev => ({ ...prev, is_public: checked }))}
                    />
                  </div>
                </div>

                {/* Upload Button */}
                <Button
                  className="w-full"
                  onClick={handleUpload}
                  disabled={isUploading || fileStates.filter(f => f.status === 'waiting').length === 0}
                >
                  {isUploading ? (
                    <>
                      <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                      {labels.uploading}
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 ml-2" />
                      {labels.upload} ({fileStates.filter(f => f.status === 'waiting').length})
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* Results Area */}
            <Card className="bg-card/50 backdrop-blur-sm border-border/50">
              <CardHeader>
                <CardTitle>{labels.results}</CardTitle>
              </CardHeader>
              <CardContent>
                {fileStates.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>{labels.noResults}</p>
                  </div>
                ) : (
                  <ScrollArea className="h-[400px]">
                    <div className="space-y-3">
                      {fileStates.map((fileState, index) => {
                        const FileIcon = getFileIcon(fileState.file.type, fileState.file.name);
                        const duration = fileState.startTime && fileState.endTime 
                          ? fileState.endTime - fileState.startTime 
                          : null;
                        
                        return (
                          <div
                            key={index}
                            className={`p-4 rounded-lg border ${
                              fileState.status === 'completed' ? 'bg-green-500/5 border-green-500/30' :
                              fileState.status === 'failed' ? 'bg-red-500/5 border-red-500/30' :
                              'bg-muted/30 border-border/50'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div className={`p-2 rounded-lg ${
                                fileState.status === 'completed' ? 'bg-green-500/10' :
                                fileState.status === 'failed' ? 'bg-red-500/10' :
                                'bg-muted'
                              }`}>
                                <FileIcon className="w-6 h-6" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-medium truncate">{fileState.file.name}</p>
                                <div className="flex flex-wrap items-center gap-2 mt-1 text-sm text-muted-foreground">
                                  <span>{formatFileSize(fileState.file.size)}</span>
                                  {fileState.chunks !== undefined && (
                                    <Badge variant="outline" className="text-xs">
                                      {fileState.chunks} {labels.chunks}
                                    </Badge>
                                  )}
                                  {duration && (
                                    <span className="text-xs">
                                      {formatDuration(duration)}
                                    </span>
                                  )}
                                </div>
                                {fileState.error && (
                                  <p className="text-sm text-red-500 mt-2">{fileState.error}</p>
                                )}
                              </div>
                              <div className="flex-shrink-0">
                                {getUploadStatusIcon(fileState.status)}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Documents Tab */}
        <TabsContent value="documents">
          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardHeader>
              <div className="flex flex-col gap-4">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                  <CardTitle className="flex items-center gap-2">
                    <FileText className="w-5 h-5" />
                    {labels.documentsTab}
                    {totalDocs > 0 && (
                      <Badge variant="secondary" className="mr-2">
                        {totalDocs}
                      </Badge>
                    )}
                  </CardTitle>
                  <div className="flex items-center gap-2">
                    {documents.length > 0 && (
                      <Button onClick={handleExportCSV} variant="outline" size="sm">
                        <FileDown className="w-4 h-4 ml-2" />
                        {isRTL ? 'تصدير CSV' : 'Export CSV'}
                      </Button>
                    )}
                    <Button onClick={() => { loadDocuments(); loadStats(); }} variant="outline" size="sm">
                      <RefreshCw className="w-4 h-4 ml-2" />
                      {labels.refresh}
                    </Button>
                  </div>
                </div>
                
                {/* Search and Main Filters */}
                <div className="flex flex-wrap gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={labels.search}
                      className="pr-9"
                    />
                  </div>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-[140px]">
                      <SelectValue placeholder={isRTL ? 'الحالة' : 'Status'} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{labels.all}</SelectItem>
                      <SelectItem value="completed">{isRTL ? 'مكتمل' : 'Completed'}</SelectItem>
                      <SelectItem value="pending">{isRTL ? 'معلق' : 'Pending'}</SelectItem>
                      <SelectItem value="processing">{labels.processing}</SelectItem>
                      <SelectItem value="partial">{labels.partial}</SelectItem>
                      <SelectItem value="failed">{isRTL ? 'فاشل' : 'Failed'}</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                    <SelectTrigger className="w-[160px]">
                      <SelectValue placeholder={isRTL ? 'التصنيف' : 'Category'} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{labels.all}</SelectItem>
                      {CATEGORIES.map(cat => (
                        <SelectItem key={cat.value} value={cat.value}>
                          {isRTL ? cat.label : cat.labelEn}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Advanced Filters */}
                <div className="flex flex-wrap gap-2 items-center">
                  <Filter className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">{labels.filters}:</span>
                  <Select value={fileTypeFilter} onValueChange={setFileTypeFilter}>
                    <SelectTrigger className="w-[140px]">
                      <SelectValue placeholder={labels.fileTypeFilter} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{labels.allFileTypes}</SelectItem>
                      <SelectItem value="pdf">{labels.pdf}</SelectItem>
                      <SelectItem value="image">{labels.images}</SelectItem>
                      <SelectItem value="document">{labels.documents}</SelectItem>
                      <SelectItem value="spreadsheet">{labels.spreadsheets}</SelectItem>
                      <SelectItem value="presentation">{labels.presentations}</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={embeddingsFilter} onValueChange={setEmbeddingsFilter}>
                    <SelectTrigger className="w-[150px]">
                      <SelectValue placeholder={labels.embeddingsFilter} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{labels.all}</SelectItem>
                      <SelectItem value="yes">{labels.withEmbeddings}</SelectItem>
                      <SelectItem value="no">{labels.withoutEmbeddings}</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={ocrFilter} onValueChange={setOcrFilter}>
                    <SelectTrigger className="w-[120px]">
                      <SelectValue placeholder={labels.ocrFilter} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{labels.all}</SelectItem>
                      <SelectItem value="yes">{labels.withOcr}</SelectItem>
                      <SelectItem value="no">{labels.withoutOcr}</SelectItem>
                    </SelectContent>
                  </Select>
                  {(fileTypeFilter !== 'all' || embeddingsFilter !== 'all' || ocrFilter !== 'all') && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setFileTypeFilter('all');
                        setEmbeddingsFilter('all');
                        setOcrFilter('all');
                      }}
                    >
                      <X className="w-4 h-4 ml-1" />
                      {isRTL ? 'مسح' : 'Clear'}
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {isLoadingDocs ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </div>
              ) : documents.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <FileText className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium mb-2">{labels.noDocuments}</p>
                  <p className="text-sm">
                    {isRTL 
                      ? (searchQuery || statusFilter !== 'all' || categoryFilter !== 'all' || fileTypeFilter !== 'all' || embeddingsFilter !== 'all' || ocrFilter !== 'all')
                        ? 'جرب تعديل الفلاتر للحصول على نتائج' 
                        : 'ابدأ برفع مستندات جديدة'
                      : (searchQuery || statusFilter !== 'all' || categoryFilter !== 'all' || fileTypeFilter !== 'all' || embeddingsFilter !== 'all' || ocrFilter !== 'all')
                        ? 'Try adjusting filters to get results'
                        : 'Start by uploading new documents'}
                  </p>
                </div>
              ) : (
                <>
                  <ScrollArea className="h-[500px] border rounded-lg">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="min-w-[250px]">
                            <button
                              onClick={() => handleSort('title')}
                              className="flex items-center gap-1 hover:text-primary transition-colors"
                            >
                              {isRTL ? 'الملف' : 'File'}
                              {sortBy === 'title' ? (
                                sortOrder === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
                              ) : (
                                <ArrowUpDown className="w-3 h-3 opacity-50" />
                              )}
                            </button>
                          </TableHead>
                          <TableHead className="min-w-[120px]">{isRTL ? 'التصنيف' : 'Category'}</TableHead>
                          <TableHead className="min-w-[100px]">{isRTL ? 'الحالة' : 'Status'}</TableHead>
                          <TableHead className="text-center">
                            <button
                              onClick={() => handleSort('chunk_count')}
                              className="flex items-center gap-1 hover:text-primary transition-colors mx-auto"
                            >
                              {isRTL ? 'الأجزاء' : 'Chunks'}
                              {sortBy === 'chunk_count' ? (
                                sortOrder === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
                              ) : (
                                <ArrowUpDown className="w-3 h-3 opacity-50" />
                              )}
                            </button>
                          </TableHead>
                          <TableHead className="text-center">{isRTL ? 'الصفحات' : 'Pages'}</TableHead>
                          <TableHead className="text-center">{isRTL ? 'معلومات' : 'Info'}</TableHead>
                          <TableHead className="min-w-[120px]">
                            <button
                              onClick={() => handleSort('created_at')}
                              className="flex items-center gap-1 hover:text-primary transition-colors"
                            >
                              {isRTL ? 'التاريخ' : 'Date'}
                              {sortBy === 'created_at' ? (
                                sortOrder === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
                              ) : (
                                <ArrowUpDown className="w-3 h-3 opacity-50" />
                              )}
                            </button>
                          </TableHead>
                          <TableHead className="text-center min-w-[150px]">{isRTL ? 'إجراءات' : 'Actions'}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {documents.map(doc => {
                          const FileIcon = getFileIcon(doc.file_type, doc.file_name);
                          return (
                            <TableRow key={doc.id} className="hover:bg-muted/50">
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <FileIcon className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                                  <div className="min-w-0 flex-1">
                                    <p className="font-medium truncate" title={doc.title}>
                                      {doc.title_ar || doc.title}
                                    </p>
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                      <span>{formatFileSize(doc.file_size)}</span>
                                      <span>•</span>
                                      <span className="truncate max-w-[150px]" title={doc.file_name}>
                                        {doc.file_name}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell>
                                <Badge variant="outline" className="text-xs">
                                  {CATEGORIES.find(c => c.value === doc.category)?.[isRTL ? 'label' : 'labelEn'] || doc.category}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-col gap-1">
                                  {getStatusBadge(doc.status, isRTL)}
                                  {doc.status === 'failed' && doc.error_message && (
                                    <span className="text-xs text-red-500 truncate max-w-[150px]" title={doc.error_message}>
                                      {doc.error_message.length > 30 ? doc.error_message.slice(0, 30) + '...' : doc.error_message}
                                    </span>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="text-center">
                                <Badge variant="secondary" className="font-mono">
                                  {doc.chunk_count || 0}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-center">
                                {doc.pages_count ? (
                                  <Badge variant="outline" className="font-mono">
                                    {doc.pages_count}
                                  </Badge>
                                ) : (
                                  <span className="text-muted-foreground text-xs">-</span>
                                )}
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center justify-center gap-1 flex-wrap">
                                  {doc.has_embeddings && (
                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5" title={isRTL ? 'يحتوي على تضمينات' : 'Has embeddings'}>
                                      <Database className="w-3 h-3 ml-1" />
                                      {isRTL ? 'تضمين' : 'Emb'}
                                    </Badge>
                                  )}
                                  {doc.ocr_applied && (
                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5" title={isRTL ? 'تم تطبيق OCR' : 'OCR applied'}>
                                      <FileCheck className="w-3 h-3 ml-1" />
                                      OCR
                                    </Badge>
                                  )}
                                  {doc.tables_extracted && doc.tables_extracted > 0 && (
                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5" title={isRTL ? `عدد الجداول: ${doc.tables_extracted}` : `Tables: ${doc.tables_extracted}`}>
                                      <Table2 className="w-3 h-3 ml-1" />
                                      {doc.tables_extracted}
                                    </Badge>
                                  )}
                                  {doc.images_extracted && doc.images_extracted > 0 && (
                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5" title={isRTL ? `عدد الصور: ${doc.images_extracted}` : `Images: ${doc.images_extracted}`}>
                                      <ImageIcon className="w-3 h-3 ml-1" />
                                      {doc.images_extracted}
                                    </Badge>
                                  )}
                                  {doc.is_public ? (
                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5" title={isRTL ? 'عام' : 'Public'}>
                                      <Globe className="w-3 h-3" />
                                    </Badge>
                                  ) : (
                                    <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-5" title={isRTL ? 'خاص' : 'Private'}>
                                      <Lock className="w-3 h-3" />
                                    </Badge>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                                  <span>{format(new Date(doc.created_at), 'PP', { locale: dateLocale })}</span>
                                  {doc.updated_at && doc.updated_at !== doc.created_at && (
                                    <span className="text-[10px]">
                                      {isRTL ? 'محدث:' : 'Updated:'} {format(new Date(doc.updated_at), 'P', { locale: dateLocale })}
                                    </span>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center justify-center gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8"
                                    onClick={() => handleViewDetails(doc)}
                                    title={labels.viewDetails}
                                  >
                                    <Eye className="w-4 h-4" />
                                  </Button>
                                  {doc.status === 'completed' && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8"
                                      onClick={() => handleDownload(doc)}
                                      title={isRTL ? 'تحميل الملف' : 'Download file'}
                                    >
                                      <Download className="w-4 h-4" />
                                    </Button>
                                  )}
                                  {(doc.status === 'pending' || doc.status === 'failed') && (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8"
                                      onClick={() => handleReprocess(doc.id)}
                                      title={isRTL ? 'إعادة المحاولة' : 'Retry'}
                                    >
                                      <RefreshCw className="w-4 h-4" />
                                    </Button>
                                  )}
                                  <AlertDialog>
                                    <AlertDialogTrigger asChild>
                                      <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        className="h-8 w-8 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                                        title={labels.delete}
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </Button>
                                    </AlertDialogTrigger>
                                    <AlertDialogContent>
                                      <AlertDialogHeader>
                                        <AlertDialogTitle>{labels.confirmDelete}</AlertDialogTitle>
                                      </AlertDialogHeader>
                                      <AlertDialogFooter>
                                        <AlertDialogCancel>{isRTL ? 'إلغاء' : 'Cancel'}</AlertDialogCancel>
                                        <AlertDialogAction onClick={() => handleDelete(doc.id)}>
                                          {labels.delete}
                                        </AlertDialogAction>
                                      </AlertDialogFooter>
                                    </AlertDialogContent>
                                  </AlertDialog>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </ScrollArea>

                  {/* Pagination */}
                  {totalDocs > 0 && (
                    <div className="flex flex-col sm:flex-row items-center justify-between mt-4 px-2 gap-4">
                      <div className="text-sm text-muted-foreground">
                        {isRTL ? (
                          <>
                            عرض <strong>{((currentPage - 1) * pageSize) + 1}</strong> - <strong>{Math.min(currentPage * pageSize, totalDocs)}</strong> من <strong>{totalDocs}</strong> مستند
                            {(searchQuery || statusFilter !== 'all' || categoryFilter !== 'all' || fileTypeFilter !== 'all' || embeddingsFilter !== 'all' || ocrFilter !== 'all') && (
                              <span className="block text-xs mt-1 text-muted-foreground/70">
                                (مفلتر)
                              </span>
                            )}
                          </>
                        ) : (
                          <>
                            Showing <strong>{((currentPage - 1) * pageSize) + 1}</strong> - <strong>{Math.min(currentPage * pageSize, totalDocs)}</strong> of <strong>{totalDocs}</strong> documents
                            {(searchQuery || statusFilter !== 'all' || categoryFilter !== 'all' || fileTypeFilter !== 'all' || embeddingsFilter !== 'all' || ocrFilter !== 'all') && (
                              <span className="block text-xs mt-1 text-muted-foreground/70">
                                (filtered)
                              </span>
                            )}
                          </>
                        )}
                      </div>
                      {totalDocs > pageSize && (
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                            disabled={currentPage === 1}
                          >
                            <ChevronLeft className="w-4 h-4 ml-1" />
                            {labels.previousPage}
                          </Button>
                          <div className="flex items-center gap-1 px-3 py-1 bg-muted rounded-md">
                            <span className="text-sm font-medium">
                              {labels.page} {currentPage} {labels.of} {Math.ceil(totalDocs / pageSize)}
                            </span>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage(prev => Math.min(Math.ceil(totalDocs / pageSize), prev + 1))}
                            disabled={currentPage >= Math.ceil(totalDocs / pageSize)}
                          >
                            {labels.nextPage}
                            <ChevronRight className="w-4 h-4 mr-1" />
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Stats Tab */}
        <TabsContent value="stats">
          {stats ? (
            <div className="space-y-6">
              {/* Total Documents Card */}
              <Card className="bg-card/50 backdrop-blur-sm border-border/50">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Database className="w-5 h-5 text-primary" />
                    {labels.totalDocuments}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-5xl font-bold text-primary mb-2">{stats.total}</p>
                  <p className="text-sm text-muted-foreground">
                    {isRTL ? 'إجمالي المستندات في قاعدة المعرفة' : 'Total documents in knowledge base'}
                  </p>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {/* By Status */}
                <Card className="bg-card/50 backdrop-blur-sm border-border/50">
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <BarChart3 className="w-4 h-4" />
                      {labels.byStatus}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {Object.entries(stats.by_status || {})
                        .sort(([, a], [, b]) => (b as number) - (a as number))
                        .map(([status, count]) => {
                          const total = stats.total || 1;
                          const percentage = ((count as number) / total * 100).toFixed(1);
                          const statusLabel = status === 'pending' ? (isRTL ? 'معلق' : 'Pending') :
                                            status === 'processing' ? (isRTL ? 'جاري المعالجة' : 'Processing') :
                                            status === 'completed' ? (isRTL ? 'مكتمل' : 'Completed') :
                                            status === 'failed' ? (isRTL ? 'فاشل' : 'Failed') :
                                            status === 'partial' ? (isRTL ? 'جزئي' : 'Partial') :
                                            status;
                          return (
                            <div key={status} className="space-y-1">
                              <div className="flex justify-between items-center text-sm">
                                <div className="flex items-center gap-2">
                                  {getStatusBadge(status, isRTL)}
                                  <span className="text-muted-foreground text-xs">
                                    ({percentage}%)
                                  </span>
                                </div>
                                <span className="font-medium">{count}</span>
                              </div>
                              <Progress value={parseFloat(percentage)} className="h-2" />
                            </div>
                          );
                        })}
                    </div>
                  </CardContent>
                </Card>

                {/* By Category */}
                <Card className="bg-card/50 backdrop-blur-sm border-border/50">
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Tag className="w-4 h-4" />
                      {labels.byCategory}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {Object.entries(stats.by_category || {})
                        .sort(([, a], [, b]) => (b as number) - (a as number))
                        .slice(0, 8)
                        .map(([cat, count]) => {
                          const total = stats.total || 1;
                          const percentage = ((count as number) / total * 100).toFixed(1);
                          const catLabel = CATEGORIES.find(c => c.value === cat)?.[isRTL ? 'label' : 'labelEn'] || cat;
                          return (
                            <div key={cat} className="space-y-1">
                              <div className="flex justify-between items-center text-sm">
                                <span className="truncate flex-1">{catLabel}</span>
                                <div className="flex items-center gap-2 ml-2">
                                  <span className="text-muted-foreground text-xs">
                                    ({percentage}%)
                                  </span>
                                  <span className="font-medium">{count}</span>
                                </div>
                              </div>
                              <Progress value={parseFloat(percentage)} className="h-2" />
                            </div>
                          );
                        })}
                      {Object.keys(stats.by_category || {}).length > 8 && (
                        <p className="text-xs text-muted-foreground text-center pt-2">
                          {isRTL 
                            ? `و ${Object.keys(stats.by_category || {}).length - 8} تصنيفات أخرى` 
                            : `And ${Object.keys(stats.by_category || {}).length - 8} more categories`}
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* By Type */}
                <Card className="bg-card/50 backdrop-blur-sm border-border/50">
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <FileType className="w-4 h-4" />
                      {labels.byType}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {Object.entries(stats.by_type || {})
                        .sort(([, a], [, b]) => (b as number) - (a as number))
                        .slice(0, 8)
                        .map(([type, count]) => {
                          const total = stats.total || 1;
                          const percentage = ((count as number) / total * 100).toFixed(1);
                          return (
                            <div key={type} className="space-y-1">
                              <div className="flex justify-between items-center text-sm">
                                <span className="truncate flex-1 font-mono text-xs">{type}</span>
                                <div className="flex items-center gap-2 ml-2">
                                  <span className="text-muted-foreground text-xs">
                                    ({percentage}%)
                                  </span>
                                  <span className="font-medium">{count}</span>
                                </div>
                              </div>
                              <Progress value={parseFloat(percentage)} className="h-2" />
                            </div>
                          );
                        })}
                      {Object.keys(stats.by_type || {}).length > 8 && (
                        <p className="text-xs text-muted-foreground text-center pt-2">
                          {isRTL 
                            ? `و ${Object.keys(stats.by_type || {}).length - 8} أنواع أخرى` 
                            : `And ${Object.keys(stats.by_type || {}).length - 8} more types`}
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Document Details Dialog */}
      <Dialog open={isDetailDialogOpen} onOpenChange={setIsDetailDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          {selectedDocument && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  {labels.documentDetails}
                </DialogTitle>
                <DialogDescription>
                  {selectedDocument.title_ar || selectedDocument.title}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-6 py-4">
                {/* Basic Information */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">{isRTL ? 'المعلومات الأساسية' : 'Basic Information'}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label className="text-muted-foreground">{labels.fileName}</Label>
                        <p className="font-medium">{selectedDocument.file_name}</p>
                      </div>
                      <div>
                        <Label className="text-muted-foreground">{labels.fileSize}</Label>
                        <p className="font-medium">{formatFileSize(selectedDocument.file_size)}</p>
                      </div>
                      <div>
                        <Label className="text-muted-foreground">{labels.fileType}</Label>
                        <p className="font-medium">{selectedDocument.file_type}</p>
                      </div>
                      <div>
                        <Label className="text-muted-foreground">{labels.category}</Label>
                        <Badge variant="outline">
                          {CATEGORIES.find(c => c.value === selectedDocument.category)?.[isRTL ? 'label' : 'labelEn'] || selectedDocument.category}
                        </Badge>
                      </div>
                      <div>
                        <Label className="text-muted-foreground">{labels.status}</Label>
                        <div>{getStatusBadge(selectedDocument.status, isRTL)}</div>
                      </div>
                      <div>
                        <Label className="text-muted-foreground">{isRTL ? 'مسار الملف' : 'File Path'}</Label>
                        <div className="flex items-center gap-2">
                          <p className="font-mono text-xs break-all flex-1">{selectedDocument.file_path}</p>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => handleCopyPath(selectedDocument.file_path)}
                            title={isRTL ? 'نسخ المسار' : 'Copy path'}
                          >
                            <Copy className="w-3 h-3" />
                          </Button>
                        </div>
                      </div>
                    </div>

                    {(selectedDocument.title || selectedDocument.title_ar) && (
                      <div>
                        <Label className="text-muted-foreground">{isRTL ? 'العنوان' : 'Title'}</Label>
                        <div className="space-y-1">
                          {selectedDocument.title && (
                            <p className="font-medium">{selectedDocument.title}</p>
                          )}
                          {selectedDocument.title_ar && (
                            <p className="font-medium text-muted-foreground">{selectedDocument.title_ar}</p>
                          )}
                        </div>
                      </div>
                    )}

                    {(selectedDocument.description || selectedDocument.description_ar) && (
                      <div>
                        <Label className="text-muted-foreground">{labels.description}</Label>
                        <div className="space-y-1">
                          {selectedDocument.description && (
                            <p className="text-sm">{selectedDocument.description}</p>
                          )}
                          {selectedDocument.description_ar && (
                            <p className="text-sm text-muted-foreground">{selectedDocument.description_ar}</p>
                          )}
                        </div>
                      </div>
                    )}

                    {selectedDocument.tags && selectedDocument.tags.length > 0 && (
                      <div>
                        <Label className="text-muted-foreground">{labels.tags} ({selectedDocument.tags.length})</Label>
                        <div className="flex flex-wrap gap-2 mt-2">
                          {selectedDocument.tags.map((tag, idx) => (
                            <Badge 
                              key={idx} 
                              variant="secondary"
                              className="cursor-pointer hover:bg-secondary/80 transition-colors"
                              onClick={() => {
                                setSearchQuery(tag);
                                setIsDetailDialogOpen(false);
                              }}
                              title={isRTL ? `البحث عن: ${tag}` : `Search for: ${tag}`}
                            >
                              <Tag className="w-3 h-3 ml-1" />
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Processing Information */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">{isRTL ? 'معلومات المعالجة' : 'Processing Information'}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label className="text-muted-foreground">{labels.chunks}</Label>
                        <p className="font-medium">{selectedDocument.chunk_count || 0}</p>
                      </div>
                      {selectedDocument.pages_count && (
                        <div>
                          <Label className="text-muted-foreground">{labels.pagesCount}</Label>
                          <p className="font-medium">{selectedDocument.pages_count}</p>
                        </div>
                      )}
                      <div>
                        <Label className="text-muted-foreground">{isRTL ? 'التضمينات' : 'Embeddings'}</Label>
                        <div className="flex items-center gap-2">
                          {selectedDocument.has_embeddings ? (
                            <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
                              <CheckCircle className="w-3 h-3 ml-1" />
                              {labels.yes}
                            </Badge>
                          ) : (
                            <Badge variant="outline">{labels.no}</Badge>
                          )}
                          {selectedDocument.has_embeddings && selectedDocument.embedding_model && (
                            <span className="text-xs text-muted-foreground">
                              ({selectedDocument.embedding_model}
                              {selectedDocument.embedding_dimensions && `, ${selectedDocument.embedding_dimensions}D`})
                            </span>
                          )}
                        </div>
                      </div>
                      <div>
                        <Label className="text-muted-foreground">OCR</Label>
                        {selectedDocument.ocr_applied ? (
                          <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
                            <CheckCircle className="w-3 h-3 ml-1" />
                            {labels.yes}
                          </Badge>
                        ) : (
                          <Badge variant="outline">{labels.no}</Badge>
                        )}
                      </div>
                      {selectedDocument.tables_extracted !== null && selectedDocument.tables_extracted > 0 && (
                        <div>
                          <Label className="text-muted-foreground">{labels.tablesExtracted}</Label>
                          <p className="font-medium">{selectedDocument.tables_extracted}</p>
                        </div>
                      )}
                      {selectedDocument.images_extracted !== null && selectedDocument.images_extracted > 0 && (
                        <div>
                          <Label className="text-muted-foreground">{labels.imagesExtracted}</Label>
                          <p className="font-medium">{selectedDocument.images_extracted}</p>
                        </div>
                      )}
                    </div>

                    {selectedDocument.error_message && (
                      <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
                        <Label className="text-red-500">{isRTL ? 'رسالة الخطأ' : 'Error Message'}</Label>
                        <p className="text-sm text-red-500 mt-1">{selectedDocument.error_message}</p>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Timestamps */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">{isRTL ? 'التواريخ والأوقات' : 'Timestamps'}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label className="text-muted-foreground">{labels.createdAt}</Label>
                        <p className="font-medium">{format(new Date(selectedDocument.created_at), 'PPpp', { locale: dateLocale })}</p>
                      </div>
                      {selectedDocument.updated_at && (
                        <div>
                          <Label className="text-muted-foreground">{labels.updatedAt}</Label>
                          <p className="font-medium">{format(new Date(selectedDocument.updated_at), 'PPpp', { locale: dateLocale })}</p>
                        </div>
                      )}
                      {selectedDocument.processing_started_at && (
                        <div>
                          <Label className="text-muted-foreground">{labels.startedAt}</Label>
                          <p className="font-medium">{format(new Date(selectedDocument.processing_started_at), 'PPpp', { locale: dateLocale })}</p>
                        </div>
                      )}
                      {selectedDocument.processing_completed_at && (
                        <div>
                          <Label className="text-muted-foreground">{labels.completedAt}</Label>
                          <p className="font-medium">{format(new Date(selectedDocument.processing_completed_at), 'PPpp', { locale: dateLocale })}</p>
                        </div>
                      )}
                    </div>
                    {selectedDocument.processing_started_at && selectedDocument.processing_completed_at && (
                      <div>
                        <Label className="text-muted-foreground">{labels.processingTime}</Label>
                        <p className="font-medium">
                          {formatDuration(new Date(selectedDocument.processing_completed_at).getTime() - new Date(selectedDocument.processing_started_at).getTime())}
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Additional Information */}
                {(selectedDocument.source_type || selectedDocument.source_url || selectedDocument.is_public !== null || selectedDocument.is_active !== null) && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">{isRTL ? 'معلومات إضافية' : 'Additional Information'}</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {selectedDocument.source_type && (
                          <div>
                            <Label className="text-muted-foreground">{labels.sourceType}</Label>
                            <Badge variant="outline">{selectedDocument.source_type}</Badge>
                          </div>
                        )}
                        {selectedDocument.source_url && (
                          <div>
                            <Label className="text-muted-foreground">{labels.sourceUrl}</Label>
                            <a
                              href={selectedDocument.source_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-1 text-primary hover:underline text-sm"
                            >
                              {selectedDocument.source_url}
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        )}
                        <div>
                          <Label className="text-muted-foreground">{labels.isPublic}</Label>
                          {selectedDocument.is_public ? (
                            <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
                              <Globe className="w-3 h-3 ml-1" />
                              {labels.yes}
                            </Badge>
                          ) : (
                            <Badge variant="outline">
                              <Lock className="w-3 h-3 ml-1" />
                              {labels.no}
                            </Badge>
                          )}
                        </div>
                        {selectedDocument.is_active !== null && (
                          <div>
                            <Label className="text-muted-foreground">{labels.isActive}</Label>
                            {selectedDocument.is_active ? (
                              <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
                                <CheckCircle className="w-3 h-3 ml-1" />
                                {labels.yes}
                              </Badge>
                            ) : (
                              <Badge variant="outline">{labels.no}</Badge>
                            )}
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>

              <DialogFooter className="flex items-center justify-between">
                <div className="flex gap-2">
                  {selectedDocument.status === 'completed' && (
                    <Button 
                      onClick={() => {
                        handleDownload(selectedDocument);
                      }}
                      variant="default"
                    >
                      <Download className="w-4 h-4 ml-2" />
                      {isRTL ? 'تحميل الملف' : 'Download File'}
                    </Button>
                  )}
                  {(selectedDocument.status === 'pending' || selectedDocument.status === 'failed') && (
                    <Button 
                      onClick={() => {
                        handleReprocess(selectedDocument.id);
                        setIsDetailDialogOpen(false);
                      }}
                      variant="default"
                    >
                      <RefreshCw className="w-4 h-4 ml-2" />
                      {isRTL ? 'إعادة المعالجة' : 'Reprocess'}
                    </Button>
                  )}
                </div>
                <Button variant="outline" onClick={() => setIsDetailDialogOpen(false)}>
                  {isRTL ? 'إغلاق' : 'Close'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
