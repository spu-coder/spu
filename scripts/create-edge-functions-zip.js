#!/usr/bin/env node
/**
 * 📦 إنشاء ملف ZIP يحتوي على جميع Edge Functions
 * هيكلية الملف: functions/ (مع جميع الدوال بالداخل)
 */

import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// المسارات - نقرأ من supabase/functions مباشرة لضمان وجود جميع الملفات
const functionsSourceDir = path.join(process.cwd(), 'supabase', 'functions');
const edgeFunctionsDir = path.join(process.cwd(), 'edge-functions-to-deploy', 'functions');
const configTomlPath = path.join(process.cwd(), 'supabase', 'config.toml');
const outputZipPath = path.join(process.cwd(), 'supabase-edge-functions-deployment.zip');

console.log('📦 جارٍ إنشاء ملف ZIP لجميع Edge Functions...\n');

// التحقق من وجود مجلد functions
// نحاول من supabase/functions أولاً (الأكثر اكتمالاً)، وإلا من edge-functions-to-deploy
let actualSourceDir = functionsSourceDir;
if (!fs.existsSync(functionsSourceDir)) {
  if (fs.existsSync(edgeFunctionsDir)) {
    console.log('⚠️  استخدام edge-functions-to-deploy (supabase/functions غير موجود)');
    actualSourceDir = edgeFunctionsDir;
  } else {
    console.error('❌ خطأ: مجلد functions غير موجود!');
    console.error(`   المسار المتوقع: ${functionsSourceDir}`);
    console.error(`   أو: ${edgeFunctionsDir}`);
    process.exit(1);
  }
} else {
  console.log('✅ استخدام supabase/functions (يحتوي على جميع الملفات)');
}

// إنشاء كائن ZIP
const zip = new JSZip();
const functionsZip = zip.folder('functions');

if (!functionsZip) {
  console.error('❌ خطأ: فشل إنشاء مجلد functions في ZIP');
  process.exit(1);
}

// دالة لإضافة ملف أو مجلد إلى ZIP
function addToZip(zipFolder, sourcePath, zipPath = '') {
  const stat = fs.statSync(sourcePath);
  
  if (stat.isDirectory()) {
    // إضافة المجلد
    const currentZipFolder = zipPath ? zipFolder.folder(zipPath) : zipFolder;
    if (!currentZipFolder) return;
    
    // قراءة محتويات المجلد
    const items = fs.readdirSync(sourcePath);
    
    items.forEach(item => {
      const itemSourcePath = path.join(sourcePath, item);
      const itemZipPath = zipPath ? path.join(zipPath, item) : item;
      addToZip(zipFolder, itemSourcePath, itemZipPath);
    });
  } else if (stat.isFile()) {
    // إضافة الملف
    const content = fs.readFileSync(sourcePath);
    const zipPathFull = zipPath || path.basename(sourcePath);
    zipFolder.file(zipPathFull, content);
  }
}

// إضافة جميع الدوال
console.log('📁 جارٍ إضافة الدوال...\n');

const functions = fs.readdirSync(actualSourceDir, { withFileTypes: true });
let functionsCount = 0;
let filesCount = 0;

functions.forEach(item => {
  if (item.isDirectory() && item.name !== '_shared') {
    const functionPath = path.join(actualSourceDir, item.name);
    
    // التحقق من وجود index.ts على الأقل
    const indexPath = path.join(functionPath, 'index.ts');
    if (!fs.existsSync(indexPath)) {
      console.log(`  ⚠️  ${item.name} - لا يوجد index.ts، تم التخطي`);
      return;
    }
    
    console.log(`  ✅ ${item.name}`);
    addToZip(functionsZip, functionPath, item.name);
    functionsCount++;
    
    // عد الملفات
    const countFiles = (dir) => {
      const items = fs.readdirSync(dir, { withFileTypes: true });
      items.forEach(i => {
        const fullPath = path.join(dir, i.name);
        if (i.isFile()) {
          filesCount++;
        } else if (i.isDirectory()) {
          countFiles(fullPath);
        }
      });
    };
    countFiles(functionPath);
  }
});

