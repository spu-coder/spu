# استخدامات معلومات التخصصات والأقسام في النظام

هذا الملف يوثق جميع الصفحات والمكونات التي تستخدم معلومات التخصصات والأقسام بشكل مباشر ومهم.

## 📋 الصفحات والمكونات التي تستخدم قوائم التخصصات

### 1. **صفحة التسجيل (Auth.tsx)** ⭐⭐⭐
**الملف:** `src/pages/Auth.tsx`
**الأهمية:** عالية جداً
**الاستخدام:**
- يحتوي على قائمة `specializations` الكاملة (خطة 2026، 2022، وما قبل 2022)
- يستخدمها في نموذج التسجيل لاختيار التخصص
- القيمة المحفوظة: `registerForm.department`
- **يجب تحديثها عند تغيير التخصصات**

```typescript
// السطور 20-49: تعريف قائمة التخصصات
const specializations2026 = [...]
const specializations2022 = [...]
const specializationsLegacy = [...]
const specializations = [...]
```

---

### 2. **صفحة الملف الشخصي (Profile.tsx)** ⭐⭐⭐
**الملف:** `src/pages/Profile.tsx`
**الأهمية:** عالية جداً
**الاستخدام:**
- يحتوي على قائمة `SPECIALIZATIONS` الكاملة
- يستخدمها في طلب تغيير التخصص
- يعرض التخصص الحالي للطالب
- **يجب تحديثها عند تغيير التخصصات**

```typescript
// السطور 25-55: تعريف قائمة التخصصات
const SPECIALIZATIONS = [...]
```

---

### 3. **مكون طلبات التخصص (SpecializationRequests.tsx)** ⭐⭐⭐
**الملف:** `src/components/admin/SpecializationRequests.tsx`
**الأهمية:** عالية جداً
**الاستخدام:**
- يحتوي على `MAJOR_NAME_MAPPING` لربط التخصصات القديمة بالجديدة
- يستخدم دالة `areSpecializationsEquivalent()` للمقارنة بين التخصصات
- يعالج طلبات تغيير التخصص
- يتحقق من تطابق التخصصات بين الملف الشخصي والسجلات الأكاديمية
- **يحتاج تحديث `MAJOR_NAME_MAPPING` عند إضافة تخصصات جديدة**

```typescript
// السطور 65-75: خريطة أسماء التخصصات
const MAJOR_NAME_MAPPING: Record<string, string> = {
  'هندسة البرمجيات ونظم المعلومات': 'هندسة البرمجيات ونظم المعلومات الذكية',
  'هندسة الذكاء الصنعي وعلوم البيانات': 'هندسة الذكاء الاصطناعي وعلوم البيانات',
  // ... المزيد
}
```

---

### 4. **مكون مزامنة Neo4j (Neo4jDataSync.tsx)** ⭐⭐
**الملف:** `src/components/admin/Neo4jDataSync.tsx`
**الأهمية:** متوسطة
**الاستخدام:**
- يحتوي على منطق اكتشاف القسم من اسم الملف أو المحتوى
- يستخدم أسماء التخصصات المكتوبة بشكل مباشر
- **يحتاج تحديث عند تغيير أسماء التخصصات**

```typescript
// السطور 234-247: اكتشاف القسم
let department = 'هندسة الذكاء الاصطناعي';
if (fileName.includes('برمجيات') || content.includes('هندسة البرمجيات ونظم المعلومات')) {
  department = 'هندسة البرمجيات ونظم المعلومات الذكية';
}
// ... المزيد
```

---

### 5. **صفحة الإدارة (Admin.tsx)** ⭐
**الملف:** `src/pages/Admin.tsx`
**الأهمية:** منخفضة
**الاستخدام:**
- يحتوي على قائمة أقسام قديمة في نموذج إضافة مقرر
- **يحتاج تحديث ليتوافق مع التخصصات الجديدة**

