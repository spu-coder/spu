# 📄 مستخرج توصيف المقررات من PDF
## PDF Course Description Extractor

### ⚡ **استخدام سريع**

#### 1. تثبيت المكتبات المطلوبة:
```bash
pip install pdfplumber pymupdf supabase python-dotenv
```

#### 2. إعداد متغيرات البيئة:
أنشئ ملف `.env` في المجلد الرئيسي للمشروع:
```env
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

#### 3. تشغيل السكريبت:

**معالجة ملف PDF واحد:**
```bash
python scripts/python/pdf_course_extractor.py path/to/course.pdf --save-db
```

**معالجة مجلد كامل:**
```bash
python scripts/python/pdf_course_extractor.py public/data/plans/ --save-db --output courses_export.json
```

**مع وضع التجربة (بدون حفظ):**
```bash
python scripts/python/pdf_course_extractor.py public/data/plans/ --dry-run --output test.json
```

### 📊 **ما يستخرجه السكريبت:**

- ✅ **المعلومات الأساسية**: الرمز، الاسم، القسم، الساعات، المتطلب السابق، إلخ
- ✅ **الأهداف والوصف**: أهداف المقرر ووصفه بالعربية والإنجليزية
- ✅ **مخرجات التعلم**: قائمة بمخرجات التعلم من الجداول
- ✅ **طرق التدريس**: قائمة بطرق التدريس المستخدمة
- ✅ **المراجع**: قائمة بالكتب والمراجع
- ✅ **الخطة الدراسية**: التوزيع الأسبوعي للمحاضرات
- ✅ **توزيع الدرجات**: توزيع التقييمات والدرجات

### 🔍 **ملاحظات:**

- السكريبت يدعم كلاً من PDFs النصية والصورية
- يستخدم `pdfplumber` أولاً (أفضل للجداول)، ثم `PyMuPDF` كبديل
- يحفظ المتطلبات السابقة تلقائياً في قاعدة البيانات
- يمكن تصدير النتائج إلى JSON للمراجعة

### 📝 **للمزيد من التفاصيل:**

راجع الملف التوثيقي الكامل: `docs/python/pdf_course_extractor.md`
