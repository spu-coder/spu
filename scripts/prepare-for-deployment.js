#!/usr/bin/env node
/**
 * 📦 إعداد Edge Functions للنشر
 * يجمع جميع Edge Functions المعدلة في مجلد جاهز للمشاركة
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// إنشاء مجلد للتصدير
const outputDir = path.join(process.cwd(), 'edge-functions-to-deploy');
const functionsDir = path.join(outputDir, 'functions');

// قراءة جميع Functions من المشروع
const sourceFunctionsDir = path.join(process.cwd(), 'supabase', 'functions');
let functionsToPackage = [];

// إذا تم تحديد functions من السطر الأوامر، استخدمها
if (process.argv.slice(2).length > 0) {
  functionsToPackage = process.argv.slice(2);
} else {
  // قراءة جميع المجلدات من supabase/functions تلقائياً
  console.log('🔍 جارٍ قراءة جميع Edge Functions من المشروع...\n');
  
  if (fs.existsSync(sourceFunctionsDir)) {
    const items = fs.readdirSync(sourceFunctionsDir, { withFileTypes: true });
    
    items.forEach(item => {
      // استثناء _shared (سننسخه لاحقاً) والمجلدات الفارغة
      if (item.isDirectory() && item.name !== '_shared') {
        const funcPath = path.join(sourceFunctionsDir, item.name);
        const indexPath = path.join(funcPath, 'index.ts');
        
        // التحقق من وجود index.ts
        if (fs.existsSync(indexPath)) {
          functionsToPackage.push(item.name);
        } else {
          console.log(`⚠️  ${item.name} بدون index.ts - تم التخطي`);
        }
      }
    });
  }
  
  // ترتيب حسب الأهمية
  const priorityFunctions = ['agentic-chat', 'chat', 'rag-query', 'rag-upload'];
  functionsToPackage.sort((a, b) => {
    const aPriority = priorityFunctions.indexOf(a);
    const bPriority = priorityFunctions.indexOf(b);
    if (aPriority !== -1 && bPriority !== -1) return aPriority - bPriority;
    if (aPriority !== -1) return -1;
    if (bPriority !== -1) return 1;
    return a.localeCompare(b);
  });
}

console.log(`📦 إعداد ${functionsToPackage.length} Edge Functions للنشر...\n`);

// إنشاء مجلد التصدير
if (fs.existsSync(outputDir)) {
  console.log('🗑️  حذف المجلد القديم...');
  fs.rmSync(outputDir, { recursive: true, force: true });
}
fs.mkdirSync(functionsDir, { recursive: true });

// نسخ Functions
console.log('📋 نسخ Functions...\n');
let copiedCount = 0;
const copiedFunctions = [];

functionsToPackage.forEach(funcName => {
  const sourcePath = path.join(sourceFunctionsDir, funcName);
  const destPath = path.join(functionsDir, funcName);
  
  if (fs.existsSync(sourcePath)) {
    try {
      copyDirectory(sourcePath, destPath);
      console.log(`✅ ${funcName}`);
      copiedCount++;
      copiedFunctions.push(funcName);
    } catch (error) {
      console.log(`❌ ${funcName} - خطأ في النسخ: ${error.message}`);
    }
  } else {
    console.log(`⚠️  ${funcName} غير موجود - تم التخطي`);
  }
});

// نسخ _shared
const sharedPath = path.join(process.cwd(), 'supabase', 'functions', '_shared');
const sharedDest = path.join(functionsDir, '_shared');
if (fs.existsSync(sharedPath)) {
  copyDirectory(sharedPath, sharedDest);
  console.log('✅ _shared');
}

// إنشاء ملف README مع التعليمات بالعربي
const readmeContent = `# 📋 Edge Functions المعدلة للنشر

## 📝 الوصف

هذا المجلد يحتوي على Edge Functions المعدلة التي تحتاج للنشر في Supabase.

**تاريخ الإعداد:** ${new Date().toLocaleString('ar-SA')}

---

## 📁 المحتويات

### جميع Edge Functions (${copiedFunctions.length} function):
${copiedFunctions.map(f => `- ✅ \`${f}\``).join('\n')}

---

## 🚀 طريقة النشر (للمسؤول)

### الطريقة 1: من Supabase Dashboard (الأسهل) ⭐

1. **اذهب إلى Supabase Dashboard:**
   \`\`\`
   https://supabase.com/dashboard/project/irmijpcfimztdxjcdlcx/functions
   \`\`\`

2. **لكل Function في مجلد \`functions\` أعلاه:**
   
   **مثال: agentic-chat**
   - اختر \`agentic-chat\` من قائمة Functions
   - اضغط **Edit** أو **Update**
   - افتح ملف \`functions/agentic-chat/index.ts\` من هذا المجلد
   - انسخ **كل المحتوى**
   - الصقه في Editor في Supabase Dashboard
   - اضغط **Deploy** أو **Save**

   **كرر الخطوات لكل Function في القائمة أعلاه**

---

### الطريقة 2: استخدام Supabase CLI

1. **ثبّت Supabase CLI:**
   \`\`\`bash
   npm install -g supabase
   \`\`\`

2. **سجّل دخول:**
   \`\`\`bash
   supabase login
   \`\`\`

3. **اربط المشروع:**
   \`\`\`bash
   supabase link --project-ref irmijpcfimztdxjcdlcx
   \`\`\`

4. **انسخ Functions إلى المشروع:**
   - انسخ محتوى مجلد \`functions\` هنا
   - الصقه في \`supabase/functions\` في المشروع

5. **انشر كل Function:**
   \`\`\`bash
${copiedFunctions.map(f => `   supabase functions deploy ${f}`).join('\n')}
   \`\`\`

   **أو انشرها جميعاً دفعة واحدة:**
   \`\`\`bash
   ${copiedFunctions.map(f => `supabase functions deploy ${f}`).join(' && \\\n   ')}
   \`\`\`

---

## ⚠️ Functions الأهم (يجب نشرها أولاً)

1. **\`agentic-chat\`** ⭐⭐⭐ (الأهم - يحتوي على إصلاحات حرجة)
2. **\`chat\`** (إذا كان معدل)
3. باقي Functions حسب الحاجة

---

## ✅ التحقق من النشر

بعد نشر \`agentic-chat\`، تحقق من:

1. افتح التطبيق
2. اذهب إلى صفحة **Chat**
3. أرسل رسالة
4. افتح **Developer Tools** (F12)
5. اذهب إلى **Console**
6. ابحث عن:
   \`\`\`
   ✅ Using frontend context: GPA=...
   [Agentic Mode] 🚨 ALWAYS BLOCKED: Removed get_student_complete_profile...
   \`\`\`

إذا رأيت هذه الرسائل = النشر نجح! ✅

---

## 📞 للمساعدة

إذا واجهت أي مشكلة، راجع:
- ملف \`EDGE_FUNCTION_CHANGES_COMPLETE.md\` في المشروع
- أو تواصل مع مطور المشروع

---

**ملاحظة:** تأكد من نشر **جميع Functions المذكورة أعلاه** للحصول على أفضل أداء.

`;

fs.writeFileSync(path.join(outputDir, 'README.md'), readmeContent);

// إنشاء ملف تعليمات مختصر
const quickGuide = `# 🚀 دليل سريع للنشر

## الأسهل: من Supabase Dashboard

1. https://supabase.com/dashboard/project/irmijpcfimztdxjcdlcx/functions

2. لكل function:
   - اختر Function → Edit
   - انسخ محتوى index.ts من functions/[function-name]/index.ts
   - الصقه → Deploy

## Functions المطلوبة:
${copiedFunctions.map(f => `- ${f}`).join('\n')}

**الأهم: agentic-chat ⭐**
`;

fs.writeFileSync(path.join(outputDir, 'QUICK_GUIDE.md'), quickGuide);

console.log('\n✅ تم الإعداد بنجاح!\n');
console.log(`📁 المجلد جاهز: ${outputDir}`);
console.log(`\n📋 إجمالي Functions المعبأة: ${copiedCount} function`);
console.log(`\n📦 قائمة Functions:`);
copiedFunctions.forEach((f, i) => {
  const marker = f === 'agentic-chat' ? ' ⭐' : '';
  console.log(`   ${i + 1}. ${f}${marker}`);
});
console.log(`\n💡 الخطوات التالية:`);
console.log(`   1. اضغط مجلد "edge-functions-to-deploy" في ZIP`);
console.log(`   2. أرسله للمسؤول (WhatsApp / Email / أي طريقة)`);
console.log(`   3. المسؤول يتبع التعليمات في README.md\n`);

// دالة نسخ المجلد
function copyDirectory(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }
  
  const entries = fs.readdirSync(src, { withFileTypes: true });
  
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    
    if (entry.isDirectory()) {
      copyDirectory(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}
