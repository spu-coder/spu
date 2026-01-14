import fs from 'fs';
import JSZip from 'jszip';
import path from 'path';

const zipPath = 'supabase-edge-functions-deployment.zip';

try {
  console.log('🔍 فحص ملف ZIP...\n');
  
  const zipData = fs.readFileSync(zipPath);
  const zip = await JSZip.loadAsync(zipData);
  
  const allFiles = Object.keys(zip.files).filter(f => !zip.files[f].dir);
  
  console.log(`📊 إجمالي الملفات: ${allFiles.length}\n`);
  
  // التحقق من الدوال
  const functions = {};
  allFiles.forEach(file => {
    const match = file.match(/functions\/([^/\\]+)\/(.+)$/);
    if (match) {
      const funcName = match[1];
      const fileName = match[2];
      if (!functions[funcName]) {
        functions[funcName] = [];
      }
      functions[funcName].push(fileName);
    }
  });
  
  console.log(`📋 الدوال الموجودة (${Object.keys(functions).length}):\n`);
  Object.keys(functions).sort().forEach(func => {
    console.log(`  ✅ ${func}`);
    functions[func].forEach(file => {
      if (file !== 'index.ts') {
        console.log(`     └── ${file}`);
      }
    });
  });
  
  // التحقق من التبعيات المهمة
  console.log(`\n🔗 التحقق من التبعيات:\n`);
  
  const checks = [
    { name: 'agentic-chat → performance-improvements.ts', check: () => 
      functions['agentic-chat']?.includes('performance-improvements.ts') },
    { name: 'check-achievements → _shared/cors.ts', check: () => 
      functions['_shared']?.includes('cors.ts') },
    { name: 'rag-upload → generate-embeddings', check: () => 
      'generate-embeddings' in functions },
    { name: 'unified-knowledge-query → hybrid-rag', check: () => 
      'hybrid-rag' in functions },
    { name: 'agentic-chat → unified-knowledge-query', check: () => 
      'unified-knowledge-query' in functions },
    { name: 'config.toml موجود', check: () => 
      allFiles.some(f => f.includes('config.toml')) }
  ];
  
  let allOK = true;
  checks.forEach(({ name, check }) => {
    const result = check();
    console.log(`  ${result ? '✅' : '❌'} ${name}`);
    if (!result) allOK = false;
  });
  
  console.log(`\n${'='.repeat(60)}\n`);
  if (allOK) {
    console.log('✅ ✅ ✅ جميع التحققات نجحت! ✅ ✅ ✅\n');
    console.log('🚀 الملف جاهز 100% للنشر!\n');
  } else {
    console.log('❌ بعض التحققات فشلت!\n');
  }
  
} catch (error) {
  console.error('❌ خطأ:', error.message);
  process.exit(1);
}
