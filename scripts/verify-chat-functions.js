#!/usr/bin/env node
/**
 * ✅ التحقق من جميع دوال الشات في ملف ZIP
 */

import fs from 'fs';
import JSZip from 'jszip';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const zipPath = path.join(process.cwd(), 'supabase-edge-functions-deployment.zip');

console.log('🔍 التحقق من دوال الشات في ملف ZIP...\n');

if (!fs.existsSync(zipPath)) {
  console.error('❌ ملف ZIP غير موجود!');
  console.error(`   المسار: ${zipPath}`);
  process.exit(1);
}

// قراءة ملف ZIP
const zipData = fs.readFileSync(zipPath);
const zip = await JSZip.loadAsync(zipData);

// قائمة جميع الملفات في ZIP
const allFiles = Object.keys(zip.files);

// قائمة دوال الشات المطلوبة
const chatFunctions = [
  'agentic-chat',
  'chat',
  'secure-chat-context',
  'rag-query',
  'urag-query',
  'hybrid-rag',
  'memory-service',
  'unified-knowledge-query',
  'vector-search',
  'cache-service'
];

console.log('📋 الدوال المتعلقة بالشات:\n');

let allFound = true;
const foundFunctions = [];
const missingFunctions = [];

for (const func of chatFunctions) {
  const indexPath = `functions/${func}/index.ts`;
  const indexPathAlt = indexPath.replace(/\//g, '\\');
  const entry = zip.file(indexPath) || zip.file(indexPathAlt);
  
  // التحقق من وجود الملف في القائمة (مع دعم كلا النمطين)
  const fileExists = allFiles.some(file => {
    const normalized = file.replace(/\\/g, '/');
    return normalized === indexPath || normalized.startsWith(`functions/${func}/`);
  });
  
  if (entry || fileExists) {
    console.log(`  ✅ ${func}`);
    foundFunctions.push(func);
    
    // التحقق من الملفات الإضافية
    if (func === 'agentic-chat') {
      const perfFile = `functions/${func}/performance-improvements.ts`;
      const perfFileExists = zip.file(perfFile) || allFiles.some(f => f === perfFile);
      if (perfFileExists) {
        console.log(`     └── ✅ performance-improvements.ts`);
      } else {
        console.log(`     └── ❌ performance-improvements.ts - غير موجود!`);
        console.log(`        الملفات الموجودة في agentic-chat:`);
        allFiles.filter(f => f.startsWith(`functions/${func}/`)).forEach(f => {
          console.log(`          - ${f}`);
        });
        allFound = false;
      }
    }
  } else {
    console.log(`  ❌ ${func} - غير موجود!`);
    missingFunctions.push(func);
    allFound = false;
  }
}

// التحقق من _shared
console.log(`\n📁 الملفات المشتركة:\n`);
const sharedCorsPath = 'functions/_shared/cors.ts';
const sharedCors = zip.file(sharedCorsPath) || allFiles.some(f => f === sharedCorsPath);
if (sharedCors) {
  console.log(`  ✅ _shared/cors.ts`);
} else {
  console.log(`  ❌ _shared/cors.ts - غير موجود!`);
  console.log(`     الملفات في _shared:`);
  allFiles.filter(f => f.startsWith('functions/_shared/')).forEach(f => {
    console.log(`       - ${f}`);
  });
  allFound = false;
}

// التحقق من config.toml
console.log(`\n⚙️  ملف التكوين:\n`);
const configToml = zip.file('config.toml');
if (configToml) {
  console.log(`  ✅ config.toml`);
  
  // قراءة محتوى config.toml للتحقق من إعدادات دوال الشات
  const configContent = await configToml.async('string');
  console.log(`\n📝 إعدادات JWT لدوال الشات في config.toml:\n`);
  
  chatFunctions.forEach(func => {
    const pattern = new RegExp(`\\[functions\\.${func}\\]`, 'i');
    if (configContent.match(pattern)) {
      const lines = configContent.split('\n');
      const funcIndex = lines.findIndex(line => line.match(pattern));
      if (funcIndex !== -1 && funcIndex + 1 < lines.length) {
        const verifyJwt = lines[funcIndex + 1].trim();
        console.log(`  ${func}: ${verifyJwt}`);
      }
    } else {
      console.log(`  ${func}: (غير محدد - يستخدم الإعداد الافتراضي)`);
    }
  });
} else {
  console.log(`  ❌ config.toml - غير موجود!`);
  allFound = false;
}

// التحقق من التبعيات
console.log(`\n🔗 التحقق من التبعيات:\n`);

// agentic-chat يستخدم hybrid-rag
if (foundFunctions.includes('agentic-chat') && foundFunctions.includes('hybrid-rag')) {
  console.log(`  ✅ agentic-chat → hybrid-rag (متوفر)`);
} else if (foundFunctions.includes('agentic-chat')) {
  console.log(`  ⚠️  agentic-chat → hybrid-rag (غير متوفر!)`);
  allFound = false;
}

// agentic-chat يستخدم unified-knowledge-query
if (foundFunctions.includes('agentic-chat') && foundFunctions.includes('unified-knowledge-query')) {
  console.log(`  ✅ agentic-chat → unified-knowledge-query (متوفر)`);
} else if (foundFunctions.includes('agentic-chat')) {
  console.log(`  ⚠️  agentic-chat → unified-knowledge-query (غير متوفر!)`);
  allFound = false;
}

// النتيجة النهائية
console.log(`\n${'='.repeat(60)}\n`);
if (allFound) {
  console.log('✅ جميع دوال الشات والملفات المطلوبة موجودة!');
  console.log(`\n📊 الملخص:`);
  console.log(`   - دوال موجودة: ${foundFunctions.length}/${chatFunctions.length}`);
  console.log(`   - الملفات المشتركة: ✅`);
  console.log(`   - ملف التكوين: ✅`);
  console.log(`\n🚀 جاهز للنشر!`);
} else {
  console.log('❌ بعض الملفات مفقودة!');
  if (missingFunctions.length > 0) {
    console.log(`\n   الدوال المفقودة: ${missingFunctions.join(', ')}`);
  }
  process.exit(1);
}
