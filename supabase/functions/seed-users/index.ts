import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Test users data
const adminUsers = [
  { email: 'admin1@intellipath.edu', password: 'Admin@2026!', name: 'مدير النظام الأول', student_id: '1000001' },
  { email: 'admin2@intellipath.edu', password: 'Admin@2026!', name: 'مدير النظام الثاني', student_id: '1000002' },
  { email: 'admin3@intellipath.edu', password: 'Admin@2026!', name: 'مدير النظام الثالث', student_id: '1000003' },
  { email: 'admin4@intellipath.edu', password: 'Admin@2026!', name: 'مدير النظام الرابع', student_id: '1000004' },
  { email: 'admin5@intellipath.edu', password: 'Admin@2026!', name: 'مدير النظام الخامس', student_id: '1000005' },
];

const advisorUsers = [
  { email: 'advisor1@intellipath.edu', password: 'Advisor@2026!', name: 'المرشد الأكاديمي الأول', student_id: '2000001' },
  { email: 'advisor2@intellipath.edu', password: 'Advisor@2026!', name: 'المرشد الأكاديمي الثاني', student_id: '2000002' },
  { email: 'advisor3@intellipath.edu', password: 'Advisor@2026!', name: 'المرشد الأكاديمي الثالث', student_id: '2000003' },
  { email: 'advisor4@intellipath.edu', password: 'Advisor@2026!', name: 'المرشد الأكاديمي الرابع', student_id: '2000004' },
  { email: 'advisor5@intellipath.edu', password: 'Advisor@2026!', name: 'المرشد الأكاديمي الخامس', student_id: '2000005' },
];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const results = {
      admins: [] as any[],
      advisors: [] as any[],
      errors: [] as string[]
    };

    // Create admin users
    for (const admin of adminUsers) {
      try {
        // Create user
        const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
          email: admin.email,
          password: admin.password,
          email_confirm: true,
          user_metadata: {
            full_name: admin.name,
            student_id: admin.student_id,
            department: 'إدارة النظام'
          }
        });

        if (authError) {
          if (authError.message.includes('already been registered')) {
            // User exists, get their ID and update role
            const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
            const existingUser = existingUsers?.users.find(u => u.email === admin.email);
            if (existingUser) {
              // Update role to admin
              await supabaseAdmin
                .from('user_roles')
                .upsert({ user_id: existingUser.id, role: 'admin' }, { onConflict: 'user_id,role' });
              
              results.admins.push({ email: admin.email, status: 'exists_updated', password: admin.password });
            }
          } else {
            results.errors.push(`Admin ${admin.email}: ${authError.message}`);
          }
          continue;
        }

        if (authData?.user) {
          // Assign admin role
          await supabaseAdmin
            .from('user_roles')
            .upsert({ user_id: authData.user.id, role: 'admin' }, { onConflict: 'user_id,role' });

          results.admins.push({ 
            email: admin.email, 
            password: admin.password,
            name: admin.name,
            status: 'created' 
          });
        }
      } catch (err: any) {
        results.errors.push(`Admin ${admin.email}: ${err.message}`);
      }
    }

    // Create advisor users
    for (const advisor of advisorUsers) {
      try {
        const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
          email: advisor.email,
          password: advisor.password,
          email_confirm: true,
          user_metadata: {
            full_name: advisor.name,
            student_id: advisor.student_id,
            department: 'الإرشاد الأكاديمي'
          }
        });

        if (authError) {
          if (authError.message.includes('already been registered')) {
            const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
            const existingUser = existingUsers?.users.find(u => u.email === advisor.email);
            if (existingUser) {
              await supabaseAdmin
                .from('user_roles')
                .upsert({ user_id: existingUser.id, role: 'advisor' }, { onConflict: 'user_id,role' });
              
              results.advisors.push({ email: advisor.email, status: 'exists_updated', password: advisor.password });
            }
          } else {
            results.errors.push(`Advisor ${advisor.email}: ${authError.message}`);
          }
          continue;
        }

        if (authData?.user) {
          await supabaseAdmin
            .from('user_roles')
            .upsert({ user_id: authData.user.id, role: 'advisor' }, { onConflict: 'user_id,role' });

          results.advisors.push({ 
            email: advisor.email, 
            password: advisor.password,
            name: advisor.name,
            status: 'created' 
          });
        }
      } catch (err: any) {
        results.errors.push(`Advisor ${advisor.email}: ${err.message}`);
      }
    }

    console.log('[Seed-Users] Results:', JSON.stringify(results, null, 2));

    return new Response(JSON.stringify({
      success: true,
      message: 'Users seeded successfully',
      results
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error: any) {
    console.error('[Seed-Users] Error:', error);
    return new Response(JSON.stringify({
      success: false,
      error: error.message
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
