'use client'

import { useState } from 'react'
import SearchBar from '@/components/SearchBar'
import LoadingAnimation from '@/components/LoadingAnimation'
import Sidebar from '@/components/Sidebar'
import ReportDisplay from '@/components/ReportDisplay'
import ResultsHeader from '@/components/ResultsHeader'
import ChatSidebar from '@/components/ChatSidebar'
import { QueryAnalysis, ProgressEvent, RelatedQuestion, RelatedSearch } from '@/lib/types'

export default function Home() {
  const [isLoading, setIsLoading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [statusMessage, setStatusMessage] = useState('')
  const [analyses, setAnalyses] = useState<QueryAnalysis[]>([])
  const [crossAnalysisReport, setCrossAnalysisReport] = useState<string | null>(null)
  const [relatedQuestions, setRelatedQuestions] = useState<RelatedQuestion[]>([])
  const [relatedSearches, setRelatedSearches] = useState<RelatedSearch[]>([])

  const handleSearch = async (queries: string[]) => {
    setIsLoading(true)
    setProgress(0)
    setStatusMessage('Initializing analysis...')
    setAnalyses([])
    setCrossAnalysisReport(null)
    setRelatedQuestions([])
    setRelatedSearches([])

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ queries }),
      })

      if (!response.ok) {
        throw new Error('Failed to start analysis')
      }

      const reader = response.body?.getReader()
      const decoder = new TextDecoder()

      if (!reader) {
        throw new Error('No response body')
      }

      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()

        if (done) break

        const chunk = decoder.decode(value, { stream: true })
        buffer += chunk

        // Process complete SSE messages (ending with \n\n)
        const messages = buffer.split('\n\n')
        // Keep the last incomplete message in the buffer
        buffer = messages.pop() || ''

        for (const message of messages) {
          const lines = message.split('\n')

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const event: ProgressEvent = JSON.parse(line.slice(6))

                setStatusMessage(event.message)

                if (event.progress !== undefined) {
                  setProgress(event.progress)
                }

                if (event.status === 'complete' && event.data) {
                  setAnalyses(event.data.analyses)
                  setCrossAnalysisReport(event.data.crossAnalysisReport)

                  // Set related questions and searches from the first analysis
                  if (event.data.analyses.length > 0) {
                    const firstAnalysis = event.data.analyses[0]
                    setRelatedQuestions(firstAnalysis.serpResults.related_questions)
                    setRelatedSearches(firstAnalysis.serpResults.related_searches)
                  }
                }

                if (event.status === 'error') {
                  alert(`Error: ${event.message}`)
                  setIsLoading(false)
                  return
                }
              } catch (e) {
                console.error('Failed to parse SSE event:', e, 'Line:', line)
              }
            }
          }
        }
      }
    } catch (error: any) {
      console.error('Analysis error:', error)
      alert(`Error: ${error.message}`)
    } finally {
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
          <SearchBar onSearch={handleSearch} isLoading={isLoading} />
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="flex items-center justify-center min-h-screen">
          <LoadingAnimation message={statusMessage} progress={progress} />
        </div>
      )}

      {/* Results Layout */}
      {showResults && !isLoading && (
        <div className="flex flex-col h-screen">
          <ResultsHeader
            onNewSearch={() => {
              setAnalyses([])
              setCrossAnalysisReport(null)
              setRelatedQuestions([])
              setRelatedSearches([])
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
            />
            <ChatSidebar />
          </div>
        </div>
      )}
    </div>
  )
}
