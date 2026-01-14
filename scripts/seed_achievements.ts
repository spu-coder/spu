/**
 * سكريبت إضافة الإنجازات التلقائي
 * Script to seed achievements automatically
 * 
 * يمكن تشغيله من واجهة الأدمن أو من Terminal
 * Can be run from Admin interface or Terminal
 */

// Export the achievements data and function separately for flexibility

interface Achievement {
  name: string;
  name_ar: string;
  description: string;
  description_ar: string;
  icon: string;
  badge_color: string;
  category: string;
  condition_type: string;
  condition_value: any;
  xp_reward: number;
  is_active: boolean;
}

const achievements: Achievement[] = [
  // Very Easy Achievements (Auto-Unlock on first login) - إنجازات سهلة جداً تفتح تلقائياً
  { name: 'Welcome!', name_ar: 'مرحباً!', description: 'Welcome to IntelliPath!', description_ar: 'مرحباً بك في IntelliPath!', icon: 'gift', badge_color: 'blue', category: 'special', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 25, is_active: true },
  { name: 'Account Created', name_ar: 'حساب جديد', description: 'Successfully created your account', description_ar: 'تم إنشاء حسابك بنجاح', icon: 'star', badge_color: 'green', category: 'special', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 25, is_active: true },
  { name: 'First Login', name_ar: 'أول دخول', description: 'Complete your first login', description_ar: 'أكمل أول تسجيل دخول', icon: 'star', badge_color: 'blue', category: 'special', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 25, is_active: true },
  { name: 'Getting Started', name_ar: 'البداية', description: 'You are at level 1', description_ar: 'أنت في المستوى 1', icon: 'star', badge_color: 'green', category: 'milestone', condition_type: 'level', condition_value: { target: 1 }, xp_reward: 30, is_active: true },
  { name: 'First Steps', name_ar: 'خطوات أولى', description: 'Start earning your first XP points', description_ar: 'ابدأ بجمع أول نقاط XP', icon: 'target', badge_color: 'blue', category: 'milestone', condition_type: 'xp_points', condition_value: { target: 1 }, xp_reward: 25, is_active: true },
  { name: 'Profile Explorer', name_ar: 'مستكشف الملف', description: 'Visit your profile page', description_ar: 'زر صفحة ملفك الشخصي', icon: 'eye', badge_color: 'purple', category: 'activity', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 30, is_active: true },
  { name: 'System Tour', name_ar: 'جولة في النظام', description: 'Explore 2 different pages', description_ar: 'استكشف صفحتين مختلفتين', icon: 'eye', badge_color: 'cyan', category: 'activity', condition_type: 'event_trigger', condition_value: { event: 'course_view' }, xp_reward: 35, is_active: true },
  { name: 'Active Member', name_ar: 'عضو نشط', description: 'You are now part of IntelliPath', description_ar: 'أنت الآن جزء من IntelliPath', icon: 'users', badge_color: 'blue', category: 'special', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 30, is_active: true },
  { name: 'Ready to Learn', name_ar: 'جاهز للتعلم', description: 'Set up your student account', description_ar: 'أعد إعداد حساب الطالب', icon: 'book', badge_color: 'green', category: 'special', condition_type: 'level', condition_value: { target: 1 }, xp_reward: 40, is_active: true },
  { name: 'On Board', name_ar: 'على متن السفينة', description: 'Complete your registration', description_ar: 'أكمل تسجيلك', icon: 'gift', badge_color: 'orange', category: 'special', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 35, is_active: true },
  { name: 'Initial Setup', name_ar: 'الإعداد الأولي', description: 'Complete your initial account setup', description_ar: 'أكمل إعداد حسابك الأولي', icon: 'target', badge_color: 'blue', category: 'special', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 30, is_active: true },
  { name: 'Member', name_ar: 'عضو', description: 'You have joined IntelliPath', description_ar: 'انضممت إلى IntelliPath', icon: 'users', badge_color: 'green', category: 'special', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 25, is_active: true },
  { name: 'Setup Complete', name_ar: 'اكتمل الإعداد', description: 'Your account is ready', description_ar: 'حسابك جاهز', icon: 'check-circle', badge_color: 'green', category: 'special', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 30, is_active: true },
  { name: 'Journey Begins', name_ar: 'الرحلة تبدأ', description: 'Welcome to your academic journey', description_ar: 'مرحباً بك في رحلتك الأكاديمية', icon: 'star', badge_color: 'blue', category: 'special', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 35, is_active: true },
  { name: 'Student Status', name_ar: 'حالة الطالب', description: 'You are now a registered student', description_ar: 'أنت الآن طالب مسجل', icon: 'graduation-cap', badge_color: 'blue', category: 'special', condition_type: 'level', condition_value: { target: 1 }, xp_reward: 40, is_active: true },
  { name: 'IntelliPath Member', name_ar: 'عضو IntelliPath', description: 'You are part of our community', description_ar: 'أنت جزء من مجتمعنا', icon: 'users', badge_color: 'purple', category: 'special', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 30, is_active: true },
  { name: 'Ready', name_ar: 'جاهز', description: 'Your account is set up and ready', description_ar: 'حسابك جاهز ومعد', icon: 'check-circle', badge_color: 'green', category: 'special', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 25, is_active: true },
  { name: 'First Day', name_ar: 'اليوم الأول', description: 'Complete your first day on the platform', description_ar: 'أكمل يومك الأول على المنصة', icon: 'star', badge_color: 'yellow', category: 'activity', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 35, is_active: true },
  { name: 'New Beginning', name_ar: 'بداية جديدة', description: 'Start your academic adventure', description_ar: 'ابدأ مغامرتك الأكاديمية', icon: 'star', badge_color: 'cyan', category: 'special', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 30, is_active: true },
  { name: 'Platform Access', name_ar: 'الوصول للمنصة', description: 'Successfully accessed IntelliPath', description_ar: 'تم الوصول إلى IntelliPath بنجاح', icon: 'check-circle', badge_color: 'blue', category: 'special', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 25, is_active: true },
  { name: 'Active User', name_ar: 'مستخدم نشط', description: 'Log in 2 days in a row', description_ar: 'سجل دخول يومين متتاليين', icon: 'flame', badge_color: 'orange', category: 'activity', condition_type: 'streak_days', condition_value: { target: 2 }, xp_reward: 40, is_active: true },
  { name: 'First Chat', name_ar: 'أول محادثة', description: 'Start your first conversation', description_ar: 'ابدأ أول محادثة', icon: 'message-square', badge_color: 'blue', category: 'activity', condition_type: 'chat_messages', condition_value: { count: 1 }, xp_reward: 25, is_active: true },
  { name: 'Early Bird', name_ar: 'طائر باكر', description: 'Earn your first 100 XP points', description_ar: 'احصل على أول 100 نقطة XP', icon: 'star', badge_color: 'yellow', category: 'milestone', condition_type: 'xp_points', condition_value: { target: 100 }, xp_reward: 50, is_active: true },
  { name: 'On Track', name_ar: 'على الطريق', description: 'Earn 200 XP points', description_ar: 'احصل على 200 نقطة XP', icon: 'target', badge_color: 'green', category: 'milestone', condition_type: 'xp_points', condition_value: { target: 200 }, xp_reward: 75, is_active: true },

  // Level Achievements
  { name: 'First Steps', name_ar: 'خطوات أولى', description: 'Reach level 2', description_ar: 'الوصول إلى المستوى 2', icon: 'star', badge_color: 'blue', category: 'milestone', condition_type: 'level', condition_value: { target: 2 }, xp_reward: 50, is_active: true },
  { name: 'Rising Star', name_ar: 'نجم صاعد', description: 'Reach level 5', description_ar: 'الوصول إلى المستوى 5', icon: 'star', badge_color: 'yellow', category: 'milestone', condition_type: 'level', condition_value: { target: 5 }, xp_reward: 150, is_active: true },
  { name: 'Experienced Student', name_ar: 'طالب محنك', description: 'Reach level 10', description_ar: 'الوصول إلى المستوى 10', icon: 'star', badge_color: 'orange', category: 'milestone', condition_type: 'level', condition_value: { target: 10 }, xp_reward: 300, is_active: true },
  { name: 'Advanced Learner', name_ar: 'متعلم متقدم', description: 'Reach level 15', description_ar: 'الوصول إلى المستوى 15', icon: 'star', badge_color: 'purple', category: 'milestone', condition_type: 'level', condition_value: { target: 15 }, xp_reward: 500, is_active: true },
  { name: 'Master Student', name_ar: 'طالب متمكن', description: 'Reach level 20', description_ar: 'الوصول إلى المستوى 20', icon: 'crown', badge_color: 'amber', category: 'milestone', condition_type: 'level', condition_value: { target: 20 }, xp_reward: 750, is_active: true },
  { name: 'Legendary Scholar', name_ar: 'باحث أسطوري', description: 'Reach level 25', description_ar: 'الوصول إلى المستوى 25', icon: 'crown', badge_color: 'red', category: 'milestone', condition_type: 'level', condition_value: { target: 25 }, xp_reward: 1000, is_active: true },

  // XP Achievements
  { name: 'XP Collector', name_ar: 'جامع النقاط', description: 'Earn 500 XP points', description_ar: 'جمع 500 نقطة XP', icon: 'target', badge_color: 'blue', category: 'milestone', condition_type: 'xp_points', condition_value: { target: 500 }, xp_reward: 100, is_active: true },
  { name: 'XP Enthusiast', name_ar: 'عاشق النقاط', description: 'Earn 1000 XP points', description_ar: 'جمع 1000 نقطة XP', icon: 'target', badge_color: 'green', category: 'milestone', condition_type: 'xp_points', condition_value: { target: 1000 }, xp_reward: 200, is_active: true },
  { name: 'XP Master', name_ar: 'سيد النقاط', description: 'Earn 2500 XP points', description_ar: 'جمع 2500 نقطة XP', icon: 'trophy', badge_color: 'purple', category: 'milestone', condition_type: 'xp_points', condition_value: { target: 2500 }, xp_reward: 400, is_active: true },
  { name: 'XP Legend', name_ar: 'أسطورة النقاط', description: 'Earn 5000 XP points', description_ar: 'جمع 5000 نقطة XP', icon: 'trophy', badge_color: 'amber', category: 'milestone', condition_type: 'xp_points', condition_value: { target: 5000 }, xp_reward: 750, is_active: true },

  // Streak Achievements
  { name: 'Daily Visitor', name_ar: 'زائر يومي', description: 'Log in for 3 consecutive days', description_ar: 'تسجيل الدخول لمدة 3 أيام متتالية', icon: 'flame', badge_color: 'orange', category: 'activity', condition_type: 'streak_days', condition_value: { target: 3 }, xp_reward: 50, is_active: true },
  { name: 'Week Warrior', name_ar: 'مقاتل الأسبوع', description: 'Log in for 7 consecutive days', description_ar: 'تسجيل الدخول لمدة 7 أيام متتالية', icon: 'flame', badge_color: 'red', category: 'activity', condition_type: 'streak_days', condition_value: { target: 7 }, xp_reward: 150, is_active: true },
  { name: 'Monthly Dedication', name_ar: 'تفاني شهري', description: 'Log in for 30 consecutive days', description_ar: 'تسجيل الدخول لمدة 30 يوماً متتالياً', icon: 'flame', badge_color: 'purple', category: 'activity', condition_type: 'streak_days', condition_value: { target: 30 }, xp_reward: 500, is_active: true },
  { name: 'Unstoppable', name_ar: 'لا يتوقف', description: 'Log in for 60 consecutive days', description_ar: 'تسجيل الدخول لمدة 60 يوماً متتالياً', icon: 'flame', badge_color: 'amber', category: 'activity', condition_type: 'streak_days', condition_value: { target: 60 }, xp_reward: 1000, is_active: true },

  // Chat Achievements
  { name: 'First Message', name_ar: 'أول رسالة', description: 'Send your first chat message', description_ar: 'إرسال أول رسالة دردشة', icon: 'message-square', badge_color: 'blue', category: 'activity', condition_type: 'chat_messages', condition_value: { count: 1 }, xp_reward: 25, is_active: true },
  { name: 'Chatter', name_ar: 'محادث', description: 'Send 10 chat messages', description_ar: 'إرسال 10 رسائل دردشة', icon: 'message-square', badge_color: 'green', category: 'activity', condition_type: 'chat_messages', condition_value: { count: 10 }, xp_reward: 75, is_active: true },
  { name: 'Active Conversationalist', name_ar: 'محاور نشط', description: 'Send 50 chat messages', description_ar: 'إرسال 50 رسالة دردشة', icon: 'message-square', badge_color: 'orange', category: 'activity', condition_type: 'chat_messages', condition_value: { count: 50 }, xp_reward: 200, is_active: true },
  { name: 'Chat Expert', name_ar: 'خبير المحادثة', description: 'Send 100 chat messages', description_ar: 'إرسال 100 رسالة دردشة', icon: 'message-square', badge_color: 'purple', category: 'activity', condition_type: 'chat_messages', condition_value: { count: 100 }, xp_reward: 400, is_active: true },
  { name: 'Communication Master', name_ar: 'سيد التواصل', description: 'Send 250 chat messages', description_ar: 'إرسال 250 رسالة دردشة', icon: 'message-square', badge_color: 'amber', category: 'activity', condition_type: 'chat_messages', condition_value: { count: 250 }, xp_reward: 750, is_active: true },
  { name: 'Chat Legend', name_ar: 'أسطورة المحادثة', description: 'Send 500 chat messages', description_ar: 'إرسال 500 رسالة دردشة', icon: 'message-square', badge_color: 'red', category: 'activity', condition_type: 'chat_messages', condition_value: { count: 500 }, xp_reward: 1500, is_active: true },

  // Course Enrollments Achievements
  { name: 'First Course', name_ar: 'أول مقرر', description: 'Enroll in your first course', description_ar: 'التسجيل في أول مقرر', icon: 'book', badge_color: 'blue', category: 'academic', condition_type: 'course_enrollments', condition_value: { count: 1 }, xp_reward: 50, is_active: true },
  { name: 'Student', name_ar: 'طالب', description: 'Enroll in 5 courses', description_ar: 'التسجيل في 5 مقررات', icon: 'book', badge_color: 'green', category: 'academic', condition_type: 'course_enrollments', condition_value: { count: 5 }, xp_reward: 150, is_active: true },
  { name: 'Dedicated Learner', name_ar: 'متعلم متفاني', description: 'Enroll in 10 courses', description_ar: 'التسجيل في 10 مقررات', icon: 'book', badge_color: 'orange', category: 'academic', condition_type: 'course_enrollments', condition_value: { count: 10 }, xp_reward: 300, is_active: true },
  { name: 'Course Collector', name_ar: 'جامع المقررات', description: 'Enroll in 20 courses', description_ar: 'التسجيل في 20 مقرراً', icon: 'book', badge_color: 'purple', category: 'academic', condition_type: 'course_enrollments', condition_value: { count: 20 }, xp_reward: 600, is_active: true },
  { name: 'Academic Explorer', name_ar: 'مستكشف أكاديمي', description: 'Enroll in 30 courses', description_ar: 'التسجيل في 30 مقرراً', icon: 'book', badge_color: 'amber', category: 'academic', condition_type: 'course_enrollments', condition_value: { count: 30 }, xp_reward: 1000, is_active: true },
  { name: 'Course Master', name_ar: 'سيد المقررات', description: 'Enroll in 50 courses', description_ar: 'التسجيل في 50 مقرراً', icon: 'book', badge_color: 'red', category: 'academic', condition_type: 'course_enrollments', condition_value: { count: 50 }, xp_reward: 2000, is_active: true },

  // Deadline Achievements
  { name: 'Task Completer', name_ar: 'منجز المهام', description: 'Complete 1 deadline', description_ar: 'إكمال مهمة واحدة', icon: 'target', badge_color: 'blue', category: 'activity', condition_type: 'deadline_completed', condition_value: { count: 1 }, xp_reward: 50, is_active: true },
  { name: 'Goal Achiever', name_ar: 'محقق الأهداف', description: 'Complete 5 deadlines', description_ar: 'إكمال 5 مهام', icon: 'target', badge_color: 'green', category: 'activity', condition_type: 'deadline_completed', condition_value: { count: 5 }, xp_reward: 150, is_active: true },
  { name: 'Deadline Destroyer', name_ar: 'مدمر المواعيد', description: 'Complete 10 deadlines', description_ar: 'إكمال 10 مهام', icon: 'target', badge_color: 'orange', category: 'activity', condition_type: 'deadline_completed', condition_value: { count: 10 }, xp_reward: 300, is_active: true },
  { name: 'Task Master', name_ar: 'سيد المهام', description: 'Complete 25 deadlines', description_ar: 'إكمال 25 مهمة', icon: 'target', badge_color: 'purple', category: 'activity', condition_type: 'deadline_completed', condition_value: { count: 25 }, xp_reward: 600, is_active: true },
  { name: 'Productivity King', name_ar: 'ملك الإنتاجية', description: 'Complete 50 deadlines', description_ar: 'إكمال 50 مهمة', icon: 'target', badge_color: 'amber', category: 'activity', condition_type: 'deadline_completed', condition_value: { count: 50 }, xp_reward: 1200, is_active: true },

  // GPA Achievements
  { name: 'Good Start', name_ar: 'بداية جيدة', description: 'Achieve GPA of 2.0 or higher', description_ar: 'الحصول على معدل تراكمي 2.0 أو أعلى', icon: 'award', badge_color: 'blue', category: 'academic', condition_type: 'gpa', condition_value: { target: 2.0 }, xp_reward: 100, is_active: true },
  { name: 'Above Average', name_ar: 'فوق المتوسط', description: 'Achieve GPA of 2.5 or higher', description_ar: 'الحصول على معدل تراكمي 2.5 أو أعلى', icon: 'award', badge_color: 'green', category: 'academic', condition_type: 'gpa', condition_value: { target: 2.5 }, xp_reward: 200, is_active: true },
  { name: 'Excellent Student', name_ar: 'طالب ممتاز', description: 'Achieve GPA of 3.0 or higher', description_ar: 'الحصول على معدل تراكمي 3.0 أو أعلى', icon: 'award', badge_color: 'orange', category: 'academic', condition_type: 'gpa', condition_value: { target: 3.0 }, xp_reward: 400, is_active: true },
  { name: 'Outstanding', name_ar: 'متميز', description: 'Achieve GPA of 3.5 or higher', description_ar: 'الحصول على معدل تراكمي 3.5 أو أعلى', icon: 'award', badge_color: 'purple', category: 'academic', condition_type: 'gpa', condition_value: { target: 3.5 }, xp_reward: 750, is_active: true },
  { name: 'Honor Student', name_ar: 'طالب الشرف', description: 'Achieve GPA of 4.0', description_ar: 'الحصول على معدل تراكمي 4.0', icon: 'crown', badge_color: 'amber', category: 'academic', condition_type: 'gpa', condition_value: { target: 4.0 }, xp_reward: 1500, is_active: true },

  // Event Trigger Achievements
  { name: 'Welcome Aboard', name_ar: 'مرحباً بك', description: 'Complete your first login', description_ar: 'إكمال أول تسجيل دخول', icon: 'gift', badge_color: 'blue', category: 'special', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 25, is_active: true },
  { name: 'Chat Initiated', name_ar: 'بدء المحادثة', description: 'Send your first chat message', description_ar: 'إرسال أول رسالة دردشة', icon: 'message-square', badge_color: 'green', category: 'special', condition_type: 'event_trigger', condition_value: { event: 'chat' }, xp_reward: 50, is_active: true },
  { name: 'Course Explorer', name_ar: 'مستكشف المقررات', description: 'View your first course', description_ar: 'عرض أول مقرر', icon: 'book', badge_color: 'orange', category: 'special', condition_type: 'event_trigger', condition_value: { event: 'course_view' }, xp_reward: 50, is_active: true },
  { name: 'Study Buddy', name_ar: 'رفيق دراسة', description: 'Join a study group', description_ar: 'الانضمام إلى مجموعة دراسة', icon: 'users', badge_color: 'purple', category: 'special', condition_type: 'event_trigger', condition_value: { event: 'study_group' }, xp_reward: 100, is_active: true },
  
  // Additional Open Achievements for Everyone - إنجازات إضافية مفتوحة للجميع
  { name: 'Explorer', name_ar: 'مستكشف', description: 'Visit 5 different pages', description_ar: 'زيارة 5 صفحات مختلفة', icon: 'eye', badge_color: 'cyan', category: 'activity', condition_type: 'event_trigger', condition_value: { event: 'course_view' }, xp_reward: 60, is_active: true },
  { name: 'Profile Master', name_ar: 'سيد الملف الشخصي', description: 'Complete your profile', description_ar: 'أكمل ملفك الشخصي', icon: 'user', badge_color: 'blue', category: 'activity', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 50, is_active: true },
  { name: 'Community Member', name_ar: 'عضو المجتمع', description: 'Join the community', description_ar: 'انضم إلى المجتمع', icon: 'users', badge_color: 'green', category: 'social', condition_type: 'event_trigger', condition_value: { event: 'login' }, xp_reward: 40, is_active: true },
  { name: 'Knowledge Seeker', name_ar: 'باحث عن المعرفة', description: 'Start your learning journey', description_ar: 'ابدأ رحلتك التعليمية', icon: 'book', badge_color: 'purple', category: 'academic', condition_type: 'event_trigger', condition_value: { event: 'course_view' }, xp_reward: 45, is_active: true },
  { name: 'Quick Starter', name_ar: 'منطلق سريع', description: 'Complete 3 activities in one day', description_ar: 'أكمل 3 أنشطة في يوم واحد', icon: 'zap', badge_color: 'yellow', category: 'activity', condition_type: 'event_trigger', condition_value: { event: 'chat' }, xp_reward: 55, is_active: true },
  { name: 'Early Achiever', name_ar: 'محقق مبكر', description: 'Unlock 5 achievements', description_ar: 'فتح 5 إنجازات', icon: 'trophy', badge_color: 'amber', category: 'milestone', condition_type: 'xp_points', condition_value: { target: 500 }, xp_reward: 100, is_active: true },
];

