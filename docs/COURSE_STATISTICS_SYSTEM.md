# نظام إحصائيات المقررات المحسّن

## نظرة عامة

تم تطوير نظام محسّن لحساب إحصائيات المقررات بدقة عالية من جميع السجلات الأكاديمية (أكثر من 140,000 سجل). النظام يحسب ويخزن الإحصائيات في جدول `course_statistics` للاستخدام السريع والموثوق.

## المكونات الرئيسية

### 1. Functions في قاعدة البيانات

#### `calculate_course_statistics_precise(course_code TEXT)`
- **الوظيفة**: حساب إحصائيات دقيقة لمقرر واحد من جميع السجلات الأكاديمية
- **المدخلات**: رمز المقرر
- **المخرجات**: 
  - `total_enrollments`: إجمالي عدد المسجلين
  - `pass_count`: عدد الناجحين
  - `fail_count`: عدد الراسبين
  - `withdraw_count`: عدد المنسحبين
  - `conditional_count`: عدد النجاح المشروط
  - `average_grade`: متوسط العلامة
  - `pass_rate`: نسبة النجاح
  - `fail_rate`: نسبة الرسوب
  - `difficulty_rating`: تقييم الصعوبة (1-5)

#### `update_single_course_statistics(course_code TEXT)`
- **الوظيفة**: تحديث إحصائيات مقرر واحد في جدول `course_statistics`
- **المدخلات**: رمز المقرر
- **المخرجات**: `BOOLEAN` (نجح/فشل)

#### `refresh_all_course_statistics()`
- **الوظيفة**: تحديث إحصائيات **جميع** المقررات في جدول `course_statistics`
- **المدخلات**: لا يوجد
- **المخرجات**: جدول بجميع الإحصائيات المحدثة
- **ملاحظة**: قد يستغرق هذا بعض الوقت عند التعامل مع 140,000+ سجل

#### `get_course_statistics()`
- **الوظيفة**: إرجاع إحصائيات جميع المقررات من جدول `course_statistics` (البيانات المحفوظة)
- **المدخلات**: لا يوجد
- **المخرجات**: جدول بجميع إحصائيات المقررات

### 2. Trigger تلقائي

يتم تحديث إحصائيات المقرر تلقائياً عند:
- إضافة سجل أكاديمي جديد
- تحديث سجل أكاديمي موجود
- حذف سجل أكاديمي

الـ Trigger: `trigger_update_course_statistics_precise`

### 3. Scripts

#### `scripts/refresh-course-statistics.ts`
Script لتحديث جميع إحصائيات المقررات يدوياً.

**الاستخدام**:
```bash
npx tsx scripts/refresh-course-statistics.ts
```

## كيفية الحساب

### معايير التصنيف

#### الناجحون (Pass)
- علامة رقمية >= 60
- درجة حرفية: A+, A, A-, B+, B, B-, C+, C, C-, D+, D, E, P
- درجة حرفية تحتوي على "ناجح"

#### الراسبون (Fail)
- علامة رقمية < 60 و >= 0
- درجة حرفية: F, Z
- درجة حرفية تحتوي على "راسب"

#### المنسحبون (Withdraw)
- درجة حرفية: W أو تبدأ بـ W
- درجة حرفية تحتوي على "انسحاب" أو "منسحب"

#### النجاح المشروط (Conditional)
- علامة رقمية بين 50 و 59.99
- درجة حرفية: D, D+, E

### حساب المتوسط

يتم حساب متوسط العلامة فقط للطلاب:
- لديهم علامة رقمية (`final_grade IS NOT NULL`)
- **غير** منسحبين

### حساب النسب

- **نسبة النجاح**: `(pass_count / (total_enrollments - withdraw_count)) * 100`
- **نسبة الرسوب**: `(fail_count / (total_enrollments - withdraw_count)) * 100`

**ملاحظة**: المنسحبون مستبعدون من حساب النسب.

### تقييم الصعوبة

يتم حساب تقييم الصعوبة بناءً على نسبة الرسوب:
```
difficulty_rating = 1 + (fail_rate / 10)
```
مع حد أقصى 5.0 وحد أدنى 1.0

## جدول course_statistics

### الأعمدة

