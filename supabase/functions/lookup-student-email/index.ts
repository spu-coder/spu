/**
 * Lookup Student Email by University ID
 * دالة البحث عن البريد الإلكتروني للطالب بناءً على الرقم الجامعي
 * 
 * This is a PUBLIC endpoint (no auth required) used during login
 * to find the email associated with a student ID.
 * 
 * Security: Only returns email, no other sensitive data.
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Input validation
const RequestSchema = z.object({
  student_id: z.string().regex(/^\d{7,10}$/, "Invalid student ID format"),
});

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Parse and validate request
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Invalid JSON',
          error_ar: 'صيغة غير صالحة'
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const validation = RequestSchema.safeParse(body);
    if (!validation.success) {
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Invalid student ID format',
          error_ar: 'صيغة الرقم الجامعي غير صالحة'
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { student_id } = validation.data;
    console.log(`[LookupStudentEmail] Looking up student_id: ${student_id}`);

    // Find student by student_id
    const { data: student, error: studentError } = await supabase
      .from('students')
      .select('user_id')
      .eq('student_id', student_id)
      .maybeSingle();

    if (studentError) {
      console.error('[LookupStudentEmail] DB error:', studentError);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: 'Database error',
          error_ar: 'خطأ في قاعدة البيانات'
        }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!student || !student.user_id) {
      console.log(`[LookupStudentEmail] Student ${student_id} not found`);
      return new Response(
        JSON.stringify({ 
          success: false, 
          found: false,
          error: 'Student ID not registered',
          error_ar: 'الرقم الجامعي غير مسجل في النظام'
        }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get email from profiles
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('email')
      .eq('user_id', student.user_id)
      .maybeSingle();

    if (profileError || !profile?.email) {
      console.log(`[LookupStudentEmail] No profile/email for user ${student.user_id}`);
      return new Response(
        JSON.stringify({ 
          success: false, 
          found: false,
          error: 'No email associated with this student',
          error_ar: 'لا يوجد بريد إلكتروني مرتبط بهذا الرقم'
        }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`[LookupStudentEmail] Found email for student ${student_id}`);
    
    return new Response(
      JSON.stringify({ 
        success: true, 
        found: true,
        email: profile.email 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('[LookupStudentEmail] Unexpected error:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: 'Unexpected error',
        error_ar: 'حدث خطأ غير متوقع'
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
