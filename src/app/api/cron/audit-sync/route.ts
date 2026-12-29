import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  // ── Auth: verify CRON_SECRET ──────────────────────────────
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    console.error('[CronSync] CRON_SECRET env var not configured');
    return NextResponse.json(
      { success: false, error: 'CRON_SECRET not configured' },
      { status: 500 }
    );
  }

  const authHeader = req.headers.get('authorization');
  if (authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json(
      { success: false, error: 'Unauthorized' },
      { status: 401 }
    );
  }

  return NextResponse.json({ success: false, error: 'Sincronización de auditoría de Harvey no disponible' }, { status: 503 });
}