```typescript
// السطور 1618-1621: قائمة أقسام قديمة
<SelectItem value="هندسة المعلوماتية">هندسة المعلوماتية</SelectItem>
<SelectItem value="هندسة الاتصالات">هندسة الاتصالات</SelectItem>
```

---

## 🔧 المكونات والـ Hooks التي تستخدم معلومات التخصصات

### 6. **Hook مطابقة الأقران (usePeerMatching.ts)** ⭐⭐
**الملف:** `src/hooks/usePeerMatching.ts`
**الاستخدام:**
- يستخدم `department` لحساب التوافق بين الطلاب
- نفس القسم = +20 نقطة توافق
- **يعتمد على قيمة `department` من قاعدة البيانات**

```typescript
// السطر 198: حساب التوافق
if (s.department === currentStudent.department) compatibility += 20;
```

---

### 7. **لوحة الطالب (StudentDashboard.tsx)** ⭐⭐
**الملف:** `src/components/dashboard/StudentDashboard.tsx`
**الاستخدام:**
- يعرض التخصص الحالي للطالب
- يستخدم قيمة افتراضية: `'هندسة المعلوماتية'`
- **يحتاج تحديث القيمة الافتراضية**

```typescript
// السطر 207: عرض التخصص
department: summary?.major || student?.department || (isRTL ? 'هندسة المعلوماتية' : 'Computer Engineering'),
```

---

### 8. **Hook طلاب المرشد (useAdvisorStudents.ts)** ⭐
**الملف:** `src/hooks/useAdvisorStudents.ts`
**الاستخدام:**
- يحتوي على `departmentMap` لربط الأقسام
- يعرض معلومات التخصص للطلاب
- **يحتاج تحديث عند تغيير أسماء التخصصات**

---

### 9. **صفحة الدردشة (Chat.tsx)** ⭐
**الملف:** `src/pages/Chat.tsx`
**الاستخدام:**
- يضيف معلومات التخصص إلى سياق المحادثة
- يستخدم `studentContext.department`
- **يعتمد على البيانات من قاعدة البيانات**

---

### 10. **صفحة التحليلات (Analytics.tsx)** ⭐
**الملف:** `src/pages/Analytics.tsx`
**الاستخدام:**
- يعرض معلومات التخصص في التحليلات
- **يعتمد على البيانات من قاعدة البيانات**

---

## 📊 قاعدة البيانات

### جداول قاعدة البيانات التي تحتوي على `department`:
1. **`students`** - يحتوي على `department`
2. **`academic_records`** - يحتوي على `department` و `major`
3. **`specialization_change_requests`** - يحتوي على `current_specialization` و `requested_specialization`
4. **`profiles`** - قد يحتوي على معلومات التخصص

---

## ⚠️ ملاحظات مهمة

### 1. **التحديثات المطلوبة:**
- ✅ تم تحديث `Auth.tsx` (صفحة التسجيل)
- ✅ تم تحديث `Profile.tsx` (صفحة الملف الشخصي)
- ✅ تم تحديث `SpecializationRequests.tsx` - إضافة التخصصات الجديدة إلى `MAJOR_NAME_MAPPING`
- ✅ تم تحديث `Neo4jDataSync.tsx` - إضافة التخصصات الجديدة في منطق الاكتشاف
- ✅ تم تحديث `Admin.tsx` - تحديث قائمة الأقسام في نموذج إضافة المقرر
- ✅ تم تحديث `StudentDashboard.tsx` - تحديث القيمة الافتراضية
- ✅ تم تحديث `useAdvisorStudents.ts` - تحديث `departmentMap` ليشمل جميع الخطط
- ✅ تم تحديث `i18n/locales/ar.json` و `en.json` - تحديث قسم `departments`
- ✅ تم تحديث `ChatSettings.tsx` - تحديث النص الافتراضي ليشمل الأقسام الجديدة
- ✅ تم تحديث `SuggestedQuestions.tsx` - تحديث الأسئلة المقترحة
- ✅ تم تحديث `ChatInput.tsx` - تحديث الأسئلة المقترحة

