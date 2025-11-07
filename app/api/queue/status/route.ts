import { NextResponse } from 'next/server';
import { getQueueStatus } from '@/lib/firecrawl-queue';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const status = await getQueueStatus();
    return NextResponse.json(status);
  } catch (error: any) {
    console.error('[API] Failed to get queue status:', error);
    return NextResponse.json(
      { error: 'Failed to get queue status' },
      { status: 500 }
    );
  }
}
