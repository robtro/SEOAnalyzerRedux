import { ScrapedContent, FirecrawlBatchResponse } from './types'

const EXCLUDED_DOMAINS = ['reddit.com', 'facebook.com', 'yelp.com', 'etsy.com']

export function filterUrls(urls: Array<{ url: string; position: number; title: string; snippet: string }>) {
  return urls.filter(item => {
    const urlLower = item.url.toLowerCase()
    return !EXCLUDED_DOMAINS.some(domain => urlLower.includes(domain))
  }).slice(0, 5) // Get top 5 URLs
}

// Batch scraping (primary method)
async function scrapeBatch(
  filteredUrls: Array<{ url: string; position: number; title: string; snippet: string }>,
  apiKey: string,
  onProgress?: (current: number, total: number) => void
): Promise<ScrapedContent[]> {
  const urlsList = filteredUrls.map(item => item.url)

  const batchRequest = {
    urls: urlsList,
    formats: ['markdown'],
    onlyMainContent: true,  // Extract main content only (supported in v2)
  }

  const headers = {
    'Authorization': `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  }

  // Add timeout to prevent hanging requests
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 30000) // 30 second timeout

  let response
  try {
    response = await fetch('https://api.firecrawl.dev/v2/batch/scrape', {
      method: 'POST',
      headers,
      body: JSON.stringify(batchRequest),
      signal: controller.signal,
    })
    clearTimeout(timeoutId)
  } catch (error: any) {
    clearTimeout(timeoutId)
    if (error.name === 'AbortError') {
      console.log('[Batch Scrape] Request timed out after 30 seconds, skipping retries')
      throw new Error('SKIP_BATCH_RETRIES: Firecrawl batch request timed out after 30 seconds')
    }
    throw error
  }

  if (!response.ok) {
    const errorText = await response.text()

    // If it's a 502/503, don't retry batch - go straight to sequential
    if (response.status === 502 || response.status === 503) {
      console.log(`[Batch Scrape] Firecrawl service unavailable (${response.status}), skipping retries`)
      throw new Error(`SKIP_BATCH_RETRIES: Firecrawl service unavailable (${response.status})`)
    }

    throw new Error(`Firecrawl batch request failed: ${response.status} ${response.statusText} - ${errorText}`)
  }

  const batchData: FirecrawlBatchResponse = await response.json()

  if (!batchData.success || !batchData.id) {
    throw new Error('Failed to submit batch scrape job')
  }

  const batchId = batchData.id

  // Poll for completion
  const maxWait = 120000 // 2 minutes (reduced from 5)
  const pollInterval = 3000 // 3 seconds
  const startTime = Date.now()

  while (Date.now() - startTime < maxWait) {
    const statusResponse = await fetch(
      `https://api.firecrawl.dev/v2/batch/scrape/${batchId}`,
      { headers }
    )

    if (!statusResponse.ok) {
      throw new Error(`Failed to check batch status: ${statusResponse.statusText}`)
    }

    const statusData: FirecrawlBatchResponse = await statusResponse.json()

    // Calculate real progress from Firecrawl data
    const realProgress = statusData.total && statusData.total > 0
      ? Math.floor((statusData.completed || 0) / statusData.total * 100)
      : 0

    // Check if scraping is complete
    // Option 1: Status is explicitly 'completed'
    // Option 2: All URLs are scraped (completed >= total) AND data is available
    const isComplete =
      statusData.status === 'completed' ||
      (statusData.total &&
       statusData.completed &&
       statusData.completed >= statusData.total &&
       statusData.data &&
       statusData.data.length > 0)

    // Log progress for debugging
    console.log(
      `[Batch Scrape] status="${statusData.status}", ` +
      `completed=${statusData.completed || 0}/${statusData.total || 0} (${realProgress}%), ` +
      `failed=${statusData.failed || 0}, ` +
      `isComplete=${isComplete}`
    )

    if (isComplete) {
      console.log(`[Batch Scrape] Status is completed, checking data...`)
      console.log(`[Batch Scrape] Data exists: ${!!statusData.data}, Data length: ${statusData.data?.length || 0}`)

      // Log warnings for failed scrapes
      if (statusData.failed && statusData.failed > 0) {
        console.warn(`[Batch Scrape] ${statusData.failed} URLs failed to scrape`)
      }

      // Type guard to ensure data exists
      if (!statusData.data || statusData.data.length === 0) {
        throw new Error('Batch scrape completed but no data was returned')
      }

      console.log(`[Batch Scrape] Mapping ${statusData.data.length} results by URL...`)

      // Map scraped data by source URL for accurate matching
      const dataByUrl = new Map(
        statusData.data.map(item => [item.metadata?.sourceURL || '', item])
      )

      // Match with original URLs and filter out failures
      const scrapedContent: ScrapedContent[] = filteredUrls
        .map(urlInfo => {
          const scrapedData = dataByUrl.get(urlInfo.url)
          if (!scrapedData) {
            console.warn(`[Batch Scrape] URL failed or missing: ${urlInfo.url}`)
            return null
          }

          return {
            url: urlInfo.url,
            title: scrapedData.metadata?.title || urlInfo.title,
            markdown: scrapedData.markdown || '',
            position: urlInfo.position,
            word_count: scrapedData.markdown ? scrapedData.markdown.split(/\s+/).length : 0,
          }
        })
        .filter((item): item is ScrapedContent => item !== null)

      // Ensure we got at least some data
      if (scrapedContent.length === 0) {
        throw new Error(`All ${statusData.total} URLs failed to scrape`)
      }

      console.log(`[Batch Scrape] Completed successfully: ${scrapedContent.length}/${filteredUrls.length} URLs scraped`)
      console.log(`[Batch Scrape] About to return results and exit polling...`)

      // Report 100% completion
      if (onProgress) {
        onProgress(100, 100)
      }

      console.log(`[Batch Scrape] RETURNING RESULTS NOW`)
      return scrapedContent
    } else if (statusData.status === 'failed') {
      throw new Error('Batch scrape job failed')
    }

    // Continue polling if status is 'scraping' - report real progress
    if (onProgress && statusData.total && statusData.total > 0) {
      onProgress(realProgress, 100)
    }

    await new Promise(resolve => setTimeout(resolve, pollInterval))
  }

  throw new Error('Batch scrape timed out after 2 minutes')
}

