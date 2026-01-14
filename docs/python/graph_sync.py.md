# 📊 توثيق graph_sync.py

## 🎯 الوظيفة الرئيسية

مزامنة البيانات الأكاديمية (المقررات، التخصصات، المهارات، المتطلبات السابقة) بين قاعدة بيانات Supabase (PostgreSQL) وقاعدة البيانات البيانية Neo4j.

---

## 📋 المتطلبات

```bash
pip install neo4j supabase python-dotenv
```

## 🔐 المتغيرات البيئية

```env
# Neo4j
NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=your_password

# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your_service_role_key
```

---

## 📦 الكلاسات والوظائف

### الكلاس: `GraphSyncService`

```python
class GraphSyncService:
    """
    خدمة مزامنة البيانات بين Supabase و Neo4j
    
    Attributes:
        supabase: عميل Supabase للاتصال بقاعدة البيانات
        neo4j_driver: محرك Neo4j للاتصال بقاعدة البيانات البيانية
    """
    
    def __init__(self):
        """
        تهيئة الخدمة مع الاتصال بقواعد البيانات
        
        يقوم بـ:
        1. تحميل المتغيرات البيئية من .env
        2. إنشاء اتصال مع Supabase
        3. إنشاء اتصال مع Neo4j
        """
        pass
```

---

### الوظيفة: `sync_courses()`

```python
def sync_courses(self) -> dict:
    """
    مزامنة المقررات من Supabase إلى Neo4j
    
    Returns:
        dict: إحصائيات المزامنة
            - synced: عدد المقررات المزامنة
            - failed: عدد المقررات الفاشلة
            - errors: قائمة الأخطاء
    
    Algorithm:
        1. جلب جميع المقررات من Supabase
        2. لكل مقرر:
           - إنشاء عقدة Course في Neo4j
           - تعيين الخصائص (code, name, credits, etc.)
        3. إرجاع الإحصائيات
    
    Example:
        >>> service = GraphSyncService()
        >>> result = service.sync_courses()
        >>> print(f"Synced {result['synced']} courses")
    
    Cypher Query Used:
        MERGE (c:Course {code: $code})
        SET c.name = $name,
            c.name_ar = $name_ar,
            c.credits = $credits,
            c.year_level = $year_level,
            c.department = $department
        RETURN c
    """
    pass
```

---

### الوظيفة: `sync_prerequisites()`

```python
def sync_prerequisites(self) -> dict:
    """
    مزامنة المتطلبات السابقة كعلاقات في Neo4j
    
    Returns:
        dict: إحصائيات المزامنة
            - synced: عدد العلاقات المنشأة
            - failed: عدد الفاشلة
    
    Algorithm:
        1. جلب جميع المتطلبات السابقة من Supabase
        2. لكل متطلب:
           - إنشاء علاقة IS_PREREQUISITE_FOR بين المقررين
        3. إرجاع الإحصائيات
    
    Cypher Query Used:
        MATCH (prereq:Course {code: $prereq_code})
        MATCH (course:Course {code: $course_code})
        MERGE (prereq)-[r:IS_PREREQUISITE_FOR]->(course)
        RETURN r
    """
    pass
```

---

### الوظيفة: `sync_majors()`

```python
def sync_majors(self) -> dict:
    """
    مزامنة التخصصات من Supabase إلى Neo4j
    
    Returns:
        dict: إحصائيات المزامنة
    
    Cypher Query Used:
        MERGE (m:Major {name: $name})
        SET m.name_en = $name_en,
            m.total_credits = $total_credits,
            m.duration_years = $duration_years
        RETURN m
    """
    pass
```

---

### الوظيفة: `sync_course_majors()`

```python
def sync_course_majors(self) -> dict:
    """
    ربط المقررات بالتخصصات كعلاقات BELONGS_TO
    
    Cypher Query Used:
        MATCH (c:Course {code: $course_code})
        MATCH (m:Major {name: $major_name})
        MERGE (c)-[r:BELONGS_TO {is_required: $is_required}]->(m)
        RETURN r
    """
    pass
```

