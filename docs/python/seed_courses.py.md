# 🌱 توثيق seed_courses.py

## 🎯 الوظيفة الرئيسية

بذر (Seeding) بيانات المقررات الدراسية في قاعدة بيانات Supabase من ملفات البيانات المصدرية.

---

## 📋 المتطلبات

```bash
pip install supabase pandas python-dotenv openpyxl
```

## 🔐 المتغيرات البيئية

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your_service_role_key
```

---

## 📦 الوظائف الرئيسية

### `load_courses_from_excel(file_path: str) -> pd.DataFrame`

```python
def load_courses_from_excel(file_path: str) -> pd.DataFrame:
    """
    تحميل بيانات المقررات من ملف Excel
    
    Args:
        file_path: مسار ملف Excel
    
    Returns:
        pd.DataFrame: DataFrame بأعمدة المقررات
    
    Expected Columns:
        - code: رمز المقرر (مثل CS101)
        - name: اسم المقرر بالإنجليزية
        - name_ar: اسم المقرر بالعربية
        - credits: عدد الساعات المعتمدة
        - year_level: السنة الدراسية (1-5)
        - semester: الفصل (1, 2, صيفي)
        - department: القسم
        - prerequisites: المتطلبات السابقة (مفصولة بفاصلة)
    
    Example:
        >>> df = load_courses_from_excel("courses.xlsx")
        >>> print(f"Loaded {len(df)} courses")
    """
    pass
```

---

### `validate_course(course: dict) -> Tuple[bool, List[str]]`

```python
def validate_course(course: dict) -> Tuple[bool, List[str]]:
    """
    التحقق من صحة بيانات مقرر واحد
    
    Args:
        course: قاموس ببيانات المقرر
    
    Returns:
        Tuple[bool, List[str]]: 
            - bool: هل البيانات صالحة
            - List[str]: قائمة الأخطاء إن وجدت
    
    Validation Rules:
        - code: مطلوب، يطابق النمط [A-Z]{2,4}[.-]?\d{1,4}
        - name: مطلوب، 3-200 حرف
        - credits: مطلوب، 1-6
        - year_level: 1-5
        - department: من القائمة المعتمدة
    
    Example:
        >>> is_valid, errors = validate_course({"code": "CS101", ...})
        >>> if not is_valid:
        ...     print(f"Errors: {errors}")
    """
    pass
```

---

### `seed_courses(courses: List[dict]) -> dict`

```python
def seed_courses(courses: List[dict]) -> dict:
    """
    بذر المقررات في قاعدة البيانات
    
    Args:
        courses: قائمة المقررات للبذر
    
    Returns:
        dict: إحصائيات البذر
            - inserted: عدد المضافة
            - updated: عدد المحدثة
            - failed: عدد الفاشلة
            - errors: قائمة الأخطاء
    
    Algorithm:
        1. التحقق من صحة كل مقرر
        2. لكل مقرر صالح:
           - محاولة INSERT
           - إذا موجود: UPDATE
        3. تسجيل الأخطاء
        4. إرجاع الإحصائيات
    
    Example:
        >>> stats = seed_courses(courses_list)
        >>> print(f"Inserted: {stats['inserted']}")
    """
    pass
```

---

### `seed_prerequisites(courses_df: pd.DataFrame) -> dict`

```python
def seed_prerequisites(courses_df: pd.DataFrame) -> dict:
    """
    بذر المتطلبات السابقة بناءً على بيانات المقررات
    
    Args:
        courses_df: DataFrame يحتوي عمود prerequisites
    
    Returns:
        dict: إحصائيات البذر
    
    Algorithm:
        1. جلب جميع أكواد المقررات من قاعدة البيانات
        2. لكل مقرر له متطلبات:
           - تحليل نص المتطلبات
           - التحقق من وجود المتطلب
           - إنشاء العلاقة في course_prerequisites
        3. إرجاع الإحصائيات
    
    Example:
        >>> stats = seed_prerequisites(courses_df)
        >>> print(f"Created {stats['inserted']} prerequisite links")
    """
    pass
```

---

### `seed_majors(majors_data: List[dict]) -> dict`

```python
def seed_majors(majors_data: List[dict]) -> dict:
    """
    بذر التخصصات في قاعدة البيانات
    
    Args:
        majors_data: قائمة التخصصات
    
    Returns:
        dict: إحصائيات البذر
    
    Major Structure:
        {
            "name": "هندسة الذكاء الصنعي وعلوم البيانات",
            "name_en": "AI Engineering and Data Science",
            "total_credits": 165,
            "duration_years": 5
        }
    
    Example:
        >>> majors = [{"name": "CS", "name_en": "Computer Science", ...}]
        >>> stats = seed_majors(majors)
    """
    pass
