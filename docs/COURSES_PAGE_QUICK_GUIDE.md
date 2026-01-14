# دليل سريع - صفحة المقررات الأكاديمية

## 📍 من أين تأتي البيانات؟

### 1. المقررات والعلامات
**المصدر:** جدول `student_academic_records` في Supabase
**الكود:** `src/hooks/useAcademicRecord.ts` (السطر 386-415)
```typescript
const { allCourses, records } = useAcademicRecord();
```

### 2. تفاصيل المقررات (الوصف، الأهداف، الساعات)
**المصدر:** 
- أولاً: `public/data/knowledge_graph.json` (البيانات المحلية)
- ثانياً: جدول `courses` في Supabase (fallback)
**الكود:** `src/pages/Courses.tsx` (السطر 219-259)

### 3. إحصائيات المقررات (نسبة النجاح، الصعوبة)
**المصدر:** Function `get_course_statistics()` في Supabase
**الكود:** `src/pages/Courses.tsx` (السطر 196-216)

### 4. العلاقات (المهارات، المتطلبات السابقة)
**المصدر:** `public/data/knowledge_graph.json`
**الكود:** `src/pages/Courses.tsx` (السطر 262-572)

### 5. الخطط الدراسية
**المصدر:** جداول `study_plans` و `study_plan_courses` في Supabase
**الكود:** `src/hooks/useAcademicRecord.ts` (السطر 353, 849)

---

## 🔧 كيف تعدل البيانات؟

### تعديل السجلات الأكاديمية
1. افتح: `src/components/admin/AcademicRecordsImport.tsx`
2. ارفع ملف Excel/CSV جديد
3. أو عدل السجلات الموجودة مباشرة

### تعديل تفاصيل المقررات
1. افتح: `src/components/admin/UnifiedPlansAndCoursesManager.tsx`
2. اختر "إدارة المقررات"
3. أضف/عدل/احذف مقررات

### تعديل البيانات المحلية (Neo4j)
1. افتح: `public/data/knowledge_graph.json`
2. عدل الملف مباشرة
3. أو استخدم أدوات الإدارة في الواجهة

### تعديل الخطط الدراسية
1. افتح: `src/components/admin/UnifiedPlansAndCoursesManager.tsx`
2. اختر "إدارة الخطط الدراسية"
3. ارفع خطة جديدة (TXT, CSV, JSON)

---

## 🎯 كيف تعدل المنطق؟

### تعديل حساب المعدل
**الملف:** `src/hooks/useAcademicRecord.ts`
- **السطر 436:** الساعات المطلوبة (180 للخطة 2025، 173 للقديمة)
- **السطر 554-603:** حساب المعدل التراكمي
- **السطر 142-169:** منطق النجاح/الرسوب

### تعديل عرض المقررات
**الملف:** `src/pages/Courses.tsx`
- **السطر 800-1200:** بناء قائمة المقررات
- **السطر 2000-2400:** عرض البطاقات
- **السطر 1500-1700:** الفلاتر والبحث

### تعديل قاعدة البيانات
**الملف:** `supabase/migrations/all_migrations_combined.sql`
- إضافة أعمدة: في تعريف الجدول
- تعديل Functions: في تعريف الـ Function
- إضافة جداول: إنشاء جدول جديد

---

## 📂 الملفات الرئيسية

| الملف | الوظيفة |
|------|---------|
| `src/pages/Courses.tsx` | صفحة العرض الرئيسية |
| `src/hooks/useAcademicRecord.ts` | منطق جلب ومعالجة السجلات |
| `src/components/admin/AcademicRecordsImport.tsx` | استيراد السجلات |
| `src/components/admin/UnifiedPlansAndCoursesManager.tsx` | إدارة المقررات والخطط |
| `src/services/localNeo4j.ts` | قراءة البيانات المحلية |
| `public/data/knowledge_graph.json` | البيانات المحلية (Neo4j) |
| `supabase/migrations/all_migrations_combined.sql` | تعريف قاعدة البيانات |

---

## 🔍 نقاط مهمة

### 1. المعادلة (Equivalency)
- حرف **P** أو علامة **60** = معادلة
- المعادلة تعيد تعيين السجلات السابقة
- فقط المقررات **بعد** المعادلة تحتسب في المعدل

### 2. تحديد الخطة الدراسية
- طلاب **425+** → خطة **2025** (180 ساعة)
- طلاب **422-424** → خطة قديمة (173 ساعة)
- طلاب **421 وما دون** → تحقق من وجود P

### 3. حساب المعدل
- يحسب من المقررات **بعد المعادلة** فقط
- يستثني **P, W, I** من الحساب
- يستخدم القيم الرسمية من السجلات عند توفرها

---

## 🚀 خطوات التعديل الجذري

1. **فهم البيانات:** اقرأ `COURSES_PAGE_DATA_SOURCE.md`
2. **راجع الكود:** اقرأ `COURSES_PAGE_CODE_REFERENCE.md`
3. **احفظ نسخة احتياطية:** من قاعدة البيانات
4. **عدل الكود:** ابدأ من الملفات المذكورة أعلاه
5. **اختبر:** استخدم صفحة الإدارة لاختبار التعديلات
6. **راجع:** تأكد من تطابق الأنواع (TypeScript)

---

## 📞 للمساعدة

- **التوثيق الكامل:** `docs/COURSES_PAGE_DATA_SOURCE.md`
- **مرجع الكود:** `docs/COURSES_PAGE_CODE_REFERENCE.md`
- **نظام الخطط:** `docs/STUDY_PLANS_UPLOAD_IMPLEMENTATION.md`