async function scrapeUrlSequentially(
  filteredUrls: Array<{ url: string; position: number; title: string; snippet: string }>,
  apiKey: string,
  onProgress?: (current: number, total: number) => void
): Promise<ScrapedContent[]> {
  const headers = {
    'Authorization': `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  }

  const scrapedContent: ScrapedContent[] = []
  const total = filteredUrls.length

  for (let i = 0; i < filteredUrls.length; i++) {
    const urlInfo = filteredUrls[i]

    try {
      // Report progress
      if (onProgress) {
        const progress = Math.floor((i / total) * 100)
        onProgress(progress, 100)
      }

      // Scrape individual URL
      const scrapeRequest = {
        url: urlInfo.url,
        formats: ['markdown'],
        onlyMainContent: true,
      }

      const response = await fetch('https://api.firecrawl.dev/v2/scrape', {
        method: 'POST',
        headers,
        body: JSON.stringify(scrapeRequest),
      })

      if (!response.ok) {
        console.error(`Failed to scrape ${urlInfo.url}: ${response.statusText}`)
        // Skip this URL and continue
        continue
      }

      const data = await response.json()

      if (data.success && data.data) {
        scrapedContent.push({
          url: urlInfo.url,
          title: data.data.metadata?.title || urlInfo.title,
          markdown: data.data.markdown || '',
          position: urlInfo.position,
          word_count: data.data.markdown ? data.data.markdown.split(/\s+/).length : 0,
        })
      }
    } catch (error) {
      console.error(`Error scraping ${urlInfo.url}:`, error)
      // Continue with next URL
    }
  }

  if (onProgress) {
    onProgress(100, 100)
  }

  if (scrapedContent.length === 0) {
    throw new Error('Failed to scrape any URLs')
  }

  return scrapedContent
}

export async function scrapeUrls(
  urls: Array<{ url: string; position: number; title: string; snippet: string }>,
  apiKey: string,
  onProgress?: (current: number, total: number) => void
): Promise<ScrapedContent[]> {
  const filteredUrls = filterUrls(urls)

  if (filteredUrls.length === 0) {
    throw new Error('No valid URLs to scrape after filtering')
  }

  const maxBatchRetries = 3
  const batchRetryDelay = 3000 // 3 seconds

  // Try batch scraping first (primary method)
  for (let attempt = 1; attempt <= maxBatchRetries; attempt++) {
    try {
      console.log(`Batch scrape attempt ${attempt}/${maxBatchRetries}`)
      return await scrapeBatch(filteredUrls, apiKey, onProgress)
    } catch (error: any) {
      console.error(`Batch scrape attempt ${attempt} failed:`, error.message)

      // If Firecrawl service is unavailable (502/503), skip retries and go straight to sequential
      if (error.message && error.message.startsWith('SKIP_BATCH_RETRIES')) {
        console.log('[Batch Scrape] Firecrawl service unavailable, skipping retries and using sequential scraping')
        break // Exit retry loop immediately
      }

      if (attempt < maxBatchRetries) {
        console.log(`Waiting ${batchRetryDelay / 1000} seconds before retry...`)
        await new Promise(resolve => setTimeout(resolve, batchRetryDelay))
      }
    }
  }

  // Batch scraping failed 3 times, fall back to sequential scraping
  console.log('Batch scraping failed after 3 attempts, falling back to sequential scraping')

  try {
    return await scrapeUrlSequentially(filteredUrls, apiKey, onProgress)
  } catch (error: any) {
    // Sequential scraping also failed
    throw new Error(
      'Unable to scrape URLs at this time. The scraping service may be experiencing issues. Please try again in a few minutes.'
    )
  }
}
