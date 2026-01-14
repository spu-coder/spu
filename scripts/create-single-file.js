#!/usr/bin/env node
/**
 * 📝 إنشاء ملف واحد يجمع جميع Edge Functions
 * يجمع كل الأكواد في ملف نصي واحد منظم
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const sourceFunctionsDir = path.join(process.cwd(), 'supabase', 'functions');
const outputFile = path.join(process.cwd(), 'ALL_EDGE_FUNCTIONS.txt');

console.log('📝 جمع جميع Edge Functions في ملف واحد...\n');

let content = '';
let functionCount = 0;

// العنوان الرئيسي
content += '='.repeat(80) + '\n';
content += ' '.repeat(20) + 'جميع Edge Functions في المشروع\n';
content += '='.repeat(80) + '\n';
content += `تاريخ الإنشاء: ${new Date().toLocaleString('ar-SA')}\n`;
content += '='.repeat(80) + '\n\n';

// قراءة جميع Functions
if (fs.existsSync(sourceFunctionsDir)) {
  const items = fs.readdirSync(sourceFunctionsDir, { withFileTypes: true });
  
  // ترتيب حسب الأهمية
  const priorityFunctions = ['agentic-chat', 'chat', 'rag-query', 'rag-upload'];
  const sortedItems = items
    .filter(item => item.isDirectory() && item.name !== '_shared')
    .sort((a, b) => {
      const aPriority = priorityFunctions.indexOf(a.name);
      const bPriority = priorityFunctions.indexOf(b.name);
      if (aPriority !== -1 && bPriority !== -1) return aPriority - bPriority;
      if (aPriority !== -1) return -1;
      if (bPriority !== -1) return 1;
      return a.name.localeCompare(b.name);
    });
  
  // نسخ _shared أولاً
  const sharedPath = path.join(sourceFunctionsDir, '_shared');
  if (fs.existsSync(sharedPath)) {
    content += generateFunctionContent('_shared', sharedPath, true);
    content += '\n\n';
  }
  
  // نسخ باقي Functions
  sortedItems.forEach(item => {
    const funcPath = path.join(sourceFunctionsDir, item.name);
    const indexPath = path.join(funcPath, 'index.ts');
    
    if (fs.existsSync(indexPath)) {
      content += generateFunctionContent(item.name, funcPath, false);
      content += '\n\n';
      functionCount++;
    }
  });
}

// الفهرس في النهاية
content += '\n' + '='.repeat(80) + '\n';
content += `إجمالي Functions: ${functionCount + 1} function\n`;
content += '='.repeat(80) + '\n';

// كتابة الملف
fs.writeFileSync(outputFile, content, 'utf8');

console.log(`✅ تم!`);
console.log(`📄 الملف: ${outputFile}`);
console.log(`📊 عدد Functions: ${functionCount + 1}`);
console.log(`\n💡 يمكنك الآن فتح الملف ونسخ محتواه كاملاً!`);

// دالة إنشاء محتوى Function
function generateFunctionContent(functionName, funcPath, isShared) {
  let funcContent = '';
  
  // العنوان
  funcContent += '█'.repeat(80) + '\n';
  funcContent += `█  Function: ${functionName.toUpperCase()}${isShared ? ' (SHARED)' : ''}\n`;
  funcContent += `█  المسار: supabase/functions/${functionName}/\n`;
  funcContent += '█'.repeat(80) + '\n\n';
  
  // قراءة جميع الملفات في المجلد
  const files = getAllFiles(funcPath);
  
  files.forEach((filePath, index) => {
    const relativePath = path.relative(funcPath, filePath);
    const fileName = path.basename(filePath);
    const fileContent = fs.readFileSync(filePath, 'utf8');
    
    if (index > 0) {
      funcContent += '\n' + '-'.repeat(80) + '\n\n';
    }
    
    funcContent += `📄 الملف: ${relativePath}\n`;
    funcContent += `📁 المسار الكامل: supabase/functions/${functionName}/${relativePath}\n`;
    funcContent += '─'.repeat(80) + '\n';
    funcContent += '```\n';
    funcContent += fileContent;
    funcContent += '\n```\n';
    funcContent += '─'.repeat(80) + '\n';
  });
  
  return funcContent;
}

// دالة قراءة جميع الملفات في المجلد (بما فيها الملفات الفرعية)
function getAllFiles(dirPath, arrayOfFiles = []) {
  const files = fs.readdirSync(dirPath);
  
  files.forEach(file => {
    const filePath = path.join(dirPath, file);
    
    if (fs.statSync(filePath).isDirectory()) {
      arrayOfFiles = getAllFiles(filePath, arrayOfFiles);
    } else {
      // فقط ملفات TypeScript/JavaScript
      if (file.endsWith('.ts') || file.endsWith('.js') || file === 'deno.json') {
        arrayOfFiles.push(filePath);
      }
    }
  });
  
  return arrayOfFiles;
}
