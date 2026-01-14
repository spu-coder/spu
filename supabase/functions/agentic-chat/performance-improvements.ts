// =============================================================================
// 🚀 PERFORMANCE OPTIMIZATIONS FOR AGENTIC CHAT EDGE FUNCTION
// =============================================================================

// =============================================================================
// 1. CACHE MANAGER
// =============================================================================
interface CacheEntry {
  key: string;
  value: unknown;
  expiresAt: number;
  ttl: number;
}

class CacheManager {
  private cache = new Map<string, CacheEntry>();
  private maxSize = 1000;
  private defaultTTL = 60 * 1000; // 60 seconds

  async get<T>(key: string): Promise<T | null> {
    const entry = this.cache.get(key);
    if (!entry) return null;
    
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    
    return entry.value as T;
  }

  async set(key: string, value: unknown, ttl?: number): Promise<void> {
    // Clean expired entries if cache is full
    if (this.cache.size >= this.maxSize) {
      const now = Date.now();
      for (const [k, v] of this.cache.entries()) {
        if (now > v.expiresAt) {
          this.cache.delete(k);
        }
      }
      
      // If still full, remove oldest
      if (this.cache.size >= this.maxSize) {
        const oldestKey = Array.from(this.cache.entries())
          .sort((a, b) => a[1].expiresAt - b[1].expiresAt)[0][0];
        this.cache.delete(oldestKey);
      }
    }
    
    const expiresAt = Date.now() + (ttl || this.defaultTTL);
    this.cache.set(key, { key, value, expiresAt, ttl: ttl || this.defaultTTL });
  }

  async delete(key: string): Promise<void> {
    this.cache.delete(key);
  }

  async clear(): Promise<void> {
    this.cache.clear();
  }

  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
      }
    }
  }

  getStats() {
    return {
      size: this.cache.size,
      maxSize: this.maxSize,
      entries: Array.from(this.cache.entries()).map(([k, v]) => ({
        key: k,
        expiresIn: v.expiresAt - Date.now(),
        ttl: v.ttl
      }))
    };
  }
}

export const cacheManager = new CacheManager();

// Cleanup every 5 minutes
if (typeof setInterval !== 'undefined') {
  setInterval(() => cacheManager.cleanup(), 5 * 60 * 1000);
}

// =============================================================================
// 2. RETRY LOGIC WITH EXPONENTIAL BACKOFF
// =============================================================================
interface RetryOptions {
  maxRetries?: number;
  initialDelay?: number;
  maxDelay?: number;
  backoffMultiplier?: number;
  retryableErrors?: number[];
  onRetry?: (attempt: number, error: Error) => void;
}

export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const {
    maxRetries = 3,
    initialDelay = 1000,
    maxDelay = 10000,
    backoffMultiplier = 2,
    retryableErrors = [429, 500, 502, 503, 504],
    onRetry
  } = options;

  let delay = initialDelay;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: unknown) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      // Check if error is retryable
      const statusCode = (error as any)?.status || 
                        (error as any)?.response?.status ||
                        (error as any)?.code;
      
      if (statusCode && !retryableErrors.includes(statusCode)) {
        throw error;
      }

      if (attempt === maxRetries) {
        throw lastError;
      }

      // Call retry callback if provided
      if (onRetry) {
        onRetry(attempt + 1, lastError);
      }

      // Wait before retry with exponential backoff
      await new Promise(resolve => setTimeout(resolve, delay));
      delay = Math.min(delay * backoffMultiplier, maxDelay);
      
      console.log(`🔄 Retry attempt ${attempt + 1}/${maxRetries} after ${delay}ms`);
    }
  }

  throw lastError || new Error('Unknown error in retry');
}

// =============================================================================
// 3. CIRCUIT BREAKER PATTERN
// =============================================================================
enum CircuitState {
  CLOSED = 'CLOSED',
  OPEN = 'OPEN',
  HALF_OPEN = 'HALF_OPEN'
}

interface CircuitBreakerOptions {
  failureThreshold?: number;
  successThreshold?: number;
  timeout?: number;
  onStateChange?: (state: CircuitState) => void;
}

export class CircuitBreaker {
  private state = CircuitState.CLOSED;
  private failures = 0;
  private successes = 0;
  private nextAttempt = 0;
  
