/**
 * Script لتحديث إحصائيات جميع المقررات من السجلات الأكاديمية
 * 
 * هذا الـ Script يحسب إحصائيات دقيقة لجميع المقررات من أكثر من 140,000 سجل أكاديمي
 * ويخزنها في جدول course_statistics للاستخدام لاحقاً
 * 
 * الاستخدام:
 *   npx tsx scripts/refresh-course-statistics.ts
 */

import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

// تحميل متغيرات البيئة
dotenv.config({ path: path.join(__dirname, '../.env.local') });

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ خطأ: يجب توفير VITE_SUPABASE_URL و SUPABASE_SERVICE_ROLE_KEY في ملف .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function refreshAllCourseStatistics() {
  console.log('🚀 بدء تحديث إحصائيات جميع المقررات...\n');

  try {
    // التحقق من عدد السجلات الأكاديمية
    const { count: totalRecords, error: countError } = await supabase
      .from('student_academic_records')
      .select('*', { count: 'exact', head: true })
      .neq('course_code', '__SUMMARY__')
      .not('course_code', 'is', null);

    if (countError) {
      console.error('❌ خطأ في جلب عدد السجلات:', countError);
      return;
    }

    console.log(`📊 إجمالي السجلات الأكاديمية: ${totalRecords?.toLocaleString('ar-SA') || 0} سجل\n`);

    // التحقق من عدد المقررات الفريدة
    const { data: uniqueCourses, error: coursesError } = await supabase
      .from('student_academic_records')
      .select('course_code')
      .neq('course_code', '__SUMMARY__')
      .not('course_code', 'is', null);

    if (coursesError) {
      console.error('❌ خطأ في جلب المقررات:', coursesError);
      return;
    }

    const uniqueCourseCodes = new Set(
      (uniqueCourses || [])
        .map(c => c.course_code?.trim().toUpperCase())
        .filter(c => c && c !== '__SUMMARY__')
    );

    console.log(`📚 عدد المقررات الفريدة: ${uniqueCourseCodes.size.toLocaleString('ar-SA')} مقرر\n`);

    // استدعاء function لتحديث جميع الإحصائيات
    console.log('⏳ جاري حساب الإحصائيات... (قد يستغرق هذا بعض الوقت)\n');

    const startTime = Date.now();
    
    const { data, error } = await supabase.rpc('refresh_all_course_statistics');

    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);

    if (error) {
      console.error('❌ خطأ في تحديث الإحصائيات:', error);
      return;
    }

    if (!data || data.length === 0) {
      console.log('⚠️  لم يتم تحديث أي إحصائيات');
      return;
    }

    console.log(`✅ تم تحديث إحصائيات ${data.length.toLocaleString('ar-SA')} مقرر بنجاح!\n`);
    console.log(`⏱️  الوقت المستغرق: ${duration} ثانية\n`);

    // عرض ملخص الإحصائيات
    const totalEnrollments = data.reduce((sum: number, stat: any) => sum + (stat.total_enrollments || 0), 0);
    const totalPassed = data.reduce((sum: number, stat: any) => sum + (stat.pass_count || 0), 0);
    const totalFailed = data.reduce((sum: number, stat: any) => sum + (stat.fail_count || 0), 0);
    const totalWithdrawn = data.reduce((sum: number, stat: any) => sum + (stat.withdraw_count || 0), 0);
    const totalConditional = data.reduce((sum: number, stat: any) => sum + (stat.conditional_count || 0), 0);

    console.log('📈 ملخص الإحصائيات:\n');
    console.log(`   • إجمالي التسجيلات: ${totalEnrollments.toLocaleString('ar-SA')}`);
    console.log(`   • عدد الناجحين: ${totalPassed.toLocaleString('ar-SA')}`);
    console.log(`   • عدد الراسبين: ${totalFailed.toLocaleString('ar-SA')}`);
    console.log(`   • عدد المنسحبين: ${totalWithdrawn.toLocaleString('ar-SA')}`);
    console.log(`   • عدد النجاح المشروط: ${totalConditional.toLocaleString('ar-SA')}\n`);

    // عرض أفضل 10 مقررات من حيث عدد التسجيلات
    const topCourses = [...data]
      .sort((a: any, b: any) => (b.total_enrollments || 0) - (a.total_enrollments || 0))
      .slice(0, 10);

    console.log('🏆 أفضل 10 مقررات من حيث عدد التسجيلات:\n');
    topCourses.forEach((course: any, index: number) => {
      const passRate = course.pass_rate ? `${course.pass_rate.toFixed(1)}%` : 'N/A';
      const avgGrade = course.average_grade ? course.average_grade.toFixed(2) : 'N/A';
      console.log(`   ${index + 1}. ${course.course_code} - ${course.total_enrollments?.toLocaleString('ar-SA')} تسجيل (نسبة النجاح: ${passRate}, متوسط: ${avgGrade})`);
    });

    console.log('\n✅ اكتمل التحديث بنجاح!');

  } catch (err) {
    console.error('❌ خطأ غير متوقع:', err);
    process.exit(1);
  }
}

// تشغيل الـ Script
refreshAllCourseStatistics()
  .then(() => {
    console.log('\n✨ تم الانتهاء من العملية');
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ خطأ فادح:', err);
    process.exit(1);
  });