| العمود | النوع | الوصف |
|--------|------|-------|
| `id` | UUID | المعرف الفريد |
| `course_code` | TEXT | رمز المقرر (UNIQUE) |
| `total_enrollments` | INTEGER | إجمالي عدد المسجلين |
| `pass_count` | INTEGER | عدد الناجحين |
| `fail_count` | INTEGER | عدد الراسبين |
| `withdraw_count` | INTEGER | عدد المنسحبين |
| `conditional_count` | INTEGER | عدد النجاح المشروط |
| `average_grade` | NUMERIC(5,2) | متوسط العلامة |
| `pass_rate` | NUMERIC(5,2) | نسبة النجاح (%) |
| `fail_rate` | NUMERIC(5,2) | نسبة الرسوب (%) |
| `difficulty_rating` | NUMERIC(3,2) | تقييم الصعوبة (1-5) |
| `last_calculated_at` | TIMESTAMP | آخر وقت تم فيه الحساب |
| `updated_at` | TIMESTAMP | آخر وقت تم فيه التحديث |

## الاستخدام في الكود

### في TypeScript/React

```typescript
import { supabase } from '@/integrations/supabase/client';

// جلب إحصائيات جميع المقررات
const { data, error } = await supabase.rpc('get_course_statistics');

// تحديث إحصائيات مقرر واحد
const { data, error } = await supabase.rpc('update_single_course_statistics', {
  p_course_code: 'CS101'
});

// تحديث جميع الإحصائيات (قد يستغرق وقتاً)
const { data, error } = await supabase.rpc('refresh_all_course_statistics');
```

### في SQL

```sql
-- جلب إحصائيات مقرر واحد
SELECT * FROM calculate_course_statistics_precise('CS101');

-- تحديث إحصائيات مقرر واحد
SELECT update_single_course_statistics('CS101');

-- تحديث جميع الإحصائيات
SELECT * FROM refresh_all_course_statistics();

-- جلب جميع الإحصائيات المحفوظة
SELECT * FROM get_course_statistics();
```

## الأداء والتحسينات

### الفهارس (Indexes)

تم إضافة فهارس لتحسين الأداء:
- فهرس على `course_code` في `student_academic_records` (مع WHERE clause)
- فهرس UNIQUE على `course_code` في `course_statistics`

### التحديث التلقائي

يتم تحديث الإحصائيات تلقائياً عند تغيير السجلات الأكاديمية، مما يضمن:
- دقة البيانات
- سرعة الاستعلامات
- عدم الحاجة لإعادة الحساب يدوياً

### التحديث اليدوي

عند الحاجة لتحديث جميع الإحصائيات (مثلاً بعد استيراد بيانات كبيرة):
```bash
npx tsx scripts/refresh-course-statistics.ts
```

## الدقة والموثوقية

### ضمانات الدقة

1. **معالجة جميع السجلات**: النظام يعالج جميع السجلات الأكاديمية (140,000+ سجل)
2. **تصنيف دقيق**: استخدام معايير واضحة للنجاح والرسوب والانسحاب
3. **استثناء المنسحبين**: المنسحبون مستبعدون من حساب النسب والمتوسط
4. **التحديث التلقائي**: تحديث فوري عند تغيير البيانات

### التحقق من الدقة

يمكن التحقق من دقة الإحصائيات عبر:

```sql
-- مقارنة عدد السجلات
SELECT 
  COUNT(*) as total_records,
  COUNT(DISTINCT course_code) as unique_courses
FROM student_academic_records
WHERE course_code != '__SUMMARY__';

-- التحقق من إحصائيات مقرر معين
SELECT 
  course_code,
  total_enrollments,
  pass_count + fail_count + withdraw_count as calculated_total
FROM course_statistics
WHERE course_code = 'CS101';
```

## الصيانة

### تحديث دوري

يُنصح بتشغيل `refresh_all_course_statistics()` بشكل دوري (مثلاً أسبوعياً) لضمان:
- دقة البيانات
- تحديث الإحصائيات بعد أي تغييرات كبيرة

### مراقبة الأداء

يمكن مراقبة أداء النظام عبر:

```sql
-- عدد المقررات المحدثة
SELECT COUNT(*) FROM course_statistics;

-- آخر وقت تحديث
SELECT MAX(last_calculated_at) FROM course_statistics;

-- المقررات التي لم يتم تحديثها مؤخراً
SELECT course_code, last_calculated_at 
FROM course_statistics 
WHERE last_calculated_at < NOW() - INTERVAL '7 days'
ORDER BY last_calculated_at;
```

## ملاحظات مهمة

1. **الأداء**: عند التعامل مع 140,000+ سجل، قد يستغرق `refresh_all_course_statistics()` عدة دقائق
2. **الذاكرة**: النظام مصمم للتعامل مع كميات كبيرة من البيانات بكفاءة
3. **الدقة**: جميع الحسابات تستخدم NUMERIC بدقة عالية لتجنب أخطاء التقريب
4. **التزامن**: الـ Trigger يضمن تحديث الإحصائيات تلقائياً عند تغيير البيانات

## الدعم

للمساعدة أو الإبلاغ عن مشاكل، يرجى التواصل مع فريق التطوير.
