// Excel file parser using SheetJS (xlsx)
// محول ملفات Excel باستخدام SheetJS

import * as XLSX from 'xlsx';

export interface ExcelFile {
  name: string;
  studentId: string;
  content: string; // CSV content
}

/**
 * Convert Excel file (ArrayBuffer) to CSV string
 * تحويل ملف Excel إلى نص CSV
 */
export function excelToCsv(buffer: ArrayBuffer, fileName: string): string {
  try {
    const workbook = XLSX.read(buffer, { type: 'array' });
    const sheetName = workbook.SheetNames?.[0];
    
    if (!sheetName) {
      throw new Error('No sheets found in Excel file');
    }
    
    const worksheet = workbook.Sheets[sheetName];
    const csv = XLSX.utils.sheet_to_csv(worksheet, {
      FS: ',',
      RS: '\n',
      blankrows: false,
      defval: '',
    });
    
    return csv;
  } catch (error) {
    console.error('Excel conversion error:', error);
    throw new Error(`Failed to parse Excel file: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Extract student ID from filename
 * استخراج الرقم الجامعي من اسم الملف
 */
export function extractStudentId(fileName: string): string {
  const baseName = fileName.split('/').pop() || fileName;
  return baseName.replace(/\.(csv|xlsx|xls)$/i, '').trim();
}

/**
 * Check if file is Excel format
 * التحقق من نوع الملف Excel
 */
export function isExcelFile(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return lower.endsWith('.xlsx') || lower.endsWith('.xls');
}
