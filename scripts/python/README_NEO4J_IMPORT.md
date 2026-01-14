# Neo4j Records Importer | مستورد سجلات Neo4j

سكربت Python لاستيراد ملفات JSON الكبيرة من Neo4j إلى قاعدة بيانات Supabase.

Python script to import large Neo4j JSON export files into Supabase database.

## المتطلبات | Requirements

```bash
pip install supabase python-dotenv
```

## الاستخدام | Usage

### 1. إعداد متغيرات البيئة | Environment Variables

أنشئ ملف `.env` في جذر المشروع أو قم بتعيين المتغيرات التالية:

Create a `.env` file in the project root or set these environment variables:

```env
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
# أو | or
VITE_SUPABASE_URL=your_supabase_url
SUPABASE_ANON_KEY=your_anon_key
```

### 2. تشغيل السكربت | Run Script

```bash
# استيراد الملف | Import file
python scripts/python/import_neo4j_records.py "C:\Users\tareq\Downloads\records (1).json"

# تشغيل تجريبي (بدون حفظ في قاعدة البيانات) | Dry run (no database changes)
python scripts/python/import_neo4j_records.py "C:\Users\tareq\Downloads\records (1).json" --dry-run

# تحديد حجم الدفعة | Specify batch size
python scripts/python/import_neo4j_records.py "C:\Users\tareq\Downloads\records (1).json" --batch-size 100

# عدم تحديث المقررات الموجودة | Don't update existing courses
python scripts/python/import_neo4j_records.py "C:\Users\tareq\Downloads\records (1).json" --no-update
```

## ما يفعله السكربت | What the Script Does

1. **قراءة ملف JSON** | Reads JSON file
   - يدعم الملفات الكبيرة (حتى عدة مئات من الميجابايت)
   - Supports large files (up to several hundred MB)

2. **استخراج البيانات** | Extracts data
   - المقررات (Courses) مع جميع خصائصها
   - Courses with all their properties
   - التخصصات (Majors)
   - Majors
   - العلاقات (Relationships)
   - Relationships: BELONGS_TO, TEACHES_SKILL, COVERS_TOPIC, TEACHES_TOOL, LEADS_TO_CAREER

3. **حفظ في قاعدة البيانات** | Saves to database
   - حفظ المقررات في جدول `courses`
   - Save courses to `courses` table
   - حفظ التخصصات في جدول `majors`
   - Save majors to `majors` table
   - إنشاء العلاقات في جدول `course_majors`
   - Create relationships in `course_majors` table

## الإحصائيات | Statistics

السكربت يعرض إحصائيات مفصلة بعد الانتهاء:

The script displays detailed statistics after completion:

- عدد السجلات المعالجة | Records processed
- عدد المقررات الموجودة | Courses found
- عدد المقررات المضافة | Courses inserted
- عدد المقررات المحدثة | Courses updated
- عدد التخصصات | Majors found
- عدد العلاقات المنشأة | Relationships created
- الأخطاء | Errors

## سجل الأحداث | Logs

يتم حفظ السجل في ملف `neo4j_import.log` في نفس مجلد السكربت.

Logs are saved to `neo4j_import.log` in the script directory.

## ملاحظات | Notes

- السكربت يحفظ الملفات الكبيرة في الذاكرة. للملفات أكبر من 500MB، قد تحتاج إلى زيادة ذاكرة Python.
- The script loads large files into memory. For files larger than 500MB, you may need to increase Python memory.

- السكربت يتعامل مع المقررات المكررة (يستخدم `code` كمفتاح فريد).
- The script handles duplicate courses (uses `code` as unique key).

- العلاقات الموجودة مع المقررات المستوردة يتم مسحها وإعادة إنشائها.
- Existing relationships for imported courses are cleared and recreated.

## مثال | Example

```bash
cd C:\Users\tareq\Desktop\Syrian_Private_University
python scripts/python/import_neo4j_records.py "C:\Users\tareq\Downloads\records (1).json"
```

---

**الإصدار | Version:** 1.0.0  
**آخر تحديث | Last Updated:** 2026-01-07
