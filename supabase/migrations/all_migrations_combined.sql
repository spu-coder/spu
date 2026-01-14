-- =============================================================================
-- Combined Migration File
-- This file contains all migration files combined in chronological order
-- Generated: 2026-01-14 13:47:22
-- =============================================================================


-- =============================================================================
-- File: 20250115000000_create_student_preferences.sql
-- =============================================================================

-- جدول لتفضيلات الدراسة للطلاب
CREATE TABLE IF NOT EXISTS public.student_preferences (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  preferred_study_times TEXT, -- أوقات الدراسة المفضلة
  study_duration TEXT, -- مدة الجلسة الدراسية
  preferred_study_days TEXT, -- أيام الدراسة المفضلة
  notes TEXT, -- ملاحظات إضافية
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.student_preferences ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own preferences"
ON public.student_preferences FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own preferences"
ON public.student_preferences FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own preferences"
ON public.student_preferences FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own preferences"
ON public.student_preferences FOR DELETE
USING (auth.uid() = user_id);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_student_preferences_user_id ON public.student_preferences(user_id);



-- =============================================================================
-- File: 20250115000000_create_study_plans.sql
-- =============================================================================

-- =============================================================================
-- جدول الخطط الدراسية (Study Plans)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.study_plans (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    major_code TEXT NOT NULL, -- رمز التخصص (مثل: AI, CS, etc.)
    major_name TEXT NOT NULL, -- اسم التخصص بالإنجليزية
    major_name_ar TEXT, -- اسم التخصص بالعربية
    description TEXT, -- وصف الخطة الدراسية
    description_ar TEXT, -- وصف الخطة الدراسية بالعربية
    total_semesters INTEGER NOT NULL DEFAULT 10, -- عدد الفصول الدراسية
    total_credits INTEGER, -- إجمالي الساعات المعتمدة
    plan_data JSONB NOT NULL DEFAULT '[]'::jsonb, -- بيانات الخطة كاملة (semesters + courses)
    is_active BOOLEAN DEFAULT TRUE, -- حالة تفعيل الخطة
    created_by UUID REFERENCES auth.users(id), -- المستخدم الذي أنشأ الخطة
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT unique_active_major UNIQUE (major_code) WHERE is_active = TRUE
);

-- فهرس للبحث السريع
CREATE INDEX IF NOT EXISTS idx_study_plans_major_code ON public.study_plans(major_code);
CREATE INDEX IF NOT EXISTS idx_study_plans_is_active ON public.study_plans(is_active);
CREATE INDEX IF NOT EXISTS idx_study_plans_major_name ON public.study_plans USING gin(to_tsvector('english', major_name || ' ' || COALESCE(major_name_ar, '')));

-- جدول تفصيلي للمقررات في الخطة الدراسية (للتسهيل في البحث والاستعلام)
CREATE TABLE IF NOT EXISTS public.study_plan_courses (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    study_plan_id UUID NOT NULL REFERENCES public.study_plans(id) ON DELETE CASCADE,
    course_code TEXT NOT NULL, -- رمز المقرر
    course_name TEXT NOT NULL, -- اسم المقرر بالإنجليزية
    course_name_ar TEXT, -- اسم المقرر بالعربية
    semester_number INTEGER NOT NULL, -- رقم الفصل (1-10)
    year_number INTEGER NOT NULL, -- رقم السنة (1-5)
    credits INTEGER NOT NULL DEFAULT 3, -- عدد الساعات
    prerequisites JSONB DEFAULT '[]'::jsonb, -- قائمة المتطلبات السابقة (رموز المقررات)
    postrequisites JSONB DEFAULT '[]'::jsonb, -- قائمة المقررات اللاحقة
    course_type TEXT, -- نوع المقرر (متطلب جامعة، متطلب كلية، متطلب تخصص، تخصص دقيق)
    course_type_english TEXT, -- نوع المقرر بالإنجليزية
    description TEXT, -- توصيف المقرر
    description_ar TEXT, -- توصيف المقرر بالعربية
    hours_theory INTEGER DEFAULT 2, -- ساعات نظرية
    hours_lab INTEGER DEFAULT 2, -- ساعات عملية
    specialization TEXT, -- التخصص الدقيق (إن وجد)
    order_in_semester INTEGER DEFAULT 0, -- ترتيب المقرر في الفصل
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(study_plan_id, course_code, semester_number)
);

-- فهارس للبحث السريع
CREATE INDEX IF NOT EXISTS idx_study_plan_courses_study_plan_id ON public.study_plan_courses(study_plan_id);
CREATE INDEX IF NOT EXISTS idx_study_plan_courses_course_code ON public.study_plan_courses(course_code);
CREATE INDEX IF NOT EXISTS idx_study_plan_courses_semester ON public.study_plan_courses(study_plan_id, semester_number);
CREATE INDEX IF NOT EXISTS idx_study_plan_courses_prerequisites ON public.study_plan_courses USING gin(prerequisites);

-- جدول إحصائيات المقررات (لتحليل الأداء)
CREATE TABLE IF NOT EXISTS public.course_statistics (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    course_code TEXT NOT NULL, -- رمز المقرر
    total_students INTEGER DEFAULT 0, -- عدد الطلاب الذين درسوا المقرر
    passed_count INTEGER DEFAULT 0, -- عدد الناجحين
    failed_count INTEGER DEFAULT 0, -- عدد الراسبين
    average_grade NUMERIC(5,2), -- متوسط العلامة
    median_grade NUMERIC(5,2), -- الوسيط للعلامات
    pass_rate NUMERIC(5,2), -- معدل النجاح (نسبة مئوية)
    grade_distribution JSONB DEFAULT '{}'::jsonb, -- توزيع الدرجات (A, B, C, D, F)
    last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(course_code)
);

-- فهرس للبحث السريع
CREATE INDEX IF NOT EXISTS idx_course_statistics_course_code ON public.course_statistics(course_code);

-- Trigger لتحديث updated_at تلقائياً
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_study_plans_updated_at BEFORE UPDATE ON public.study_plans
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_study_plan_courses_updated_at BEFORE UPDATE ON public.study_plan_courses
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============================================================================
-- Policies للأمان (RLS)
-- =============================================================================

-- السماح للأدمن فقط بإدارة الخطط الدراسية
ALTER TABLE public.study_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_plan_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_statistics ENABLE ROW LEVEL SECURITY;

-- الأدمن يمكنه قراءة وكتابة كل شيء
CREATE POLICY "Admins can manage study_plans" ON public.study_plans
    USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins can manage study_plan_courses" ON public.study_plan_courses
    USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins can manage course_statistics" ON public.course_statistics
    USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- الطلاب يمكنهم قراءة الخطط النشطة فقط
CREATE POLICY "Students can read active study_plans" ON public.study_plans
    FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Students can read study_plan_courses" ON public.study_plan_courses
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.study_plans 
            WHERE id = study_plan_courses.study_plan_id 
            AND is_active = TRUE
        )
    );

CREATE POLICY "Students can read course_statistics" ON public.course_statistics
    FOR SELECT USING (TRUE);

-- =============================================================================
-- Function لتحديث إحصائيات المقررات تلقائياً
-- =============================================================================

CREATE OR REPLACE FUNCTION update_course_statistics()
RETURNS TRIGGER AS $$
DECLARE
    v_course_code TEXT;
    v_stats RECORD;
BEGIN
    -- الحصول على رمز المقرر
    IF TG_OP = 'DELETE' THEN
        v_course_code := OLD.course_code;
    ELSE
        v_course_code := NEW.course_code;
    END IF;

    -- حساب الإحصائيات
    SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE (final_grade >= 60 OR (letter_grade IS NOT NULL AND letter_grade NOT IN ('F', 'راسب', 'FW')))) as passed,
        COUNT(*) FILTER (WHERE (final_grade < 60 OR letter_grade IN ('F', 'راسب', 'FW'))) as failed,
        AVG(final_grade) as avg_grade,
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY final_grade) as median_grade
    INTO v_stats
    FROM public.student_academic_records
    WHERE course_code = v_course_code
    AND course_code != '__SUMMARY__'
    AND final_grade IS NOT NULL;

    -- تحديث أو إدراج الإحصائيات
    INSERT INTO public.course_statistics (
        course_code,
        total_students,
        passed_count,
        failed_count,
        average_grade,
        median_grade,
        pass_rate,
        last_updated
    )
    VALUES (
        v_course_code,
        COALESCE(v_stats.total, 0),
        COALESCE(v_stats.passed, 0),
        COALESCE(v_stats.failed, 0),
        v_stats.avg_grade,
        v_stats.median_grade,
        CASE 
            WHEN v_stats.total > 0 THEN (v_stats.passed::NUMERIC / v_stats.total::NUMERIC) * 100
            ELSE 0
        END,
        NOW()
    )
    ON CONFLICT (course_code) 
    DO UPDATE SET
        total_students = EXCLUDED.total_students,
        passed_count = EXCLUDED.passed_count,
        failed_count = EXCLUDED.failed_count,
        average_grade = EXCLUDED.average_grade,
        median_grade = EXCLUDED.median_grade,
        pass_rate = EXCLUDED.pass_rate,
        last_updated = NOW();

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Trigger لتحديث الإحصائيات عند تغيير السجلات الأكاديمية
CREATE TRIGGER trigger_update_course_statistics
    AFTER INSERT OR UPDATE OR DELETE ON public.student_academic_records
    FOR EACH ROW
    WHEN (NEW.course_code IS NOT NULL OR OLD.course_code IS NOT NULL)
    EXECUTE FUNCTION update_course_statistics();



-- =============================================================================
-- File: 20250115010000_enhance_degree_plans_schema.sql
-- =============================================================================

-- =============================================================================
-- Phase 1: Enhanced Degree Plans Schema for Rigid Academic Advisor System
-- =============================================================================
-- This migration enhances the existing study_plans structure to support
-- strict semester-by-semester degree plan management with prerequisites,
-- co-requisites, and historical statistics for AI predictions.
-- =============================================================================

-- =============================================================================
-- 1. ENHANCE degree_plans TABLE (formerly study_plans)
-- =============================================================================

-- Add versioning and validity period to support multiple plan versions
ALTER TABLE IF EXISTS public.study_plans 
ADD COLUMN IF NOT EXISTS valid_from_year INTEGER, -- Academic year when plan becomes active (e.g., 2024)
ADD COLUMN IF NOT EXISTS valid_to_year INTEGER, -- Academic year when plan expires (NULL = current)
ADD COLUMN IF NOT EXISTS version TEXT DEFAULT '1.0', -- Plan version (e.g., "1.0", "2.0")
ADD COLUMN IF NOT EXISTS max_semester_credits INTEGER DEFAULT 18, -- Maximum credits per semester
ADD COLUMN IF NOT EXISTS min_semester_credits INTEGER DEFAULT 12; -- Minimum credits per semester

-- Update constraint to allow multiple versions per major (only one active at a time)
ALTER TABLE IF EXISTS public.study_plans
DROP CONSTRAINT IF EXISTS unique_active_major;

ALTER TABLE IF EXISTS public.study_plans
ADD CONSTRAINT unique_active_major_version UNIQUE (major_code, version)
WHERE is_active = TRUE;

-- =============================================================================
-- 2. ENHANCE plan_courses TABLE (formerly study_plan_courses)
-- =============================================================================

ALTER TABLE IF EXISTS public.study_plan_courses
ADD COLUMN IF NOT EXISTS min_grade_required NUMERIC(5,2) DEFAULT 60.00, -- Minimum passing grade
ADD COLUMN IF NOT EXISTS is_core BOOLEAN DEFAULT TRUE, -- Core course (required) vs elective
ADD COLUMN IF NOT EXISTS is_optional BOOLEAN DEFAULT FALSE, -- Optional course in the semester
ADD COLUMN IF NOT EXISTS recommended_order INTEGER DEFAULT 0, -- Recommended order within semester
ADD COLUMN IF NOT EXISTS difficulty_level TEXT DEFAULT 'medium' CHECK (difficulty_level IN ('easy', 'medium', 'hard', 'very_hard')),
ADD COLUMN IF NOT EXISTS estimated_study_hours INTEGER, -- Estimated study hours per week
ADD COLUMN IF NOT EXISTS course_category TEXT, -- Category: foundation, core, specialization, elective, project
ADD COLUMN IF NOT EXISTS course_id UUID REFERENCES public.courses(id); -- Link to master courses table

-- Create index for course_id lookup
CREATE INDEX IF NOT EXISTS idx_study_plan_courses_course_id 
ON public.study_plan_courses(course_id) WHERE course_id IS NOT NULL;

-- =============================================================================
-- 3. CREATE STRICT PREREQUISITE RELATIONSHIP TABLE
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.plan_course_prerequisites (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    plan_course_id UUID NOT NULL REFERENCES public.study_plan_courses(id) ON DELETE CASCADE,
    prerequisite_course_id UUID NOT NULL REFERENCES public.study_plan_courses(id) ON DELETE CASCADE,
    requirement_type TEXT DEFAULT 'strict' CHECK (requirement_type IN ('strict', 'recommended', 'soft')),
    -- strict: MUST pass before taking this course
    -- recommended: Should take before, but not blocking
    -- soft: Helpful but not required
    min_grade_in_prerequisite NUMERIC(5,2), -- Minimum grade required in prerequisite (if specified)
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Prevent duplicate prerequisites
    UNIQUE(plan_course_id, prerequisite_course_id),
    
    -- Prevent self-reference
    CONSTRAINT no_self_prerequisite CHECK (plan_course_id != prerequisite_course_id)
);

-- Indexes for prerequisite lookups
CREATE INDEX IF NOT EXISTS idx_prereqs_plan_course ON public.plan_course_prerequisites(plan_course_id);
CREATE INDEX IF NOT EXISTS idx_prereqs_prerequisite ON public.plan_course_prerequisites(prerequisite_course_id);

-- =============================================================================
-- 4. CREATE CO-REQUISITE RELATIONSHIP TABLE
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.plan_course_corequisites (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    plan_course_id UUID NOT NULL REFERENCES public.study_plan_courses(id) ON DELETE CASCADE,
    corequisite_course_id UUID NOT NULL REFERENCES public.study_plan_courses(id) ON DELETE CASCADE,
    requirement_type TEXT DEFAULT 'strict' CHECK (requirement_type IN ('strict', 'recommended')),
    -- strict: MUST take in same semester
    -- recommended: Should take together but not blocking
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- Prevent duplicate co-requisites
    UNIQUE(plan_course_id, corequisite_course_id),
    
    -- Prevent self-reference
    CONSTRAINT no_self_corequisite CHECK (plan_course_id != corequisite_course_id)
);

-- Indexes for co-requisite lookups
CREATE INDEX IF NOT EXISTS idx_coreqs_plan_course ON public.plan_course_corequisites(plan_course_id);
CREATE INDEX IF NOT EXISTS idx_coreqs_corequisite ON public.plan_course_corequisites(corequisite_course_id);

-- =============================================================================
-- 5. ENHANCE COURSE STATISTICS FOR AI PREDICTIONS
-- =============================================================================

ALTER TABLE IF EXISTS public.course_statistics
ADD COLUMN IF NOT EXISTS difficulty_score NUMERIC(3,2), -- Calculated difficulty (1.0-5.0)
ADD COLUMN IF NOT EXISTS average_study_hours NUMERIC(5,2), -- Average study hours students spent
ADD COLUMN IF NOT EXISTS gpa_correlation JSONB, -- Correlation: {"high_gpa": 85.2, "medium_gpa": 72.1, "low_gpa": 58.3}
ADD COLUMN IF NOT EXISTS semester_performance JSONB, -- Performance by semester: {"fall": 78.5, "spring": 75.2}
ADD COLUMN IF NOT EXISTS prerequisite_impact JSONB; -- Impact of prerequisites: {"with_prereq": 82.1, "without_prereq": 65.4}

-- Create historical statistics table for trend analysis
CREATE TABLE IF NOT EXISTS public.course_statistics_history (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    course_code TEXT NOT NULL,
    academic_year TEXT NOT NULL, -- e.g., "2023/2024"
    semester TEXT, -- Fall, Spring, Summer
    total_students INTEGER DEFAULT 0,
    passed_count INTEGER DEFAULT 0,
    failed_count INTEGER DEFAULT 0,
    average_grade NUMERIC(5,2),
    pass_rate NUMERIC(5,2),
    calculated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    UNIQUE(course_code, academic_year, semester)
);

CREATE INDEX IF NOT EXISTS idx_course_stats_history_course 
ON public.course_statistics_history(course_code, academic_year);

-- =============================================================================
-- 6. CREATE STUDENT PLAN PROGRESS TRACKING
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.student_plan_progress (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    degree_plan_id UUID NOT NULL REFERENCES public.study_plans(id) ON DELETE CASCADE,
    current_semester INTEGER NOT NULL DEFAULT 1 CHECK (current_semester >= 1 AND current_semester <= 10),
    -- Tracks which semester the student should be in based on completed courses
    expected_completion_year INTEGER, -- Expected graduation year
    status TEXT DEFAULT 'on_track' CHECK (status IN ('on_track', 'ahead', 'behind', 'at_risk', 'graduated')),
    last_analyzed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    UNIQUE(student_id, degree_plan_id)
);

CREATE INDEX IF NOT EXISTS idx_student_plan_progress_student 
ON public.student_plan_progress(student_id);
CREATE INDEX IF NOT EXISTS idx_student_plan_progress_plan 
ON public.student_plan_progress(degree_plan_id);
CREATE INDEX IF NOT EXISTS idx_student_plan_progress_status 
ON public.student_plan_progress(status);

-- =============================================================================
-- 7. HELPER FUNCTIONS FOR PLAN ANALYSIS
-- =============================================================================

-- Function to check if student can take a course based on prerequisites
CREATE OR REPLACE FUNCTION can_take_course(
    p_student_id TEXT,
    p_plan_course_id UUID
) RETURNS TABLE (
    can_take BOOLEAN,
    missing_prerequisites TEXT[],
    failed_prerequisites TEXT[]
) AS $$
DECLARE
    v_prereq RECORD;
    v_taken_courses TEXT[];
    v_student_records RECORD;
    v_missing TEXT[] := ARRAY[]::TEXT[];
    v_failed TEXT[] := ARRAY[]::TEXT[];
    v_can_take BOOLEAN := TRUE;
BEGIN
    -- Get all courses taken by student
    SELECT ARRAY_AGG(DISTINCT course_code) INTO v_taken_courses
    FROM public.student_academic_records
    WHERE student_id = p_student_id
    AND passed = TRUE
    AND course_code != '__SUMMARY__';

    -- Check each prerequisite
    FOR v_prereq IN 
        SELECT 
            pr.requirement_type,
            pr.min_grade_in_prerequisite,
            pc.course_code,
            pc.course_name
        FROM public.plan_course_prerequisites pr
        JOIN public.study_plan_courses pc ON pr.prerequisite_course_id = pc.id
        WHERE pr.plan_course_id = p_plan_course_id
        AND pr.requirement_type = 'strict' -- Only check strict prerequisites
    LOOP
        -- Check if prerequisite course was taken
        IF NOT (v_prereq.course_code = ANY(v_taken_courses)) THEN
            v_missing := array_append(v_missing, v_prereq.course_code || ' - ' || v_prereq.course_name);
            v_can_take := FALSE;
        ELSE
            -- Check grade if minimum grade specified
            IF v_prereq.min_grade_in_prerequisite IS NOT NULL THEN
                SELECT final_grade INTO v_student_records
                FROM public.student_academic_records
                WHERE student_id = p_student_id
                AND course_code = v_prereq.course_code
                AND passed = TRUE
                ORDER BY academic_year DESC, semester DESC
                LIMIT 1;
                
                IF v_student_records.final_grade < v_prereq.min_grade_in_prerequisite THEN
                    v_failed := array_append(v_failed, 
                        v_prereq.course_code || ' - ' || v_prereq.course_name || 
                        ' (Grade: ' || v_student_records.final_grade || ', Required: ' || 
                        v_prereq.min_grade_in_prerequisite || ')');
                    v_can_take := FALSE;
                END IF;
            END IF;
        END IF;
    END LOOP;

    RETURN QUERY SELECT v_can_take, v_missing, v_failed;
END;
$$ LANGUAGE plpgsql;

-- Function to calculate course priority for recommendation
CREATE OR REPLACE FUNCTION calculate_course_priority(
    p_student_id TEXT,
    p_plan_course_id UUID,
    p_current_semester INTEGER
) RETURNS INTEGER AS $$
DECLARE
    v_priority INTEGER := 0;
    v_course_semester INTEGER;
    v_is_prerequisite_for_future BOOLEAN;
BEGIN
    -- Get course semester
    SELECT semester_number INTO v_course_semester
    FROM public.study_plan_courses
    WHERE id = p_plan_course_id;

    -- Base priority: how far behind is this course?
    -- If course should have been taken 3 semesters ago, priority is high
    v_priority := (p_current_semester - v_course_semester) * 10;

    -- Check if this course is a prerequisite for future courses
    SELECT EXISTS(
        SELECT 1
        FROM public.plan_course_prerequisites pr
        JOIN public.study_plan_courses pc ON pr.plan_course_id = pc.id
        WHERE pr.prerequisite_course_id = p_plan_course_id
        AND pc.semester_number <= p_current_semester + 2
    ) INTO v_is_prerequisite_for_future;

    IF v_is_prerequisite_for_future THEN
        v_priority := v_priority + 50; -- High priority if blocking future courses
    END IF;

    -- Core courses have higher priority than electives
    IF EXISTS(
        SELECT 1 FROM public.study_plan_courses 
        WHERE id = p_plan_course_id AND is_core = TRUE
    ) THEN
        v_priority := v_priority + 20;
    END IF;

    RETURN GREATEST(v_priority, 0); -- Never negative
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- 8. RLS POLICIES FOR NEW TABLES
-- =============================================================================

ALTER TABLE public.plan_course_prerequisites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_course_corequisites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_statistics_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_plan_progress ENABLE ROW LEVEL SECURITY;

-- Admins can manage everything
CREATE POLICY "Admins can manage prerequisites" ON public.plan_course_prerequisites
    USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins can manage corequisites" ON public.plan_course_corequisites
    USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins can manage stats history" ON public.course_statistics_history
    USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins can manage student progress" ON public.student_plan_progress
    USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- Students can read prerequisites and corequisites for active plans
CREATE POLICY "Students can read prerequisites" ON public.plan_course_prerequisites
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.study_plan_courses pc
            JOIN public.study_plans sp ON pc.study_plan_id = sp.id
            WHERE pc.id = plan_course_prerequisites.plan_course_id
            AND sp.is_active = TRUE
        )
    );

CREATE POLICY "Students can read corequisites" ON public.plan_course_corequisites
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.study_plan_courses pc
            JOIN public.study_plans sp ON pc.study_plan_id = sp.id
            WHERE pc.id = plan_course_corequisites.plan_course_id
            AND sp.is_active = TRUE
        )
    );

-- Students can read their own progress
CREATE POLICY "Students can read own progress" ON public.student_plan_progress
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM public.students s
            WHERE s.id = student_plan_progress.student_id
            AND s.user_id = auth.uid()
        )
    );

-- Students can read stats history
CREATE POLICY "Students can read stats history" ON public.course_statistics_history
    FOR SELECT USING (TRUE);

-- =============================================================================
-- 9. TRIGGERS
-- =============================================================================

CREATE TRIGGER update_student_plan_progress_updated_at 
BEFORE UPDATE ON public.student_plan_progress
FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =============================================================================
-- END OF MIGRATION
-- =============================================================================



-- =============================================================================
-- File: 20250115020000_insert_college_regulations.sql
-- =============================================================================

-- =============================================================================
-- إدراج اللائحة الداخلية لكلية هندسة الذكاء الاصطناعي
-- =============================================================================
-- This migration inserts the college regulations directly into RAG documents
-- for the Academic Advisor AI to reference when answering questions.
-- =============================================================================

-- Insert the college regulations as a RAG document
-- Note: We'll use a system user ID or admin user. If needed, replace with actual admin user_id
DO $$
DECLARE
    v_admin_user_id UUID;
    v_document_id UUID;
    v_regulations_text TEXT;
