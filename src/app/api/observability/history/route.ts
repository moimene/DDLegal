import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/require-permission';

export async function GET(req: NextRequest) {
  const projectId = req.nextUrl.searchParams.get('project_id');
  if (!projectId) {
    return NextResponse.json(
      { success: false, error: 'project_id is required' },
      { status: 400 }
    );
  }

  // Permission check — only clo and pm_transaccion have can_view_all_areas
  const auth = await requirePermission(req, projectId, 'can_view_all_areas');
  if (!auth.authorized) {
    return auth.error!;
  }

  const viewType = req.nextUrl.searchParams.get('type') || 'usage';
  if (viewType !== 'usage' && viewType !== 'query') {
    return NextResponse.json(
      { success: false, error: 'type must be "usage" or "query"' },
      { status: 400 }
    );
  }

  return NextResponse.json({ success: false, error: 'Consulta del historial remoto de Harvey no disponible' }, { status: 503 });
}
