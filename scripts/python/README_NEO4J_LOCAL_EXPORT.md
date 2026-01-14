# Neo4j Local Export - دليل التصدير المحلي

## 📋 نظرة عامة | Overview

هذا السكريبت يقوم بتصدير جميع البيانات من قاعدة بيانات Neo4j المحلية (في Docker) إلى ملفات JSON محلية يمكن استخدامها بدون الحاجة لتشغيل Docker دائماً.

This script exports all data from local Neo4j database (in Docker) to local JSON files that can be used without needing Docker running constantly.

---

## 🎯 الهدف | Purpose

- استخراج جميع البيانات من Neo4j المحلية
- حفظ البيانات في ملفات JSON محلية
- استخدام البيانات المحلية في التطبيق بدون الحاجة لـ Docker

- Extract all data from local Neo4j
- Save data to local JSON files
- Use local data in the app without needing Docker

---

## 📦 المتطلبات | Requirements

```bash
pip install neo4j
```

---

## 🚀 الاستخدام | Usage

### 1. تأكد من تشغيل Neo4j في Docker
### 1. Make sure Neo4j is running in Docker

```bash
docker ps
# يجب أن ترى حاوية neo4j تعمل
```

### 2. قم بتشغيل السكريبت
### 2. Run the script

```bash
# استخدام القيم الافتراضية
python scripts/python/export_neo4j_local.py --password StrongPassword123

# أو تحديد جميع المعاملات
python scripts/python/export_neo4j_local.py \
  --uri bolt://localhost:7687 \
  --user neo4j \
  --password StrongPassword123 \
  --output public/data
```

### 3. النتيجة | Output

سيتم إنشاء الملفات التالية في `public/data/`:

The following files will be created in `public/data/`:

- `knowledge_graph.json` - جميع البيانات (All data)
- `courses.json` - المقررات فقط
- `prerequisites.json` - المتطلبات السابقة
- `majors.json` - التخصصات
- `skills.json` - المهارات
- `topics.json` - المواضيع
- `tools.json` - الأدوات
- `career_paths.json` - المسارات المهنية
- `export_summary.json` - ملخص التصدير

---

## 📝 المعاملات | Arguments

| المعامل | Argument | الوصف | Description | الافتراضي | Default |
|---------|----------|--------|-------------|-----------|---------|
| `--uri` | Neo4j URI | رابط الاتصال | Connection URI | `bolt://localhost:7687` |
| `--user` | Username | اسم المستخدم | Username | `neo4j` |
| `--password` | Password | كلمة المرور | Password | **مطلوب** |
| `--output` | Output Directory | مجلد الإخراج | Output folder | `public/data` |

---

## 🔄 تحديث البيانات | Updating Data

عندما تقوم بتحديث البيانات في Neo4j، قم بتشغيل السكريبت مرة أخرى:

When you update data in Neo4j, run the script again:

```bash
python scripts/python/export_neo4j_local.py --password StrongPassword123
```

---

## 🐛 حل المشاكل | Troubleshooting

### خطأ: Cannot connect to Neo4j
- تأكد من تشغيل Docker
- تحقق من أن Neo4j يعمل على المنفذ الصحيح (7687)
- تحقق من اسم المستخدم وكلمة المرور

### Error: Cannot connect to Neo4j
- Make sure Docker is running
- Check that Neo4j is running on the correct port (7687)
- Verify username and password

### خطأ: File not found
- تأكد من وجود المجلد `public/data`
- السكريبت سيقوم بإنشاء المجلد تلقائياً

### Error: File not found
- Make sure the `public/data` directory exists
- The script will create the directory automatically

---

## 📊 أمثلة | Examples

### تصدير سريع | Quick Export
```bash
python scripts/python/export_neo4j_local.py --password StrongPassword123
```

### تصدير إلى مجلد مختلف | Export to Different Folder
```bash
python scripts/python/export_neo4j_local.py \
  --password StrongPassword123 \
  --output ./my_data
```

### تصدير من Neo4j على منفذ مختلف | Export from Different Port
```bash
python scripts/python/export_neo4j_local.py \
  --uri bolt://localhost:7697 \
  --user neo4j \
  --password StrongPassword123
```

---

## ✅ بعد التصدير | After Export

بعد تصدير البيانات بنجاح:

After successfully exporting data:

1. ✅ البيانات محفوظة محلياً في `public/data/`
2. ✅ التطبيق سيستخدم البيانات المحلية تلقائياً
3. ✅ لا حاجة لتشغيل Docker إلا عند تحديث البيانات

1. ✅ Data is saved locally in `public/data/`
2. ✅ The app will use local data automatically
3. ✅ No need to run Docker except when updating data

---

## 📚 الملفات المتعلقة | Related Files

- `scripts/python/export_neo4j_local.py` - السكريبت الرئيسي
- `src/services/localNeo4j.ts` - خدمة قراءة البيانات المحلية
- `src/hooks/api/useNeo4jQuery.ts` - Hook لاستخدام البيانات المحلية
- `public/data/knowledge_graph.json` - ملف البيانات الرئيسي

---

## 🆘 الدعم | Support

إذا واجهت مشاكل:

If you encounter issues:

1. تحقق من السجل: `neo4j_export.log`
2. تأكد من أن Neo4j يعمل في Docker
3. تحقق من صحة بيانات الاتصال

1. Check the log: `neo4j_export.log`
2. Make sure Neo4j is running in Docker
3. Verify connection credentials
