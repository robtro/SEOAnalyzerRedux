import { NextRequest, NextResponse } from 'next/server';
import { getJob, updateJobStatus, updateJobProgress, saveJob } from '@/lib/jobs';
import { fetchSearchResults } from '@/lib/serpapi';
import { scrapeUrls } from '@/lib/firecrawl';
import { generateReport, generateCrossQueryAnalysis } from '@/lib/openai';
import { uploadAnalysisFile, createVectorStoreWithFile } from '@/lib/assistant';
import { QueryAnalysis } from '@/lib/types';
import { withQueue } from '@/lib/firecrawl-queue';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300; // 5 minutes max

export async function POST(request: NextRequest) {
  try {
    const { jobId } = await request.json();

    if (!jobId) {
      return NextResponse.json({ error: 'Job ID required' }, { status: 400 });
    }

    console.log(`[Processor] Starting job ${jobId}`);

    // Get job
    const job = await getJob(jobId);
    if (!job) {
      return NextResponse.json({ error: 'Job not found' }, { status: 404 });
    }

    if (job.status === 'processing') {
      return NextResponse.json({ error: 'Job already processing' }, { status: 409 });
    }

    if (job.status === 'completed') {
      return NextResponse.json({ message: 'Job already completed' });
    }

    // Mark as processing
    await updateJobStatus(jobId, 'processing');

    // Process in background (don't await - let it run async)
    processJob(jobId).catch(async (error) => {
      console.error(`[Processor] Job ${jobId} failed:`, error);
      await updateJobStatus(jobId, 'failed', {
        error: error.message || 'Processing failed',
      });
    });

    return NextResponse.json({ message: 'Job processing started', jobId });
  } catch (error: any) {
    console.error('[Processor] Error starting job:', error);
    return NextResponse.json(
      { error: 'Failed to start job processing' },
      { status: 500 }
    );
  }
}

async function processJob(jobId: string) {
  const job = await getJob(jobId);
  if (!job) throw new Error('Job not found');

  // Get API keys
  const serpApiKey = process.env.SERPAPI_KEY;
  const firecrawlApiKey = process.env.FIRECRAWL_API_KEY;
  const openaiApiKey = process.env.OPENAI_API_KEY;

  if (!serpApiKey || !firecrawlApiKey || !openaiApiKey) {
    throw new Error('Missing required API keys');
  }

  const analyses: QueryAnalysis[] = [];
  const startIndex = (job.lastCompletedIndex ?? -1) + 1;

  console.log(`[Processor] Processing queries ${startIndex + 1}-${job.queries.length} for job ${jobId}`);

  // Process each query
  for (let i = startIndex; i < job.queries.length; i++) {
    const keyword = job.queries[i];
    const baseProgress = (i / job.queries.length) * 90;

    console.log(`[Processor] Processing query ${i + 1}/${job.queries.length}: "${keyword}"`);

    // Step 1: Fetch SERP results
    await updateJobProgress(
      jobId,
      baseProgress,
      keyword,
      `Fetching search results (${i + 1}/${job.queries.length})`
    );

    const serpResults = await fetchSearchResults(keyword, serpApiKey);
    console.log(`[Processor] Found ${serpResults.organic_results.length} SERP results for "${keyword}"`);

    await updateJobProgress(
      jobId,
      baseProgress + 5,
      keyword,
      `Found ${serpResults.organic_results.length} results`
    );

    // Step 2: Scrape top URLs
    const urlsToScrape = serpResults.organic_results.slice(0, 10).map(result => ({
      url: result.link,
      position: result.position,
      title: result.title,
      snippet: result.snippet,
    }));

    await updateJobProgress(
      jobId,
      baseProgress + 10,
      keyword,
      'Waiting for scraping slot...'
    );

    // Use queue to limit concurrent Firecrawl operations
    const scrapedContent = await withQueue(
      jobId,
      `scrape-${keyword}`,
      async () => {
        await updateJobProgress(
          jobId,
          baseProgress + 10,
          keyword,
          'Scraping top 5 URLs...'
        );

        return await scrapeUrls(
          urlsToScrape,
          firecrawlApiKey,
          async (current, total) => {
            await updateJobProgress(
              jobId,
              baseProgress + 10 + (current / 100) * 30,
              keyword,
              `Scraping URLs... ${current}%`
            );
          }
        );
      }
    );

    console.log(`[Processor] Scraped ${scrapedContent.length} URLs for "${keyword}"`);

    await updateJobProgress(
      jobId,
      baseProgress + 40,
      keyword,
      `Scraped ${scrapedContent.length} URLs`
    );

    // Step 3: Generate AI report
    await updateJobProgress(
      jobId,
      baseProgress + 50,
      keyword,
      'Generating AI report...'
    );

    const report = await generateReport(keyword, serpResults, scrapedContent, openaiApiKey);
    console.log(`[Processor] Generated report for "${keyword}" (${report.length} chars)`);

    await updateJobProgress(
      jobId,
      baseProgress + 90,
      keyword,
      'Report complete'
    );

    analyses.push({
      keyword,
      serpResults,
      scrapedContent,
      report,
    });

    // Update job with completed index
    const updatedJob = await getJob(jobId);
    if (updatedJob) {
      updatedJob.lastCompletedIndex = i;
      await saveJob(updatedJob);
    }
  }

  // Step 4: Cross-query analysis (if multiple queries)
  let crossAnalysisReport = '';
  if (job.queries.length > 1) {
    console.log(`[Processor] Generating cross-query analysis for job ${jobId}`);
    await updateJobProgress(jobId, 92, undefined, 'Cross-query analysis...');

    crossAnalysisReport = await generateCrossQueryAnalysis(analyses, openaiApiKey);

    await updateJobProgress(jobId, 95, undefined, 'Cross-query analysis complete');
  }

  // Mark job as completed immediately so user can see results
  console.log(`[Processor] Job ${jobId} completed successfully`);
  await updateJobStatus(jobId, 'completed', {
    results: {
      analyses,
      crossAnalysisReport: crossAnalysisReport || null,
    },
    progress: 100,
    currentStep: 'Complete',
  });

  // Step 5: Upload analysis file for chatbot (in background, don't block completion)
  console.log(`[Processor] Starting background upload for Lucky assistant...`);
  uploadVectorStoreInBackground(jobId, analyses, crossAnalysisReport || null, openaiApiKey);
}

/**
 * Upload vector store in background without blocking job completion
 */
async function uploadVectorStoreInBackground(
  jobId: string,
  analyses: QueryAnalysis[],
  crossAnalysisReport: string | null,
  openaiApiKey: string
) {
  try {
    console.log(`[Assistant] Starting file upload for job ${jobId}`);
    const fileId = await uploadAnalysisFile(
      analyses,
      crossAnalysisReport,
      jobId,
      openaiApiKey
    );
    console.log(`[Assistant] File uploaded successfully, fileId: ${fileId}`);

    console.log(`[Assistant] Creating vector store for job ${jobId}`);
    const vectorStoreId = await createVectorStoreWithFile(fileId, jobId, openaiApiKey);
    console.log(`[Assistant] Vector store created, vectorStoreId: ${vectorStoreId}`);

    // Update job with vector store info
    const job = await getJob(jobId);
    if (job) {
      await updateJobStatus(jobId, 'completed', {
        ...job,
        fileId,
        vectorStoreId,
      });
      console.log(`[Assistant] Updated job ${jobId} with vector store info`);
    }
  } catch (error: any) {
    console.error(`[Assistant] Failed to upload vector store for job ${jobId}:`, error);
    // Don't fail the job, just log the error - Lucky assistant won't be available
  }
}