  constructor(private options: CircuitBreakerOptions = {}) {
    const {
      failureThreshold = 5,
      successThreshold = 2,
      timeout = 60000
    } = options;
    
    this.options = { failureThreshold, successThreshold, timeout, onStateChange: options.onStateChange };
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === CircuitState.OPEN) {
      if (Date.now() < this.nextAttempt) {
        const waitTime = Math.ceil((this.nextAttempt - Date.now()) / 1000);
        throw new Error(`Circuit breaker is OPEN. Retry after ${waitTime}s`);
      }
      this.state = CircuitState.HALF_OPEN;
      this.successes = 0;
      if (this.options.onStateChange) {
        this.options.onStateChange(this.state);
      }
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess() {
    this.failures = 0;
    if (this.state === CircuitState.HALF_OPEN) {
      this.successes++;
      if (this.successes >= (this.options.successThreshold || 2)) {
        this.state = CircuitState.CLOSED;
        if (this.options.onStateChange) {
          this.options.onStateChange(this.state);
        }
        console.log('✅ Circuit breaker CLOSED - Service recovered');
      }
    }
  }

  private onFailure() {
    this.failures++;
    if (this.failures >= (this.options.failureThreshold || 5)) {
      this.state = CircuitState.OPEN;
      this.nextAttempt = Date.now() + (this.options.timeout || 60000);
      if (this.options.onStateChange) {
        this.options.onStateChange(this.state);
      }
      console.log(`🚨 Circuit breaker OPEN - Too many failures (${this.failures})`);
    }
  }

  getState(): CircuitState {
    return this.state;
  }

  reset() {
    this.state = CircuitState.CLOSED;
    this.failures = 0;
    this.successes = 0;
    this.nextAttempt = 0;
    if (this.options.onStateChange) {
      this.options.onStateChange(this.state);
    }
  }
}

// Global circuit breakers
export const aiGatewayCircuitBreaker = new CircuitBreaker({
  failureThreshold: 5,
  successThreshold: 2,
  timeout: 60000,
  onStateChange: (state) => console.log(`AI Gateway Circuit Breaker: ${state}`)
});

export const supabaseCircuitBreaker = new CircuitBreaker({
  failureThreshold: 10,
  successThreshold: 3,
  timeout: 30000,
  onStateChange: (state) => console.log(`Supabase Circuit Breaker: ${state}`)
});

// =============================================================================
// 4. ADVANCED RATE LIMITER
// =============================================================================
interface RateLimitRule {
  maxRequests: number;
  windowMs: number;
  keyGenerator?: (req: Request) => string;
  name?: string;
}

interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
  limit: number;
}

class RateLimiter {
  private requests = new Map<string, number[]>();
  private cleanupInterval: number | null = null;

  constructor() {
    // Cleanup old entries every minute
    if (typeof setInterval !== 'undefined') {
      this.cleanupInterval = setInterval(() => this.cleanup(), 60000) as unknown as number;
    }
  }

  check(rule: RateLimitRule, req: Request): RateLimitResult {
    const key = rule.keyGenerator 
      ? rule.keyGenerator(req) 
      : 'global';
    
    const fullKey = `${rule.name || 'default'}:${key}`;
    const now = Date.now();
    const windowStart = now - rule.windowMs;
    
    let userRequests = this.requests.get(fullKey) || [];
    userRequests = userRequests.filter(t => t > windowStart);
    
    const remaining = rule.maxRequests - userRequests.length;
    const allowed = remaining > 0;
    
    if (allowed) {
      userRequests.push(now);
      this.requests.set(fullKey, userRequests);
    }
    
    const resetAt = userRequests.length > 0 
      ? Math.min(...userRequests) + rule.windowMs
      : now + rule.windowMs;
    
    return {
      allowed,
      remaining: Math.max(0, remaining),
      resetAt,
      limit: rule.maxRequests
    };
  }

  private cleanup(): void {
    const now = Date.now();
    const maxWindow = 10 * 60 * 1000; // 10 minutes max
    
    for (const [key, timestamps] of this.requests.entries()) {
      const windowStart = now - maxWindow;
      const filtered = timestamps.filter(t => t > windowStart);
      
      if (filtered.length === 0) {
        this.requests.delete(key);
      } else {
        this.requests.set(key, filtered);
      }
    }
  }

  reset(key: string): void {
    this.requests.delete(key);
  }

  resetAll(): void {
    this.requests.clear();
  }

  getStats(key?: string) {
    if (key) {
      const requests = this.requests.get(key) || [];
      return { key, count: requests.length, timestamps: requests };
    }
    
    return {
      totalKeys: this.requests.size,
      entries: Array.from(this.requests.entries()).map(([k, v]) => ({
        key: k,
        count: v.length,
        timestamps: v
      }))
    };
  }
}

export const rateLimiter = new RateLimiter();

// =============================================================================
// 5. PERFORMANCE TRACKER
// =============================================================================
interface PerformanceMetrics {
  requestId: string;
  startTime: number;
  endTime?: number;
  duration?: number;
  dbQueries: number;
  aiCalls: number;
  toolExecutions: number;
  cacheHits: number;
  cacheMisses: number;
  errors: Error[];
  route?: string;
  method?: string;
}

class PerformanceTracker {
  private metrics: PerformanceMetrics | null = null;

  start(requestId: string, route?: string, method?: string): void {
    this.metrics = {
      requestId,
      startTime: performance.now(),
      dbQueries: 0,
      aiCalls: 0,
      toolExecutions: 0,
      cacheHits: 0,
      cacheMisses: 0,
      errors: [],
      route,
      method
    };
  }