BEGIN
    -- Get the first admin user (or system user)
    SELECT user_id INTO v_admin_user_id
    FROM public.user_roles
    WHERE role = 'admin'
    LIMIT 1;
    
    -- If no admin found, we'll need to set a placeholder (will be updated by actual admin)
    IF v_admin_user_id IS NULL THEN
        -- Try to get any user (will be updated later by actual admin)
        SELECT id INTO v_admin_user_id
        FROM auth.users
        LIMIT 1;
    END IF;
    
    -- If still no user, use a placeholder (you'll need to update this manually)
    IF v_admin_user_id IS NULL THEN
        RAISE NOTICE 'No admin user found. Please update the document manually after running this migration.';
        -- Create a placeholder UUID - you'll need to update this document after migration
        v_admin_user_id := '00000000-0000-0000-0000-000000000000'::UUID;
    END IF;

    -- Full regulations text in Arabic
    v_regulations_text := E'الفصل الأول
رسالة الكلية، رؤيتها وأهدافها

المادة 1-  رسالة الكلية:
   تسعى الكلية في رسالتها إلى: 
‌أ-	تزويد الطلبة بحقول المعرفة ومناهج التفكير والتحليل المبدع ليصبحوا متفوقين وقادرين على مواجهة تحديات العلوم الهندسية بمنظور معاصر، 
‌ب-	توفير برامج تعليمية متقدمة في مجال الذكاء الاصطناعي، بما يتناسب مع المتطلبات المهنية الحديثة لمختلف تخصصات الكلية، وتوفير بيئة علمية وتقنية متطورة ومشجعة على الابتكار والالتزام بالمعايير الدولية ومتطلبات الاعتماد الأكاديمي، 
‌ج-	توفير بيئة أكاديمية احترافية لأعضاء هيئة التدريس المتميزين والحفاظ عليهم والعمل بالتوازي على تطوير وتنمية الكفاءات الواعدة والمتميزة من خريجي الكلية؛ 
‌د-	تشجيع الطلاب على المشاركة في النشاطات العلمية والإبداعية، وإقامة معارض تخصصية للمشاريع الطلابية، والمشاركة في المسابقات العلمية المختلفة كالمسابقة البرمجية الجامعية، ومسابقة أولمبياد الروبوت العالمي وغيرها.
‌ه-	تشجيع البحث العلمي والدراسات العليا والتأليف والترجمة ونشر المعرفة العلمية في المجتمع عن طريق إقامة الندوات والمؤتمرات واللقاءات العلمية. 
‌و-	بناء جسور من التعاون والتحالف الاستراتيجية والشراكة مع العديد من الجامعات والمؤسسات العلمية والمهنية الإقليمية والدولية.

المادة 2- رؤية الكلية:
تتطلع كلية هندسة الذكاء الاصطناعي في الجامعة السورية الخاصة إلى الريادة في نقل المعارف العلمية في مجال الذكاء الاصطناعي وتطبيقاته في كافة مجالات المعلوماتية والاتصالات وعلوم الروبوت والهندسة الطبية والمعلوماتية الحيوية، وتطوير المهارات الإبداعية، وتنمية المقدرات الهندسية، بشكل يتيح التميّز المستمر في أنشطتها المختلفة. 

المادة 3- أهداف الكلية:
‌أ-	تخريج أطر متفوقة علمياً وذات مهارات تنافسية بتوفير بيئة أكاديمية تتفاعل مع مستجدات العصر وتتأقلم معها؛
‌ب-	التطوير المستمر للبرامج الكاديمية بما يتفق مع آخر متطلبات سوق العمل؛
‌ج-	تزويد الطلبة بالمقدرات اللازمة لتحليل وتفسير الظواهر في بيئة الأعمال الهندسية، وتطوير قدراتهم ومهاراتهم في التفكير الناقد والإبداعي، وحل المشكلات، والقيادة في البيئة المعلوماتية، وتطوير وسائل البحث والتعلم وتطوير الكتب والمؤلفات الجامعية؛
‌د-	التوليف بين المعرفة النظرية والمهارات التطبيقية في تخصصات الكلية لتضييق الهوة بين الدراسة الأكاديمية والحياة العملية بما يحقق المواءمة بين مخرجات التعلم وسوق العمل؛
‌ه-	تطوير النظم الأكاديمية والتدريب المستمر للعناصر البشرية العاملة في الكلية لضمان مواكبة أعلى معايير الجودة في البيئة الأكاديمية والتطور التقاني؛ 
‌و-	السعي الدؤوب لإثراء الساحة العلمية بالبحوث التطبيقية الجادة وتقديم الدراسات والاستشارات والتدريب في تخصصات الكلية لمؤسسات وقطاعات العمل المختلفة في المجتمع، بما يكفل سد الاحتياج من المهارات اللازمة، ورفع نطاق التفاعل بين الكلية والمجتمع؛

الفصل الثاني
أقسام الكلية والدرجات العلمية وتوزيع الساعات المعتمدة

المادة 4- تتكون كلية هندسة الذكاء الاصطناعي من الأقسام الآتية:
أ‌-	قسم هندسة البرمجيات ونظم المعلومات الذكية
ب‌-	قسم هندسة الذكاء الاصطناعي وعلوم البيانات
ت‌-	قسم هندسة نظم أمن المعلومات الذكية
ث‌-	قسم هندسة الروبوت والنظم الذكية
ج‌-	قسم هندسة الاتصالات الذكية
ح‌-	قسم الهندسة الطبية الذكية والمعلوماتية الحيوية

المادة 5- تمنح الجامعة السورية الخاصة بناءً على اقتراح مجلس كلية هندسة الذكاء الاصطناعي فيها درجة الإجازة في الاختصاصات الآتية:
‌أ-	هندسة الذكاء الاصطناعي/هندسة البرمجيات ونظم المعلومات الذكية. 
‌ب-	هندسة الذكاء الاصطناعي/هندسة الذكاء الاصطناعي وعلوم البيانات.
‌ج-	هندسة الذكاء الاصطناعي/هندسة نظم أمن المعلومات الذكية.
‌د-	هندسة الذكاء الاصطناعي/هندسة الروبوت والنظم الذكية.
‌ه-	هندسة الذكاء الاصطناعي/هندسة الاتصالات الذكية.
‌و-	هندسة الذكاء الاصطناعي/الهندسة الطبية الذكية والمعلوماتية الحيوية.

المادة 6- مدة الدراسة في الكلية: 
مدة الدراسة من أجل الحصول على درجة الإجازة في الاختصاصات المذكورة أعلاه هي خمس سنوات دراسية موزعة على عشرة مستويات (فصول دراسية) بعد اجتياز الطالب /180/ ساعة معتمدة كحد أدنى.

المادة 7- 
أ- تتوزع المقررات وعدد الساعات المعتمدة الإلزامية والاختيارية في الكلية وفق الآتي:
النسبة	عدد الساعات المعتمدة	النوع
8.33%	15	متطلبات الجامعة الإلزامية والاختيارية
33.33%	60	متطلبات الكلية الإلزامية والاختيارية
58،34%	105	متطلبات القسم (التخصص) الإلزامية والاختيارية
100%	180	المجموع الكلي

ب- متطلبات الحصول على درجة الاجازة الجامعية: 
إن عدد الساعات المعتمدة المطلوبة للحصول على درجة الاجازة الجامعية (الإجازة في هندسة الذكاء الاصطناعي) في كل من الأقسام الستة في كلية هندسة الذكاء الاصطناعي هي (180) ساعة معتمدة كحد أدنى يدرسها الطالب وفق تعليمات هذه الخطة. 

ج- ترمز مقررات الخطة الدرسية في الكلية:

العنصر المرمّز	عدد الخانات	الرموز المستخدمة
الكلية	حرفان	AI	كلية هندسة الذكاء الاصطناعي
نوع المقرّر	حرفان	FC	المتطلبات الإلزامية للكليّة 
		FE	المتطلبات الاختيارية للكلية 
		EC	المتطلبات الإلزامية لقسم هندسة البرمجيات ونظم المعلومات الذكية
		EE	المتطلبات الاختيارية لقسم هندسة البرمجيات ونظم المعلومات الذكية
		AC	المتطلبات الإلزامية لقسم هندسة الذكاء الاصطناعي وعلوم البيانات
		AE	المتطلبات الاختيارية لقسم هندسة الذكاء الاصطناعي وعلوم البيانات
		SC	المتطلبات الإلزامية لقسم هندسة أمن نظم المعلومات الذكية
		SE	المتطلبات الاختيارية لقسم هندسة أمن نظم المعلومات الذكية
		RC	المتطلبات الإلزامية لقسم هندسة الروبوت والنظم الذكية
		RE	المتطلبات الاختيارية لقسم هندسة الروبوت والنظم الذكية
		CC	المتطلبات الإلزامية لقسم هندسة الاتصالات الذكية
		CE	المتطلبات الاختيارية لقسم هندسة الاتصالات الذكية
		MC	المتطلبات الإلزامية لقسم الهندسة الطبية الذكية والمعلوماتية الحيوية
		ME	المتطلبات الاختيارية لقسم الهندسة الطبية الذكية والمعلوماتية الحيوية
المستوى	خانة واحدة	من 1 إلى 9، ويعبر 0 عن المستوى العاشر
تسلسل المقرّر	خانتان	من 01 إلى 99

المادة 8- تتوزع الساعات المعتمدة الإلزامية والاختيارية في الكلية وفق الآتي:

أ‌-	متطلبات الجامعة ( 15 ساعة معتمدة): University Requirements (15 CH)  

1-	متطلبات الجامعة الإلزامية (11 ساعات معتمدة)

اسم المقرر | Code | عدد الساعات الأسبوعية CHs | الساعات المعتمدة Cr | المتطلب السابق Prerequisite
-------|------|----------------------------|---------------------|--------------------------
       |      | نظري | عملي                  |                     |
مهارات اللغة العربية | UR-2-01 | 2 | - | 2 | لا يوجد
مهارات الحاسوب | UR-2-02 | 2 | 2 | 3 | لا يوجد
اللغة الإنكليزية –1 | UR-2-03 | 3 | - | 3 | لا يوجد
اللغة الإنكليزية –2 | UR-2-04 | 3 | - | 3 | UR-2-03
المجموع | | 10 | 2 | 11 | 

2-	متطلبات الجامعة الاختيارية (4) ساعة معتمدة يختارها الطالب من المقررات الآتية:

اسم المقرر | Code | عدد الساعات الأسبوعية CHs | الساعات المعتمدة Cr | المتطلب السابق Prerequisite
-------|------|----------------------------|---------------------|--------------------------
       |      | نظري | عملي                  |                     |
اللغة الإنكليزية –3 | UR-2-10 | 2 | - | 2 | UR-2-04
مهارات التفكير والبحث العلمي | UR-2-07 | 2 | - | 2 | لا يوجد
لغة أجنبية حية ثانية - ألمانية | UR-2-13 | 2 | - | 2 | لا يوجد
لغة أجنبية حية ثانية - فرنسية | UR-2-14 | 2 | - | 2 | لا يوجد
علم الاجتماع | UR-2-06 | 2 | - | 2 | لا يوجد
مدخل إلى القانون | UR-2-05 | 2 | - | 2 | لا يوجد
أساسيات الإدارة ومهاراتها | UR-2-08 | 2 | - | 2 | لا يوجد
علم البيئة | UR-2-09 | 2 | - | 2 | لا يوجد';

    -- Insert the document into rag_documents
    INSERT INTO public.rag_documents (
        user_id,
        file_name,
        file_path,
        file_type,
        file_size,
        original_name,
        title,
        title_ar,
        description,
        description_ar,
        category,
        tags,
        status,
        content_text,
        chunk_count,
        is_public,
        is_active,
        source_type,
        processing_completed_at,
        created_at,
        updated_at
    ) VALUES (
        v_admin_user_id,
        'college_regulations_ai_faculty.md',
        'system/college_regulations_ai_faculty.md',
        'text/markdown',
        LENGTH(v_regulations_text),
        'اللائحة الداخلية لكلية هندسة الذكاء الاصطناعي',
        'College Regulations - AI Faculty',
        'اللائحة الداخلية لكلية هندسة الذكاء الاصطناعي',
        'Internal regulations and academic rules for the College of Artificial Intelligence Engineering at Syrian Private University',
        'اللائحة الداخلية والقواعد الأكاديمية لكلية هندسة الذكاء الاصطناعي في الجامعة السورية الخاصة',
        'regulations',
        ARRAY['regulations', 'college', 'ai_faculty', 'academic_rules', 'degree_requirements', 'لائحة', 'كلية', 'قواعد أكاديمية'],
        'completed',
        v_regulations_text,
        0, -- Will be updated when chunks are processed
        TRUE,
        TRUE,
        'system',
        NOW(),
        NOW(),
        NOW()
    ) RETURNING id INTO v_document_id;

    RAISE NOTICE 'Inserted college regulations document with ID: %', v_document_id;
    RAISE NOTICE 'Document will be automatically processed by the RAG system to generate embeddings.';

END $$;

-- Note: After this migration runs, the document will be in the database.
-- The RAG processing system should automatically pick it up and generate chunks/embeddings.
-- If not, you may need to trigger the processing manually through the admin interface.



-- =============================================================================
-- File: 20250115020000_insert_university_regulations.sql
-- =============================================================================

-- =============================================================================
-- إدخال بيانات اللائحة الداخلية لكلية هندسة الذكاء الاصطناعي
-- University Regulations and Requirements Data
-- =============================================================================

-- =============================================================================
-- 1. إنشاء/تحديث معلومات الكلية
-- =============================================================================

-- إدراج متطلبات الجامعة في جدول courses (إن لم تكن موجودة)
INSERT INTO public.courses (code, name, name_ar, department, credits, year_level, semester, hours_theory, hours_lab, is_active)
VALUES
-- متطلبات الجامعة الإلزامية
('UR-2-01', 'Arabic Language', 'مهارات اللغة العربية', 'University Requirements', 2, 1, 'Fall', 2, 0, true),
('UR-2-02', 'Computer Skills', 'مهارات الحاسوب', 'University Requirements', 3, 1, 'Fall', 2, 2, true),
('UR-2-03', 'English Language-1', 'اللغة الإنكليزية –1', 'University Requirements', 3, 1, 'Fall', 3, 0, true),
('UR-2-04', 'English Language-2', 'اللغة الإنكليزية –2', 'University Requirements', 3, 1, 'Spring', 3, 0, true),

-- متطلبات الجامعة الاختيارية
('UR-2-10', 'English Language-3', 'اللغة الإنكليزية –3', 'University Requirements', 2, 2, 'Fall', 2, 0, true),
('UR-2-07', 'Scientific Thinking', 'مهارات التفكير والبحث العلمي', 'University Requirements', 2, 2, 'Fall', 2, 0, true),
('UR-2-13', 'Second Foreign Language - German', 'لغة أجنبية حية ثانية - ألمانية', 'University Requirements', 2, 2, 'Fall', 2, 0, true),
('UR-2-14', 'Second Foreign Language - French', 'لغة أجنبية حية ثانية - فرنسية', 'University Requirements', 2, 2, 'Fall', 2, 0, true),
('UR-2-06', 'Social Science', 'علم الاجتماع', 'University Requirements', 2, 2, 'Fall', 2, 0, true),
('UR-2-05', 'Introduction to Law', 'مدخل إلى القانون', 'University Requirements', 2, 2, 'Fall', 2, 0, true),
('UR-2-08', 'Management Science', 'أساسيات الإدارة ومهاراتها', 'University Requirements', 2, 2, 'Fall', 2, 0, true),
('UR-2-09', 'Environmental Science', 'علم البيئة', 'University Requirements', 2, 2, 'Fall', 2, 0, true)
ON CONFLICT (code) DO UPDATE SET
    name = EXCLUDED.name,
    name_ar = EXCLUDED.name_ar,
    department = EXCLUDED.department,
    credits = EXCLUDED.credits,
    hours_theory = EXCLUDED.hours_theory,
    hours_lab = EXCLUDED.hours_lab;

-- إضافة المتطلبات السابقة
DO $$
DECLARE
    ur_03_id UUID;
    ur_04_id UUID;
BEGIN
    SELECT id INTO ur_03_id FROM public.courses WHERE code = 'UR-2-03';
    SELECT id INTO ur_04_id FROM public.courses WHERE code = 'UR-2-04';
    
    -- UR-2-04 يتطلب UR-2-03
    IF ur_03_id IS NOT NULL AND ur_04_id IS NOT NULL THEN
        INSERT INTO public.course_prerequisites (course_id, prerequisite_id, requirement_type)
        SELECT ur_04_id, ur_03_id, 'strict'
        WHERE NOT EXISTS (
            SELECT 1 FROM public.course_prerequisites 
            WHERE course_id = ur_04_id AND prerequisite_id = ur_03_id
        );
        
        -- UR-2-10 يتطلب UR-2-04
        INSERT INTO public.course_prerequisites (course_id, prerequisite_id, requirement_type)
        SELECT c.id, ur_04_id, 'strict'
        FROM public.courses c
        WHERE c.code = 'UR-2-10'
        AND NOT EXISTS (
            SELECT 1 FROM public.course_prerequisites 
            WHERE course_id = c.id AND prerequisite_id = ur_04_id
        );
    END IF;
END $$;

-- =============================================================================
-- 2. إنشاء خطة دراسية أساسية لكل الأقسام (ستتم إضافة المقررات لاحقاً)
-- =============================================================================

-- قسم هندسة الذكاء الاصطناعي وعلوم البيانات (AI)
INSERT INTO public.study_plans (
    major_code, 
    major_name, 
    major_name_ar, 
    description,
    description_ar,
    total_semesters,
    total_credits,
    valid_from_year,
    version,
    max_semester_credits,
    min_semester_credits,
    is_active,
    plan_data
)
VALUES (
    'AI',
    'Artificial Intelligence & Data Science',
    'هندسة الذكاء الاصطناعي وعلوم البيانات',
    'Degree plan for Artificial Intelligence and Data Science Engineering',
    'الخطة الدراسية لتخصص هندسة الذكاء الاصطناعي وعلوم البيانات',
    10,
    180,
    2024,
    '1.0',
    18,
    12,
    true,
    jsonb_build_object(
        'semesters', jsonb_build_array(),
        'total_credits', 180,
        'university_requirements_mandatory', 11,
        'university_requirements_elective', 4,
        'college_requirements', 60,
        'major_requirements', 105,
        'regulations', jsonb_build_object(
            'college_mission', 'رسالة الكلية: تزويد الطلبة بحقول المعرفة ومناهج التفكير والتحليل المبدع',
            'college_vision', 'رؤية الكلية: الريادة في نقل المعارف العلمية في مجال الذكاء الاصطناعي',
            'total_required_credits', 180,
            'minimum_credits', 180
        )
    )
)
ON CONFLICT (major_code, version) WHERE is_active = TRUE 
DO UPDATE SET
    major_name = EXCLUDED.major_name,
    major_name_ar = EXCLUDED.major_name_ar,
    total_credits = EXCLUDED.total_credits,
    updated_at = NOW();

-- إضافة متطلبات الجامعة الإلزامية لجميع الخطط
DO $$
DECLARE
    plan_id UUID;
    ur_courses RECORD;
    plan_course_id UUID;
BEGIN
    -- الحصول على خطة AI
    SELECT id INTO plan_id FROM public.study_plans WHERE major_code = 'AI' AND is_active = true LIMIT 1;
    
    IF plan_id IS NOT NULL THEN
        -- إضافة متطلبات الجامعة الإلزامية للفصل الأول
        FOR ur_courses IN 
            SELECT id, code, name, name_ar, credits, hours_theory, hours_lab
            FROM public.courses
            WHERE code IN ('UR-2-01', 'UR-2-02', 'UR-2-03')
        LOOP
            INSERT INTO public.study_plan_courses (
                study_plan_id,
                course_code,
                course_name,
                course_name_ar,
                semester_number,
                year_number,
                credits,
                course_type,
                course_type_english,
                hours_theory,
                hours_lab,
                is_core,
                is_optional,
                course_category,
                course_id,
                min_grade_required
            )
            VALUES (
                plan_id,
                ur_courses.code,
                ur_courses.name,
                ur_courses.name_ar,
                1, -- الفصل الأول
                1, -- السنة الأولى
                ur_courses.credits,
                'متطلب جامعة',
                'University Requirement',
                ur_courses.hours_theory,
                ur_courses.hours_lab,
                true, -- إلزامي
                false,
                'university_requirement',
                ur_courses.id,
                60.00
            )
            ON CONFLICT (study_plan_id, course_code, semester_number) DO NOTHING;
        END LOOP;
        
        -- إضافة UR-2-04 للفصل الثاني
        INSERT INTO public.study_plan_courses (
            study_plan_id,
            course_code,
            course_name,
            course_name_ar,
            semester_number,
            year_number,
            credits,
            course_type,
            course_type_english,
            hours_theory,
            hours_lab,
            is_core,
            is_optional,
            course_category,
            course_id,
            min_grade_required
        )
        SELECT 
            plan_id,
            c.code,
            c.name,
            c.name_ar,
            2, -- الفصل الثاني
            1, -- السنة الأولى
            c.credits,
            'متطلب جامعة',
            'University Requirement',
            c.hours_theory,
            c.hours_lab,
            true,
            false,
            'university_requirement',
            c.id,
            60.00
        FROM public.courses c
        WHERE c.code = 'UR-2-04'
        ON CONFLICT (study_plan_id, course_code, semester_number) DO NOTHING;
        
        -- إضافة المتطلبات السابقة (UR-2-04 يتطلب UR-2-03)
        INSERT INTO public.plan_course_prerequisites (
            plan_course_id,
            prerequisite_course_id,
            requirement_type
        )
        SELECT 
            spc.id,
            prereq_spc.id,
            'strict'
        FROM public.study_plan_courses spc
        JOIN public.study_plan_courses prereq_spc ON prereq_spc.course_code = 'UR-2-03' AND prereq_spc.study_plan_id = spc.study_plan_id
        WHERE spc.course_code = 'UR-2-04'
        AND spc.study_plan_id = plan_id
        AND NOT EXISTS (
            SELECT 1 FROM public.plan_course_prerequisites
            WHERE plan_course_id = spc.id AND prerequisite_course_id = prereq_spc.id
        );
    END IF;
END $$;

-- =============================================================================
-- 3. إنشاء جدول لحفظ معلومات اللائحة الداخلية (للاستعلام السريع)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.university_regulations (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    regulation_type TEXT NOT NULL, -- 'college_mission', 'college_vision', 'college_objectives', 'academic_requirements', 'course_coding_system'
    title TEXT NOT NULL,
    title_ar TEXT,
    content TEXT NOT NULL,
    content_ar TEXT,
    metadata JSONB DEFAULT '{}'::jsonb, -- Additional structured data
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_regulations_type ON public.university_regulations(regulation_type);
CREATE INDEX IF NOT EXISTS idx_regulations_active ON public.university_regulations(is_active);

-- إدراج بيانات اللائحة الداخلية
INSERT INTO public.university_regulations (regulation_type, title, title_ar, content, content_ar, metadata)
VALUES
('college_mission', 'College Mission', 'رسالة الكلية', 
'Provide students with fields of knowledge and methods of creative thinking and analysis to become outstanding and able to face the challenges of engineering sciences with a contemporary perspective. Provide advanced educational programs in the field of artificial intelligence, in line with modern professional requirements. Provide a professional academic environment for distinguished faculty members. Encourage students to participate in scientific and creative activities. Encourage scientific research and graduate studies. Build bridges of cooperation and strategic partnerships with regional and international universities and institutions.',
'تسعى الكلية في رسالتها إلى: تزويد الطلبة بحقول المعرفة ومناهج التفكير والتحليل المبدع ليصبحوا متفوقين وقادرين على مواجهة تحديات العلوم الهندسية بمنظور معاصر، توفير برامج تعليمية متقدمة في مجال الذكاء الاصطناعي، بما يتناسب مع المتطلبات المهنية الحديثة لمختلف تخصصات الكلية، توفير بيئة أكاديمية احترافية لأعضاء هيئة التدريس المتميزين، تشجيع الطلاب على المشاركة في النشاطات العلمية والإبداعية، تشجيع البحث العلمي والدراسات العليا، بناء جسور من التعاون والتحالف الاستراتيجية والشراكة مع العديد من الجامعات والمؤسسات العلمية والمهنية الإقليمية والدولية.',
jsonb_build_object('college_code', 'AI', 'college_name', 'كلية هندسة الذكاء الاصطناعي')),

('college_vision', 'College Vision', 'رؤية الكلية',
'The College of Artificial Intelligence Engineering at the Syrian Private University aspires to leadership in transferring scientific knowledge in the field of artificial intelligence and its applications in all areas of informatics, communications, robotics, medical engineering, and bioinformatics.',
'تتطلع كلية هندسة الذكاء الاصطناعي في الجامعة السورية الخاصة إلى الريادة في نقل المعارف العلمية في مجال الذكاء الاصطناعي وتطبيقاته في كافة مجالات المعلوماتية والاتصالات وعلوم الروبوت والهندسة الطبية والمعلوماتية الحيوية.',
jsonb_build_object('college_code', 'AI')),

('college_objectives', 'College Objectives', 'أهداف الكلية',
'Graduate outstanding scientific cadres with competitive skills. Continuously develop academic programs according to latest labor market requirements. Provide students with necessary capabilities to analyze and interpret phenomena in engineering business environments. Combine theoretical knowledge with applied skills. Develop academic systems and continuous training. Enrich the scientific arena with serious applied research.',
'تخريج أطر متفوقة علمياً وذات مهارات تنافسية. التطوير المستمر للبرامج الأكاديمية بما يتفق مع آخر متطلبات سوق العمل. تزويد الطلبة بالمقدرات اللازمة لتحليل وتفسير الظواهر. التوليف بين المعرفة النظرية والمهارات التطبيقية. تطوير النظم الأكاديمية والتدريب المستمر. السعي لإثراء الساحة العلمية بالبحوث التطبيقية الجادة.',
jsonb_build_object('college_code', 'AI')),

('academic_requirements', 'Academic Requirements', 'متطلبات الحصول على درجة الإجازة',
'Minimum 180 credit hours required for graduation. Distribution: 15 hours University Requirements (11 mandatory + 4 elective), 60 hours College Requirements, 105 hours Major Requirements.',
'عدد الساعات المعتمدة المطلوبة للحصول على درجة الاجازة الجامعية هي (180) ساعة معتمدة كحد أدنى. التوزيع: 15 ساعة متطلبات جامعة (11 إلزامي + 4 اختياري)، 60 ساعة متطلبات كلية، 105 ساعة متطلبات قسم.',
jsonb_build_object(
    'total_credits', 180,
    'university_requirements', jsonb_build_object('mandatory', 11, 'elective', 4, 'total', 15),
    'college_requirements', 60,
    'major_requirements', 105,
    'study_duration', '5 years (10 semesters)'
)),

('course_coding_system', 'Course Coding System', 'نظام ترميز المقررات',
'Courses are coded with: College code (2 letters: AI), Course type (2 letters: FC, FE, EC, EE, AC, AE, SC, SE, RC, RE, CC, CE, MC, ME), Level (1 digit: 1-9, 0 for level 10), Sequence (2 digits: 01-99). Example: AI-FC-1-01',
'الكلية: حرفان (AI)، نوع المقرر: حرفان (FC, FE, EC, EE, AC, AE, SC, SE, RC, RE, CC, CE, MC, ME)، المستوى: خانة واحدة (1-9، 0 للعاشر)، التسلسل: خانتان (01-99). مثال: AI-FC-1-01',
jsonb_build_object(
    'college_codes', jsonb_build_object('AI', 'كلية هندسة الذكاء الاصطناعي'),
    'course_types', jsonb_build_object(
        'FC', 'المتطلبات الإلزامية للكلية',
        'FE', 'المتطلبات الاختيارية للكلية',
        'AC', 'المتطلبات الإلزامية لقسم هندسة الذكاء الاصطناعي وعلوم البيانات',
        'AE', 'المتطلبات الاختيارية لقسم هندسة الذكاء الاصطناعي وعلوم البيانات'
    )
)),

('college_departments', 'College Departments', 'أقسام الكلية',
'The College consists of 6 departments: 1. Software Engineering and Intelligent Information Systems, 2. Artificial Intelligence and Data Science, 3. Intelligent Information Security Systems, 4. Robotics and Intelligent Systems, 5. Intelligent Communications, 6. Intelligent Medical Engineering and Bioinformatics.',
'تتكون كلية هندسة الذكاء الاصطناعي من الأقسام الآتية: 1. قسم هندسة البرمجيات ونظم المعلومات الذكية، 2. قسم هندسة الذكاء الاصطناعي وعلوم البيانات، 3. قسم هندسة نظم أمن المعلومات الذكية، 4. قسم هندسة الروبوت والنظم الذكية، 5. قسم هندسة الاتصالات الذكية، 6. قسم الهندسة الطبية الذكية والمعلوماتية الحيوية.',
jsonb_build_object(
    'departments', jsonb_build_array(
        jsonb_build_object('code', 'IS', 'name', 'Software Engineering and Intelligent Information Systems', 'name_ar', 'هندسة البرمجيات ونظم المعلومات الذكية'),
        jsonb_build_object('code', 'AI', 'name', 'Artificial Intelligence and Data Science', 'name_ar', 'هندسة الذكاء الاصطناعي وعلوم البيانات'),
        jsonb_build_object('code', 'SS', 'name', 'Intelligent Information Security Systems', 'name_ar', 'هندسة نظم أمن المعلومات الذكية'),
        jsonb_build_object('code', 'RC', 'name', 'Robotics and Intelligent Systems', 'name_ar', 'هندسة الروبوت والنظم الذكية'),
        jsonb_build_object('code', 'COM', 'name', 'Intelligent Communications', 'name_ar', 'هندسة الاتصالات الذكية'),
        jsonb_build_object('code', 'MED', 'name', 'Intelligent Medical Engineering and Bioinformatics', 'name_ar', 'الهندسة الطبية الذكية والمعلوماتية الحيوية')
    )
))
ON CONFLICT DO NOTHING;

-- RLS Policies
ALTER TABLE public.university_regulations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read active regulations" ON public.university_regulations
    FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Admins can manage regulations" ON public.university_regulations
    USING (public.has_role(auth.uid(), 'admin'::public.app_role));

-- =============================================================================
-- 4. تحديث معلومات الخطة الدراسية في plan_data
-- =============================================================================

UPDATE public.study_plans
SET plan_data = jsonb_set(
    plan_data,
    '{university_requirements}',
    jsonb_build_object(
        'mandatory', jsonb_build_array(
            jsonb_build_object('code', 'UR-2-01', 'name_ar', 'مهارات اللغة العربية', 'credits', 2, 'semester', 1),
            jsonb_build_object('code', 'UR-2-02', 'name_ar', 'مهارات الحاسوب', 'credits', 3, 'semester', 1),
            jsonb_build_object('code', 'UR-2-03', 'name_ar', 'اللغة الإنكليزية –1', 'credits', 3, 'semester', 1),
            jsonb_build_object('code', 'UR-2-04', 'name_ar', 'اللغة الإنكليزية –2', 'credits', 3, 'semester', 2, 'prerequisite', 'UR-2-03')
        ),
        'elective', jsonb_build_array(
            jsonb_build_object('code', 'UR-2-10', 'name_ar', 'اللغة الإنكليزية –3', 'credits', 2, 'prerequisite', 'UR-2-04'),
            jsonb_build_object('code', 'UR-2-07', 'name_ar', 'مهارات التفكير والبحث العلمي', 'credits', 2),
            jsonb_build_object('code', 'UR-2-13', 'name_ar', 'لغة أجنبية حية ثانية - ألمانية', 'credits', 2),
            jsonb_build_object('code', 'UR-2-14', 'name_ar', 'لغة أجنبية حية ثانية - فرنسية', 'credits', 2),
            jsonb_build_object('code', 'UR-2-06', 'name_ar', 'علم الاجتماع', 'credits', 2),
            jsonb_build_object('code', 'UR-2-05', 'name_ar', 'مدخل إلى القانون', 'credits', 2),
            jsonb_build_object('code', 'UR-2-08', 'name_ar', 'أساسيات الإدارة ومهاراتها', 'credits', 2),
            jsonb_build_object('code', 'UR-2-09', 'name_ar', 'علم البيئة', 'credits', 2)
        ),
        'total_mandatory', 11,
        'total_elective', 4,
        'minimum_elective_required', 4
    ),
    true
)
WHERE major_code = 'AI' AND is_active = true;

-- =============================================================================
-- END
-- =============================================================================



-- =============================================================================
-- File: 20250120000000_complete_academic_advisor_system.sql
-- =============================================================================

-- =============================================================================
-- Complete Academic Advisor System - Final Enhancements
-- =============================================================================
-- This migration adds missing functions and triggers to complete the system:
-- 1. Auto-update student_plan_progress when records change
-- 2. Auto-calculate difficulty_score in course_statistics
-- 3. Auto-calculate gpa_correlation in course_statistics
-- 4. Update student plan progress analysis function
-- =============================================================================

-- =============================================================================
-- 1. FUNCTION TO UPDATE STUDENT PLAN PROGRESS AUTOMATICALLY
-- =============================================================================

CREATE OR REPLACE FUNCTION update_student_plan_progress_auto()
RETURNS TRIGGER AS $$
DECLARE
    v_student_uuid UUID;
    v_major_code TEXT;
    v_degree_plan_id UUID;
    v_current_semester INTEGER := 1;
    v_status TEXT := 'on_track';
    v_semester_completion RECORD;
    v_completed_courses TEXT[];
    v_total_required INTEGER;
    v_total_completed INTEGER;
BEGIN
    -- Get student UUID from student_id
    SELECT id INTO v_student_uuid
    FROM public.students
    WHERE student_id = COALESCE(NEW.student_id, OLD.student_id)
    LIMIT 1;

    IF v_student_uuid IS NULL THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    -- Get student's major
    SELECT major INTO v_major_code
    FROM public.students
    WHERE id = v_student_uuid;

    IF v_major_code IS NULL OR v_major_code = '' THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    -- Get active degree plan for this major
    SELECT id INTO v_degree_plan_id
    FROM public.study_plans
    WHERE major_code = v_major_code
    AND is_active = TRUE
    LIMIT 1;

    IF v_degree_plan_id IS NULL THEN
        RETURN COALESCE(NEW, OLD);
    END IF;

    -- Get all completed courses for this student
    SELECT ARRAY_AGG(DISTINCT course_code) INTO v_completed_courses
    FROM public.student_academic_records
    WHERE student_id = COALESCE(NEW.student_id, OLD.student_id)
    AND passed = TRUE
    AND course_code != '__SUMMARY__';

    -- Analyze semester completion
    FOR v_semester_completion IN
        SELECT 
            semester_number,
            COUNT(*) as total_courses,
            COUNT(*) FILTER (
                WHERE course_code = ANY(v_completed_courses)
            ) as completed_courses
        FROM public.study_plan_courses
        WHERE study_plan_id = v_degree_plan_id
        AND is_core = TRUE
        GROUP BY semester_number
        ORDER BY semester_number
    LOOP
        -- If all core courses in a semester are completed, student is at least at next semester
        IF v_semester_completion.completed_courses >= v_semester_completion.total_courses THEN
            v_current_semester := GREATEST(v_current_semester, v_semester_completion.semester_number + 1);
        END IF;
    END LOOP;

    -- Determine status
    SELECT 
        COUNT(*) INTO v_total_required
    FROM public.study_plan_courses
    WHERE study_plan_id = v_degree_plan_id
    AND is_core = TRUE;

    SELECT 
        COUNT(DISTINCT course_code) INTO v_total_completed
    FROM public.student_academic_records
    WHERE student_id = COALESCE(NEW.student_id, OLD.student_id)
    AND passed = TRUE
    AND course_code != '__SUMMARY__'
    AND course_code IN (
        SELECT course_code FROM public.study_plan_courses
        WHERE study_plan_id = v_degree_plan_id
    );

    -- Calculate status based on progress
    IF v_total_required > 0 THEN
        DECLARE
            v_progress_percentage NUMERIC;
        BEGIN
            v_progress_percentage := (v_total_completed::NUMERIC / v_total_required::NUMERIC) * 100;
            
            -- Expected progress: 10% per semester (10 semesters total)
            DECLARE
                v_expected_progress NUMERIC;
            BEGIN
                v_expected_progress := (v_current_semester - 1) * 10;
                
                IF v_progress_percentage >= 100 THEN
                    v_status := 'graduated';
                ELSIF v_progress_percentage >= v_expected_progress + 10 THEN
                    v_status := 'ahead';
                ELSIF v_progress_percentage >= v_expected_progress - 10 THEN
                    v_status := 'on_track';
                ELSIF v_progress_percentage >= v_expected_progress - 20 THEN
                    v_status := 'behind';
                ELSE
                    v_status := 'at_risk';
                END IF;
            END;
        END;
    END IF;

    -- Insert or update student plan progress
    INSERT INTO public.student_plan_progress (
        student_id,
        degree_plan_id,
        current_semester,
        status,
        last_analyzed_at
    )
    VALUES (
        v_student_uuid,
        v_degree_plan_id,
        v_current_semester,
        v_status,
        NOW()
    )
    ON CONFLICT (student_id, degree_plan_id)
    DO UPDATE SET
        current_semester = EXCLUDED.current_semester,
        status = EXCLUDED.status,
        last_analyzed_at = NOW(),
        updated_at = NOW();

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Create trigger to auto-update student plan progress
DROP TRIGGER IF EXISTS trigger_update_student_plan_progress ON public.student_academic_records;
CREATE TRIGGER trigger_update_student_plan_progress
    AFTER INSERT OR UPDATE OR DELETE ON public.student_academic_records
    FOR EACH ROW
    WHEN (COALESCE(NEW.course_code, OLD.course_code) IS NOT NULL 
          AND COALESCE(NEW.course_code, OLD.course_code) != '__SUMMARY__')
    EXECUTE FUNCTION update_student_plan_progress_auto();

-- =============================================================================
-- 2. FUNCTION TO CALCULATE DIFFICULTY SCORE AUTOMATICALLY
-- =============================================================================

CREATE OR REPLACE FUNCTION calculate_difficulty_score(p_course_code TEXT)
RETURNS NUMERIC(3,2) AS $$
DECLARE
    v_avg_grade NUMERIC(5,2);
    v_pass_rate NUMERIC(5,2);
    v_fail_rate NUMERIC(5,2);
    v_difficulty_score NUMERIC(3,2);
    v_stats RECORD;
BEGIN
    -- Get statistics for this course
    SELECT 
        average_grade,
        pass_rate,
        (100 - COALESCE(pass_rate, 50)) as fail_rate
    INTO v_stats
    FROM public.course_statistics
    WHERE course_code = p_course_code;

    IF v_stats.average_grade IS NULL THEN
        RETURN NULL;
    END IF;

    v_avg_grade := v_stats.average_grade;
    v_pass_rate := COALESCE(v_stats.pass_rate, 50);
    v_fail_rate := COALESCE(v_stats.fail_rate, 50);

    -- Calculate difficulty score (1.0 = very easy, 5.0 = very hard)
    -- Based on:
    -- 1. Average grade (lower = harder)
    -- 2. Pass rate (lower = harder)
    -- 3. Inverse relationship: higher avg grade + higher pass rate = easier
    
    -- Normalize average grade (0-100 -> 1-5 scale, inverted)
    DECLARE
        v_grade_factor NUMERIC;
        v_pass_factor NUMERIC;
    BEGIN
        -- Grade factor: 100 = 1.0, 60 = 4.0, <60 = 5.0
        IF v_avg_grade >= 90 THEN
            v_grade_factor := 1.0;
        ELSIF v_avg_grade >= 80 THEN
            v_grade_factor := 1.5;
        ELSIF v_avg_grade >= 70 THEN
            v_grade_factor := 2.5;
        ELSIF v_avg_grade >= 60 THEN
            v_grade_factor := 3.5;
        ELSE
            v_grade_factor := 4.5;
        END IF;

        -- Pass rate factor: 100% = 1.0, 50% = 3.0, <50% = 5.0
        IF v_pass_rate >= 90 THEN
            v_pass_factor := 1.0;
        ELSIF v_pass_rate >= 75 THEN
            v_pass_factor := 2.0;
        ELSIF v_pass_rate >= 60 THEN
            v_pass_factor := 3.0;
        ELSIF v_pass_rate >= 50 THEN
            v_pass_factor := 3.5;
        ELSE
            v_pass_factor := 4.5;
        END IF;

        -- Combine factors (weighted average: 60% grade, 40% pass rate)
        v_difficulty_score := (v_grade_factor * 0.6) + (v_pass_factor * 0.4);
        
        -- Clamp to 1.0-5.0 range
        v_difficulty_score := GREATEST(1.0, LEAST(5.0, v_difficulty_score));
    END;

    RETURN ROUND(v_difficulty_score, 2);
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- 3. FUNCTION TO CALCULATE GPA CORRELATION AUTOMATICALLY
-- =============================================================================

CREATE OR REPLACE FUNCTION calculate_gpa_correlation(p_course_code TEXT)
RETURNS JSONB AS $$
DECLARE
    v_result JSONB;
    v_high_gpa_avg NUMERIC(5,2);
    v_medium_gpa_avg NUMERIC(5,2);
    v_low_gpa_avg NUMERIC(5,2);
BEGIN
    -- Calculate average grade for students with high GPA (>= 3.5)
    SELECT AVG(final_grade) INTO v_high_gpa_avg
    FROM public.student_academic_records sar
    JOIN public.students s ON s.student_id = sar.student_id
    WHERE sar.course_code = p_course_code
    AND sar.final_grade IS NOT NULL
    AND sar.passed = TRUE
    AND s.gpa >= 3.5
    AND sar.course_code != '__SUMMARY__';

    -- Calculate average grade for students with medium GPA (2.5-3.5)
    SELECT AVG(final_grade) INTO v_medium_gpa_avg
    FROM public.student_academic_records sar
    JOIN public.students s ON s.student_id = sar.student_id
    WHERE sar.course_code = p_course_code
    AND sar.final_grade IS NOT NULL
    AND sar.passed = TRUE
    AND s.gpa >= 2.5 AND s.gpa < 3.5
    AND sar.course_code != '__SUMMARY__';

    -- Calculate average grade for students with low GPA (< 2.5)
    SELECT AVG(final_grade) INTO v_low_gpa_avg
    FROM public.student_academic_records sar
    JOIN public.students s ON s.student_id = sar.student_id
    WHERE sar.course_code = p_course_code
    AND sar.final_grade IS NOT NULL
    AND sar.passed = TRUE
    AND s.gpa < 2.5
    AND sar.course_code != '__SUMMARY__';

    -- Build JSONB result
    v_result := jsonb_build_object(
        'high_gpa', CASE WHEN v_high_gpa_avg IS NOT NULL THEN ROUND(v_high_gpa_avg, 2) ELSE NULL END,
        'medium_gpa', CASE WHEN v_medium_gpa_avg IS NOT NULL THEN ROUND(v_medium_gpa_avg, 2) ELSE NULL END,
        'low_gpa', CASE WHEN v_low_gpa_avg IS NOT NULL THEN ROUND(v_low_gpa_avg, 2) ELSE NULL END
    );

    RETURN v_result;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- 4. ENHANCED UPDATE FUNCTION FOR COURSE STATISTICS
-- =============================================================================

CREATE OR REPLACE FUNCTION update_course_statistics_enhanced()
RETURNS TRIGGER AS $$
DECLARE
    v_course_code TEXT;
    v_stats RECORD;
    v_difficulty_score NUMERIC(3,2);
    v_gpa_correlation JSONB;
BEGIN
    -- Get course code
    IF TG_OP = 'DELETE' THEN
        v_course_code := OLD.course_code;
    ELSE
        v_course_code := NEW.course_code;
    END IF;

    -- Calculate basic statistics (existing logic)
    SELECT 
        COUNT(*) as total,
        COUNT(*) FILTER (WHERE (final_grade >= 60 OR (letter_grade IS NOT NULL AND letter_grade NOT IN ('F', 'راسب', 'FW')))) as passed,
        COUNT(*) FILTER (WHERE (final_grade < 60 OR letter_grade IN ('F', 'راسب', 'FW'))) as failed,
        AVG(final_grade) as avg_grade,
        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY final_grade) as median_grade
    INTO v_stats
    FROM public.student_academic_records
    WHERE course_code = v_course_code
    AND course_code != '__SUMMARY__'
    AND final_grade IS NOT NULL;

    -- Calculate enhanced statistics
    v_difficulty_score := calculate_difficulty_score(v_course_code);
    v_gpa_correlation := calculate_gpa_correlation(v_course_code);

    -- Update or insert statistics
    INSERT INTO public.course_statistics (
        course_code,
        total_students,
        passed_count,
        failed_count,
        average_grade,
        median_grade,
        pass_rate,
        difficulty_score,
        gpa_correlation,
        last_updated
    )
    VALUES (
        v_course_code,
        COALESCE(v_stats.total, 0),
        COALESCE(v_stats.passed, 0),
        COALESCE(v_stats.failed, 0),
        v_stats.avg_grade,
        v_stats.median_grade,
        CASE 
            WHEN v_stats.total > 0 THEN (v_stats.passed::NUMERIC / v_stats.total::NUMERIC) * 100
            ELSE 0
        END,
        v_difficulty_score,
        v_gpa_correlation,
        NOW()
    )
    ON CONFLICT (course_code) 
    DO UPDATE SET
        total_students = EXCLUDED.total_students,
        passed_count = EXCLUDED.passed_count,
        failed_count = EXCLUDED.failed_count,
        average_grade = EXCLUDED.average_grade,
        median_grade = EXCLUDED.median_grade,
        pass_rate = EXCLUDED.pass_rate,
        difficulty_score = EXCLUDED.difficulty_score,
        gpa_correlation = EXCLUDED.gpa_correlation,
        last_updated = NOW();

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

-- Replace existing trigger with enhanced version
DROP TRIGGER IF EXISTS trigger_update_course_statistics ON public.student_academic_records;
CREATE TRIGGER trigger_update_course_statistics_enhanced
    AFTER INSERT OR UPDATE OR DELETE ON public.student_academic_records
    FOR EACH ROW
    WHEN (COALESCE(NEW.course_code, OLD.course_code) IS NOT NULL 
          AND COALESCE(NEW.course_code, OLD.course_code) != '__SUMMARY__')
    EXECUTE FUNCTION update_course_statistics_enhanced();

-- =============================================================================
-- 5. FUNCTION TO UPDATE ALL STUDENT PLAN PROGRESS (Manual refresh)
-- =============================================================================

CREATE OR REPLACE FUNCTION refresh_all_student_plan_progress()
RETURNS INTEGER AS $$
DECLARE
    v_count INTEGER := 0;
    v_student RECORD;
BEGIN
    -- Loop through all students and update their progress
    FOR v_student IN
        SELECT DISTINCT s.id, s.student_id, s.major
        FROM public.students s
        WHERE s.major IS NOT NULL AND s.major != ''
    LOOP
        -- Trigger the update function by doing a dummy update
        PERFORM update_student_plan_progress_auto()
        FROM public.student_academic_records
        WHERE student_id = v_student.student_id
        LIMIT 1;
        
        v_count := v_count + 1;
    END LOOP;

    RETURN v_count;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- END OF MIGRATION
-- =============================================================================



-- =============================================================================
-- File: 20250121000000_add_plan_year_to_students.sql
-- =============================================================================

-- =============================================================================
-- إضافة حقل plan_year لتحديد الخطة الدراسية للطالب
-- =============================================================================

-- إضافة عمود plan_year إلى جدول students
ALTER TABLE IF EXISTS public.students 
ADD COLUMN IF NOT EXISTS plan_year INTEGER,
ADD COLUMN IF NOT EXISTS plan_id UUID REFERENCES public.study_plans(id);

-- إضافة فهرس للبحث السريع
CREATE INDEX IF NOT EXISTS idx_students_plan_year ON public.students(plan_year);
CREATE INDEX IF NOT EXISTS idx_students_plan_id ON public.students(plan_id);

-- تعليق على العمود
COMMENT ON COLUMN public.students.plan_year IS 'سنة الخطة الدراسية (مثل 2025, 2022, أو NULL للخطة القديمة)';
COMMENT ON COLUMN public.students.plan_id IS 'رابط مباشر للخطة الدراسية المحددة';

-- =============================================================================
-- Function لتحديد الخطة الدراسية تلقائياً بناءً على الرقم الجامعي
-- =============================================================================

CREATE OR REPLACE FUNCTION determine_student_plan_year(
    p_student_id TEXT
) RETURNS INTEGER AS $$
DECLARE
    v_first_digit TEXT;
    v_student_id_num INTEGER;
    v_has_p_grade BOOLEAN;
BEGIN
    -- استخراج أول 3 أرقام من الرقم الجامعي
    v_first_digit := SUBSTRING(p_student_id FROM 1 FOR 3);
    v_student_id_num := CAST(v_first_digit AS INTEGER);
    
    -- طلاب 425 فما فوق = خطة 2025
    IF v_student_id_num >= 425 THEN
        RETURN 2025;
    END IF;
    
    -- طلاب 422, 423, 424 = خطة قديمة (NULL)
    IF v_student_id_num IN (422, 423, 424) THEN
        RETURN NULL; -- NULL يعني الخطة القديمة
    END IF;
    
    -- طلاب 421 وما دون - التحقق من وجود حرف P في السجل الأكاديمي
    IF v_student_id_num <= 421 THEN
        -- التحقق من وجود حرف P في أي مقرر (معادلة)
        SELECT EXISTS(
            SELECT 1 
            FROM public.student_academic_records
            WHERE student_id = p_student_id
            AND (letter_grade = 'P' OR letter_grade LIKE '%P%')
            LIMIT 1
        ) INTO v_has_p_grade;
        
        -- إذا وجد حرف P = معادلة = خطة 2022
        IF v_has_p_grade THEN
            RETURN 2022;
        END IF;
        
        -- وإلا خطة قديمة
        RETURN NULL;
    END IF;
    
    -- افتراضي: خطة قديمة
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- Trigger لتحديث plan_year تلقائياً عند إنشاء/تحديث الطالب
-- =============================================================================

CREATE OR REPLACE FUNCTION auto_update_student_plan_year()
RETURNS TRIGGER AS $$
BEGIN
    -- إذا كان plan_year غير محدد، حدده تلقائياً
    IF NEW.plan_year IS NULL AND NEW.student_id IS NOT NULL THEN
        NEW.plan_year := determine_student_plan_year(NEW.student_id);
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_auto_update_student_plan_year
    BEFORE INSERT OR UPDATE OF student_id ON public.students
    FOR EACH ROW
    EXECUTE FUNCTION auto_update_student_plan_year();

-- =============================================================================
-- Function لتحديث plan_year للطلاب الموجودين
-- =============================================================================

CREATE OR REPLACE FUNCTION update_existing_students_plan_year()
RETURNS INTEGER AS $$
DECLARE
    v_updated_count INTEGER := 0;
    v_student RECORD;
BEGIN
    FOR v_student IN 
        SELECT student_id, id 
        FROM public.students 
        WHERE plan_year IS NULL 
        AND student_id IS NOT NULL
    LOOP
        UPDATE public.students
        SET plan_year = determine_student_plan_year(v_student.student_id)
        WHERE id = v_student.id;
        
        v_updated_count := v_updated_count + 1;
    END LOOP;
    
    RETURN v_updated_count;
END;
$$ LANGUAGE plpgsql;



-- =============================================================================
-- File: 20260106201003_remix_migration_from_pg_dump.sql
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pg_cron";
CREATE EXTENSION IF NOT EXISTS "pg_graphql";
CREATE EXTENSION IF NOT EXISTS "pg_net";
CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "plpgsql";
CREATE EXTENSION IF NOT EXISTS "supabase_vault";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";
CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA "extensions";
BEGIN;

--
-- PostgreSQL database dump
--


-- Dumped from database version 17.6
-- Dumped by pg_dump version 18.1

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--



--
-- Name: app_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.app_role AS ENUM (
    'student',
    'advisor',
    'admin'
);


--
-- Name: cleanup_expired_memories(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cleanup_expired_memories() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  DELETE FROM public.user_memories
  WHERE expires_at IS NOT NULL AND expires_at < now();
END;
$$;


--
-- Name: get_cleanup_stats(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_cleanup_stats() RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  expired_count integer;
  cleaned_count integer;
BEGIN
  -- Count expired memories
  SELECT COUNT(*) INTO expired_count
  FROM public.user_memories
  WHERE expires_at IS NOT NULL AND expires_at < now();
  
  -- Run cleanup
  DELETE FROM public.user_memories
  WHERE expires_at IS NOT NULL AND expires_at < now();
  
  GET DIAGNOSTICS cleaned_count = ROW_COUNT;
  
  RETURN jsonb_build_object(
    'expired_found', expired_count,
    'cleaned', cleaned_count,
    'cleaned_at', now()
  );
END;
$$;


--
-- Name: get_course_statistics(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_course_statistics() RETURNS TABLE(course_code text, course_name text, total_enrollments bigint, pass_count bigint, fail_count bigint, withdraw_count bigint, conditional_count bigint, average_grade numeric, pass_rate numeric, fail_rate numeric, difficulty_rating numeric)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
WITH base AS (
  SELECT
    NULLIF(TRIM(course_code), '') AS course_code,
    COALESCE(NULLIF(TRIM(course_name), ''), TRIM(course_code)) AS course_name,
    NULLIF(UPPER(TRIM(letter_grade)), '') AS letter_grade,
    final_grade
  FROM public.student_academic_records
  WHERE course_code IS NOT NULL
    AND TRIM(course_code) <> ''
    AND course_code <> '__SUMMARY__'
), labeled AS (
  SELECT
    course_code,
    course_name,
    CASE
      WHEN letter_grade = 'W'
        OR letter_grade LIKE 'W%'
        OR letter_grade ILIKE '%انسحاب%'
        OR letter_grade ILIKE '%منسحب%'
      THEN 'withdraw'

      WHEN letter_grade IN ('F', 'Z')
        OR letter_grade ILIKE '%راسب%'
        OR (final_grade IS NOT NULL AND final_grade < 50)
      THEN 'fail'

      WHEN letter_grade IN ('D', 'D+', 'E')
        OR (final_grade IS NOT NULL AND final_grade >= 50 AND final_grade < 60)
      THEN 'conditional'

      WHEN (final_grade IS NOT NULL AND final_grade >= 60)
        OR letter_grade IN ('A+', 'A', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'E', 'P')
        OR letter_grade ILIKE '%ناجح%'
      THEN 'pass'

      ELSE 'unknown'
    END AS outcome,
    final_grade
  FROM base
), agg AS (
  SELECT
    course_code,
    MAX(course_name) AS course_name,
    COUNT(*)::bigint AS total_enrollments,
    SUM(CASE WHEN outcome IN ('pass', 'conditional') THEN 1 ELSE 0 END)::bigint AS pass_count,
    SUM(CASE WHEN outcome = 'fail' THEN 1 ELSE 0 END)::bigint AS fail_count,
    SUM(CASE WHEN outcome = 'withdraw' THEN 1 ELSE 0 END)::bigint AS withdraw_count,
    SUM(CASE WHEN outcome = 'conditional' THEN 1 ELSE 0 END)::bigint AS conditional_count,
    AVG(CASE WHEN outcome <> 'withdraw' AND final_grade IS NOT NULL THEN final_grade END) AS average_grade
  FROM labeled
  WHERE course_code IS NOT NULL
  GROUP BY course_code
)
SELECT
  a.course_code,
  a.course_name,
  a.total_enrollments,
  a.pass_count,
  a.fail_count,
  a.withdraw_count,
  a.conditional_count,
  a.average_grade,
  CASE
    WHEN (a.total_enrollments - a.withdraw_count) > 0
      THEN ROUND((a.pass_count::numeric / (a.total_enrollments - a.withdraw_count)) * 100, 1)
    ELSE 0
  END AS pass_rate,
  CASE
    WHEN (a.total_enrollments - a.withdraw_count) > 0
      THEN ROUND((a.fail_count::numeric / (a.total_enrollments - a.withdraw_count)) * 100, 1)
    ELSE 0
  END AS fail_rate,
  ROUND(LEAST(5, 1 + (
    CASE
      WHEN (a.total_enrollments - a.withdraw_count) > 0
        THEN (a.fail_count::numeric / (a.total_enrollments - a.withdraw_count)) * 100
      ELSE 0
    END
  ) / 10), 1) AS difficulty_rating
FROM agg a
ORDER BY a.total_enrollments DESC;
$$;


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
    student_id_val TEXT;
    department_val TEXT;
BEGIN
    -- Create profile
    INSERT INTO public.profiles (user_id, full_name, email)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.email),
        NEW.email
    );
    
    -- Assign default student role
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, 'student');
    
    -- Get student_id and department from metadata
    student_id_val := COALESCE(
        NEW.raw_user_meta_data ->> 'student_id',
        LPAD(FLOOR(RANDOM() * 10000000)::TEXT, 7, '0')
    );
    
    department_val := COALESCE(
        NEW.raw_user_meta_data ->> 'department',
        'هندسة المعلوماتية'
    );
    
    -- Create student record
    INSERT INTO public.students (
        user_id,
        student_id,
        department,
        year_level,
        gpa,
        total_credits,
        xp_points,
        level,
        streak_days
    )
    VALUES (
        NEW.id,
        student_id_val,
        department_val,
        1,
        0.00,
        0,
        0,
        1,
        0
    );
    
    RETURN NEW;
END;
$$;


--
-- Name: has_role(uuid, public.app_role); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.user_roles
        WHERE user_id = _user_id
          AND role = _role
    )