---

### الوظيفة: `sync_skills()`

```python
def sync_skills(self) -> dict:
    """
    مزامنة المهارات وربطها بالمقررات
    
    Cypher Queries Used:
        # إنشاء المهارة
        MERGE (s:Skill {name: $name})
        SET s.name_ar = $name_ar,
            s.category = $category
        RETURN s
        
        # ربط المهارة بالمقرر
        MATCH (c:Course {code: $course_code})
        MATCH (s:Skill {name: $skill_name})
        MERGE (c)-[r:TEACHES {level: $level}]->(s)
        RETURN r
    """
    pass
```

---

### الوظيفة: `sync_career_paths()`

```python
def sync_career_paths(self) -> dict:
    """
    مزامنة المسارات الوظيفية وربطها بالمقررات والمهارات
    
    Cypher Queries Used:
        # إنشاء المسار الوظيفي
        MERGE (cp:CareerPath {name: $name})
        SET cp.name_ar = $name_ar,
            cp.description = $description,
            cp.demand = $demand
        RETURN cp
        
        # ربط المسار بالمقرر
        MATCH (c:Course {code: $course_code})
        MATCH (cp:CareerPath {name: $career_name})
        MERGE (c)-[r:LEADS_TO {importance: $importance}]->(cp)
        RETURN r
    """
    pass
```

---

### الوظيفة: `run_full_sync()`

```python
def run_full_sync(self) -> dict:
    """
    تشغيل المزامنة الكاملة لجميع البيانات
    
    Returns:
        dict: إحصائيات شاملة لجميع عمليات المزامنة
    
    Algorithm:
        1. sync_majors()
        2. sync_courses()
        3. sync_prerequisites()
        4. sync_course_majors()
        5. sync_skills()
        6. sync_career_paths()
        7. تجميع وإرجاع الإحصائيات
    
    Example:
        >>> service = GraphSyncService()
        >>> stats = service.run_full_sync()
        >>> print(f"Total synced: {stats['total_synced']}")
    """
    pass
```

---

## 🔄 خوارزمية العمل

```mermaid
graph TD
    A[بدء المزامنة] --> B[جلب البيانات من Supabase]
    B --> C[معالجة التخصصات]
    C --> D[معالجة المقررات]
    D --> E[معالجة المتطلبات السابقة]
    E --> F[معالجة المهارات]
    F --> G[معالجة المسارات الوظيفية]
    G --> H[تجميع الإحصائيات]
    H --> I[انتهاء المزامنة]
```

---

## 📊 نموذج البيانات في Neo4j

```
(:Course) -[:IS_PREREQUISITE_FOR]-> (:Course)
(:Course) -[:BELONGS_TO]-> (:Major)
(:Course) -[:TEACHES]-> (:Skill)
(:Course) -[:LEADS_TO]-> (:CareerPath)
(:Skill) -[:REQUIRED_FOR]-> (:CareerPath)
```

---

## 🚀 كيفية التشغيل

```bash
# تثبيت المتطلبات
pip install neo4j supabase python-dotenv

# إعداد المتغيرات البيئية
cp .env.example .env
# تعديل القيم في .env

# تشغيل المزامنة
python scripts/python/graph_sync.py
```

---

## ⚠️ معالجة الأخطاء

```python
try:
    service = GraphSyncService()
    result = service.run_full_sync()
except ConnectionError as e:
    print(f"فشل الاتصال بقاعدة البيانات: {e}")
except AuthenticationError as e:
    print(f"خطأ في المصادقة: {e}")
except Exception as e:
    print(f"خطأ غير متوقع: {e}")
finally:
    service.close_connections()
```

---

## 📝 ملاحظات مهمة

1. **الأداء:** استخدم `MERGE` بدلاً من `CREATE` لتجنب التكرار
2. **المعاملات:** يتم تنفيذ كل عملية في معاملة منفصلة
3. **التسجيل:** يتم تسجيل جميع العمليات للتتبع
4. **التراجع:** في حالة الفشل، يتم التراجع عن المعاملة الحالية فقط