```

---

### `link_courses_to_majors(mapping: List[dict]) -> dict`

```python
def link_courses_to_majors(mapping: List[dict]) -> dict:
    """
    ربط المقررات بالتخصصات
    
    Args:
        mapping: قائمة الروابط
            - course_code: رمز المقرر
            - major_name: اسم التخصص
            - is_required: هل مطلوب أم اختياري
    
    Returns:
        dict: إحصائيات الربط
    
    Example:
        >>> links = [
        ...     {"course_code": "CS101", "major_name": "CS", "is_required": True}
        ... ]
        >>> stats = link_courses_to_majors(links)
    """
    pass
```

---

## 🔄 خوارزمية العمل

```mermaid
graph TD
    A[بدء البذر] --> B[تحميل ملف Excel]
    B --> C[التحقق من البيانات]
    C --> D{هل كل البيانات صالحة?}
    D -->|نعم| E[بذر التخصصات]
    D -->|لا| F[عرض الأخطاء]
    F --> G[إصلاح البيانات]
    G --> C
    E --> H[بذر المقررات]
    H --> I[بذر المتطلبات السابقة]
    I --> J[ربط المقررات بالتخصصات]
    J --> K[عرض الإحصائيات]
    K --> L[انتهاء البذر]
```

---

## 📊 هيكل ملف Excel المتوقع

| Column | Type | Required | Description |
|--------|------|----------|-------------|
| code | string | ✅ | رمز المقرر (CS101) |
| name | string | ✅ | الاسم بالإنجليزية |
| name_ar | string | ❌ | الاسم بالعربية |
| credits | integer | ✅ | الساعات (1-6) |
| year_level | integer | ✅ | السنة (1-5) |
| semester | string | ❌ | الفصل |
| department | string | ✅ | القسم |
| prerequisites | string | ❌ | المتطلبات (CS100,CS102) |
| description | string | ❌ | الوصف |
| hours_theory | integer | ❌ | ساعات النظري |
| hours_lab | integer | ❌ | ساعات العملي |

---

## 🚀 كيفية التشغيل

```bash
# تثبيت المتطلبات
pip install supabase pandas openpyxl python-dotenv

# إعداد المتغيرات البيئية
export SUPABASE_URL="https://xxx.supabase.co"
export SUPABASE_SERVICE_KEY="your-key"

# تشغيل البذر
python scripts/python/seed_courses.py --file courses.xlsx

# البذر مع التفاصيل
python scripts/python/seed_courses.py --file courses.xlsx --verbose

# البذر مع الحذف أولاً
python scripts/python/seed_courses.py --file courses.xlsx --clean
```

---

## ⚙️ خيارات سطر الأوامر

```bash
python seed_courses.py [OPTIONS]

Options:
  --file PATH           ملف Excel المصدر (مطلوب)
  --clean               حذف البيانات الموجودة أولاً
  --validate-only       التحقق فقط بدون بذر
  --skip-prerequisites  تخطي بذر المتطلبات
  --verbose             عرض تفاصيل أكثر
  --help                عرض المساعدة
```

---

## ⚠️ معالجة الأخطاء

```python
class ValidationError(Exception):
    """خطأ في التحقق من البيانات"""
    def __init__(self, errors: List[str]):
        self.errors = errors
        super().__init__(f"Validation failed: {len(errors)} errors")

class DatabaseError(Exception):
    """خطأ في قاعدة البيانات"""
    pass

# مثال على المعالجة
try:
    stats = seed_courses(courses)
except ValidationError as e:
    print("Validation errors:")
    for err in e.errors:
        print(f"  - {err}")
except DatabaseError as e:
    print(f"Database error: {e}")
    # التراجع عن التغييرات
```

---

## 📝 ملاحظات مهمة

1. **الترتيب مهم:** يجب بذر التخصصات قبل المقررات
2. **المتطلبات السابقة:** يجب أن تكون المقررات موجودة أولاً
3. **Upsert:** يتم استخدام UPSERT لتجنب التكرار
4. **النسخ الاحتياطي:** يُنصح بأخذ نسخة احتياطية قبل البذر
5. **التجربة:** استخدم `--validate-only` للتحقق أولاً
