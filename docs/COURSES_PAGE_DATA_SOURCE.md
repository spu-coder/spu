# مصدر بيانات صفحة المقررات الأكاديمية

## نظرة عامة

صفحة **المقررات الأكاديمية** (`src/pages/Courses.tsx`) تجمع البيانات من مصادر متعددة لعرض معلومات شاملة عن مقررات الطالب.

---

## مصادر البيانات الرئيسية

### 1. السجلات الأكاديمية (Academic Records) - المصدر الأساسي

**الجدول:** `student_academic_records` في Supabase

**الـ Hook:** `useAcademicRecord()` من `src/hooks/useAcademicRecord.ts`

**ما يحتويه:**
- جميع المقررات التي درسها الطالب
- العلامات النهائية (`final_grade`)
- التقديرات الحرفية (`letter_grade`)
- الساعات المعتمدة (`course_credits`)
- السنة الأكاديمية والفصل (`academic_year`, `semester`)
- حالة المقرر (ناجح، راسب، منسحب، معادلة)
- المعدل التراكمي (`cumulative_gpa_points`)
- إجمالي الساعات المكتملة (`total_completed_hours`)

**كيفية الوصول:**
```typescript
const { summary, allCourses, records, isLoading } = useAcademicRecord();
```

**الملفات المرتبطة:**
- `src/hooks/useAcademicRecord.ts` - Hook لجلب ومعالجة البيانات
- `src/pages/Courses.tsx` - صفحة العرض (السطر 157)
- `supabase/migrations/all_migrations_combined.sql` - تعريف الجدول

**كيفية التعديل:**
- تعديل البيانات: من خلال صفحة الإدارة `src/components/admin/AcademicRecordsImport.tsx`
- تعديل المنطق: في `src/hooks/useAcademicRecord.ts`
- تعديل العرض: في `src/pages/Courses.tsx`

---

### 2. تفاصيل المقررات (Course Details)

**المصادر (بترتيب الأولوية):**

#### أ. البيانات المحلية (Local Neo4j)
**الملف:** `public/data/knowledge_graph.json`
**الخدمة:** `src/services/localNeo4j.ts`

**ما يحتويه:**
- وصف المقرر (`description`, `description_ar`)
- الأهداف (`objectives_en`, `objectives_ar`)
- الساعات النظرية والعملية (`hours_theory`, `hours_lab`)
- القسم (`department`)
- المستوى الدراسي (`year_level`)

**كيفية الوصول:**
```typescript
const { getCourses: getNeo4jCourses } = useNeo4jQuery();
const courses = localNeo4j.getAllCourses();
```

**الملفات المرتبطة:**
- `src/services/localNeo4j.ts` - خدمة قراءة البيانات المحلية
- `src/hooks/api/useNeo4jQuery.ts` - Hook للاستعلامات
- `public/data/knowledge_graph.json` - ملف البيانات

#### ب. قاعدة البيانات (Supabase)
**الجدول:** `courses` في Supabase

**كيفية الوصول:**
```typescript
const { data: courseDetails } = useQuery({
  queryKey: ['course-details-local'],
  queryFn: async () => {
    const { data } = await supabase
      .from('courses')
      .select('*')
      .eq('is_active', true);
    return data;
  }
});
```

**الملفات المرتبطة:**
- `src/pages/Courses.tsx` (السطر 219-259)
- `src/components/admin/UnifiedPlansAndCoursesManager.tsx` - إدارة المقررات

---

### 3. إحصائيات المقررات (Course Statistics)

**المصدر:** Function في Supabase `get_course_statistics()`

**ما يحتويه:**
- عدد المسجلين (`total_enrollments`)
- عدد الناجحين (`pass_count`)
- عدد الراسبين (`fail_count`)
- عدد المنسحبين (`withdraw_count`)
- عدد النجاح المشروط (`conditional_count`)
- متوسط العلامة (`average_grade`)
- نسبة النجاح (`pass_rate`)
- نسبة الرسوب (`fail_rate`)
- تقييم الصعوبة (`difficulty_rating`)

**كيفية الوصول:**
```typescript
const { data: courseStatistics } = useQuery({
  queryKey: ['course-statistics'],
  queryFn: async () => {
    const { data } = await supabase.rpc('get_course_statistics');
    return data;
  }
});
```

**الملفات المرتبطة:**
- `src/pages/Courses.tsx` (السطر 196-216)
- `supabase/migrations/all_migrations_combined.sql` - تعريف الـ Function

