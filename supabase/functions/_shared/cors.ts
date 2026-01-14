/**
 * Shared CORS configuration for Edge Functions
 * 
 * - Public functions (chat, urag-query): Allow all origins
 * - Sensitive functions (admin, data import): Restrict to known domains
 */

// Allowed origins for sensitive functions
const ALLOWED_ORIGINS = [
  'https://exiinumslsvzssrmocmz.lovable.dev',
  'https://intellipath.spu.edu.sy',
  'http://localhost:5173',
  'http://localhost:3000',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
];

// Public CORS headers (for public endpoints)
export const publicCorsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

// Get restricted CORS headers for sensitive endpoints
export function getRestrictedCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  const allowedOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Max-Age': '86400',
  };
}

// Check if origin is allowed
export function isOriginAllowed(req: Request): boolean {
  const origin = req.headers.get('origin') || '';
  return ALLOWED_ORIGINS.includes(origin) || origin === '';
}

// Error codes for consistent error responses
export const ERROR_CODES = {
  VALIDATION_ERR: 'VALIDATION_ERR_001',
  AUTH_REQUIRED: 'AUTH_ERR_001',
  FORBIDDEN: 'AUTH_ERR_002',
  CONFIG_ERR: 'CONFIG_ERR_001',
  RATE_LIMIT_ERR: 'RATE_ERR_001',
  PAYMENT_ERR: 'PAYMENT_ERR_001',
  AI_ERR: 'AI_ERR_001',
  NOT_FOUND: 'NOT_FOUND_001',
  UNKNOWN_ERR: 'UNKNOWN_ERR_001',
};

// Create standardized error response
export function createErrorResponse(
  code: string, 
  message: string, 
  message_ar: string, 
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(
    JSON.stringify({ 
      error: { code, message, message_ar } 
    }),
    { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
}