// إضافة _shared بعد الدوال الأخرى
const sharedPath = path.join(actualSourceDir, '_shared');
if (fs.existsSync(sharedPath)) {
  console.log(`  ✅ _shared/`);
  addToZip(functionsZip, sharedPath, '_shared');
  functionsCount++;
  const countFiles = (dir) => {
    const items = fs.readdirSync(dir, { withFileTypes: true });
    items.forEach(i => {
      const fullPath = path.join(dir, i.name);
      if (i.isFile()) {
        filesCount++;
      } else if (i.isDirectory()) {
        countFiles(fullPath);
      }
    });
  };
  countFiles(sharedPath);
}

// إضافة ملف config.toml إذا كان موجوداً
let configAdded = false;
if (fs.existsSync(configTomlPath)) {
  console.log(`\n⚙️  إضافة ملف config.toml...`);
  const configContent = fs.readFileSync(configTomlPath);
  zip.file('config.toml', configContent);
  configAdded = true;
  filesCount++;
  console.log(`   ✅ تم إضافة config.toml`);
} else {
  console.log(`\n⚠️  تحذير: ملف config.toml غير موجود في supabase/config.toml`);
}

console.log(`\n📊 الإحصائيات:`);
console.log(`   - عدد الدوال: ${functionsCount}`);
console.log(`   - عدد الملفات: ${filesCount}`);
if (configAdded) {
  console.log(`   - ملف config.toml: ✅ متضمن`);
}

// إنشاء ملف ZIP
console.log(`\n💾 جارٍ حفظ الملف...`);
console.log(`   المسار: ${outputZipPath}`);

zip
  .generateNodeStream({ type: 'nodebuffer', streamFiles: true })
  .pipe(fs.createWriteStream(outputZipPath))
  .on('finish', () => {
    const stats = fs.statSync(outputZipPath);
    const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
    
    console.log(`\n✅ تم إنشاء الملف بنجاح!`);
    console.log(`   📦 الملف: ${path.basename(outputZipPath)}`);
    console.log(`   📏 الحجم: ${sizeMB} MB`);
    console.log(`   📍 الموقع: ${outputZipPath}`);
    console.log(`\n📋 الهيكلية داخل ZIP:`);
    if (configAdded) {
      console.log(`   config.toml  ⚙️  (إعدادات JWT)`);
    }
    console.log(`   functions/`);
    
    // عرض الدوال
    const allItems = fs.readdirSync(actualSourceDir, { withFileTypes: true });
    allItems.forEach((item, idx) => {
      if (item.isDirectory()) {
        const functionPath = path.join(actualSourceDir, item.name);
        if (!fs.existsSync(path.join(functionPath, 'index.ts')) && item.name !== '_shared') {
          return;
        }
        
        const isLast = idx === allItems.length - 1;
        const prefix = isLast ? '└──' : '├──';
        console.log(`   ${prefix} ${item.name}/`);
        
        // عرض جميع الملفات في المجلد
        const files = fs.readdirSync(functionPath, { withFileTypes: true });
        files.forEach((file, fileIdx) => {
          const isFileLast = fileIdx === files.length - 1;
          const filePrefix = isLast ? '   ' : '│  ';
          const fileConnector = isFileLast ? '└──' : '├──';
          console.log(`   ${filePrefix}${fileConnector} ${file.name}`);
        });
      }
    });
    console.log(`\n⚠️  ملاحظات مهمة:`);
    console.log(`   1. تأكد من وجود جميع الملفات في كل function`);
    console.log(`   2. ملف config.toml يحتوي على إعدادات JWT المهمة`);
    console.log(`   3. مجلد _shared/ يجب أن يكون متوفراً`);
    console.log(`\n🚀 الملف جاهز للنشر على Supabase!`);
  })
  .on('error', (err) => {
    console.error('❌ خطأ في إنشاء الملف:', err);
    process.exit(1);
  });
