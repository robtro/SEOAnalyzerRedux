// SerpAPI Types
export interface OrganicResult {
  position: number
  title: string
  link: string
  displayed_link: string
  snippet: string
}

export interface RelatedQuestion {
  question: string
  snippet: string
  title: string
  link: string
}

export interface RelatedSearch {
  query: string
}

export interface SerpApiResponse {
  keyword: string
  organic_results: OrganicResult[]
  related_questions: RelatedQuestion[]
  related_searches: RelatedSearch[]
}

// Firecrawl Types
export interface ScrapedContent {
  url: string
  title: string
  markdown: string
  position: number
  word_count: number
}

export interface FirecrawlBatchResponse {
  success: boolean
  id: string
  status: 'completed' | 'scraping' | 'failed'  // Fixed: 'scraping' not 'processing'
  total?: number
  completed?: number
  failed?: number
  creditsUsed?: number
  expiresAt?: string
  data?: Array<{
    markdown: string
    metadata: {
      title: string
      description: string
      sourceURL?: string
    }
  }>
}

// Analysis Types
export interface QueryAnalysis {
  keyword: string
  serpResults: SerpApiResponse
  scrapedContent: ScrapedContent[]
  report?: string
}

export interface CrossQueryAnalysis {
  queries: string[]
  individualAnalyses: QueryAnalysis[]
  crossAnalysisReport: string
}

// SSE Progress Types
export type ProgressStatus =
  | 'started'
  | 'fetching_serp'
  | 'serp_complete'
  | 'scraping_urls'
  | 'scraping_progress'
  | 'scraping_complete'
  | 'generating_report'
  | 'report_complete'
  | 'cross_analysis'
  | 'complete'
  | 'error'

export interface ProgressEvent {
  status: ProgressStatus
  message: string
  data?: any
  progress?: number
}