---

### 4. العلاقات والروابط (Relationships)

**المصدر:** البيانات المحلية (Local Neo4j) من `knowledge_graph.json`

**ما يحتويه:**
- **المهارات (Skills):** المهارات المكتسبة من كل مقرر
- **المواضيع (Topics):** المواضيع التي يغطيها المقرر
- **الأدوات (Tools):** الأدوات المستخدمة في المقرر
- **المسارات المهنية (Career Paths):** المسارات المرتبطة بالمقرر
- **المتطلبات السابقة (Prerequisites):** المقررات المطلوبة قبل دراسة المقرر
- **المقررات التابعة (Dependents):** المقررات التي تعتمد على هذا المقرر

**كيفية الوصول:**
```typescript
const neo4jCoursesData = useMemo(() => {
  const courses = localNeo4j.getAllCourses();
  const prerequisites = localNeo4j.getAllPrerequisites();
  const majors = localNeo4j.getAllMajors();
  // ... بناء الخرائط
}, [neo4jDataLoaded]);
```

**الملفات المرتبطة:**
- `src/pages/Courses.tsx` (السطر 262-572)
- `src/services/localNeo4j.ts`
- `public/data/knowledge_graph.json`

---

### 5. الخطط الدراسية (Study Plans)

**الجدول:** `study_plans` و `study_plan_courses` في Supabase

**ما يحتويه:**
- معلومات الخطة الدراسية (الكلية، التخصص، السنة)
- قائمة المقررات في الخطة
- ترتيب المقررات حسب الفصول
- المتطلبات السابقة لكل مقرر في الخطة

**كيفية الوصول:**
```typescript
// من جدول students
const { plan_year, plan_id } = useAcademicRecord();

// جلب الخطة
const { data: studyPlan } = await supabase
  .from('study_plans')
  .select('*')
  .eq('id', plan_id)
  .single();

// جلب مقررات الخطة
const { data: planCourses } = await supabase
  .from('study_plan_courses')
  .select('*')
  .eq('study_plan_id', plan_id);
```

**الملفات المرتبطة:**
- `src/hooks/useAcademicRecord.ts` (السطر 353, 849)
- `src/components/admin/UnifiedPlansAndCoursesManager.tsx` - إدارة الخطط
- `src/components/admin/StudyPlansManagement.tsx` - إدارة الخطط الدراسية
- `supabase/migrations/all_migrations_combined.sql` - تعريف الجداول

---

## تدفق البيانات في الصفحة

```
1. useAcademicRecord() 
   └─> student_academic_records (المقررات والعلامات)
   
2. get_course_statistics() 
   └─> إحصائيات المقررات
   
3. localNeo4j.getAllCourses()
   └─> knowledge_graph.json (تفاصيل المقررات والعلاقات)
   
4. supabase.from('courses')
   └─> جدول courses (تفاصيل إضافية - fallback)
   
5. study_plans + study_plan_courses
   └─> معلومات الخطة الدراسية
```

---

## كيفية التعديل الجذري

### 1. تعديل بيانات المقررات

#### أ. تعديل السجلات الأكاديمية
**الملف:** `src/components/admin/AcademicRecordsImport.tsx`
- رفع ملف Excel/CSV جديد
- تعديل سجلات موجودة
- حذف سجلات

#### ب. تعديل تفاصيل المقررات
**الملف:** `src/components/admin/UnifiedPlansAndCoursesManager.tsx`
- إضافة/تعديل/حذف مقررات
- تعديل الوصف والأهداف
- تعديل الساعات

#### ج. تعديل البيانات المحلية (Neo4j)
**الملف:** `public/data/knowledge_graph.json`
- تعديل الملف مباشرة
- أو استخدام أدوات الإدارة في الواجهة

---

### 2. تعديل منطق المعالجة

#### أ. منطق حساب المعدل والساعات
**الملف:** `src/hooks/useAcademicRecord.ts`
- السطر 421-753: حساب الـ Summary
- السطر 94-335: دوال التحقق من العلامات
- السطر 436: تحديد الساعات المطلوبة (180 للخطة 2025، 173 للقديمة)

#### ب. منطق عرض المقررات
**الملف:** `src/pages/Courses.tsx`
- السطر 600-1200: بناء قائمة المقررات المعروضة
- السطر 1300-2000: عرض البطاقات والتفاصيل

---

### 3. تعديل الخطط الدراسية

