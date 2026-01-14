#!/usr/bin/env node
/**
 * ✅ التحقق الشامل من جميع التبعيات والملفات المطلوبة
 */

import fs from 'fs';
import JSZip from 'jszip';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const zipPath = path.join(process.cwd(), 'supabase-edge-functions-deployment.zip');

console.log('🔍 التحقق الشامل من جميع الدوال والتبعيات...\n');

if (!fs.existsSync(zipPath)) {
  console.error('❌ ملف ZIP غير موجود!');
  process.exit(1);
}

// قراءة ملف ZIP
const zipData = fs.readFileSync(zipPath);
const zip = await JSZip.loadAsync(zipData);
const allFiles = Object.keys(zip.files);

// تعريف جميع الدوال والتبعيات
const dependencies = {
  'agentic-chat': {
    localFiles: ['performance-improvements.ts'],
    requiresFunctions: ['unified-knowledge-query', 'hybrid-rag', 'memory-service', 'cache-service'],
    requiresShared: false
  },
  'check-achievements': {
    localFiles: [],
    requiresFunctions: [],
    requiresShared: true
  },
  'rag-upload': {
    localFiles: [],
    requiresFunctions: ['generate-embeddings'],
    requiresShared: false
  },
  'unified-knowledge-query': {
    localFiles: [],
    requiresFunctions: ['hybrid-rag'],
    requiresShared: false
  }
};

// قائمة جميع الدوال
const allFunctions = [
  'academic-analysis',
  'admin-operations',
  'agentic-chat',
  'cache-service',
  'career-ai',
  'chat',
  'check-achievements',
  'cleanup-job',
  'course-data-import',
  'deadline-ai',
  'early-warning',
  'extract-course-pdf',
  'extract-study-plan',
  'generate-embeddings',
  'graph-query',
  'hybrid-rag',
  'import-student-records',
  'link-student',
  'lookup-student-email',
  'memory-service',
  'neo4j-query',
  'peer-matching-ai',
  'qdrant-sync',
  'rag-query',
  'rag-upload',
  'secure-chat-context',
  'seed-users',
  'simulator-ai',
  'student-data-import',
  'study-materials',
  'sync-neo4j',
  'unified-knowledge-query',
  'urag-query',
  'vector-search',
  'wellness-ai'
];

