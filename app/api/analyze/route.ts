import { NextRequest } from 'next/server'
import { fetchSearchResults } from '@/lib/serpapi'
import { scrapeUrls } from '@/lib/firecrawl'
import { generateReport, generateCrossQueryAnalysis } from '@/lib/openai'
import { QueryAnalysis, ProgressEvent } from '@/lib/types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const encoder = new TextEncoder()

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const body = await request.json()
        const { queries } = body as { queries: string[] }

        if (!queries || !Array.isArray(queries) || queries.length === 0) {
          sendEvent(controller, encoder, {
            status: 'error',
            message: 'Please provide at least one query',
          })
          controller.close()
          return
        }

        // Get API keys
        const serpApiKey = process.env.SERPAPI_KEY
        const firecrawlApiKey = process.env.FIRECRAWL_API_KEY
        const openaiApiKey = process.env.OPENAI_API_KEY

        if (!serpApiKey || !firecrawlApiKey || !openaiApiKey) {
          sendEvent(controller, encoder, {
            status: 'error',
            message: 'Missing required API keys. Please check your .env.local file.',
          })
          controller.close()
          return
        }

        sendEvent(controller, encoder, {
          status: 'started',
          message: `Starting analysis for ${queries.length} ${queries.length === 1 ? 'query' : 'queries'}...`,
        })

        const analyses: QueryAnalysis[] = []

        // Process each query
        for (let i = 0; i < queries.length; i++) {
          const keyword = queries[i]

          sendEvent(controller, encoder, {
            status: 'fetching_serp',
            message: `Fetching search results for "${keyword}" (${i + 1}/${queries.length})...`,
            progress: Math.floor((i / queries.length) * 30),
          })

          // Step 1: Fetch SERP results
          const serpResults = await fetchSearchResults(keyword, serpApiKey)

          sendEvent(controller, encoder, {
            status: 'serp_complete',
            message: `Found ${serpResults.organic_results.length} results for "${keyword}"`,
            data: {
              keyword,
              resultsCount: serpResults.organic_results.length,
              relatedQuestions: serpResults.related_questions.length,
              relatedSearches: serpResults.related_searches.length,
            },
          })

          // Step 2: Scrape top URLs
          const urlsToScrape = serpResults.organic_results.slice(0, 10).map(result => ({
            url: result.link,
            position: result.position,
            title: result.title,
            snippet: result.snippet,
          }))

          sendEvent(controller, encoder, {
            status: 'scraping_urls',
            message: `Scraping top 5 URLs for "${keyword}"...`,
            progress: Math.floor((i / queries.length) * 30 + 10),
          })

          const scrapedContent = await scrapeUrls(
            urlsToScrape,
            firecrawlApiKey,
            (current, total) => {
              sendEvent(controller, encoder, {
                status: 'scraping_progress',
                message: `Scraping in progress... ${current}%`,
                progress: Math.floor((i / queries.length) * 30 + 10 + (current / total) * 20),
              })
            }
          )

          sendEvent(controller, encoder, {
            status: 'scraping_complete',
            message: `Scraped ${scrapedContent.length} URLs successfully`,
            data: {
              scrapedCount: scrapedContent.length,
              totalWords: scrapedContent.reduce((sum, c) => sum + c.word_count, 0),
            },
          })

          // Step 3: Generate AI report
          sendEvent(controller, encoder, {
            status: 'generating_report',
            message: `Generating AI-powered SEO report for "${keyword}"...`,
            progress: Math.floor((i / queries.length) * 30 + 30),
          })

          const report = await generateReport(keyword, serpResults, scrapedContent, openaiApiKey)

          sendEvent(controller, encoder, {
            status: 'report_complete',
            message: `Report generated for "${keyword}"`,
            data: {
              keyword,
              reportLength: report.length,
            },
          })

          analyses.push({
            keyword,
            serpResults,
            scrapedContent,
            report,
          })
        }

        // Step 4: Cross-query analysis (if multiple queries)
        let crossAnalysisReport = ''
        if (queries.length > 1) {
          sendEvent(controller, encoder, {
            status: 'cross_analysis',
            message: 'Generating cross-query analysis...',
            progress: 90,
          })

          crossAnalysisReport = await generateCrossQueryAnalysis(analyses, openaiApiKey)

          sendEvent(controller, encoder, {
            status: 'cross_analysis',
            message: 'Cross-query analysis complete',
            progress: 95,
          })
        }

        // Send final result
        sendEvent(controller, encoder, {
          status: 'complete',
          message: 'Analysis complete!',
          progress: 100,
          data: {
            analyses,
            crossAnalysisReport: crossAnalysisReport || null,
          },
        })

        controller.close()
      } catch (error: any) {
        console.error('Analysis error:', error)
        sendEvent(controller, encoder, {
          status: 'error',
          message: error.message || 'An unexpected error occurred',
        })
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  })
}

function sendEvent(
  controller: ReadableStreamDefaultController,
  encoder: TextEncoder,
  event: ProgressEvent
) {
  try {
    // Properly escape the JSON for SSE
    const jsonString = JSON.stringify(event)
    // Split into chunks if needed (SSE can handle large messages, but we want to be safe)
    const data = `data: ${jsonString}\n\n`
    controller.enqueue(encoder.encode(data))
  } catch (error) {
    console.error('Error sending SSE event:', error)
    // Send error event
    const errorData = `data: ${JSON.stringify({ status: 'error', message: 'Failed to send event' })}\n\n`
    controller.enqueue(encoder.encode(errorData))
  }
}
