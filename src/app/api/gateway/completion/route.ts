import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/require-permission';

export async function POST(req: NextRequest) {
  try {
    const bodyForAuth = await req.json().catch(() => ({}));
    const projectId = bodyForAuth.project_id;

    // Permission check
    if (projectId) {
      const { authorized, error: authError } = await requirePermission(req, projectId, 'can_edit_tasks');
      if (!authorized) return authError!;
    } else {
      const userId = req.headers.get('x-user-id');
      if (!userId) {
        return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
      }
    }

    if (!bodyForAuth.prompt) {
      return NextResponse.json({ success: false, error: 'prompt is required' }, { status: 400 });
    }

    return NextResponse.json({ success: false, error: 'Generación de respuestas con Harvey no disponible' }, { status: 503 });
  } catch {
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