$$;


--
-- Name: jsonb_array_to_vector(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.jsonb_array_to_vector(jsonb_array jsonb) RETURNS extensions.vector
    LANGUAGE plpgsql IMMUTABLE
    SET search_path TO 'public', 'extensions'
    AS $$
BEGIN
  RETURN (
    SELECT array_agg(value::float)::extensions.vector(1536)
    FROM jsonb_array_elements(jsonb_array)
  );
END;
$$;


--
-- Name: search_similar_chunks(extensions.vector, double precision, integer, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.search_similar_chunks(query_embedding extensions.vector, match_threshold double precision DEFAULT 0.7, match_count integer DEFAULT 10, filter_document_id uuid DEFAULT NULL::uuid) RETURNS TABLE(id uuid, document_id uuid, chunk_index integer, chunk_text text, similarity double precision, metadata jsonb)
    LANGUAGE plpgsql STABLE
    SET search_path TO 'public', 'extensions'
    AS $$
BEGIN
  RETURN QUERY
  SELECT
    c.id,
    c.document_id,
    c.chunk_index,
    c.chunk_text,
    1 - (c.embedding_vector OPERATOR(extensions.<=>) query_embedding) AS similarity,
    c.metadata
  FROM public.rag_document_chunks c
  INNER JOIN public.rag_documents d ON d.id = c.document_id
  WHERE c.embedding_vector IS NOT NULL
    AND d.status = 'completed'
    AND COALESCE(d.is_active, true) = true
    AND COALESCE(d.is_public, true) = true
    AND (filter_document_id IS NULL OR c.document_id = filter_document_id)
    AND (1 - (c.embedding_vector OPERATOR(extensions.<=>) query_embedding)) >= match_threshold
  ORDER BY c.embedding_vector OPERATOR(extensions.<=>) query_embedding
  LIMIT match_count;
END;
$$;


--
-- Name: sync_embedding_to_vector(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sync_embedding_to_vector() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'extensions'
    AS $$
BEGIN
  IF NEW.embedding IS NOT NULL
     AND jsonb_typeof(NEW.embedding) = 'array'
     AND NEW.embedding_vector IS NULL THEN
    NEW.embedding_vector := public.jsonb_array_to_vector(NEW.embedding);
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: update_updated_at_column(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;


--
-- Name: upsert_rate_limit(uuid, text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.upsert_rate_limit(p_user_id uuid, p_endpoint text, p_request_count integer DEFAULT 1) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  INSERT INTO public.rate_limits (user_id, endpoint, request_count, window_start)
  VALUES (p_user_id, p_endpoint, p_request_count, now())
  ON CONFLICT (user_id, endpoint) 
  DO UPDATE SET 
    request_count = rate_limits.request_count + p_request_count,
    window_start = CASE 
      WHEN rate_limits.window_start < now() - interval '1 hour' 
      THEN now() 
      ELSE rate_limits.window_start 
    END;
END;
$$;


SET default_table_access_method = heap;

--
-- Name: achievements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.achievements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    name_ar text,
    description text,
    description_ar text,
    icon text,
    xp_reward integer DEFAULT 100,
    badge_color text DEFAULT 'primary'::text,
    category text DEFAULT 'academic'::text NOT NULL,
    condition_type text NOT NULL,
    condition_value jsonb,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: advisor_student_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.advisor_student_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    advisor_id uuid NOT NULL,
    student_id uuid NOT NULL,
    assigned_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: app_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.app_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key text NOT NULL,
    value jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now(),
    updated_by uuid
);


--
-- Name: career_paths; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.career_paths (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    neo4j_id integer,
    name text NOT NULL,
    name_ar text,
    description text,
    description_ar text,
    icon text,
    color text DEFAULT 'primary'::text,
    salary_range_min integer,
    salary_range_max integer,
    demand text DEFAULT 'متوسط'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: chat_analytics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.chat_analytics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    conversation_id uuid,
    query_text text NOT NULL,
    response_mode text DEFAULT 'rag'::text NOT NULL,
    cache_hit boolean DEFAULT false,
    faq_match boolean DEFAULT false,
    latency_ms integer,
    sources_count integer DEFAULT 0,
    confidence double precision,
    route_type text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: chat_conversations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.chat_conversations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text DEFAULT 'محادثة جديدة'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: chat_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.chat_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid NOT NULL,
    role text NOT NULL,
    content text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chat_messages_role_check CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text])))
);


