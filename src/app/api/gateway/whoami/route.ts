import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({
    service: 'dd-legal-harvey-gateway',
    version: '1.0.0',
    endpoint: 'disabled',
    history_endpoint: 'disabled',
    feature_flag: 'disabled',
    region: 'EU',
  });
}
