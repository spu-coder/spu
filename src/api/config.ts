// IntelliPath API Configuration
// Uses Supabase Edge Functions as the primary backend

// Get the Supabase URL from environment
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';

export const API_CONFIG = {
  // Base URL for Supabase Edge Functions
  BASE_URL: SUPABASE_URL,
  // Edge functions path
  FUNCTIONS_PATH: '/functions/v1',
  // Request timeout
  TIMEOUT: 30000,
};

/**
 * Get the full URL for a Supabase Edge Function
 * @param functionName - Name of the edge function (e.g., 'chat', 'agentic-chat')
 * @returns Full URL to the edge function
 */
export const getEdgeFunctionUrl = (functionName: string): string => {
  return `${API_CONFIG.BASE_URL}${API_CONFIG.FUNCTIONS_PATH}/${functionName}`;
};

/**
 * @deprecated Use getEdgeFunctionUrl instead
 * Legacy function for backward compatibility
 */
export const getApiUrl = (endpoint: string): string => {
  // Map old API endpoints to Supabase Edge Functions
  const endpointMap: Record<string, string> = {
    '/chat/query': 'chat',
    '/chat/query/agentic': 'agentic-chat',
    '/chat/query/stream': 'chat',
    '/rag/query': 'rag-query',
    '/rag/upload': 'rag-upload',
    '/graph/query': 'graph-query',
    '/vector/search': 'vector-search',
    '/academic/analysis': 'academic-analysis',
    '/cache': 'cache-service',
    '/memory': 'memory-service',
  };

  // Try to find a matching edge function
  for (const [path, functionName] of Object.entries(endpointMap)) {
    if (endpoint.includes(path)) {
      return getEdgeFunctionUrl(functionName);
    }
  }

  // Fallback: assume the endpoint is a function name
  const functionName = endpoint.replace(/^\/api\/v1\//, '').replace(/\//g, '-');
  return getEdgeFunctionUrl(functionName);
};