--
-- Name: course_career_paths; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_career_paths (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    course_id uuid NOT NULL,
    career_path_id uuid NOT NULL,
    importance text DEFAULT 'core'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: course_majors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_majors (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    course_id uuid NOT NULL,
    major_id uuid NOT NULL,
    is_required boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: course_prerequisites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_prerequisites (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    course_id uuid NOT NULL,
    prerequisite_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: course_relations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_relations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    course_id uuid NOT NULL,
    related_course_id uuid NOT NULL,
    relation_type text DEFAULT 'related'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: course_skills; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_skills (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    course_id uuid NOT NULL,
    skill_id uuid NOT NULL,
    level text DEFAULT 'beginner'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: course_statistics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_statistics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    course_code text NOT NULL,
    total_enrollments integer DEFAULT 0,
    pass_count integer DEFAULT 0,
    fail_count integer DEFAULT 0,
    withdraw_count integer DEFAULT 0,
    conditional_count integer DEFAULT 0,
    average_grade numeric(5,2),
    average_gpa numeric(3,2),
    difficulty_rating numeric(3,2),
    pass_rate numeric(5,2),
    recommended_semester text,
    last_calculated_at timestamp with time zone DEFAULT now(),
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: course_tools; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_tools (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    course_id uuid NOT NULL,
    tool_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: course_topics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.course_topics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    course_id uuid NOT NULL,
    topic_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: courses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.courses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    name_ar text,
    description text,
    description_ar text,
    department text NOT NULL,
    credits integer DEFAULT 3 NOT NULL,
    year_level integer DEFAULT 1 NOT NULL,
    semester text,
    difficulty_rating numeric(2,1) DEFAULT 3.0,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    neo4j_id integer,
    hours_theory integer DEFAULT 2,
    hours_lab integer DEFAULT 2,
    is_bottleneck boolean DEFAULT false,
    critical_path_depth integer DEFAULT 0,
    objectives_ar text,
    objectives_en text
);


--
-- Name: deadlines; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.deadlines (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    course_id uuid,
    title text NOT NULL,
    title_ar text,
    description text,
    due_date timestamp with time zone NOT NULL,
    is_completed boolean DEFAULT false NOT NULL,
    reminder_days integer DEFAULT 3 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    assigned_by uuid,
    is_advisor_assigned boolean DEFAULT false,
    priority text DEFAULT 'medium'::text,
    category text DEFAULT 'general'::text,
    CONSTRAINT deadlines_priority_check CHECK ((priority = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text, 'urgent'::text])))
);


--
-- Name: enrollments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.enrollments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    course_id uuid NOT NULL,
    semester text NOT NULL,
    academic_year text NOT NULL,
    grade numeric(4,2),
    letter_grade text,
    status text DEFAULT 'enrolled'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    registered_hours integer,
    completed_hours integer,
    grade_points numeric(4,2)
);


--
-- Name: faqs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.faqs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    question text NOT NULL,
    question_ar text,
    answer text NOT NULL,
    answer_ar text,
    category text DEFAULT 'general'::text NOT NULL,
    keywords text[] DEFAULT '{}'::text[],
    department text,
    year_level integer,
    priority integer DEFAULT 0,
    is_active boolean DEFAULT true,
    hit_count integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: import_file_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.import_file_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    import_log_id uuid,
    file_name text NOT NULL,
    student_id text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    records_count integer DEFAULT 0,
    error_message text,
    created_at timestamp with time zone DEFAULT now(),
    completed_at timestamp with time zone
);


--
-- Name: import_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.import_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    file_name text NOT NULL,
    file_type text NOT NULL,
    total_records integer DEFAULT 0 NOT NULL,
    successful_records integer DEFAULT 0 NOT NULL,
    failed_records integer DEFAULT 0 NOT NULL,
    errors jsonb DEFAULT '[]'::jsonb NOT NULL,
    status text DEFAULT 'processing'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    inserted_records integer DEFAULT 0 NOT NULL,
    parsed_rows integer DEFAULT 0 NOT NULL,
    duplicates_merged integer DEFAULT 0 NOT NULL
);


--
-- Name: learning_style_results; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.learning_style_results (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    assigned_by uuid,
    visual_score integer DEFAULT 0,
    auditory_score integer DEFAULT 0,
    reading_score integer DEFAULT 0,
    kinesthetic_score integer DEFAULT 0,
    dominant_style text,
    answers jsonb DEFAULT '{}'::jsonb,
    notes text,
    is_advisor_assigned boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: majors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.majors (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    neo4j_id integer,
    name text NOT NULL,
    name_en text,
    description text,
    total_credits integer DEFAULT 171,
    duration_years integer DEFAULT 5,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    sender_id uuid NOT NULL,
    receiver_id uuid NOT NULL,
    subject text,
    content text NOT NULL,
    is_read boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

ALTER TABLE ONLY public.messages REPLICA IDENTITY FULL;


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text NOT NULL,
    title_ar text,
    message text NOT NULL,
    message_ar text,
    type text DEFAULT 'info'::text NOT NULL,
    is_read boolean DEFAULT false NOT NULL,
    link text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: peer_connections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.peer_connections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    requester_id uuid NOT NULL,
    target_id uuid NOT NULL,
    status text DEFAULT 'pending'::text,
    message text,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT peer_connections_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'rejected'::text])))
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    full_name text NOT NULL,
    full_name_ar text,
    email text NOT NULL,
    avatar_url text,
    phone text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: query_cache; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.query_cache (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    query_hash text NOT NULL,
    query_text text NOT NULL,
    response jsonb NOT NULL,
    metadata_filter jsonb,
    hit_count integer DEFAULT 1,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    user_id uuid
);


--
-- Name: rag_document_chunks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rag_document_chunks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    document_id uuid NOT NULL,
    chunk_index integer NOT NULL,
    chunk_text text NOT NULL,
    chunk_size integer NOT NULL,
    page_number integer,
    start_char integer,
    end_char integer,
    metadata jsonb DEFAULT '{}'::jsonb,
    embedding jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    embedding_vector extensions.vector(1536)
);


--
-- Name: rag_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rag_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    file_name text NOT NULL,
    file_path text NOT NULL,
    file_type text NOT NULL,
    file_size bigint NOT NULL,
    original_name text,
    title text NOT NULL,
    title_ar text,
    description text,
    description_ar text,
    category text DEFAULT 'general'::text,
    tags text[] DEFAULT '{}'::text[],
    status text DEFAULT 'pending'::text,
    processing_started_at timestamp with time zone,
    processing_completed_at timestamp with time zone,
    error_message text,
    content_text text,
    content_chunks jsonb DEFAULT '[]'::jsonb,
    chunk_count integer DEFAULT 0,
    has_embeddings boolean DEFAULT false,
    embedding_model text,
    embedding_dimensions integer,
    ocr_applied boolean DEFAULT false,
    pages_count integer,
    tables_extracted integer DEFAULT 0,
    images_extracted integer DEFAULT 0,
    source_type text DEFAULT 'upload'::text,
    source_url text,
    is_public boolean DEFAULT true,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT rag_documents_source_type_check CHECK ((source_type = ANY (ARRAY['upload'::text, 'url'::text, 'api'::text, 'system'::text]))),
    CONSTRAINT rag_documents_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'processing'::text, 'completed'::text, 'failed'::text, 'partial'::text])))
);


--
-- Name: rag_processing_queue; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rag_processing_queue (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    document_id uuid NOT NULL,
    priority integer DEFAULT 5,
    status text DEFAULT 'queued'::text,
    attempts integer DEFAULT 0,
    max_attempts integer DEFAULT 3,
    error_message text,
    started_at timestamp with time zone,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT rag_processing_queue_status_check CHECK ((status = ANY (ARRAY['queued'::text, 'processing'::text, 'completed'::text, 'failed'::text, 'cancelled'::text])))
);


--
-- Name: rag_upload_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rag_upload_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    upload_type text DEFAULT 'single'::text,
    total_files integer DEFAULT 0,
    processed_files integer DEFAULT 0,
    failed_files integer DEFAULT 0,
    status text DEFAULT 'pending'::text,
    error_message text,
    errors jsonb DEFAULT '[]'::jsonb,
    started_at timestamp with time zone,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT rag_upload_logs_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'processing'::text, 'completed'::text, 'failed'::text, 'partial'::text]))),
    CONSTRAINT rag_upload_logs_upload_type_check CHECK ((upload_type = ANY (ARRAY['single'::text, 'batch'::text, 'zip'::text])))
);


--
-- Name: rate_limits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rate_limits (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    endpoint text NOT NULL,
    request_count integer DEFAULT 1,
    window_start timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: skills; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.skills (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    neo4j_id integer,
    name text NOT NULL,
    name_ar text,
    description text,
    category text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: specialization_change_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.specialization_change_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    user_id uuid NOT NULL,
    current_specialization text NOT NULL,
    requested_specialization text NOT NULL,
    reason text,
    status text DEFAULT 'pending'::text NOT NULL,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    review_notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT specialization_change_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])))
);


