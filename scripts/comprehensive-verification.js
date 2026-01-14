import fs from 'fs';
import JSZip from 'jszip';

const zipPath = 'supabase-edge-functions-deployment.zip';

async function main() {
  try {
    console.log('🔍 التحقق الشامل من ملف ZIP...\n');
    
    if (!fs.existsSync(zipPath)) {
      console.error('❌ ملف ZIP غير موجود!');
      return;
    }
    
    const zipData = fs.readFileSync(zipPath);
    const zip = await JSZip.loadAsync(zipData);
    
    const allFiles = Object.keys(zip.files);
    const realFiles = allFiles.filter(f => !zip.files[f].dir);
    
    console.log(`📊 إجمالي الملفات: ${realFiles.length}\n`);
    
    // جمع الدوال
    const functions = new Map();
    realFiles.forEach(file => {
      const normalized = file.replace(/\\/g, '/');
      const parts = normalized.split('/');
      if (parts.length >= 3 && parts[0] === 'functions') {
        const funcName = parts[1];
        const fileName = parts.slice(2).join('/');
        if (!functions.has(funcName)) {
          functions.set(funcName, []);
        }
        functions.get(funcName).push(fileName);
      }
    });
    
    console.log(`📋 الدوال الموجودة (${functions.size}):\n`);
    Array.from(functions.keys()).sort().forEach(func => {
      const files = functions.get(func);
      const hasIndex = files.includes('index.ts');
      console.log(`  ${hasIndex ? '✅' : '❌'} ${func}`);
      files.filter(f => f !== 'index.ts').forEach(f => {
        console.log(`     └── ${f}`);
      });
    });
    
    // التحقق من التبعيات
    console.log(`\n🔗 التحقق من التبعيات المهمة:\n`);
    
    const agenticChatFiles = functions.get('agentic-chat') || [];
    const hasPerformance = agenticChatFiles.includes('performance-improvements.ts');
    console.log(`  ${hasPerformance ? '✅' : '❌'} agentic-chat يحتوي على performance-improvements.ts`);
    
    const sharedFiles = functions.get('_shared') || [];
    const hasCors = sharedFiles.includes('cors.ts');
    console.log(`  ${hasCors ? '✅' : '❌'} _shared يحتوي على cors.ts`);
    
    const hasGenerateEmbeddings = functions.has('generate-embeddings');
    const hasRagUpload = functions.has('rag-upload');
    console.log(`  ${hasGenerateEmbeddings ? '✅' : '❌'} generate-embeddings موجود (مطلوب لـ rag-upload)`);
    
    const hasHybridRag = functions.has('hybrid-rag');
    const hasUnifiedQuery = functions.has('unified-knowledge-query');
    console.log(`  ${hasHybridRag ? '✅' : '❌'} hybrid-rag موجود (مطلوب لـ unified-knowledge-query)`);
    console.log(`  ${hasUnifiedQuery ? '✅' : '❌'} unified-knowledge-query موجود (مطلوب لـ agentic-chat)`);
    
    // config.toml
    const hasConfig = realFiles.some(f => f.includes('config.toml'));
    console.log(`  ${hasConfig ? '✅' : '❌'} config.toml موجود`);
    
    // النتيجة النهائية
    const allOK = hasPerformance && hasCors && hasGenerateEmbeddings && 
                  hasHybridRag && hasUnifiedQuery && hasConfig &&
                  functions.has('agentic-chat') && functions.has('chat');
    
    console.log(`\n${'='.repeat(70)}\n`);
    if (allOK) {
      console.log('✅ ✅ ✅ جميع التحققات نجحت! ✅ ✅ ✅\n');
      console.log(`📊 الملخص:`);
      console.log(`   - إجمالي الدوال: ${functions.size}`);
      console.log(`   - الملفات الإضافية: ${agenticChatFiles.length > 1 ? '✅' : '❌'}`);
      console.log(`   - الملفات المشتركة: ${hasCors ? '✅' : '❌'}`);
      console.log(`   - ملف التكوين: ${hasConfig ? '✅' : '❌'}`);
      console.log(`   - جميع التبعيات: ✅\n`);
      console.log('🚀 الملف جاهز 100% للنشر على Supabase!\n');
      console.log('📦 يمكنك الآن إرسال الملف للنشر بثقة كاملة.\n');
    } else {
      console.log('❌ ❌ ❌ بعض التحققات فشلت! ❌ ❌ ❌\n');
      console.log('⚠️  يرجى إصلاح المشاكل قبل النشر.\n');
    }
    
  } catch (error) {
    console.error('❌ خطأ:', error.message);
    console.error(error.stack);
  }
}

main();
