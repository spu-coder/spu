import { useState, useRef, useCallback, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Upload, FileText, CheckCircle, AlertCircle, Loader2, Download, 
  Archive, Play, Pause, XCircle, History, RefreshCw, StopCircle, Trash2
} from 'lucide-react';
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
import { useLanguageStore } from '@/stores/languageStore';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import JSZip from 'jszip';
import { excelToCsv, extractStudentId, isExcelFile } from '@/utils/excelParser';
import { importStorage, type ImportState } from '@/utils/importStorage';

interface ImportResult {
  success: boolean;
  message: string;
  total_records: number;
  inserted: number;
  unique_students: number;
  errors?: string[];
}

interface FileInfo {
  name: string;
  size: number;
  sourceType: 'zip' | 'csv' | 'xlsx';
  csvFiles: { name: string; studentId: string; content?: string; processed?: boolean; chunksProcessed?: number; totalChunks?: number }[];
}

interface BatchProgress {
  currentFile: number;
  totalFiles: number;
  currentBatch: number;
  totalBatches: number;
  processedRecords: number;
  insertedRecords: number;
  currentStudentId: string;
  errors: string[];
  startTime: number;
  elapsedTime: number;
  estimatedTimeRemaining: number;
  speed: number; // records per second
}

interface ImportLog {
  id: string;
  file_name: string;
  status: string;
  total_records: number;
  successful_records: number;
  failed_records: number;
  created_at: string;
  completed_at: string | null;
  errors: any;
}

const ROWS_PER_CHUNK = 5000; // Larger chunks = fewer requests, faster processing
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;
const PARALLEL_REQUESTS = 3; // Process multiple chunks in parallel for speed
const STORAGE_SAVE_INTERVAL = 5000; // Save state every 5 seconds

