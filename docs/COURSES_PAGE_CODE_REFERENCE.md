# مرجع الكود - صفحة المقررات الأكاديمية

## الملفات الرئيسية

### 1. صفحة العرض الرئيسية
**الملف:** `src/pages/Courses.tsx`

**السطر 157:** جلب البيانات الأساسية
```typescript
const { summary, allCourses, records, isLoading, hasAcademicRecord } = useAcademicRecord();
```

**السطر 196-216:** جلب إحصائيات المقررات
```typescript
const { data: courseStatistics = [] } = useQuery({
  queryKey: ['course-statistics'],
  queryFn: async () => {
    const { data, error } = await supabase.rpc('get_course_statistics');
    // ...
  }
});
```

**السطر 219-259:** جلب تفاصيل المقررات
```typescript
const { data: courseDetails = [] } = useQuery({
  queryKey: ['course-details-local'],
  queryFn: async () => {
    // محاولة من Neo4j المحلي أولاً
    const neo4jCourses = await getNeo4jCourses();
    // ثم من Supabase كـ fallback
    const { data } = await supabase.from('courses').select('*');
  }
});
```

**السطر 600-1200:** بناء قائمة المقررات المعروضة
- السطر 616-743: `completedCoursesMap` - خريطة المقررات المكتملة
- السطر 745-755: `passedCourseCodes` - رموز المقررات الناجحة
- السطر 800-1200: بناء `displayCourses` - المقررات المعروضة

**السطر 1300-2400:** عرض المقررات في الواجهة
- السطر 1360-1500: رأس الصفحة والإحصائيات
- السطر 1500-2000: الفلاتر والبحث
- السطر 2000-2400: بطاقات المقررات

---

### 2. Hook جلب السجلات الأكاديمية
**الملف:** `src/hooks/useAcademicRecord.ts`

**السطر 337-381:** جلب بيانات الطالب
```typescript
const { data: studentData } = useQuery({
  queryKey: ['student-link', user?.id],
  queryFn: async () => {
    const { data } = await supabase
      .from('students')
      .select('id, student_id, department, major, plan_year, plan_id')
      .eq('user_id', user.id);
    return data;
  }
});
```

**السطر 386-415:** جلب السجلات الأكاديمية
```typescript
const { data: records } = useQuery({
  queryKey: ['academic-records', studentData?.student_id],
  queryFn: async () => {
    const { data } = await supabase
      .from('student_academic_records')
      .select('*')
      .eq('student_id', studentData.student_id)
      .order('academic_year', { ascending: true });
    return data;
  }
});
```

**السطر 421-753:** حساب الـ Summary (المعدل، الساعات، إلخ)
```typescript
const summary: AcademicSummary | null = useMemo(() => {
  // تحديد الساعات المطلوبة بناءً على plan_year
  const REQUIRED_HOURS = (planYear && planYear >= 2025) ? 180 : 173;
  
  // معالجة المعادلة (Equivalency)
  // حساب المعدل التراكمي
  // حساب الساعات المكتملة
  // ...
}, [records, studentData]);
```

**السطر 757-832:** بناء قائمة جميع المقررات
```typescript
const allCourses: CourseRecord[] = useMemo(() => {
  // معالجة السجلات
  // اختيار أفضل سجل لكل مقرر
  // إرجاع المقررات المعالجة
}, [records]);
```

---

### 3. قاعدة البيانات - الجداول

**الملف:** `supabase/migrations/all_migrations_combined.sql`

#### جدول `student_academic_records`
**السطر 2730+:** تعريف الجدول
```sql
CREATE TABLE student_academic_records (
  id UUID PRIMARY KEY,
  student_id TEXT NOT NULL,
  academic_year TEXT,
  semester TEXT,
  course_code TEXT,
  course_name TEXT,
  course_credits INTEGER,
  final_grade NUMERIC,
  letter_grade TEXT,
  grade_points NUMERIC,
  total_completed_hours NUMERIC,
  cumulative_gpa_points NUMERIC,
  cumulative_gpa_percent NUMERIC,
  -- ...
);
```

#### جدول `study_plans`
**السطر 58-73:** تعريف الجدول
```sql
CREATE TABLE study_plans (
  id UUID PRIMARY KEY,
  major_code TEXT NOT NULL,
  major_name TEXT NOT NULL,
  major_name_ar TEXT,
  plan_data JSONB NOT NULL,
  is_active BOOLEAN DEFAULT TRUE,
  -- ...
);
```

#### جدول `study_plan_courses`
**السطر 80+:** تعريف الجدول
```sql
CREATE TABLE study_plan_courses (
  id UUID PRIMARY KEY,
  study_plan_id UUID REFERENCES study_plans(id),
  course_code TEXT NOT NULL,
  course_name TEXT,
  course_name_ar TEXT,
  semester_number INTEGER,
  credits INTEGER,
  prerequisites JSONB,
  -- ...
);
```

