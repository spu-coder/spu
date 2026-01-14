#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
=============================================================================
IntelliPath - PDF Course Description Extractor
المرشد الأكاديمي الذكي - مستخرج توصيف المقررات من PDF
=============================================================================
This script extracts course information from PDF course description files
with high precision, character by character, and stores it in the database.

هذا السكريبت يستخرج معلومات المقررات من ملفات PDF لتوصيف المقررات
بدقة عالية حرفاً حرفاً ويخزنها في قاعدة البيانات.
=============================================================================
Version: 1.0.0 | الإصدار: 1.0.0
Last Updated: 2026-01-02 | آخر تحديث: 2026-01-02
=============================================================================
"""

import os
import sys
import re
import json
import logging
from pathlib import Path
from typing import Dict, List, Optional, Tuple, Any
from dataclasses import dataclass, field, asdict
from datetime import datetime

# Third-party imports | المكتبات الخارجية
try:
    import pdfplumber
    import fitz  # PyMuPDF (imported as fitz)
    from supabase import create_client, Client
    from dotenv import load_dotenv
except ImportError as e:
    print(f"Missing required package: {e}")
    print("Install with: pip install pdfplumber pymupdf supabase python-dotenv")
    sys.exit(1)

# Load environment variables | تحميل متغيرات البيئة
load_dotenv()

# =============================================================================
# LOGGING CONFIGURATION | إعداد التسجيل
# =============================================================================

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(sys.stdout),
        logging.FileHandler('pdf_extractor.log', encoding='utf-8')
    ]
)
logger = logging.getLogger(__name__)


# =============================================================================
# DATA CLASSES | فئات البيانات
# =============================================================================

@dataclass
class CourseInfo:
    """
    Course information extracted from PDF | معلومات المقرر المستخرجة من PDF
    """
    # Basic Info | المعلومات الأساسية
    code: Optional[str] = None  # Course code | رمز المقرر
    name: Optional[str] = None  # Course name (English) | اسم المقرر (إنجليزي)
    name_ar: Optional[str] = None  # Course name (Arabic) | اسم المقرر (عربي)
    faculty: Optional[str] = None  # Faculty | الكلية
    department: Optional[str] = None  # Department | القسم
    credits: Optional[int] = None  # Credit hours | الساعات المعتمدة
    hours_theory: Optional[int] = None  # Theory hours | ساعات نظري
    hours_lab: Optional[int] = None  # Lab hours | ساعات عملي
    course_level: Optional[int] = None  # Course level | مستوى المقرر
    prerequisite: Optional[str] = None  # Prerequisite code | المتطلب السابق
    language: Optional[str] = None  # Language of instruction | لغة التدريس
    semester: Optional[str] = None  # Semester | الفصل الدراسي
    
    # Objectives and Description | الأهداف والوصف
    objectives_ar: Optional[str] = None  # Objectives (Arabic) | الأهداف (عربي)
    objectives_en: Optional[str] = None  # Objectives (English) | الأهداف (إنجليزي)
    description_ar: Optional[str] = None  # Description (Arabic) | الوصف (عربي)
    description_en: Optional[str] = None  # Description (English) | الوصف (إنجليزي)
    
    # Learning Outcomes | مخرجات التعلم
    learning_outcomes: List[str] = field(default_factory=list)  # Learning outcomes | مخرجات التعلم
    
    # Teaching Methods | طرق التدريس
    teaching_methods: List[str] = field(default_factory=list)  # Teaching methods | طرق التدريس
    
    # References | المراجع
    references: List[str] = field(default_factory=list)  # References | المراجع
    
    # Course Plan | الخطة الدراسية
    course_plan: List[Dict[str, Any]] = field(default_factory=list)  # Weekly plan | الخطة الأسبوعية
    
    # Assessment | التقييم
    assessment: List[Dict[str, Any]] = field(default_factory=list)  # Assessment distribution | توزيع الدرجات
    
    # Raw extracted text | النص المستخرج الخام
    raw_text: Optional[str] = None  # Raw PDF text | نص PDF الخام
    
    # Metadata | البيانات الوصفية
    pdf_path: Optional[str] = None  # Source PDF path | مسار ملف PDF المصدر
    extraction_date: Optional[str] = None  # Extraction date | تاريخ الاستخراج
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary for database | تحويل إلى قاموس لقاعدة البيانات"""
        data = asdict(self)
        # Convert lists to JSON strings for database | تحويل القوائم إلى JSON
        if data.get('course_plan'):
            data['course_plan'] = json.dumps(data['course_plan'], ensure_ascii=False)
        if data.get('assessment'):
            data['assessment'] = json.dumps(data['assessment'], ensure_ascii=False)
        if data.get('learning_outcomes'):
            data['learning_outcomes'] = json.dumps(data['learning_outcomes'], ensure_ascii=False)
        if data.get('teaching_methods'):
            data['teaching_methods'] = json.dumps(data['teaching_methods'], ensure_ascii=False)
        if data.get('references'):
            data['references'] = json.dumps(data['references'], ensure_ascii=False)
        return data