export function UnifiedImport() {
  const { t } = useLanguageStore();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [fileInfo, setFileInfo] = useState<FileInfo | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [overwrite, setOverwrite] = useState(true);
  const [batchProgress, setBatchProgress] = useState<BatchProgress | null>(null);
  const [importLogs, setImportLogs] = useState<ImportLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [canResume, setCanResume] = useState(false);
  const [importId, setImportId] = useState<string | null>(null);
  
  const pauseRef = useRef(false);
  const abortRef = useRef(false);
  const zipRef = useRef<JSZip | null>(null);
  const storageSaveIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const importStateRef = useRef<ImportState | null>(null);

  // Load import logs
  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const { data, error } = await supabase
        .from('import_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      
      if (!error && data) {
        setImportLogs(data as ImportLog[]);
      }
    } catch (err) {
      console.error('Failed to load logs:', err);
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
    checkForResumableImport();
  }, [loadLogs]);

  // Check for resumable import on mount
  const checkForResumableImport = async () => {
    try {
      await importStorage.init();
      const activeState = await importStorage.getActiveState();
      if (activeState && (activeState.status === 'paused' || activeState.status === 'running')) {
        setCanResume(true);
        setImportId(activeState.id);
        // Restore file info
        setFileInfo({
          name: activeState.fileInfo.name,
          size: activeState.fileInfo.size,
          sourceType: activeState.fileInfo.sourceType,
          csvFiles: activeState.fileInfo.files.map(f => ({
            name: f.name,
            studentId: f.studentId,
            processed: f.processed,
            chunksProcessed: f.chunksProcessed,
            totalChunks: f.totalChunks,
          })),
        });
        // Restore progress
        setBatchProgress({
          currentFile: activeState.progress.currentFile,
          totalFiles: activeState.progress.totalFiles,
          currentBatch: 0,
          totalBatches: 0,
          processedRecords: activeState.progress.processedRecords,
          insertedRecords: activeState.progress.insertedRecords,
          currentStudentId: '',
          errors: activeState.progress.errors,
          startTime: activeState.progress.startTime,
          elapsedTime: Date.now() - activeState.progress.startTime,
          estimatedTimeRemaining: 0,
          speed: 0,
        });
        setOverwrite(activeState.settings.overwrite);
        toast.info(t('تم العثور على استيراد متوقف. يمكنك الاستئناف.', 'Found paused import. You can resume.'));
      }
    } catch (err) {
      console.error('Failed to check for resumable import:', err);
    }
  };

  // Clear all academic records
  const handleClearAllRecords = async () => {
    setIsClearing(true);
    try {
      const { data, error } = await supabase.functions.invoke('import-student-records', {
        body: { action: 'clear_all' },
      });
      if (error) throw error;
      const deletedCount = data?.deleted?.count || 0;
      toast.success(t(`تم حذف ${deletedCount.toLocaleString()} سجل من student_academic_records`, `Deleted ${deletedCount.toLocaleString()} records from student_academic_records`));
      setResult(null);
      loadLogs();
    } catch (err) {
      console.error('Clear failed:', err);
      toast.error(t('فشل حذف السجلات', 'Failed to clear records'));
    } finally {
      setIsClearing(false);
    }
  };

  // Save import state to IndexedDB
  const saveImportState = async (state: Partial<ImportState>) => {
    if (!importId) return;
    
    try {
      const currentState = importStateRef.current || {
        id: importId,
        fileInfo: {
          name: fileInfo?.name || '',
          size: fileInfo?.size || 0,
          sourceType: fileInfo?.sourceType || 'csv',
          files: fileInfo?.csvFiles.map(f => ({
            name: f.name,
            studentId: f.studentId,
            processed: f.processed || false,
            chunksProcessed: f.chunksProcessed || 0,
            totalChunks: f.totalChunks || 0,
          })) || [],
        },
        progress: {
          currentFile: batchProgress?.currentFile || 0,
          totalFiles: batchProgress?.totalFiles || 0,
          processedRecords: batchProgress?.processedRecords || 0,
          insertedRecords: batchProgress?.insertedRecords || 0,
          errors: batchProgress?.errors || [],
          startTime: batchProgress?.startTime || Date.now(),
          lastUpdate: Date.now(),
        },
        settings: {
          overwrite,
        },
        status: isPaused ? 'paused' : (isUploading ? 'running' : 'completed'),
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      const updatedState: ImportState = {
        ...currentState,
        ...state,
        updatedAt: Date.now(),
      };

      importStateRef.current = updatedState;
      await importStorage.saveState(updatedState);
    } catch (err) {
      console.error('Failed to save import state:', err);
    }
  };

  // Split CSV into chunks
  const splitCSVIntoChunks = useCallback((csvContent: string, rowsPerChunk: number): string[] => {
    const lines = csvContent.split('\n');
    if (lines.length <= 1) return [];
    
    const header = lines[0];
    const dataLines = lines.slice(1).filter(line => line.trim());
    const chunks: string[] = [];
    
    for (let i = 0; i < dataLines.length; i += rowsPerChunk) {
      const chunkLines = dataLines.slice(i, i + rowsPerChunk);
      chunks.push(header + '\n' + chunkLines.join('\n'));
    }
    
    return chunks.length > 0 ? chunks : [csvContent];
  }, []);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;

    const isZIP = selectedFile.name.toLowerCase().endsWith('.zip');
    const isCSV = selectedFile.name.toLowerCase().endsWith('.csv');
    const isXLSX = isExcelFile(selectedFile.name);

    if (!isZIP && !isCSV && !isXLSX) {
      toast.error(t('يرجى اختيار ملف ZIP أو CSV أو Excel (.xlsx)', 'Please select a ZIP, CSV or Excel (.xlsx) file'));
      return;
    }

    setResult(null);
    setBatchProgress(null);
    setProgress(0);
    
    // Clear resume state when selecting a new file
    setCanResume(false);
    setImportId(null);
    if (importId) {
      try {
        await importStorage.init();
        await importStorage.deleteState(importId);
      } catch (err) {
        console.error('Failed to clear old import state:', err);
      }
    }

    try {
      // Clear any previous ZIP reference
      zipRef.current = null;

      if (isCSV) {
        const content = await selectedFile.text();
        const studentId = extractStudentId(selectedFile.name);
        setFileInfo({
          name: selectedFile.name,
          size: selectedFile.size,
          sourceType: 'csv',
          csvFiles: [{ name: selectedFile.name, studentId, content }],
        });
        toast.success(t('تم تحميل الملف', 'File loaded'));
      } else if (isXLSX) {
        setProgressMessage(t('جاري قراءة ملف Excel...', 'Reading Excel file...'));
        setProgress(10);
        
        const arrayBuffer = await selectedFile.arrayBuffer();
        const csvContent = excelToCsv(arrayBuffer, selectedFile.name);
        const studentId = extractStudentId(selectedFile.name);
        
        setFileInfo({
          name: selectedFile.name,
          size: selectedFile.size,
          sourceType: 'xlsx',
          csvFiles: [{ name: selectedFile.name, studentId, content: csvContent }],
        });
        
        setProgress(0);
        setProgressMessage('');
        toast.success(t('تم تحميل ملف Excel وتحويله إلى CSV', 'Excel file loaded and converted to CSV'));
      } else {
        setProgressMessage(t('جاري قراءة ملف ZIP...', 'Reading ZIP file...'));
        setProgress(10);

        const zip = new JSZip();
        const contents = await zip.loadAsync(selectedFile);
        zipRef.current = contents;

        const fileNames = Object.keys(contents.files).filter(
          (name) => {
            const lower = name.toLowerCase();
            return (lower.endsWith('.csv') || lower.endsWith('.xlsx') || lower.endsWith('.xls')) &&
              !name.startsWith('__MACOSX') &&
              !name.includes('._') &&
              !contents.files[name].dir;
          }
        );

        const csvFiles = await Promise.all(
          fileNames.map(async (name) => {
            const studentId = extractStudentId(name);
            const lower = name.toLowerCase();
            
            if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
              // Convert Excel file in ZIP to CSV
              const zipEntry = contents.files[name];
              if (zipEntry) {
                try {
                  const arrayBuffer = await zipEntry.async('arraybuffer');
                  const csvContent = excelToCsv(arrayBuffer, name);
                  return { name, studentId, content: csvContent };
                } catch (err) {
                  console.error(`Failed to convert Excel file ${name}:`, err);
                  return { name, studentId }; // Return without content, will be loaded on-demand
                }
              }
            }
            
            return { name, studentId };
          })
        );

        setFileInfo({
          name: selectedFile.name,
          size: selectedFile.size,
          sourceType: 'zip',
          csvFiles,
        });

        setProgress(0);
        setProgressMessage('');

        const csvCount = csvFiles.filter(f => f.name.toLowerCase().endsWith('.csv')).length;
        const excelCount = csvFiles.length - csvCount;
        
        toast.success(
          t(
            `تم تحميل ZIP: ${csvFiles.length} ملف (${csvCount} CSV، ${excelCount} Excel) لـ ${csvFiles.length} طالب`,
            `ZIP loaded: ${csvFiles.length} files (${csvCount} CSV, ${excelCount} Excel) for ${csvFiles.length} students`,
          ),
        );
      }
    } catch (error) {
      console.error('File processing error:', error);
      toast.error(t('فشل في قراءة الملف', 'Failed to read file'));
      setProgress(0);
      setProgressMessage('');
    }

    // Reset input
    if (e.currentTarget) {
      e.currentTarget.value = '';
    } else if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handlePauseResume = async () => {
    if (isPaused) {
      pauseRef.current = false;
      setIsPaused(false);
      await saveImportState({ status: 'running' });
      toast.info(t('تم استئناف الاستيراد', 'Import resumed'));
    } else {
      pauseRef.current = true;
      setIsPaused(true);
      await saveImportState({ status: 'paused' });
      toast.info(t('تم إيقاف الاستيراد مؤقتاً - الحالة محفوظة', 'Import paused - state saved'));
    }
  };

  const handleAbort = () => {
    abortRef.current = true;
    pauseRef.current = false;
    setIsPaused(false);
    toast.warning(t('جاري إيقاف الاستيراد...', 'Stopping import...'));
  };

  const handleImport = async (resumeFromState?: ImportState) => {
    if (!fileInfo || fileInfo.csvFiles.length === 0) {
      toast.error(t('يرجى اختيار ملف أولاً', 'Please select a file first'));
      return;
    }

    // Initialize import ID and state
    const currentImportId = resumeFromState?.id || `import-${Date.now()}`;
    setImportId(currentImportId);
    
    setIsUploading(true);
    setProgress(5);
    setProgressMessage(t('جاري التحضير...', 'Preparing...'));
    pauseRef.current = false;
    abortRef.current = false;
    setIsPaused(false);

    // Restore state if resuming
    let startFileIndex = 0;
    let startChunkIndex = 0;
    let totalInserted = resumeFromState?.progress.insertedRecords || 0;
    let totalRecords = resumeFromState?.progress.processedRecords || 0;
    let totalErrors: string[] = resumeFromState?.progress.errors || [];
    const uniqueStudents = new Set<string>();
    const startTime = resumeFromState?.progress.startTime || Date.now();

    // Initialize storage save interval
    if (storageSaveIntervalRef.current) {
      clearInterval(storageSaveIntervalRef.current);
    }
    storageSaveIntervalRef.current = setInterval(() => {
      saveImportState({ status: isPaused ? 'paused' : 'running' });
    }, STORAGE_SAVE_INTERVAL);

    try {
      await importStorage.init();
      const totalFiles = fileInfo.csvFiles.length;

      // Find starting point if resuming
      if (resumeFromState) {
        startFileIndex = resumeFromState.progress.currentFile - 1;
        const startFile = fileInfo.csvFiles[startFileIndex];
        if (startFile?.chunksProcessed) {
          startChunkIndex = startFile.chunksProcessed;
        }
      }

      for (let fileIndex = startFileIndex; fileIndex < totalFiles; fileIndex++) {
        if (abortRef.current) {
          await saveImportState({ status: 'paused' });
          break;
        }

        const csvFile = fileInfo.csvFiles[fileIndex];
        const studentId = csvFile.studentId;
        const fileName = csvFile.name;

        // Skip if already processed
        if (csvFile.processed && fileIndex < startFileIndex) continue;

        // Load CSV text on-demand
        let csvContent = '';
        if (fileInfo.sourceType === 'zip') {
          const zip = zipRef.current;
          const zipEntry = zip?.file(fileName);
          if (!zipEntry) {
            totalErrors.push(`${studentId}: ZIP entry not found (${fileName})`);
            continue;
          }
          
          // Try to get content if already converted, otherwise read from ZIP
          if (csvFile.content) {
            csvContent = csvFile.content;
          } else {
            try {
              // Read with UTF-8 encoding to handle Unicode properly
              csvContent = await zipEntry.async('string');
              
              // If content has BOM, remove it
              if (csvContent.charCodeAt(0) === 0xFEFF) {
                csvContent = csvContent.slice(1);
              }
            } catch (err) {
              console.error(`Failed to read file ${fileName} from ZIP:`, err);
              totalErrors.push(`${studentId}: Failed to read file from ZIP (${fileName})`);
              continue;
            }
          }
        } else {
          csvContent = csvFile.content || '';
        }
        
        // Validate and clean CSV content
        if (!csvContent || csvContent.trim().length === 0) {
          totalErrors.push(`${studentId}: Empty file (${fileName})`);
          continue;
        }

        const chunksRaw = splitCSVIntoChunks(csvContent, ROWS_PER_CHUNK);
        const chunks = chunksRaw.length > 0 ? chunksRaw : (csvContent.trim() ? [csvContent] : []);
        if (chunks.length === 0) continue;

        // Calculate total records from CSV content (only once per file)
        if (!csvFile.totalChunks) {
          const csvLines = csvContent.split('\n').filter(line => line.trim());
          const estimatedRecords = Math.max(0, csvLines.length - 1); // Subtract header
          totalRecords += estimatedRecords;
        }

        uniqueStudents.add(studentId);

        // Update file info with chunk count
        const updatedFiles = [...fileInfo.csvFiles];
        updatedFiles[fileIndex] = {
          ...csvFile,
          totalChunks: chunks.length,
        };
        setFileInfo({ ...fileInfo, csvFiles: updatedFiles });

        const startChunk = fileIndex === startFileIndex ? startChunkIndex : 0;

        // Process chunks in parallel batches for speed
        for (let chunkBatchStart = startChunk; chunkBatchStart < chunks.length; chunkBatchStart += PARALLEL_REQUESTS) {
          if (abortRef.current) break;

          while (pauseRef.current && !abortRef.current) {
            await saveImportState({ status: 'paused' });
            await new Promise((resolve) => setTimeout(resolve, 500));
          }
          if (abortRef.current) break;

          const chunkBatch = chunks.slice(chunkBatchStart, chunkBatchStart + PARALLEL_REQUESTS);
          
          // Process batch in parallel
          const batchPromises = chunkBatch.map(async (chunk, batchOffset) => {
            const chunkIndex = chunkBatchStart + batchOffset;
            
            // Retry logic
            let attempts = 0;
            let success = false;
            let lastError: string | null = null;
            let chunkResult: { total_records: number; inserted: number; errors?: string[] } | null = null;

            while (attempts < MAX_RETRIES && !success) {
              attempts++;
              try {
                const { data, error } = await supabase.functions.invoke('import-student-records', {
                  body: {
                    csvData: chunk,
                    mode: overwrite ? 'overwrite' : 'full',
                    fileName,
                    studentId,
                  },
                });

                if (error) {
                  lastError = error.message;
                  if (attempts < MAX_RETRIES) {
                    await new Promise((r) => setTimeout(r, RETRY_DELAY_MS * attempts));
                    continue;
                  }
                } else if (data) {
                  chunkResult = {
                    total_records: data.total_records || 0,
                    inserted: data.inserted || 0,
                    errors: data.errors || [],
                  };
                  success = true;
                }
              } catch (err) {
                lastError = err instanceof Error ? err.message : 'Network error';
                if (attempts < MAX_RETRIES) {
                  await new Promise((r) => setTimeout(r, RETRY_DELAY_MS * attempts));
                  continue;
                }
              }
            }

            if (!success && lastError) {
              totalErrors.push(`${studentId}: ${lastError} (chunk ${chunkIndex + 1}, after ${attempts} attempts)`);
            }

            return chunkResult;
          });

          const batchResults = await Promise.all(batchPromises);
          
          // Aggregate results
          batchResults.forEach((result) => {
            if (result) {
              // Update totalRecords from server response if available (more accurate)
              if (result.total_records && result.total_records > 0) {
                // Only update if we haven't counted this file yet or server count is higher
                totalRecords = Math.max(totalRecords, result.total_records);
              }
              totalInserted += result.inserted || 0;
              if (result.errors && result.errors.length > 0) {
                totalErrors.push(...result.errors.slice(0, 2).map((e: string) => `${studentId}: ${e}`));
              }
            }
          });

          // Update progress with detailed stats
          const elapsedTime = Date.now() - startTime;
          const elapsedSeconds = elapsedTime / 1000;
          
          // Calculate speed based on inserted records
          let speed = 0;
          if (elapsedSeconds > 0 && totalInserted > 0) {
            speed = totalInserted / elapsedSeconds;
          } else if (elapsedSeconds > 5 && totalRecords > 0) {
            // If no inserts yet but we have records, estimate based on processed
            speed = totalRecords / elapsedSeconds * 0.1; // Conservative estimate
          }
          
          const remainingRecords = Math.max(0, totalRecords - totalInserted);
          const estimatedTimeRemaining = speed > 0 && remainingRecords > 0 
            ? (remainingRecords / speed) * 1000 
            : 0;

          const currentChunk = chunkBatchStart + chunkBatch.length;
          const fileProgress = (fileIndex + currentChunk / Math.max(chunks.length, 1)) / Math.max(totalFiles, 1);
          
          setBatchProgress({
            currentFile: fileIndex + 1,
            totalFiles,
            currentBatch: currentChunk,
            totalBatches: chunks.length,
            processedRecords: totalRecords,
            insertedRecords: totalInserted,
            currentStudentId: studentId,
            errors: totalErrors.slice(-10),
            startTime,
            elapsedTime,
            estimatedTimeRemaining,
            speed,
          });

          setProgressMessage(
            t(
              `طالب ${studentId} - ملف ${fileIndex + 1}/${totalFiles} - دفعة ${currentChunk}/${chunks.length}`,
              `Student ${studentId} - File ${fileIndex + 1}/${totalFiles} - Batch ${currentChunk}/${chunks.length}`,
            ),
          );

          setProgress(Math.min(5 + fileProgress * 90, 95));

          // Update file progress
          const updatedFiles2 = [...fileInfo.csvFiles];
          updatedFiles2[fileIndex] = {
            ...updatedFiles2[fileIndex],
            chunksProcessed: currentChunk,
            processed: currentChunk >= chunks.length,
          };
          setFileInfo({ ...fileInfo, csvFiles: updatedFiles2 });

          // Save state periodically
          await saveImportState({
            progress: {
              currentFile: fileIndex + 1,
              totalFiles,
              processedRecords: totalRecords,
              insertedRecords: totalInserted,
              errors: totalErrors.slice(-50),
              startTime,
              lastUpdate: Date.now(),
            },
            status: 'running',
          });
        }
      }

      setProgress(100);
      setProgressMessage('');

      const finalResult: ImportResult = {
        success: totalErrors.length === 0 || totalInserted > 0,
        message: totalInserted > 0 
          ? t(`تم استيراد ${totalInserted.toLocaleString()} سجل لـ ${uniqueStudents.size} طالب`, 
              `Successfully imported ${totalInserted.toLocaleString()} records for ${uniqueStudents.size} students`)
          : t('لم يتم استيراد أي سجلات', 'No records were imported'),
        total_records: totalRecords,
        inserted: totalInserted,
        unique_students: uniqueStudents.size,
        errors: totalErrors.length > 0 ? totalErrors.slice(0, 30) : undefined,
      };

      setResult(finalResult);
      
      // Mark as completed
      await saveImportState({ status: 'completed' });
      if (importId) {
        await importStorage.deleteState(importId);
      }
      
      loadLogs();

      if (abortRef.current) {
        toast.warning(t(`تم إيقاف الاستيراد: ${totalInserted.toLocaleString()} سجل`, `Import stopped: ${totalInserted.toLocaleString()} records`));
      } else if (finalResult.success && totalInserted > 0) {
        toast.success(finalResult.message);
      } else if (totalErrors.length > 0) {
        toast.error(t('حدثت أخطاء أثناء الاستيراد', 'Errors occurred during import'));
      }
    } catch (error) {
      console.error('Import error:', error);
      await saveImportState({ status: 'failed' });
      toast.error(t('فشل الاستيراد', 'Import failed'));
      setResult({
        success: false,
        message: t('فشل الاستيراد', 'Import failed'),
        total_records: 0,
        inserted: 0,
        unique_students: 0,
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      });
    } finally {
      setIsUploading(false);
      setProgressMessage('');
      if (storageSaveIntervalRef.current) {
        clearInterval(storageSaveIntervalRef.current);
        storageSaveIntervalRef.current = null;
      }
      abortRef.current = false;
    }
  };

  const handleResume = async () => {
    if (!importId) return;
    
    try {
      await importStorage.init();
      const savedState = await importStorage.getState(importId);
      if (savedState) {
        await handleImport(savedState);
      }
    } catch (err) {
      console.error('Failed to resume import:', err);
      toast.error(t('فشل استئناف الاستيراد', 'Failed to resume import'));
    }
  };

  const downloadTemplate = () => {
    const headers = [
      'course_code',
      'course_name',
      'letter_grade',
      'semester',
      'academic_year',
      'cumulative_gpa_points',
      'final_grade',
      'course_credits',
    ];

    const exampleRow = [
      'CS101',
      'Programming Basics',
      'A',
      '2024-1',
      '2024',
      '3.5',
      '92',
      '3',
    ];

    const csv = headers.join(',') + '\n' + exampleRow.join(',') + '\n';
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '4220212.csv'; // Example filename = student ID
    a.click();
    URL.revokeObjectURL(url);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-green-500/10 text-green-500 border-green-500/20"><CheckCircle className="w-3 h-3 mr-1" />{t('مكتمل', 'Completed')}</Badge>;
      case 'completed_with_errors':
        return <Badge className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20"><AlertCircle className="w-3 h-3 mr-1" />{t('مع أخطاء', 'With Errors')}</Badge>;
      case 'failed':
        return <Badge className="bg-red-500/10 text-red-500 border-red-500/20"><XCircle className="w-3 h-3 mr-1" />{t('فشل', 'Failed')}</Badge>;
      case 'processing':
        return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20"><Loader2 className="w-3 h-3 mr-1 animate-spin" />{t('جاري', 'Processing')}</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <Tabs defaultValue="import" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="import" className="flex items-center gap-2">
            <Upload className="w-4 h-4" />
            {t('استيراد السجلات', 'Import Records')}
          </TabsTrigger>
          <TabsTrigger value="logs" className="flex items-center gap-2">
            <History className="w-4 h-4" />
            {t('سجل العمليات', 'Import Logs')}
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="import" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Upload Card */}
            <Card className="bg-card/50 backdrop-blur-sm border-border/50">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <CardTitle className="flex items-center gap-2">
                      <Archive className="w-5 h-5 text-primary" />
                      {t('استيراد السجلات الأكاديمية', 'Import Academic Records')}
                    </CardTitle>
                    <CardDescription>
                      {t(
                        'ارفع ملف ZIP يحتوي ملفات CSV (اسم كل ملف = الرقم الجامعي)',
                        'Upload a ZIP file containing CSV files (each filename = student ID)'
                      )}
                    </CardDescription>
                  </div>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button 
                        variant="destructive" 
                        size="sm"
                        disabled={isUploading || isClearing}
                        className="shrink-0"
                      >
                        {isClearing ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <><Trash2 className="w-4 h-4 mr-2" />{t('حذف الكل', 'Delete All')}</>
                        )}
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle className="flex items-center gap-2 text-destructive">
                          <Trash2 className="w-5 h-5" />
                          {t('حذف جميع السجلات', 'Delete All Records')}
                        </AlertDialogTitle>
                        <AlertDialogDescription className="space-y-2">
                          <p>
                            {t(
                              'هل أنت متأكد من حذف جميع السجلات من جدول student_academic_records؟',
                              'Are you sure you want to delete all records from the student_academic_records table?'
                            )}
                          </p>
                          <p className="font-semibold text-destructive">
                            {t(
                              '⚠️ تحذير: لا يمكن التراجع عن هذا الإجراء!',
                              '⚠️ Warning: This action cannot be undone!'
                            )}
                          </p>
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>{t('إلغاء', 'Cancel')}</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={handleClearAllRecords}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          {t('نعم، احذف الكل', 'Yes, Delete All')}
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* File Upload */}
                <div
                  onClick={() => !isUploading && fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-xl p-8 text-center transition-all ${
                    isUploading 
                      ? 'opacity-50 cursor-not-allowed border-muted' 
                      : 'cursor-pointer border-border hover:border-primary/50 hover:bg-primary/5'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".zip,.csv,.xlsx,.xls"
                    onChange={handleFileSelect}
                    className="hidden"
                    disabled={isUploading}
                  />
                  <Archive className="w-16 h-16 mx-auto text-primary/60 mb-4" />
                  <p className="text-lg font-medium mb-1">
                    {fileInfo 
                      ? fileInfo.name 
                      : t('اسحب ملف ZIP هنا', 'Drop ZIP file here')}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {fileInfo
                      ? t(`${fileInfo.csvFiles.length} ملف - ${(fileInfo.size / 1024 / 1024).toFixed(1)} MB`, 
                          `${fileInfo.csvFiles.length} files - ${(fileInfo.size / 1024 / 1024).toFixed(1)} MB`)
                      : t('مثال: 4220212.csv, 4220213.xlsx', 'Example: 4220212.csv, 4220213.xlsx')}
                  </p>
                </div>

                {/* Progress */}
                {(isUploading || progressMessage) && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2">
                        {isPaused ? (
                          <Pause className="w-4 h-4 text-yellow-500" />
                        ) : (
                          <Loader2 className="w-4 h-4 animate-spin text-primary" />
                        )}
                        {progressMessage}
                      </span>
                      <span className="font-mono text-primary">{progress.toFixed(0)}%</span>
                    </div>
                    <Progress value={progress} className="h-3" />
                    
                    {/* Batch Details */}
                    {batchProgress && (
                      <div className="bg-muted/30 rounded-lg p-4 space-y-3">
                        <div className="grid grid-cols-2 gap-3 text-sm">
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">{t('الطالب الحالي:', 'Current Student:')}</span>
                            <Badge variant="secondary">{batchProgress.currentStudentId}</Badge>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">{t('الملفات:', 'Files:')}</span>
                            <Badge variant="outline">{batchProgress.currentFile}/{batchProgress.totalFiles}</Badge>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">{t('الدفعة:', 'Batch:')}</span>
                            <Badge variant="outline">{batchProgress.currentBatch}/{batchProgress.totalBatches}</Badge>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">{t('السرعة:', 'Speed:')}</span>
                            <span className="font-mono text-blue-500">{Math.round(batchProgress.speed).toLocaleString()} {t('سجل/ث', 'rec/s')}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">{t('تم معالجة:', 'Processed:')}</span>
                            <span className="font-mono">{batchProgress.processedRecords.toLocaleString()}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">{t('تم إدخال:', 'Inserted:')}</span>
                            <span className="font-mono text-green-500">{batchProgress.insertedRecords.toLocaleString()}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">{t('الوقت المنقضي:', 'Elapsed:')}</span>
                            <span className="font-mono text-purple-500">
                              {Math.floor(batchProgress.elapsedTime / 60000)}:{Math.floor((batchProgress.elapsedTime % 60000) / 1000).toString().padStart(2, '0')}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-muted-foreground">{t('الوقت المتبقي:', 'Remaining:')}</span>
                            <span className="font-mono text-orange-500">
                              {batchProgress.estimatedTimeRemaining > 0 
                                ? `${Math.floor(batchProgress.estimatedTimeRemaining / 60000)}:${Math.floor((batchProgress.estimatedTimeRemaining % 60000) / 1000).toString().padStart(2, '0')}`
                                : t('حساب...', 'Calculating...')}
                            </span>
                          </div>
                        </div>
                        
                        {batchProgress.errors.length > 0 && (
                          <div className="pt-2 border-t border-border/50">
                            <p className="text-xs text-red-400 mb-1">{t('آخر الأخطاء:', 'Recent errors:')}</p>
                            <ScrollArea className="h-20">
                              {batchProgress.errors.map((err, i) => (
                                <p key={i} className="text-xs text-muted-foreground truncate">{err}</p>
                              ))}
                            </ScrollArea>
                          </div>
                        )}
                      </div>
                    )}
                    
                    {/* Controls */}
                    {isUploading && (
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handlePauseResume}
                          className="flex-1"
                        >
                          {isPaused ? <Play className="w-4 h-4 mr-1" /> : <Pause className="w-4 h-4 mr-1" />}
                          {isPaused ? t('استئناف', 'Resume') : t('إيقاف مؤقت', 'Pause')}
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={handleAbort}
                        >
                          <StopCircle className="w-4 h-4 mr-1" />
                          {t('إلغاء', 'Stop')}
                        </Button>
                      </div>
                    )}
                  </div>
                )}

                {/* Options */}
                <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg">
                  <div>
                    <Label htmlFor="overwrite">{t('تحديث السجلات الموجودة', 'Update existing records')}</Label>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {t('إضافة سجلات جديدة فوق القديمة', 'Add new records on top of existing ones')}
                    </p>
                  </div>
                  <Switch id="overwrite" checked={overwrite} onCheckedChange={setOverwrite} />
                </div>

                {/* Actions */}
                <div className="flex gap-2">
                  {canResume && !isUploading && importId ? (
                    <>
                      <Button 
                        onClick={handleResume} 
                        disabled={isClearing}
                        className="flex-1"
                        size="lg"
                        variant="default"
                      >
                        <Play className="w-4 h-4 mr-2" />
                        {t('استئناف الاستيراد', 'Resume Import')}
                      </Button>
                      <Button 
                        onClick={async () => {
                          setCanResume(false);
                          const oldImportId = importId;
                          setImportId(null);
                          if (oldImportId) {
                            try {
                              await importStorage.init();
                              await importStorage.deleteState(oldImportId);
                            } catch (err) {
                              console.error('Failed to clear import state:', err);
                            }
                          }
                          await handleImport();
                        }}
                        disabled={isClearing}
                        variant="outline"
                        size="lg"
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        {t('بدء جديد', 'Start New')}
                      </Button>
                    </>
                  ) : (
                    <Button 
                      onClick={() => handleImport()} 
                      disabled={!fileInfo || isUploading || isClearing}
                      className="flex-1"
                      size="lg"
                    >
                      {isUploading ? (
                        <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{t('جاري الاستيراد...', 'Importing...')}</>
                      ) : (
                        <><Upload className="w-4 h-4 mr-2" />{t('بدء الاستيراد', 'Start Import')}</>
                      )}
                    </Button>
                  )}
                  <Button variant="outline" size="lg" onClick={downloadTemplate}>
                    <Download className="w-4 h-4 mr-2" />
                    {t('قالب', 'Template')}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Results Card */}
            <Card className="bg-card/50 backdrop-blur-sm border-border/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-primary" />
                  {t('نتائج الاستيراد', 'Import Results')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {result ? (
                  <div className="space-y-4">
                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-3">
                      <div className="text-center p-4 bg-muted/30 rounded-lg">
                        <p className="text-2xl font-bold">{result.total_records.toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground">{t('إجمالي السجلات', 'Total Records')}</p>
                      </div>
                      <div className="text-center p-4 bg-green-500/10 rounded-lg">
                        <p className="text-2xl font-bold text-green-500">{result.inserted.toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground">{t('تم إدخاله', 'Inserted')}</p>
                      </div>
                      <div className="text-center p-4 bg-blue-500/10 rounded-lg">
                        <p className="text-2xl font-bold text-blue-500">{result.unique_students}</p>
                        <p className="text-xs text-muted-foreground">{t('طلاب', 'Students')}</p>
                      </div>
                    </div>

                    {/* Success/Error Message */}
                    {result.success && !result.errors?.length && (
                      <Alert className="border-green-500/20 bg-green-500/10">
                        <CheckCircle className="w-4 h-4 text-green-500" />
                        <AlertDescription className="text-green-500">
                          {result.message}
                        </AlertDescription>
                      </Alert>
                    )}

                    {/* Errors */}
                    {result.errors && result.errors.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-sm font-medium text-red-400">{t('الأخطاء:', 'Errors:')}</p>
                        <ScrollArea className="h-40">
                          <div className="space-y-1">
                            {result.errors.map((err, i) => (
                              <div key={i} className="flex items-start gap-2 p-2 bg-red-500/5 rounded text-sm">
                                <XCircle className="w-3 h-3 text-red-400 flex-shrink-0 mt-1" />
                                <span className="text-muted-foreground">{err}</span>
                              </div>
                            ))}
                          </div>
                        </ScrollArea>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
                    <FileText className="w-16 h-16 mb-4 opacity-30" />
                    <p>{t('لم يتم إجراء استيراد بعد', 'No import performed yet')}</p>
                    <p className="text-sm">{t('ارفع ملف ZIP للبدء', 'Upload a ZIP file to start')}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Instructions */}
          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-primary" />
                {t('تعليمات الاستيراد', 'Import Instructions')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-muted-foreground list-disc list-inside">
                <li>{t('ارفع ملف ZIP يحتوي على ملفات CSV أو Excel (.xlsx)', 'Upload a ZIP file containing CSV or Excel (.xlsx) files')}</li>
                <li>{t('اسم كل ملف يجب أن يكون الرقم الجامعي (مثال: 4220212.csv أو 4220212.xlsx)', 'Each filename must be the student ID (e.g., 4220212.csv or 4220212.xlsx)')}</li>
                <li>{t('كل ملف يحتوي على السجلات الأكاديمية لطالب واحد', 'Each file contains academic records for one student')}</li>
                <li>{t('السجلات الجديدة تُضاف فوق القديمة تلقائياً', 'New records are automatically added on top of existing ones')}</li>
                <li>{t('يمكن إيقاف واستئناف الاستيراد في أي وقت - الحالة تُحفظ تلقائياً', 'Import can be paused and resumed at any time - state is automatically saved')}</li>
                <li>{t('يمكنك تسجيل الخروج والعودة لاحقاً - الاستيراد سيستمر تلقائياً', 'You can log out and return later - import will continue automatically')}</li>
              </ul>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logs" className="space-y-4">
          <Card className="bg-card/50 backdrop-blur-sm border-border/50">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <History className="w-5 h-5 text-primary" />
                {t('سجل عمليات الاستيراد', 'Import Logs')}
              </CardTitle>
              <Button variant="outline" size="sm" onClick={loadLogs} disabled={logsLoading}>
                <RefreshCw className={`w-4 h-4 mr-1 ${logsLoading ? 'animate-spin' : ''}`} />
                {t('تحديث', 'Refresh')}
              </Button>
            </CardHeader>
            <CardContent>
              {logsLoading ? (
                <div className="flex items-center justify-center h-32">
                  <Loader2 className="w-8 h-8 animate-spin text-primary" />
                </div>
              ) : importLogs.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-32 text-muted-foreground">
                  <History className="w-12 h-12 mb-2 opacity-30" />
                  <p>{t('لا توجد عمليات استيراد سابقة', 'No previous imports')}</p>
                </div>
              ) : (
                <ScrollArea className="h-[400px]">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('الملف', 'File')}</TableHead>
                        <TableHead>{t('الحالة', 'Status')}</TableHead>
                        <TableHead className="text-center">{t('السجلات', 'Records')}</TableHead>
                        <TableHead className="text-center">{t('نجح', 'Success')}</TableHead>
                        <TableHead className="text-center">{t('فشل', 'Failed')}</TableHead>
                        <TableHead>{t('التاريخ', 'Date')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {importLogs.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell className="font-medium max-w-[150px] truncate">{log.file_name}</TableCell>
                          <TableCell>{getStatusBadge(log.status)}</TableCell>
                          <TableCell className="text-center">{log.total_records.toLocaleString()}</TableCell>
                          <TableCell className="text-center text-green-500">{log.successful_records.toLocaleString()}</TableCell>
                          <TableCell className="text-center text-red-500">{log.failed_records}</TableCell>
                          <TableCell className="text-muted-foreground text-sm">
                            {new Date(log.created_at).toLocaleDateString()}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </ScrollArea>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