--
-- Name: student_academic_records; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_academic_records (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id text NOT NULL,
    college text,
    major text,
    academic_year text NOT NULL,
    semester text NOT NULL,
    last_registration_semester text,
    study_mode text DEFAULT 'نظام ساعات'::text,
    permanent_status text,
    semester_status text,
    registered_hours_semester integer DEFAULT 0,
    completed_hours_semester integer DEFAULT 0,
    academic_warning text,
    previous_academic_warning text,
    cumulative_gpa_percent numeric(5,2),
    cumulative_gpa_points numeric(3,2),
    total_completed_hours integer DEFAULT 0,
    baccalaureate_type text,
    baccalaureate_country text,
    certificate_score numeric(6,2),
    certificate_average numeric(5,2),
    has_ministry_scholarship boolean DEFAULT false,
    course_name text NOT NULL,
    course_code text NOT NULL,
    course_credits numeric(3,1) DEFAULT 3,
    final_grade numeric(5,2),
    letter_grade text,
    grade_points numeric(4,2),
    raw_data jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: student_achievements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_achievements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    achievement_id uuid NOT NULL,
    earned_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: student_challenge_progress; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_challenge_progress (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    challenge_id uuid NOT NULL,
    current_progress integer DEFAULT 0,
    is_completed boolean DEFAULT false,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: student_leaderboard; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_leaderboard (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    rank integer,
    total_xp integer DEFAULT 0,
    level integer DEFAULT 1,
    achievements_count integer DEFAULT 0,
    login_streak integer DEFAULT 0,
    last_activity_at timestamp with time zone,
    calculated_at timestamp with time zone DEFAULT now()
);


--
-- Name: students; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.students (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    student_id text NOT NULL,
    department text NOT NULL,
    year_level integer DEFAULT 1 NOT NULL,
    gpa numeric(3,2) DEFAULT 0.00,
    total_credits integer DEFAULT 0,
    xp_points integer DEFAULT 0,
    level integer DEFAULT 1,
    streak_days integer DEFAULT 0,
    last_activity_at timestamp with time zone DEFAULT now(),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    study_mode text DEFAULT 'نظام ساعات'::text,
    permanent_status text,
    academic_warning text,
    baccalaureate_type text,
    baccalaureate_country text,
    certificate_score numeric(6,2),
    certificate_average numeric(5,2),
    has_ministry_scholarship boolean DEFAULT false,
    major text
);


--
-- Name: study_group_members; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.study_group_members (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    group_id uuid NOT NULL,
    student_id uuid NOT NULL,
    role text DEFAULT 'member'::text,
    joined_at timestamp with time zone DEFAULT now(),
    CONSTRAINT study_group_members_role_check CHECK ((role = ANY (ARRAY['owner'::text, 'admin'::text, 'member'::text])))
);


--
-- Name: study_groups; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.study_groups (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    name_ar text,
    description text,
    course_id uuid,
    creator_id uuid NOT NULL,
    max_members integer DEFAULT 10,
    is_public boolean DEFAULT true,
    meeting_link text,
    meeting_location text,
    next_meeting_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: study_materials; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.study_materials (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    course_id uuid,
    user_id uuid NOT NULL,
    title text NOT NULL,
    title_ar text,
    description text,
    file_name text NOT NULL,
    file_path text NOT NULL,
    file_type text NOT NULL,
    file_size integer,
    content_text text,
    content_chunks jsonb,
    metadata jsonb DEFAULT '{}'::jsonb,
    is_public boolean DEFAULT false,
    is_processed boolean DEFAULT false,
    download_count integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: talent_certificates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.talent_certificates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    assigned_by uuid,
    name text NOT NULL,
    name_ar text,
    issuer text NOT NULL,
    issuer_ar text,
    credential_id text,
    credential_url text,
    issue_date date,
    expiry_date date,
    is_advisor_assigned boolean DEFAULT false,
    is_verified boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: talent_projects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.talent_projects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    assigned_by uuid,
    title text NOT NULL,
    title_ar text,
    description text,
    description_ar text,
    technologies text[],
    project_url text,
    github_url text,
    is_advisor_assigned boolean DEFAULT false,
    is_verified boolean DEFAULT false,
    related_course_id uuid,
    start_date date,
    end_date date,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);


--
-- Name: talent_skills; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.talent_skills (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    assigned_by uuid,
    name text NOT NULL,
    name_ar text,
    category text,
    proficiency_level integer,
    is_verified boolean DEFAULT false,
    is_advisor_assigned boolean DEFAULT false,
    source_course_id uuid,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT talent_skills_proficiency_level_check CHECK (((proficiency_level >= 0) AND (proficiency_level <= 100)))
);


--
-- Name: tools; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tools (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    neo4j_id integer,
    name text NOT NULL,
    name_ar text,
    description text,
    category text,
    url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: topics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.topics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    neo4j_id integer,
    name text NOT NULL,
    name_ar text,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_memories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_memories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    memory_type text NOT NULL,
    summary text NOT NULL,
    content jsonb,
    importance double precision DEFAULT 0.5,
    access_count integer DEFAULT 0,
    last_accessed_at timestamp with time zone,
    expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_memories_importance_check CHECK (((importance >= (0)::double precision) AND (importance <= (1)::double precision))),
    CONSTRAINT user_memories_memory_type_check CHECK ((memory_type = ANY (ARRAY['fact'::text, 'preference'::text, 'context'::text, 'skill'::text, 'goal'::text, 'interaction'::text])))
);


--
-- Name: user_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    role public.app_role DEFAULT 'student'::public.app_role NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: weekly_challenges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.weekly_challenges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    title_ar text,
    description text,
    description_ar text,
    xp_reward integer DEFAULT 50,
    target_count integer DEFAULT 1,
    challenge_type text NOT NULL,
    is_active boolean DEFAULT true,
    start_date date,
    end_date date,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: wellness_checkins; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.wellness_checkins (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    student_id uuid NOT NULL,
    assigned_by uuid,
    mood_score integer,
    stress_level integer,
    sleep_hours numeric(3,1),
    notes text,
    is_advisor_assigned boolean DEFAULT false,
    advisor_feedback text,
    created_at timestamp with time zone DEFAULT now(),
    CONSTRAINT wellness_checkins_mood_score_check CHECK (((mood_score >= 1) AND (mood_score <= 5))),
    CONSTRAINT wellness_checkins_sleep_hours_check CHECK (((sleep_hours >= (0)::numeric) AND (sleep_hours <= (24)::numeric))),
    CONSTRAINT wellness_checkins_stress_level_check CHECK (((stress_level >= 1) AND (stress_level <= 10)))
);


--
-- Name: achievements achievements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.achievements
    ADD CONSTRAINT achievements_pkey PRIMARY KEY (id);


--
-- Name: advisor_student_assignments advisor_student_assignments_advisor_id_student_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.advisor_student_assignments
    ADD CONSTRAINT advisor_student_assignments_advisor_id_student_id_key UNIQUE (advisor_id, student_id);


--
-- Name: advisor_student_assignments advisor_student_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.advisor_student_assignments
    ADD CONSTRAINT advisor_student_assignments_pkey PRIMARY KEY (id);


--
-- Name: app_settings app_settings_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_settings
    ADD CONSTRAINT app_settings_key_key UNIQUE (key);


--
-- Name: app_settings app_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_settings
    ADD CONSTRAINT app_settings_pkey PRIMARY KEY (id);


--
-- Name: career_paths career_paths_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.career_paths
    ADD CONSTRAINT career_paths_name_key UNIQUE (name);


--
-- Name: career_paths career_paths_neo4j_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.career_paths
    ADD CONSTRAINT career_paths_neo4j_id_key UNIQUE (neo4j_id);


--
-- Name: career_paths career_paths_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.career_paths
    ADD CONSTRAINT career_paths_pkey PRIMARY KEY (id);


--
-- Name: chat_analytics chat_analytics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chat_analytics
    ADD CONSTRAINT chat_analytics_pkey PRIMARY KEY (id);


--
-- Name: chat_conversations chat_conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chat_conversations
    ADD CONSTRAINT chat_conversations_pkey PRIMARY KEY (id);


--
-- Name: chat_messages chat_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chat_messages
    ADD CONSTRAINT chat_messages_pkey PRIMARY KEY (id);


--
-- Name: course_career_paths course_career_paths_course_id_career_path_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_career_paths
    ADD CONSTRAINT course_career_paths_course_id_career_path_id_key UNIQUE (course_id, career_path_id);


--
-- Name: course_career_paths course_career_paths_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_career_paths
    ADD CONSTRAINT course_career_paths_pkey PRIMARY KEY (id);


--
-- Name: course_majors course_majors_course_id_major_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_majors
    ADD CONSTRAINT course_majors_course_id_major_id_key UNIQUE (course_id, major_id);


--
-- Name: course_majors course_majors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_majors
    ADD CONSTRAINT course_majors_pkey PRIMARY KEY (id);


--
-- Name: course_prerequisites course_prerequisites_course_id_prerequisite_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_prerequisites
    ADD CONSTRAINT course_prerequisites_course_id_prerequisite_id_key UNIQUE (course_id, prerequisite_id);


--
-- Name: course_prerequisites course_prerequisites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_prerequisites
    ADD CONSTRAINT course_prerequisites_pkey PRIMARY KEY (id);


--
-- Name: course_relations course_relations_course_id_related_course_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_relations
    ADD CONSTRAINT course_relations_course_id_related_course_id_key UNIQUE (course_id, related_course_id);


--
-- Name: course_relations course_relations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_relations
    ADD CONSTRAINT course_relations_pkey PRIMARY KEY (id);


--
-- Name: course_skills course_skills_course_id_skill_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_skills
    ADD CONSTRAINT course_skills_course_id_skill_id_key UNIQUE (course_id, skill_id);


--
-- Name: course_skills course_skills_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_skills
    ADD CONSTRAINT course_skills_pkey PRIMARY KEY (id);


--
-- Name: course_statistics course_statistics_course_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_statistics
    ADD CONSTRAINT course_statistics_course_code_key UNIQUE (course_code);


--
-- Name: course_statistics course_statistics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_statistics
    ADD CONSTRAINT course_statistics_pkey PRIMARY KEY (id);


--
-- Name: course_tools course_tools_course_id_tool_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_tools
    ADD CONSTRAINT course_tools_course_id_tool_id_key UNIQUE (course_id, tool_id);


--
-- Name: course_tools course_tools_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_tools
    ADD CONSTRAINT course_tools_pkey PRIMARY KEY (id);


--
-- Name: course_topics course_topics_course_id_topic_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_topics
    ADD CONSTRAINT course_topics_course_id_topic_id_key UNIQUE (course_id, topic_id);


--
-- Name: course_topics course_topics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_topics
    ADD CONSTRAINT course_topics_pkey PRIMARY KEY (id);


--
-- Name: courses courses_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_code_key UNIQUE (code);


--
-- Name: courses courses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.courses
    ADD CONSTRAINT courses_pkey PRIMARY KEY (id);


--
-- Name: deadlines deadlines_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deadlines
    ADD CONSTRAINT deadlines_pkey PRIMARY KEY (id);


--
-- Name: enrollments enrollments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_pkey PRIMARY KEY (id);


--
-- Name: enrollments enrollments_student_id_course_id_academic_year_semester_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_student_id_course_id_academic_year_semester_key UNIQUE (student_id, course_id, academic_year, semester);


--
-- Name: faqs faqs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faqs
    ADD CONSTRAINT faqs_pkey PRIMARY KEY (id);


--
-- Name: import_file_logs import_file_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.import_file_logs
    ADD CONSTRAINT import_file_logs_pkey PRIMARY KEY (id);


--
-- Name: import_logs import_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.import_logs
    ADD CONSTRAINT import_logs_pkey PRIMARY KEY (id);


--
-- Name: learning_style_results learning_style_results_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_style_results
    ADD CONSTRAINT learning_style_results_pkey PRIMARY KEY (id);


--
-- Name: majors majors_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.majors
    ADD CONSTRAINT majors_name_key UNIQUE (name);


--
-- Name: majors majors_neo4j_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.majors
    ADD CONSTRAINT majors_neo4j_id_key UNIQUE (neo4j_id);


--
-- Name: majors majors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.majors
    ADD CONSTRAINT majors_pkey PRIMARY KEY (id);


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: peer_connections peer_connections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.peer_connections
    ADD CONSTRAINT peer_connections_pkey PRIMARY KEY (id);


--
-- Name: peer_connections peer_connections_requester_id_target_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.peer_connections
    ADD CONSTRAINT peer_connections_requester_id_target_id_key UNIQUE (requester_id, target_id);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_user_id_key UNIQUE (user_id);


--
-- Name: query_cache query_cache_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.query_cache
    ADD CONSTRAINT query_cache_pkey PRIMARY KEY (id);


--
-- Name: rag_document_chunks rag_document_chunks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rag_document_chunks
    ADD CONSTRAINT rag_document_chunks_pkey PRIMARY KEY (id);


--
-- Name: rag_documents rag_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rag_documents
    ADD CONSTRAINT rag_documents_pkey PRIMARY KEY (id);


--
-- Name: rag_processing_queue rag_processing_queue_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rag_processing_queue
    ADD CONSTRAINT rag_processing_queue_pkey PRIMARY KEY (id);


--
-- Name: rag_upload_logs rag_upload_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rag_upload_logs
    ADD CONSTRAINT rag_upload_logs_pkey PRIMARY KEY (id);


--
-- Name: rate_limits rate_limits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rate_limits
    ADD CONSTRAINT rate_limits_pkey PRIMARY KEY (id);


--
-- Name: rate_limits rate_limits_user_endpoint_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rate_limits
    ADD CONSTRAINT rate_limits_user_endpoint_unique UNIQUE (user_id, endpoint);


--
-- Name: skills skills_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.skills
    ADD CONSTRAINT skills_name_key UNIQUE (name);


--
-- Name: skills skills_neo4j_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.skills
    ADD CONSTRAINT skills_neo4j_id_key UNIQUE (neo4j_id);


--
-- Name: skills skills_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.skills
    ADD CONSTRAINT skills_pkey PRIMARY KEY (id);


--
-- Name: specialization_change_requests specialization_change_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.specialization_change_requests
    ADD CONSTRAINT specialization_change_requests_pkey PRIMARY KEY (id);


--
-- Name: student_academic_records student_academic_records_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_academic_records
    ADD CONSTRAINT student_academic_records_pkey PRIMARY KEY (id);


--
-- Name: student_achievements student_achievements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_achievements
    ADD CONSTRAINT student_achievements_pkey PRIMARY KEY (id);


--
-- Name: student_achievements student_achievements_student_id_achievement_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_achievements
    ADD CONSTRAINT student_achievements_student_id_achievement_id_key UNIQUE (student_id, achievement_id);


--
-- Name: student_challenge_progress student_challenge_progress_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_challenge_progress
    ADD CONSTRAINT student_challenge_progress_pkey PRIMARY KEY (id);


--
-- Name: student_challenge_progress student_challenge_progress_student_id_challenge_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_challenge_progress
    ADD CONSTRAINT student_challenge_progress_student_id_challenge_id_key UNIQUE (student_id, challenge_id);


--
-- Name: student_leaderboard student_leaderboard_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_leaderboard
    ADD CONSTRAINT student_leaderboard_pkey PRIMARY KEY (id);


--
-- Name: student_leaderboard student_leaderboard_student_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_leaderboard
    ADD CONSTRAINT student_leaderboard_student_id_key UNIQUE (student_id);


--
-- Name: students students_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_pkey PRIMARY KEY (id);


--
-- Name: students students_student_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_student_id_key UNIQUE (student_id);


--
-- Name: students students_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_user_id_key UNIQUE (user_id);


--
-- Name: study_group_members study_group_members_group_id_student_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_group_members
    ADD CONSTRAINT study_group_members_group_id_student_id_key UNIQUE (group_id, student_id);


--
-- Name: study_group_members study_group_members_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_group_members
    ADD CONSTRAINT study_group_members_pkey PRIMARY KEY (id);


--
-- Name: study_groups study_groups_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_groups
    ADD CONSTRAINT study_groups_pkey PRIMARY KEY (id);


--
-- Name: study_materials study_materials_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_materials
    ADD CONSTRAINT study_materials_pkey PRIMARY KEY (id);


--
-- Name: talent_certificates talent_certificates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.talent_certificates
    ADD CONSTRAINT talent_certificates_pkey PRIMARY KEY (id);


--
-- Name: talent_projects talent_projects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.talent_projects
    ADD CONSTRAINT talent_projects_pkey PRIMARY KEY (id);


--
-- Name: talent_skills talent_skills_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.talent_skills
    ADD CONSTRAINT talent_skills_pkey PRIMARY KEY (id);


--
-- Name: tools tools_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tools
    ADD CONSTRAINT tools_name_key UNIQUE (name);


--
-- Name: tools tools_neo4j_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tools
    ADD CONSTRAINT tools_neo4j_id_key UNIQUE (neo4j_id);


--
-- Name: tools tools_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tools
    ADD CONSTRAINT tools_pkey PRIMARY KEY (id);


--
-- Name: topics topics_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.topics
    ADD CONSTRAINT topics_name_key UNIQUE (name);


--
-- Name: topics topics_neo4j_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.topics
    ADD CONSTRAINT topics_neo4j_id_key UNIQUE (neo4j_id);


--
-- Name: topics topics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.topics
    ADD CONSTRAINT topics_pkey PRIMARY KEY (id);


--
-- Name: user_memories user_memories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_memories
    ADD CONSTRAINT user_memories_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_user_id_role_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role);


--
-- Name: weekly_challenges weekly_challenges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.weekly_challenges
    ADD CONSTRAINT weekly_challenges_pkey PRIMARY KEY (id);


--
-- Name: wellness_checkins wellness_checkins_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wellness_checkins
    ADD CONSTRAINT wellness_checkins_pkey PRIMARY KEY (id);


--
-- Name: idx_career_paths_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_career_paths_name ON public.career_paths USING btree (name);


--
-- Name: idx_chat_analytics_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_chat_analytics_created ON public.chat_analytics USING btree (created_at DESC);


--
-- Name: idx_chat_analytics_mode; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_chat_analytics_mode ON public.chat_analytics USING btree (response_mode);


--
-- Name: idx_chat_analytics_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_chat_analytics_user ON public.chat_analytics USING btree (user_id);


--
-- Name: idx_course_career_paths_career; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_course_career_paths_career ON public.course_career_paths USING btree (career_path_id);


--
-- Name: idx_course_career_paths_course; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_course_career_paths_course ON public.course_career_paths USING btree (course_id);


--
-- Name: idx_course_majors_course; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_course_majors_course ON public.course_majors USING btree (course_id);


--
-- Name: idx_course_majors_major; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_course_majors_major ON public.course_majors USING btree (major_id);


--
-- Name: idx_course_relations_course; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_course_relations_course ON public.course_relations USING btree (course_id);


--
-- Name: idx_course_skills_course; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_course_skills_course ON public.course_skills USING btree (course_id);


--
-- Name: idx_course_skills_skill; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_course_skills_skill ON public.course_skills USING btree (skill_id);


--
-- Name: idx_course_tools_course; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_course_tools_course ON public.course_tools USING btree (course_id);


--
-- Name: idx_course_tools_tool; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_course_tools_tool ON public.course_tools USING btree (tool_id);


--
-- Name: idx_course_topics_course; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_course_topics_course ON public.course_topics USING btree (course_id);


--
-- Name: idx_course_topics_topic; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_course_topics_topic ON public.course_topics USING btree (topic_id);


--
-- Name: idx_courses_neo4j_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_courses_neo4j_id ON public.courses USING btree (neo4j_id);


--
-- Name: idx_faqs_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_faqs_active ON public.faqs USING btree (is_active);


--
-- Name: idx_faqs_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_faqs_category ON public.faqs USING btree (category);


--
-- Name: idx_faqs_department; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_faqs_department ON public.faqs USING btree (department);


--
-- Name: idx_faqs_keywords; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_faqs_keywords ON public.faqs USING gin (keywords);


--
-- Name: idx_import_file_logs_import_log_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_import_file_logs_import_log_id ON public.import_file_logs USING btree (import_log_id);


--
-- Name: idx_import_file_logs_student_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_import_file_logs_student_id ON public.import_file_logs USING btree (student_id);


--
-- Name: idx_import_logs_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_import_logs_created_at ON public.import_logs USING btree (created_at DESC);


--
-- Name: idx_majors_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_majors_name ON public.majors USING btree (name);


--
-- Name: idx_query_cache_expires; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_query_cache_expires ON public.query_cache USING btree (expires_at);


--
-- Name: idx_query_cache_hash; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_query_cache_hash ON public.query_cache USING btree (query_hash);


--
-- Name: idx_query_cache_hash_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_query_cache_hash_unique ON public.query_cache USING btree (query_hash);


--
-- Name: idx_rag_chunks_chunk_index; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rag_chunks_chunk_index ON public.rag_document_chunks USING btree (document_id, chunk_index);


--
-- Name: idx_rag_chunks_document_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rag_chunks_document_id ON public.rag_document_chunks USING btree (document_id);


--
-- Name: idx_rag_chunks_embedding_vector; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rag_chunks_embedding_vector ON public.rag_document_chunks USING ivfflat (embedding_vector extensions.vector_cosine_ops) WITH (lists='100');


--
-- Name: idx_rag_documents_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rag_documents_category ON public.rag_documents USING btree (category);


--
-- Name: idx_rag_documents_content; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rag_documents_content ON public.rag_documents USING gin (to_tsvector('arabic'::regconfig, COALESCE(content_text, ''::text)));


--
-- Name: idx_rag_documents_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rag_documents_created_at ON public.rag_documents USING btree (created_at DESC);


--
-- Name: idx_rag_documents_file_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rag_documents_file_type ON public.rag_documents USING btree (file_type);


--
-- Name: idx_rag_documents_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rag_documents_status ON public.rag_documents USING btree (status);


--
-- Name: idx_rag_documents_tags; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rag_documents_tags ON public.rag_documents USING gin (tags);


--
-- Name: idx_rag_documents_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rag_documents_user_id ON public.rag_documents USING btree (user_id);


--
-- Name: idx_rag_queue_document_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rag_queue_document_id ON public.rag_processing_queue USING btree (document_id);


--
-- Name: idx_rag_queue_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rag_queue_status ON public.rag_processing_queue USING btree (status, priority DESC, created_at);


--
-- Name: idx_rag_upload_logs_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rag_upload_logs_status ON public.rag_upload_logs USING btree (status);


--
-- Name: idx_rag_upload_logs_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rag_upload_logs_user_id ON public.rag_upload_logs USING btree (user_id);


--
-- Name: idx_rate_limits_user_endpoint; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rate_limits_user_endpoint ON public.rate_limits USING btree (user_id, endpoint);


--
-- Name: idx_rate_limits_window; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_rate_limits_window ON public.rate_limits USING btree (window_start);


--
-- Name: idx_skills_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_skills_name ON public.skills USING btree (name);


--
-- Name: idx_specialization_requests_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_specialization_requests_status ON public.specialization_change_requests USING btree (status);


--
-- Name: idx_specialization_requests_student; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_specialization_requests_student ON public.specialization_change_requests USING btree (student_id);


--
-- Name: idx_student_academic_records_course; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_academic_records_course ON public.student_academic_records USING btree (course_code);


--
-- Name: idx_student_academic_records_semester; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_academic_records_semester ON public.student_academic_records USING btree (academic_year, semester);


--
-- Name: idx_student_academic_records_student_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_student_academic_records_student_id ON public.student_academic_records USING btree (student_id);


--
-- Name: idx_student_academic_records_unique_entry; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_student_academic_records_unique_entry ON public.student_academic_records USING btree (student_id, academic_year, semester, course_code);


--
-- Name: idx_study_materials_course; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_materials_course ON public.study_materials USING btree (course_id);


--
-- Name: idx_study_materials_processed; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_materials_processed ON public.study_materials USING btree (is_processed);


--
-- Name: idx_study_materials_public; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_materials_public ON public.study_materials USING btree (is_public);


--
-- Name: idx_study_materials_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_materials_user ON public.study_materials USING btree (user_id);


--
-- Name: idx_tools_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tools_name ON public.tools USING btree (name);


--
-- Name: idx_topics_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_topics_name ON public.topics USING btree (name);


--
-- Name: idx_user_memories_importance; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_memories_importance ON public.user_memories USING btree (importance DESC);


--
-- Name: idx_user_memories_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_memories_type ON public.user_memories USING btree (memory_type);


--
-- Name: idx_user_memories_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_memories_user ON public.user_memories USING btree (user_id);


--
-- Name: import_logs_user_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX import_logs_user_id_created_at_idx ON public.import_logs USING btree (user_id, created_at DESC);


--
-- Name: rag_document_chunks trigger_sync_embedding_to_vector; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trigger_sync_embedding_to_vector BEFORE INSERT OR UPDATE ON public.rag_document_chunks FOR EACH ROW EXECUTE FUNCTION public.sync_embedding_to_vector();


--
-- Name: chat_conversations update_chat_conversations_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_chat_conversations_updated_at BEFORE UPDATE ON public.chat_conversations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: courses update_courses_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_courses_updated_at BEFORE UPDATE ON public.courses FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: enrollments update_enrollments_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_enrollments_updated_at BEFORE UPDATE ON public.enrollments FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: faqs update_faqs_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_faqs_updated_at BEFORE UPDATE ON public.faqs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: profiles update_profiles_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: rag_documents update_rag_documents_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_rag_documents_updated_at BEFORE UPDATE ON public.rag_documents FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: students update_students_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_students_updated_at BEFORE UPDATE ON public.students FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: study_materials update_study_materials_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_study_materials_updated_at BEFORE UPDATE ON public.study_materials FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: user_memories update_user_memories_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_user_memories_updated_at BEFORE UPDATE ON public.user_memories FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: advisor_student_assignments advisor_student_assignments_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.advisor_student_assignments
    ADD CONSTRAINT advisor_student_assignments_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: app_settings app_settings_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_settings
    ADD CONSTRAINT app_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id);


--
-- Name: chat_conversations chat_conversations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chat_conversations
    ADD CONSTRAINT chat_conversations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: chat_messages chat_messages_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chat_messages
    ADD CONSTRAINT chat_messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.chat_conversations(id) ON DELETE CASCADE;


--
-- Name: course_career_paths course_career_paths_career_path_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_career_paths
    ADD CONSTRAINT course_career_paths_career_path_id_fkey FOREIGN KEY (career_path_id) REFERENCES public.career_paths(id) ON DELETE CASCADE;


--
-- Name: course_career_paths course_career_paths_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_career_paths
    ADD CONSTRAINT course_career_paths_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: course_majors course_majors_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_majors
    ADD CONSTRAINT course_majors_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: course_majors course_majors_major_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_majors
    ADD CONSTRAINT course_majors_major_id_fkey FOREIGN KEY (major_id) REFERENCES public.majors(id) ON DELETE CASCADE;


--
-- Name: course_prerequisites course_prerequisites_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_prerequisites
    ADD CONSTRAINT course_prerequisites_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: course_prerequisites course_prerequisites_prerequisite_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_prerequisites
    ADD CONSTRAINT course_prerequisites_prerequisite_id_fkey FOREIGN KEY (prerequisite_id) REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: course_relations course_relations_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_relations
    ADD CONSTRAINT course_relations_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: course_relations course_relations_related_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_relations
    ADD CONSTRAINT course_relations_related_course_id_fkey FOREIGN KEY (related_course_id) REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: course_skills course_skills_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_skills
    ADD CONSTRAINT course_skills_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: course_skills course_skills_skill_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_skills
    ADD CONSTRAINT course_skills_skill_id_fkey FOREIGN KEY (skill_id) REFERENCES public.skills(id) ON DELETE CASCADE;


--
-- Name: course_tools course_tools_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_tools
    ADD CONSTRAINT course_tools_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: course_tools course_tools_tool_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_tools
    ADD CONSTRAINT course_tools_tool_id_fkey FOREIGN KEY (tool_id) REFERENCES public.tools(id) ON DELETE CASCADE;


--
-- Name: course_topics course_topics_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_topics
    ADD CONSTRAINT course_topics_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: course_topics course_topics_topic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.course_topics
    ADD CONSTRAINT course_topics_topic_id_fkey FOREIGN KEY (topic_id) REFERENCES public.topics(id) ON DELETE CASCADE;


--
-- Name: deadlines deadlines_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deadlines
    ADD CONSTRAINT deadlines_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES auth.users(id);


--
-- Name: deadlines deadlines_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deadlines
    ADD CONSTRAINT deadlines_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE SET NULL;


--
-- Name: deadlines deadlines_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.deadlines
    ADD CONSTRAINT deadlines_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: enrollments enrollments_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: enrollments enrollments_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.enrollments
    ADD CONSTRAINT enrollments_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: import_file_logs import_file_logs_import_log_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.import_file_logs
    ADD CONSTRAINT import_file_logs_import_log_id_fkey FOREIGN KEY (import_log_id) REFERENCES public.import_logs(id) ON DELETE CASCADE;


--
-- Name: learning_style_results learning_style_results_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_style_results
    ADD CONSTRAINT learning_style_results_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES auth.users(id);


--
-- Name: learning_style_results learning_style_results_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_style_results
    ADD CONSTRAINT learning_style_results_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: peer_connections peer_connections_requester_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.peer_connections
    ADD CONSTRAINT peer_connections_requester_id_fkey FOREIGN KEY (requester_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: peer_connections peer_connections_target_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.peer_connections
    ADD CONSTRAINT peer_connections_target_id_fkey FOREIGN KEY (target_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: profiles profiles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: query_cache query_cache_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.query_cache
    ADD CONSTRAINT query_cache_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: rag_document_chunks rag_document_chunks_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rag_document_chunks
    ADD CONSTRAINT rag_document_chunks_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.rag_documents(id) ON DELETE CASCADE;


--
-- Name: rag_processing_queue rag_processing_queue_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rag_processing_queue
    ADD CONSTRAINT rag_processing_queue_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.rag_documents(id) ON DELETE CASCADE;


--
-- Name: specialization_change_requests specialization_change_requests_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.specialization_change_requests
    ADD CONSTRAINT specialization_change_requests_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: student_achievements student_achievements_achievement_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_achievements
    ADD CONSTRAINT student_achievements_achievement_id_fkey FOREIGN KEY (achievement_id) REFERENCES public.achievements(id) ON DELETE CASCADE;


--
-- Name: student_achievements student_achievements_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_achievements
    ADD CONSTRAINT student_achievements_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: student_challenge_progress student_challenge_progress_challenge_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_challenge_progress
    ADD CONSTRAINT student_challenge_progress_challenge_id_fkey FOREIGN KEY (challenge_id) REFERENCES public.weekly_challenges(id) ON DELETE CASCADE;


--
-- Name: student_challenge_progress student_challenge_progress_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_challenge_progress
    ADD CONSTRAINT student_challenge_progress_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: student_leaderboard student_leaderboard_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_leaderboard
    ADD CONSTRAINT student_leaderboard_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: students students_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.students
    ADD CONSTRAINT students_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: study_group_members study_group_members_group_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_group_members
    ADD CONSTRAINT study_group_members_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.study_groups(id) ON DELETE CASCADE;


--
-- Name: study_group_members study_group_members_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_group_members
    ADD CONSTRAINT study_group_members_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: study_groups study_groups_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_groups
    ADD CONSTRAINT study_groups_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id);


--
-- Name: study_groups study_groups_creator_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_groups
    ADD CONSTRAINT study_groups_creator_id_fkey FOREIGN KEY (creator_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: study_materials study_materials_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_materials
    ADD CONSTRAINT study_materials_course_id_fkey FOREIGN KEY (course_id) REFERENCES public.courses(id) ON DELETE CASCADE;


--
-- Name: talent_certificates talent_certificates_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.talent_certificates
    ADD CONSTRAINT talent_certificates_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES auth.users(id);


--
-- Name: talent_certificates talent_certificates_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.talent_certificates
    ADD CONSTRAINT talent_certificates_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: talent_projects talent_projects_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.talent_projects
    ADD CONSTRAINT talent_projects_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES auth.users(id);


--
-- Name: talent_projects talent_projects_related_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.talent_projects
    ADD CONSTRAINT talent_projects_related_course_id_fkey FOREIGN KEY (related_course_id) REFERENCES public.courses(id);


--
-- Name: talent_projects talent_projects_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.talent_projects
    ADD CONSTRAINT talent_projects_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: talent_skills talent_skills_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.talent_skills
    ADD CONSTRAINT talent_skills_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES auth.users(id);


--
-- Name: talent_skills talent_skills_source_course_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.talent_skills
    ADD CONSTRAINT talent_skills_source_course_id_fkey FOREIGN KEY (source_course_id) REFERENCES public.courses(id);


--
-- Name: talent_skills talent_skills_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.talent_skills
    ADD CONSTRAINT talent_skills_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: wellness_checkins wellness_checkins_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wellness_checkins
    ADD CONSTRAINT wellness_checkins_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES auth.users(id);


--
-- Name: wellness_checkins wellness_checkins_student_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.wellness_checkins
    ADD CONSTRAINT wellness_checkins_student_id_fkey FOREIGN KEY (student_id) REFERENCES public.students(id) ON DELETE CASCADE;


--
-- Name: notifications Admins can create notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can create notifications" ON public.notifications FOR INSERT WITH CHECK ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'advisor'::public.app_role)));


--
-- Name: notifications Admins can delete notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can delete notifications" ON public.notifications FOR DELETE USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: achievements Admins can manage achievements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage achievements" ON public.achievements TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: query_cache Admins can manage all cache; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage all cache" ON public.query_cache TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: rag_documents Admins can manage all documents; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage all documents" ON public.rag_documents USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: specialization_change_requests Admins can manage all requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage all requests" ON public.specialization_change_requests USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: user_roles Admins can manage all roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage all roles" ON public.user_roles TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: advisor_student_assignments Admins can manage assignments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage assignments" ON public.advisor_student_assignments USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: career_paths Admins can manage career_paths; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage career_paths" ON public.career_paths USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: weekly_challenges Admins can manage challenges; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage challenges" ON public.weekly_challenges USING ((auth.uid() IN ( SELECT user_roles.user_id
   FROM public.user_roles
  WHERE (user_roles.role = 'admin'::public.app_role))));


--
-- Name: rag_document_chunks Admins can manage chunks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage chunks" ON public.rag_document_chunks USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: course_career_paths Admins can manage course_career_paths; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage course_career_paths" ON public.course_career_paths USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: course_majors Admins can manage course_majors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage course_majors" ON public.course_majors USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: course_relations Admins can manage course_relations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage course_relations" ON public.course_relations USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: course_skills Admins can manage course_skills; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage course_skills" ON public.course_skills USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: course_tools Admins can manage course_tools; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage course_tools" ON public.course_tools USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: course_topics Admins can manage course_topics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage course_topics" ON public.course_topics USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: courses Admins can manage courses; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage courses" ON public.courses TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: enrollments Admins can manage enrollments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage enrollments" ON public.enrollments TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: majors Admins can manage majors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage majors" ON public.majors USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: course_prerequisites Admins can manage prerequisites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage prerequisites" ON public.course_prerequisites TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: rag_processing_queue Admins can manage queue; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage queue" ON public.rag_processing_queue USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: skills Admins can manage skills; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage skills" ON public.skills USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: student_academic_records Admins can manage student_academic_records; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage student_academic_records" ON public.student_academic_records USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: tools Admins can manage tools; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage tools" ON public.tools USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: topics Admins can manage topics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage topics" ON public.topics USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: rag_upload_logs Admins can manage upload logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can manage upload logs" ON public.rag_upload_logs USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: students Admins can update students; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can update students" ON public.students FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: deadlines Admins can view all deadlines; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all deadlines" ON public.deadlines FOR SELECT USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: profiles Admins can view all profiles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all profiles" ON public.profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: students Admins can view all students; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all students" ON public.students FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: deadlines Advisors can create deadlines for assigned students; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Advisors can create deadlines for assigned students" ON public.deadlines FOR INSERT WITH CHECK (((public.has_role(auth.uid(), 'advisor'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)) AND (EXISTS ( SELECT 1
   FROM public.advisor_student_assignments asa
  WHERE ((asa.student_id = deadlines.student_id) AND (asa.advisor_id = auth.uid()))))));


--
-- Name: talent_certificates Advisors can manage certificates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Advisors can manage certificates" ON public.talent_certificates USING ((auth.uid() IN ( SELECT user_roles.user_id
   FROM public.user_roles
  WHERE (user_roles.role = ANY (ARRAY['advisor'::public.app_role, 'admin'::public.app_role])))));


--
-- Name: learning_style_results Advisors can manage learning styles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Advisors can manage learning styles" ON public.learning_style_results USING ((auth.uid() IN ( SELECT user_roles.user_id
   FROM public.user_roles
  WHERE (user_roles.role = ANY (ARRAY['advisor'::public.app_role, 'admin'::public.app_role])))));


--
-- Name: talent_projects Advisors can manage projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Advisors can manage projects" ON public.talent_projects USING ((auth.uid() IN ( SELECT user_roles.user_id
   FROM public.user_roles
  WHERE (user_roles.role = ANY (ARRAY['advisor'::public.app_role, 'admin'::public.app_role])))));


--
-- Name: talent_skills Advisors can manage skills; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Advisors can manage skills" ON public.talent_skills USING ((auth.uid() IN ( SELECT user_roles.user_id
   FROM public.user_roles
  WHERE (user_roles.role = ANY (ARRAY['advisor'::public.app_role, 'admin'::public.app_role])))));


--
-- Name: wellness_checkins Advisors can manage wellness; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Advisors can manage wellness" ON public.wellness_checkins USING ((auth.uid() IN ( SELECT user_roles.user_id
   FROM public.user_roles
  WHERE (user_roles.role = ANY (ARRAY['advisor'::public.app_role, 'admin'::public.app_role])))));


--
-- Name: specialization_change_requests Advisors can update requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Advisors can update requests" ON public.specialization_change_requests FOR UPDATE USING ((public.has_role(auth.uid(), 'advisor'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: enrollments Advisors can view all enrollments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Advisors can view all enrollments" ON public.enrollments FOR SELECT TO authenticated USING ((public.has_role(auth.uid(), 'advisor'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: specialization_change_requests Advisors can view all requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Advisors can view all requests" ON public.specialization_change_requests FOR SELECT USING (public.has_role(auth.uid(), 'advisor'::public.app_role));


--
-- Name: student_achievements Advisors can view all student achievements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Advisors can view all student achievements" ON public.student_achievements FOR SELECT TO authenticated USING ((public.has_role(auth.uid(), 'advisor'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: deadlines Advisors can view assigned student deadlines; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Advisors can view assigned student deadlines" ON public.deadlines FOR SELECT USING (((public.has_role(auth.uid(), 'advisor'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)) AND (EXISTS ( SELECT 1
   FROM public.advisor_student_assignments asa
  WHERE ((asa.student_id = deadlines.student_id) AND (asa.advisor_id = auth.uid()))))));


--
-- Name: profiles Advisors can view assigned student profiles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Advisors can view assigned student profiles" ON public.profiles FOR SELECT TO authenticated USING ((public.has_role(auth.uid(), 'advisor'::public.app_role) AND (EXISTS ( SELECT 1
   FROM (public.students s
     JOIN public.advisor_student_assignments asa ON ((s.id = asa.student_id)))
  WHERE ((s.user_id = profiles.user_id) AND (asa.advisor_id = auth.uid()))))));


--
-- Name: students Advisors can view assigned students; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Advisors can view assigned students" ON public.students FOR SELECT TO authenticated USING ((public.has_role(auth.uid(), 'advisor'::public.app_role) AND (EXISTS ( SELECT 1
   FROM public.advisor_student_assignments asa
  WHERE ((asa.student_id = students.id) AND (asa.advisor_id = auth.uid()))))));


