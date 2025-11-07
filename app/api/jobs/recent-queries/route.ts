import { NextRequest, NextResponse } from 'next/server';
import { getRecentQueries } from '@/lib/jobs';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get('search')?.toLowerCase() || '';
    const limit = parseInt(searchParams.get('limit') || '10', 10);

    // Get all recent queries
    const recentQueries = await getRecentQueries(50);

    // Filter by search term if provided
    const filtered = search
      ? recentQueries.filter(q => q.query.toLowerCase().includes(search))
      : recentQueries;

    // Limit results
    const limited = filtered.slice(0, limit);

    return NextResponse.json({ queries: limited });
  } catch (error: any) {
    console.error('[API] Failed to get recent queries:', error);
    return NextResponse.json(
      { error: 'Failed to fetch recent queries' },
      { status: 500 }
    );
  }
}
