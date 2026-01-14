# 📚 توثيق Python الشامل لنظام IntelliPath

## 🎯 نظرة عامة

هذا التوثيق يشرح بالتفصيل جميع الأكواد المكتوبة بلغة Python في نظام IntelliPath، بما في ذلك:
- خدمات المعالجة
- سكربتات البيانات
- أدوات التكامل
- خدمات AI/ML

---

## 📁 هيكل ملفات Python

```
scripts/python/
├── graph_sync.py          # مزامنة قاعدة البيانات البيانية
├── seed_courses.py        # بذر بيانات المقررات
└── vector_embedding_generator.py  # توليد الـ Embeddings
```

---

## 📖 الملفات والوظائف

### 1. graph_sync.py - مزامنة Neo4j

**الموقع:** `scripts/python/graph_sync.py`

**الوظيفة:** مزامنة البيانات بين Supabase و Neo4j

**المتطلبات:**
```python
pip install neo4j supabase python-dotenv
```

**المتغيرات البيئية:**
```env
NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=password
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_KEY=your_service_role_key
```

---

### 2. seed_courses.py - بذر المقررات

**الموقع:** `scripts/python/seed_courses.py`

**الوظيفة:** استيراد وبذر بيانات المقررات الدراسية

---

### 3. vector_embedding_generator.py - توليد Embeddings

**الموقع:** `scripts/python/vector_embedding_generator.py`

**الوظيفة:** معالجة المستندات وتوليد الـ Vector Embeddings لقاعدة المعرفة

---

## 🔗 روابط مهمة

- [التوثيق الكامل للنظام](../COMPLETE_SYSTEM_DOCUMENTATION.md)
- [دليل Edge Functions](../EDGE_FUNCTIONS_GUIDE.md)