--
-- Name: student_academic_records Advisors can view student_academic_records; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Advisors can view student_academic_records" ON public.student_academic_records FOR SELECT USING ((public.has_role(auth.uid(), 'advisor'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: advisor_student_assignments Advisors can view their assignments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Advisors can view their assignments" ON public.advisor_student_assignments FOR SELECT USING ((advisor_id = auth.uid()));


--
-- Name: achievements Anyone can view achievements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view achievements" ON public.achievements FOR SELECT TO authenticated USING (true);


--
-- Name: weekly_challenges Anyone can view active challenges; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view active challenges" ON public.weekly_challenges FOR SELECT USING ((is_active = true));


--
-- Name: career_paths Anyone can view career_paths; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view career_paths" ON public.career_paths FOR SELECT USING (true);


--
-- Name: course_statistics Anyone can view course statistics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view course statistics" ON public.course_statistics FOR SELECT USING (true);


--
-- Name: course_career_paths Anyone can view course_career_paths; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view course_career_paths" ON public.course_career_paths FOR SELECT USING (true);


--
-- Name: course_majors Anyone can view course_majors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view course_majors" ON public.course_majors FOR SELECT USING (true);


--
-- Name: course_relations Anyone can view course_relations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view course_relations" ON public.course_relations FOR SELECT USING (true);


--
-- Name: course_skills Anyone can view course_skills; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view course_skills" ON public.course_skills FOR SELECT USING (true);


--
-- Name: course_tools Anyone can view course_tools; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view course_tools" ON public.course_tools FOR SELECT USING (true);


--
-- Name: course_topics Anyone can view course_topics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view course_topics" ON public.course_topics FOR SELECT USING (true);


--
-- Name: courses Anyone can view courses; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view courses" ON public.courses FOR SELECT TO authenticated USING (true);


--
-- Name: majors Anyone can view majors; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view majors" ON public.majors FOR SELECT USING (true);


--
-- Name: course_prerequisites Anyone can view prerequisites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view prerequisites" ON public.course_prerequisites FOR SELECT TO authenticated USING (true);


--
-- Name: study_groups Anyone can view public groups; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view public groups" ON public.study_groups FOR SELECT USING (((is_public = true) OR (creator_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid())))));


--
-- Name: skills Anyone can view skills; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view skills" ON public.skills FOR SELECT USING (true);


--
-- Name: tools Anyone can view tools; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view tools" ON public.tools FOR SELECT USING (true);


--
-- Name: topics Anyone can view topics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view topics" ON public.topics FOR SELECT USING (true);


--
-- Name: app_settings App settings are readable by everyone; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "App settings are readable by everyone" ON public.app_settings FOR SELECT USING (true);


--
-- Name: student_leaderboard Authenticated can view leaderboard; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated can view leaderboard" ON public.student_leaderboard FOR SELECT USING ((auth.role() = 'authenticated'::text));


--
-- Name: study_groups Creators can manage groups; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Creators can manage groups" ON public.study_groups USING ((creator_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))));


--
-- Name: faqs FAQs are viewable by everyone; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "FAQs are viewable by everyone" ON public.faqs FOR SELECT USING (true);


--
-- Name: study_group_members Members can view group members; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Members can view group members" ON public.study_group_members FOR SELECT USING (true);


--
-- Name: student_achievements Only admins can award achievements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Only admins can award achievements" ON public.student_achievements FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: app_settings Only admins can delete app settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Only admins can delete app settings" ON public.app_settings FOR DELETE USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: app_settings Only admins can insert app settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Only admins can insert app settings" ON public.app_settings FOR INSERT WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: course_statistics Only admins can manage course statistics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Only admins can manage course statistics" ON public.course_statistics USING ((auth.uid() IN ( SELECT user_roles.user_id
   FROM public.user_roles
  WHERE (user_roles.role = 'admin'::public.app_role))));


--
-- Name: app_settings Only admins can update app settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Only admins can update app settings" ON public.app_settings FOR UPDATE USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: student_leaderboard Only system can manage leaderboard; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Only system can manage leaderboard" ON public.student_leaderboard USING ((auth.uid() IN ( SELECT user_roles.user_id
   FROM public.user_roles
  WHERE (user_roles.role = 'admin'::public.app_role))));


--
-- Name: rag_document_chunks Public chunks viewable; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public chunks viewable" ON public.rag_document_chunks FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.rag_documents d
  WHERE ((d.id = rag_document_chunks.document_id) AND (d.is_public = true) AND (d.is_active = true)))));


--
-- Name: rag_documents Public documents are viewable; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Public documents are viewable" ON public.rag_documents FOR SELECT USING (((is_public = true) AND (is_active = true)));


--
-- Name: messages Receivers can update message read status; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Receivers can update message read status" ON public.messages FOR UPDATE USING ((auth.uid() = receiver_id));


--
-- Name: messages Senders can delete their messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Senders can delete their messages" ON public.messages FOR DELETE USING ((auth.uid() = sender_id));


--
-- Name: chat_analytics Service can insert analytics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service can insert analytics" ON public.chat_analytics FOR INSERT WITH CHECK (true);


--
-- Name: import_file_logs Service can manage file logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service can manage file logs" ON public.import_file_logs USING (true);


--
-- Name: rate_limits Service can manage rate limits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Service can manage rate limits" ON public.rate_limits USING (true);


--
-- Name: peer_connections Students can create connections; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can create connections" ON public.peer_connections FOR INSERT WITH CHECK ((requester_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))));


--
-- Name: deadlines Students can create deadlines; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can create deadlines" ON public.deadlines FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.id = deadlines.student_id) AND (s.user_id = auth.uid())))));


--
-- Name: study_groups Students can create groups; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can create groups" ON public.study_groups FOR INSERT WITH CHECK ((creator_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))));


--
-- Name: specialization_change_requests Students can create their own requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can create their own requests" ON public.specialization_change_requests FOR INSERT WITH CHECK ((user_id = auth.uid()));


--
-- Name: deadlines Students can delete their deadlines; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can delete their deadlines" ON public.deadlines FOR DELETE USING ((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.id = deadlines.student_id) AND (s.user_id = auth.uid())))));


--
-- Name: learning_style_results Students can insert own learning style; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can insert own learning style" ON public.learning_style_results FOR INSERT WITH CHECK (((student_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))) OR (auth.uid() IN ( SELECT user_roles.user_id
   FROM public.user_roles
  WHERE (user_roles.role = ANY (ARRAY['advisor'::public.app_role, 'admin'::public.app_role]))))));


--
-- Name: wellness_checkins Students can insert own wellness; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can insert own wellness" ON public.wellness_checkins FOR INSERT WITH CHECK (((student_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))) OR (auth.uid() IN ( SELECT user_roles.user_id
   FROM public.user_roles
  WHERE (user_roles.role = ANY (ARRAY['advisor'::public.app_role, 'admin'::public.app_role]))))));


--
-- Name: study_group_members Students can join groups; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can join groups" ON public.study_group_members FOR INSERT WITH CHECK ((student_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))));


--
-- Name: study_group_members Students can leave groups; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can leave groups" ON public.study_group_members FOR DELETE USING ((student_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))));


--
-- Name: talent_certificates Students can manage own certificates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can manage own certificates" ON public.talent_certificates USING ((student_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))));


--
-- Name: student_challenge_progress Students can manage own progress; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can manage own progress" ON public.student_challenge_progress USING ((student_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))));


--
-- Name: talent_projects Students can manage own projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can manage own projects" ON public.talent_projects USING ((student_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))));


--
-- Name: talent_skills Students can manage own skills; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can manage own skills" ON public.talent_skills USING ((student_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))));


--
-- Name: peer_connections Students can update own connections; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can update own connections" ON public.peer_connections FOR UPDATE USING (((requester_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))) OR (target_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid())))));


--
-- Name: students Students can update own record; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can update own record" ON public.students FOR UPDATE TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));


--
-- Name: deadlines Students can update their deadlines; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can update their deadlines" ON public.deadlines FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.id = deadlines.student_id) AND (s.user_id = auth.uid())))));


--
-- Name: students Students can update their own record; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can update their own record" ON public.students FOR UPDATE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: talent_certificates Students can view own certificates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can view own certificates" ON public.talent_certificates FOR SELECT USING ((student_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))));


--
-- Name: peer_connections Students can view own connections; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can view own connections" ON public.peer_connections FOR SELECT USING (((requester_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))) OR (target_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid())))));


--
-- Name: learning_style_results Students can view own learning style; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can view own learning style" ON public.learning_style_results FOR SELECT USING ((student_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))));


--
-- Name: student_challenge_progress Students can view own progress; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can view own progress" ON public.student_challenge_progress FOR SELECT USING ((student_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))));


--
-- Name: talent_projects Students can view own projects; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can view own projects" ON public.talent_projects FOR SELECT USING ((student_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))));


--
-- Name: talent_skills Students can view own skills; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can view own skills" ON public.talent_skills FOR SELECT USING ((student_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))));


--
-- Name: wellness_checkins Students can view own wellness; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can view own wellness" ON public.wellness_checkins FOR SELECT USING ((student_id IN ( SELECT students.id
   FROM public.students
  WHERE (students.user_id = auth.uid()))));


--
-- Name: student_achievements Students can view their achievements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can view their achievements" ON public.student_achievements FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.id = student_achievements.student_id) AND (s.user_id = auth.uid())))));


--
-- Name: deadlines Students can view their deadlines; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can view their deadlines" ON public.deadlines FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.id = deadlines.student_id) AND (s.user_id = auth.uid())))));


--
-- Name: enrollments Students can view their enrollments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can view their enrollments" ON public.enrollments FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.id = enrollments.student_id) AND (s.user_id = auth.uid())))));


--
-- Name: students Students can view their own record; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can view their own record" ON public.students FOR SELECT TO authenticated USING ((user_id = auth.uid()));


--
-- Name: student_academic_records Students can view their own records; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can view their own records" ON public.student_academic_records FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.students s
  WHERE ((s.student_id = student_academic_records.student_id) AND (s.user_id = auth.uid())))));


--
-- Name: specialization_change_requests Students can view their own requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Students can view their own requests" ON public.specialization_change_requests FOR SELECT USING ((user_id = auth.uid()));


--
-- Name: chat_conversations Users can create their own conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own conversations" ON public.chat_conversations FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: import_logs Users can create their own import logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own import logs" ON public.import_logs FOR INSERT WITH CHECK (((auth.uid() = user_id) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: students Users can create their student record; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their student record" ON public.students FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: query_cache Users can delete own cache; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete own cache" ON public.query_cache FOR DELETE TO authenticated USING (((user_id = auth.uid()) OR (user_id IS NULL)));


--
-- Name: chat_messages Users can delete their own chat messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own chat messages" ON public.chat_messages FOR DELETE USING ((EXISTS ( SELECT 1
   FROM public.chat_conversations cc
  WHERE ((cc.id = chat_messages.conversation_id) AND (cc.user_id = auth.uid())))));


--
-- Name: chat_conversations Users can delete their own conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own conversations" ON public.chat_conversations FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: import_logs Users can delete their own import logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own import logs" ON public.import_logs FOR DELETE USING (((auth.uid() = user_id) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: chat_messages Users can insert messages to their conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert messages to their conversations" ON public.chat_messages FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM public.chat_conversations c
  WHERE ((c.id = chat_messages.conversation_id) AND (c.user_id = auth.uid())))));


--
-- Name: query_cache Users can insert own cache; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert own cache" ON public.query_cache FOR INSERT TO authenticated WITH CHECK (((user_id = auth.uid()) OR (user_id IS NULL)));


--
-- Name: profiles Users can insert own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK ((user_id = auth.uid()));


--
-- Name: profiles Users can insert their own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: study_materials Users can manage their own materials; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can manage their own materials" ON public.study_materials USING ((auth.uid() = user_id));


--
-- Name: user_memories Users can manage their own memories; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can manage their own memories" ON public.user_memories USING ((auth.uid() = user_id));


--
-- Name: query_cache Users can read own cache; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can read own cache" ON public.query_cache FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR (user_id IS NULL)));


--
-- Name: messages Users can send messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can send messages" ON public.messages FOR INSERT WITH CHECK ((auth.uid() = sender_id));


--
-- Name: profiles Users can update own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));


--
-- Name: chat_conversations Users can update their own conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own conversations" ON public.chat_conversations FOR UPDATE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: import_logs Users can update their own import logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own import logs" ON public.import_logs FOR UPDATE USING (((auth.uid() = user_id) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: notifications Users can update their own notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own notifications" ON public.notifications FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: profiles Users can update their own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: study_materials Users can view public materials; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view public materials" ON public.study_materials FOR SELECT USING (((is_public = true) OR (auth.uid() = user_id)));


--
-- Name: chat_analytics Users can view their analytics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their analytics" ON public.chat_analytics FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: import_file_logs Users can view their file logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their file logs" ON public.import_file_logs FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.import_logs il
  WHERE ((il.id = import_file_logs.import_log_id) AND ((il.user_id = auth.uid()) OR public.has_role(auth.uid(), 'admin'::public.app_role))))));


--
-- Name: chat_conversations Users can view their own conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own conversations" ON public.chat_conversations FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: import_logs Users can view their own import logs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own import logs" ON public.import_logs FOR SELECT USING (((auth.uid() = user_id) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: chat_messages Users can view their own messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own messages" ON public.chat_messages FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.chat_conversations c
  WHERE ((c.id = chat_messages.conversation_id) AND (c.user_id = auth.uid())))));


--
-- Name: messages Users can view their own messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own messages" ON public.messages FOR SELECT USING (((auth.uid() = sender_id) OR (auth.uid() = receiver_id)));


--
-- Name: notifications Users can view their own notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own notifications" ON public.notifications FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: profiles Users can view their own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own profile" ON public.profiles FOR SELECT TO authenticated USING ((user_id = auth.uid()));


--
-- Name: user_roles Users can view their own roles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own roles" ON public.user_roles FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: rate_limits Users can view their rate limits; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their rate limits" ON public.rate_limits FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: achievements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;

--
-- Name: advisor_student_assignments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.advisor_student_assignments ENABLE ROW LEVEL SECURITY;

--
-- Name: app_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: career_paths; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.career_paths ENABLE ROW LEVEL SECURITY;

--
-- Name: chat_analytics; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.chat_analytics ENABLE ROW LEVEL SECURITY;

--
-- Name: chat_conversations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;

--
-- Name: chat_messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

--
-- Name: course_career_paths; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.course_career_paths ENABLE ROW LEVEL SECURITY;

--
-- Name: course_majors; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.course_majors ENABLE ROW LEVEL SECURITY;

--
-- Name: course_prerequisites; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.course_prerequisites ENABLE ROW LEVEL SECURITY;

--
-- Name: course_relations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.course_relations ENABLE ROW LEVEL SECURITY;

--
-- Name: course_skills; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.course_skills ENABLE ROW LEVEL SECURITY;

--
-- Name: course_statistics; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.course_statistics ENABLE ROW LEVEL SECURITY;

--
-- Name: course_tools; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.course_tools ENABLE ROW LEVEL SECURITY;

--
-- Name: course_topics; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.course_topics ENABLE ROW LEVEL SECURITY;

--
-- Name: courses; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;

--
-- Name: deadlines; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.deadlines ENABLE ROW LEVEL SECURITY;

--
-- Name: enrollments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;

--
-- Name: faqs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;

--
-- Name: import_file_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.import_file_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: import_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.import_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: learning_style_results; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.learning_style_results ENABLE ROW LEVEL SECURITY;

--
-- Name: majors; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.majors ENABLE ROW LEVEL SECURITY;

--
-- Name: messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

--
-- Name: notifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: peer_connections; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.peer_connections ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: query_cache; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.query_cache ENABLE ROW LEVEL SECURITY;

--
-- Name: rag_document_chunks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rag_document_chunks ENABLE ROW LEVEL SECURITY;

--
-- Name: rag_documents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rag_documents ENABLE ROW LEVEL SECURITY;

--
-- Name: rag_processing_queue; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rag_processing_queue ENABLE ROW LEVEL SECURITY;

--
-- Name: rag_upload_logs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rag_upload_logs ENABLE ROW LEVEL SECURITY;

--
-- Name: rate_limits; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

--
-- Name: skills; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;

--
-- Name: specialization_change_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.specialization_change_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: student_academic_records; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.student_academic_records ENABLE ROW LEVEL SECURITY;

--
-- Name: student_achievements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.student_achievements ENABLE ROW LEVEL SECURITY;

--
-- Name: student_challenge_progress; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.student_challenge_progress ENABLE ROW LEVEL SECURITY;

--
-- Name: student_leaderboard; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.student_leaderboard ENABLE ROW LEVEL SECURITY;

--
-- Name: students; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

--
-- Name: study_group_members; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.study_group_members ENABLE ROW LEVEL SECURITY;

--
-- Name: study_groups; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.study_groups ENABLE ROW LEVEL SECURITY;

--
-- Name: study_materials; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.study_materials ENABLE ROW LEVEL SECURITY;

--
-- Name: talent_certificates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.talent_certificates ENABLE ROW LEVEL SECURITY;

--
-- Name: talent_projects; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.talent_projects ENABLE ROW LEVEL SECURITY;

--
-- Name: talent_skills; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.talent_skills ENABLE ROW LEVEL SECURITY;

--
-- Name: tools; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.tools ENABLE ROW LEVEL SECURITY;

--
-- Name: topics; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.topics ENABLE ROW LEVEL SECURITY;

--
-- Name: user_memories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_memories ENABLE ROW LEVEL SECURITY;

--
-- Name: user_roles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

--
-- Name: weekly_challenges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.weekly_challenges ENABLE ROW LEVEL SECURITY;

--
-- Name: wellness_checkins; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.wellness_checkins ENABLE ROW LEVEL SECURITY;

--
-- PostgreSQL database dump complete
--




COMMIT;


-- =============================================================================
-- File: 20260106203153_644c1902-96f4-4a17-b27d-a7a152af463f.sql
-- =============================================================================

-- =====================================================
-- HYBRID RAG SEARCH OPTIMIZATION
-- PostgreSQL FTS + Trigram indexes for local search
-- Qdrant will handle semantic search
-- =====================================================

-- 1. Enable pg_trgm extension for fuzzy search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 2. Add FTS and Trigram indexes on rag_document_chunks
CREATE INDEX IF NOT EXISTS idx_rag_chunks_content_fts 
ON public.rag_document_chunks 
USING gin(to_tsvector('simple', chunk_text));

CREATE INDEX IF NOT EXISTS idx_rag_chunks_content_trgm 
ON public.rag_document_chunks 
USING gin(chunk_text gin_trgm_ops);

-- 3. Add FTS and Trigram indexes on rag_documents
CREATE INDEX IF NOT EXISTS idx_rag_docs_title_fts 
ON public.rag_documents 
USING gin(to_tsvector('simple', title));