export async function seedAchievements(supabaseClient: any) {
  console.log('Starting to seed achievements...');
  
  let successCount = 0;
  let errorCount = 0;

  for (const achievement of achievements) {
    try {
      // Check if achievement already exists
      const { data: existing } = await supabaseClient
        .from('achievements')
        .select('id')
        .eq('name', achievement.name)
        .maybeSingle();

      if (existing) {
        // Update existing achievement
        const { error } = await supabaseClient
          .from('achievements')
          .update(achievement)
          .eq('id', existing.id);

        if (error) {
          console.error(`Error updating ${achievement.name}:`, error);
          errorCount++;
        } else {
          successCount++;
          console.log(`✓ Updated: ${achievement.name} / ${achievement.name_ar}`);
        }
      } else {
        // Insert new achievement
        const { error } = await supabaseClient
          .from('achievements')
          .insert(achievement);

        if (error) {
          console.error(`Error inserting ${achievement.name}:`, error);
          errorCount++;
        } else {
          successCount++;
          console.log(`✓ Added: ${achievement.name} / ${achievement.name_ar}`);
        }
      }
    } catch (error) {
      console.error(`Exception inserting ${achievement.name}:`, error);
      errorCount++;
    }
  }

  console.log(`\n✅ Seed complete!`);
  console.log(`   Success: ${successCount}`);
  console.log(`   Errors: ${errorCount}`);
  console.log(`   Total: ${achievements.length}`);

  return { successCount, errorCount, total: achievements.length };
}

// Export achievements array for direct use
export { achievements };