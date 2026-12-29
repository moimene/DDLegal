import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requirePermission } from '@/lib/auth/require-permission';

// ────────────────────────────────────────────────────────────
// Types
// ────────────────────────────────────────────────────────────

interface VaultSyncRequest {
  project_id: string;
  document_ids?: string[];
  duplicate_mode?: 'skip' | 'replace';
}

interface VaultSyncStatus {
  status: 'synced' | 'pending' | 'failed';
  synced_at: string | null;
  chunks_uploaded: number;
  error?: string;
}

// ────────────────────────────────────────────────────────────
// POST — Sync VDR documents to Harvey Vault
// ────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as VaultSyncRequest;
    const { project_id } = body;

    if (!project_id) {
      return NextResponse.json(
        { success: false, error: 'project_id required' },
        { status: 400 }
      );
    }

    // 1. Permission check
    const { authorized, error: authError } = await requirePermission(
      req,
      project_id,
      'can_edit_tasks'
    );
    if (!authorized) return authError!;

    return NextResponse.json({ success: false, error: 'Subida de documentos a Harvey Vault no disponible' }, { status: 503 });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: (err as Error).message },
      { status: 500 }
    );
  }
}

// ────────────────────────────────────────────────────────────
// GET — Check vault sync status for project documents
// ────────────────────────────────────────────────────────────

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get('project_id');

    if (!projectId) {
      return NextResponse.json(
        { success: false, error: 'project_id required' },
        { status: 400 }
      );
    }

    // 1. Permission check
    const { authorized, error: authError } = await requirePermission(
      req,
      projectId,
      'can_view_contingencies'
    );
    if (!authorized) return authError!;

    // 2. Fetch all VDR documents for project with metadata
    const { data: documents, error: docsError } = await supabaseAdmin
      .from('vdr_documents')
      .select('id, name, status, area_code, metadata')
      .eq('project_id', projectId)
      .order('name', { ascending: true });

    if (docsError) {
      return NextResponse.json(
        { success: false, error: docsError.message },
        { status: 500 }
      );
    }

    // 3. Extract vault_sync status from metadata
    const results = (documents || []).map((doc) => {
      const meta = (doc.metadata as Record<string, unknown>) || {};
      const vaultSync = (meta.vault_sync as VaultSyncStatus | undefined) || null;

      return {
        document_id: doc.id,
        name: doc.name,
        document_status: doc.status,
        area_code: doc.area_code,
        vault_sync: vaultSync,
      };
    });

    return NextResponse.json({
      success: true,
      project_id: projectId,
      total: results.length,
      documents: results,
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
