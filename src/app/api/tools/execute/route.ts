import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { requirePermission } from '@/lib/auth/require-permission';

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { tool_slug, params, project_id } = body;

        if (!tool_slug || !params) {
            return NextResponse.json(
                { error: 'tool_slug and params are required' },
                { status: 400 }
            );
        }

        // Permission check
        if (project_id) {
            const { authorized, error: authError } = await requirePermission(req, project_id, 'can_edit_tasks');
            if (!authorized) return authError!;
        } else {
            const userId = req.headers.get('x-user-id');
            if (!userId) {
                return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
            }
        }

        // 1. Look up the tool
        const { data: tool, error: toolErr } = await supabaseAdmin
            .from('dd_tools')
            .select('*')
            .eq('slug', tool_slug)
            .eq('is_active', true)
            .single();

        if (toolErr || !tool) {
            return NextResponse.json(
                { error: `Tool "${tool_slug}" not found or inactive` },
                { status: 404 }
            );
        }

        if (tool.requires_project && !project_id) {
            return NextResponse.json(
                { error: 'This tool requires a project_id' },
                { status: 400 }
            );
        }

        return NextResponse.json({ success: false, error: 'Ejecución automática de herramientas no disponible' }, { status: 503 });
    } catch (error) {
        console.error('Tool execute error:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}
