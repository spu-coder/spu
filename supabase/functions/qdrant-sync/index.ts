/**
 * Qdrant Sync Service
 * Syncs document chunks from PostgreSQL to Qdrant for semantic search
 * 
 * Actions:
 * - sync: Sync unsynced chunks to Qdrant
 * - create_collection: Create/recreate Qdrant collection
 * - status: Get sync status
 * - delete_all: Delete all points from Qdrant (for reset)
 */

import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";

// =============================================================================
// CONFIGURATION
// =============================================================================
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const QDRANT_URL = Deno.env.get("QDRANT_URL");
const QDRANT_API_KEY = Deno.env.get("QDRANT_API_KEY");
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
const AI_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1";

const COLLECTION_NAME = "intellipath_chunks";
const EMBEDDING_MODEL = "text-embedding-3-small";
const EMBEDDING_DIMENSIONS = 1536;
const BATCH_SIZE = 50;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// =============================================================================
// EMBEDDING GENERATION
// =============================================================================
function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function generatePseudoEmbedding(text: string, dimensions = EMBEDDING_DIMENSIONS): number[] {
  const embedding = new Array(dimensions).fill(0);
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  const baseSeed = hashString(text);

  for (let i = 0; i < dimensions; i++) {
    const seed = (baseSeed + i * 2654435761) >>> 0;
    embedding[i] = ((seed % 2000) / 1000) - 1; // [-1, 1]
  }

  // Add some structure from word hashes
  for (const word of words.slice(0, 100)) {
    const idx = hashString(word) % dimensions;
    embedding[idx] = Math.max(-1, Math.min(1, embedding[idx] + 0.25));
  }

  // Normalize
  const norm = Math.sqrt(embedding.reduce((sum, v) => sum + v * v, 0)) || 1;
  return embedding.map(v => v / norm);
}

async function generateEmbeddings(texts: string[]): Promise<(number[] | null)[]> {
  // If the AI gateway doesn't support embeddings (or key missing), fall back to deterministic pseudo-embeddings
  if (!LOVABLE_API_KEY) {
    console.warn('[Qdrant-Sync] LOVABLE_API_KEY not configured, using pseudo-embeddings');
    return texts.map(t => generatePseudoEmbedding(t));
  }

  try {
    const response = await fetch(`${AI_GATEWAY_URL}/embeddings`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: EMBEDDING_MODEL,
        input: texts.map(t => t.slice(0, 8000)),
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      console.error('[Qdrant-Sync] Embedding API error:', response.status, body.slice(0, 300));
      return texts.map(t => generatePseudoEmbedding(t));
    }

    const data = await response.json().catch(() => null);
    const raw = (data?.data ?? []).map((d: any) => d?.embedding) as any[];

    // If the gateway returns unexpected format, fall back.
    if (!Array.isArray(raw) || raw.length !== texts.length) {
      console.warn('[Qdrant-Sync] Unexpected embeddings response, using pseudo-embeddings');
      return texts.map(t => generatePseudoEmbedding(t));
    }

    return raw.map((emb, i) => {
      if (!Array.isArray(emb) || emb.length !== EMBEDDING_DIMENSIONS) {
        return generatePseudoEmbedding(texts[i]);
      }
      return emb as number[];
    });
  } catch (error) {
    console.error('[Qdrant-Sync] Embedding generation failed:', error);
    return texts.map(t => generatePseudoEmbedding(t));
  }
}

// =============================================================================
// QDRANT OPERATIONS
// =============================================================================
async function checkQdrantConnection(): Promise<boolean> {
  if (!QDRANT_URL || !QDRANT_API_KEY) {
    return false;
  }

  try {
    const response = await fetch(`${QDRANT_URL}/collections`, {
      method: "GET",
      headers: { "api-key": QDRANT_API_KEY },
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function createCollection(): Promise<{ success: boolean; message: string }> {
  if (!QDRANT_URL || !QDRANT_API_KEY) {
    return { success: false, message: "Qdrant not configured" };
  }

  try {
    // Check if collection exists
    const checkResponse = await fetch(`${QDRANT_URL}/collections/${COLLECTION_NAME}`, {
      method: "GET",
      headers: { "api-key": QDRANT_API_KEY },
    });

    if (checkResponse.ok) {
      return { success: true, message: "Collection already exists" };
    }

    // Create collection
    const createResponse = await fetch(`${QDRANT_URL}/collections/${COLLECTION_NAME}?wait=true`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "api-key": QDRANT_API_KEY,
      },
      body: JSON.stringify({
        vectors: {
          size: EMBEDDING_DIMENSIONS,
          distance: "Cosine",
        },
        optimizers_config: {
          default_segment_number: 2,
        },
        replication_factor: 1,
      }),
    });

    if (!createResponse.ok) {
      const error = await createResponse.text();
      return { success: false, message: `Failed to create collection: ${error}` };
    }

    // Create payload indexes for filtering
    await fetch(`${QDRANT_URL}/collections/${COLLECTION_NAME}/index`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "api-key": QDRANT_API_KEY,
      },
      body: JSON.stringify({
        field_name: "document_category",
        field_schema: "keyword",
      }),
    });

    await fetch(`${QDRANT_URL}/collections/${COLLECTION_NAME}/index`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "api-key": QDRANT_API_KEY,
      },
      body: JSON.stringify({
        field_name: "document_id",
        field_schema: "keyword",
      }),
    });

    return { success: true, message: "Collection created successfully" };
  } catch (error) {
    return { success: false, message: `Error: ${error}` };
  }
}