// دالة للتحقق من وجود ملف
function fileExists(filePath) {
  // تجرب جميع الأشكال المحتملة للمسار
  const patterns = [
    filePath,
    filePath.replace(/\//g, '\\'),
    filePath.replace(/\\/g, '/')
  ];
  
  for (const pattern of patterns) {
    const file = zip.files[pattern];
    if (file && !file.dir) {
      return true;
    }
  }
  
  // البحث بالاسم فقط
  const fileName = path.basename(filePath);
  return allFiles.some(f => {
    const entry = zip.files[f];
    return entry && !entry.dir && f.endsWith(fileName);
  });
}

// دالة للتحقق من وجود function
function functionExists(funcName) {
  const patterns = [
    `functions/${funcName}/index.ts`,
    `functions\\${funcName}\\index.ts`,
    `functions/${funcName}\\index.ts`
  ];
  
  return patterns.some(pattern => fileExists(pattern));
}

console.log('📋 التحقق من جميع الدوال:\n');
let allFunctionsOK = true;
const missingFunctions = [];
const existingFunctions = [];

allFunctions.forEach(func => {
  if (functionExists(func)) {
    console.log(`  ✅ ${func}`);
    existingFunctions.push(func);
  } else {
    console.log(`  ❌ ${func} - غير موجود!`);
    missingFunctions.push(func);
    allFunctionsOK = false;
  }
});

// التحقق من الملفات المحلية الإضافية
console.log(`\n📁 التحقق من الملفات المحلية الإضافية:\n`);
let allLocalFilesOK = true;

Object.keys(dependencies).forEach(func => {
  const deps = dependencies[func];
  if (deps.localFiles && deps.localFiles.length > 0) {
    deps.localFiles.forEach(file => {
      const filePath = `functions/${func}/${file}`;
      if (fileExists(filePath)) {
        console.log(`  ✅ ${func}/${file}`);
      } else {
        console.log(`  ❌ ${func}/${file} - غير موجود!`);
        allLocalFilesOK = false;
      }
    });
  }
});

// التحقق من _shared
console.log(`\n📁 التحقق من الملفات المشتركة:\n`);
const sharedCorsExists = fileExists('functions/_shared/cors.ts');
if (sharedCorsExists) {
  console.log(`  ✅ _shared/cors.ts`);
} else {
  console.log(`  ❌ _shared/cors.ts - غير موجود!`);
  allLocalFilesOK = false;
}

// التحقق من التبعيات بين الدوال
console.log(`\n🔗 التحقق من التبعيات بين الدوال:\n`);
let allDepsOK = true;

Object.keys(dependencies).forEach(func => {
  if (!functionExists(func)) return;
  
  const deps = dependencies[func];
  
  // التحقق من الدوال المطلوبة
  if (deps.requiresFunctions && deps.requiresFunctions.length > 0) {
    deps.requiresFunctions.forEach(requiredFunc => {
      if (functionExists(requiredFunc)) {
        console.log(`  ✅ ${func} → ${requiredFunc}`);
      } else {
        console.log(`  ❌ ${func} → ${requiredFunc} (غير موجود!)`);
        allDepsOK = false;
      }
    });
  }
  
  // التحقق من _shared
  if (deps.requiresShared) {
    if (sharedCorsExists) {
      console.log(`  ✅ ${func} → _shared/cors.ts`);
    } else {
      console.log(`  ❌ ${func} → _shared/cors.ts (غير موجود!)`);
      allDepsOK = false;
    }
  }
});

// التحقق من config.toml
console.log(`\n⚙️  التحقق من ملف التكوين:\n`);
const configExists = fileExists('config.toml');
if (configExists) {
  console.log(`  ✅ config.toml`);
  
  // قراءة محتوى config.toml
  const configFile = zip.file('config.toml');
  if (configFile) {
    const configContent = await configFile.async('string');
    
    // التحقق من وجود إعدادات للدوال المهمة
    const importantFunctions = ['hybrid-rag', 'agentic-chat', 'chat', 'rag-upload'];
    console.log(`\n  📝 إعدادات JWT في config.toml:`);
    importantFunctions.forEach(func => {
      const pattern = new RegExp(`\\[functions\\.${func}\\]`, 'i');
      if (configContent.match(pattern)) {
        const lines = configContent.split('\n');
        const funcIndex = lines.findIndex(line => line.match(pattern));
        if (funcIndex !== -1 && funcIndex + 1 < lines.length) {
          const verifyJwt = lines[funcIndex + 1].trim();
          console.log(`     ✅ ${func}: ${verifyJwt}`);
        }
      } else {
        console.log(`     ⚠️  ${func}: (غير محدد - يستخدم الافتراضي)`);
      }
    });
  }
} else {
  console.log(`  ❌ config.toml - غير موجود!`);
  allDepsOK = false;
}

// التحقق الإضافي: rag-upload يستدعي generate-embeddings
console.log(`\n🔍 فحوصات إضافية:\n`);
if (functionExists('rag-upload') && functionExists('generate-embeddings')) {
  console.log(`  ✅ rag-upload → generate-embeddings (التبعية متوفرة)`);
} else if (functionExists('rag-upload')) {
  console.log(`  ❌ rag-upload → generate-embeddings (غير موجود!)`);
  allDepsOK = false;
}

// النتيجة النهائية
console.log(`\n${'='.repeat(70)}\n`);
console.log('📊 الملخص:\n');

const totalFunctions = allFunctions.length;
const foundFunctions = existingFunctions.length;
const missingFunctionsCount = missingFunctions.length;

console.log(`   الدوال:`);
console.log(`     ✅ موجودة: ${foundFunctions}/${totalFunctions}`);
if (missingFunctionsCount > 0) {
  console.log(`     ❌ مفقودة: ${missingFunctionsCount}`);
  console.log(`        ${missingFunctions.join(', ')}`);
}

console.log(`\n   الملفات:`);
console.log(`     ${allLocalFilesOK ? '✅' : '❌'} الملفات المحلية الإضافية`);
console.log(`     ${sharedCorsExists ? '✅' : '❌'} _shared/cors.ts`);
console.log(`     ${configExists ? '✅' : '❌'} config.toml`);

console.log(`\n   التبعيات:`);
console.log(`     ${allDepsOK ? '✅' : '❌'} جميع التبعيات متوفرة`);

if (allFunctionsOK && allLocalFilesOK && allDepsOK && sharedCorsExists && configExists) {
  console.log(`\n✅ ✅ ✅ جميع التحققات نجحت! ✅ ✅ ✅\n`);
  console.log(`🚀 الملف جاهز 100% للنشر على Supabase!`);
  console.log(`\n📦 يمكنك الآن إرسال الملف للنشر بثقة كاملة.\n`);
  process.exit(0);
} else {
  console.log(`\n❌ ❌ ❌ بعض التحققات فشلت! ❌ ❌ ❌\n`);
  console.log(`⚠️  يرجى إصلاح المشاكل قبل النشر.\n`);
  process.exit(1);
}
