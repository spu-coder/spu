#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
=============================================================================
IntelliPath - Neo4j Local Export Script
المرشد الأكاديمي الذكي - سكريبت تصدير Neo4j محلي
=============================================================================
This script exports all data from local Neo4j database to JSON files
for offline/local use without needing Docker running constantly.
هذا السكريبت يصدر جميع البيانات من قاعدة Neo4j المحلية إلى ملفات JSON
لاستخدامها محلياً بدون الحاجة لتشغيل Docker دائماً.
=============================================================================
Version: 1.0.0 | الإصدار: 1.0.0
Last Updated: 2026-01-08 | آخر تحديث: 2026-01-08
=============================================================================
"""

import os
import sys
import json
import logging
from typing import Dict, List, Any, Optional
from datetime import datetime
from pathlib import Path

# Third-party imports | المكتبات الخارجية
try:
    from neo4j import GraphDatabase, Driver
except ImportError as e:
    print(f"Missing required package: {e}")
    print("Install with: pip install neo4j")
    sys.exit(1)

# =============================================================================
# LOGGING CONFIGURATION | إعداد التسجيل
# =============================================================================

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(sys.stdout),
        logging.FileHandler('neo4j_export.log', encoding='utf-8')
    ]
)
logger = logging.getLogger(__name__)


# =============================================================================
# NEO4J EXPORT CLASS | فئة تصدير Neo4j
# =============================================================================

class Neo4jLocalExporter:
    """
    Main class for exporting Neo4j data to local JSON files
    الفئة الرئيسية لتصدير بيانات Neo4j إلى ملفات JSON محلية
    """
    
    def __init__(self, neo4j_uri: str, neo4j_user: str, neo4j_password: str, output_dir: str):
        """
        Initialize the exporter | تهيئة المُصدر
        
        Args:
            neo4j_uri: Neo4j connection URI | URI اتصال Neo4j
            neo4j_user: Neo4j username | اسم مستخدم Neo4j
            neo4j_password: Neo4j password | كلمة مرور Neo4j
            output_dir: Output directory for JSON files | مجلد الإخراج لملفات JSON
        """
        self.neo4j_uri = neo4j_uri
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        
        # Initialize Neo4j driver | تهيئة برنامج تشغيل Neo4j
        self.neo4j_driver: Driver = GraphDatabase.driver(
            neo4j_uri,
            auth=(neo4j_user, neo4j_password)
        )
        
        logger.info(f"Neo4j exporter initialized | تم تهيئة مُصدر Neo4j")
        logger.info(f"Output directory: {self.output_dir} | مجلد الإخراج: {self.output_dir}")
    
    def close(self):
        """Close connections | إغلاق الاتصالات"""
        if self.neo4j_driver:
            self.neo4j_driver.close()
            logger.info("Neo4j connection closed | تم إغلاق اتصال Neo4j")
    
    def verify_connection(self) -> bool:
        """
        Verify Neo4j connection | التحقق من اتصال Neo4j
        
        Returns:
            True if connected | True إذا متصل
        """
        try:
            with self.neo4j_driver.session() as session:
                result = session.run("RETURN 1 AS test")
                record = result.single()
                if record and record['test'] == 1:
                    logger.info("✓ Neo4j connection verified | تم التحقق من اتصال Neo4j")
                    return True
        except Exception as e:
            logger.error(f"✗ Neo4j connection failed: {e} | فشل اتصال Neo4j: {e}")
        return False
    
    def export_all_courses(self) -> Dict[str, Any]:
        """Export all courses | تصدير جميع المقررات"""
        logger.info("Exporting courses | تصدير المقررات")
        
        query = """
        MATCH (c:Course)
        OPTIONAL MATCH (c)-[:BELONGS_TO]->(m:Major)
        OPTIONAL MATCH (c)-[:TEACHES_SKILL]->(s:Skill)
        OPTIONAL MATCH (c)-[:COVERS_TOPIC]->(t:Topic)
        OPTIONAL MATCH (c)-[:TEACHES_TOOL]->(tool:Tool)
        OPTIONAL MATCH (c)-[:LEADS_TO_CAREER]->(cp:CareerPath)
        WITH c, 
             collect(DISTINCT m.name) as majors,
             collect(DISTINCT s.name) as skills,
             collect(DISTINCT t.name) as topics,
             collect(DISTINCT tool.name) as tools,
             collect(DISTINCT cp.name) as careers
        RETURN c, majors, skills, topics, tools, careers
        ORDER BY c.code
        """
        
        courses = []
        with self.neo4j_driver.session() as session:
            result = session.run(query)
            for record in result:
                course_props = dict(record['c'])
                course_data = {
                    **course_props,
                    'majors': record['majors'],
                    'skills': record['skills'],
                    'topics': record['topics'],
                    'tools': record['tools'],
                    'careers': record['careers']
                }
                courses.append(course_data)
        
        logger.info(f"Exported {len(courses)} courses | تم تصدير {len(courses)} مقرر")
        return {'courses': courses, 'count': len(courses)}
    
    def export_all_prerequisites(self) -> Dict[str, Any]:
        """Export all prerequisites | تصدير جميع المتطلبات السابقة"""
        logger.info("Exporting prerequisites | تصدير المتطلبات السابقة")
        
        query = """
        MATCH (c:Course)-[r:REQUIRES|IS_PREREQUISITE_FOR]->(p:Course)
        RETURN {
            from_code: c.code,
            to_code: p.code,
            type: type(r),
            properties: properties(r)
        } as rel
        ORDER BY c.code, p.code
        """
        
        prerequisites = []
        with self.neo4j_driver.session() as session:
            result = session.run(query)
            for record in result:
                prerequisites.append(record['rel'])
        
        logger.info(f"Exported {len(prerequisites)} prerequisites | تم تصدير {len(prerequisites)} متطلب سابق")
        return {'prerequisites': prerequisites, 'count': len(prerequisites)}
    
    def export_all_relationships(self) -> Dict[str, Any]:
        """Export ALL relationships (not just prerequisites) | تصدير جميع العلاقات"""
        logger.info("Exporting all relationships | تصدير جميع العلاقات")
        
        query = """
        MATCH (a)-[r]->(b)
        WHERE 
            a:Course OR a:Major OR a:Skill OR a:Topic OR a:Tool OR a:CareerPath OR
            b:Course OR b:Major OR b:Skill OR b:Topic OR b:Tool OR b:CareerPath
        RETURN {
            from_label: labels(a)[0],
            from_code: coalesce(a.code, a.name, toString(id(a))),
            from_name: coalesce(a.name, a.name_ar, a.name_en, toString(id(a))),
            to_label: labels(b)[0],
            to_code: coalesce(b.code, b.name, toString(id(b))),
            to_name: coalesce(b.name, b.name_ar, b.name_en, toString(id(b))),
            relationship_type: type(r),
            properties: properties(r)
        } as rel
        ORDER BY type(r), coalesce(a.code, a.name), coalesce(b.code, b.name)
        """
        
        all_relationships = []
        with self.neo4j_driver.session() as session:
            result = session.run(query)
            for record in result:
                all_relationships.append(record['rel'])
        
        logger.info(f"Exported {len(all_relationships)} total relationships | تم تصدير {len(all_relationships)} علاقة إجمالية")
        
        # Group by relationship type
        by_type = {}
        for rel in all_relationships:
            rel_type = rel['relationship_type']
            if rel_type not in by_type:
                by_type[rel_type] = []
            by_type[rel_type].append(rel)
        
        for rel_type, rels in by_type.items():
            logger.info(f"  - {rel_type}: {len(rels)} relationships")
        
        return {'relationships': all_relationships, 'by_type': by_type, 'count': len(all_relationships)}
    
    def export_all_majors(self) -> Dict[str, Any]:
        """Export all majors | تصدير جميع التخصصات"""
        logger.info("Exporting majors | تصدير التخصصات")
        
        query = """
        MATCH (m:Major)
        OPTIONAL MATCH (m)<-[:BELONGS_TO]-(c:Course)
        WITH m, collect(DISTINCT c.code) as courses
        RETURN {
            name: m.name,
            name_en: m.name_en,
            description: m.description,
            total_credits: m.total_credits,
            duration_years: m.duration_years,
            courses: courses
        } as major
        ORDER BY m.name
        """
        
        majors = []
        with self.neo4j_driver.session() as session:
            result = session.run(query)
            for record in result:
                majors.append(record['major'])
        
        logger.info(f"Exported {len(majors)} majors | تم تصدير {len(majors)} تخصص")
        return {'majors': majors, 'count': len(majors)}
    
    def export_all_skills(self) -> Dict[str, Any]:
        """Export all skills | تصدير جميع المهارات"""
        logger.info("Exporting skills | تصدير المهارات")
        
        query = """
        MATCH (s:Skill)
        RETURN {
            name: s.name,
            name_en: s.name_en,
            name_ar: s.name_ar,
            type: s.type,
            category: s.category,
            description: s.description
        } as skill
        ORDER BY s.name
        """
        
        skills = []
        with self.neo4j_driver.session() as session:
            result = session.run(query)
            for record in result:
                skills.append(record['skill'])
        
        logger.info(f"Exported {len(skills)} skills | تم تصدير {len(skills)} مهارة")
        return {'skills': skills, 'count': len(skills)}
    
    def export_all_topics(self) -> Dict[str, Any]:
        """Export all topics | تصدير جميع المواضيع"""
        logger.info("Exporting topics | تصدير المواضيع")
        
        query = """
        MATCH (t:Topic)
        RETURN {
            name: t.name,
            name_en: t.name_en,
            name_ar: t.name_ar,
            description: t.description
        } as topic
        ORDER BY t.name
        """
        
        topics = []
        with self.neo4j_driver.session() as session:
            result = session.run(query)
            for record in result:
                topics.append(record['topic'])
        
        logger.info(f"Exported {len(topics)} topics | تم تصدير {len(topics)} موضوع")
        return {'topics': topics, 'count': len(topics)}
    
    def export_all_tools(self) -> Dict[str, Any]:
        """Export all tools | تصدير جميع الأدوات"""
        logger.info("Exporting tools | تصدير الأدوات")
        
        query = """
        MATCH (tool:Tool)
        RETURN {
            name: tool.name,
            name_en: tool.name_en,
            name_ar: tool.name_ar,
            category: tool.category,
            description: tool.description
        } as tool
        ORDER BY tool.name
        """
        
        tools = []
        with self.neo4j_driver.session() as session:
            result = session.run(query)
            for record in result:
                tools.append(record['tool'])
        
        logger.info(f"Exported {len(tools)} tools | تم تصدير {len(tools)} أداة")
        return {'tools': tools, 'count': len(tools)}
    
    def export_all_career_paths(self) -> Dict[str, Any]:
        """Export all career paths | تصدير جميع المسارات المهنية"""
        logger.info("Exporting career paths | تصدير المسارات المهنية")
        
        query = """
        MATCH (cp:CareerPath)
        RETURN {
            name: cp.name,
            name_en: cp.name_en,
            name_ar: cp.name_ar,
            description: cp.description,
            description_ar: cp.description_ar,
            demand: cp.demand,
            salary_min: cp.salary_min,
            salary_max: cp.salary_max
        } as career
        ORDER BY cp.name
        """
        
        careers = []
        with self.neo4j_driver.session() as session:
            result = session.run(query)
            for record in result:
                careers.append(record['career'])
        
        logger.info(f"Exported {len(careers)} career paths | تم تصدير {len(careers)} مسار مهني")
        return {'career_paths': careers, 'count': len(careers)}
    
    def export_full_graph(self) -> Dict[str, Any]:
        """Export complete knowledge graph | تصدير الرسم البياني الكامل"""
        logger.info("Exporting full knowledge graph | تصدير الرسم البياني الكامل")
        
        # Export all data
        courses_data = self.export_all_courses()
        prerequisites_data = self.export_all_prerequisites()
        all_relationships_data = self.export_all_relationships()
        majors_data = self.export_all_majors()
        skills_data = self.export_all_skills()
        topics_data = self.export_all_topics()
        tools_data = self.export_all_tools()
        careers_data = self.export_all_career_paths()
        
        # Count relationships by type
        relationship_counts = {}
        for rel_type, rels in all_relationships_data['by_type'].items():
            relationship_counts[rel_type] = len(rels)
        
        total_nodes = (
            courses_data['count'] + majors_data['count'] + 
            skills_data['count'] + topics_data['count'] + 
            tools_data['count'] + careers_data['count']
        )
        
        # Build complete graph structure
        full_graph = {
            'export_timestamp': datetime.now().isoformat(),
            'database_info': {
                'node_labels': {
                    'Course': str(courses_data['count']),
                    'Major': str(majors_data['count']),
                    'Skill': str(skills_data['count']),
                    'Topic': str(topics_data['count']),
                    'Tool': str(tools_data['count']),
                    'CareerPath': str(careers_data['count'])
                },
                'relationship_types': relationship_counts,
                'total_nodes': str(total_nodes),
                'total_relationships': str(all_relationships_data['count'])
            },
            'statistics': {
                'total_nodes': total_nodes,
                'total_relationships': all_relationships_data['count'],
                'node_labels_count': 6,
                'relationship_types_count': len(relationship_counts)
            },
            'courses': courses_data['courses'],
            'prerequisites': prerequisites_data['prerequisites'],
            'all_relationships': all_relationships_data['relationships'],
            'relationships_by_type': all_relationships_data['by_type'],
            'majors': majors_data['majors'],
            'skills': skills_data['skills'],
            'topics': topics_data['topics'],
            'tools': tools_data['tools'],
            'career_paths': careers_data['career_paths']
        }
        
        return full_graph
    
    def save_json_file(self, filename: str, data: Any) -> str:
        """
        Save data to JSON file | حفظ البيانات في ملف JSON
        
        Args:
            filename: Output filename | اسم ملف الإخراج
            data: Data to save | البيانات للحفظ
            
        Returns:
            Path to saved file | مسار الملف المحفوظ
        """
        file_path = self.output_dir / filename
        with open(file_path, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2, default=str)
        
        file_size = file_path.stat().st_size / 1024 / 1024  # MB
        logger.info(f"Saved: {file_path} ({file_size:.2f} MB) | تم الحفظ: {file_path} ({file_size:.2f} ميجابايت)")
        return str(file_path)
    
    def run(self) -> Dict[str, Any]:
        """
        Run the complete export process | تشغيل عملية التصدير الكاملة
        
        Returns:
            Export statistics | إحصائيات التصدير
        """
        start_time = datetime.now()
        logger.info("=" * 80)
        logger.info("Starting Neo4j local export | بدء تصدير Neo4j محلي")
        logger.info("=" * 80)
        
        try:
            # Verify connection | التحقق من الاتصال
            if not self.verify_connection():
                raise Exception("Cannot connect to Neo4j | لا يمكن الاتصال بـ Neo4j")
            
            # Export all data | تصدير جميع البيانات
            full_graph = self.export_full_graph()
            
            # Save to JSON files | حفظ في ملفات JSON
            knowledge_graph_path = self.save_json_file('knowledge_graph.json', full_graph)
            
            # Also save individual files for easier access | حفظ ملفات منفصلة أيضاً
            self.save_json_file('courses.json', full_graph['courses'])
            self.save_json_file('prerequisites.json', full_graph['prerequisites'])
            self.save_json_file('all_relationships.json', full_graph['all_relationships'])
            self.save_json_file('majors.json', full_graph['majors'])
            self.save_json_file('skills.json', full_graph['skills'])
            self.save_json_file('topics.json', full_graph['topics'])
            self.save_json_file('tools.json', full_graph['tools'])
            self.save_json_file('career_paths.json', full_graph['career_paths'])
            
            # Create summary | إنشاء ملخص
            summary = {
                'export_timestamp': full_graph['export_timestamp'],
                'output_directory': str(self.output_dir),
                'files_created': [
                    'knowledge_graph.json',
                    'courses.json',
                    'prerequisites.json',
                    'all_relationships.json',
                    'majors.json',
                    'skills.json',
                    'topics.json',
                    'tools.json',
                    'career_paths.json'
                ],
                'statistics': full_graph['statistics']
            }
            
            summary_path = self.save_json_file('export_summary.json', summary)
            
        except Exception as e:
            logger.error(f"Export failed: {e} | فشل التصدير: {e}")
            raise
        finally:
            self.close()
        
        # Print summary | طباعة الملخص
        elapsed = (datetime.now() - start_time).total_seconds()
        logger.info("=" * 80)
        logger.info("EXPORT COMPLETE | اكتمل التصدير")
        logger.info(f"Time elapsed: {elapsed:.2f}s | الوقت المنقضي: {elapsed:.2f} ثانية")
        logger.info(f"Output directory: {self.output_dir} | مجلد الإخراج: {self.output_dir}")
        logger.info(f"Statistics: {full_graph['statistics']}")
        logger.info("=" * 80)
        
        return {
            'success': True,
            'output_directory': str(self.output_dir),
            'statistics': full_graph['statistics'],
            'elapsed_seconds': elapsed
        }


# =============================================================================
# MAIN ENTRY POINT | نقطة الدخول الرئيسية
# =============================================================================

def main():
    """Main entry point | نقطة الدخول الرئيسية"""
    import argparse
    
    parser = argparse.ArgumentParser(
        description='IntelliPath Neo4j Local Exporter | مُصدر Neo4j محلي'
    )
    parser.add_argument(
        '--uri',
        default='bolt://localhost:7687',
        help='Neo4j connection URI (default: bolt://localhost:7687) | URI اتصال Neo4j'
    )
    parser.add_argument(
        '--user',
        default='neo4j',
        help='Neo4j username (default: neo4j) | اسم مستخدم Neo4j'
    )
    parser.add_argument(
        '--password',
        required=True,
        help='Neo4j password | كلمة مرور Neo4j'
    )
    parser.add_argument(
        '--output',
        default='public/data',
        help='Output directory (default: public/data) | مجلد الإخراج'
    )
    
    args = parser.parse_args()
    
    # Get project root (assuming script is in scripts/python/)
    project_root = Path(__file__).parent.parent.parent
    output_dir = project_root / args.output
    
    # Create exporter | إنشاء المُصدر
    exporter = Neo4jLocalExporter(
        neo4j_uri=args.uri,
        neo4j_user=args.user,
        neo4j_password=args.password,
        output_dir=str(output_dir)
    )
    
    # Run export | تشغيل التصدير
    result = exporter.run()
    
    if result['success']:
        logger.info("✓ Export completed successfully | تم التصدير بنجاح")
        sys.exit(0)
    else:
        logger.error("✗ Export failed | فشل التصدير")
        sys.exit(1)


if __name__ == '__main__':
    main()
