import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://deno.land/x/zod@v3.22.4/mod.ts";

// Allowed origins for this sensitive endpoint
const ALLOWED_ORIGINS = [
  'https://exiinumslsvzssrmocmz.lovable.dev',
  'https://intellipath.spu.edu.sy',
  'http://localhost:5173',
  'http://localhost:3000',
];

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  const allowedOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Credentials': 'true',
  };
}

const ERROR_CODES = {
  VALIDATION_ERR: 'VALIDATION_ERR_001',
  AUTH_REQUIRED: 'AUTH_ERR_001',
  FORBIDDEN: 'AUTH_ERR_002',
  UNKNOWN_ERR: 'UNKNOWN_ERR_001',
};

function createErrorResponse(code: string, message: string, message_ar: string, status: number, corsHeaders: Record<string, string>): Response {
  return new Response(
    JSON.stringify({ 
      success: false,
      error: { code, message, message_ar } 
    }),
    { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}

// Input validation schema
const LinkStudentSchema = z.object({
  student_id: z.string().regex(/^\d{7,10}$/, "Invalid student ID format").optional(),
  full_name: z.string().min(2).max(100).optional(),
});

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get the authorization header
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return createErrorResponse(
        ERROR_CODES.AUTH_REQUIRED,
        'Authentication required',
        'المصادقة مطلوبة',
        401,
        corsHeaders
      );
    }

    // Verify the JWT and get the user
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return createErrorResponse(
        ERROR_CODES.AUTH_REQUIRED,
        'Invalid or expired session',
        'الجلسة غير صالحة أو منتهية',
        401,
        corsHeaders
      );
    }

    // Parse and validate request body
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return createErrorResponse(
        ERROR_CODES.VALIDATION_ERR,
        'Invalid request format',
        'صيغة الطلب غير صالحة',
        400,
        corsHeaders
      );
    }

    const validationResult = LinkStudentSchema.safeParse(body);
    if (!validationResult.success) {
      console.log('[LinkStudent] Validation error:', validationResult.error.issues);
      return createErrorResponse(
        ERROR_CODES.VALIDATION_ERR,
        'Invalid request format',
        'صيغة الطلب غير صالحة',
        400,
        corsHeaders
      );
    }

    const { student_id, full_name } = validationResult.data;
    
    // Security: User can only link themselves, not other users
    const user_id = user.id;

    console.log(`Attempting to link user ${user_id} with student_id: ${student_id}, name: ${full_name}`);

    let linkedStudent = null;

    // Link by student_id if provided
    if (student_id) {
      // First check if user already has a linked student record
      const { data: existingLink } = await supabase
        .from("students")
        .select("id, student_id")
        .eq("user_id", user_id)
        .maybeSingle();

      if (existingLink && /^\d{7,10}$/.test(existingLink.student_id)) {
        // User already linked - cannot change
        return new Response(
          JSON.stringify({ 
            error: "Your account is already linked to a university ID. This cannot be changed.",
            success: false,
            linked: true,
            student_id: existingLink.student_id,
          }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Check if student_id exists and is available
      const { data: student } = await supabase
        .from("students")
        .select("id, student_id, user_id")
        .eq("student_id", student_id)
        .maybeSingle();

      if (student && student.user_id && student.user_id !== user_id) {
        // Linked to different user - inform that it's already registered
        console.log(`[LinkStudent] Student ${student_id} already linked to different user`);
        return createErrorResponse(
          ERROR_CODES.FORBIDDEN,
          'This student ID is already linked to another account',
          'هذا الرقم الجامعي مرتبط بحساب آخر بالفعل',
          403,
          corsHeaders
        );
      }

      if (student && !student.user_id) {
        // Student exists and not linked - link them
        const { error: updateError } = await supabase
          .from("students")
          .update({ user_id: user_id })
          .eq("id", student.id);

        if (!updateError) {
          linkedStudent = student;
          console.log(`Successfully linked user ${user_id} to existing student ${student_id}`);
        } else {
          console.error(`Error linking student: ${updateError.message}`);
        }
      } else if (student && student.user_id === user_id) {
        // Already linked to this user
        linkedStudent = student;
        console.log(`Student ${student_id} already linked to user ${user_id}`);
      } else {
        // Student doesn't exist - update existing student record or create one
        if (existingLink) {
          // Update existing auto-generated record with real student_id
          const { error: updateError } = await supabase
            .from("students")
            .update({ student_id: student_id })
            .eq("id", existingLink.id);

          if (!updateError) {
            linkedStudent = { ...existingLink, student_id };
            console.log(`Updated user ${user_id} with student_id ${student_id}`);
          }
        } else {
          // Create new student record
          const { data: newStudent, error: insertError } = await supabase
            .from("students")
            .insert({
              user_id: user_id,
              student_id: student_id,
              department: "غير محدد",
              year_level: 1,
            })
            .select()
            .single();

          if (!insertError && newStudent) {
            linkedStudent = newStudent;
            console.log(`Created new student ${student_id} for user ${user_id}`);
          }
        }
      }
    }

    // Update the profiles table if we have data
    if (full_name) {
      const { data: existingProfile } = await supabase
        .from("profiles")
        .select("id")
        .eq("user_id", user_id)
        .single();

      if (!existingProfile) {
        await supabase
          .from("profiles")
          .insert({
            user_id: user_id,
            full_name: full_name,
            email: user.email || '',
          });
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        linked: !!linkedStudent,
        student_id: linkedStudent?.student_id || null,
        message: linkedStudent 
          ? `Successfully linked to student ${linkedStudent.student_id}`
          : student_id 
            ? `Student ${student_id} not found or already linked`
            : "No student_id provided for linking",
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.error("[LinkStudent] Unexpected error:", error);
    return createErrorResponse(
      ERROR_CODES.UNKNOWN_ERR,
      'An unexpected error occurred',
      'حدث خطأ غير متوقع',
      500,
      getCorsHeaders(req)
    );
  }
});
