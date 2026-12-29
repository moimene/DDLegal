import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requirePermission } from '@/lib/auth/require-permission';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { request_id } = body;

        if (!request_id) {
            return NextResponse.json({ error: 'request_id is required' }, { status: 400 });
        }

        // Get request
        const { data: request } = await supabaseAdmin
            .from('dd_requests')
            .select('*')
            .eq('id', request_id)
            .single();

        if (!request) {
            return NextResponse.json({ error: 'Request not found' }, { status: 404 });
        }

        // Permission check — use project_id from the request record if available
        if (request.project_id) {
            const { authorized, error: authError } = await requirePermission(req, request.project_id, 'can_view_reports');
            if (!authorized) return authError!;
        } else {
            // No project_id on this request — verify user is authenticated at minimum
            const userId = req.headers.get('x-user-id');
            if (!userId) {
                return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
            }
        }

        return NextResponse.json({ success: false, error: 'Generación del informe societario no disponible' }, { status: 503 });
    } catch (error) {
        console.error('Report generation error:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}
