#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
=============================================================================
IntelliPath - Neo4j Records Import Script
المرشد الأكاديمي الذكي - سكريبت استيراد سجلات Neo4j
=============================================================================
This script imports large Neo4j JSON export files into the Supabase database.
It processes courses, majors, and their relationships, and stores them
efficiently with batching and error handling.
هذا السكريبت يستورد ملفات JSON الكبيرة من Neo4j إلى قاعدة بيانات Supabase.
يعالج المقررات والتخصصات وعلاقاتها ويخزنها بكفاءة مع الدفعات ومعالجة الأخطاء.
=============================================================================
Version: 1.0.0 | الإصدار: 1.0.0
Last Updated: 2026-01-07 | آخر تحديث: 2026-01-07
=============================================================================
"""

import os
import sys
import json
import logging
from typing import Dict, List, Optional, Any, Set, Tuple
from dataclasses import dataclass, field
from datetime import datetime
from collections import defaultdict

# Third-party imports | المكتبات الخارجية
try:
    from supabase import create_client, Client
    from dotenv import load_dotenv
except ImportError as e:
    print(f"Missing required package: {e}")
    print("Install with: pip install supabase python-dotenv")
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
        logging.FileHandler('neo4j_import.log', encoding='utf-8')
    ]
)
logger = logging.getLogger(__name__)


# =============================================================================
# DATA CLASSES | فئات البيانات
# =============================================================================

@dataclass
class Neo4jCourseRecord:
    """Neo4j course record structure | بنية سجل Neo4j للمقرر"""
    p: Dict[str, Any]


@dataclass
class CourseData:
    """Course data extracted from Neo4j | بيانات المقرر المستخرجة من Neo4j"""
    code: str
    name_en: str
    name_ar: str
    description_en: Optional[str] = None
    description_ar: Optional[str] = None
    objectives_en: Optional[str] = None
    objectives_ar: Optional[str] = None
    credits: int = 3
    hours_theory: int = 2
    hours_lab: int = 2
    year: int = 1
    level: int = 1
    category: Optional[str] = None
    major: Optional[str] = None
    is_bottleneck: bool = False
    critical_path_depth: int = 0
    neo4j_id: int = 0
    belongs_to_majors: Set[str] = field(default_factory=set)
    teaches_skills: Set[str] = field(default_factory=set)
    covers_topics: Set[str] = field(default_factory=set)
    teaches_tools: Set[str] = field(default_factory=set)
    leads_to_careers: Set[str] = field(default_factory=set)


@dataclass
class ImportConfig:
    """Configuration for import | إعدادات الاستيراد"""
    supabase_url: str
    supabase_key: str
    json_file_path: str
    batch_size: int = 50  # Batch size for inserts | حجم الدفعة للإدراج
    dry_run: bool = False  # Dry run mode | وضع التجربة
    update_existing: bool = True  # Update existing courses | تحديث المقررات الموجودة


# =============================================================================
# NEO4J RECORDS IMPORTER | مستورد سجلات Neo4j
# =============================================================================

class Neo4jRecordsImporter:
    """
    Main class for importing Neo4j records to database
    الفئة الرئيسية لاستيراد سجلات Neo4j إلى قاعدة البيانات
    """
    
    def __init__(self, config: ImportConfig):
        """Initialize the importer | تهيئة المستورد"""
        self.config = config
        self.supabase: Client = create_client(config.supabase_url, config.supabase_key)
        
        # Data structures | هياكل البيانات
        self.courses: Dict[str, CourseData] = {}  # code -> CourseData
        self.majors: Dict[str, Dict[str, Any]] = {}  # major_name -> major_data
        self.skills: Dict[str, Dict[str, Any]] = {}  # skill_name -> skill_data
        self.topics: Dict[str, Dict[str, Any]] = {}  # topic_name -> topic_data
        self.tools: Dict[str, Dict[str, Any]] = {}  # tool_name -> tool_data
        self.career_paths: Dict[str, Dict[str, Any]] = {}  # career_name -> career_data
        
        # Statistics | الإحصائيات
        self.stats = {
            'records_processed': 0,
            'courses_found': 0,
            'courses_inserted': 0,
            'courses_updated': 0,
            'majors_found': 0,
            'majors_inserted': 0,
            'relationships_created': 0,
            'errors': 0,
            'warnings': 0
        }
        
        logger.info("Neo4j records importer initialized | تم تهيئة مستورد سجلات Neo4j")
    
    def parse_json_file(self, file_path: str) -> None:
        """
        Parse large JSON file with streaming | تحليل ملف JSON الكبير بالت streaming
        
        Args:
            file_path: Path to JSON file | مسار ملف JSON
        """
        logger.info(f"Reading JSON file: {file_path} | قراءة ملف JSON: {file_path}")
        
        file_size = os.path.getsize(file_path)
        logger.info(f"File size: {file_size / 1024 / 1024:.2f} MB | حجم الملف: {file_size / 1024 / 1024:.2f} ميجابايت")
        
        try:
            # Read JSON file | قراءة ملف JSON
            # Note: For very large files (>500MB), consider using ijson or chunked processing
            # ملاحظة: للملفات الكبيرة جداً (>500MB)، فكر في استخدام ijson أو المعالجة على دفعات
            logger.info("Loading JSON file | تحميل ملف JSON")
            # Try utf-8-sig first (handles BOM), then utf-8 | جرب utf-8-sig أولاً (يتعامل مع BOM)، ثم utf-8
            try:
                with open(file_path, 'r', encoding='utf-8-sig') as f:
                    data = json.load(f)
            except (UnicodeDecodeError, json.JSONDecodeError):
                logger.info("Retrying with utf-8 encoding | إعادة المحاولة بترميز utf-8")
                with open(file_path, 'r', encoding='utf-8') as f:
                    data = json.load(f)
            
            if not isinstance(data, list):
                raise ValueError("JSON must be an array | JSON يجب أن يكون مصفوفة")
            
            logger.info(f"JSON loaded: {len(data)} records | تم تحميل JSON: {len(data)} سجل")
            for idx, record in enumerate(data):
                if (idx + 1) % 1000 == 0:
                    logger.info(f"Processing record {idx + 1}/{len(data)} | معالجة السجل {idx + 1}/{len(data)}")
                self._process_record(record)
            
            logger.info(f"Processed {self.stats['records_processed']} records | تمت معالجة {self.stats['records_processed']} سجل")
            logger.info(f"Found {len(self.courses)} unique courses | تم العثور على {len(self.courses)} مقرر فريد")
            logger.info(f"Found {len(self.majors)} unique majors | تم العثور على {len(self.majors)} تخصص فريد")
            
        except json.JSONDecodeError as e:
            logger.error(f"JSON decode error: {e} | خطأ فك ترميز JSON: {e}")
            raise
        except Exception as e:
            logger.error(f"Error reading JSON file: {e} | خطأ في قراءة ملف JSON: {e}")
            raise
    
    def _process_record(self, record: Dict[str, Any]) -> None:
        """
        Process a single Neo4j record | معالجة سجل Neo4j واحد
        
        Args:
            record: Neo4j record | سجل Neo4j
        """
        try:
            self.stats['records_processed'] += 1
            
            if 'p' not in record:
                return
            
            p = record['p']
            if 'start' not in p or 'end' not in p:
                return
            
            start_node = p['start']
            end_node = p['end']
            segments = p.get('segments', [])
            
            if not segments:
                return
            
            relationship = segments[0].get('relationship', {})
            relationship_type = relationship.get('type', '')
            
            # Check if start is a Course | التحقق من أن البداية هي Course
            start_labels = start_node.get('labels', [])
            if 'Course' not in start_labels:
                return
            
            # Extract course properties | استخراج خصائص المقرر
            course_props = start_node.get('properties', {})
            course_code = course_props.get('code')
            
            if not course_code:
                self.stats['warnings'] += 1
                return
            
            # Initialize or get course | تهيئة أو الحصول على المقرر
            if course_code not in self.courses:
                self.courses[course_code] = CourseData(
                    code=course_code,
                    name_en=course_props.get('name_en', course_props.get('name', '')),
                    name_ar=course_props.get('name_ar', ''),
                    description_en=course_props.get('description_en', course_props.get('description', '')),
                    description_ar=course_props.get('description_ar', ''),
                    objectives_en=course_props.get('objectives_en', ''),
                    objectives_ar=course_props.get('objectives_ar', ''),
                    credits=int(course_props.get('credits', 3)),
                    hours_theory=int(course_props.get('hours_theory', 2)),
                    hours_lab=int(course_props.get('hours_lab', 2)),
                    year=int(course_props.get('year', 1)),
                    level=int(course_props.get('level', 1)),
                    category=course_props.get('category'),
                    major=course_props.get('major'),
                    is_bottleneck=bool(course_props.get('is_bottleneck', False)),
                    critical_path_depth=int(course_props.get('critical_path_depth', 0)),
                    neo4j_id=int(start_node.get('identity', 0))
                )
                self.stats['courses_found'] += 1
            
            course = self.courses[course_code]
            
            # Process relationships | معالجة العلاقات
            end_labels = end_node.get('labels', [])
            end_props = end_node.get('properties', {})
            
            if relationship_type == 'BELONGS_TO' and 'Major' in end_labels:
                major_name = end_props.get('name', '')
                if major_name:
                    course.belongs_to_majors.add(major_name)
                    # Store major info | تخزين معلومات التخصص
                    if major_name not in self.majors:
                        self.majors[major_name] = {
                            'name': major_name,
                            'name_en': end_props.get('name_en'),
                            'neo4j_id': end_node.get('identity')
                        }
            
            elif relationship_type == 'TEACHES_SKILL' and 'Skill' in end_labels:
                skill_name = end_props.get('name', '')
                if skill_name:
                    course.teaches_skills.add(skill_name)
                    if skill_name not in self.skills:
                        self.skills[skill_name] = {
                            'name': skill_name,
                            'name_en': end_props.get('name_en'),
                            'name_ar': end_props.get('name_ar'),
                            'type': end_props.get('type'),
                            'neo4j_id': end_node.get('identity')
                        }
            
            elif relationship_type == 'COVERS_TOPIC' and 'Topic' in end_labels:
                topic_name = end_props.get('name', '')
                if topic_name:
                    course.covers_topics.add(topic_name)
                    if topic_name not in self.topics:
                        self.topics[topic_name] = {
                            'name': topic_name,
                            'name_en': end_props.get('name_en'),
                            'name_ar': end_props.get('name_ar'),
                            'neo4j_id': end_node.get('identity')
                        }
            
            elif relationship_type == 'TEACHES_TOOL' and 'Tool' in end_labels:
                tool_name = end_props.get('name', '')
                if tool_name:
                    course.teaches_tools.add(tool_name)
                    if tool_name not in self.tools:
                        self.tools[tool_name] = {
                            'name': tool_name,
                            'name_en': end_props.get('name_en'),
                            'name_ar': end_props.get('name_ar'),
                            'category': end_props.get('category'),
                            'neo4j_id': end_node.get('identity')
                        }
            
            elif relationship_type == 'LEADS_TO_CAREER' and 'CareerPath' in end_labels:
                career_name = end_props.get('name', '')
                if career_name:
                    course.leads_to_careers.add(career_name)
                    if career_name not in self.career_paths:
                        self.career_paths[career_name] = {
                            'name': career_name,
                            'name_en': end_props.get('name_en'),
                            'name_ar': end_props.get('name_ar'),
                            'neo4j_id': end_node.get('identity')
                        }
        
        except Exception as e:
            self.stats['errors'] += 1
            logger.warning(f"Error processing record {self.stats['records_processed']}: {e}")
    
    def import_majors(self) -> None:
        """Import majors to database | استيراد التخصصات إلى قاعدة البيانات"""
        if not self.majors:
            logger.info("No majors to import | لا توجد تخصصات للاستيراد")
            return
        
        logger.info(f"Importing {len(self.majors)} majors | استيراد {len(self.majors)} تخصص")
        
        if self.config.dry_run:
            logger.info("DRY RUN: Would import majors | تشغيل تجريبي: سيتم استيراد التخصصات")
            return
        
        # Get existing majors | الحصول على التخصصات الموجودة
        existing_response = self.supabase.table('majors').select('name, id').execute()
        existing_majors = {m['name']: m['id'] for m in existing_response.data if existing_response.data}
        
        majors_to_insert = []
        for major_name, major_data in self.majors.items():
            if major_name not in existing_majors:
                majors_to_insert.append({
                    'name': major_name,
                    'name_en': major_data.get('name_en'),
                    'neo4j_id': major_data.get('neo4j_id')
                })
        
        # Batch insert majors | إدراج التخصصات على دفعات
        if majors_to_insert:
            for i in range(0, len(majors_to_insert), self.config.batch_size):
                batch = majors_to_insert[i:i + self.config.batch_size]
                try:
                    result = self.supabase.table('majors').insert(batch).execute()
                    self.stats['majors_inserted'] += len(batch)
                    logger.info(f"Inserted batch of {len(batch)} majors | تم إدراج دفعة من {len(batch)} تخصص")
                except Exception as e:
                    logger.error(f"Error inserting majors batch: {e}")
                    self.stats['errors'] += 1
        
        # Update major IDs map | تحديث خريطة معرفات التخصصات
        updated_response = self.supabase.table('majors').select('name, id').execute()
        self.major_id_map = {m['name']: m['id'] for m in updated_response.data if updated_response.data}
        self.stats['majors_found'] = len(self.major_id_map)
    
    def import_courses(self) -> None:
        """Import courses to database | استيراد المقررات إلى قاعدة البيانات"""
        if not self.courses:
            logger.info("No courses to import | لا توجد مقررات للاستيراد")
            return
        
        logger.info(f"Importing {len(self.courses)} courses | استيراد {len(self.courses)} مقرر")
        
        if self.config.dry_run:
            logger.info("DRY RUN: Would import courses | تشغيل تجريبي: سيتم استيراد المقررات")
            return
        
        # Get existing courses | الحصول على المقررات الموجودة
        existing_response = self.supabase.table('courses').select('code, id').execute()
        existing_courses = {c['code']: c['id'] for c in existing_response.data if existing_response.data}
        
        courses_to_insert = []
        courses_to_update = []
        
        for course_code, course_data in self.courses.items():
            course_dict = {
                'code': course_code,
                'name': course_data.name_en or course_data.name_ar or '',
                'name_ar': course_data.name_ar,
                'description': course_data.description_en,
                'description_ar': course_data.description_ar,
                'objectives_en': course_data.objectives_en,
                'objectives_ar': course_data.objectives_ar,
                'credits': course_data.credits,
                'department': course_data.major or course_data.category or 'غير محدد',
                'year_level': course_data.year,
                'hours_theory': course_data.hours_theory,
                'hours_lab': course_data.hours_lab,
                'is_bottleneck': course_data.is_bottleneck,
                'critical_path_depth': course_data.critical_path_depth,
                'neo4j_id': course_data.neo4j_id if course_data.neo4j_id > 0 else None,
                'is_active': True
            }
            
            if course_code in existing_courses:
                if self.config.update_existing:
                    courses_to_update.append({
                        'id': existing_courses[course_code],
                        **course_dict
                    })
            else:
                courses_to_insert.append(course_dict)
        
        # Batch insert courses | إدراج المقررات على دفعات
        if courses_to_insert:
            for i in range(0, len(courses_to_insert), self.config.batch_size):
                batch = courses_to_insert[i:i + self.config.batch_size]
                try:
                    result = self.supabase.table('courses').insert(batch).execute()
                    self.stats['courses_inserted'] += len(batch)
                    logger.info(f"Inserted batch of {len(batch)} courses | تم إدراج دفعة من {len(batch)} مقرر")
                except Exception as e:
                    logger.error(f"Error inserting courses batch: {e}")
                    self.stats['errors'] += 1
        
        # Batch update courses | تحديث المقررات على دفعات
        if courses_to_update:
            for course_update in courses_to_update:
                try:
                    self.supabase.table('courses').update(course_update).eq('id', course_update['id']).execute()
                    self.stats['courses_updated'] += 1
                except Exception as e:
                    logger.error(f"Error updating course {course_update['code']}: {e}")
                    self.stats['errors'] += 1
        
        # Update course IDs map | تحديث خريطة معرفات المقررات
        updated_response = self.supabase.table('courses').select('code, id').execute()
        self.course_id_map = {c['code']: c['id'] for c in updated_response.data if updated_response.data}
    
    def import_relationships(self) -> None:
        """Import relationships (course_majors, etc.) | استيراد العلاقات"""
        if not hasattr(self, 'course_id_map') or not hasattr(self, 'major_id_map'):
            logger.error("Course or major ID maps not available | خرائط معرفات المقررات أو التخصصات غير متاحة")
            return
        
        logger.info("Importing relationships | استيراد العلاقات")
        
        if self.config.dry_run:
            logger.info("DRY RUN: Would import relationships | تشغيل تجريبي: سيتم استيراد العلاقات")
            return
        
        # Import course_majors relationships | استيراد علاقات course_majors
        course_majors_to_insert = []
        
        for course_code, course_data in self.courses.items():
            if course_code not in self.course_id_map:
                continue
            
            course_id = self.course_id_map[course_code]
            
            for major_name in course_data.belongs_to_majors:
                if major_name not in self.major_id_map:
                    continue
                
                major_id = self.major_id_map[major_name]
                
                course_majors_to_insert.append({
                    'course_id': course_id,
                    'major_id': major_id,
                    'is_required': True
                })
        
        # Batch insert course_majors | إدراج course_majors على دفعات
        if course_majors_to_insert:
            # Remove duplicates | إزالة التكرارات
            seen = set()
            unique_relations = []
            for rel in course_majors_to_insert:
                key = (rel['course_id'], rel['major_id'])
                if key not in seen:
                    seen.add(key)
                    unique_relations.append(rel)
            
            # Clear existing relationships first | مسح العلاقات الموجودة أولاً
            # Get all course IDs to delete
            course_ids = list(self.course_id_map.values())
            for i in range(0, len(course_ids), self.config.batch_size):
                batch_ids = course_ids[i:i + self.config.batch_size]
                try:
                    self.supabase.table('course_majors').delete().in_('course_id', batch_ids).execute()
                except Exception as e:
                    logger.warning(f"Error clearing existing relationships: {e}")
            
            # Insert new relationships | إدراج العلاقات الجديدة
            for i in range(0, len(unique_relations), self.config.batch_size):
                batch = unique_relations[i:i + self.config.batch_size]
                try:
                    result = self.supabase.table('course_majors').insert(batch).execute()
                    self.stats['relationships_created'] += len(batch)
                    logger.info(f"Inserted batch of {len(batch)} course_major relationships | تم إدراج دفعة من {len(batch)} علاقة")
                except Exception as e:
                    logger.error(f"Error inserting course_majors batch: {e}")
                    self.stats['errors'] += 1
    
    def run(self) -> Dict[str, int]:
        """
        Run the import process | تشغيل عملية الاستيراد
        
        Returns:
            Dictionary with import statistics | قاموس بإحصائيات الاستيراد
        """
        logger.info("=" * 80)
        logger.info("Starting Neo4j records import | بدء استيراد سجلات Neo4j")
        logger.info("=" * 80)
        
        try:
            # Step 1: Parse JSON file | الخطوة 1: تحليل ملف JSON
            logger.info("Step 1: Parsing JSON file | الخطوة 1: تحليل ملف JSON")
            self.parse_json_file(self.config.json_file_path)
            
            # Step 2: Import majors | الخطوة 2: استيراد التخصصات
            logger.info("Step 2: Importing majors | الخطوة 2: استيراد التخصصات")
            self.import_majors()
            
            # Step 3: Import courses | الخطوة 3: استيراد المقررات
            logger.info("Step 3: Importing courses | الخطوة 3: استيراد المقررات")
            self.import_courses()
            
            # Step 4: Import relationships | الخطوة 4: استيراد العلاقات
            logger.info("Step 4: Importing relationships | الخطوة 4: استيراد العلاقات")
            self.import_relationships()
            
            # Print summary | طباعة الملخص
            logger.info("=" * 80)
            logger.info("Import completed | اكتمل الاستيراد")
            logger.info("=" * 80)
            logger.info(f"Records processed: {self.stats['records_processed']}")
            logger.info(f"Courses found: {self.stats['courses_found']}")
            logger.info(f"Courses inserted: {self.stats['courses_inserted']}")
            logger.info(f"Courses updated: {self.stats['courses_updated']}")
            logger.info(f"Majors found: {self.stats['majors_found']}")
            logger.info(f"Majors inserted: {self.stats['majors_inserted']}")
            logger.info(f"Relationships created: {self.stats['relationships_created']}")
            logger.info(f"Errors: {self.stats['errors']}")
            logger.info(f"Warnings: {self.stats['warnings']}")
            
        except Exception as e:
            logger.error(f"Fatal error during import: {e} | خطأ فادح أثناء الاستيراد: {e}")
            self.stats['errors'] += 1
            raise
        
        return self.stats


# =============================================================================
# MAIN ENTRY POINT | نقطة الدخول الرئيسية
# =============================================================================

def main():
    """Main entry point | نقطة الدخول الرئيسية"""
    import argparse
    
    parser = argparse.ArgumentParser(
        description='IntelliPath Neo4j Records Importer | مستورد سجلات Neo4j'
    )
    parser.add_argument(
        'json_file',
        help='Path to Neo4j JSON export file | مسار ملف تصدير JSON من Neo4j'
    )
    parser.add_argument(
        '--dry-run',
        action='store_true',
        help='Dry run mode (no database changes) | وضع التجربة (بدون تغييرات في قاعدة البيانات)'
    )
    parser.add_argument(
        '--batch-size',
        type=int,
        default=50,
        help='Batch size for inserts (default: 50) | حجم الدفعة للإدراج (افتراضي: 50)'
    )
    parser.add_argument(
        '--no-update',
        action='store_true',
        help='Do not update existing courses | عدم تحديث المقررات الموجودة'
    )
    
    args = parser.parse_args()
    
    # Get credentials | الحصول على بيانات الاعتماد
    # Try multiple environment variable names | تجربة أسماء متغيرات بيئة متعددة
    supabase_url = (
        os.getenv('SUPABASE_URL') or 
        os.getenv('VITE_SUPABASE_URL') or
        os.getenv('NEXT_PUBLIC_SUPABASE_URL') or
        os.getenv('REACT_APP_SUPABASE_URL')
    )
    
    supabase_key = (
        os.getenv('SUPABASE_SERVICE_ROLE_KEY') or 
        os.getenv('SUPABASE_ANON_KEY') or
        os.getenv('VITE_SUPABASE_ANON_KEY') or
        os.getenv('VITE_SUPABASE_PUBLISHABLE_KEY') or  # Also accept PUBLISHABLE_KEY
        os.getenv('NEXT_PUBLIC_SUPABASE_ANON_KEY') or
        os.getenv('REACT_APP_SUPABASE_ANON_KEY')
    )
    
    # Show available environment variables for debugging | عرض متغيرات البيئة المتاحة للتصحيح
    all_env_vars = {k: v for k, v in os.environ.items() if 'SUPABASE' in k.upper()}
    if all_env_vars:
        logger.info("Available SUPABASE environment variables | متغيرات بيئة SUPABASE المتاحة:")
        for k, v in all_env_vars.items():
            # Mask the key value for security | إخفاء قيمة المفتاح للأمان
            masked_value = v[:10] + '...' if len(v) > 10 else v
            logger.info(f"  {k} = {masked_value}")
    
    # Validate credentials | التحقق من بيانات الاعتماد
    missing = []
    if not supabase_url:
        missing.append('SUPABASE_URL or VITE_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL')
    if not supabase_key:
        missing.append('SUPABASE_SERVICE_ROLE_KEY or SUPABASE_ANON_KEY or VITE_SUPABASE_ANON_KEY or VITE_SUPABASE_PUBLISHABLE_KEY')
    
    if missing:
        logger.error(f"Missing environment variables: {', '.join(missing)}")
        logger.error(f"متغيرات البيئة المفقودة: {', '.join(missing)}")
        logger.error("Please check your .env file | يرجى التحقق من ملف .env")
        sys.exit(1)
    
    logger.info("✓ Environment variables loaded successfully | تم تحميل متغيرات البيئة بنجاح")
    
    # Validate file exists | التحقق من وجود الملف
    if not os.path.exists(args.json_file):
        logger.error(f"File not found: {args.json_file} | الملف غير موجود: {args.json_file}")
        sys.exit(1)
    
    # Create configuration | إنشاء الإعدادات
    config = ImportConfig(
        supabase_url=supabase_url,
        supabase_key=supabase_key,
        json_file_path=args.json_file,
        batch_size=args.batch_size,
        dry_run=args.dry_run,
        update_existing=not args.no_update
    )
    
    # Run import | تشغيل الاستيراد
    importer = Neo4jRecordsImporter(config)
    stats = importer.run()
    
    sys.exit(1 if stats['errors'] > 0 else 0)


if __name__ == '__main__':
    main()
