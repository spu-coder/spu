/**
 * Script to activate/seed achievements using admin account
 * سكريبت لنشر/تفعيل الإنجازات باستخدام حساب الأدمن
 * 
 * Usage:
 *   npx tsx scripts/activate_achievements.ts
 * 
 * أو من المتصفح:
 *   استورد هذا الملف في صفحة الأدمن
 */

import { createClient } from '@supabase/supabase-js';
import { seedAchievements } from './seed_achievements';

// Get environment variables
const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('❌ Missing environment variables!');
  console.error('Please set VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

// Create Supabase client with service role key (bypasses RLS)
const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function activateAchievements() {
  console.log('🚀 Starting achievement activation...\n');

  try {
    // Seed achievements using admin permissions
    const result = await seedAchievements(supabase);
    
    console.log('\n✅ Achievement activation complete!');
    console.log(`   Success: ${result.successCount}`);
    console.log(`   Errors: ${result.errorCount}`);
    console.log(`   Total: ${result.total}`);
    
    // Also activate all achievements (set is_active = true)
    console.log('\n📋 Activating all achievements...');
    const { data, error } = await supabase
      .from('achievements')
      .update({ is_active: true })
      .neq('is_active', true)
      .select();

    if (error) {
      console.error('❌ Error activating achievements:', error);
    } else {
      console.log(`✅ Activated ${data?.length || 0} achievements`);
    }

    return result;
  } catch (error) {
    console.error('❌ Error:', error);
    throw error;
  }
}

// Run if called directly
if (require.main === module) {
  activateAchievements()
    .then(() => {
      console.log('\n✅ Done!');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Failed:', error);
      process.exit(1);
    });
}

export { activateAchievements };
