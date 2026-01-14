import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface AdminOperation {
  operation: 
    | 'query' | 'insert' | 'update' | 'delete' | 'upsert' | 'rpc' 
    | 'storage_upload' | 'storage_delete' | 'storage_list'
    | 'sql' // Execute raw SQL (for RLS policies, etc.)
    | 'call_function'; // Call another edge function
  
  table?: string;
  data?: Record<string, unknown> | Record<string, unknown>[];
  filters?: Record<string, unknown>;
  select?: string;
  rpc_name?: string;
  rpc_params?: Record<string, unknown>;
  bucket?: string;
  path?: string;
  file?: string; // base64 encoded
  file_options?: Record<string, unknown>;
  
  // For SQL operation
  sql?: string;
  sql_params?: unknown[];
  
  // For calling other edge functions
  function_name?: string;
  function_body?: Record<string, unknown>;
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    // First, verify the user is an admin
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized - No token provided' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create client with user's token to verify identity
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    const token = authHeader.replace('Bearer ', '');
    const { data: claims, error: claimsError } = await userClient.auth.getClaims(token);
    
    if (claimsError || !claims?.claims?.sub) {
      console.error('Auth error:', claimsError);
      return new Response(
        JSON.stringify({ error: 'Unauthorized - Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = claims.claims.sub;
    console.log('User ID:', userId);

    // Use service role to check if user is admin (bypasses RLS)
    const adminClient = createClient(supabaseUrl, supabaseServiceKey);
    
    const { data: userRoles, error: rolesError } = await adminClient
      .from('user_roles')
      .select('role')
      .eq('user_id', userId);

    if (rolesError) {
      console.error('Roles error:', rolesError);
      return new Response(
        JSON.stringify({ error: 'Failed to verify roles' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const isAdmin = userRoles?.some(r => r.role === 'admin');
    if (!isAdmin) {
      console.log('User roles:', userRoles);
      return new Response(
        JSON.stringify({ error: 'Forbidden - Admin access required', userRoles }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Admin verified, processing operation...');

    // Parse the operation request
    const body: AdminOperation = await req.json();
    const { 
      operation, table, data, filters, select, rpc_name, rpc_params, 
      bucket, path, file, file_options,
      sql, sql_params,
      function_name, function_body
    } = body;

    console.log('Operation:', operation, 'Table:', table || 'N/A');

    let result: unknown;

    switch (operation) {
      case 'query': {
        if (!table) throw new Error('Table name required for query');
        let query = adminClient.from(table).select(select || '*');
        
        if (filters) {
          for (const [key, value] of Object.entries(filters)) {
            if (typeof value === 'object' && value !== null) {
              const filterObj = value as Record<string, unknown>;
              if ('eq' in filterObj) query = query.eq(key, filterObj.eq);
              if ('neq' in filterObj) query = query.neq(key, filterObj.neq);
              if ('gt' in filterObj) query = query.gt(key, filterObj.gt);
              if ('gte' in filterObj) query = query.gte(key, filterObj.gte);
              if ('lt' in filterObj) query = query.lt(key, filterObj.lt);
              if ('lte' in filterObj) query = query.lte(key, filterObj.lte);
              if ('like' in filterObj) query = query.like(key, String(filterObj.like));
              if ('ilike' in filterObj) query = query.ilike(key, String(filterObj.ilike));
              if ('in' in filterObj) query = query.in(key, filterObj.in as unknown[]);
              if ('is' in filterObj) query = query.is(key, filterObj.is as boolean | null);
            } else {
              query = query.eq(key, value);
            }
          }
        }
        
        const { data: queryData, error } = await query;
        if (error) throw error;
        result = queryData;
        break;
      }

      case 'insert': {
        if (!table) throw new Error('Table name required for insert');
        if (!data) throw new Error('Data required for insert');
        
        const { data: insertData, error } = await adminClient
          .from(table)
          .insert(data)
          .select();
        
        if (error) throw error;
        result = insertData;
        break;
      }

      case 'update': {
        if (!table) throw new Error('Table name required for update');
        if (!data) throw new Error('Data required for update');
        if (!filters) throw new Error('Filters required for update (safety measure)');
        
        let query = adminClient.from(table).update(data as Record<string, unknown>);
        
        for (const [key, value] of Object.entries(filters)) {
          query = query.eq(key, value);
        }
        
        const { data: updateData, error } = await query.select();
        if (error) throw error;
        result = updateData;
        break;
      }

      case 'delete': {
        if (!table) throw new Error('Table name required for delete');
        if (!filters) throw new Error('Filters required for delete (safety measure)');
        
        let query = adminClient.from(table).delete();
        
        for (const [key, value] of Object.entries(filters)) {
          query = query.eq(key, value);
        }
        
        const { data: deleteData, error } = await query.select();
        if (error) throw error;
        result = deleteData;
        break;
      }

      case 'upsert': {
        if (!table) throw new Error('Table name required for upsert');
        if (!data) throw new Error('Data required for upsert');
        
        const { data: upsertData, error } = await adminClient
          .from(table)
          .upsert(data)
          .select();
        
        if (error) throw error;
        result = upsertData;
        break;
      }

      case 'rpc': {
        if (!rpc_name) throw new Error('RPC function name required');
        
        const { data: rpcData, error } = await adminClient.rpc(rpc_name, rpc_params || {});
        if (error) throw error;
        result = rpcData;
        break;
      }

      case 'sql': {
        // Execute raw SQL using the database connection
        // This is powerful - can modify RLS policies, create functions, etc.
        if (!sql) throw new Error('SQL query required');
        
        console.log('Executing SQL:', sql.substring(0, 100) + '...');
        
        // Use the REST API to execute SQL via the pg_net extension or direct connection
        // Since we can't directly execute SQL, we'll use rpc with a helper function
        // First, let's try using the built-in query functionality
        
        const dbUrl = Deno.env.get('SUPABASE_DB_URL');
        
        if (dbUrl) {
          // Use postgres connection directly
          const { Client } = await import('https://deno.land/x/postgres@v0.17.0/mod.ts');
          
          const client = new Client(dbUrl);
          await client.connect();
          
          try {
            const queryResult = await client.queryArray(sql, sql_params || []);
            result = {
              rows: queryResult.rows,
              rowCount: queryResult.rowCount,
              command: queryResult.command,
            };
          } finally {
            await client.end();
          }
        } else {
          throw new Error('SUPABASE_DB_URL not configured - cannot execute raw SQL');
        }
        
        break;
      }

      case 'call_function': {
        // Call another edge function
        if (!function_name) throw new Error('Function name required');
        
        console.log('Calling edge function:', function_name);
        
        const functionUrl = `${supabaseUrl}/functions/v1/${function_name}`;
        
        const response = await fetch(functionUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${supabaseServiceKey}`, // Use service key for full access
            'apikey': supabaseAnonKey,
          },
          body: JSON.stringify(function_body || {}),
        });
        
        const responseText = await response.text();
        
        try {
          result = {
            status: response.status,
            statusText: response.statusText,
            data: JSON.parse(responseText),
          };
        } catch {
          result = {
            status: response.status,
            statusText: response.statusText,
            data: responseText,
          };
        }
        
        break;
      }

      case 'storage_upload': {
        if (!bucket) throw new Error('Bucket name required for storage upload');
        if (!path) throw new Error('Path required for storage upload');
        if (!file) throw new Error('File (base64) required for storage upload');
        
        // Decode base64 file
        const fileBuffer = Uint8Array.from(atob(file), c => c.charCodeAt(0));
        
        const { data: uploadData, error } = await adminClient.storage
          .from(bucket)
          .upload(path, fileBuffer, file_options || {});
        
        if (error) throw error;
        result = uploadData;
        break;
      }

      case 'storage_delete': {
        if (!bucket) throw new Error('Bucket name required for storage delete');
        if (!path) throw new Error('Path required for storage delete');
        
        const paths = Array.isArray(path) ? path : [path];
        const { data: deleteData, error } = await adminClient.storage
          .from(bucket)
          .remove(paths);
        
        if (error) throw error;
        result = deleteData;
        break;
      }

      case 'storage_list': {
        if (!bucket) throw new Error('Bucket name required for storage list');
        
        const { data: listData, error } = await adminClient.storage
          .from(bucket)
          .list(path || '');
        
        if (error) throw error;
        result = listData;
        break;
      }

      default:
        throw new Error(`Unknown operation: ${operation}`);
    }

    console.log('Operation completed successfully');

    return new Response(
      JSON.stringify({ success: true, data: result }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Admin operation error:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error',
        details: error
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
