# 🔢 توثيق vector_embedding_generator.py

## 🎯 الوظيفة الرئيسية

معالجة المستندات (PDF، Word، Images) وتوليد الـ Vector Embeddings لقاعدة المعرفة، ثم تخزينها في Qdrant للبحث الدلالي.

---

## 📋 المتطلبات

```bash
pip install openai qdrant-client langchain pypdf python-docx pillow python-dotenv
```

## 🔐 المتغيرات البيئية

```env
# OpenAI
OPENAI_API_KEY=sk-your-api-key

# Qdrant
QDRANT_URL=http://localhost:6333
QDRANT_API_KEY=optional_api_key
QDRANT_COLLECTION_NAME=intellipath_knowledge

# معاملات المعالجة
CHUNK_SIZE=1000
CHUNK_OVERLAP=200
EMBEDDING_MODEL=text-embedding-3-small
EMBEDDING_DIMENSIONS=1536
```

---

## 📦 الكلاسات

### الكلاس: `EmbeddingConfig`

```python
@dataclass
class EmbeddingConfig:
    """
    إعدادات توليد الـ Embeddings
    
    Attributes:
        openai_api_key (str): مفتاح OpenAI API
        qdrant_url (str): رابط خادم Qdrant
        qdrant_api_key (str): مفتاح Qdrant (اختياري)
        collection_name (str): اسم المجموعة في Qdrant
        chunk_size (int): حجم القطعة بالأحرف (الافتراضي: 1000)
        chunk_overlap (int): التداخل بين القطع (الافتراضي: 200)
        embedding_model (str): نموذج OpenAI للـ Embeddings
        embedding_dimensions (int): أبعاد الـ Vector (الافتراضي: 1536)
    
    Example:
        >>> config = EmbeddingConfig(
        ...     openai_api_key="sk-xxx",
        ...     qdrant_url="http://localhost:6333",
        ...     collection_name="my_knowledge"
        ... )
    """
    openai_api_key: str
    qdrant_url: str
    qdrant_api_key: str = ""
    collection_name: str = "intellipath_knowledge"
    chunk_size: int = 1000
    chunk_overlap: int = 200
    embedding_model: str = "text-embedding-3-small"
    embedding_dimensions: int = 1536
```

---

### الكلاس: `DocumentChunk`

```python
@dataclass
class DocumentChunk:
    """
    قطعة نصية من مستند مع الـ Metadata
    
    Attributes:
        id (str): معرف فريد للقطعة (UUID)
        content (str): النص المحتوى
        metadata (dict): بيانات وصفية
            - source: اسم الملف المصدر
            - page: رقم الصفحة
            - chunk_index: ترتيب القطعة
        embedding (List[float]): Vector التمثيل (1536 بُعد)
    
    Example:
        >>> chunk = DocumentChunk(
        ...     id="abc-123",
        ...     content="هذا نص تجريبي",
        ...     metadata={"source": "doc.pdf", "page": 1},
        ...     embedding=[0.1, 0.2, ...]
        ... )
    """
    id: str
    content: str
    metadata: Dict[str, Any]
    embedding: List[float] = None
```

---

### الكلاس: `VectorEmbeddingGenerator`

```python
class VectorEmbeddingGenerator:
    """
    المولد الرئيسي للـ Vector Embeddings
    
    Attributes:
        config (EmbeddingConfig): إعدادات التوليد
        openai_client (OpenAI): عميل OpenAI
        qdrant_client (QdrantClient): عميل Qdrant
        text_splitter (RecursiveCharacterTextSplitter): مقسم النصوص
    
    Methods:
        ensure_collection(): إنشاء المجموعة إذا لم تكن موجودة
        load_documents(directory): تحميل المستندات من مجلد
        chunk_documents(documents): تقسيم المستندات إلى قطع
        generate_embeddings(chunks): توليد الـ Embeddings
        upload_to_qdrant(chunks): رفع القطع إلى Qdrant
        process_directory(directory): معالجة مجلد كامل
        search(query, limit): البحث الدلالي
    """
    pass
```

---

## 🔧 الوظائف الرئيسية

### `ensure_collection()`

```python
def ensure_collection(self) -> None:
    """
    إنشاء مجموعة Qdrant إذا لم تكن موجودة
    
    يقوم بـ:
    1. التحقق من وجود المجموعة
    2. إذا غير موجودة: إنشاء مجموعة جديدة بإعدادات:
       - vectors_config: حجم 1536، distance: Cosine
       - payload_indexes: source, page, chunk_index
    
    Example:
        >>> generator = VectorEmbeddingGenerator(config)
        >>> generator.ensure_collection()
    """
    pass
```

