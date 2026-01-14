-- =============================================================================
-- Migration: تحسين حساب إحصائيات المقررات بدقة عالية
-- التاريخ: 2025-01-22
-- الوصف: حساب دقيق لإحصائيات المقررات من جميع السجلات الأكاديمية (140,000+ سجل)
-- =============================================================================

-- =============================================================================
-- 1. FUNCTION محسّنة لحساب إحصائيات مقرر واحد بدقة عالية
-- =============================================================================

CREATE OR REPLACE FUNCTION calculate_course_statistics_precise(p_course_code TEXT)
RETURNS TABLE(
    course_code TEXT,
    course_name TEXT,
    total_enrollments BIGINT,
    pass_count BIGINT,
    fail_count BIGINT,
    withdraw_count BIGINT,
    conditional_count BIGINT,
    average_grade NUMERIC(5,2),
    pass_rate NUMERIC(5,2),
    fail_rate NUMERIC(5,2),
    difficulty_rating NUMERIC(3,2)
) AS $$
DECLARE
    v_stats RECORD;
    v_course_name TEXT;
    v_total_enrollments BIGINT := 0;
    v_pass_count BIGINT := 0;
    v_fail_count BIGINT := 0;
    v_withdraw_count BIGINT := 0;
    v_conditional_count BIGINT := 0;
    v_average_grade NUMERIC(5,2) := NULL;
    v_pass_rate NUMERIC(5,2) := 0;
    v_fail_rate NUMERIC(5,2) := 0;
    v_difficulty_rating NUMERIC(3,2) := NULL;
    v_valid_grades_count BIGINT := 0;
