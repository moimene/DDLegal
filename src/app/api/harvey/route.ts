import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth/require-permission';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { project_id, process_id, prompt } = body;

        if (!project_id || !process_id || !prompt) {
            return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
        }

        // Permission check
        const { authorized, error: authError } = await requirePermission(req, project_id, 'can_edit_tasks');
        if (!authorized) return authError!;

        return NextResponse.json({ success: false, error: 'Generación de respuestas con Harvey no disponible' }, { status: 503 });
    } catch (error) {
        console.error('Harvey API error:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}