### 2. **التخصصات الجديدة (خطة 2026):**
- هندسة البرمجيات ونظم المعلومات الذكية
- هندسة الذكاء الاصطناعي وعلوم البيانات
- هندسة نظم أمن المعلومات الذكية
- هندسة الروبوت والنظم الذكية
- هندسة الاتصالات الذكية
- الهندسة الطبية الذكية والمعلوماتية الحيوية

### 3. **التخصصات (خطة 2022):**
- هندسة البرمجيات ونظم المعلومات
- هندسة الذكاء الصنعي وعلوم البيانات
- هندسة أمن النظم والشبكات الحاسوبية
- هندسة التحكم والروبوت
- هندسة الاتصالات

### 4. **التخصصات القديمة (قبل 2022):**
- هندسة المعلوماتية

---

## ✅ التحديثات المكتملة

1. ✅ **تحديث `MAJOR_NAME_MAPPING` في `SpecializationRequests.tsx`:**
   - تم إضافة ربط بين تخصصات خطة 2022 و 2026
   - تم إضافة ربط بين التخصصات القديمة والجديدة

2. ✅ **تحديث منطق الاكتشاف في `Neo4jDataSync.tsx`:**
   - تم إضافة اكتشاف تخصصات خطة 2026
   - تم إضافة اكتشاف تخصصات خطة 2022
   - تم إضافة اكتشاف التخصصات القديمة

3. ✅ **تحديث `Admin.tsx`:**
   - تم استبدال قائمة الأقسام القديمة بقائمة محدثة تشمل جميع الخطط

4. ✅ **تحديث `StudentDashboard.tsx`:**
   - تم تحديث القيمة الافتراضية للتخصص من "هندسة المعلوماتية" إلى "غير محدد"

---

## 📝 ملخص

**الملفات التي تم تحديثها:**

### الواجهة الأمامية (Frontend):
- ✅ `src/pages/Auth.tsx` - قائمة التخصصات الكاملة
- ✅ `src/pages/Profile.tsx` - قائمة التخصصات الكاملة
- ✅ `src/components/admin/SpecializationRequests.tsx` - خريطة ربط التخصصات
- ✅ `src/components/admin/Neo4jDataSync.tsx` - منطق اكتشاف التخصصات
- ✅ `src/pages/Admin.tsx` - قائمة الأقسام في نموذج إضافة المقرر
- ✅ `src/components/dashboard/StudentDashboard.tsx` - القيمة الافتراضية
- ✅ `src/hooks/useAdvisorStudents.ts` - خريطة الأقسام
- ✅ `src/i18n/locales/ar.json` - قسم التخصصات في الترجمة العربية
- ✅ `src/i18n/locales/en.json` - قسم التخصصات في الترجمة الإنجليزية
- ✅ `src/components/admin/ChatSettings.tsx` - النص الافتراضي للدردشة
- ✅ `src/components/chat/SuggestedQuestions.tsx` - الأسئلة المقترحة
- ✅ `src/components/chat/ChatInput.tsx` - الأسئلة المقترحة

### Edge Functions (Backend):
- ✅ `supabase/functions/chat/index.ts` - SYSTEM_PROMPT وقائمة الأقسام
- ✅ `supabase/functions/agentic-chat/index.ts` - المصادر واسم الكلية
- ✅ `supabase/functions/sync-neo4j/index.ts` - القيمة الافتراضية
- ✅ `supabase/functions/course-data-import/index.ts` - منطق الاكتشاف

**جميع التحديثات المطلوبة تم إكمالها بنجاح! ✅**

**الملفات التي تعتمد على قاعدة البيانات (لا تحتاج تحديث مباشر):**
- `src/hooks/usePeerMatching.ts`
- `src/pages/Chat.tsx`
- `src/pages/Analytics.tsx`
- `src/hooks/useAdvisorStudents.ts`
