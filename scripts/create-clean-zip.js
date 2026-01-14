import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log('📦 إنشاء ملف مضغوط نظيف للمشروع مع الحفاظ على هيكلية المجلدات...\n');

// قائمة المجلدات والملفات المستثناة
const excludePatterns = [
  'node_modules',
  'dist',
  '.git',
  '.vscode',
  '.idea',
  'coverage',
  '.next',
  'build',
  'temp_check',
  'New folder'
];

// إنشاء مجلد مؤقت نسخ فيه الملفات المطلوبة
const tempDir = path.join(process.cwd(), '_temp_for_zip');

try {
  // إنشاء المجلد المؤقت
  if (fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
  fs.mkdirSync(tempDir, { recursive: true });

  // دالة للتحقق من الاستثناء
  function shouldExclude(filePath) {
    const normalizedPath = filePath.replace(/\\/g, '/');
    return excludePatterns.some(pattern => normalizedPath.includes(pattern));
  }

  // دالة نسخ المجلدات والملفات
  function copyToTemp(src, dest) {
    const stat = fs.statSync(src);
    
    if (stat.isDirectory()) {
      // إنشاء المجلد
      if (!fs.existsSync(dest)) {
        fs.mkdirSync(dest, { recursive: true });
      }
      
      // نسخ محتويات المجلد
      const items = fs.readdirSync(src);
      for (const item of items) {
        const srcPath = path.join(src, item);
        const destPath = path.join(dest, item);
        
        if (!shouldExclude(srcPath)) {
          copyToTemp(srcPath, destPath);
        }
      }
    } else {
      // نسخ الملف (باستثناء ملفات .log و .zip)
      const ext = path.extname(src).toLowerCase();
      if (ext !== '.log' && ext !== '.zip' && !src.includes('.zip')) {
        fs.copyFileSync(src, dest);
      }
    }
  }

  // نسخ جميع الملفات والمجلدات
  const rootItems = fs.readdirSync(process.cwd());
  for (const item of rootItems) {
    const srcPath = path.join(process.cwd(), item);
    if (!shouldExclude(srcPath)) {
      const stat = fs.statSync(srcPath);
      if (stat.isDirectory() || (stat.isFile() && !item.endsWith('.zip') && !item.endsWith('.log'))) {
        const destPath = path.join(tempDir, item);
        copyToTemp(srcPath, destPath);
      }
    }
  }

  // إنشاء الملف المضغوط من المجلد المؤقت
  const zipPath = path.join(process.cwd(), 'IntelliPath_Project_Clean.zip');
  
  // حذف الملف المضغوط القديم إن وجد
  if (fs.existsSync(zipPath)) {
    fs.unlinkSync(zipPath);
  }

  // استخدام PowerShell لضغط المجلد بالكامل مع الحفاظ على الهيكلية
  const command = `powershell -Command "Compress-Archive -Path '${tempDir}\\*' -DestinationPath '${zipPath}' -CompressionLevel Optimal -Force"`;
  
  execSync(command, { stdio: 'inherit', cwd: process.cwd() });

  // حذف المجلد المؤقت
  fs.rmSync(tempDir, { recursive: true, force: true });

  // عرض معلومات الملف
  if (fs.existsSync(zipPath)) {
    const stats = fs.statSync(zipPath);
    const sizeMB = (stats.size / 1024 / 1024).toFixed(2);
    console.log('\n✅ تم إنشاء الملف المضغوط بنجاح!');
    console.log(`📁 الملف: IntelliPath_Project_Clean.zip`);
    console.log(`📏 الحجم: ${sizeMB} MB`);
    console.log(`✅ تم الحفاظ على هيكلية المجلدات الأصلية`);
  } else {
    throw new Error('فشل إنشاء الملف المضغوط');
  }
} catch (error) {
  console.error('❌ خطأ في إنشاء الملف المضغوط:', error.message);
  
  // تنظيف المجلد المؤقت في حالة الخطأ
  if (fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
  
  process.exit(1);
}