BEGIN
    -- تنظيف رمز المقرر
    p_course_code := UPPER(TRIM(p_course_code));
    
    IF p_course_code IS NULL OR p_course_code = '' OR p_course_code = '__SUMMARY__' THEN
        RETURN;
    END IF;

    -- الحصول على اسم المقرر
    SELECT DISTINCT course_name INTO v_course_name
    FROM public.student_academic_records
    WHERE course_code = p_course_code
      AND course_name IS NOT NULL
      AND TRIM(course_name) != ''
    LIMIT 1;

    -- إذا لم يوجد اسم، استخدم رمز المقرر
    v_course_name := COALESCE(NULLIF(TRIM(v_course_name), ''), p_course_code);

    -- حساب الإحصائيات الأساسية بدقة عالية
    SELECT 
        COUNT(*) as total,
        -- عدد الناجحين: علامة >= 60 أو درجة حرفية تدل على النجاح
        COUNT(*) FILTER (
            WHERE (
                (final_grade IS NOT NULL AND final_grade >= 60)
                OR (letter_grade IS NOT NULL AND UPPER(TRIM(letter_grade)) IN ('A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'E', 'P'))
                OR (letter_grade IS NOT NULL AND letter_grade ILIKE '%ناجح%')
            )
            AND NOT (
                UPPER(TRIM(letter_grade)) = 'W'
                OR letter_grade LIKE 'W%'
                OR letter_grade ILIKE '%انسحاب%'
                OR letter_grade ILIKE '%منسحب%'
            )
        ) as passed,
        -- عدد الراسبين: علامة < 60 أو درجة حرفية تدل على الرسوب
        COUNT(*) FILTER (
            WHERE (
                (final_grade IS NOT NULL AND final_grade < 60 AND final_grade >= 0)
                OR (letter_grade IS NOT NULL AND UPPER(TRIM(letter_grade)) IN ('F', 'Z'))
                OR (letter_grade IS NOT NULL AND letter_grade ILIKE '%راسب%')
            )
            AND NOT (
                UPPER(TRIM(letter_grade)) = 'W'
                OR letter_grade LIKE 'W%'
                OR letter_grade ILIKE '%انسحاب%'
                OR letter_grade ILIKE '%منسحب%'
            )
        ) as failed,
        -- عدد المنسحبين
        COUNT(*) FILTER (
            WHERE (
                UPPER(TRIM(letter_grade)) = 'W'
                OR letter_grade LIKE 'W%'
                OR letter_grade ILIKE '%انسحاب%'
                OR letter_grade ILIKE '%منسحب%'
            )
        ) as withdrawn,
        -- عدد النجاح المشروط: علامة بين 50 و 59.99
        COUNT(*) FILTER (
            WHERE (
                (final_grade IS NOT NULL AND final_grade >= 50 AND final_grade < 60)
                OR (letter_grade IS NOT NULL AND UPPER(TRIM(letter_grade)) IN ('D', 'D+', 'E'))
            )
            AND NOT (
                UPPER(TRIM(letter_grade)) = 'W'
                OR letter_grade LIKE 'W%'
                OR letter_grade ILIKE '%انسحاب%'
                OR letter_grade ILIKE '%منسحب%'
            )
        ) as conditional,
        -- متوسط العلامة (فقط للطلاب غير المنسحبين ولديهم علامة)
        AVG(final_grade) FILTER (
            WHERE final_grade IS NOT NULL
              AND NOT (
                  UPPER(TRIM(letter_grade)) = 'W'
                  OR letter_grade LIKE 'W%'
                  OR letter_grade ILIKE '%انسحاب%'
                  OR letter_grade ILIKE '%منسحب%'
              )
        ) as avg_grade,
        -- عدد السجلات التي لديها علامة صالحة (لحساب المتوسط)
        COUNT(*) FILTER (
            WHERE final_grade IS NOT NULL
              AND NOT (
                  UPPER(TRIM(letter_grade)) = 'W'
                  OR letter_grade LIKE 'W%'
                  OR letter_grade ILIKE '%انسحاب%'
                  OR letter_grade ILIKE '%منسحب%'
              )
        ) as valid_grades
    INTO v_stats
    FROM public.student_academic_records
    WHERE course_code = p_course_code
      AND course_code != '__SUMMARY__'
      AND course_code IS NOT NULL
      AND TRIM(course_code) != '';

    -- تعيين القيم
    v_total_enrollments := COALESCE(v_stats.total, 0);
    v_pass_count := COALESCE(v_stats.passed, 0);
    v_fail_count := COALESCE(v_stats.failed, 0);
    v_withdraw_count := COALESCE(v_stats.withdrawn, 0);
    v_conditional_count := COALESCE(v_stats.conditional, 0);
    v_valid_grades_count := COALESCE(v_stats.valid_grades, 0);
    
    -- حساب المتوسط بدقة
    IF v_valid_grades_count > 0 AND v_stats.avg_grade IS NOT NULL THEN
        v_average_grade := ROUND(v_stats.avg_grade::NUMERIC, 2);
    END IF;

    -- حساب نسبة النجاح والرسوب (باستثناء المنسحبين)
    IF (v_total_enrollments - v_withdraw_count) > 0 THEN
        v_pass_rate := ROUND((v_pass_count::NUMERIC / (v_total_enrollments - v_withdraw_count)::NUMERIC) * 100, 2);
        v_fail_rate := ROUND((v_fail_count::NUMERIC / (v_total_enrollments - v_withdraw_count)::NUMERIC) * 100, 2);
    END IF;

    -- حساب تقييم الصعوبة (1-5)
    -- الصعوبة تعتمد على نسبة الرسوب: كلما زادت نسبة الرسوب، زادت الصعوبة
    IF (v_total_enrollments - v_withdraw_count) > 0 THEN
        -- الصعوبة = 1 + (نسبة الرسوب / 10) مع حد أقصى 5
        v_difficulty_rating := LEAST(5.0, GREATEST(1.0, 1.0 + (v_fail_rate / 10.0)));
        v_difficulty_rating := ROUND(v_difficulty_rating, 2);
    ELSE
        v_difficulty_rating := NULL;
    END IF;

    -- إرجاع النتائج
    RETURN QUERY SELECT
        p_course_code,
        v_course_name,
        v_total_enrollments,
        v_pass_count,
        v_fail_count,
        v_withdraw_count,
        v_conditional_count,
        v_average_grade,
        v_pass_rate,
        v_fail_rate,
        v_difficulty_rating;
END;
$$ LANGUAGE plpgsql STABLE;

-- =============================================================================
-- 2. FUNCTION لتحديث إحصائيات مقرر واحد في جدول course_statistics
-- =============================================================================

CREATE OR REPLACE FUNCTION update_single_course_statistics(p_course_code TEXT)
RETURNS BOOLEAN AS $$
DECLARE
    v_stats RECORD;
BEGIN
    -- حساب الإحصائيات
    SELECT * INTO v_stats
    FROM calculate_course_statistics_precise(p_course_code);

    -- إذا لم توجد نتائج، إرجاع false
    IF v_stats.course_code IS NULL THEN
        RETURN FALSE;
    END IF;

    -- تحديث أو إدراج في جدول course_statistics
    INSERT INTO public.course_statistics (
        course_code,
        total_enrollments,
        pass_count,
        fail_count,
        withdraw_count,
        conditional_count,
        average_grade,
        pass_rate,
        difficulty_rating,
        last_calculated_at,
        updated_at
    )
    VALUES (
        v_stats.course_code,
        v_stats.total_enrollments::INTEGER,
        v_stats.pass_count::INTEGER,
        v_stats.fail_count::INTEGER,
        v_stats.withdraw_count::INTEGER,
        v_stats.conditional_count::INTEGER,
        v_stats.average_grade,
        v_stats.pass_rate,
        v_stats.difficulty_rating,
        NOW(),
        NOW()
    )
    ON CONFLICT (course_code) 
    DO UPDATE SET
        total_enrollments = EXCLUDED.total_enrollments,
        pass_count = EXCLUDED.pass_count,
        fail_count = EXCLUDED.fail_count,
        withdraw_count = EXCLUDED.withdraw_count,
        conditional_count = EXCLUDED.conditional_count,
        average_grade = EXCLUDED.average_grade,
        pass_rate = EXCLUDED.pass_rate,
        difficulty_rating = EXCLUDED.difficulty_rating,
        last_calculated_at = NOW(),
        updated_at = NOW();

    RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- 3. FUNCTION لتحديث جميع إحصائيات المقررات (لجميع المقررات)
-- =============================================================================

CREATE OR REPLACE FUNCTION refresh_all_course_statistics()
RETURNS TABLE(
    course_code TEXT,
    total_enrollments BIGINT,
    pass_count BIGINT,
    fail_count BIGINT,
    withdraw_count BIGINT,
    conditional_count BIGINT,
    average_grade NUMERIC(5,2),
    pass_rate NUMERIC(5,2),
    fail_rate NUMERIC(5,2),
    difficulty_rating NUMERIC(3,2),
    updated BOOLEAN
) AS $$
DECLARE
    v_course RECORD;
    v_stats RECORD;
    v_updated_count INTEGER := 0;
    v_total_courses INTEGER := 0;
BEGIN
    -- الحصول على قائمة بجميع المقررات الفريدة
    FOR v_course IN
        SELECT DISTINCT 
            UPPER(TRIM(course_code)) as course_code
        FROM public.student_academic_records
        WHERE course_code IS NOT NULL
          AND TRIM(course_code) != ''
          AND course_code != '__SUMMARY__'
        ORDER BY course_code
    LOOP
        v_total_courses := v_total_courses + 1;
        
        -- حساب الإحصائيات للمقرر
        SELECT * INTO v_stats
        FROM calculate_course_statistics_precise(v_course.course_code);

        -- إذا كانت هناك نتائج، قم بالتحديث
        IF v_stats.course_code IS NOT NULL THEN
            -- تحديث جدول course_statistics
            INSERT INTO public.course_statistics (
                course_code,
                total_enrollments,
                pass_count,
                fail_count,
                withdraw_count,
                conditional_count,
                average_grade,
                pass_rate,
                difficulty_rating,
                last_calculated_at,
                updated_at
            )
            VALUES (
                v_stats.course_code,
                v_stats.total_enrollments::INTEGER,
                v_stats.pass_count::INTEGER,
                v_stats.fail_count::INTEGER,
                v_stats.withdraw_count::INTEGER,
                v_stats.conditional_count::INTEGER,
                v_stats.average_grade,
                v_stats.pass_rate,
                v_stats.difficulty_rating,
                NOW(),
                NOW()
            )
            ON CONFLICT (course_code) 
            DO UPDATE SET
                total_enrollments = EXCLUDED.total_enrollments,
                pass_count = EXCLUDED.pass_count,
                fail_count = EXCLUDED.fail_count,
                withdraw_count = EXCLUDED.withdraw_count,
                conditional_count = EXCLUDED.conditional_count,
                average_grade = EXCLUDED.average_grade,
                pass_rate = EXCLUDED.pass_rate,
                difficulty_rating = EXCLUDED.difficulty_rating,
                last_calculated_at = NOW(),
                updated_at = NOW();

            v_updated_count := v_updated_count + 1;

            -- إرجاع النتائج
            RETURN QUERY SELECT
                v_stats.course_code,
                v_stats.total_enrollments,
                v_stats.pass_count,
                v_stats.fail_count,
                v_stats.withdraw_count,
                v_stats.conditional_count,
                v_stats.average_grade,
                v_stats.pass_rate,
                v_stats.fail_rate,
                v_stats.difficulty_rating,
                TRUE as updated;
        END IF;
    END LOOP;

    -- إرجاع ملخص
    RAISE NOTICE 'تم تحديث إحصائيات % مقرر من أصل % مقرر', v_updated_count, v_total_courses;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- 4. تحديث function get_course_statistics() لاستخدام البيانات المحفوظة
-- =============================================================================

CREATE OR REPLACE FUNCTION get_course_statistics()
RETURNS TABLE(
    course_code TEXT,
    course_name TEXT,
    total_enrollments BIGINT,
    pass_count BIGINT,
    fail_count BIGINT,
    withdraw_count BIGINT,
    conditional_count BIGINT,
    average_grade NUMERIC,
    pass_rate NUMERIC,
    fail_rate NUMERIC,
    difficulty_rating NUMERIC
) AS $$
BEGIN
    -- إرجاع البيانات من جدول course_statistics (البيانات المحفوظة)
    RETURN QUERY
    SELECT
        cs.course_code::TEXT,
        COALESCE(
            (SELECT DISTINCT course_name 
             FROM public.student_academic_records 
             WHERE course_code = cs.course_code 
               AND course_name IS NOT NULL 
               AND TRIM(course_name) != ''
             LIMIT 1),
            cs.course_code::TEXT
        ) as course_name,
        cs.total_enrollments::BIGINT,
        cs.pass_count::BIGINT,
        cs.fail_count::BIGINT,
        cs.withdraw_count::BIGINT,
        cs.conditional_count::BIGINT,
        cs.average_grade::NUMERIC,
        cs.pass_rate::NUMERIC,
        -- حساب fail_rate من البيانات المحفوظة
        CASE
            WHEN (cs.total_enrollments - cs.withdraw_count) > 0 THEN
                ROUND((cs.fail_count::NUMERIC / (cs.total_enrollments - cs.withdraw_count)::NUMERIC) * 100, 2)
            ELSE 0
        END as fail_rate,
        cs.difficulty_rating::NUMERIC
    FROM public.course_statistics cs
    WHERE cs.course_code IS NOT NULL
      AND cs.total_enrollments > 0
    ORDER BY cs.total_enrollments DESC;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- =============================================================================
-- 5. تحديث trigger لتحديث الإحصائيات تلقائياً عند تغيير السجلات
-- =============================================================================

CREATE OR REPLACE FUNCTION update_course_statistics_on_record_change()
RETURNS TRIGGER AS $$
DECLARE
    v_course_code TEXT;
BEGIN
    -- تحديد رمز المقرر
    IF TG_OP = 'DELETE' THEN
        v_course_code := OLD.course_code;
    ELSE
        v_course_code := NEW.course_code;
    END IF;

    -- تحديث إحصائيات المقرر
    IF v_course_code IS NOT NULL 
       AND TRIM(v_course_code) != '' 
       AND v_course_code != '__SUMMARY__' THEN
        PERFORM update_single_course_statistics(v_course_code);
    END IF;

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- حذف الـ trigger القديم إن وجد وإنشاء واحد جديد
DROP TRIGGER IF EXISTS trigger_update_course_statistics_enhanced ON public.student_academic_records;
DROP TRIGGER IF EXISTS trigger_update_course_statistics ON public.student_academic_records;

CREATE TRIGGER trigger_update_course_statistics_precise
    AFTER INSERT OR UPDATE OR DELETE ON public.student_academic_records
    FOR EACH ROW
    WHEN (
        COALESCE(NEW.course_code, OLD.course_code) IS NOT NULL 
        AND COALESCE(NEW.course_code, OLD.course_code) != '__SUMMARY__'
    )
    EXECUTE FUNCTION update_course_statistics_on_record_change();

-- =============================================================================
-- 6. إضافة فهرس لتحسين الأداء
-- =============================================================================

-- فهرس على course_code في student_academic_records (إن لم يكن موجوداً)
CREATE INDEX IF NOT EXISTS idx_student_academic_records_course_code_statistics 
ON public.student_academic_records(course_code) 
WHERE course_code IS NOT NULL AND course_code != '__SUMMARY__';

-- ملاحظة: فهرس UNIQUE على course_code موجود بالفعل كـ constraint في الجدول
-- لذلك لا حاجة لإنشاء فهرس إضافي

-- =============================================================================
-- 7. إضافة fail_rate إلى جدول course_statistics (إن لم يكن موجوداً)
-- =============================================================================

-- التحقق من وجود العمود fail_rate وإضافته إن لم يكن موجوداً
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_schema = 'public' 
          AND table_name = 'course_statistics' 
          AND column_name = 'fail_rate'
    ) THEN
        ALTER TABLE public.course_statistics 
        ADD COLUMN fail_rate NUMERIC(5,2);
    END IF;
END $$;

-- =============================================================================
-- 8. تعليقات على الـ Functions
-- =============================================================================

COMMENT ON FUNCTION calculate_course_statistics_precise(TEXT) IS 
'حساب إحصائيات مقرر واحد بدقة عالية من جميع السجلات الأكاديمية';

COMMENT ON FUNCTION update_single_course_statistics(TEXT) IS 
'تحديث إحصائيات مقرر واحد في جدول course_statistics';

COMMENT ON FUNCTION refresh_all_course_statistics() IS 
'تحديث إحصائيات جميع المقررات في جدول course_statistics - يستخدم لحساب الإحصائيات من جميع السجلات (140,000+ سجل)';

COMMENT ON FUNCTION get_course_statistics() IS 
'إرجاع إحصائيات جميع المقررات من جدول course_statistics (البيانات المحفوظة)';

-- =============================================================================
-- نهاية الـ Migration
-- =============================================================================
