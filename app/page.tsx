'use client'

import { useState } from 'react'
import SearchBar from '@/components/SearchBar'
import ProcessingView from '@/components/ProcessingView'
import Sidebar from '@/components/Sidebar'
import ReportDisplay from '@/components/ReportDisplay'
import ResultsHeader from '@/components/ResultsHeader'
import ChatSidebar from '@/components/ChatSidebar'
import { QueryAnalysis, ProgressEvent, RelatedQuestion, RelatedSearch } from '@/lib/types'
import { apiFetch, getApiUrl } from '@/lib/api'

export default function Home() {
  const [isLoading, setIsLoading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [statusMessage, setStatusMessage] = useState('')
  const [submittedQuery, setSubmittedQuery] = useState('')
  const [analyses, setAnalyses] = useState<QueryAnalysis[]>([])
  const [crossAnalysisReport, setCrossAnalysisReport] = useState<string | null>(null)
  const [relatedQuestions, setRelatedQuestions] = useState<RelatedQuestion[]>([])
  const [relatedSearches, setRelatedSearches] = useState<RelatedSearch[]>([])
  const [currentJobId, setCurrentJobId] = useState<string | null>(null)

  const loadExistingJob = async (jobId: string) => {
    setIsLoading(true)
    setProgress(0)
    setStatusMessage('Loading saved analysis...')
    setSubmittedQuery('Loading analysis...')
    setAnalyses([])
    setCrossAnalysisReport(null)
    setRelatedQuestions([])
    setRelatedSearches([])

    try {
      console.log('[Frontend] Loading existing job:', jobId)
      const response = await apiFetch(`/api/jobs/${jobId}`)

      if (!response.ok) {
        throw new Error('Failed to load saved analysis')
      }

      const job = await response.json()

      if (job.status === 'completed' && job.results) {
        console.log('[Frontend] Loaded existing job successfully')
        setCurrentJobId(jobId)
        setAnalyses(job.results.analyses)
        setCrossAnalysisReport(job.results.crossAnalysisReport)

        // Set submitted query from job queries
        if (job.queries && job.queries.length > 0) {
          setSubmittedQuery(job.queries.join(', '))
        }

        // Set related questions and searches from the first analysis
        if (job.results.analyses.length > 0) {
          const firstAnalysis = job.results.analyses[0]
          setRelatedQuestions(firstAnalysis.serpResults.related_questions)
          setRelatedSearches(firstAnalysis.serpResults.related_searches)
        }

        setProgress(100)
        setStatusMessage('Analysis loaded!')
        setIsLoading(false)
      } else {
        throw new Error('Analysis is not ready yet')
      }
    } catch (error: any) {
      console.error('[Frontend] Load job error:', error)
      alert(`Error: ${error.message}`)
      setIsLoading(false)
    }
  }

  const handleSearch = async (queries: string[]) => {
    setIsLoading(true)
    setProgress(0)
    setStatusMessage('Creating job...')
    setSubmittedQuery(queries.join(', '))
    setAnalyses([])
    setCrossAnalysisReport(null)
    setRelatedQuestions([])
    setRelatedSearches([])

    try {
      // Step 1: Create job
      console.log('[Frontend] Submitting queries:', queries)
      const response = await apiFetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ queries }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to start analysis')
      }

      const { jobId } = await response.json()
      console.log('[Frontend] Job created:', jobId)
      setCurrentJobId(jobId)
      setStatusMessage('Job created, processing...')

      // Step 2: Poll for job status
      const pollInterval = 2000 // 2 seconds
      let pollCount = 0

      const poll = async () => {
        try {
          pollCount++
          console.log(`[Frontend] Polling job ${jobId} (attempt ${pollCount})`)

          const statusResponse = await apiFetch(`/api/jobs/${jobId}`)

          if (!statusResponse.ok) {
            throw new Error('Failed to fetch job status')
          }

          const job = await statusResponse.json()
          console.log('[Frontend] Job status:', {
            status: job.status,
            progress: job.progress,
            currentQuery: job.currentQuery,
            currentStep: job.currentStep,
          })

          // Update UI
          setProgress(job.progress || 0)

          if (job.currentQuery && job.currentStep) {
            setStatusMessage(`${job.currentStep} - "${job.currentQuery}"`)
          } else if (job.currentStep) {
            setStatusMessage(job.currentStep)
          } else if (job.currentQuery) {
            setStatusMessage(`Processing "${job.currentQuery}"`)
          }

          // Handle job completion
          if (job.status === 'completed' && job.results) {
            console.log('[Frontend] Job completed successfully')
            setAnalyses(job.results.analyses)
            setCrossAnalysisReport(job.results.crossAnalysisReport)

            // Set related questions and searches from the first analysis
            if (job.results.analyses.length > 0) {
              const firstAnalysis = job.results.analyses[0]
              setRelatedQuestions(firstAnalysis.serpResults.related_questions)
              setRelatedSearches(firstAnalysis.serpResults.related_searches)
            }

            setProgress(100)
            setStatusMessage('Analysis complete!')
            setIsLoading(false)
            return
          }

          // Handle job failure
          if (job.status === 'failed') {
            console.error('[Frontend] Job failed:', job.error)
            alert(`Error: ${job.error || 'Analysis failed'}`)
            setIsLoading(false)
            return
          }

          // Continue polling
          setTimeout(poll, pollInterval)
        } catch (error: any) {
          console.error('[Frontend] Polling error:', error)
          alert(`Error: ${error.message}`)
          setIsLoading(false)
        }
      }

      // Start polling
      setTimeout(poll, pollInterval)
    } catch (error: any) {
      console.error('[Frontend] Analysis error:', error)
      alert(`Error: ${error.message}`)
      setIsLoading(false)
    }
  }

  const handleDownload = () => {
    // Combine all reports into a single markdown document
    let fullReport = '# SEO Analysis Report\n\n'
    fullReport += `Generated on: ${new Date().toLocaleString()}\n\n`
    fullReport += '---\n\n'

    analyses.forEach((analysis, idx) => {
      fullReport += `## ${idx + 1}. ${analysis.keyword}\n\n`
      fullReport += `**Results:** ${analysis.serpResults.organic_results.length} organic results\n`
      fullReport += `**Pages Analyzed:** ${analysis.scrapedContent.length}\n`
      fullReport += `**Related Questions:** ${analysis.serpResults.related_questions.length}\n\n`
      fullReport += analysis.report || 'No report generated'
      fullReport += '\n\n---\n\n'
    })

    if (crossAnalysisReport) {
      fullReport += '## Cross-Query Analysis\n\n'
      fullReport += crossAnalysisReport
    }

    // Create a blob and download
    const blob = new Blob([fullReport], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `seo-analysis-${Date.now()}.md`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const showResults = analyses.length > 0

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">
      {/* Search Interface */}
      {!isLoading && !showResults && (
        <div className="min-h-screen">
          <SearchBar
            onSearch={handleSearch}
            onLoadJob={loadExistingJob}
            isLoading={isLoading}
          />
        </div>
      )}

      {/* Loading/Processing State */}
      {isLoading && submittedQuery && (
        <ProcessingView
          query={submittedQuery}
          statusMessage={statusMessage}
          progress={progress}
        />
      )}

      {/* Results Layout */}
      {showResults && !isLoading && (
        <div className="flex flex-col h-screen">
          <ResultsHeader
            onNewSearch={(query?: string, jobId?: string) => {
              if (jobId) {
                // Load existing job
                loadExistingJob(jobId)
              } else if (query) {
                // If a query is provided, run a new analysis
                const queries = query.split(',').map(q => q.trim()).filter(q => q)
                if (queries.length > 0) {
                  handleSearch(queries)
                }
              } else {
                // If no query (logo click), just clear results
                setAnalyses([])
                setCrossAnalysisReport(null)
                setRelatedQuestions([])
                setRelatedSearches([])
                setCurrentJobId(null)
                setSubmittedQuery('')
              }
            }}
          />
          <div className="flex flex-1 overflow-hidden">
            <Sidebar
              relatedQuestions={relatedQuestions}
              relatedSearches={relatedSearches}
            />
            <ReportDisplay
              analyses={analyses}
              crossAnalysisReport={crossAnalysisReport}
              onDownload={handleDownload}
              onTabChange={(index) => {
                // Update sidebar data based on selected tab
                const selectedAnalysis = analyses[index]
                if (selectedAnalysis) {
                  setRelatedQuestions(selectedAnalysis.serpResults.related_questions)
                  setRelatedSearches(selectedAnalysis.serpResults.related_searches)
                }
              }}
            />
            <ChatSidebar
              jobId={currentJobId}
            />
          </div>
        </div>
      )}
    </div>
  )
}