  recordDbQuery(): void {
    if (this.metrics) this.metrics.dbQueries++;
  }

  recordAiCall(): void {
    if (this.metrics) this.metrics.aiCalls++;
  }

  recordToolExecution(): void {
    if (this.metrics) this.metrics.toolExecutions++;
  }

  recordCacheHit(): void {
    if (this.metrics) this.metrics.cacheHits++;
  }

  recordCacheMiss(): void {
    if (this.metrics) this.metrics.cacheMisses++;
  }

  recordError(error: Error): void {
    if (this.metrics) {
      this.metrics.errors.push(error);
    }
  }

  end(): PerformanceMetrics | null {
    if (!this.metrics) return null;
    
    this.metrics.endTime = performance.now();
    this.metrics.duration = this.metrics.endTime - this.metrics.startTime;
    
    // Log metrics
    const cacheHitRate = this.metrics.cacheHits + this.metrics.cacheMisses > 0
      ? (this.metrics.cacheHits / (this.metrics.cacheHits + this.metrics.cacheMisses) * 100).toFixed(2)
      : 0;
    
    console.log(JSON.stringify({
      type: 'performance_metrics',
      ...this.metrics,
      cacheHitRate: `${cacheHitRate}%`
    }));
    
    const result = { ...this.metrics };
    this.metrics = null;
    
    return result;
  }

  getCurrent(): PerformanceMetrics | null {
    return this.metrics ? { ...this.metrics } : null;
  }
}

export const performanceTracker = new PerformanceTracker();

// =============================================================================
// 6. REQUEST VALIDATION UTILITIES
// =============================================================================
export const MAX_REQUEST_SIZE = 1024 * 1024; // 1MB
export const MAX_MESSAGE_LENGTH = 10000;
export const MAX_MESSAGES_COUNT = 50;
export const REQUEST_TIMEOUT = 300000; // 5 minutes

export async function validateRequestSize(req: Request): Promise<{ valid: boolean; error?: string }> {
  const contentLength = req.headers.get('content-length');
  if (contentLength && parseInt(contentLength) > MAX_REQUEST_SIZE) {
    return {
      valid: false,
      error: `Request size exceeds maximum allowed size (${MAX_REQUEST_SIZE} bytes)`
    };
  }
  return { valid: true };
}

export function validateMessages(messages: any[]): { valid: boolean; error?: string } {
  if (messages.length > MAX_MESSAGES_COUNT) {
    return {
      valid: false,
      error: `Message count exceeds maximum (${MAX_MESSAGES_COUNT})`
    };
  }
  
  for (const msg of messages) {
    if (typeof msg.content !== 'string') {
      return { valid: false, error: 'Invalid message content type' };
    }
    
    if (msg.content.length > MAX_MESSAGE_LENGTH) {
      return {
        valid: false,
        error: `Message length exceeds maximum (${MAX_MESSAGE_LENGTH} characters)`
      };
    }
  }
  
  return { valid: true };
}

export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number = REQUEST_TIMEOUT
): Promise<T> {
  const timeout = new Promise<never>((_, reject) => 
    setTimeout(() => reject(new Error(`Request timeout after ${timeoutMs}ms`)), timeoutMs)
  );
  
  return Promise.race([promise, timeout]);
}

// =============================================================================
// 7. HELPER FUNCTIONS FOR CACHE KEY GENERATION
// =============================================================================
export function generateCacheKey(prefix: string, ...parts: (string | number | undefined | null)[]): string {
  const cleanParts = parts
    .filter(p => p !== undefined && p !== null)
    .map(p => String(p).replace(/[^a-zA-Z0-9_-]/g, '_'));
  
  return `${prefix}:${cleanParts.join(':')}`;
}

// Cache key generators for common operations
export const CacheKeys = {
  studentProfile: (studentId: string) => generateCacheKey('student', 'profile', studentId),
  studentRecords: (studentId: string, academicYear?: string, semester?: string) => 
    generateCacheKey('student', 'records', studentId, academicYear, semester),
  knowledgeBase: (query: string, sources?: string[]) => 
    generateCacheKey('kb', 'search', query, sources?.join(',')),
  prerequisites: (courseCode: string) => generateCacheKey('prereq', courseCode),
  majorCourses: (major: string) => generateCacheKey('major', 'courses', major),
  courseSearch: (query: string, major?: string, yearLevel?: number) =>
    generateCacheKey('courses', 'search', query, major, yearLevel)
};

// Cache TTL constants
export const CacheTTL = {
  STUDENT_PROFILE: 5 * 60 * 1000,      // 5 minutes
  STUDENT_RECORDS: 10 * 60 * 1000,     // 10 minutes
  KNOWLEDGE_BASE: 10 * 60 * 1000,      // 10 minutes
  PREREQUISITES: 30 * 60 * 1000,       // 30 minutes
  MAJOR_COURSES: 60 * 60 * 1000,       // 1 hour
  COURSE_SEARCH: 15 * 60 * 1000        // 15 minutes
};