#### Function `get_course_statistics`
**في ملفات migrations:** إحصائيات المقررات
```sql
CREATE OR REPLACE FUNCTION get_course_statistics()
RETURNS TABLE (
  course_code TEXT,
  total_enrollments BIGINT,
  pass_count BIGINT,
  fail_count BIGINT,
  average_grade NUMERIC,
  pass_rate NUMERIC,
  -- ...
) AS $$
  -- حساب الإحصائيات من student_academic_records
$$;
```

---

### 4. إدارة المقررات والخطط

**الملف:** `src/components/admin/UnifiedPlansAndCoursesManager.tsx`

**السطر 209+:** جلب الخطط الدراسية
```typescript
const { data: studyPlans } = useQuery({
  queryKey: ['study-plans'],
  queryFn: async () => {
    const { data } = await supabase
      .from('study_plans')
      .select('*')
      .order('created_at', { ascending: false });
    return data;
  }
});
```

**السطر 330+:** إنشاء/تحديث خطة دراسية
```typescript
const handleSavePlan = async () => {
  const { data, error } = await supabase
    .from('study_plans')
    .upsert({
      id: selectedPlan?.id,
      major_code: majorCode,
      plan_data: planData,
      // ...
    });
};
```

---

### 5. استيراد السجلات الأكاديمية

**الملف:** `src/components/admin/AcademicRecordsImport.tsx`

**الوظيفة الرئيسية:** رفع ملف Excel/CSV يحتوي على السجلات الأكاديمية
- قراءة الملف
- معالجة البيانات
- إدراج/تحديث في `student_academic_records`

---

### 6. البيانات المحلية (Neo4j)

**الملف:** `src/services/localNeo4j.ts`

**الوظائف الرئيسية:**
```typescript
// جلب جميع المقررات
getAllCourses(): Course[]

// جلب جميع المتطلبات السابقة
getAllPrerequisites(): Prerequisite[]

// جلب جميع التخصصات
getAllMajors(): Major[]

// إعادة تحميل البيانات
reload(): Promise<void>
```

**مصدر البيانات:** `public/data/knowledge_graph.json`

---

## نقاط التعديل المهمة

### 1. تعديل منطق حساب المعدل
**الملف:** `src/hooks/useAcademicRecord.ts`
- **السطر 436:** تحديد الساعات المطلوبة
- **السطر 554-603:** حساب المعدل التراكمي
- **السطر 455-482:** منطق المعادلة

### 2. تعديل منطق عرض المقررات
**الملف:** `src/pages/Courses.tsx`
- **السطر 800-1200:** بناء `displayCourses`
- **السطر 2000-2400:** عرض البطاقات

### 3. تعديل الفلاتر والبحث
**الملف:** `src/pages/Courses.tsx`
- **السطر 1500-1600:** فلاتر الحالة (ناجح، راسب، إلخ)
- **السطر 1600-1700:** البحث والفلترة حسب السنة

### 4. تعديل قاعدة البيانات
**الملف:** `supabase/migrations/all_migrations_combined.sql`
- إضافة أعمدة جديدة
- تعديل Functions
- إضافة جداول جديدة

---

## أمثلة على التعديلات الشائعة

### مثال 1: تغيير الساعات المطلوبة
```typescript
// في src/hooks/useAcademicRecord.ts السطر 436
const REQUIRED_HOURS = (planYear && planYear >= 2025) ? 180 : 173;
// تغيير إلى:
const REQUIRED_HOURS = (planYear && planYear >= 2025) ? 200 : 173;
```

### مثال 2: إضافة فلتر جديد
```typescript
// في src/pages/Courses.tsx السطر 152
const [activeTab, setActiveTab] = useState<string>('all');

// إضافة فلتر جديد في السطر 1296
conditional: isRTL ? 'شرطي' : 'Conditional',
newFilter: isRTL ? 'فلتر جديد' : 'New Filter', // إضافة هنا

// إضافة في TabsList (السطر 1500+)
<TabsTrigger value="newFilter">...</TabsTrigger>
```

### مثال 3: تعديل منطق النجاح
```typescript
// في src/hooks/useAcademicRecord.ts السطر 142
function isPassingGrade(letterGrade: string | null, finalGrade: number | null): boolean {
  // التعديل هنا
  if (finalGrade !== null) {
    return finalGrade >= 60; // تغيير من 50 إلى 60
  }
  // ...
}
```

---

## نصائح للتعديل

1. **ابدأ من البيانات:** تأكد من فهم بنية `student_academic_records` أولاً
2. **اختبر في Development:** استخدم صفحة الإدارة لاختبار التعديلات
3. **احفظ النسخ الاحتياطية:** قبل تعديل قاعدة البيانات
4. **راجع التوثيق:** اقرأ `COURSES_PAGE_DATA_SOURCE.md` لفهم المصادر
5. **استخدم TypeScript:** تأكد من تطابق الأنواع عند التعديل