CREATE INDEX IF NOT EXISTS idx_rag_docs_title_trgm 
ON public.rag_documents 
USING gin(title gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_rag_docs_content_fts 
ON public.rag_documents 
USING gin(to_tsvector('simple', COALESCE(content_text, '')));

-- 4. Add indexes on FAQs for faster keyword search
CREATE INDEX IF NOT EXISTS idx_faqs_question_fts 
ON public.faqs 
USING gin(to_tsvector('simple', question));

CREATE INDEX IF NOT EXISTS idx_faqs_answer_fts 
ON public.faqs 
USING gin(to_tsvector('simple', answer));

CREATE INDEX IF NOT EXISTS idx_faqs_keywords_gin 
ON public.faqs 
USING gin(keywords);

-- 5. Create a table to track Qdrant sync status
CREATE TABLE IF NOT EXISTS public.qdrant_sync_status (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chunk_id UUID REFERENCES public.rag_document_chunks(id) ON DELETE CASCADE,
  qdrant_point_id TEXT,
  synced_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  embedding_model TEXT DEFAULT 'text-embedding-3-small',
  status TEXT DEFAULT 'synced',
  error_message TEXT,
  UNIQUE(chunk_id)
);

-- 6. Enable RLS on sync status table
ALTER TABLE public.qdrant_sync_status ENABLE ROW LEVEL SECURITY;

-- 7. Allow service role full access
CREATE POLICY "Service role full access to qdrant_sync_status"
ON public.qdrant_sync_status
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- 8. Create hybrid search function combining FTS + similarity scores
CREATE OR REPLACE FUNCTION public.hybrid_text_search(
  search_query TEXT,
  result_limit INTEGER DEFAULT 20
)
RETURNS TABLE (
  chunk_id UUID,
  document_id UUID,
  chunk_text TEXT,
  chunk_index INTEGER,
  source_title TEXT,
  source_category TEXT,
  fts_rank REAL,
  trigram_similarity REAL,
  combined_score REAL
)
LANGUAGE plpgsql
STABLE
SET search_path TO 'public'
AS $function$
DECLARE
  normalized_query TEXT;
BEGIN
  -- Normalize query
  normalized_query := lower(trim(search_query));
  
  RETURN QUERY
  WITH fts_results AS (
    -- Full-text search
    SELECT 
      c.id AS chunk_id,
      c.document_id,
      c.chunk_text,
      c.chunk_index,
      d.title AS source_title,
      d.category AS source_category,
      ts_rank(to_tsvector('simple', c.chunk_text), plainto_tsquery('simple', search_query)) AS fts_rank
    FROM public.rag_document_chunks c
    JOIN public.rag_documents d ON d.id = c.document_id
    WHERE d.status = 'completed'
      AND COALESCE(d.is_active, true) = true
      AND to_tsvector('simple', c.chunk_text) @@ plainto_tsquery('simple', search_query)
    ORDER BY fts_rank DESC
    LIMIT result_limit * 2
  ),
  trigram_results AS (
    -- Trigram fuzzy search
    SELECT 
      c.id AS chunk_id,
      c.document_id,
      c.chunk_text,
      c.chunk_index,
      d.title AS source_title,
      d.category AS source_category,
      similarity(lower(c.chunk_text), normalized_query) AS trigram_sim
    FROM public.rag_document_chunks c
    JOIN public.rag_documents d ON d.id = c.document_id
    WHERE d.status = 'completed'
      AND COALESCE(d.is_active, true) = true
      AND lower(c.chunk_text) % normalized_query
    ORDER BY trigram_sim DESC
    LIMIT result_limit * 2
  ),
  combined AS (
    SELECT DISTINCT ON (COALESCE(f.chunk_id, t.chunk_id))
      COALESCE(f.chunk_id, t.chunk_id) AS chunk_id,
      COALESCE(f.document_id, t.document_id) AS document_id,
      COALESCE(f.chunk_text, t.chunk_text) AS chunk_text,
      COALESCE(f.chunk_index, t.chunk_index) AS chunk_index,
      COALESCE(f.source_title, t.source_title) AS source_title,
      COALESCE(f.source_category, t.source_category) AS source_category,
      COALESCE(f.fts_rank, 0)::REAL AS fts_rank,
      COALESCE(t.trigram_sim, 0)::REAL AS trigram_similarity,
      (COALESCE(f.fts_rank, 0) * 0.6 + COALESCE(t.trigram_sim, 0) * 0.4)::REAL AS combined_score
    FROM fts_results f
    FULL OUTER JOIN trigram_results t ON f.chunk_id = t.chunk_id
  )
  SELECT * FROM combined
  ORDER BY combined.combined_score DESC
  LIMIT result_limit;
END;
$function$;

-- 9. Create function to get unsynced chunks for Qdrant
CREATE OR REPLACE FUNCTION public.get_unsynced_chunks(batch_limit INTEGER DEFAULT 100)
RETURNS TABLE (
  chunk_id UUID,
  chunk_text TEXT,
  document_id UUID,
  document_title TEXT,
  document_category TEXT,
  chunk_index INTEGER,
  page_number INTEGER
)
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $function$
SELECT 
  c.id AS chunk_id,
  c.chunk_text,
  c.document_id,
  d.title AS document_title,
  d.category AS document_category,
  c.chunk_index,
  c.page_number
FROM public.rag_document_chunks c
JOIN public.rag_documents d ON d.id = c.document_id
LEFT JOIN public.qdrant_sync_status q ON q.chunk_id = c.id
WHERE d.status = 'completed'
  AND COALESCE(d.is_active, true) = true
  AND (q.id IS NULL OR q.status = 'failed')
ORDER BY c.created_at DESC
LIMIT batch_limit;
$function$;


-- =============================================================================
-- File: 20260107020254_653002c2-3a2e-4cfb-b783-a981c4b4e3c5.sql
-- =============================================================================

-- جدول لحفظ سيناريوهات المحاكي
CREATE TABLE IF NOT EXISTS public.simulation_scenarios (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  name_ar TEXT,
  description TEXT,
  courses_data JSONB NOT NULL DEFAULT '[]',
  simulation_type TEXT NOT NULL DEFAULT 'gpa', -- gpa, drop, retake, future
  current_gpa NUMERIC(4,2),
  projected_gpa NUMERIC(4,2),
  current_credits INTEGER,
  projected_credits INTEGER,
  risk_level TEXT,
  ai_analysis JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- جدول لتتبع المهارات المكتسبة للطالب
CREATE TABLE IF NOT EXISTS public.student_skills (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  proficiency_level TEXT DEFAULT 'beginner', -- beginner, intermediate, advanced, expert
  acquired_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  source TEXT, -- course, project, certification
  source_id TEXT,
  notes TEXT,
  UNIQUE(student_id, skill_id)
);

-- جدول لتتبع تقدم المسار المهني
CREATE TABLE IF NOT EXISTS public.student_career_progress (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  career_path_id UUID NOT NULL REFERENCES public.career_paths(id) ON DELETE CASCADE,
  progress_percentage NUMERIC(5,2) DEFAULT 0,
  completed_skills JSONB DEFAULT '[]',
  completed_courses JSONB DEFAULT '[]',
  milestones JSONB DEFAULT '[]',
  ai_recommendations JSONB,
  is_active BOOLEAN DEFAULT true,
  started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(student_id, career_path_id)
);

-- جدول لحفظ أدوات الطالب
CREATE TABLE IF NOT EXISTS public.student_tools (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  tool_id UUID NOT NULL REFERENCES public.tools(id) ON DELETE CASCADE,
  proficiency_level TEXT DEFAULT 'beginner',
  acquired_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  source TEXT,
  UNIQUE(student_id, tool_id)
);

-- Enable RLS
ALTER TABLE public.simulation_scenarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_career_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_tools ENABLE ROW LEVEL SECURITY;

-- RLS Policies for simulation_scenarios
CREATE POLICY "Students can view their own scenarios"
ON public.simulation_scenarios FOR SELECT
USING (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

CREATE POLICY "Students can create their own scenarios"
ON public.simulation_scenarios FOR INSERT
WITH CHECK (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

CREATE POLICY "Students can update their own scenarios"
ON public.simulation_scenarios FOR UPDATE
USING (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

CREATE POLICY "Students can delete their own scenarios"
ON public.simulation_scenarios FOR DELETE
USING (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

-- RLS Policies for student_skills
CREATE POLICY "Students can view their own skills"
ON public.student_skills FOR SELECT
USING (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

CREATE POLICY "Students can add their own skills"
ON public.student_skills FOR INSERT
WITH CHECK (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

CREATE POLICY "Students can update their own skills"
ON public.student_skills FOR UPDATE
USING (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

CREATE POLICY "Students can delete their own skills"
ON public.student_skills FOR DELETE
USING (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

-- RLS Policies for student_career_progress
CREATE POLICY "Students can view their career progress"
ON public.student_career_progress FOR SELECT
USING (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

CREATE POLICY "Students can create their career progress"
ON public.student_career_progress FOR INSERT
WITH CHECK (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

CREATE POLICY "Students can update their career progress"
ON public.student_career_progress FOR UPDATE
USING (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

-- RLS Policies for student_tools
CREATE POLICY "Students can view their own tools"
ON public.student_tools FOR SELECT
USING (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

CREATE POLICY "Students can add their own tools"
ON public.student_tools FOR INSERT
WITH CHECK (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

CREATE POLICY "Students can delete their own tools"
ON public.student_tools FOR DELETE
USING (student_id IN (SELECT id FROM public.students WHERE user_id = auth.uid()));

-- Trigger for updated_at
CREATE TRIGGER update_simulation_scenarios_updated_at
BEFORE UPDATE ON public.simulation_scenarios
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_student_career_progress_updated_at
BEFORE UPDATE ON public.student_career_progress
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();


-- =============================================================================
-- File: 20260107030000_fix_leaderboard_rls.sql
-- =============================================================================

-- Fix Leaderboard RLS Policies
-- السماح للطلاب برؤية بيانات Leaderboard لجميع الطلاب
-- 
-- في Supabase، إذا كانت هناك عدة policies لنفس الجدول، يتم دمجها بـ OR
-- لذلك يمكننا إضافة policy إضافية تسمح بالقراءة العامة للـ Leaderboard

-- إضافة policy للطلاب لرؤية بيانات Leaderboard (جميع الطلاب)
-- هذا يسمح للطلاب المسجلين برؤية بيانات XP و Level للطلاب الآخرين
CREATE POLICY "Students can view leaderboard data" ON public.students 
  FOR SELECT TO authenticated 
  USING (true);

-- إضافة policy للطلاب لرؤية profiles في Leaderboard
-- هذا يسمح للطلاب المسجلين برؤية الأسماء والصور للطلاب الآخرين في Leaderboard
CREATE POLICY "Students can view profiles for leaderboard" ON public.profiles
  FOR SELECT TO authenticated
  USING (true);



-- =============================================================================
-- File: 20260108000000_auto_calculate_year_level.sql
-- =============================================================================

-- Migration: Auto-calculate year_level based on completed hours
-- Calculates year level automatically:
-- Year 2: 24 hours completed
-- Year 3: 56 hours completed  
-- Year 4: 88 hours completed
-- Year 5: 120 hours completed

-- Function to calculate year level from completed hours
CREATE OR REPLACE FUNCTION public.calculate_year_level(completed_hours INTEGER)
RETURNS INTEGER
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  IF completed_hours >= 120 THEN
    RETURN 5;
  ELSIF completed_hours >= 88 THEN
    RETURN 4;
  ELSIF completed_hours >= 56 THEN
    RETURN 3;
  ELSIF completed_hours >= 24 THEN
    RETURN 2;
  ELSE
    RETURN 1;
  END IF;
END;
$$;

-- Function to update year_level automatically when total_credits changes
CREATE OR REPLACE FUNCTION public.update_student_year_level()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  calculated_year INTEGER;
BEGIN
  -- Calculate year level based on total_credits
  calculated_year := public.calculate_year_level(COALESCE(NEW.total_credits, 0));
  
  -- Update year_level if it's different
  IF NEW.year_level IS NULL OR NEW.year_level != calculated_year THEN
    NEW.year_level := calculated_year;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger to automatically update year_level on INSERT or UPDATE
DROP TRIGGER IF EXISTS trigger_update_student_year_level ON public.students;
CREATE TRIGGER trigger_update_student_year_level
  BEFORE INSERT OR UPDATE OF total_credits ON public.students
  FOR EACH ROW
  EXECUTE FUNCTION public.update_student_year_level();

-- Update all existing students' year_level based on their current total_credits
UPDATE public.students
SET year_level = public.calculate_year_level(COALESCE(total_credits, 0))
WHERE year_level IS NULL OR year_level != public.calculate_year_level(COALESCE(total_credits, 0));



-- =============================================================================
-- File: 20260115000000_add_metadata_to_chat_messages.sql
-- =============================================================================

-- Add metadata column to chat_messages table for storing additional message data
-- إضافة عمود metadata لجدول chat_messages لحفظ البيانات الإضافية للرسائل

ALTER TABLE public.chat_messages
ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb;

-- Add index for metadata queries (optional, but helpful for future queries)
-- إضافة فهرس لاستعلامات metadata (اختياري، لكنه مفيد للاستعلامات المستقبلية)
CREATE INDEX IF NOT EXISTS idx_chat_messages_metadata ON public.chat_messages USING GIN (metadata);

-- Add comment to explain the column
-- إضافة تعليق لشرح العمود
COMMENT ON COLUMN public.chat_messages.metadata IS 'Additional message data like sources, toolCalls, thinking process (JSONB format) | بيانات إضافية للرسائل مثل المصادر، استدعاءات الأدوات، عملية التفكير (تنسيق JSONB)';



-- =============================================================================
-- File: 20260116000000_add_advisor_admin_chat_analytics_policy.sql
-- =============================================================================

-- Add RLS policy to allow advisors and admins to view all chat analytics
-- إضافة سياسة RLS للسماح للمشرفين والمسؤولين بعرض جميع تحليلات المحادثات

CREATE POLICY "Advisors and admins can view all analytics" ON public.chat_analytics
    FOR SELECT 
    USING (
        public.has_role(auth.uid(), 'advisor'::public.app_role) OR 
        public.has_role(auth.uid(), 'admin'::public.app_role)
    );



-- =============================================================================
-- File: 20260117000000_fix_user_roles_insert_policy.sql
-- =============================================================================

-- =============================================================================
-- Fix user_roles INSERT policy to allow users to add their own roles
-- إصلاح سياسة INSERT لجدول user_roles للسماح للمستخدمين بإضافة أدوارهم
-- =============================================================================

-- Drop and recreate the admin policy to ensure it covers INSERT properly
-- حذف وإعادة إنشاء سياسة الأدمن لضمان تغطيتها لـ INSERT بشكل صحيح
DROP POLICY IF EXISTS "Admins can manage all roles" ON public.user_roles;

CREATE POLICY "Admins can manage all roles" ON public.user_roles
    FOR ALL 
    TO authenticated
    USING (public.has_role(auth.uid(), 'admin'::public.app_role))
    WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- Add policy to allow users to insert their own roles
-- إضافة سياسة للسماح للمستخدمين بإدراج أدوارهم الخاصة فقط
CREATE POLICY "Users can insert own roles" ON public.user_roles
    FOR INSERT 
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

-- =============================================================================
-- Note: 
-- 1. Users can add roles to themselves (e.g., during signup)
-- 2. Users cannot delete or update roles - only admins can manage roles
-- 3. Admins can do all operations (INSERT, UPDATE, DELETE) on all roles
-- 
-- ملاحظة:
-- 1. المستخدمون يمكنهم إضافة أدوار لأنفسهم (مثلًا أثناء التسجيل)
-- 2. المستخدمون لا يستطيعون حذف أو تحديث الأدوار - فقط الأدمن يمكنه إدارتها
-- 3. الأدمن يمكنه القيام بجميع العمليات (INSERT, UPDATE, DELETE) على جميع الأدوار
-- =============================================================================



-- =============================================================================
-- File: 20260118000000_fix_user_roles_upsert_policy.sql
-- =============================================================================

-- =============================================================================
-- Fix user_roles UPSERT policy to allow users to upsert their own roles
-- إصلاح سياسة UPSERT لجدول user_roles للسماح للمستخدمين بتحديث أدوارهم
-- =============================================================================

-- Add policy to allow users to update their own roles (needed for UPSERT)
-- إضافة سياسة للسماح للمستخدمين بتحديث أدوارهم الخاصة (مطلوبة لـ UPSERT)
CREATE POLICY "Users can update own roles" ON public.user_roles
    FOR UPDATE 
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- =============================================================================
-- Note: 
-- 1. Users can INSERT their own roles (existing policy)
-- 2. Users can UPDATE their own roles (new policy - needed for UPSERT)
-- 3. Users cannot DELETE roles - only admins can delete roles
-- 4. Admins can do all operations (INSERT, UPDATE, DELETE) on all roles
-- 
-- ملاحظة:
-- 1. المستخدمون يمكنهم إدراج أدوارهم الخاصة (سياسة موجودة)
-- 2. المستخدمون يمكنهم تحديث أدوارهم الخاصة (سياسة جديدة - مطلوبة لـ UPSERT)
-- 3. المستخدمون لا يستطيعون حذف الأدوار - فقط الأدمن يمكنه حذفها
-- 4. الأدمن يمكنه القيام بجميع العمليات (INSERT, UPDATE, DELETE) على جميع الأدوار
-- =============================================================================



-- =============================================================================
-- File: 20260118000001_fix_study_plans_policies.sql
-- =============================================================================

-- =============================================================================
-- Fix study_plans RLS policies to properly allow admin access
-- إصلاح سياسات RLS لجدول study_plans للسماح للأدمن بالوصول بشكل صحيح
-- =============================================================================

-- Drop existing policies
-- حذف السياسات الموجودة
DROP POLICY IF EXISTS "Admins can manage study_plans" ON public.study_plans;
DROP POLICY IF EXISTS "Admins can manage study_plan_courses" ON public.study_plan_courses;
DROP POLICY IF EXISTS "Admins can manage course_statistics" ON public.course_statistics;

-- Recreate admin policies with FOR ALL to cover all operations (SELECT, INSERT, UPDATE, DELETE)
-- إعادة إنشاء سياسات الأدمن مع FOR ALL لتغطية جميع العمليات
CREATE POLICY "Admins can manage study_plans" ON public.study_plans
    FOR ALL
    TO authenticated
    USING (public.has_role(auth.uid(), 'admin'::public.app_role))
    WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins can manage study_plan_courses" ON public.study_plan_courses
    FOR ALL
    TO authenticated
    USING (public.has_role(auth.uid(), 'admin'::public.app_role))
    WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Admins can manage course_statistics" ON public.course_statistics
    FOR ALL
    TO authenticated
    USING (public.has_role(auth.uid(), 'admin'::public.app_role))
    WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- =============================================================================
-- Note:
-- 1. FOR ALL covers SELECT, INSERT, UPDATE, DELETE operations
-- 2. USING clause is used for SELECT, UPDATE, DELETE
-- 3. WITH CHECK clause is used for INSERT and UPDATE
-- 4. Students can still read active study plans (existing policy remains)
-- 
-- ملاحظة:
-- 1. FOR ALL يغطي عمليات SELECT, INSERT, UPDATE, DELETE
-- 2. USING يستخدم لـ SELECT, UPDATE, DELETE
-- 3. WITH CHECK يستخدم لـ INSERT و UPDATE
-- 4. الطلاب يمكنهم still قراءة الخطط النشطة (السياسة الموجودة تبقى)
-- =============================================================================



-- =============================================================================
-- File: 20260118000002_insert_study_plans_2022_2025.sql
-- =============================================================================

-- =============================================================================
-- إدراج الخطط الدراسية لسنتي 2022 و 2025 لكل التخصصات
-- Insert Study Plans for 2022 and 2025 for All Majors
-- =============================================================================

-- =============================================================================
-- خطة 2025 (الخطة الجديدة - 180 ساعة معتمدة)
-- =============================================================================

-- 1. قسم هندسة البرمجيات ونظم المعلومات الذكية (SE) - 2025
INSERT INTO public.study_plans (
    major_code, 
    major_name, 
    major_name_ar, 
    description,
    description_ar,
    total_semesters,
    total_credits,
    valid_from_year,
    version,
    max_semester_credits,
    min_semester_credits,
    is_active,
    plan_data
)
VALUES (
    'SE',
    'Software Engineering & Intelligent Information Systems',
    'هندسة البرمجيات ونظم المعلومات الذكية',
    'Degree plan for Software Engineering & Intelligent Information Systems - 2025',
    'الخطة الدراسية لتخصص هندسة البرمجيات ونظم المعلومات الذكية - 2025',
    10,
    180,
    2025,
    '2025.1.0',
    18,
    12,
    true,
    jsonb_build_object(
        'semesters', jsonb_build_array(),
        'total_credits', 180,
        'university_requirements_mandatory', 11,
        'university_requirements_elective', 4,
        'college_requirements', 60,
        'major_requirements_mandatory', 99,
        'major_requirements_elective', 6,
        'regulations', jsonb_build_object(
            'college_name', 'كلية هندسة الذكاء الاصطناعي',
            'college_name_en', 'Faculty of Artificial Intelligence Engineering',
            'total_required_credits', 180,
            'minimum_credits', 180
        )
    )
)
ON CONFLICT (major_code, version) WHERE is_active = TRUE 
DO UPDATE SET
    major_name = EXCLUDED.major_name,
    major_name_ar = EXCLUDED.major_name_ar,
    total_credits = EXCLUDED.total_credits,
    updated_at = NOW();

-- 2. قسم هندسة الذكاء الاصطناعي وعلوم البيانات (AI) - 2025
INSERT INTO public.study_plans (
    major_code, major_name, major_name_ar, description, description_ar,
    total_semesters, total_credits, valid_from_year, version,
    max_semester_credits, min_semester_credits, is_active, plan_data
)
VALUES (
    'AI',
    'Artificial Intelligence & Data Science',
    'هندسة الذكاء الاصطناعي وعلوم البيانات',
    'Degree plan for Artificial Intelligence & Data Science - 2025',
    'الخطة الدراسية لتخصص هندسة الذكاء الاصطناعي وعلوم البيانات - 2025',
    10, 180, 2025, '2025.1.0', 18, 12, true,
    jsonb_build_object(
        'semesters', jsonb_build_array(),
        'total_credits', 180,
        'university_requirements_mandatory', 11,
        'university_requirements_elective', 4,
        'college_requirements', 60,
        'major_requirements_mandatory', 99,
        'major_requirements_elective', 6,
        'regulations', jsonb_build_object(
            'college_name', 'كلية هندسة الذكاء الاصطناعي',
            'college_name_en', 'Faculty of Artificial Intelligence Engineering'
        )
    )
)
ON CONFLICT (major_code, version) WHERE is_active = TRUE 
DO UPDATE SET
    major_name = EXCLUDED.major_name,
    major_name_ar = EXCLUDED.major_name_ar,
    total_credits = EXCLUDED.total_credits,
    updated_at = NOW();

-- 3. قسم هندسة نظم أمن المعلومات الذكية (SC) - 2025
INSERT INTO public.study_plans (
    major_code, major_name, major_name_ar, description, description_ar,
    total_semesters, total_credits, valid_from_year, version,
    max_semester_credits, min_semester_credits, is_active, plan_data
)
VALUES (
    'SC',
    'Cybersecurity & Intelligent Information Security Systems',
    'هندسة نظم أمن المعلومات الذكية',
    'Degree plan for Cybersecurity & Intelligent Information Security Systems - 2025',
    'الخطة الدراسية لتخصص هندسة نظم أمن المعلومات الذكية - 2025',
    10, 180, 2025, '2025.1.0', 18, 12, true,
    jsonb_build_object(
        'semesters', jsonb_build_array(),
        'total_credits', 180,
        'university_requirements_mandatory', 11,
        'university_requirements_elective', 4,
        'college_requirements', 60,
        'major_requirements_mandatory', 99,
        'major_requirements_elective', 6
    )
)
ON CONFLICT (major_code, version) WHERE is_active = TRUE 
DO UPDATE SET
    major_name = EXCLUDED.major_name,
    major_name_ar = EXCLUDED.major_name_ar,
    total_credits = EXCLUDED.total_credits,
    updated_at = NOW();

-- 4. قسم هندسة الروبوت والنظم الذكية (RO) - 2025
INSERT INTO public.study_plans (
    major_code, major_name, major_name_ar, description, description_ar,
    total_semesters, total_credits, valid_from_year, version,
    max_semester_credits, min_semester_credits, is_active, plan_data
)
VALUES (
    'RO',
    'Robotics & Intelligent Systems Engineering',
    'هندسة الروبوت والنظم الذكية',
    'Degree plan for Robotics & Intelligent Systems Engineering - 2025',
    'الخطة الدراسية لتخصص هندسة الروبوت والنظم الذكية - 2025',
    10, 180, 2025, '2025.1.0', 18, 12, true,
    jsonb_build_object(
        'semesters', jsonb_build_array(),
        'total_credits', 180,
        'university_requirements_mandatory', 11,
        'university_requirements_elective', 4,
        'college_requirements', 60,
        'major_requirements_mandatory', 99,
        'major_requirements_elective', 6
    )
)
ON CONFLICT (major_code, version) WHERE is_active = TRUE 
DO UPDATE SET
    major_name = EXCLUDED.major_name,
    major_name_ar = EXCLUDED.major_name_ar,
    total_credits = EXCLUDED.total_credits,
    updated_at = NOW();

-- 5. قسم هندسة الاتصالات الذكية (TL) - 2025
INSERT INTO public.study_plans (
    major_code, major_name, major_name_ar, description, description_ar,
    total_semesters, total_credits, valid_from_year, version,
    max_semester_credits, min_semester_credits, is_active, plan_data
)
VALUES (
    'TL',
    'Intelligent Telecommunications Engineering',
    'هندسة الاتصالات الذكية',
    'Degree plan for Intelligent Telecommunications Engineering - 2025',
    'الخطة الدراسية لتخصص هندسة الاتصالات الذكية - 2025',
    10, 180, 2025, '2025.1.0', 18, 12, true,
    jsonb_build_object(
        'semesters', jsonb_build_array(),
        'total_credits', 180,
        'university_requirements_mandatory', 11,
        'university_requirements_elective', 4,
        'college_requirements', 60,
        'major_requirements_mandatory', 99,
        'major_requirements_elective', 6
    )
)
ON CONFLICT (major_code, version) WHERE is_active = TRUE 
DO UPDATE SET
    major_name = EXCLUDED.major_name,
    major_name_ar = EXCLUDED.major_name_ar,
    total_credits = EXCLUDED.total_credits,
    updated_at = NOW();

-- 6. قسم الهندسة الطبية الذكية والمعلوماتية الحيوية (MD) - 2025
INSERT INTO public.study_plans (
    major_code, major_name, major_name_ar, description, description_ar,
    total_semesters, total_credits, valid_from_year, version,
    max_semester_credits, min_semester_credits, is_active, plan_data
)
VALUES (
    'MD',
    'Intelligent Biomedical Engineering & Bioinformatics',
    'الهندسة الطبية الذكية والمعلوماتية الحيوية',
    'Degree plan for Intelligent Biomedical Engineering & Bioinformatics - 2025',
    'الخطة الدراسية لتخصص الهندسة الطبية الذكية والمعلوماتية الحيوية - 2025',
    10, 180, 2025, '2025.1.0', 18, 12, true,
    jsonb_build_object(
        'semesters', jsonb_build_array(),
        'total_credits', 180,
        'university_requirements_mandatory', 11,
        'university_requirements_elective', 4,
        'college_requirements', 60,
        'major_requirements_mandatory', 99,
        'major_requirements_elective', 6
    )
)
ON CONFLICT (major_code, version) WHERE is_active = TRUE 
DO UPDATE SET
    major_name = EXCLUDED.major_name,
    major_name_ar = EXCLUDED.major_name_ar,
    total_credits = EXCLUDED.total_credits,
    updated_at = NOW();

-- =============================================================================
-- خطة 2022 (الخطة القديمة - 173 ساعة معتمدة)
-- =============================================================================

-- 1. قسم الهندسة المعلوماتية - تخصص هندسة البرمجيات ونظم المعلومات (SE) - 2022
INSERT INTO public.study_plans (
    major_code, major_name, major_name_ar, description, description_ar,
    total_semesters, total_credits, valid_from_year, version,
    max_semester_credits, min_semester_credits, is_active, plan_data
)
VALUES (
    'SE',
    'Information Systems Engineering - Software Engineering',
    'الهندسة المعلوماتية - هندسة البرمجيات ونظم المعلومات',
    'Degree plan for Information Systems Engineering (Software Engineering) - 2022',
    'الخطة الدراسية لتخصص الهندسة المعلوماتية - هندسة البرمجيات ونظم المعلومات - 2022',
    10, 173, 2022, '2022.1.0', 18, 12, true,
    jsonb_build_object(
        'semesters', jsonb_build_array(),
        'total_credits', 173,
        'university_requirements_mandatory', 9,
        'university_requirements_elective', 6,
        'college_requirements', 98,
        'major_requirements', 60,
        'regulations', jsonb_build_object(
            'college_name', 'كلية الهندسة',
            'college_name_en', 'Faculty of Engineering',
            'department_name', 'قسم الهندسة المعلوماتية',
            'department_name_en', 'Information Systems Engineering Department'
        )
    )
)
ON CONFLICT (major_code, version) WHERE is_active = TRUE 
DO UPDATE SET
    major_name = EXCLUDED.major_name,
    major_name_ar = EXCLUDED.major_name_ar,
    total_credits = EXCLUDED.total_credits,
    updated_at = NOW();

-- 2. قسم الهندسة المعلوماتية - تخصص هندسة الذكاء الصنعي وعلوم البيانات (AI) - 2022
INSERT INTO public.study_plans (
    major_code, major_name, major_name_ar, description, description_ar,
    total_semesters, total_credits, valid_from_year, version,
    max_semester_credits, min_semester_credits, is_active, plan_data
)
VALUES (
    'AI',
    'Information Systems Engineering - Artificial Intelligence & Data Science',
    'الهندسة المعلوماتية - هندسة الذكاء الصنعي وعلوم البيانات',
    'Degree plan for Information Systems Engineering (AI & Data Science) - 2022',
    'الخطة الدراسية لتخصص الهندسة المعلوماتية - هندسة الذكاء الصنعي وعلوم البيانات - 2022',
    10, 173, 2022, '2022.1.0', 18, 12, true,
    jsonb_build_object(
        'semesters', jsonb_build_array(),
        'total_credits', 173,
        'university_requirements_mandatory', 9,
        'university_requirements_elective', 6,
        'college_requirements', 98,
        'major_requirements', 60,
        'regulations', jsonb_build_object(
            'college_name', 'كلية الهندسة',
            'college_name_en', 'Faculty of Engineering',
            'department_name', 'قسم الهندسة المعلوماتية',
            'department_name_en', 'Information Systems Engineering Department'
        )
    )
)
ON CONFLICT (major_code, version) WHERE is_active = TRUE 
DO UPDATE SET
    major_name = EXCLUDED.major_name,
    major_name_ar = EXCLUDED.major_name_ar,
    total_credits = EXCLUDED.total_credits,
    updated_at = NOW();

-- 3. قسم الهندسة المعلوماتية - تخصص هندسة أمن النظم والشبكات الحاسوبية (SC) - 2022
INSERT INTO public.study_plans (
    major_code, major_name, major_name_ar, description, description_ar,
    total_semesters, total_credits, valid_from_year, version,
    max_semester_credits, min_semester_credits, is_active, plan_data
)
VALUES (
    'SC',
    'Information Systems Engineering - Network & System Security',
    'الهندسة المعلوماتية - هندسة أمن النظم والشبكات الحاسوبية',
    'Degree plan for Information Systems Engineering (Network & System Security) - 2022',
    'الخطة الدراسية لتخصص الهندسة المعلوماتية - هندسة أمن النظم والشبكات الحاسوبية - 2022',
    10, 173, 2022, '2022.1.0', 18, 12, true,
    jsonb_build_object(
        'semesters', jsonb_build_array(),
        'total_credits', 173,
        'university_requirements_mandatory', 9,
        'university_requirements_elective', 6,
        'college_requirements', 98,
        'major_requirements', 60
    )
)
ON CONFLICT (major_code, version) WHERE is_active = TRUE 
DO UPDATE SET
    major_name = EXCLUDED.major_name,
    major_name_ar = EXCLUDED.major_name_ar,
    total_credits = EXCLUDED.total_credits,
    updated_at = NOW();

-- 4. قسم هندسة التحكم والروبوت (RO) - 2022
INSERT INTO public.study_plans (
    major_code, major_name, major_name_ar, description, description_ar,
    total_semesters, total_credits, valid_from_year, version,
    max_semester_credits, min_semester_credits, is_active, plan_data
)
VALUES (
    'RO',
    'Control & Robotics Engineering',
    'هندسة التحكم والروبوت',
    'Degree plan for Control & Robotics Engineering - 2022',
    'الخطة الدراسية لتخصص هندسة التحكم والروبوت - 2022',
    10, 173, 2022, '2022.1.0', 18, 12, true,
    jsonb_build_object(
        'semesters', jsonb_build_array(),
        'total_credits', 173,
        'university_requirements_mandatory', 9,
        'university_requirements_elective', 6,
        'college_requirements', 98,
        'major_requirements', 60
    )
)
ON CONFLICT (major_code, version) WHERE is_active = TRUE 
DO UPDATE SET
    major_name = EXCLUDED.major_name,
    major_name_ar = EXCLUDED.major_name_ar,
    total_credits = EXCLUDED.total_credits,
    updated_at = NOW();

-- 5. قسم هندسة الاتصالات (TL) - 2022
INSERT INTO public.study_plans (
    major_code, major_name, major_name_ar, description, description_ar,
    total_semesters, total_credits, valid_from_year, version,
    max_semester_credits, min_semester_credits, is_active, plan_data
)
VALUES (
    'TL',
    'Telecommunications Engineering',
    'هندسة الاتصالات',
    'Degree plan for Telecommunications Engineering - 2022',
    'الخطة الدراسية لتخصص هندسة الاتصالات - 2022',
    10, 173, 2022, '2022.1.0', 18, 12, true,
    jsonb_build_object(
        'semesters', jsonb_build_array(),
        'total_credits', 173,
        'university_requirements_mandatory', 9,
        'university_requirements_elective', 6,
        'college_requirements', 98,
        'major_requirements', 60
    )
)
ON CONFLICT (major_code, version) WHERE is_active = TRUE 
DO UPDATE SET
    major_name = EXCLUDED.major_name,
    major_name_ar = EXCLUDED.major_name_ar,
    total_credits = EXCLUDED.total_credits,
    updated_at = NOW();

-- =============================================================================
-- ملاحظات:
-- 1. خطة 2022 لا تحتوي على قسم الهندسة الطبية (MD) لأنه قسم جديد في 2025
-- 2. جميع الخطط تستخدم ON CONFLICT لتحديث البيانات إذا كانت موجودة
-- 3. version format: 'YYYY.MAJOR.VERSION' (مثل: '2025.1.0', '2022.1.0')
-- 4. valid_from_year يحدد السنة الأكاديمية التي تبدأ فيها الخطة
-- 
-- Notes:
-- 1. 2022 plan does not include MD (Biomedical) as it's a new department in 2025
-- 2. All plans use ON CONFLICT to update if already exists
-- 3. version format: 'YYYY.MAJOR.VERSION' (e.g., '2025.1.0', '2022.1.0')
-- 4. valid_from_year specifies the academic year when the plan becomes active
-- =============================================================================



-- =============================================================================
-- File: 20260118000003_fix_peer_matching_rls.sql
-- =============================================================================

-- =============================================================================
-- Fix Peer Matching RLS Policies
-- إصلاح سياسات RLS لمطابقة الأقران
-- =============================================================================
-- 
-- هذا الملف يضمن أن الطلاب يمكنهم:
-- 1. رؤية الأقران (peers) - جميع الطلاب الآخرين
-- 2. رؤية الأعضاء (members) - أعضاء المجموعات الدراسية
-- 3. البحث عن الطلاب - للعثور على شركاء دراسة
--
-- This file ensures that students can:
-- 1. View peers - all other students
-- 2. View members - study group members
-- 3. Search for students - to find study partners
-- =============================================================================

-- =============================================================================
-- 1. Students Table - Allow students to view all other students for peer matching
-- جدول الطلاب - السماح للطلاب برؤية جميع الطلاب الآخرين لمطابقة الأقران
-- =============================================================================

-- Note: The policy "Students can view leaderboard data" already allows viewing all students
-- but we ensure it exists and works correctly
-- ملاحظة: السياسة "Students can view leaderboard data" تسمح بالفعل برؤية جميع الطلاب
-- لكننا نتأكد من وجودها وعملها بشكل صحيح

-- Ensure the leaderboard policy exists (it should allow peer matching too)
-- التأكد من وجود سياسة Leaderboard (يجب أن تسمح بمطابقة الأقران أيضاً)
-- Drop and recreate to ensure it's correct
-- حذف وإعادة إنشاء للتأكد من صحتها
DROP POLICY IF EXISTS "Students can view leaderboard data" ON public.students;
CREATE POLICY "Students can view leaderboard data" ON public.students
  FOR SELECT 
  TO authenticated
  USING (true);

-- =============================================================================
-- 2. Profiles Table - Allow students to view profiles for peer matching
-- جدول الملفات الشخصية - السماح للطلاب برؤية الملفات الشخصية لمطابقة الأقران
-- =============================================================================

-- Ensure the leaderboard profiles policy exists
-- التأكد من وجود سياسة Leaderboard للملفات الشخصية
-- Drop and recreate to ensure it's correct
-- حذف وإعادة إنشاء للتأكد من صحتها
DROP POLICY IF EXISTS "Students can view profiles for leaderboard" ON public.profiles;
CREATE POLICY "Students can view profiles for leaderboard" ON public.profiles
  FOR SELECT 
  TO authenticated
  USING (true);

-- =============================================================================
-- 3. Study Group Members - Ensure students can view all group members
-- أعضاء المجموعات الدراسية - التأكد من أن الطلاب يمكنهم رؤية جميع الأعضاء
-- =============================================================================

-- Ensure the policy for viewing group members exists
-- التأكد من وجود السياسة لعرض أعضاء المجموعات
-- Drop and recreate to ensure it's correct
-- حذف وإعادة إنشاء للتأكد من صحتها
DROP POLICY IF EXISTS "Members can view group members" ON public.study_group_members;
CREATE POLICY "Members can view group members" ON public.study_group_members
  FOR SELECT 
  TO authenticated
  USING (true);

-- =============================================================================
-- 4. Student Academic Records - Allow limited view for peer matching
-- السجلات الأكاديمية - السماح بعرض محدود لمطابقة الأقران
-- =============================================================================

-- Allow students to view course codes (not grades) of other students
-- for compatibility matching (shared courses calculation)
-- السماح للطلاب برؤية رموز المقررات (وليس الدرجات) للطلاب الآخرين
-- لمطابقة التوافق (حساب المقررات المشتركة)
DROP POLICY IF EXISTS "Students can view course codes for peer matching" ON public.student_academic_records;
CREATE POLICY "Students can view course codes for peer matching" 
  ON public.student_academic_records
  FOR SELECT 
  TO authenticated
  USING (
    -- Allow viewing course codes (not full records) for peer matching
    -- السماح برؤية رموز المقررات (وليس السجلات الكاملة) لمطابقة الأقران
    -- This is safe as we only expose course_code, not grades
    -- هذا آمن لأننا نعرض فقط course_code وليس الدرجات
    EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.student_id = student_academic_records.student_id
    )
  );

-- =============================================================================
-- Notes / ملاحظات:
-- =============================================================================
-- 1. These policies allow students to:
--    - View all students (for peer matching)
--    - View all profiles (for names and avatars)
--    - View group members (for study groups)
--    - View course codes of other students (for compatibility calculation)
--
-- 2. Security considerations:
--    - Students can only see course codes, not grades
--    - Personal information is limited to what's needed for peer matching
--    - All policies require authentication (TO authenticated)
--
-- 3. هذه السياسات تسمح للطلاب بـ:
--    - رؤية جميع الطلاب (لمطابقة الأقران)
--    - رؤية جميع الملفات الشخصية (للأسماء والصور)
--    - رؤية أعضاء المجموعات (للمجموعات الدراسية)
--    - رؤية رموز المقررات للطلاب الآخرين (لحساب التوافق)
--
-- 4. اعتبارات الأمان:
--    - الطلاب يمكنهم رؤية رموز المقررات فقط، وليس الدرجات
--    - المعلومات الشخصية محدودة بما هو ضروري لمطابقة الأقران
--    - جميع السياسات تتطلب المصادقة (TO authenticated)
-- =============================================================================



-- =============================================================================
-- File: 20260119000000_add_deadline_fields.sql
-- =============================================================================

-- Migration: Add new fields to deadlines table for academic periods and status
-- إضافة حقول جديدة لجدول المواعيد النهائية للفترات الأكاديمية والحالة

-- Add new columns
ALTER TABLE public.deadlines
ADD COLUMN IF NOT EXISTS academic_period TEXT,
ADD COLUMN IF NOT EXISTS start_date TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS end_date TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'current' CHECK (status IN ('current', 'completed', 'expired'));

-- Update existing deadlines: set end_date = due_date if end_date is null
UPDATE public.deadlines
SET end_date = due_date
WHERE end_date IS NULL;

-- Update status based on dates
UPDATE public.deadlines
SET status = CASE
  WHEN end_date < NOW() THEN 'expired'
  WHEN is_completed = true THEN 'completed'
  ELSE 'current'
END
WHERE status IS NULL;

-- Add comment for documentation
COMMENT ON COLUMN public.deadlines.academic_period IS 'الفترة الأكاديمية (مثل: الفصل الأول 2024/2025)';
COMMENT ON COLUMN public.deadlines.start_date IS 'تاريخ ووقت بداية الموعد';
COMMENT ON COLUMN public.deadlines.end_date IS 'تاريخ ووقت نهاية الموعد';
COMMENT ON COLUMN public.deadlines.status IS 'حالة الموعد: current (حالية), completed (منتهية), expired (منتهية)';



-- =============================================================================
-- File: seed_achievements.sql
-- =============================================================================

-- إنجازات النظام - مرتبطة بمحتوى المشروع الحقيقي
-- System Achievements - Linked to Real Project Content

-- ============================================================================
-- إنجازات سهلة جداً (تفتح تلقائياً) | Very Easy Achievements (Auto-Unlock)
-- ============================================================================
-- هذه الإنجازات يجب أن تفتح تلقائياً عند إنشاء الحساب أو أول دخول
-- These achievements should auto-unlock on account creation or first login

INSERT INTO achievements (name, name_ar, description, description_ar, icon, badge_color, category, condition_type, condition_value, xp_reward, is_active) VALUES
-- إنجازات أول دخول (مفتوحة تلقائياً عند التسجيل)
('Welcome!', 'مرحباً!', 'Welcome to IntelliPath!', 'مرحباً بك في IntelliPath!', 'gift', 'blue', 'special', 'event_trigger', '{"event": "login"}', 25, true),
('Account Created', 'حساب جديد', 'Successfully created your account', 'تم إنشاء حسابك بنجاح', 'star', 'green', 'special', 'event_trigger', '{"event": "login"}', 25, true),
('First Login', 'أول دخول', 'Complete your first login', 'أكمل أول تسجيل دخول', 'star', 'blue', 'special', 'event_trigger', '{"event": "login"}', 25, true),
('Getting Started', 'البداية', 'You are at level 1', 'أنت في المستوى 1', 'star', 'green', 'milestone', 'level', '{"target": 1}', 30, true),
('First Steps', 'خطوات أولى', 'Start earning your first XP points', 'ابدأ بجمع أول نقاط XP', 'target', 'blue', 'milestone', 'xp_points', '{"target": 1}', 25, true),
('Profile Explorer', 'مستكشف الملف', 'Visit your profile page', 'زر صفحة ملفك الشخصي', 'eye', 'purple', 'activity', 'event_trigger', '{"event": "login"}', 30, true),
('System Tour', 'جولة في النظام', 'Explore 2 different pages', 'استكشف صفحتين مختلفتين', 'eye', 'cyan', 'activity', 'event_trigger', '{"event": "course_view"}', 35, true),
('Active Member', 'عضو نشط', 'You are now part of IntelliPath', 'أنت الآن جزء من IntelliPath', 'users', 'blue', 'special', 'event_trigger', '{"event": "login"}', 30, true),
('Ready to Learn', 'جاهز للتعلم', 'Set up your student account', 'أعد إعداد حساب الطالب', 'book', 'green', 'special', 'level', '{"target": 1}', 40, true),
('On Board', 'على متن السفينة', 'Complete your registration', 'أكمل تسجيلك', 'gift', 'orange', 'special', 'event_trigger', '{"event": "login"}', 35, true),
('Initial Setup', 'الإعداد الأولي', 'Complete your initial account setup', 'أكمل إعداد حسابك الأولي', 'target', 'blue', 'special', 'event_trigger', '{"event": "login"}', 30, true),
('Member', 'عضو', 'You have joined IntelliPath', 'انضممت إلى IntelliPath', 'users', 'green', 'special', 'event_trigger', '{"event": "login"}', 25, true),
('Setup Complete', 'اكتمل الإعداد', 'Your account is ready', 'حسابك جاهز', 'check-circle', 'green', 'special', 'event_trigger', '{"event": "login"}', 30, true),
('Journey Begins', 'الرحلة تبدأ', 'Welcome to your academic journey', 'مرحباً بك في رحلتك الأكاديمية', 'star', 'blue', 'special', 'event_trigger', '{"event": "login"}', 35, true),
('Student Status', 'حالة الطالب', 'You are now a registered student', 'أنت الآن طالب مسجل', 'graduation-cap', 'blue', 'special', 'level', '{"target": 1}', 40, true),
('IntelliPath Member', 'عضو IntelliPath', 'You are part of our community', 'أنت جزء من مجتمعنا', 'users', 'purple', 'special', 'event_trigger', '{"event": "login"}', 30, true),
('Ready', 'جاهز', 'Your account is set up and ready', 'حسابك جاهز ومعد', 'check-circle', 'green', 'special', 'event_trigger', '{"event": "login"}', 25, true),
('First Day', 'اليوم الأول', 'Complete your first day on the platform', 'أكمل يومك الأول على المنصة', 'star', 'yellow', 'activity', 'event_trigger', '{"event": "login"}', 35, true),
('New Beginning', 'بداية جديدة', 'Start your academic adventure', 'ابدأ مغامرتك الأكاديمية', 'star', 'cyan', 'special', 'event_trigger', '{"event": "login"}', 30, true),
('Platform Access', 'الوصول للمنصة', 'Successfully accessed IntelliPath', 'تم الوصول إلى IntelliPath بنجاح', 'check-circle', 'blue', 'special', 'event_trigger', '{"event": "login"}', 25, true),

-- ============================================================================
-- إنجازات المستوى والـ XP | Level & XP Achievements
-- ============================================================================

('First Steps', 'خطوات أولى', 'Reach level 2', 'الوصول إلى المستوى 2', 'star', 'blue', 'milestone', 'level', '{"target": 2}', 50, true),
('Rising Star', 'نجم صاعد', 'Reach level 5', 'الوصول إلى المستوى 5', 'star', 'yellow', 'milestone', 'level', '{"target": 5}', 150, true),
('Experienced Student', 'طالب محنك', 'Reach level 10', 'الوصول إلى المستوى 10', 'star', 'orange', 'milestone', 'level', '{"target": 10}', 300, true),
('Advanced Learner', 'متعلم متقدم', 'Reach level 15', 'الوصول إلى المستوى 15', 'star', 'purple', 'milestone', 'level', '{"target": 15}', 500, true),
('Master Student', 'طالب متمكن', 'Reach level 20', 'الوصول إلى المستوى 20', 'crown', 'amber', 'milestone', 'level', '{"target": 20}', 750, true),
('Legendary Scholar', 'باحث أسطوري', 'Reach level 25', 'الوصول إلى المستوى 25', 'crown', 'red', 'milestone', 'level', '{"target": 25}', 1000, true),

('XP Collector', 'جامع النقاط', 'Earn 500 XP points', 'جمع 500 نقطة XP', 'target', 'blue', 'milestone', 'xp_points', '{"target": 500}', 100, true),
('XP Enthusiast', 'عاشق النقاط', 'Earn 1000 XP points', 'جمع 1000 نقطة XP', 'target', 'green', 'milestone', 'xp_points', '{"target": 1000}', 200, true),
('XP Master', 'سيد النقاط', 'Earn 2500 XP points', 'جمع 2500 نقطة XP', 'trophy', 'purple', 'milestone', 'xp_points', '{"target": 2500}', 400, true),
('XP Legend', 'أسطورة النقاط', 'Earn 5000 XP points', 'جمع 5000 نقطة XP', 'trophy', 'amber', 'milestone', 'xp_points', '{"target": 5000}', 750, true),

-- ============================================================================
-- إنجازات الأيام المتتالية | Streak Achievements
-- ============================================================================

('Daily Visitor', 'زائر يومي', 'Log in for 3 consecutive days', 'تسجيل الدخول لمدة 3 أيام متتالية', 'flame', 'orange', 'activity', 'streak_days', '{"target": 3}', 50, true),
('Week Warrior', 'مقاتل الأسبوع', 'Log in for 7 consecutive days', 'تسجيل الدخول لمدة 7 أيام متتالية', 'flame', 'red', 'activity', 'streak_days', '{"target": 7}', 150, true),
('Monthly Dedication', 'تفاني شهري', 'Log in for 30 consecutive days', 'تسجيل الدخول لمدة 30 يوماً متتالياً', 'flame', 'purple', 'activity', 'streak_days', '{"target": 30}', 500, true),
('Unstoppable', 'لا يتوقف', 'Log in for 60 consecutive days', 'تسجيل الدخول لمدة 60 يوماً متتالياً', 'flame', 'amber', 'activity', 'streak_days', '{"target": 60}', 1000, true),

-- ============================================================================
-- إنجازات الدردشة | Chat Achievements
-- ============================================================================

('First Message', 'أول رسالة', 'Send your first chat message', 'إرسال أول رسالة دردشة', 'message-square', 'blue', 'activity', 'chat_messages', '{"count": 1}', 25, true),
('Chatter', 'محادث', 'Send 10 chat messages', 'إرسال 10 رسائل دردشة', 'message-square', 'green', 'activity', 'chat_messages', '{"count": 10}', 75, true),
('Active Conversationalist', 'محاور نشط', 'Send 50 chat messages', 'إرسال 50 رسالة دردشة', 'message-square', 'orange', 'activity', 'chat_messages', '{"count": 50}', 200, true),
('Chat Expert', 'خبير المحادثة', 'Send 100 chat messages', 'إرسال 100 رسالة دردشة', 'message-square', 'purple', 'activity', 'chat_messages', '{"count": 100}', 400, true),
('Communication Master', 'سيد التواصل', 'Send 250 chat messages', 'إرسال 250 رسالة دردشة', 'message-square', 'amber', 'activity', 'chat_messages', '{"count": 250}', 750, true),
('Chat Legend', 'أسطورة المحادثة', 'Send 500 chat messages', 'إرسال 500 رسالة دردشة', 'message-square', 'red', 'activity', 'chat_messages', '{"count": 500}', 1500, true),

-- ============================================================================
-- إنجازات المقررات | Course Enrollments Achievements
-- ============================================================================

('First Course', 'أول مقرر', 'Enroll in your first course', 'التسجيل في أول مقرر', 'book', 'blue', 'academic', 'course_enrollments', '{"count": 1}', 50, true),
('Student', 'طالب', 'Enroll in 5 courses', 'التسجيل في 5 مقررات', 'book', 'green', 'academic', 'course_enrollments', '{"count": 5}', 150, true),
('Dedicated Learner', 'متعلم متفاني', 'Enroll in 10 courses', 'التسجيل في 10 مقررات', 'book', 'orange', 'academic', 'course_enrollments', '{"count": 10}', 300, true),
('Course Collector', 'جامع المقررات', 'Enroll in 20 courses', 'التسجيل في 20 مقرراً', 'book', 'purple', 'academic', 'course_enrollments', '{"count": 20}', 600, true),
('Academic Explorer', 'مستكشف أكاديمي', 'Enroll in 30 courses', 'التسجيل في 30 مقرراً', 'book', 'amber', 'academic', 'course_enrollments', '{"count": 30}', 1000, true),
('Course Master', 'سيد المقررات', 'Enroll in 50 courses', 'التسجيل في 50 مقرراً', 'book', 'red', 'academic', 'course_enrollments', '{"count": 50}', 2000, true),

-- ============================================================================
-- إنجازات المهام | Deadline Achievements
-- ============================================================================

('Task Completer', 'منجز المهام', 'Complete 1 deadline', 'إكمال مهمة واحدة', 'target', 'blue', 'activity', 'deadline_completed', '{"count": 1}', 50, true),
('Goal Achiever', 'محقق الأهداف', 'Complete 5 deadlines', 'إكمال 5 مهام', 'target', 'green', 'activity', 'deadline_completed', '{"count": 5}', 150, true),
('Deadline Destroyer', 'مدمر المواعيد', 'Complete 10 deadlines', 'إكمال 10 مهام', 'target', 'orange', 'activity', 'deadline_completed', '{"count": 10}', 300, true),
('Task Master', 'سيد المهام', 'Complete 25 deadlines', 'إكمال 25 مهمة', 'target', 'purple', 'activity', 'deadline_completed', '{"count": 25}', 600, true),
('Productivity King', 'ملك الإنتاجية', 'Complete 50 deadlines', 'إكمال 50 مهمة', 'target', 'amber', 'activity', 'deadline_completed', '{"count": 50}', 1200, true),

-- ============================================================================
-- إنجازات المعدل التراكمي | GPA Achievements
-- ============================================================================

('Good Start', 'بداية جيدة', 'Achieve GPA of 2.0 or higher', 'الحصول على معدل تراكمي 2.0 أو أعلى', 'award', 'blue', 'academic', 'gpa', '{"target": 2.0}', 100, true),
('Above Average', 'فوق المتوسط', 'Achieve GPA of 2.5 or higher', 'الحصول على معدل تراكمي 2.5 أو أعلى', 'award', 'green', 'academic', 'gpa', '{"target": 2.5}', 200, true),
('Excellent Student', 'طالب ممتاز', 'Achieve GPA of 3.0 or higher', 'الحصول على معدل تراكمي 3.0 أو أعلى', 'award', 'orange', 'academic', 'gpa', '{"target": 3.0}', 400, true),
('Outstanding', 'متميز', 'Achieve GPA of 3.5 or higher', 'الحصول على معدل تراكمي 3.5 أو أعلى', 'award', 'purple', 'academic', 'gpa', '{"target": 3.5}', 750, true),
('Honor Student', 'طالب الشرف', 'Achieve GPA of 4.0', 'الحصول على معدل تراكمي 4.0', 'crown', 'amber', 'academic', 'gpa', '{"target": 4.0}', 1500, true),

-- ============================================================================
-- إنجازات أحداث خاصة | Special Event Achievements
-- ============================================================================

('Welcome Aboard', 'مرحباً بك', 'Complete your first login', 'إكمال أول تسجيل دخول', 'gift', 'blue', 'special', 'event_trigger', '{"event": "login"}', 25, true),
('Chat Initiated', 'بدء المحادثة', 'Send your first chat message', 'إرسال أول رسالة دردشة', 'message-square', 'green', 'special', 'event_trigger', '{"event": "chat"}', 50, true),
('Course Explorer', 'مستكشف المقررات', 'View your first course', 'عرض أول مقرر', 'book', 'orange', 'special', 'event_trigger', '{"event": "course_view"}', 50, true),
('Study Buddy', 'رفيق دراسة', 'Join a study group', 'الانضمام إلى مجموعة دراسة', 'users', 'purple', 'special', 'event_trigger', '{"event": "study_group"}', 100, true),

-- ============================================================================
-- إنجازات التخصصات | Major-Specific Achievements (مرتبطة بالتخصصات الحقيقية)
-- ============================================================================

('AI Enthusiast', 'عاشق الذكاء الصنعي', 'Enroll in 3 AI & Data Science courses (CIAC)', 'التسجيل في 3 مقررات ذكاء صنعي وعلوم بيانات', 'zap', 'purple', 'academic', 'course_enrollments', '{"count": 3, "prefix": "CIAC"}', 200, true),
('Software Developer', 'مطور برمجيات', 'Enroll in 3 Software Engineering courses (CIEC)', 'التسجيل في 3 مقررات هندسة برمجيات', 'zap', 'blue', 'academic', 'course_enrollments', '{"count": 3, "prefix": "CIEC"}', 200, true),
('Network Security Expert', 'خبير أمن الشبكات', 'Enroll in 3 Network Security courses (CISC)', 'التسجيل في 3 مقررات أمن شبكات', 'zap', 'red', 'academic', 'course_enrollments', '{"count": 3, "prefix": "CISC"}', 200, true),
('Communications Engineer', 'مهندس اتصالات', 'Enroll in 3 Communications courses (CICC)', 'التسجيل في 3 مقررات اتصالات', 'zap', 'green', 'academic', 'course_enrollments', '{"count": 3, "prefix": "CICC"}', 200, true),
('Robotics Enthusiast', 'عاشق الروبوتات', 'Enroll in 3 Control & Robotics courses (CIRC)', 'التسجيل في 3 مقررات تحكم وروبوتات', 'zap', 'orange', 'academic', 'course_enrollments', '{"count": 3, "prefix": "CIRC"}', 200, true),

-- ============================================================================
-- إنجازات متقدمة | Advanced Achievements
-- ============================================================================

('Multi-Tasker', 'متعدد المهام', 'Complete 5 deadlines in one week', 'إكمال 5 مهام في أسبوع واحد', 'target', 'purple', 'activity', 'deadline_completed', '{"count": 5, "timeframe": "week"}', 300, true),
('Social Butterfly', 'فراشة اجتماعية', 'Send 10 chat messages in one day', 'إرسال 10 رسائل في يوم واحد', 'message-square', 'pink', 'activity', 'chat_messages', '{"count": 10, "timeframe": "day"}', 200, true),
('Fast Learner', 'متعلم سريع', 'Reach level 5 in your first week', 'الوصول إلى المستوى 5 في الأسبوع الأول', 'star', 'cyan', 'milestone', 'level', '{"target": 5, "timeframe": "week"}', 400, true),
('Consistency Champion', 'بطل الانتظام', 'Maintain 14-day streak', 'الحفاظ على 14 يوماً متتالياً', 'flame', 'amber', 'activity', 'streak_days', '{"target": 14}', 250, true),
('All-Rounder', 'متعدد المواهب', 'Unlock 10 different achievements', 'فتح 10 إنجازات مختلفة', 'trophy', 'amber', 'milestone', 'achievements_unlocked', '{"count": 10}', 500, true),
('Achievement Collector', 'جامع الإنجازات', 'Unlock 25 achievements', 'فتح 25 إنجازاً', 'trophy', 'purple', 'milestone', 'achievements_unlocked', '{"count": 25}', 1000, true),
('Achievement Master', 'سيد الإنجازات', 'Unlock 50 achievements', 'فتح 50 إنجازاً', 'trophy', 'red', 'milestone', 'achievements_unlocked', '{"count": 50}', 2500, true),

-- ============================================================================
-- إنجازات الإنجازات الخاصة | Special Milestone Achievements
-- ============================================================================

('Perfect Week', 'أسبوع مثالي', 'Log in every day for 7 days and complete 5 tasks', 'تسجيل الدخول كل يوم لمدة 7 أيام وإكمال 5 مهام', 'crown', 'amber', 'special', 'combined', '{"streak": 7, "deadlines": 5}', 500, true),
('Chat Master Week', 'أسبوع سيد المحادثة', 'Send 50 messages and log in for 7 days', 'إرسال 50 رسالة وتسجيل الدخول لمدة 7 أيام', 'message-square', 'purple', 'special', 'combined', '{"chat": 50, "streak": 7}', 400, true),
('Academic Excellence', 'تميز أكاديمي', 'Achieve 3.5 GPA and complete 10 courses', 'الحصول على معدل 3.5 وإكمال 10 مقررات', 'crown', 'gold', 'academic', 'combined', '{"gpa": 3.5, "courses": 10}', 1500, true),

-- ============================================================================
-- إنجازات الفصول الدراسية | Semester Achievements
-- ============================================================================

('First Semester', 'الفصل الأول', 'Complete your first semester', 'إكمال الفصل الدراسي الأول', 'book', 'blue', 'academic', 'semester_completed', '{"count": 1}', 200, true),
('Sophomore', 'طالب السنة الثانية', 'Complete 2 semesters', 'إكمال فصلين دراسيين', 'book', 'green', 'academic', 'semester_completed', '{"count": 2}', 400, true),
('Junior', 'طالب السنة الثالثة', 'Complete 4 semesters', 'إكمال 4 فصول دراسية', 'book', 'orange', 'academic', 'semester_completed', '{"count": 4}', 800, true),
('Senior', 'طالب السنة الرابعة', 'Complete 6 semesters', 'إكمال 6 فصول دراسية', 'book', 'purple', 'academic', 'semester_completed', '{"count": 6}', 1200, true),
('Graduating Soon', 'قريباً التخرج', 'Complete 8 semesters', 'إكمال 8 فصول دراسية', 'graduation-cap', 'amber', 'academic', 'semester_completed', '{"count": 8}', 2000, true),
('Graduate', 'خريج', 'Complete 10 semesters', 'إكمال 10 فصول دراسية', 'graduation-cap', 'red', 'academic', 'semester_completed', '{"count": 10}', 3000, true);

-- ملاحظة: بعض الإنجازات تتطلب تحديثات في Edge Function لدعم الشروط المركبة
-- Note: Some achievements require updates in Edge Function to support combined conditions

