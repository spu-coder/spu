import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get auth header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify user is admin
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if user is admin (using service role to bypass RLS)
    const { data: userRoles, error: rolesError } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id);

    if (rolesError) {
      console.error('Roles error:', rolesError);
      return new Response(
        JSON.stringify({ error: 'Failed to verify roles', details: rolesError.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const isAdmin = userRoles?.some(r => r.role === 'admin');
    if (!isAdmin) {
      console.log('User roles:', userRoles, 'User ID:', user.id);
      return new Response(
        JSON.stringify({ 
          error: 'Admin access required',
          userRoles: userRoles || [],
          userId: user.id
        }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Admin verified for user:', user.id);

    // Parse request body with better error handling for large files
    let requestData;
    try {
      const bodyText = await req.text();
      if (!bodyText) {
        return new Response(
          JSON.stringify({ error: 'Request body is empty' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      requestData = JSON.parse(bodyText);
    } catch (parseError) {
      console.error('Error parsing request body:', parseError);
      return new Response(
        JSON.stringify({ error: 'Invalid JSON in request body' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { content, title_ar, title_en, description_ar, description_en, category, tags, major_code } = requestData;

    if (!content || typeof content !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Content is required and must be a string' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate content size (PostgreSQL TEXT can handle up to 1GB, but we'll set a practical limit)
    const MAX_CONTENT_SIZE = 50 * 1024 * 1024; // 50 MB
    if (content.length > MAX_CONTENT_SIZE) {
      return new Response(
        JSON.stringify({ 
          error: `Content too large. Maximum size is ${MAX_CONTENT_SIZE / 1024 / 1024} MB. Your content is ${(content.length / 1024 / 1024).toFixed(2)} MB.` 
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Normalize content: ensure proper UTF-8 encoding and clean up
    let normalizedContent = content;
    
    // Remove null bytes if any
    normalizedContent = normalizedContent.replace(/\0/g, '');
    
    // Ensure proper line endings
    normalizedContent = normalizedContent.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    
    // Trim excessive whitespace while preserving structure
    normalizedContent = normalizedContent
      .replace(/\n{4,}/g, '\n\n\n') // Max 3 consecutive newlines
      .trim();

    // Determine file name and path based on category and major
    const isCourseDescriptions = category === 'course_descriptions';
    const majorSuffix = major_code ? `_${major_code.toLowerCase()}` : '';
    const baseFileName = isCourseDescriptions 
      ? `course_descriptions${majorSuffix}.md`
      : `college_regulations${majorSuffix}.md`;
    const baseFilePath = isCourseDescriptions
      ? `system/course_descriptions${majorSuffix}.md`
      : `system/college_regulations${majorSuffix}.md`;

    // Prepare default titles for search
    const defaultTitleAr = isCourseDescriptions
      ? 'توصيف المقررات - كلية هندسة الذكاء الاصطناعي'
      : 'اللائحة الداخلية لكلية هندسة الذكاء الاصطناعي';

    // Check if document already exists (by title_ar and category)
    const searchTitle = title_ar || defaultTitleAr;
    const { data: existing } = await supabase
      .from('rag_documents')
      .select('id, status, title_ar')
      .eq('title_ar', searchTitle)
      .eq('category', category || 'regulations')
      .maybeSingle();

    const documentData = {
      user_id: user.id,
      file_name: baseFileName,
      file_path: baseFilePath,
      file_type: 'text/markdown',
      file_size: normalizedContent.length, // Use normalized content size
      original_name: title_ar || (isCourseDescriptions 
        ? 'توصيف المقررات - كلية هندسة الذكاء الاصطناعي'
        : 'اللائحة الداخلية لكلية هندسة الذكاء الاصطناعي'),
      title: title_en || (isCourseDescriptions 
        ? 'Course Descriptions - AI Faculty'
        : 'College Regulations - AI Faculty'),
      title_ar: title_ar || (isCourseDescriptions
        ? 'توصيف المقررات - كلية هندسة الذكاء الاصطناعي'
        : 'اللائحة الداخلية لكلية هندسة الذكاء الاصطناعي'),
      description: description_en || (isCourseDescriptions
        ? 'Course descriptions for the study plan of the College of Artificial Intelligence Engineering'
        : 'Internal regulations and academic rules for the College of Artificial Intelligence Engineering'),
      description_ar: description_ar || (isCourseDescriptions
        ? 'توصيف مقررات الخطة الدراسية لكلية هندسة الذكاء الاصطناعي'
        : 'اللائحة الداخلية والقواعد الأكاديمية لكلية هندسة الذكاء الاصطناعي'),
      category: category || 'regulations',
      tags: tags || (isCourseDescriptions
        ? ['course_descriptions', 'courses', 'academic_courses', 'syllabus', ...(major_code ? [major_code.toLowerCase()] : [])]
        : ['regulations', 'college', 'academic_rules', 'degree_requirements', ...(major_code ? [major_code.toLowerCase()] : [])]),
      status: 'pending', // Will be processed by RAG system
      content_text: normalizedContent, // Use normalized content
      chunk_count: 0,
      is_public: true,
      is_active: true,
      source_type: 'system',
      processing_started_at: null,
      processing_completed_at: null,
    };

    let result;
    if (existing) {
      // Update existing
      const { data, error } = await supabase
        .from('rag_documents')
        .update({
          ...documentData,
          status: 'pending', // Mark for reprocessing
          updated_at: new Date().toISOString(),
        })
        .eq('id', existing.id)
        .select()
        .single();

      if (error) throw error;
      result = data;
    } else {
      // Insert new
      const { data, error } = await supabase
        .from('rag_documents')
        .insert(documentData)
        .select()
        .single();

      if (error) throw error;
      result = data;
    }

    // Queue for processing (if processing queue exists)
    try {
      await supabase
        .from('rag_processing_queue')
        .insert({
          document_id: result.id,
          status: 'pending',
          priority: 1, // High priority for regulations
        });
    } catch (queueError) {
      console.warn('Could not queue document for processing:', queueError);
      // Continue anyway - the document is saved
    }

    return new Response(
      JSON.stringify({
        success: true,
        document: result,
        message: existing ? 'Document updated successfully' : 'Document inserted successfully',
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error',
        details: error instanceof Error ? error.stack : undefined
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
