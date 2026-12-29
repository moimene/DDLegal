import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/require-permission';

export async function POST(req: NextRequest) {
  let body: { project_id?: string; hours?: number };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { success: false, error: 'Invalid JSON body' },
      { status: 400 }
    );
  }

  const projectId = body.project_id;
  if (!projectId) {
    return NextResponse.json(
      { success: false, error: 'project_id is required' },
      { status: 400 }
    );
  }

  // Permission check — only roles with can_manage_roles (clo, pm_transaccion)
  const auth = await requirePermission(req, projectId, 'can_manage_roles');
  if (!auth.authorized) {
    return auth.error!;
  }

  return NextResponse.json({ success: false, error: 'Sincronización del historial de Harvey no disponible' }, { status: 503 });
}
