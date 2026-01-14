import { supabase } from '@/integrations/supabase/client';

interface AdminOperation {
  operation: 
    | 'query' | 'insert' | 'update' | 'delete' | 'upsert' | 'rpc' 
    | 'storage_upload' | 'storage_delete' | 'storage_list'
    | 'sql' | 'call_function';
  
  table?: string;
  data?: Record<string, unknown> | Record<string, unknown>[];
  filters?: Record<string, unknown>;
  select?: string;
  rpc_name?: string;
  rpc_params?: Record<string, unknown>;
  bucket?: string;
  path?: string;
  file?: string;
  file_options?: Record<string, unknown>;
  sql?: string;
  sql_params?: unknown[];
  function_name?: string;
  function_body?: Record<string, unknown>;
}

interface AdminResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  details?: unknown;
}

interface SQLResult {
  rows: unknown[][];
  rowCount: number | null;
  command: string;
}

interface FunctionCallResult {
  status: number;
  statusText: string;
  data: unknown;
}

/**
 * Hook for admin operations with FULL database access
 * REQUIRES: User must have 'admin' role in user_roles table
 * 
 * Capabilities:
 * - CRUD on any table (bypasses RLS)
 * - Execute raw SQL (modify RLS policies, create functions, etc.)
 * - Call any edge function with service role access
 * - Full storage access
 */
export function useAdminOperations() {
  
  const executeOperation = async <T = unknown>(operation: AdminOperation): Promise<AdminResponse<T>> => {
    try {
      const { data, error } = await supabase.functions.invoke('admin-operations', {
        body: operation,
      });

      if (error) {
        console.error('Admin operation error:', error);
        return { success: false, error: error.message };
      }

      return data as AdminResponse<T>;
    } catch (err) {
      console.error('Admin operation failed:', err);
      return { 
        success: false, 
        error: err instanceof Error ? err.message : 'Unknown error' 
      };
    }
  };

  // ============ Database Operations ============
  
  const query = <T = unknown>(table: string, options?: { select?: string; filters?: Record<string, unknown> }) => 
    executeOperation<T[]>({ operation: 'query', table, ...options });

  const insert = <T = unknown>(table: string, data: Record<string, unknown> | Record<string, unknown>[]) => 
    executeOperation<T[]>({ operation: 'insert', table, data });

  const update = <T = unknown>(table: string, data: Record<string, unknown>, filters: Record<string, unknown>) => 
    executeOperation<T[]>({ operation: 'update', table, data, filters });

  const remove = <T = unknown>(table: string, filters: Record<string, unknown>) => 
    executeOperation<T[]>({ operation: 'delete', table, filters });

  const upsert = <T = unknown>(table: string, data: Record<string, unknown> | Record<string, unknown>[]) => 
    executeOperation<T[]>({ operation: 'upsert', table, data });

  const rpc = <T = unknown>(rpc_name: string, rpc_params?: Record<string, unknown>) => 
    executeOperation<T>({ operation: 'rpc', rpc_name, rpc_params });

  // ============ Raw SQL Execution ============
  
  /**
   * Execute raw SQL - USE WITH CAUTION
   * Can modify RLS policies, create/drop tables, functions, triggers, etc.
   * 
   * Examples:
   * - Create RLS policy: sql("CREATE POLICY ... ON public.table ...")
   * - Drop RLS policy: sql("DROP POLICY policy_name ON public.table")
   * - Alter table: sql("ALTER TABLE public.table ADD COLUMN ...")
   * - Create function: sql("CREATE OR REPLACE FUNCTION ...")
   */
  const sql = (query: string, params?: unknown[]) => 
    executeOperation<SQLResult>({ operation: 'sql', sql: query, sql_params: params });

  // ============ RLS Policy Helpers ============
  
  const createPolicy = (
    policyName: string, 
    tableName: string, 
    operation: 'SELECT' | 'INSERT' | 'UPDATE' | 'DELETE' | 'ALL',
    using?: string,
    withCheck?: string
  ) => {
    let query = `CREATE POLICY "${policyName}" ON public.${tableName} FOR ${operation}`;
    if (using) query += ` USING (${using})`;
    if (withCheck) query += ` WITH CHECK (${withCheck})`;
    return sql(query);
  };

  const dropPolicy = (policyName: string, tableName: string) => 
    sql(`DROP POLICY IF EXISTS "${policyName}" ON public.${tableName}`);

  const enableRLS = (tableName: string) => 
    sql(`ALTER TABLE public.${tableName} ENABLE ROW LEVEL SECURITY`);

  const disableRLS = (tableName: string) => 
    sql(`ALTER TABLE public.${tableName} DISABLE ROW LEVEL SECURITY`);

  const listPolicies = (tableName?: string) => {
    const query = tableName 
      ? `SELECT * FROM pg_policies WHERE tablename = '${tableName}'`
      : `SELECT * FROM pg_policies WHERE schemaname = 'public'`;
    return sql(query);
  };

  // ============ Edge Function Calls ============
  
  /**
   * Call any edge function with service role access
   * Bypasses normal authentication requirements
   */
  const callFunction = <T = unknown>(functionName: string, body?: Record<string, unknown>) => 
    executeOperation<FunctionCallResult>({ operation: 'call_function', function_name: functionName, function_body: body });

  // ============ Storage Operations ============
  
  const storageUpload = (bucket: string, path: string, file: string, options?: Record<string, unknown>) => 
    executeOperation({ operation: 'storage_upload', bucket, path, file, file_options: options });

  const storageDelete = (bucket: string, path: string | string[]) => 
    executeOperation({ operation: 'storage_delete', bucket, path: Array.isArray(path) ? path[0] : path });

  const storageList = (bucket: string, path?: string) => 
    executeOperation({ operation: 'storage_list', bucket, path });

  return {
    // Core
    executeOperation,
    
    // Database
    query,
    insert,
    update,
    remove,
    upsert,
    rpc,
    
    // Raw SQL
    sql,
    
    // RLS Helpers
    createPolicy,
    dropPolicy,
    enableRLS,
    disableRLS,
    listPolicies,
    
    // Edge Functions
    callFunction,
    
    // Storage
    storageUpload,
    storageDelete,
    storageList,
  };
}