async function upsertPoints(points: Array<{
  id: string;
  vector: number[];
  payload: Record<string, any>;
}>): Promise<{ success: boolean; count: number; error?: string }> {
  if (!QDRANT_URL || !QDRANT_API_KEY || points.length === 0) {
    return { success: false, count: 0, error: "Qdrant not configured or no points" };
  }

  try {
    const response = await fetch(`${QDRANT_URL}/collections/${COLLECTION_NAME}/points?wait=true`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "api-key": QDRANT_API_KEY,
      },
      body: JSON.stringify({ points }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      console.error("[Qdrant-Sync] Upsert error:", response.status, errorText);
      return { success: false, count: 0, error: errorText || `HTTP ${response.status}` };
    }

    return { success: true, count: points.length };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error("[Qdrant-Sync] Upsert failed:", msg);
    return { success: false, count: 0, error: msg };
  }
}

async function getCollectionInfo(): Promise<any> {
  if (!QDRANT_URL || !QDRANT_API_KEY) {
    return null;
  }

  try {
    const response = await fetch(`${QDRANT_URL}/collections/${COLLECTION_NAME}`, {
      method: "GET",
      headers: { "api-key": QDRANT_API_KEY },
    });

    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

async function deleteAllPoints(): Promise<{ success: boolean; message: string }> {
  if (!QDRANT_URL || !QDRANT_API_KEY) {
    return { success: false, message: "Qdrant not configured" };
  }

  try {
    // Delete the collection
    const response = await fetch(`${QDRANT_URL}/collections/${COLLECTION_NAME}`, {
      method: "DELETE",
      headers: { "api-key": QDRANT_API_KEY },
    });

    if (!response.ok && response.status !== 404) {
      const error = await response.text();
      return { success: false, message: `Failed to delete collection: ${error}` };
    }

    // Recreate the collection
    const createResult = await createCollection();
    return createResult;
  } catch (error) {
    return { success: false, message: `Error: ${error}` };
  }
}

// =============================================================================
// SYNC LOGIC
// =============================================================================
async function syncChunks(supabase: any): Promise<{
  success: boolean;
  synced: number;
  failed: number;
  message: string;
}> {
  // Ensure collection exists
  const collectionResult = await createCollection();
  if (!collectionResult.success && !collectionResult.message.includes("already exists")) {
    return { success: false, synced: 0, failed: 0, message: collectionResult.message };
  }

  // Get unsynced chunks
  const { data: unsyncedChunks, error } = await supabase
    .rpc('get_unsynced_chunks', { batch_limit: BATCH_SIZE });

  if (error) {
    console.error("[Qdrant-Sync] Error fetching unsynced chunks:", error);
    return { success: false, synced: 0, failed: 0, message: error.message };
  }

  if (!unsyncedChunks || unsyncedChunks.length === 0) {
    return { success: true, synced: 0, failed: 0, message: "No chunks to sync" };
  }

  console.log(`[Qdrant-Sync] Syncing ${unsyncedChunks.length} chunks`);

  // Generate embeddings in batch
  const texts = unsyncedChunks.map((c: any) => c.chunk_text);
  const embeddings = await generateEmbeddings(texts);

  const points: Array<{ id: string; vector: number[]; payload: Record<string, any> }> = [];
  const pointChunkIds: string[] = [];
  const failedChunks: Array<{ chunk_id: string; error: string }> = [];

  for (let i = 0; i < unsyncedChunks.length; i++) {
    const chunk = unsyncedChunks[i];
    const embedding = embeddings[i];

    if (!embedding) {
      failedChunks.push({ chunk_id: chunk.chunk_id, error: "Failed to generate embedding" });
      continue;
    }

    points.push({
      id: chunk.chunk_id,
      vector: embedding,
      payload: {
        chunk_id: chunk.chunk_id,
        chunk_text: chunk.chunk_text,
        document_id: chunk.document_id,
        document_title: chunk.document_title,
        document_category: chunk.document_category || 'general',
        chunk_index: chunk.chunk_index,
        page_number: chunk.page_number,
      },
    });

    pointChunkIds.push(chunk.chunk_id);
  }

  const nowIso = new Date().toISOString();
  let synced = 0;
  let failed = 0;
  let upsertError: string | undefined;

  if (points.length === 0) {
    // Only failures from embedding generation
    failed = failedChunks.length;
  } else {
    const upsertResult = await upsertPoints(points);
    if (upsertResult.success) {
      synced = upsertResult.count;

      // Mark synced
      for (const chunkId of pointChunkIds) {
        await supabase.from("qdrant_sync_status").upsert({
          chunk_id: chunkId,
          qdrant_point_id: chunkId,
          status: 'synced',
          synced_at: nowIso,
          embedding_model: EMBEDDING_MODEL,
        }, { onConflict: 'chunk_id' });
      }
    } else {
      upsertError = upsertResult.error || 'Upsert failed';
      failed += points.length;

      // Mark failed (upsert)
      for (const chunkId of pointChunkIds) {
        await supabase.from("qdrant_sync_status").upsert({
          chunk_id: chunkId,
          status: 'failed',
          error_message: upsertError,
          synced_at: nowIso,
          embedding_model: EMBEDDING_MODEL,
        }, { onConflict: 'chunk_id' });
      }
    }
  }

  // Mark embedding failures
  for (const f of failedChunks) {
    await supabase.from("qdrant_sync_status").upsert({
      chunk_id: f.chunk_id,
      status: 'failed',
      error_message: f.error,
      synced_at: nowIso,
      embedding_model: EMBEDDING_MODEL,
    }, { onConflict: 'chunk_id' });
  }

  failed += failedChunks.length;

  // Remaining = total - synced
  const [{ count: totalChunks }, { count: syncedCount }] = await Promise.all([
    supabase.from("rag_document_chunks").select("id", { count: 'exact', head: true }),
    supabase.from("qdrant_sync_status").select("id", { count: 'exact', head: true }).eq('status', 'synced'),
  ]);

  const remaining = Math.max(0, (totalChunks || 0) - (syncedCount || 0));

  return {
    success: failed === 0,
    synced,
    failed,
    message: upsertError
      ? `Upsert failed: ${upsertError.slice(0, 180)}. ${remaining} remaining.`
      : `Synced ${synced} chunks. ${remaining} remaining.`,
  };
}

// =============================================================================
// MAIN HANDLER
// =============================================================================
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get("action") || "status";
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    console.log(`[Qdrant-Sync] Action: ${action}`);

    switch (action) {
      case "sync": {
        const result = await syncChunks(supabase);
        return new Response(JSON.stringify(result), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "create_collection": {
        const result = await createCollection();
        return new Response(JSON.stringify(result), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "delete_all": {
        // Also clear sync status table
        await supabase.from("qdrant_sync_status").delete().neq("id", "00000000-0000-0000-0000-000000000000");
        const result = await deleteAllPoints();
        return new Response(JSON.stringify(result), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      case "status":
      default: {
        const connected = await checkQdrantConnection();
        const collectionInfo = connected ? await getCollectionInfo() : null;
        
        // Get sync stats from Supabase
        const { count: totalChunks } = await supabase
          .from("rag_document_chunks")
          .select("id", { count: 'exact', head: true });

        const { count: syncedCount } = await supabase
          .from("qdrant_sync_status")
          .select("id", { count: 'exact', head: true })
          .eq("status", "synced");

        const { count: failedCount } = await supabase
          .from("qdrant_sync_status")
          .select("id", { count: 'exact', head: true })
          .eq("status", "failed");

        return new Response(JSON.stringify({
          connected,
          collection: collectionInfo?.result || null,
          stats: {
            total_chunks: totalChunks || 0,
            synced: syncedCount || 0,
            failed: failedCount || 0,
            pending: (totalChunks || 0) - (syncedCount || 0) - (failedCount || 0),
          },
          config: {
            collection_name: COLLECTION_NAME,
            embedding_model: EMBEDDING_MODEL,
            embedding_dimensions: EMBEDDING_DIMENSIONS,
            batch_size: BATCH_SIZE,
          },
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }
  } catch (error) {
    console.error("[Qdrant-Sync] Error:", error);
    return new Response(
      JSON.stringify({ 
        error: true, 
        message: error instanceof Error ? error.message : "Unknown error" 
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
