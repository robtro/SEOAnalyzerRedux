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
    onlyMainContent: true,
  }

  const headers = {
    'Authorization': `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  }

  const response = await fetch('https://api.firecrawl.dev/v2/batch/scrape', {
    method: 'POST',
    headers,
    body: JSON.stringify(batchRequest),
  })

  if (!response.ok) {
    const errorText = await response.text()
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

    if (statusData.status === 'completed' && statusData.data) {
      const scrapedContent: ScrapedContent[] = statusData.data.map((item, idx) => {
        const urlInfo = filteredUrls[idx]
        return {
          url: urlInfo.url,
          title: item.metadata?.title || urlInfo.title,
          markdown: item.markdown || '',
          position: urlInfo.position,
          word_count: item.markdown ? item.markdown.split(/\s+/).length : 0,
        }
      })

      return scrapedContent
    } else if (statusData.status === 'failed') {
      throw new Error('Batch scrape job failed')
    }

    if (onProgress) {
      const progress = Math.min(
        Math.floor(((Date.now() - startTime) / maxWait) * 100),
        99
      )
      onProgress(progress, 100)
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

      const response = await fetch('https://api.firecrawl.dev/v1/scrape', {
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
