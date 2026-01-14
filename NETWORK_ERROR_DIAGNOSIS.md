# 🔍 تشخيص مشكلة ERR_NAME_NOT_RESOLVED

## 🚨 المشكلة

```
net::ERR_NAME_NOT_RESOLVED
GET https://irmijpcfimztdxjcdlcx.supabase.co/rest/v1/...
```

**الخطأ:** المتصفح لا يستطيع حل اسم النطاق `irmijpcfimztdxjcdlcx.supabase.co`

---

## 🔎 الأسباب المحتملة

### 1. ❌ مشكلة في الاتصال بالإنترنت
- تحقق من اتصالك بالإنترنت
- جرب فتح `https://supabase.com` في المتصفح

### 2. ❌ مشكلة DNS
- DNS لا يستطيع حل نطاق Supabase
- قد تكون على VPN أو Proxy يعطل الاتصال

### 3. ❌ Supabase Project معطل أو محذوف
- تحقق من Supabase Dashboard
- تأكد من أن المشروع نشط

### 4. ❌ متغيرات البيئة غير محددة
- تحقق من وجود `VITE_SUPABASE_URL` في `.env.local` أو `.env`
- تأكد من أن القيمة صحيحة

---

## ✅ الحلول المقترحة

### الحل 1: التحقق من متغيرات البيئة

**1. تحقق من وجود ملف `.env.local` في مجلد المشروع:**
```
VITE_SUPABASE_URL=https://irmijpcfimztdxjcdlcx.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your_key_here
```

**2. إذا كان الملف موجوداً، تأكد من:**
- URL صحيح (يبدأ بـ `https://`)
- لا يوجد مسافات إضافية
- المفاتيح صحيحة

**3. أعد تشغيل خادم التطوير:**
```bash
# أوقف الخادم (Ctrl+C)
npm run dev
# أو
bun dev
```

---

### الحل 2: التحقق من الاتصال

**في المتصفح، افتح Console وجرب:**
```javascript
fetch('https://irmijpcfimztdxjcdlcx.supabase.co')
  .then(() => console.log('✅ الاتصال يعمل'))
  .catch((e) => console.error('❌ خطأ:', e));
```

**أو في Terminal:**
```bash
# Windows PowerShell
Test-NetConnection irmijpcfimztdxjcdlcx.supabase.co -Port 443

# أو
curl https://irmijpcfimztdxjcdlcx.supabase.co
```

---

### الحل 3: التحقق من Supabase Dashboard

1. اذهب إلى: https://supabase.com/dashboard/project/irmijpcfimztdxjcdlcx
2. تأكد من:
   - المشروع نشط (ليس معطل)
   - الـ URL صحيح في Settings > API
   - الـ API Keys موجودة

---

### الحل 4: إعادة تعيين DNS

**Windows:**
```powershell
# فتح PowerShell كمسؤول
ipconfig /flushdns
ipconfig /release
ipconfig /renew
```

**ثم أعد تشغيل المتصفح والتطبيق**

---

### الحل 5: التحقق من Proxy/VPN

1. إذا كنت تستخدم VPN، جرّب إيقافه مؤقتاً
2. إذا كنت على شبكة شركة، قد تكون هناك قيود على الوصول إلى Supabase
3. جرّب استخدام Hotspot من الهاتف للتحقق

---

### الحل 6: استخدام IP مباشرة (للاختبار فقط)

**⚠️ تحذير:** هذا للاختبار فقط، لا تستخدمه في الإنتاج

1. احصل على IP الخاص بـ Supabase:
```bash
nslookup irmijpcfimztdxjcdlcx.supabase.co
```

2. استخدم IP مؤقتاً في `.env.local`:
```
VITE_SUPABASE_URL=https://[IP_ADDRESS]
```

**ملاحظة:** هذا قد لا يعمل بسبب SSL certificates

---

## 🔍 خطوات التشخيص السريع

### 1. تحقق من Console في المتصفح
```javascript
console.log('VITE_SUPABASE_URL:', import.meta.env.VITE_SUPABASE_URL);
console.log('VITE_SUPABASE_PUBLISHABLE_KEY:', import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ? '✅ موجود' : '❌ مفقود');
```

### 2. تحقق من Network Tab
- افتح DevTools > Network
- ابحث عن الطلب الفاشل
- تحقق من:
  - Status Code
  - Response Headers
  - Request URL

### 3. تحقق من ملف `.env.local`
- تأكد من وجوده في جذر المشروع
- تأكد من التنسيق الصحيح (لا مسافات حول `=`)
- تأكد من عدم وجود علامات اقتباس غير ضرورية

---

## 📝 ملاحظات

- **خطأ 409 Conflict** عند إنشاء profile يعني أن الاتصال يعمل أحياناً
- قد تكون المشكلة مؤقتة (Supabase maintenance)
- قد تكون المشكلة في الشبكة المحلية (Firewall/Proxy)

---

## 🆘 إذا استمرت المشكلة

1. **تحقق من Supabase Status:** https://status.supabase.com
2. **راجع Logs في Supabase Dashboard** للأخطاء من جانب الخادم
3. **اختبر من متصفح آخر** للتحقق من أن المشكلة ليست في المتصفح
4. **اختبر من جهاز آخر** للتحقق من أن المشكلة ليست في الشبكة المحلية

---

**تاريخ:** 2025-01-27
