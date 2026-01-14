# دليل الاستيراد السريع | Quick Import Guide

## خطوات الاستيراد | Import Steps

### 1. تأكد من تثبيت المكتبات | Ensure Libraries are Installed

```bash
pip install supabase python-dotenv
```

### 2. تحقق من متغيرات البيئة | Check Environment Variables

تأكد من وجود `.env` في جذر المشروع يحتوي على:

Make sure `.env` exists in project root with:

```env
SUPABASE_URL=your_url
SUPABASE_SERVICE_ROLE_KEY=your_key
```

أو استخدم المتغيرات الموجودة:

Or use existing variables:

```env
VITE_SUPABASE_URL=your_url
SUPABASE_ANON_KEY=your_key
```

### 3. تشغيل الاستيراد | Run Import

```bash
# من جذر المشروع | From project root
python scripts/python/import_neo4j_records.py "C:\Users\tareq\Downloads\records (1).json"
```

### 4. مراقبة التقدم | Monitor Progress

السكربت يعرض:
- عدد السجلات المعالجة
- المقررات والتخصصات الموجودة
- حالة الحفظ

The script displays:
- Number of records processed
- Courses and majors found
- Save status

## خيارات متقدمة | Advanced Options

```bash
# تشغيل تجريبي (لا يحفظ) | Dry run (doesn't save)
python scripts/python/import_neo4j_records.py "path/to/file.json" --dry-run

# حجم دفعة أكبر | Larger batch size
python scripts/python/import_neo4j_records.py "path/to/file.json" --batch-size 100

# عدم تحديث المقررات الموجودة | Don't update existing courses
python scripts/python/import_neo4j_records.py "path/to/file.json" --no-update
```

## بعد الاستيراد | After Import

- تحقق من السجل: `neo4j_import.log`
- Check the log: `neo4j_import.log`
- استعرض البيانات في Supabase Dashboard
- View data in Supabase Dashboard
- تأكد من العلاقات في `course_majors`
- Verify relationships in `course_majors`

## حل المشاكل | Troubleshooting

**خطأ: Missing environment variables**
- تأكد من وجود `.env` مع المتغيرات الصحيحة
- Ensure `.env` exists with correct variables

**خطأ: File not found**
- تحقق من المسار الصحيح للملف
- Verify correct file path

**خطأ: Memory error**
- الملف كبير جداً - حاول استخدام ملف أصغر أو زيادة ذاكرة Python
- File too large - try smaller file or increase Python memory

---

**ملاحظة | Note:** للملفات أكبر من 500MB، قد يستغرق الاستيراد وقتاً طويلاً.  
**Note:** For files larger than 500MB, import may take a long time.
