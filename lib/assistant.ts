import OpenAI from 'openai';
import { toFile } from 'openai/uploads';
import { QueryAnalysis } from './types';

const ASSISTANT_ID_KEY = 'lucky_assistant_id';

/**
 * Get or create the Lucky assistant
 */
export async function getOrCreateAssistant(apiKey: string): Promise<string> {
  const openai = new OpenAI({ apiKey });

  // Try to get existing assistant ID from environment
  const existingId = process.env.LUCKY_ASSISTANT_ID;

  if (existingId) {
    try {
      // Verify it still exists
      await openai.beta.assistants.retrieve(existingId);
      return existingId;
    } catch (error) {
      console.log('[Assistant] Stored assistant not found, creating new one');
    }
  }

  // Create new assistant
  const assistant = await openai.beta.assistants.create({
    name: 'Lucky',
    instructions: `You are Lucky, an SEO analysis assistant. You help users understand their SEO analysis results by answering questions about:
- SERP rankings and competitor analysis
- Content themes and topics from scraped pages
- Why certain recommendations were made
- Specific details from analyzed pages

Always reference specific URLs, rankings, and content when answering questions. Be helpful and conversational while staying focused on the analysis data provided. Do not go off topic. You source for information is your vector store. Answer the users question and move on. Do not offer suggestions, feedback, do not state 'if you need anything else, let me know' and anything along those lines.`,
    model: 'gpt-4o-mini',
    tools: [{ type: 'file_search' }],
  });

  console.log('[Assistant] Created new Lucky assistant:', assistant.id);
  return assistant.id;
}

/**
 * Upload analysis data as a file for vector search
 */
export async function uploadAnalysisFile(
  analyses: QueryAnalysis[],
  crossAnalysisReport: string | null,
  jobId: string,
  apiKey: string
): Promise<string> {
  console.log('[Assistant] uploadAnalysisFile called');
  console.log('[Assistant] OpenAI constructor:', typeof OpenAI);

  const openai = new OpenAI({ apiKey });

  console.log('[Assistant] OpenAI instance created:', typeof openai);
  console.log('[Assistant] openai.files type:', typeof openai.files);
  console.log('[Assistant] openai.files value:', openai.files);

  // Build comprehensive markdown file with all analysis data
  let content = `# SEO Analysis Report - Job ${jobId}\n\n`;
  content += `Generated: ${new Date().toISOString()}\n\n`;
  content += `---\n\n`;

  // Add each query analysis
  analyses.forEach((analysis, idx) => {
    content += `# Query ${idx + 1}: "${analysis.keyword}"\n\n`;

    // SERP Summary
    content += `## SERP Results Summary\n`;
    content += `- Total organic results: ${analysis.serpResults.organic_results.length}\n`;
    content += `- Pages analyzed: ${analysis.scrapedContent.length}\n`;
    content += `- Related questions: ${analysis.serpResults.related_questions.length}\n`;
    content += `- Related searches: ${analysis.serpResults.related_searches.length}\n\n`;

    // Top Rankings
    content += `## Top 10 Ranking URLs\n\n`;
    analysis.serpResults.organic_results.slice(0, 10).forEach(result => {
      content += `### Rank ${result.position}: ${result.title}\n`;
      content += `**URL**: ${result.link}\n`;
      content += `**Snippet**: ${result.snippet || 'N/A'}\n\n`;
    });

    // Related Questions
    if (analysis.serpResults.related_questions.length > 0) {
      content += `## Related Questions (People Also Ask)\n\n`;
      analysis.serpResults.related_questions.forEach(q => {
        content += `**Q: ${q.question}**\n`;
        if (q.snippet) {
          content += `A: ${q.snippet}\n\n`;
        }
      });
    }

    // Related Searches
    if (analysis.serpResults.related_searches.length > 0) {
      content += `## Related Searches\n\n`;
      analysis.serpResults.related_searches.forEach(s => {
        content += `- ${s.query}\n`;
      });
      content += `\n`;
    }

    // Full scraped content
    content += `## Scraped Page Content\n\n`;
    analysis.scrapedContent.forEach(page => {
      content += `### URL (Rank ${page.position}): ${page.url}\n`;
      content += `**Title**: ${page.title}\n`;
      content += `**Word Count**: ${page.word_count}\n\n`;
      content += `#### Full Content:\n\n`;

      // Include up to 4000 words per page
      const words = page.markdown.split(/\s+/);
      const truncated = words.length > 4000
        ? words.slice(0, 4000).join(' ') + '\n\n[Content truncated at 4000 words]\n'
        : page.markdown;

      content += truncated;
      content += `\n\n---\n\n`;
    });

    // AI Generated Report
    if (analysis.report) {
      content += `## AI Analysis Report\n\n`;
      content += analysis.report;
      content += `\n\n`;
    }

    content += `\n\n${'='.repeat(80)}\n\n`;
  });

  // Add cross-analysis
  if (crossAnalysisReport) {
    content += `# Cross-Query Analysis\n\n`;
    content += crossAnalysisReport;
    content += `\n`;
  }

  // Create a buffer and convert to file using OpenAI's toFile helper
  const buffer = Buffer.from(content, 'utf-8');
  const file = await toFile(buffer, `analysis-${jobId}.md`, {
    type: 'text/markdown',
  });

  // Upload to OpenAI
  const uploadedFile = await openai.files.create({
    file: file,
    purpose: 'assistants',
  });

  console.log('[Assistant] Uploaded analysis file:', uploadedFile.id);
  return uploadedFile.id;
}

/**
 * Create a vector store with the analysis file
 */
export async function createVectorStoreWithFile(
  fileId: string,
  jobId: string,
  apiKey: string
): Promise<string> {
  const openai = new OpenAI({ apiKey });

  console.log('[Assistant] Creating vector store for job:', jobId);

  // Create vector store first (NOT under beta in SDK v6+)
  const vectorStore = await openai.vectorStores.create({
    name: `SEO Analysis - Job ${jobId}`,
  });

  console.log('[Assistant] Vector store created:', vectorStore.id);
  console.log('[Assistant] Adding file to vector store:', fileId);

  // Add file to vector store and poll until ready
  await openai.vectorStores.fileBatches.createAndPoll(vectorStore.id, {
    file_ids: [fileId],
  });

  console.log('[Assistant] File added to vector store successfully');
  return vectorStore.id;
}
