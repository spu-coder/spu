// IntelliPath API Client
// Uses Supabase Edge Functions as the backend

import { supabase } from '@/integrations/supabase/client';
import { getEdgeFunctionUrl } from './config';
import type { ApiError } from './types';

class ApiClient {
  /**
   * Get the current user's access token from Supabase Auth
   */
  private async getAccessToken(): Promise<string | null> {
    const { data: { session } } = await supabase.auth.getSession();
    return session?.access_token || null;
  }

  /**
   * Build headers for API requests
   */
  private async getHeaders(includeAuth = true): Promise<HeadersInit> {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '',
    };

    if (includeAuth) {
      const token = await this.getAccessToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }

    return headers;
  }

  /**
   * Handle API response
   */
  private async handleResponse<T>(response: Response): Promise<T> {
    if (!response.ok) {
      const error: ApiError = await response.json().catch(() => ({
        code: 'UNKNOWN_ERROR',
        message: response.statusText,
      }));
      throw error;
    }
    return response.json();
  }

  /**
   * Make a GET request to a Supabase Edge Function
   */
  async get<T>(functionName: string, params?: Record<string, string>): Promise<T> {
    let url = getEdgeFunctionUrl(functionName);
    if (params) {
      const searchParams = new URLSearchParams(params);
      url += `?${searchParams.toString()}`;
    }

    const response = await fetch(url, {
      method: 'GET',
      headers: await this.getHeaders(),
    });

    return this.handleResponse<T>(response);
  }

  /**
   * Make a POST request to a Supabase Edge Function
   */
  async post<T>(functionName: string, data?: unknown): Promise<T> {
    const response = await fetch(getEdgeFunctionUrl(functionName), {
      method: 'POST',
      headers: await this.getHeaders(),
      body: data ? JSON.stringify(data) : undefined,
    });

    return this.handleResponse<T>(response);
  }

  /**
   * Make a PUT request to a Supabase Edge Function
   */
  async put<T>(functionName: string, data?: unknown): Promise<T> {
    const response = await fetch(getEdgeFunctionUrl(functionName), {
      method: 'PUT',
      headers: await this.getHeaders(),
      body: data ? JSON.stringify(data) : undefined,
    });

    return this.handleResponse<T>(response);
  }

  /**
   * Make a DELETE request to a Supabase Edge Function
   */
  async delete<T>(functionName: string): Promise<T> {
    const response = await fetch(getEdgeFunctionUrl(functionName), {
      method: 'DELETE',
      headers: await this.getHeaders(),
    });

    return this.handleResponse<T>(response);
  }

  /**
   * Upload form data to a Supabase Edge Function
   */
  async postForm<T>(functionName: string, formData: FormData): Promise<T> {
    const token = await this.getAccessToken();
    const headers: HeadersInit = {
      'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '',
    };
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(getEdgeFunctionUrl(functionName), {
      method: 'POST',
      headers,
      body: formData,
    });

    return this.handleResponse<T>(response);
  }

  /**
   * SSE Streaming for agentic chat
   */
  async *streamChat(functionName: string, data: unknown): AsyncGenerator<string> {
    const response = await fetch(getEdgeFunctionUrl(functionName), {
      method: 'POST',
      headers: await this.getHeaders(),
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      throw new Error(`Stream failed: ${response.statusText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');

    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      
      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n');
      
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          yield line.slice(6);
        }
      }
    }
  }

  /**
   * Invoke a Supabase Edge Function using the official SDK
   * Preferred method for edge function calls
   */
  async invoke<T>(functionName: string, body?: unknown): Promise<T> {
    const { data, error } = await supabase.functions.invoke(functionName, {
      body: body as Record<string, unknown>,
    });

    if (error) {
      throw {
        code: 'EDGE_FUNCTION_ERROR',
        message: error.message,
      } as ApiError;
    }

    return data as T;
  }
}

export const apiClient = new ApiClient();
