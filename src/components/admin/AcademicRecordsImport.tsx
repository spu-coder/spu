import { useState, useRef, useCallback, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { 
  Upload, FileText, CheckCircle, AlertCircle, Loader2, Download, 
  Database, Archive, RefreshCw, XCircle, RotateCcw, Eye, Clock, Filter, Search
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useLanguageStore } from '@/stores/languageStore';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';

interface FileImportStatus {
  fileName: string;
  studentId: string;
  status: 'pending' | 'importing' | 'success' | 'failed' | 'skipped';
  recordsCount: number;
  parsedRows?: number;
  duplicatesSkipped?: number;
  error?: string;
}

interface ImportSummary {
  totalFiles: number;
  successFiles: number;
  failedFiles: number;
  skippedFiles: number;
  totalRecords: number;
  totalParsedRows: number;
  totalDuplicatesSkipped: number;
  importLogId?: string;
}

interface PreviewData {
  headers: string[];
  rows: string[][];
  delimiter: string;
  validRows: number;
  invalidRows: number;
}

export const AcademicRecordsImport = () => {
  const { t } = useLanguageStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef(false);
  
  const [fileStatuses, setFileStatuses] = useState<FileImportStatus[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [isRollbacking, setIsRollbacking] = useState(false);
  const [cancelRequested, setCancelRequested] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [previewData, setPreviewData] = useState<PreviewData | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [csvContents, setCsvContents] = useState<Map<string, string>>(new Map());
  
  // Import logs state
  const [importLogs, setImportLogs] = useState<any[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [currentRecordsCount, setCurrentRecordsCount] = useState<number | null>(null);
  const [selectedLog, setSelectedLog] = useState<any | null>(null);
  const [logDetails, setLogDetails] = useState<any[]>([]);
  const [filters, setFilters] = useState({
    search: '',
    status: 'all',
    dateFrom: '',
    dateTo: '',
  });
  
  // Records view state
  const [recordsView, setRecordsView] = useState(false);
  const [records, setRecords] = useState<any[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [recordsFilters, setRecordsFilters] = useState({
    studentId: '',
    courseCode: '',
    semester: '',
    academicYear: '',
    letterGrade: '',
    limit: 100,
    offset: 0,
  });
  const [recordsColumns, setRecordsColumns] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState('import');

  // Auto-load logs when logs tab is opened
  useEffect(() => {
    if (activeTab === 'logs') {
      console.log('Active tab is logs, loading import logs...');
      loadImportLogs();
    }
  }, [activeTab, loadImportLogs]);

  // Convert Excel (xlsx/xls) ArrayBuffer to CSV using SheetJS
  const excelToCsv = (buffer: ArrayBuffer): string => {
    try {
      console.log('Converting Excel, buffer size:', buffer.byteLength);
      const workbook = XLSX.read(buffer, { type: 'array' });
      console.log('Workbook sheets:', workbook.SheetNames);
      const sheetName = workbook.SheetNames?.[0];
      if (!sheetName) {
        throw new Error('No sheets found in Excel file');
      }
      const worksheet = workbook.Sheets[sheetName];
      const csv = XLSX.utils.sheet_to_csv(worksheet, {
        FS: ',',
        RS: '\n',
        blankrows: false,
      });
      console.log('Converted CSV length:', csv.length, 'First 200 chars:', csv.substring(0, 200));
      return csv;
    } catch (error) {
      console.error('Excel conversion error:', error);
      throw error;
    }
  };

  // RFC4180 CSV parser for preview
  const parseCSVPreview = useCallback((text: string): PreviewData => {
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    if (lines.length === 0) return { headers: [], rows: [], delimiter: ',', validRows: 0, invalidRows: 0 };

    // Detect delimiter
    const firstLine = lines[0];
    const tabCount = (firstLine.match(/\t/g) || []).length;
    const semiCount = (firstLine.match(/;/g) || []).length;
    const commaCount = (firstLine.match(/,/g) || []).length;
    
    let delimiter = ',';
    if (tabCount > commaCount && tabCount > semiCount) delimiter = '\t';
    else if (semiCount > commaCount) delimiter = ';';

    const parseRow = (line: string): string[] => {
      const values: string[] = [];
      let val = '';
      let inQ = false;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '"') {
          if (inQ && line[i + 1] === '"') { val += '"'; i++; }
          else inQ = !inQ;
        } else if (c === delimiter && !inQ) {
          values.push(val.trim());
          val = '';
        } else {
          val += c;
        }
      }
      values.push(val.trim());
      return values;
    };

    const headers = parseRow(lines[0]).map((h, idx) =>
      idx === 0 ? h.replace(/^\uFEFF/, '') : h
    );
    const rows: string[][] = [];
    let validRows = 0;
    let invalidRows = 0;

    for (let i = 1; i < Math.min(lines.length, 6); i++) {
      const row = parseRow(lines[i]);
      rows.push(row);
    }

    // Count valid/invalid based on having data
    for (let i = 1; i < lines.length; i++) {
      const row = parseRow(lines[i]);
      if (row.some(v => v.trim())) validRows++;
      else invalidRows++;
    }

    return { headers, rows, delimiter, validRows, invalidRows };
  }, []);

  // Extract student ID from filename
  const extractStudentId = (filename: string): string => {
    const name = filename.replace(/\\/g, '/').split('/').pop() || '';
    const match = name.match(/^(\d{5,10})/);
    return match ? match[1] : 'unknown';
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    const fileName = selectedFile.name.toLowerCase();
    const isCSV = fileName.endsWith('.csv') || fileName.endsWith('.tsv');
    const isZIP = fileName.endsWith('.zip');
    const isExcel = fileName.endsWith('.xlsx') || fileName.endsWith('.xls');

    if (!isCSV && !isZIP && !isExcel) {
      toast.error(t('يرجى اختيار ملف CSV أو ZIP أو Excel', 'Please select a CSV, ZIP or Excel file'));
      return;
    }

    setSummary(null);
    setFileStatuses([]);
    setPreviewData(null);

    try {
      if (isCSV) {
        const text = await selectedFile.text();
        const studentId = extractStudentId(selectedFile.name);
        
        setCsvContents(new Map([[selectedFile.name, text]]));
        setZipFile(null);
        setSelectedFileName(selectedFile.name);
        setPreviewData(parseCSVPreview(text));
        setFileStatuses([{
          fileName: selectedFile.name,
          studentId,
          status: 'pending',
          recordsCount: 0,
        }]);
        
      } else if (isExcel) {
        setProgressMessage(t('جاري قراءة ملف Excel...', 'Reading Excel file...'));
        setProgress(20);

        const arrayBuffer = await selectedFile.arrayBuffer();
        const csvText = excelToCsv(arrayBuffer);
        const studentId = extractStudentId(selectedFile.name);

        setCsvContents(new Map([[selectedFile.name, csvText]]));
        setZipFile(null);
        setSelectedFileName(selectedFile.name);
        setPreviewData(parseCSVPreview(csvText));
        setFileStatuses([
          {
            fileName: selectedFile.name,
            studentId,
            status: 'pending',
            recordsCount: 0,
          },
        ]);

        setProgress(0);
        setProgressMessage('');
        toast.success(t('تم تحويل ملف Excel إلى CSV', 'Excel converted to CSV'));

      } else if (isZIP) {
        setProgressMessage(t('جاري فك ضغط الملف...', 'Extracting ZIP file...'));
        setProgress(10);
        setZipFile(selectedFile);
        
        const zip = new JSZip();
        const contents = await zip.loadAsync(selectedFile);
        
        // Support CSV, TSV and Excel files inside ZIP
        const fileNames = Object.keys(contents.files).filter(name => {
          const lower = name.toLowerCase();
          return (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.xlsx') || lower.endsWith('.xls')) 
            && !name.startsWith('__MACOSX') 
            && !contents.files[name].dir;
        });

        setProgress(30);
        setProgressMessage(t(`تم العثور على ${fileNames.length} ملف`, `Found ${fileNames.length} files`));

        const newContents = new Map<string, string>();
        const statuses: FileImportStatus[] = [];

        for (let i = 0; i < fileNames.length; i++) {
          const fName = fileNames[i];
          const lower = fName.toLowerCase();
          
          if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
            // Convert Excel file inside ZIP to CSV
            const arrayBuffer = await contents.files[fName].async('arraybuffer');
            const csvText = excelToCsv(arrayBuffer);
            newContents.set(fName, csvText);
          } else {
            // CSV/TSV file
            const text = await contents.files[fName].async('text');
            newContents.set(fName, text);
          }
          
          statuses.push({
            fileName: fName,
            studentId: extractStudentId(fName),
            status: 'pending',
            recordsCount: 0,
          });
          
          setProgress(30 + (i / fileNames.length) * 40);
        }

        setCsvContents(newContents);
        setFileStatuses(statuses);

        // Preview first file
        if (fileNames.length > 0) {
          const firstFile = fileNames[0];
          const firstContent = newContents.get(firstFile);
          if (firstContent) {
            setSelectedFileName(firstFile);
            setPreviewData(parseCSVPreview(firstContent));
          } else {
            setSelectedFileName(firstFile);
          }
        }

        setProgress(0);
        setProgressMessage('');
        
        const csvCount = fileNames.filter(f => f.toLowerCase().endsWith('.csv') || f.toLowerCase().endsWith('.tsv')).length;
        const excelCount = fileNames.filter(f => f.toLowerCase().endsWith('.xlsx') || f.toLowerCase().endsWith('.xls')).length;
        
        toast.success(t(
          `تم فك الضغط: ${csvCount} ملف CSV، ${excelCount} ملف Excel`,
          `Extracted: ${csvCount} CSV files, ${excelCount} Excel files`
        ));
      }
    } catch (error) {
      console.error('File processing error:', error);
      toast.error(t('فشل في قراءة الملف', 'Failed to read file'));
      setProgress(0);
      setProgressMessage('');
    }
  };

  const requestCancel = () => {
    cancelRef.current = true;
    setCancelRequested(true);
    toast.message(t('جاري إيقاف الاستيراد...', 'Stopping import...'));
  };

  const rollbackLastImport = async () => {
    if (!summary?.importLogId) return;

    setIsRollbacking(true);
    try {
      const { data, error } = await supabase.functions.invoke('import-student-records', {
        body: {
          action: 'rollback',
          importLogId: summary.importLogId,
        },
      });

      if (error) throw error;

      const deleted = data?.deleted || 0;
      toast.success(
        t(`تم حذف ${deleted} سجل من هذا الاستيراد`, `Deleted ${deleted} records from this import`)
      );

      // Refresh local state
      setSummary(null);
      setFileStatuses([]);
      setPreviewData(null);
      setSelectedFileName('');
      setZipFile(null);
      setCsvContents(new Map());
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Rollback failed';
      toast.error(t('فشل حذف الاستيراد', 'Rollback failed'), { description: msg });
    } finally {
      setIsRollbacking(false);
    }
  };

  const handleImport = async () => {
    if (csvContents.size === 0) {
      toast.error(t('يرجى اختيار ملف أولاً', 'Please select a file first'));
      return;
    }

    cancelRef.current = false;
    setCancelRequested(false);
    setIsImporting(true);
    setProgress(5);
    setProgressMessage(t('جاري التحضير...', 'Preparing...'));

    try {
      // Determine file type
      const fileName = zipFile?.name || selectedFileName;
      const fileType = zipFile ? 'zip' : (fileName.toLowerCase().endsWith('.xlsx') || fileName.toLowerCase().endsWith('.xls') ? 'excel' : 'csv');
      
      // Create import log
      const { data: logData, error: logError } = await supabase
        .from('import_logs')
        .insert({
          user_id: (await supabase.auth.getUser()).data.user?.id,
          file_name: fileName,
          file_type: fileType,
          total_records: 0,
          status: 'processing',
        })
        .select('id')
        .single();

      if (logError) {
        console.error('Failed to create import log:', logError);
      }

      const importLogId = logData?.id;
      const entries = Array.from(csvContents.entries());
      let totalInserted = 0;
      let totalParsedRows = 0;
      let totalDuplicatesSkipped = 0;
      let successFiles = 0;
      let failedFiles = 0;
      let skippedFiles = 0;

      for (let i = 0; i < entries.length; i++) {
        if (cancelRef.current) break;

        const [fileName, csvData] = entries[i];
        const studentId = extractStudentId(fileName);

        setProgressMessage(
          t(
            `جاري استيراد ${i + 1} من ${entries.length}: ${fileName}`,
            `Importing ${i + 1} of ${entries.length}: ${fileName}`
          )
        );
        setProgress(5 + ((i / entries.length) * 90));

        // Update status to importing
        setFileStatuses(prev =>
          prev.map(f => (f.fileName === fileName ? { ...f, status: 'importing' as const } : f))
        );

        try {
          // Log the data being sent for debugging
          console.log(`Sending file ${fileName}, csvData length: ${csvData?.length || 0}`);
          
          if (!csvData || csvData.trim().length === 0) {
            throw new Error('CSV data is empty');
          }
          
          const { data, error } = await supabase.functions.invoke('import-student-records', {
            body: {
              csvData,
              fileName,
              importLogId,
              useFilenameAsStudentId: true,
            },
          });

          if (error) throw error;

          const inserted = data?.inserted || 0;
          const parsedRows = data?.parsed_rows || 0;
          const duplicatesSkipped = data?.duplicates_skipped || 0;

          totalInserted += inserted;
          totalParsedRows += parsedRows;
          totalDuplicatesSkipped += duplicatesSkipped;

          if (data?.success && inserted > 0) {
            successFiles++;
            setFileStatuses(prev =>
              prev.map(f =>
                f.fileName === fileName
                  ? {
                      ...f,
                      status: 'success' as const,
                      recordsCount: inserted,
                      parsedRows,
                      duplicatesSkipped,
                      studentId: data.studentId || studentId,
                    }
                  : f
              )
            );
          } else if (inserted === 0) {
            skippedFiles++;
            setFileStatuses(prev =>
              prev.map(f =>
                f.fileName === fileName
                  ? {
                      ...f,
                      status: 'skipped' as const,
                      parsedRows,
                      duplicatesSkipped,
                      error: data?.error || 'No records inserted',
                    }
                  : f
              )
            );
          }
        } catch (err) {
          failedFiles++;
          const errorMsg = err instanceof Error ? err.message : 'Unknown error';
          setFileStatuses(prev =>
            prev.map(f =>
              f.fileName === fileName
                ? {
                    ...f,
                    status: 'failed' as const,
                    error: errorMsg,
                  }
                : f
            )
          );
        }
      }

      const wasCancelled = cancelRef.current;

      // Update import log
      if (importLogId) {
        await supabase
          .from('import_logs')
          .update({
            total_records: totalParsedRows,
            successful_records: successFiles,
            failed_records: failedFiles,
            inserted_records: totalInserted,
            parsed_rows: totalParsedRows,
            duplicates_merged: totalDuplicatesSkipped,
            status: wasCancelled
              ? 'cancelled'
              : failedFiles === 0
                ? 'completed'
                : 'completed_with_errors',
            completed_at: new Date().toISOString(),
          })
          .eq('id', importLogId);
      }

      if (wasCancelled) {
        setProgressMessage(t('تم إيقاف الاستيراد', 'Import stopped'));
        toast.message(t('تم إيقاف الاستيراد', 'Import stopped'));
      }

      setProgress(100);
      setSummary({
        totalFiles: entries.length,
        successFiles,
        failedFiles,
        skippedFiles,
        totalRecords: totalInserted,
        totalParsedRows,
        totalDuplicatesSkipped,
        importLogId,
      });

      if (successFiles > 0) {
        toast.success(
          t(
            `تم استيراد ${totalInserted} سجل من ${successFiles} ملف`,
            `Imported ${totalInserted} records from ${successFiles} files`
          )
        );
      }
    } catch (error) {
      console.error('Import error:', error);
      toast.error(t('فشل الاستيراد', 'Import failed'));
    } finally {
      setIsImporting(false);
      setProgressMessage('');
    }
  };

  const retryFailed = async () => {
    const failedFiles = fileStatuses.filter(f => f.status === 'failed');
    if (failedFiles.length === 0) return;

    setIsImporting(true);
    let successCount = 0;

    for (const file of failedFiles) {
      const csvData = csvContents.get(file.fileName);
      if (!csvData) continue;

      setFileStatuses(prev => prev.map(f => 
        f.fileName === file.fileName ? { ...f, status: 'importing' as const } : f
      ));

      try {
        const { data, error } = await supabase.functions.invoke('import-student-records', {
          body: { 
            csvData, 
            fileName: file.fileName,
            useFilenameAsStudentId: true,
          },
        });

        if (error) throw error;

        if (data?.success && data?.inserted > 0) {
          successCount++;
          setFileStatuses(prev => prev.map(f => 
            f.fileName === file.fileName ? { 
              ...f, 
              status: 'success' as const, 
              recordsCount: data.inserted,
            } : f
          ));
        }
      } catch (err) {
        setFileStatuses(prev => prev.map(f => 
          f.fileName === file.fileName ? { 
            ...f, 
            status: 'failed' as const, 
            error: err instanceof Error ? err.message : 'Unknown error',
          } : f
        ));
      }
    }

    setIsImporting(false);
    if (successCount > 0) {
      toast.success(t(`تم إعادة استيراد ${successCount} ملف بنجاح`, `Successfully re-imported ${successCount} files`));
    }
  };

  const downloadErrorsCSV = () => {
    const errors = fileStatuses.filter(f => f.status === 'failed' || f.status === 'skipped');
    if (errors.length === 0) return;

    const csv = 'file_name,student_id,status,error\n' + 
      errors.map(e => `"${e.fileName}","${e.studentId}","${e.status}","${e.error || ''}"`).join('\n');
    
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'import_errors.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadTemplate = () => {
    const headers = [
      'student_id', 'course_code', 'course_name', 'letter_grade', 'semester',
      'academic_year', 'cumulative_gpa_points', 'final_grade', 'course_credits',
      'college', 'major', 'total_completed_hours',
    ];
    const example = [
      '4210380', 'CS101', 'البرمجة', 'A', 'الفصل الأول',
      '2024/2025', '3.5', '92', '3',
      'كلية الهندسة المعلوماتية', 'هندسة البرمجيات', '45',
    ];
    const csv = headers.join(',') + '\n' + example.join(',');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const getStatusIcon = (status: FileImportStatus['status']) => {
    switch (status) {
      case 'success': return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'failed': return <XCircle className="w-4 h-4 text-red-500" />;
      case 'skipped': return <AlertCircle className="w-4 h-4 text-yellow-500" />;
      case 'importing': return <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />;
      default: return <div className="w-4 h-4 rounded-full bg-muted" />;
    }
  };

  // Load import logs
  const loadImportLogs = useCallback(async () => {
    console.log('=== loadImportLogs function called ===');
    setLogsLoading(true);
    try {
      console.log('Loading import logs...');
      
      // Load current records count
      const { count: recordsCount, error: countError } = await supabase
        .from('student_academic_records')
        .select('*', { count: 'exact', head: true });
      
      if (countError) {
        console.error('Error loading records count:', countError);
      } else {
        console.log('Current records count:', recordsCount);
        setCurrentRecordsCount(recordsCount || 0);
      }

      // Load import logs with filters
      console.log('Building query with filters:', filters);
      let query = supabase
        .from('import_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (filters.status !== 'all') {
        if (filters.status === 'completed') {
          // Include both 'completed' and 'completed_with_errors'
          query = query.in('status', ['completed', 'completed_with_errors']);
        } else {
          query = query.eq('status', filters.status);
        }
      }
      if (filters.search) {
        query = query.ilike('file_name', `%${filters.search}%`);
      }
      if (filters.dateFrom) {
        query = query.gte('created_at', filters.dateFrom);
      }
      if (filters.dateTo) {
        query = query.lte('created_at', filters.dateTo + 'T23:59:59');
      }

      const { data, error } = await query;

      if (error) {
        console.error('Import logs query error:', error);
        console.error('Error details:', JSON.stringify(error, null, 2));
        toast.error(t('فشل تحميل سجل الاستيراد', 'Failed to load import logs'), {
          description: error.message || String(error)
        });
        throw error;
      }
      
      console.log('Loaded import logs:', data?.length || 0);
      console.log('Import logs data:', data);
      setImportLogs(data || []);
      
      if (!data || data.length === 0) {
        console.log('No import logs found in database');
        // Check if table exists and has any data at all
        const { count } = await supabase
          .from('import_logs')
          .select('*', { count: 'exact', head: true });
        console.log('Total import_logs count:', count);
      } else {
        toast.success(t(`تم تحميل ${data.length} سجل استيراد`, `Loaded ${data.length} import logs`));
      }
    } catch (error) {
      console.error('Error loading import logs:', error);
      toast.error(t('فشل تحميل سجل الاستيراد', 'Failed to load import logs'), {
        description: error instanceof Error ? error.message : String(error)
      });
      setImportLogs([]);
    } finally {
      setLogsLoading(false);
      console.log('=== loadImportLogs finished ===');
    }
  }, [filters]);

  // Load log details (file logs)
  const loadLogDetails = async (logId: string) => {
    try {
      const { data, error } = await supabase
        .from('import_file_logs')
        .select('*')
        .eq('import_log_id', logId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setLogDetails(data || []);
    } catch (error) {
      console.error('Error loading log details:', error);
      toast.error(t('فشل تحميل التفاصيل', 'Failed to load details'));
    }
  };

  // Load records with filters
  const loadRecords = async () => {
    setRecordsLoading(true);
    try {
      let query = supabase
        .from('student_academic_records')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(recordsFilters.offset, recordsFilters.offset + recordsFilters.limit - 1);

      if (recordsFilters.studentId) {
        query = query.ilike('student_id', `%${recordsFilters.studentId}%`);
      }
      if (recordsFilters.courseCode) {
        query = query.ilike('course_code', `%${recordsFilters.courseCode}%`);
      }
      if (recordsFilters.semester) {
        query = query.eq('semester', recordsFilters.semester);
      }
      if (recordsFilters.academicYear) {
        query = query.eq('academic_year', recordsFilters.academicYear);
      }
      if (recordsFilters.letterGrade) {
        query = query.eq('letter_grade', recordsFilters.letterGrade);
      }

      const { data, error } = await query;

      if (error) throw error;
      
      if (data && data.length > 0) {
        setRecords(data);
        // Extract columns from first record
        setRecordsColumns(Object.keys(data[0]));
      } else {
        setRecords([]);
        setRecordsColumns([]);
      }
    } catch (error) {
      console.error('Error loading records:', error);
      toast.error(t('فشل تحميل السجلات', 'Failed to load records'));
    } finally {
      setRecordsLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Tabs defaultValue="import" className="w-full" onValueChange={(value) => {
        console.log('Tab changed to:', value);
        setActiveTab(value);
        if (value === 'logs') {
          console.log('Loading import logs from tab change...');
          setTimeout(() => loadImportLogs(), 100);
        }
      }}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="import">{t('استيراد', 'Import')}</TabsTrigger>
          <TabsTrigger value="preview" disabled={!previewData}>{t('معاينة', 'Preview')}</TabsTrigger>
          <TabsTrigger value="status" disabled={fileStatuses.length === 0}>{t('الحالة', 'Status')}</TabsTrigger>
          <TabsTrigger value="logs">
            <Clock className="w-4 h-4 ml-2" />
            {t('سجل الاستيراد', 'Import Logs')}
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="import" className="space-y-6">
          {/* Upload Card */}
          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Upload className="w-5 h-5" />
                {t('استيراد السجلات الأكاديمية', 'Import Academic Records')}
              </CardTitle>
              <CardDescription>
                {t(
                  'ارفع ملف CSV واحد (يحوي student_id) أو ملف ZIP يحتوي ملفات CSV (اسم كل ملف = الرقم الجامعي)',
                  'Upload a single CSV (with student_id) or a ZIP containing CSV files (filename = student ID)'
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* File Upload */}
              <div
                onClick={() => !isImporting && fileInputRef.current?.click()}
                className={`border-2 border-dashed border-border/50 rounded-lg p-8 text-center transition-colors ${
                  isImporting ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:border-primary/50 hover:bg-muted/20'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.tsv,.zip,.xlsx,.xls"
                  onChange={handleFileSelect}
                  className="hidden"
                  disabled={isImporting}
                />
                {zipFile || selectedFileName ? (
                  <Archive className="w-12 h-12 mx-auto text-primary mb-4" />
                ) : (
                  <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                )}
                <p className="text-lg font-medium mb-1">
                  {zipFile?.name || selectedFileName || t('اسحب ملف CSV أو ZIP هنا', 'Drop CSV or ZIP file here')}
                </p>
                <p className="text-sm text-muted-foreground">
                  {fileStatuses.length > 0 
                    ? t(`${fileStatuses.length} ملف جاهز للاستيراد`, `${fileStatuses.length} files ready to import`)
                    : t('اسم الملف يجب أن يكون الرقم الجامعي (مثال: 4220212.csv)', 'Filename must be student ID (e.g., 4220212.csv)')}
                </p>
              </div>

              {/* Progress */}
              {(isImporting || progressMessage) && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {progressMessage}
                    </span>
                    <span>{Math.round(progress)}%</span>
                  </div>
                  <Progress value={progress} />
                </div>
              )}

              {/* Summary */}
              {summary && (
                <Card className="border-primary/20 bg-primary/5">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-lg flex items-center gap-2">
                      {summary.failedFiles === 0 ? (
                        <CheckCircle className="w-5 h-5 text-green-500" />
                      ) : (
                        <AlertCircle className="w-5 h-5 text-destructive" />
                      )}
                      {t('تقرير الاستيراد', 'Import Report')}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Main stats */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="bg-background rounded-lg p-3 text-center">
                        <div className="text-2xl font-bold text-primary">{summary.totalRecords}</div>
                        <div className="text-xs text-muted-foreground">{t('سجل مستورد', 'Records imported')}</div>
                      </div>
                      <div className="bg-background rounded-lg p-3 text-center">
                        <div className="text-2xl font-bold">{summary.totalParsedRows}</div>
                        <div className="text-xs text-muted-foreground">{t('صف مقروء', 'Rows parsed')}</div>
                      </div>
                      <div className="bg-background rounded-lg p-3 text-center">
                        <div className="text-2xl font-bold text-yellow-500">{summary.totalDuplicatesSkipped}</div>
                        <div className="text-xs text-muted-foreground">{t('مكرر (تم دمجه)', 'Duplicates merged')}</div>
                      </div>
                      <div className="bg-background rounded-lg p-3 text-center">
                        <div className="text-2xl font-bold">{summary.totalFiles}</div>
                        <div className="text-xs text-muted-foreground">{t('ملف', 'Files')}</div>
                      </div>
                    </div>

                    {/* File stats */}
                    <div className="flex flex-wrap gap-2">
                      <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
                        {summary.successFiles} {t('نجح', 'success')}
                      </Badge>
                      {summary.failedFiles > 0 && (
                        <Badge variant="destructive">
                          {summary.failedFiles} {t('فشل', 'failed')}
                        </Badge>
                      )}
                      {summary.skippedFiles > 0 && (
                        <Badge className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">
                          {summary.skippedFiles} {t('تخطي', 'skipped')}
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Actions */}
              <div className="flex flex-wrap gap-3">
                <Button
                  onClick={handleImport}
                  disabled={fileStatuses.length === 0 || isImporting}
                  className="flex-1"
                  size="lg"
                >
                  {isImporting ? (
                    <>
                      <Loader2 className="w-4 h-4 ml-2 animate-spin" />
                      {t('جاري الاستيراد...', 'Importing...')}
                    </>
                  ) : (
                    <>
                      <Database className="w-4 h-4 ml-2" />
                      {t('بدء الاستيراد', 'Start Import')}
                    </>
                  )}
                </Button>

                {isImporting && (
                  <Button
                    variant="outline"
                    onClick={requestCancel}
                    disabled={cancelRequested}
                    size="lg"
                  >
                    <XCircle className="w-4 h-4 ml-2" />
                    {cancelRequested ? t('جاري الإيقاف...', 'Stopping...') : t('إيقاف', 'Stop')}
                  </Button>
                )}
                
                {fileStatuses.some(f => f.status === 'failed') && (
                  <Button variant="outline" onClick={retryFailed} disabled={isImporting}>
                    <RotateCcw className="w-4 h-4 ml-2" />
                    {t('إعادة الفاشل', 'Retry Failed')}
                  </Button>
                )}

                {summary?.importLogId && (
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="destructive" disabled={isImporting || isRollbacking}>
                        <XCircle className="w-4 h-4 ml-2" />
                        {t('حذف هذا الاستيراد', 'Delete this import')}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>{t('تأكيد حذف الاستيراد', 'Confirm rollback')}</AlertDialogTitle>
                        <AlertDialogDescription>
                          {t(
                            'سيتم حذف السجلات التي تم إنشاؤها بواسطة هذا الاستيراد فقط. لا يمكن التراجع عن العملية.',
                            'This will delete only records created by this import. This action cannot be undone.'
                          )}
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>{t('إلغاء', 'Cancel')}</AlertDialogCancel>
                        <AlertDialogAction onClick={rollbackLastImport}>
                          {isRollbacking ? t('جاري الحذف...', 'Deleting...') : t('تأكيد الحذف', 'Confirm delete')}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                )}

                <Button variant="outline" onClick={downloadTemplate}>
                  <Download className="w-4 h-4 ml-2" />
                  {t('قالب', 'Template')}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="preview">
          {previewData && (
            <Card className="bg-card/50 backdrop-blur-sm border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Eye className="w-5 h-5" />
                  {t('معاينة الملف', 'File Preview')}: {selectedFileName}
                </CardTitle>
                <CardDescription className="flex gap-4">
                  <span>{t('الفاصل:', 'Delimiter:')} <Badge variant="outline">{previewData.delimiter === '\t' ? 'TAB' : previewData.delimiter}</Badge></span>
                  <span>{t('صفوف صالحة:', 'Valid rows:')} <Badge className="bg-green-500/10 text-green-500">{previewData.validRows}</Badge></span>
                  <span>{t('صفوف فارغة:', 'Empty rows:')} <Badge variant="secondary">{previewData.invalidRows}</Badge></span>
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-64">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        {previewData.headers.map((h, i) => (
                          <TableHead key={i} className="text-xs">{h}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {previewData.rows.map((row, i) => (
                        <TableRow key={i}>
                          {row.map((cell, j) => (
                            <TableCell key={j} className="text-xs">{cell.slice(0, 30)}</TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="status">
          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle>{t('حالة الملفات', 'File Status')}</CardTitle>
                  <CardDescription>{fileStatuses.length} {t('ملف', 'files')}</CardDescription>
                </div>
                {fileStatuses.some(f => f.status === 'failed' || f.status === 'skipped') && (
                  <Button variant="outline" size="sm" onClick={downloadErrorsCSV}>
                    <Download className="w-4 h-4 ml-2" />
                    {t('تنزيل الأخطاء', 'Download Errors')}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-96">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-10"></TableHead>
                      <TableHead>{t('الملف', 'File')}</TableHead>
                      <TableHead>{t('الرقم الجامعي', 'Student ID')}</TableHead>
                      <TableHead>{t('صفوف', 'Rows')}</TableHead>
                      <TableHead>{t('مستورد', 'Imported')}</TableHead>
                      <TableHead>{t('مكرر', 'Dupes')}</TableHead>
                      <TableHead>{t('الحالة', 'Status')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {fileStatuses.map((file, i) => (
                      <TableRow key={i}>
                        <TableCell>{getStatusIcon(file.status)}</TableCell>
                        <TableCell className="font-mono text-xs max-w-48 truncate">{file.fileName}</TableCell>
                        <TableCell className="font-mono">{file.studentId}</TableCell>
                        <TableCell>{file.parsedRows || '-'}</TableCell>
                        <TableCell className="text-green-600">{file.recordsCount || '-'}</TableCell>
                        <TableCell className="text-yellow-600">{file.duplicatesSkipped || '-'}</TableCell>
                        <TableCell>
                          {file.error ? (
                            <span className="text-xs text-red-500 max-w-32 truncate block" title={file.error}>{file.error}</span>
                          ) : (
                            <Badge variant={file.status === 'success' ? 'default' : 'secondary'}>{file.status}</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logs" className="space-y-6">
          {/* Current Records Count */}
          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="w-5 h-5" />
                {t('عدد السجلات الحالي في قاعدة البيانات', 'Current Records in Database')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-4xl font-bold text-primary">
                {currentRecordsCount !== null ? currentRecordsCount.toLocaleString() : '...'}
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                {t('إجمالي السجلات الأكاديمية المحفوظة', 'Total academic records stored')}
              </p>
            </CardContent>
          </Card>

          {/* Filters */}
          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Filter className="w-5 h-5" />
                {t('فلترة السجلات', 'Filter Logs')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="relative">
                  <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    placeholder={t('بحث في اسم الملف...', 'Search file name...')}
                    value={filters.search}
                    onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                    className="pr-10"
                  />
                </div>
                <Select value={filters.status} onValueChange={(value) => setFilters({ ...filters, status: value })}>
                  <SelectTrigger>
                    <SelectValue placeholder={t('الحالة', 'Status')} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('الكل', 'All')}</SelectItem>
                    <SelectItem value="completed">{t('مكتمل', 'Completed')}</SelectItem>
                    <SelectItem value="completed_with_errors">{t('مكتمل مع أخطاء', 'Completed with Errors')}</SelectItem>
                    <SelectItem value="processing">{t('قيد المعالجة', 'Processing')}</SelectItem>
                    <SelectItem value="cancelled">{t('ملغي', 'Cancelled')}</SelectItem>
                    <SelectItem value="failed">{t('فشل', 'Failed')}</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  type="date"
                  placeholder={t('من تاريخ', 'From date')}
                  value={filters.dateFrom}
                  onChange={(e) => setFilters({ ...filters, dateFrom: e.target.value })}
                />
                <Input
                  type="date"
                  placeholder={t('إلى تاريخ', 'To date')}
                  value={filters.dateTo}
                  onChange={(e) => setFilters({ ...filters, dateTo: e.target.value })}
                />
              </div>
              <div className="mt-4 flex gap-2">
                <Button onClick={loadImportLogs} variant="outline" size="sm">
                  <RefreshCw className="w-4 h-4 ml-2" />
                  {t('تحديث', 'Refresh')}
                </Button>
                <Button
                  onClick={() => {
                    setFilters({ search: '', status: 'all', dateFrom: '', dateTo: '' });
                    loadImportLogs();
                  }}
                  variant="outline"
                  size="sm"
                >
                  {t('إعادة تعيين', 'Reset')}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Import Logs Table */}
          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardHeader>
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle>{t('سجل عمليات الاستيراد', 'Import History')}</CardTitle>
                  <CardDescription>
                    {t('جميع عمليات الاستيراد المحفوظة', 'All saved import operations')}
                  </CardDescription>
                </div>
                <Button 
                  onClick={loadImportLogs} 
                  variant="outline" 
                  size="sm"
                  disabled={logsLoading}
                >
                  <RefreshCw className={`w-4 h-4 ml-2 ${logsLoading ? 'animate-spin' : ''}`} />
                  {logsLoading ? t('جاري التحميل...', 'Loading...') : t('تحديث', 'Refresh')}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {logsLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2 className="w-6 h-6 animate-spin" />
                </div>
              ) : importLogs.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Clock className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p className="text-lg font-medium mb-2">{t('لا توجد سجلات استيراد', 'No import logs found')}</p>
                  <p className="text-sm">
                    {t('لم يتم تنفيذ أي عملية استيراد بعد. قم بعملية استيراد أولاً من تبويب "استيراد"', 
                       'No import operations have been performed yet. Please perform an import first from the "Import" tab')}
                  </p>
                </div>
              ) : (
                <ScrollArea className="h-[600px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('التاريخ', 'Date')}</TableHead>
                        <TableHead>{t('الملف', 'File')}</TableHead>
                        <TableHead>{t('النوع', 'Type')}</TableHead>
                        <TableHead>{t('السجلات', 'Records')}</TableHead>
                        <TableHead>{t('المستورد', 'Inserted')}</TableHead>
                        <TableHead>{t('المقروء', 'Parsed')}</TableHead>
                        <TableHead>{t('المدمج', 'Merged')}</TableHead>
                        <TableHead>{t('الحالة', 'Status')}</TableHead>
                        <TableHead>{t('الإجراءات', 'Actions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {importLogs.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell className="text-xs">
                            {new Date(log.created_at).toLocaleString('ar-SA', {
                              year: 'numeric',
                              month: '2-digit',
                              day: '2-digit',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </TableCell>
                          <TableCell className="font-mono text-xs max-w-48 truncate" title={log.file_name}>
                            {log.file_name}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">{log.file_type}</Badge>
                          </TableCell>
                          <TableCell>{log.total_records?.toLocaleString() || log.parsed_rows?.toLocaleString() || 0}</TableCell>
                          <TableCell className="text-green-600 font-semibold">
                            {log.inserted_records?.toLocaleString() || log.successful_records?.toLocaleString() || 0}
                          </TableCell>
                          <TableCell>{log.parsed_rows?.toLocaleString() || log.total_records?.toLocaleString() || 0}</TableCell>
                          <TableCell className="text-yellow-600">
                            {log.duplicates_merged?.toLocaleString() || log.duplicatesSkipped?.toLocaleString() || 0}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                log.status === 'completed' ? 'default' :
                                log.status === 'completed_with_errors' ? 'secondary' :
                                log.status === 'processing' ? 'secondary' :
                                log.status === 'cancelled' ? 'outline' :
                                'destructive'
                              }
                            >
                              {log.status === 'completed' ? t('مكتمل', 'Completed') :
                               log.status === 'completed_with_errors' ? t('مكتمل مع أخطاء', 'Completed with Errors') :
                               log.status === 'processing' ? t('قيد المعالجة', 'Processing') :
                               log.status === 'cancelled' ? t('ملغي', 'Cancelled') :
                               t('فشل', 'Failed')}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedLog(log);
                                loadLogDetails(log.id);
                              }}
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              )}
            </CardContent>
          </Card>

          {/* Log Details Dialog */}
          {selectedLog && (
            <Card className="bg-card/50 backdrop-blur-sm border-border/50">
              <CardHeader>
                <div className="flex justify-between items-center">
                  <CardTitle>{t('تفاصيل الاستيراد', 'Import Details')}</CardTitle>
                  <Button variant="ghost" size="sm" onClick={() => setSelectedLog(null)}>
                    <XCircle className="w-4 h-4" />
                  </Button>
                </div>
                <CardDescription>
                  {selectedLog.file_name} - {new Date(selectedLog.created_at).toLocaleString()}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                  <div>
                    <p className="text-sm text-muted-foreground">{t('إجمالي السجلات', 'Total Records')}</p>
                    <p className="text-lg font-semibold">{selectedLog.total_records?.toLocaleString() || 0}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{t('مستورد', 'Inserted')}</p>
                    <p className="text-lg font-semibold text-green-600">
                      {selectedLog.inserted_records?.toLocaleString() || selectedLog.successful_records?.toLocaleString() || 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{t('مقروء', 'Parsed')}</p>
                    <p className="text-lg font-semibold">{selectedLog.parsed_rows?.toLocaleString() || 0}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{t('مدمج', 'Merged')}</p>
                    <p className="text-lg font-semibold text-yellow-600">
                      {selectedLog.duplicates_merged?.toLocaleString() || 0}
                    </p>
                  </div>
                </div>

                {logDetails.length > 0 && (
                  <div className="mt-4">
                    <h4 className="font-semibold mb-2">{t('ملفات الاستيراد', 'Import Files')}</h4>
                    <ScrollArea className="h-64">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>{t('الملف', 'File')}</TableHead>
                            <TableHead>{t('الطالب', 'Student')}</TableHead>
                            <TableHead>{t('السجلات', 'Records')}</TableHead>
                            <TableHead>{t('الحالة', 'Status')}</TableHead>
                            <TableHead>{t('خطأ', 'Error')}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {logDetails.map((detail) => (
                            <TableRow key={detail.id}>
                              <TableCell className="font-mono text-xs">{detail.file_name}</TableCell>
                              <TableCell className="font-mono">{detail.student_id}</TableCell>
                              <TableCell>{detail.records_count || 0}</TableCell>
                              <TableCell>
                                <Badge
                                  variant={
                                    detail.status === 'success' ? 'default' :
                                    detail.status === 'failed' ? 'destructive' :
                                    'secondary'
                                  }
                                >
                                  {detail.status}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-xs text-red-500 max-w-48 truncate" title={detail.error_message || ''}>
                                {detail.error_message || '-'}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </ScrollArea>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Records View */}
          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle>{t('عرض السجلات', 'View Records')}</CardTitle>
                <Button
                  variant="outline"
                  onClick={() => {
                    setRecordsView(!recordsView);
                    if (!recordsView) {
                      loadRecords();
                    }
                  }}
                >
                  {recordsView ? t('إخفاء', 'Hide') : t('عرض', 'Show')}
                </Button>
              </div>
            </CardHeader>
            {recordsView && (
              <CardContent className="space-y-4">
                {/* Records Filters */}
                <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                  <Input
                    placeholder={t('رقم الطالب', 'Student ID')}
                    value={recordsFilters.studentId}
                    onChange={(e) => setRecordsFilters({ ...recordsFilters, studentId: e.target.value })}
                  />
                  <Input
                    placeholder={t('رمز المقرر', 'Course Code')}
                    value={recordsFilters.courseCode}
                    onChange={(e) => setRecordsFilters({ ...recordsFilters, courseCode: e.target.value })}
                  />
                  <Input
                    placeholder={t('الفصل', 'Semester')}
                    value={recordsFilters.semester}
                    onChange={(e) => setRecordsFilters({ ...recordsFilters, semester: e.target.value })}
                  />
                  <Input
                    placeholder={t('السنة', 'Academic Year')}
                    value={recordsFilters.academicYear}
                    onChange={(e) => setRecordsFilters({ ...recordsFilters, academicYear: e.target.value })}
                  />
                  <Input
                    placeholder={t('الدرجة', 'Letter Grade')}
                    value={recordsFilters.letterGrade}
                    onChange={(e) => setRecordsFilters({ ...recordsFilters, letterGrade: e.target.value })}
                  />
                  <Select
                    value={recordsFilters.limit.toString()}
                    onValueChange={(value) => setRecordsFilters({ ...recordsFilters, limit: parseInt(value), offset: 0 })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                      <SelectItem value="200">200</SelectItem>
                      <SelectItem value="500">500</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex gap-2">
                  <Button onClick={loadRecords} size="sm">
                    <Search className="w-4 h-4 ml-2" />
                    {t('بحث', 'Search')}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setRecordsFilters({
                        studentId: '',
                        courseCode: '',
                        semester: '',
                        academicYear: '',
                        letterGrade: '',
                        limit: 100,
                        offset: 0,
                      });
                      loadRecords();
                    }}
                    size="sm"
                  >
                    {t('إعادة تعيين', 'Reset')}
                  </Button>
                </div>

                {/* Records Table */}
                {recordsLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-6 h-6 animate-spin" />
                  </div>
                ) : records.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Database className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>{t('لا توجد سجلات', 'No records found')}</p>
                  </div>
                ) : (
                  <ScrollArea className="h-[500px] border rounded-lg">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          {recordsColumns.map((col) => (
                            <TableHead key={col} className="text-xs">
                              {col}
                            </TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {records.map((record, idx) => (
                          <TableRow key={idx}>
                            {recordsColumns.map((col) => (
                              <TableCell key={col} className="text-xs max-w-32 truncate" title={String(record[col] || '')}>
                                {String(record[col] || '-')}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                )}

                {/* Pagination */}
                {records.length > 0 && (
                  <div className="flex justify-between items-center">
                    <p className="text-sm text-muted-foreground">
                      {t('عرض', 'Showing')} {recordsFilters.offset + 1} - {recordsFilters.offset + records.length} {t('من', 'of')} {currentRecordsCount || '...'}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={recordsFilters.offset === 0}
                        onClick={() => {
                          setRecordsFilters({ ...recordsFilters, offset: Math.max(0, recordsFilters.offset - recordsFilters.limit) });
                          loadRecords();
                        }}
                      >
                        {t('السابق', 'Previous')}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={records.length < recordsFilters.limit}
                        onClick={() => {
                          setRecordsFilters({ ...recordsFilters, offset: recordsFilters.offset + recordsFilters.limit });
                          loadRecords();
                        }}
                      >
                        {t('التالي', 'Next')}
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      {/* Info */}
      <Card className="bg-card/50 backdrop-blur-sm border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileText className="w-4 h-4" />
            {t('تعليمات الاستيراد', 'Import Instructions')}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>• {t('يمكنك رفع ملف CSV واحد يحتوي student_id أو رفع ملف ZIP يحتوي عدة ملفات CSV دفعة واحدة', 'You can upload a single CSV with student_id, or a ZIP containing multiple CSV files')}</p>
          <p>• {t('في ZIP: اسم كل ملف CSV يفضّل أن يكون الرقم الجامعي (مثال: 4220212.csv)', 'In ZIP: each CSV filename should be the student ID (e.g., 4220212.csv)')}</p>
          <p>• {t('الملفات التي تفشل يمكن إعادة محاولتها بشكل منفصل', 'Failed files can be retried separately')}</p>
          <p>• {t('الطالب يرى بياناته فقط - المرشد يرى طلابه - الإدمن يرى الكل', 'Student sees own data - Advisor sees assigned students - Admin sees all')}</p>
        </CardContent>
      </Card>
    </div>
  );
};