---

### `load_documents(directory: str) -> List[Document]`

```python
def load_documents(self, directory: str, file_pattern: str = "**/*.pdf") -> List[Document]:
    """
    تحميل المستندات من مجلد
    
    Args:
        directory: مسار المجلد
        file_pattern: نمط الملفات (glob pattern)
    
    Returns:
        List[Document]: قائمة المستندات المحملة
    
    Supported Formats:
        - PDF: يستخدم pypdf
        - DOCX: يستخدم python-docx
        - TXT: قراءة مباشرة
        - MD: قراءة مباشرة
    
    Algorithm:
        1. البحث عن الملفات المطابقة للنمط
        2. لكل ملف:
           - تحديد النوع
           - استدعاء الـ Loader المناسب
           - إضافة metadata (source, created_at)
        3. إرجاع القائمة
    
    Example:
        >>> docs = generator.load_documents("./documents", "**/*.pdf")
        >>> print(f"Loaded {len(docs)} documents")
    """
    pass
```

---

### `chunk_documents(documents: List[Document]) -> List[DocumentChunk]`

```python
def chunk_documents(self, documents: List[Document]) -> List[DocumentChunk]:
    """
    تقسيم المستندات إلى قطع نصية
    
    Args:
        documents: قائمة المستندات
    
    Returns:
        List[DocumentChunk]: قائمة القطع
    
    Algorithm:
        1. لكل مستند:
           - استخدام RecursiveCharacterTextSplitter
           - تقسيم حسب: فقرات، جمل، كلمات
           - chunk_size = 1000، overlap = 200
        2. لكل قطعة:
           - إنشاء UUID فريد
           - إضافة metadata (source, page, index)
        3. إرجاع القائمة
    
    Split Separators (بالترتيب):
        ["\n\n", "\n", ".", "!", "?", "،", " ", ""]
    
    Example:
        >>> chunks = generator.chunk_documents(documents)
        >>> print(f"Created {len(chunks)} chunks")
    """
    pass
```

---

### `generate_embeddings(chunks: List[DocumentChunk]) -> List[DocumentChunk]`

```python
def generate_embeddings(self, chunks: List[DocumentChunk]) -> List[DocumentChunk]:
    """
    توليد الـ Vector Embeddings لكل قطعة
    
    Args:
        chunks: قائمة القطع بدون embeddings
    
    Returns:
        List[DocumentChunk]: نفس القطع مع embeddings
    
    API Call:
        openai.embeddings.create(
            model="text-embedding-3-small",
            input=[chunk.content for chunk in batch]
        )
    
    Batching:
        - حجم الدفعة: 100 قطعة
        - تأخير بين الدفعات: 0.5 ثانية
    
    Error Handling:
        - Rate limit: إعادة المحاولة مع backoff
        - Timeout: إعادة المحاولة 3 مرات
        - Invalid input: تسجيل وتخطي
    
    Example:
        >>> chunks_with_embeddings = generator.generate_embeddings(chunks)
        >>> print(f"Generated embeddings for {len(chunks_with_embeddings)} chunks")
    """
    pass
```

---

### `upload_to_qdrant(chunks: List[DocumentChunk]) -> None`

```python
def upload_to_qdrant(self, chunks: List[DocumentChunk]) -> None:
    """
    رفع القطع مع الـ Embeddings إلى Qdrant
    
    Args:
        chunks: قائمة القطع مع embeddings
    
    Algorithm:
        1. تقسيم إلى دفعات (100 قطعة)
        2. لكل دفعة:
           - تحويل إلى PointStruct
           - upsert في Qdrant
        3. تسجيل الإحصائيات
    
    PointStruct Format:
        {
            id: str (UUID),
            vector: List[float] (1536),
            payload: {
                content: str,
                source: str,
                page: int,
                chunk_index: int
            }
        }
    
    Example:
        >>> generator.upload_to_qdrant(chunks_with_embeddings)
    """
    pass
```

---

### `process_directory(directory: str) -> Dict[str, int]`

