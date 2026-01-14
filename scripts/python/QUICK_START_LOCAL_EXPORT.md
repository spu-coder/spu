# 🚀 دليل البدء السريع - تصدير Neo4j محلي

## الخطوات السريعة | Quick Steps

### 1. تأكد من تشغيل Neo4j في Docker

```bash
docker ps
# يجب أن ترى حاوية neo4j
```

### 2. قم بتشغيل سكريبت التصدير

```bash
python scripts/python/export_neo4j_local.py --password StrongPassword123
```

### 3. انتظر حتى يكتمل التصدير

سترى رسائل مثل:
```
Starting Neo4j local export
✓ Neo4j connection verified
Exporting courses...
Exported 112 courses
...
EXPORT COMPLETE
```

### 4. تم! البيانات جاهزة

البيانات الآن في `public/data/knowledge_graph.json` وسيستخدمها التطبيق تلقائياً.

---

## 📍 الملفات المنشأة

بعد التصدير، ستجد هذه الملفات في `public/data/`:

- ✅ `knowledge_graph.json` - جميع البيانات
- ✅ `courses.json` - المقررات
- ✅ `prerequisites.json` - المتطلبات السابقة
- ✅ `majors.json` - التخصصات
- ✅ `skills.json` - المهارات
- ✅ `topics.json` - المواضيع
- ✅ `tools.json` - الأدوات
- ✅ `career_paths.json` - المسارات المهنية

---

## 🔄 متى تحتاج إعادة التصدير؟

قم بتشغيل السكريبت مرة أخرى عندما:

- تقوم بإضافة مقررات جديدة في Neo4j
- تقوم بتعديل المتطلبات السابقة
- تقوم بإضافة تخصصات أو مهارات جديدة
- تريد تحديث البيانات المحلية

---

## ❓ مشكلة؟

### خطأ: Cannot connect to Neo4j

**الحل:**
1. تأكد من تشغيل Docker
2. تحقق من أن Neo4j يعمل: `docker ps`
3. تحقق من كلمة المرور

### خطأ: File not found

**الحل:**
- السكريبت سيقوم بإنشاء المجلد تلقائياً
- إذا استمرت المشكلة، قم بإنشاء `public/data` يدوياً

---

## 📚 للمزيد من المعلومات

راجع:
- [README_NEO4J_LOCAL_EXPORT.md](README_NEO4J_LOCAL_EXPORT.md) - دليل مفصل
- [../../docs/LOCAL_NEO4J_SETUP.md](../../docs/LOCAL_NEO4J_SETUP.md) - إعداد النظام المحلي
