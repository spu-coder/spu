# تنفيذ نظام رفع ومعالجة الخطط الدراسية

## نظرة عامة

تم تنفيذ نظام شامل لرفع ومعالجة ملفات الخطط الدراسية (TXT, CSV, JSON) مع دعم لخطتين دراسيتين:
- **الخطة الجديدة 2025**: للطلاب برقم جامعي يبدأ بـ 425 فما فوق
- **الخطة القديمة 2022 وما قبل**: للطلاب برقم جامعي 422-424 وما دون (حسب وجود حرف P)

## التغييرات المنفذة

### 1. قاعدة البيانات (Migrations)

#### `20250121000000_add_plan_year_to_students.sql`
- إضافة عمود `plan_year` إلى جدول `students`
- إضافة عمود `plan_id` لربط مباشر بالخطة الدراسية
- إنشاء function `determine_student_plan_year()` لتحديد الخطة تلقائياً:
  - طلاب 425+ → خطة 2025
  - طلاب 422, 423, 424 → خطة قديمة (NULL)
  - طلاب 421 وما دون → تحقق من وجود حرف P:
    - إذا وجد P → خطة 2022
    - إذا لم يوجد → خطة قديمة (NULL)
- إنشاء trigger لتحديث `plan_year` تلقائياً عند إنشاء/تحديث الطالب

### 2. Edge Function: `graph-query`

تم توسيع `graph-query` لدعم عمليات جديدة:
- `upload_plan_file`: رفع ملف خطة دراسية (TXT, CSV, JSON)
- `parse_plan_2025`: معالجة ملفات خطة 2025
- `parse_plan_old`: معالجة ملفات الخطة القديمة

#### Parsers المضافة:
1. **parsePlan2025TXT**: معالجة ملفات TXT لخطة 2025
   - استخراج رموز المقررات (AIFC, AIEC, AIAC, etc.)
   - استخراج أسماء المقررات بالعربية والإنجليزية
   - استخراج الساعات المعتمدة
   - استخراج المتطلبات السابقة
   
2. **parsePlanOldTXT**: معالجة ملفات TXT للخطة القديمة
   - دعم رموز المقررات القديمة (CI format)
   
3. **parsePlanJSON**: معالجة ملفات JSON
   - دعم صيغ JSON متعددة
   
4. **parsePlanCSV**: معالجة ملفات CSV
   - استخراج البيانات من جداول CSV

### 3. Frontend Hooks

#### `useAcademicRecord.ts`
- إضافة `planYear` و `planId` إلى بيانات الطالب
- تحديث `REQUIRED_HOURS` بناءً على `planYear`:
  - خطة 2025: 180 ساعة معتمدة
  - خطة قديمة: 173 ساعة معتمدة
- تحديث interface `AcademicSummary` لتضمين `planYear` و `planId`

## كيفية الاستخدام

### رفع ملف خطة دراسية

```typescript
const formData = new FormData();
formData.append('file', file); // File object
formData.append('operation', 'upload_plan_file');
formData.append('plan_year', '2025'); // أو null للخطة القديمة
formData.append('major_code', 'AI'); // رمز التخصص

const response = await fetch('/functions/v1/graph-query', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`,
  },
  body: formData,
});
```

### استخدام planYear في الكود

```typescript
const { summary, planYear } = useAcademicRecord();
const requiredHours = planYear && planYear >= 2025 ? 180 : 173;
```

## الملفات المدعومة

### خطة 2025:
- `اللائحة الداخلية لكلية هندسة الذكاء الإصطناعي - 2025.txt`
- `توصيف المقررات - كلية هندسة الذكاء الاصطناعي - 2025.txt`

### الخطة القديمة:
- `Untitled.txt` (يتضمن خطط 2022 وما قبل)

## ملاحظات مهمة

1. **تحديد الخطة تلقائياً**: يتم تحديد `plan_year` تلقائياً عند إنشاء/تحديث الطالب بناءً على رقمه الجامعي
2. **حرف P في السجل الأكاديمي**: إذا وجد الطالب حرف P في أي مقرر، فهو يتبع خطة 2022 (معادلة)
3. **تحديث الطلاب الموجودين**: يمكن استخدام function `update_existing_students_plan_year()` لتحديث الطلاب الموجودين

## الخطوات القادمة

- [ ] تحسين parsers لملفات TXT لدقة أعلى
- [ ] إضافة واجهة رفع ملفات في لوحة الإدارة
- [ ] تحديث واجهة التسجيل لإضافة اختيار التخصص والخطة الدراسية
- [ ] إضافة validation للتحقق من صحة البيانات المستخرجة
