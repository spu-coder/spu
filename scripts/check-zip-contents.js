import fs from 'fs';
import JSZip from 'jszip';
import path from 'path';

const zipPath = path.join(process.cwd(), 'supabase-edge-functions-deployment.zip');
const zipData = fs.readFileSync(zipPath);
const zip = await JSZip.loadAsync(zipData);

console.log('🔍 فحص محتويات ZIP...\n');

// البحث عن ملفات agentic-chat
const agenticFiles = Object.keys(zip.files).filter(f => f.includes('agentic-chat'));
console.log('📁 ملفات agentic-chat:');
agenticFiles.forEach(f => console.log(`  ${f}`));

// البحث عن ملفات _shared
const sharedFiles = Object.keys(zip.files).filter(f => f.includes('_shared'));
console.log('\n📁 ملفات _shared:');
sharedFiles.forEach(f => console.log(`  ${f}`));

// التحقق من وجود الملفات المطلوبة
const required = [
  { name: 'agentic-chat/index.ts', func: 'agentic-chat' },
  { name: 'agentic-chat/performance-improvements.ts', func: 'agentic-chat' },
  { name: '_shared/cors.ts', func: '_shared' },
  { name: 'chat/index.ts', func: 'chat' },
  { name: 'rag-query/index.ts', func: 'rag-query' },
  { name: 'urag-query/index.ts', func: 'urag-query' },
  { name: 'hybrid-rag/index.ts', func: 'hybrid-rag' },
  { name: 'memory-service/index.ts', func: 'memory-service' },
  { name: 'secure-chat-context/index.ts', func: 'secure-chat-context' },
  { name: 'unified-knowledge-query/index.ts', func: 'unified-knowledge-query' },
  { name: 'vector-search/index.ts', func: 'vector-search' },
  { name: 'cache-service/index.ts', func: 'cache-service' }
];

console.log('\n✅ التحقق من دوال الشات:\n');

let allFound = true;
required.forEach(({ name, func }) => {
  // البحث بطرق مختلفة
  const patterns = [
    `functions/${name}`,
    `functions\\${name}`,
    `functions/${name.replace(/\//g, '\\')}`
  ];
  
  let found = false;
  for (const pattern of patterns) {
    const file = zip.files[pattern];
    if (file && !file.dir) {
      found = true;
      break;
    }
  }
  
  // إذا لم نجد بالاسم الدقيق، نبحث بالجزء الأخير
  if (!found) {
    const fileName = name.split(/[\/\\]/).pop();
    found = Object.keys(zip.files).some(f => {
      const entry = zip.files[f];
      return !entry.dir && f.includes(func) && f.endsWith(fileName);
    });
  }
  
  console.log(`  ${found ? '✅' : '❌'} ${func}/${name.split('/').pop()}`);
  if (!found) {
    allFound = false;
    // عرض الملفات المشابهة
    const similar = Object.keys(zip.files).filter(f => f.includes(func));
    if (similar.length > 0) {
      console.log(`     موجود: ${similar.slice(0, 3).join(', ')}`);
    }
  }
});

console.log('\n' + '='.repeat(60));
if (allFound) {
  console.log('✅ جميع دوال الشات موجودة في ملف ZIP!');
} else {
  console.log('❌ بعض الملفات مفقودة!');
}