```python
def process_directory(self, directory: str) -> Dict[str, int]:
    """
    معالجة مجلد كامل من المستندات
    
    Args:
        directory: مسار المجلد
    
    Returns:
        Dict with stats:
            - documents_loaded: عدد المستندات
            - chunks_created: عدد القطع
            - embeddings_generated: عدد الـ Embeddings
            - uploaded_to_qdrant: عدد المرفوعة
    
    Pipeline:
        load_documents() → chunk_documents() → generate_embeddings() → upload_to_qdrant()
    
    Example:
        >>> stats = generator.process_directory("./documents")
        >>> print(f"Processed: {stats}")
    """
    pass
```

---

### `search(query: str, limit: int = 5) -> List[Dict]`

```python
def search(self, query: str, limit: int = 5, filters: Optional[Dict] = None) -> List[Dict]:
    """
    البحث الدلالي في قاعدة المعرفة
    
    Args:
        query: نص البحث
        limit: عدد النتائج (الافتراضي: 5)
        filters: فلاتر إضافية (اختياري)
    
    Returns:
        List[Dict]: النتائج مرتبة حسب التشابه
            - content: النص
            - score: درجة التشابه (0-1)
            - source: الملف المصدر
            - page: رقم الصفحة
    
    Algorithm:
        1. توليد embedding للـ query
        2. البحث في Qdrant باستخدام Cosine similarity
        3. تطبيق الفلاتر إن وجدت
        4. إرجاع أفضل N نتائج
    
    Example:
        >>> results = generator.search("ما هي المتطلبات السابقة؟")
        >>> for r in results:
        ...     print(f"{r['score']:.2f}: {r['content'][:100]}...")
    """
    pass
```

---

## 🔄 خوارزمية العمل الكاملة

```mermaid
graph TD
    A[بدء المعالجة] --> B[تحميل المستندات]
    B --> C{نوع الملف?}
    C -->|PDF| D[pypdf Loader]
    C -->|DOCX| E[python-docx Loader]
    C -->|TXT/MD| F[Text Loader]
    D --> G[تجميع النصوص]
    E --> G
    F --> G
    G --> H[تقسيم إلى قطع]
    H --> I[توليد Embeddings]
    I --> J{OpenAI API}
    J --> K[الحصول على Vectors]
    K --> L[رفع إلى Qdrant]
    L --> M[انتهاء المعالجة]
```

---

## 📊 نموذج البيانات في Qdrant

```json
{
  "collection_name": "intellipath_knowledge",
  "vectors_config": {
    "size": 1536,
    "distance": "Cosine"
  },
  "payload_schema": {
    "content": "string",
    "source": "string",
    "page": "integer",
    "chunk_index": "integer",
    "created_at": "datetime"
  }
}
```

---

## 🚀 كيفية التشغيل

```bash
# تثبيت المتطلبات
pip install -r requirements.txt

# إعداد المتغيرات البيئية
export OPENAI_API_KEY="sk-xxx"
export QDRANT_URL="http://localhost:6333"

# معالجة مجلد
python scripts/python/vector_embedding_generator.py --directory ./documents

# البحث
python scripts/python/vector_embedding_generator.py --search "ما هي المتطلبات؟"
```

---

## ⚙️ خيارات سطر الأوامر

```bash
python vector_embedding_generator.py [OPTIONS]

Options:
  --directory PATH      مجلد المستندات للمعالجة
  --pattern TEXT        نمط الملفات (default: **/*.pdf)
  --chunk-size INT      حجم القطعة (default: 1000)
  --overlap INT         التداخل (default: 200)
  --search TEXT         نص للبحث
  --limit INT           عدد النتائج (default: 5)
  --verbose             تفعيل التسجيل المفصل
  --help                عرض المساعدة
```

---

## ⚠️ معالجة الأخطاء

```python
class EmbeddingError(Exception):
    """خطأ في توليد الـ Embedding"""
    pass

class QdrantError(Exception):
    """خطأ في Qdrant"""
    pass

# معالجة Rate Limiting
@retry(
    stop=stop_after_attempt(5),
    wait=wait_exponential(multiplier=1, min=1, max=60)
)
def generate_with_retry(texts: List[str]) -> List[List[float]]:
    return openai.embeddings.create(
        model="text-embedding-3-small",
        input=texts
    ).data
```

---

## 📝 ملاحظات مهمة

1. **التكلفة:** OpenAI يحاسب على كل token - راقب الاستخدام
2. **الذاكرة:** الملفات الكبيرة تُقسم وتُعالج بالتتابع
3. **التوازي:** يمكن استخدام asyncio للمعالجة المتوازية
4. **النسخ الاحتياطي:** Qdrant يدعم snapshots
5. **الأداء:** استخدم batch upsert للرفع السريع
