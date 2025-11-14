import { NextRequest, NextResponse } from 'next/server';
import { createJob } from '@/lib/jobs';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { queries } = body as { queries: string[] };

    if (!queries || !Array.isArray(queries) || queries.length === 0) {
      return NextResponse.json(
        { error: 'Please provide at least one query' },
        { status: 400 }
      );
    }

    // Validate API keys
    const serpApiKey = process.env.SERPAPI_KEY;
    const firecrawlApiKey = process.env.FIRECRAWL_API_KEY;
    const openaiApiKey = process.env.OPENAI_API_KEY;

    if (!serpApiKey || !firecrawlApiKey || !openaiApiKey) {
      return NextResponse.json(
        { error: 'Missing required API keys. Please check your .env.local file.' },
        { status: 500 }
      );
    }

    // Create job
    const job = await createJob(queries);

    console.log(`[API] Created job ${job.id} for queries:`, queries);

    // Trigger background processing (fire and forget)
    // Use localhost to avoid SSL issues in production
    const port = process.env.PORT || '3000';
    const baseUrl = `http://localhost:${port}`;

    // Include basePath in the URL (configured in next.config.js)
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '/seo-analyzer';

    // Get internal API secret for bypassing auth middleware
    const internalSecret = process.env.INTERNAL_API_SECRET || 'default-secret-change-in-production';

    fetch(`${baseUrl}${basePath}/api/jobs/process`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Internal-Secret': internalSecret,
      },
      body: JSON.stringify({ jobId: job.id }),
    }).catch(err => {
      console.error('[API] Failed to trigger job processing:', err);
    });

    // Return job ID immediately
    return NextResponse.json({
      jobId: job.id,
      message: 'Job created successfully',
      status: 'pending',
    });
  } catch (error: any) {
    console.error('[API] Error creating job:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to create job' },
      { status: 500 }
    );
  }
}