#### أ. إدارة الخطط
**الملف:** `src/components/admin/UnifiedPlansAndCoursesManager.tsx`
- رفع خطة دراسية جديدة (TXT, CSV, JSON)
- تعديل خطة موجودة
- حذف خطة

#### ب. Edge Function لمعالجة الخطط
**الملف:** `supabase/functions/graph-query/index.ts`
- السطر 729-1492: معالجة ملفات الخطط
- `parsePlan2025TXT`: معالجة خطة 2025
- `parsePlanOldTXT`: معالجة الخطة القديمة

---

### 4. تعديل قاعدة البيانات

**الملف:** `supabase/migrations/all_migrations_combined.sql`

**الجداول الرئيسية:**
- `student_academic_records` (السطر 2730+): السجلات الأكاديمية
- `study_plans` (السطر 58+): الخطط الدراسية
- `study_plan_courses` (السطر 80+): مقررات الخطط
- `courses` (في ملفات أخرى): تفاصيل المقررات

**لإضافة تعديلات:**
1. إنشاء ملف migration جديد في `supabase/migrations/`
2. أو تعديل `all_migrations_combined.sql`
3. تطبيق التعديلات على قاعدة البيانات

---

## نقاط مهمة للتعديل الجذري

### 1. تحديد الخطة الدراسية
**الملف:** `supabase/migrations/all_migrations_combined.sql` (السطر 1618-1663)
- Function `determine_student_plan_year()`: تحدد الخطة بناءً على الرقم الجامعي
- طلاب 425+ → خطة 2025 (180 ساعة)
- طلاب 422-424 → خطة قديمة (173 ساعة)
- طلاب 421 وما دون → تحقق من وجود P (معادلة)

### 2. منطق المعادلة (Equivalency)
**الملف:** `src/hooks/useAcademicRecord.ts` (السطر 121-136, 455-482)
- حرف P أو علامة 60 = معادلة
- المعادلة تعيد تعيين السجلات السابقة
- فقط المقررات بعد المعادلة تحتسب في المعدل

### 3. حساب المعدل التراكمي
**الملف:** `src/hooks/useAcademicRecord.ts` (السطر 554-603)
- يحسب من المقررات بعد المعادلة فقط
- يستثني P, W, I من الحساب
- يستخدم القيم الرسمية من السجلات عند توفرها

---

## الملفات الرئيسية للتعديل

### للبيانات:
1. `src/hooks/useAcademicRecord.ts` - منطق جلب ومعالجة السجلات
2. `src/pages/Courses.tsx` - عرض المقررات
3. `src/components/admin/AcademicRecordsImport.tsx` - استيراد السجلات
4. `src/components/admin/UnifiedPlansAndCoursesManager.tsx` - إدارة المقررات والخطط
5. `public/data/knowledge_graph.json` - البيانات المحلية

### لقاعدة البيانات:
1. `supabase/migrations/all_migrations_combined.sql` - تعريف الجداول
2. `supabase/functions/graph-query/index.ts` - معالجة الخطط

### للخدمات:
1. `src/services/localNeo4j.ts` - قراءة البيانات المحلية

---

## نصائح للتعديل الجذري

1. **ابدأ من البيانات:** تأكد من فهم بنية `student_academic_records` أولاً
2. **اختبر المنطق:** راجع `useAcademicRecord.ts` لفهم كيفية معالجة البيانات
3. **احفظ النسخ الاحتياطية:** قبل تعديل قاعدة البيانات
4. **اختبر التغييرات:** استخدم صفحة الإدارة لاختبار التعديلات
5. **راجع التوثيق:** اقرأ `docs/STUDY_PLANS_UPLOAD_IMPLEMENTATION.md` لفهم نظام الخطط

---

## الأسئلة الشائعة

**س: من أين تأتي العلامات؟**
ج: من جدول `student_academic_records` في Supabase

**س: كيف يتم تحديد المقررات المتبقية؟**
ج: من خلال مقارنة مقررات الطالب مع مقررات الخطة الدراسية (`study_plan_courses`)

**س: كيف يتم حساب المعدل التراكمي؟**
ج: في `useAcademicRecord.ts` - يحسب من المقررات الناجحة بعد المعادلة فقط

**س: أين يتم تخزين الخطط الدراسية؟**
ج: في جدول `study_plans` و `study_plan_courses` في Supabase

**س: كيف أعدل خطة دراسية؟**
ج: من خلال `UnifiedPlansAndCoursesManager.tsx` أو رفع ملف جديد عبر Edge Function