# =============================================================================
# PDF EXTRACTOR CLASS | فئة مستخرج PDF
# =============================================================================

class PDFCourseExtractor:
    """
    Extracts course information from PDF files | يستخرج معلومات المقررات من ملفات PDF
    """
    
    def __init__(self, supabase_client: Optional[Client] = None):
        """
        Initialize the extractor | تهيئة المستخرج
        
        Args:
            supabase_client: Optional Supabase client | عميل Supabase اختياري
        """
        self.supabase = supabase_client
        self.stats = {
            'total_processed': 0,
            'successful': 0,
            'failed': 0,
            'errors': []
        }
        logger.info("PDF Course Extractor initialized | تم تهيئة مستخرج PDF")
    
    def extract_text_from_pdf(self, pdf_path: str) -> str:
        """
        Extract all text from PDF file | استخراج كل النصوص من ملف PDF
        
        Args:
            pdf_path: Path to PDF file | مسار ملف PDF
            
        Returns:
            Extracted text | النص المستخرج
        """
        logger.info(f"Extracting text from: {pdf_path} | استخراج النص من: {pdf_path}")
        
        text_content = []
        
        try:
            # Method 1: Try pdfplumber (better for tables) | الطريقة 1: pdfplumber (أفضل للجداول)
            try:
                with pdfplumber.open(pdf_path) as pdf:
                    for page in pdf.pages:
                        page_text = page.extract_text()
                        if page_text:
                            text_content.append(page_text)
                
                full_text = '\n\n'.join(text_content)
                logger.info(f"Successfully extracted text using pdfplumber | تم الاستخراج بنجاح باستخدام pdfplumber")
                return full_text
            except Exception as e1:
                logger.warning(f"pdfplumber failed, trying PyMuPDF: {e1}")
                
                # Method 2: Try PyMuPDF (better for scanned PDFs) | الطريقة 2: PyMuPDF (أفضل للصور)
                doc = fitz.open(pdf_path)
                for page_num, page in enumerate(doc):
                    page_text = page.get_text()
                    if page_text:
                        text_content.append(page_text)
                doc.close()
                
                full_text = '\n\n'.join(text_content)
                logger.info(f"Successfully extracted text using PyMuPDF | تم الاستخراج بنجاح باستخدام PyMuPDF")
                return full_text
                
        except Exception as e:
            logger.error(f"Error extracting text from PDF: {e} | خطأ في استخراج النص من PDF: {e}")
            raise
    
    def extract_tables_from_pdf(self, pdf_path: str) -> List[List[List[str]]]:
        """
        Extract tables from PDF file | استخراج الجداول من ملف PDF
        
        Args:
            pdf_path: Path to PDF file | مسار ملف PDF
            
        Returns:
            List of tables | قائمة الجداول
        """
        logger.info(f"Extracting tables from: {pdf_path} | استخراج الجداول من: {pdf_path}")
        
        all_tables = []
        
        try:
            with pdfplumber.open(pdf_path) as pdf:
                for page_num, page in enumerate(pdf.pages):
                    # Try different table extraction strategies | تجربة استراتيجيات مختلفة
                    tables = page.extract_tables()
                    if not tables:
                        # Try with different settings | تجربة بإعدادات مختلفة
                        tables = page.extract_tables(table_settings={
                            "vertical_strategy": "text",
                            "horizontal_strategy": "text",
                            "explicit_vertical_lines": [],
                            "explicit_horizontal_lines": [],
                            "snap_tolerance": 3,
                            "join_tolerance": 3,
                            "edge_tolerance": 3,
                            "min_words_vertical": 1,
                            "min_words_horizontal": 1,
                            "intersection_tolerance": 3,
                            "intersection_x_tolerance": 3,
                            "intersection_y_tolerance": 3,
                        })
                    
                    if tables:
                        # Clean up table cells | تنظيف خلايا الجدول
                        cleaned_tables = []
                        for table in tables:
                            cleaned_table = []
                            for row in table:
                                if row:
                                    cleaned_row = []
                                    for cell in row:
                                        if cell:
                                            # Clean cell text | تنظيف نص الخلية
                                            cell_text = str(cell).strip()
                                            # Remove extra whitespace | إزالة المسافات الزائدة
                                            cell_text = re.sub(r'\s+', ' ', cell_text)
                                            cleaned_row.append(cell_text)
                                        else:
                                            cleaned_row.append('')
                                    if cleaned_row and any(cell for cell in cleaned_row):  # Skip empty rows
                                        cleaned_table.append(cleaned_row)
                            if cleaned_table:
                                cleaned_tables.append(cleaned_table)
                        
                        all_tables.extend(cleaned_tables)
                        logger.info(f"Found {len(cleaned_tables)} table(s) on page {page_num + 1} | تم العثور على {len(cleaned_tables)} جدول في الصفحة {page_num + 1}")
        except Exception as e:
            logger.warning(f"Error extracting tables: {e} | خطأ في استخراج الجداول: {e}")
        
        return all_tables
    
    def extract_course_info(self, pdf_path: str) -> CourseInfo:
        """
        Extract course information from PDF | استخراج معلومات المقرر من PDF
        
        Args:
            pdf_path: Path to PDF file | مسار ملف PDF
            
        Returns:
            CourseInfo object | كائن CourseInfo
        """
        logger.info(f"Processing PDF: {pdf_path} | معالجة PDF: {pdf_path}")
        
        # Initialize course info | تهيئة معلومات المقرر
        course_info = CourseInfo()
        course_info.pdf_path = pdf_path
        course_info.extraction_date = datetime.now().isoformat()
        
        try:
            # Extract text | استخراج النص
            raw_text = self.extract_text_from_pdf(pdf_path)
            # Clean up text | تنظيف النص
            raw_text = re.sub(r'\s+', ' ', raw_text)  # Normalize whitespace
            raw_text = re.sub(r'[\u200b-\u200f\u202a-\u202e]', '', raw_text)  # Remove directional marks
            course_info.raw_text = raw_text
            
            # Extract tables | استخراج الجداول
            tables = self.extract_tables_from_pdf(pdf_path)
            
            # Parse basic information from tables | تحليل المعلومات الأساسية من الجداول
            self._parse_basic_info(course_info, raw_text, tables)
            
            # Parse objectives and description | تحليل الأهداف والوصف
            self._parse_objectives(course_info, raw_text)
            
            # Parse learning outcomes | تحليل مخرجات التعلم
            self._parse_learning_outcomes(course_info, raw_text, tables)
            
            # Parse teaching methods | تحليل طرق التدريس
            self._parse_teaching_methods(course_info, raw_text, tables)
            
            # Parse references | تحليل المراجع
            self._parse_references(course_info, raw_text, tables)
            
            # Parse course plan | تحليل الخطة الدراسية
            self._parse_course_plan(course_info, raw_text, tables)
            
            # Parse assessment | تحليل التقييم
            self._parse_assessment(course_info, raw_text, tables)
            
            logger.info(f"Successfully extracted info for course: {course_info.code} | تم استخراج معلومات المقرر بنجاح: {course_info.code}")
            
        except Exception as e:
            logger.error(f"Error extracting course info from {pdf_path}: {e} | خطأ في استخراج معلومات المقرر من {pdf_path}: {e}")
            self.stats['failed'] += 1
            self.stats['errors'].append({'file': pdf_path, 'error': str(e)})
            raise
        
        return course_info
    
    def _parse_basic_info(self, course_info: CourseInfo, text: str, tables: List[List[List[str]]]):
        """Parse basic course information | تحليل المعلومات الأساسية للمقرر"""
        
        # Extract course code | استخراج رمز المقرر
        code_patterns = [
            r'رمز المقرر[:\s]+([A-Z0-9.]+)',
            r'Course Code[:\s]+([A-Z0-9.]+)',
            r'رمز[:\s]+([A-Z0-9.]+)',
            r'\b([A-Z]{2,5}\.[0-9]+\.[0-9]{2})\b',  # Format: CICC.8.02
            r'\b([A-Z]{3,4}\.[0-9]+\.[0-9]{2})\b',  # Format: CIEE.7.01
        ]
        for pattern in code_patterns:
            match = re.search(pattern, text, re.IGNORECASE)
            if match:
                code = match.group(1).strip().upper()
                # Clean up code | تنظيف الرمز
                code = re.sub(r'\s+', '', code)
                course_info.code = code
                logger.info(f"Extracted course code: {code} | تم استخراج رمز المقرر: {code}")
                break
        
        # Extract course name (Arabic) | استخراج اسم المقرر (عربي)
        name_ar_patterns = [
            r'اسم المقرر[:\s]+(.+?)(?:\n|رمز|Course|الرمز)',
            r'توصيف مقرر (.+?)(?:\n|المعارف)',
            r'هندسة (.+?)(?:\n|الميكروية)',
        ]
        for pattern in name_ar_patterns:
            match = re.search(pattern, text, re.IGNORECASE | re.DOTALL)
            if match:
                name = match.group(1).strip()
                # Clean up | تنظيف
                name = re.sub(r'\s+', ' ', name)
                course_info.name_ar = name
                break
        
        # Extract course name (English) - look for English name after Arabic
        # استخراج اسم المقرر (إنجليزي)
        name_en_patterns = [
            r'Course Name[:\s]+(.+?)(?:\n|Credit|الساعات)',
            r'([A-Z][a-z]+(?:\s+[A-Z][a-z]+)+)(?:\s+\d+\s+n|\s+\d+\s+p)',  # Pattern: "Microwave Engineering"
        ]
        for pattern in name_en_patterns:
            match = re.search(pattern, text)
            if match:
                course_info.name = match.group(1).strip()
                break
        
        # Extract from tables - look for course info table | استخراج من الجداول
        for table in tables:
            table_text = ' '.join([' '.join(row) if row else '' for row in table if row])
            
            # Check if this is the course info table | التحقق من جدول معلومات المقرر
            if any(keyword in table_text for keyword in ['رمز المقرر', 'Course Code', 'اسم المقرر', 'الساعات']):
                for row in table:
                    if not row or len(row) < 2:
                        continue
                    
                    row_text = ' '.join([str(cell) if cell else '' for cell in row]).lower()
                    
                    # Extract credits | استخراج الساعات المعتمدة
                    if 'الساعات المعتمدة' in row_text or 'credit' in row_text:
                        # Try different patterns | تجربة أنماط مختلفة
                        credits_match = re.search(r'(\d+)\s*(?:نظري|theoretical|theory|\+)?\s*(?:\+)?\s*(\d+)?\s*(?:عملي|practical|lab)?', row_text)
                        if not credits_match:
                            # Try format: "2 نظري + 2 عملي" or "2 Theoretical + 2 Practical"
                            credits_match = re.search(r'(\d+)\s*(?:\+|\+)?\s*(\d+)', row_text)
                        if not credits_match:
                            # Try format: "4" (total credits)
                            credits_match = re.search(r'(\d+)', row_text)
                        
                        if credits_match:
                            th = int(credits_match.group(1)) if credits_match.group(1) else 0
                            lab = int(credits_match.group(2)) if credits_match.group(2) and credits_match.group(2).isdigit() else 0
                            if lab == 0 and th > 0:
                                # Assume 2+2 if only one number found | افتراض 2+2 إذا وجد رقم واحد فقط
                                if th == 4:
                                    th, lab = 2, 2
                                elif th == 3:
                                    th, lab = 2, 1
                            
                            course_info.credits = th + lab
                            course_info.hours_theory = th
                            course_info.hours_lab = lab
                    
                    # Extract prerequisite | استخراج المتطلب السابق
                    if 'المتطلب السابق' in row_text or 'prerequisite' in row_text:
                        prereq_cell = row[1] if len(row) > 1 else ''
                        if prereq_cell:
                            prereq_match = re.search(r'([A-Z0-9.]+)', str(prereq_cell))
                            if prereq_match:
                                course_info.prerequisite = prereq_match.group(1).strip().upper()
                    
                    # Extract department | استخراج القسم
                    if 'القسم' in row_text or 'department' in row_text:
                        dept_cell = row[1] if len(row) > 1 else ''
                        if dept_cell:
                            course_info.department = str(dept_cell).strip()
                    
                    # Extract faculty | استخراج الكلية
                    if 'الكلية' in row_text or 'faculty' in row_text:
                        faculty_cell = row[1] if len(row) > 1 else ''
                        if faculty_cell:
                            course_info.faculty = str(faculty_cell).strip()
                    
                    # Extract course level | استخراج مستوى المقرر
                    if 'مستوى المقرر' in row_text or 'course level' in row_text:
                        level_cell = row[1] if len(row) > 1 else ''
                        if level_cell:
                            level_match = re.search(r'(\d+)', str(level_cell))
                            if level_match:
                                course_info.course_level = int(level_match.group(1))
                                course_info.year_level = int(level_match.group(1))
                    
                    # Extract semester | استخراج الفصل الدراسي
                    if 'الفصل الدراسي' in row_text or 'semester' in row_text:
                        sem_cell = row[1] if len(row) > 1 else ''
                        if sem_cell:
                            sem_text = str(sem_cell).strip()
                            if 'الأول' in sem_text or 'first' in sem_text.lower() or '1' in sem_text:
                                course_info.semester = 'الأول'
                            elif 'الثاني' in sem_text or 'second' in sem_text.lower() or '2' in sem_text:
                                course_info.semester = 'الثاني'
                            else:
                                course_info.semester = sem_text
        
        logger.info(f"Parsed basic info - Code: {course_info.code}, Name: {course_info.name_ar} | تم تحليل المعلومات الأساسية")
    
    def _parse_objectives(self, course_info: CourseInfo, text: str):
        """Parse course objectives | تحليل أهداف المقرر"""
        
        # Find objectives section | إيجاد قسم الأهداف
        objectives_patterns = [
            r'أهداف المقرر[:\s]*(.+?)(?=طريقة التدريس|الكتاب المرجعي|المعارف|وصف المقرر)',
            r'Course Objectives[:\s]*(.+?)(?=Teaching|Reference|Intended|Description)',
            r'الدور الذي يلعبه[:\s]*(.+?)(?=طريقة|الكتاب|المعارف)',
        ]
        
        objectives_text = None
        for pattern in objectives_patterns:
            match = re.search(pattern, text, re.IGNORECASE | re.DOTALL)
            if match:
                objectives_text = match.group(1).strip()
                break
        
        if objectives_text:
            # Clean up | تنظيف
            objectives_text = re.sub(r'\s+', ' ', objectives_text)
            course_info.objectives_ar = objectives_text
            course_info.description_ar = objectives_text  # Use as description too | استخدام كوصف أيضاً
        
        # Try to find description section | محاولة إيجاد قسم الوصف
        desc_patterns = [
            r'وصف المقرر[:\s]*(.+?)(?=طريقة|الكتاب|المعارف|أهداف)',
            r'Course Description[:\s]*(.+?)(?=Teaching|Reference|Intended|Objectives)',
        ]
        
        for pattern in desc_patterns:
            match = re.search(pattern, text, re.IGNORECASE | re.DOTALL)
            if match:
                desc_text = match.group(1).strip()
                desc_text = re.sub(r'\s+', ' ', desc_text)
                if not course_info.description_ar or len(desc_text) > len(course_info.description_ar):
                    course_info.description_ar = desc_text
                break
    
    def _parse_learning_outcomes(self, course_info: CourseInfo, text: str, tables: List[List[List[str]]]):
        """Parse learning outcomes | تحليل مخرجات التعلم"""
        
        # Look for learning outcomes in tables | البحث عن مخرجات التعلم في الجداول
        for table in tables:
            table_text = ' '.join([' '.join(row) if row else '' for row in table if row])
            
            if any(keyword in table_text for keyword in ['المعارف والمهارات', 'Intended Learning Outcomes', 'مخرجات']):
                for row in table:
                    if not row or len(row) < 2:
                        continue
                    
                    outcome_cell = row[0] if row[0] else ''
                    check_cell = row[1] if len(row) > 1 else ''
                    
                    # Check if marked (X or checked) | التحقق من وجود علامة (X أو ✓)
                    if outcome_cell and (str(check_cell).strip().upper() == 'X' or '✓' in str(check_cell) or '√' in str(check_cell)):
                        outcome_text = str(outcome_cell).strip()
                        if outcome_text and len(outcome_text) > 5:  # Valid outcome | مخرجة صالحة
                            course_info.learning_outcomes.append(outcome_text)
    
    def _parse_teaching_methods(self, course_info: CourseInfo, text: str, tables: List[List[List[str]]]):
        """Parse teaching methods | تحليل طرق التدريس"""
        
        # Look for teaching methods in tables | البحث عن طرق التدريس في الجداول
        for table in tables:
            table_text = ' '.join([' '.join(row) if row else '' for row in table if row])
            
            if any(keyword in table_text for keyword in ['طريقة التدريس', 'Teaching Method', 'الآليات']):
                for row in table:
                    if not row or len(row) < 2:
                        continue
                    
                    method_cell = row[0] if row[0] else ''
                    check_cell = row[1] if len(row) > 1 else ''
                    
                    # Check if marked | التحقق من وجود علامة
                    if method_cell and (str(check_cell).strip().upper() == 'X' or '✓' in str(check_cell) or '√' in str(check_cell)):
                        method_text = str(method_cell).strip()
                        if method_text and len(method_text) > 3:
                            course_info.teaching_methods.append(method_text)
    
    def _parse_references(self, course_info: CourseInfo, text: str, tables: List[List[List[str]]]):
        """Parse references | تحليل المراجع"""
        
        # Look for references section | البحث عن قسم المراجع
        ref_patterns = [
            r'الكتاب المرجعي[:\s]*(.+?)(?=مفردات|توزيع|تقييم)',
            r'Reference Book[:\s]*(.+?)(?=Syllabus|Distribution|Assessment)',
            r'المراجع[:\s]*(.+?)(?=مفردات|توزيع|تقييم)',
        ]
        
        ref_text = None
        for pattern in ref_patterns:
            match = re.search(pattern, text, re.IGNORECASE | re.DOTALL)
            if match:
                ref_text = match.group(1).strip()
                break
        
        if ref_text:
            # Split by line breaks and numbers | القسمة على الأسطر والأرقام
            refs = re.split(r'\n|\d+\.', ref_text)
            for ref in refs:
                ref = ref.strip()
                # Clean up | تنظيف
                ref = re.sub(r'^[-\s•]+', '', ref)  # Remove bullets | إزالة النقاط
                if ref and len(ref) > 5:
                    course_info.references.append(ref)
        
        # Also check tables | التحقق أيضاً من الجداول
        for table in tables:
            table_text = ' '.join([' '.join(row) if row else '' for row in table if row])
            
            if any(keyword in table_text for keyword in ['الكتاب المرجعي', 'Reference', 'المراجع']):
                for row in table:
                    if not row:
                        continue
                    
                    for cell in row:
                        if cell and isinstance(cell, str):
                            cell_text = cell.strip()
                            if cell_text and len(cell_text) > 10 and not any(keyword in cell_text.lower() for keyword in ['الكتاب', 'reference', 'المراجع']):
                                course_info.references.append(cell_text)
    
    def _parse_course_plan(self, course_info: CourseInfo, text: str, tables: List[List[List[str]]]):
        """Parse course plan (weekly distribution) | تحليل الخطة الدراسية (التوزيع الأسبوعي)"""
        
        # Look for course plan table | البحث عن جدول الخطة الدراسية
        for table in tables:
            table_text = ' '.join([' '.join(row) if row else '' for row in table if row])
            
            if any(keyword in table_text for keyword in ['توزيع المحاضرات', 'Course plan', 'الاسبوع', 'Week']):
                # Extract header row | استخراج صف الرأس
                if len(table) < 2:
                    continue
                
                header_row = table[0]
                if not header_row:
                    continue
                
                # Find column indices | إيجاد فهارس الأعمدة
                week_idx = -1
                topic_idx = -1
                pages_idx = -1
                
                for i, cell in enumerate(header_row):
                    if not cell:
                        continue
                    cell_text = str(cell).lower()
                    if 'اسبوع' in cell_text or 'week' in cell_text:
                        week_idx = i
                    elif 'موضوع' in cell_text or 'topic' in cell_text:
                        topic_idx = i
                    elif 'صفحات' in cell_text or 'pages' in cell_text:
                        pages_idx = i
                
                # Extract plan rows | استخراج صفوف الخطة
                for row in table[1:]:
                    if not row or len(row) < 2:
                        continue
                    
                    week = str(row[week_idx]).strip() if week_idx >= 0 and week_idx < len(row) and row[week_idx] else None
                    topic = str(row[topic_idx]).strip() if topic_idx >= 0 and topic_idx < len(row) and row[topic_idx] else None
                    pages = str(row[pages_idx]).strip() if pages_idx >= 0 and pages_idx < len(row) and row[pages_idx] else None
                    
                    if week and topic:
                        # Extract week number | استخراج رقم الأسبوع
                        week_match = re.search(r'(\d+)', str(week))
                        week_num = int(week_match.group(1)) if week_match else None
                        
                        if week_num and topic and len(topic) > 2:
                            plan_item = {
                                'week': week_num,
                                'topic': topic,
                                'pages': pages if pages and pages != 'None' else None
                            }
                            course_info.course_plan.append(plan_item)
    
    def _parse_assessment(self, course_info: CourseInfo, text: str, tables: List[List[List[str]]]):
        """Parse assessment distribution | تحليل توزيع التقييم"""
        
        # Look for assessment table | البحث عن جدول التقييم
        for table in tables:
            table_text = ' '.join([' '.join(row) if row else '' for row in table if row])
            
            if any(keyword in table_text for keyword in ['توزيع الدرجات', 'Distribution of marks', 'تقييم الطلاب', 'Assessment']):
                # Extract header row | استخراج صف الرأس
                if len(table) < 2:
                    continue
                
                header_row = table[0]
                if not header_row:
                    continue
                
                # Find column indices | إيجاد فهارس الأعمدة
                assessment_idx = -1
                week_idx = -1
                grade_idx = -1
                
                for i, cell in enumerate(header_row):
                    if not cell:
                        continue
                    cell_text = str(cell).lower()
                    if 'اختبار' in cell_text or 'assessment' in cell_text:
                        assessment_idx = i
                    elif 'اسبوع' in cell_text or 'week' in cell_text:
                        week_idx = i
                    elif 'درجة' in cell_text or 'grade' in cell_text or '%' in str(cell):
                        grade_idx = i
                
                # Extract assessment rows | استخراج صفوف التقييم
                for row in table[1:]:
                    if not row or len(row) < 2:
                        continue
                    
                    assessment = str(row[assessment_idx]).strip() if assessment_idx >= 0 and assessment_idx < len(row) and row[assessment_idx] else None
                    week = str(row[week_idx]).strip() if week_idx >= 0 and week_idx < len(row) and row[week_idx] else None
                    grade = str(row[grade_idx]).strip() if grade_idx >= 0 and grade_idx < len(row) and row[grade_idx] else None
                    
                    if assessment and grade:
                        # Extract percentage | استخراج النسبة المئوية
                        grade_match = re.search(r'(\d+)', str(grade))
                        grade_percent = int(grade_match.group(1)) if grade_match else None
                        
                        # Extract week number | استخراج رقم الأسبوع
                        week_num = None
                        if week:
                            week_match = re.search(r'(\d+)', str(week))
                            week_num = int(week_match.group(1)) if week_match else None
                        
                        if grade_percent is not None:
                            assessment_item = {
                                'assessment': assessment,
                                'week': week_num,
                                'grade_percent': grade_percent
                            }
                            course_info.assessment.append(assessment_item)
    
    def save_to_database(self, course_info: CourseInfo) -> bool:
        """
        Save course information to database | حفظ معلومات المقرر في قاعدة البيانات
        
        Args:
            course_info: Course information | معلومات المقرر
            
        Returns:
            True if successful | True إذا نجح
        """
        if not self.supabase:
            logger.warning("No Supabase client provided, skipping database save | لم يتم توفير عميل Supabase، تخطي الحفظ")
            return False
        
        if not course_info.code:
            logger.error("Cannot save course without code | لا يمكن حفظ مقرر بدون رمز")
            return False
        
        try:
            # Prepare data for courses table | تحضير البيانات لجدول المقررات
            course_data = {
                'code': course_info.code,
                'name': course_info.name or course_info.name_ar or 'Unknown',
                'name_ar': course_info.name_ar,
                'description': course_info.description_en,
                'description_ar': course_info.description_ar or course_info.objectives_ar,
                'credits': course_info.credits or 3,
                'department': course_info.department or 'غير محدد',
                'year_level': course_info.course_level or course_info.year_level or 1,
                'semester': course_info.semester,
                'hours_theory': course_info.hours_theory or 2,
                'hours_lab': course_info.hours_lab or 2,
                'objectives_en': course_info.objectives_en,
                'objectives_ar': course_info.objectives_ar,
                'is_active': True
            }
            
            # Upsert course | إدراج أو تحديث المقرر
            result = self.supabase.table('courses').upsert(
                course_data,
                on_conflict='code'
            ).execute()
            
            if result.data:
                logger.info(f"Saved course {course_info.code} to database | تم حفظ المقرر {course_info.code} في قاعدة البيانات")
                
                # Save prerequisites if exists | حفظ المتطلبات السابقة إذا كانت موجودة
                if course_info.prerequisite:
                    self._save_prerequisite(course_info.code, course_info.prerequisite)
                
                # TODO: Save additional data (course_plan, assessment, etc.) to separate tables if needed
                # TODO: يمكن حفظ الخطة الدراسية والتقييم في جداول منفصلة لاحقاً
                
                return True
            else:
                logger.error(f"Failed to save course {course_info.code} | فشل حفظ المقرر {course_info.code}")
                return False
                
        except Exception as e:
            logger.error(f"Error saving course to database: {e} | خطأ في حفظ المقرر في قاعدة البيانات: {e}")
            return False
    
    def process_directory(self, directory_path: str, save_to_db: bool = False) -> List[CourseInfo]:
        """
        Process all PDF files in a directory | معالجة جميع ملفات PDF في مجلد
        
        Args:
            directory_path: Path to directory | مسار المجلد
            save_to_db: Whether to save to database | ما إذا كان سيتم الحفظ في قاعدة البيانات
            
        Returns:
            List of CourseInfo objects | قائمة كائنات CourseInfo
        """
        directory = Path(directory_path)
        if not directory.exists():
            logger.error(f"Directory not found: {directory_path} | المجلد غير موجود: {directory_path}")
            return []
        
        pdf_files = list(directory.glob('*.pdf'))
        logger.info(f"Found {len(pdf_files)} PDF file(s) | تم العثور على {len(pdf_files)} ملف PDF")
        
        all_courses = []
        
        for pdf_file in pdf_files:
            try:
                self.stats['total_processed'] += 1
                course_info = self.extract_course_info(str(pdf_file))
                
                if save_to_db:
                    if self.save_to_database(course_info):
                        self.stats['successful'] += 1
                else:
                    self.stats['successful'] += 1
                
                all_courses.append(course_info)
                
            except Exception as e:
                logger.error(f"Failed to process {pdf_file}: {e} | فشل معالجة {pdf_file}: {e}")
                self.stats['failed'] += 1
        
        return all_courses
    
    def _save_prerequisite(self, course_code: str, prerequisite_code: str) -> bool:
        """
        Save prerequisite relationship | حفظ علاقة المتطلب السابق
        
        Args:
            course_code: Course code | رمز المقرر
            prerequisite_code: Prerequisite course code | رمز المقرر المطلوب
            
        Returns:
            True if successful | True إذا نجح
        """
        if not self.supabase or not course_code or not prerequisite_code:
            return False
        
        try:
            # Get course IDs | الحصول على معرفات المقررات
            course_result = self.supabase.table('courses').select('id').eq('code', course_code).execute()
            prereq_result = self.supabase.table('courses').select('id').eq('code', prerequisite_code).execute()
            
            if not course_result.data or not prereq_result.data:
                logger.warning(f"Course or prerequisite not found: {course_code} -> {prerequisite_code} | المقرر أو المتطلب غير موجود")
                return False
            
            course_id = course_result.data[0]['id']
            prereq_id = prereq_result.data[0]['id']
            
            # Prevent self-reference | منع المرجع الذاتي
            if course_id == prereq_id:
                logger.warning(f"Self-reference prevented: {course_code} | تم منع المرجع الذاتي: {course_code}")
                return False
            
            # Upsert prerequisite | إدراج أو تحديث المتطلب السابق
            result = self.supabase.table('course_prerequisites').upsert(
                {
                    'course_id': course_id,
                    'prerequisite_id': prereq_id
                },
                on_conflict='course_id,prerequisite_id'
            ).execute()
            
            if result.data:
                logger.info(f"Saved prerequisite: {prerequisite_code} -> {course_code} | تم حفظ المتطلب السابق: {prerequisite_code} -> {course_code}")
                return True
            else:
                logger.warning(f"Failed to save prerequisite: {prerequisite_code} -> {course_code} | فشل حفظ المتطلب السابق")
                return False
                
        except Exception as e:
            logger.error(f"Error saving prerequisite: {e} | خطأ في حفظ المتطلب السابق: {e}")
            return False
    
    def export_to_json(self, courses: List[CourseInfo], output_path: str):
        """
        Export courses to JSON file | تصدير المقررات إلى ملف JSON
        
        Args:
            courses: List of CourseInfo objects | قائمة كائنات CourseInfo
            output_path: Output JSON file path | مسار ملف JSON
        """
        logger.info(f"Exporting {len(courses)} courses to JSON | تصدير {len(courses)} مقرر إلى JSON")
        
        data = {
            'export_timestamp': datetime.now().isoformat(),
            'total_courses': len(courses),
            'courses': [course.to_dict() for course in courses]
        }
        
        with open(output_path, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        
        logger.info(f"Exported to: {output_path} | تم التصدير إلى: {output_path}")


# =============================================================================
# MAIN ENTRY POINT | نقطة الدخول الرئيسية
# =============================================================================

def main():
    """Main entry point | نقطة الدخول الرئيسية"""
    import argparse
    
    parser = argparse.ArgumentParser(
        description='PDF Course Description Extractor | مستخرج توصيف المقررات من PDF'
    )
    parser.add_argument(
        'input_path',
        help='Path to PDF file or directory | مسار ملف PDF أو مجلد'
    )
    parser.add_argument(
        '--output',
        '-o',
        help='Output JSON file path (optional) | مسار ملف JSON للتصدير (اختياري)'
    )
    parser.add_argument(
        '--save-db',
        action='store_true',
        help='Save to database | حفظ في قاعدة البيانات'
    )
    parser.add_argument(
        '--dry-run',
        action='store_true',
        help='Process without saving | المعالجة بدون حفظ'
    )
    
    args = parser.parse_args()
    
    # Initialize extractor | تهيئة المستخرج
    supabase_client = None
    if args.save_db and not args.dry_run:
        supabase_url = os.getenv('SUPABASE_URL') or os.getenv('VITE_SUPABASE_URL')
        supabase_key = os.getenv('SUPABASE_SERVICE_ROLE_KEY')
        
        if not supabase_url or not supabase_key:
            logger.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY for database save")
            logger.error("مفقود: SUPABASE_URL أو SUPABASE_SERVICE_ROLE_KEY للحفظ في قاعدة البيانات")
            sys.exit(1)
        
        supabase_client = create_client(supabase_url, supabase_key)
    
    extractor = PDFCourseExtractor(supabase_client)
    
    # Process input | معالجة الإدخال
    input_path = Path(args.input_path)
    
    if input_path.is_file() and input_path.suffix.lower() == '.pdf':
        # Single PDF file | ملف PDF واحد
        try:
            course_info = extractor.extract_course_info(str(input_path))
            
            if args.output:
                extractor.export_to_json([course_info], args.output)
            
            if args.save_db and not args.dry_run:
                extractor.save_to_database(course_info)
            
            # Print summary | طباعة الملخص
            print("\n" + "=" * 60)
            print("EXTRACTION SUMMARY | ملخص الاستخراج")
            print("=" * 60)
            print(f"Course Code: {course_info.code} | رمز المقرر: {course_info.code}")
            print(f"Course Name (AR): {course_info.name_ar} | اسم المقرر (عربي): {course_info.name_ar}")
            print(f"Department: {course_info.department} | القسم: {course_info.department}")
            print(f"Credits: {course_info.credits} | الساعات: {course_info.credits}")
            print("=" * 60)
            
        except Exception as e:
            logger.error(f"Error processing PDF: {e} | خطأ في معالجة PDF: {e}")
            sys.exit(1)
    
    elif input_path.is_dir():
        # Directory of PDFs | مجلد ملفات PDF
        courses = extractor.process_directory(str(input_path), save_to_db=(args.save_db and not args.dry_run))
        
        if args.output:
            extractor.export_to_json(courses, args.output)
        
        # Print statistics | طباعة الإحصائيات
        print("\n" + "=" * 60)
        print("PROCESSING COMPLETE | اكتملت المعالجة")
        print("=" * 60)
        print(f"Total Processed: {extractor.stats['total_processed']} | إجمالي المعالجة: {extractor.stats['total_processed']}")
        print(f"Successful: {extractor.stats['successful']} | نجح: {extractor.stats['successful']}")
        print(f"Failed: {extractor.stats['failed']} | فشل: {extractor.stats['failed']}")
        print("=" * 60)
        
        if extractor.stats['errors']:
            print("\nErrors | الأخطاء:")
            for error in extractor.stats['errors']:
                print(f"  - {error['file']}: {error['error']}")
    
    else:
        logger.error(f"Invalid input path: {args.input_path} | مسار إدخال غير صالح: {args.input_path}")
        sys.exit(1)


if __name__ == '__main__':
    main()
