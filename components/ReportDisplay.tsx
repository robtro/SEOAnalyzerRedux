'use client'

import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { QueryAnalysis } from '@/lib/types'

interface ReportDisplayProps {
  analyses: QueryAnalysis[]
  crossAnalysisReport?: string | null
  onDownload: () => void
}

export default function ReportDisplay({
  analyses,
  crossAnalysisReport,
  onDownload,
}: ReportDisplayProps) {
  return (
    <div className="flex-1 bg-white dark:bg-gray-900 overflow-y-auto">
      <div className="max-w-3xl px-12 py-8">
        {/* Download button in top right */}
        <div className="flex justify-end mb-6">
          <button
            onClick={onDownload}
            className="text-sm px-4 py-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-gray-800 rounded-lg transition-colors border border-blue-200 dark:border-blue-800"
            style={{ fontWeight: 200 }}
          >
            Download Report
          </button>
        </div>

        {/* Individual Query Reports */}
        {analyses.map((analysis, idx) => (
          <div key={idx} className="mb-12">
            <div className="mb-6">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-3" style={{ fontWeight: 600 }}>
                {analysis.keyword}
              </h2>
              <div className="flex gap-4 text-xs text-gray-500 dark:text-gray-400" style={{ fontWeight: 200 }}>
                <span>
                  {analysis.serpResults.organic_results.length} results
                </span>
                <span>•</span>
                <span>
                  {analysis.scrapedContent.length} pages analyzed
                </span>
                <span>•</span>
                <span>
                  {analysis.serpResults.related_questions.length} questions
                </span>
              </div>
            </div>

            {/* Markdown Report with custom styling */}
            <div className="prose prose-sm dark:prose-invert max-w-none report-content">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {analysis.report || 'No report generated'}
              </ReactMarkdown>
            </div>

            {idx < analyses.length - 1 && (
              <hr className="my-10 border-gray-200 dark:border-gray-700" />
            )}
          </div>
        ))}

        {/* Cross-Query Analysis */}
        {crossAnalysisReport && (
          <div className="mt-12 pt-10 border-t-2 border-gray-200 dark:border-gray-700">
            <div className="mb-6">
              <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-2" style={{ fontWeight: 600 }}>
                Cross-Query Analysis
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400" style={{ fontWeight: 200 }}>
                Insights across all {analyses.length} keywords
              </p>
            </div>

            <div className="prose prose-sm dark:prose-invert max-w-none report-content">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {crossAnalysisReport}
              </ReactMarkdown>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
