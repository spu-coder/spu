#!/usr/bin/env node
/**
 * 🔍 سكريبت تشخيصي للتحقق من اتصال Supabase
 * Diagnostic script to check Supabase connection
 */

import { createClient } from '@supabase/supabase-js';
import https from 'https';
import dns from 'dns';
import { promisify } from 'util';

const resolve4 = promisify(dns.resolve4);
const resolve6 = promisify(dns.resolve6);

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || import.meta?.env?.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta?.env?.VITE_SUPABASE_PUBLISHABLE_KEY;

console.log('🔍 تشخيص اتصال Supabase\n');
console.log('='.repeat(60));

// 1. التحقق من متغيرات البيئة
console.log('\n1️⃣ التحقق من متغيرات البيئة:');
if (SUPABASE_URL) {
  console.log(`✅ VITE_SUPABASE_URL: ${SUPABASE_URL}`);
} else {
  console.log('❌ VITE_SUPABASE_URL غير موجود');
  console.log('   تأكد من وجوده في ملف .env.local');
}

if (SUPABASE_KEY) {
  console.log(`✅ VITE_SUPABASE_PUBLISHABLE_KEY: ${SUPABASE_KEY.substring(0, 20)}...`);
} else {
  console.log('❌ VITE_SUPABASE_PUBLISHABLE_KEY غير موجود');
}

// 2. استخراج اسم النطاق من URL
let hostname;
try {
  const url = new URL(SUPABASE_URL || '');
  hostname = url.hostname;
  console.log(`\n2️⃣ اسم النطاق المستخرج: ${hostname}`);
} catch (e) {
  console.log(`\n❌ خطأ في تحليل URL: ${e.message}`);
  process.exit(1);
}

// 3. التحقق من DNS
console.log(`\n3️⃣ التحقق من DNS لـ ${hostname}:`);
try {
  const ipv4 = await resolve4(hostname);
  console.log(`✅ IPv4: ${ipv4[0]}`);
} catch (e) {
  console.log(`❌ فشل حل DNS IPv4: ${e.message}`);
}

try {
  const ipv6 = await resolve6(hostname);
  console.log(`✅ IPv6: ${ipv6[0]}`);
} catch (e) {
  // IPv6 قد لا يكون متاحاً، ليس بالضرورة خطأ
  console.log(`⚠️ IPv6 غير متاح (هذا طبيعي)`);
}

// 4. التحقق من الاتصال HTTPS
console.log(`\n4️⃣ التحقق من الاتصال HTTPS:`);
const checkHTTPS = () => {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: hostname,
      port: 443,
      path: '/',
      method: 'GET',
      timeout: 5000
    };

    const req = https.request(options, (res) => {
      console.log(`✅ الاتصال HTTPS يعمل!`);
      console.log(`   Status: ${res.statusCode}`);
      console.log(`   Headers: ${JSON.stringify(res.headers, null, 2)}`);
      resolve(res.statusCode);
    });

    req.on('error', (e) => {
      console.log(`❌ خطأ في الاتصال HTTPS: ${e.message}`);
      reject(e);
    });

    req.on('timeout', () => {
      req.destroy();
      console.log(`❌ انتهت مهلة الاتصال (timeout)`);
      reject(new Error('Timeout'));
    });

    req.end();
  });
};

try {
  await checkHTTPS();
} catch (e) {
  console.log(`   ⚠️ فشل الاتصال HTTPS`);
}

// 5. اختبار Supabase Client
console.log(`\n5️⃣ اختبار Supabase Client:`);
if (SUPABASE_URL && SUPABASE_KEY) {
  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
    
    // محاولة استعلام بسيط
    const { data, error } = await supabase
      .from('profiles')
      .select('count')
      .limit(1);
    
    if (error) {
      console.log(`⚠️ خطأ في الاستعلام: ${error.message}`);
      console.log(`   Code: ${error.code}`);
      console.log(`   Details: ${error.details}`);
      
      if (error.code === 'PGRST116') {
        console.log(`   ℹ️ الجدول غير موجود (هذا طبيعي إذا لم يكن الجدول موجوداً)`);
      }
    } else {
      console.log(`✅ Supabase Client يعمل!`);
    }
  } catch (e) {
    console.log(`❌ خطأ في Supabase Client: ${e.message}`);
  }
} else {
  console.log(`⚠️ تخطي اختبار Supabase Client (مفاتيح غير موجودة)`);
}

// 6. التوصيات
console.log(`\n6️⃣ التوصيات:`);
if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.log(`   ❌ تأكد من وجود ملف .env.local بالمتغيرات التالية:`);
  console.log(`      VITE_SUPABASE_URL=https://irmijpcfimztdxjcdlcx.supabase.co`);
  console.log(`      VITE_SUPABASE_PUBLISHABLE_KEY=your_key_here`);
}

console.log(`\n   ✅ تحقق من:`);
console.log(`      1. اتصال الإنترنت يعمل`);
console.log(`      2. لا يوجد VPN/Proxy يعطل الاتصال`);
console.log(`      3. Supabase Dashboard يعمل: https://supabase.com/dashboard`);
console.log(`      4. المشروع نشط وليس معطلاً`);

console.log(`\n   🔄 خطوات الإصلاح:`);
console.log(`      1. أعد تشغيل DNS: ipconfig /flushdns`);
console.log(`      2. أعد تشغيل المتصفح`);
console.log(`      3. أعد تشغيل خادم التطوير`);

console.log('\n' + '='.repeat(60));
console.log('✅ انتهى التشخيص\n');
