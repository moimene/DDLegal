import { NextRequest, NextResponse } from 'next/server';
import { getTemplate, getAllTemplateTypes, REPORT_TEMPLATES } from '@/lib/reporting/templates';
import { requirePermission } from '@/lib/auth/require-permission';

export async function GET(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const list = searchParams.get('list');

    if (list) {
        const templates = getAllTemplateTypes().map(key => ({
            ...REPORT_TEMPLATES[key],
            key,
        }));

        return NextResponse.json({
            success: true,
            count: templates.length,
            templates,
        });
    }

    return NextResponse.json({ error: 'Use ?list=true to list templates' }, { status: 400 });
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { template_type, project_id } = body;

        if (!template_type) {
            return NextResponse.json({ error: 'template_type is required' }, { status: 400 });
        }

        const template = getTemplate(template_type);
        if (!template) {
            return NextResponse.json(
                { error: `Unknown template: ${template_type}. Use GET ?list=true for available templates.` },
                { status: 400 }
            );
        }

        // Permission check — require can_view_reports when project_id is provided
        if (project_id) {
            const { authorized, error: authError } = await requirePermission(req, project_id, 'can_view_reports');
            if (!authorized) return authError!;
        }

        return NextResponse.json({ success: false, error: 'Generación automática de informes no disponible' }, { status: 503 });
    } catch (error) {
        console.error('Report generation error:', error);
        return NextResponse.json(
            { error: 'Internal server error during report generation' },
            { status: 500 }
        );
    }
}
