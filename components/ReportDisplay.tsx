'use client'

import { useState } from 'react'
import { Tab, Disclosure } from '@headlessui/react'
import { ChevronDownIcon, ChevronUpIcon } from '@heroicons/react/20/solid'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkHtml from 'remark-html'
import { remark } from 'remark'
import { QueryAnalysis } from '@/lib/types'
import URLCards from './URLCards'

interface ReportDisplayProps {
  analyses: QueryAnalysis[]
  crossAnalysisReport?: string | null
  onDownload: () => void
  onTabChange?: (analysisIndex: number) => void
}

// Parse markdown report into sections based on H1/H2 headings
function parseReportSections(markdown: string) {
  const lines = markdown.split('\n')
  const sections: { title: string; content: string; level: number }[] = []
  let currentSection: { title: string; content: string; level: number } | null = null

  for (const line of lines) {
    // Check for H1 heading
    if (line.startsWith('# ')) {
      if (currentSection) sections.push(currentSection)
      currentSection = {
        title: line.replace('# ', ''),
        content: '',
        level: 1,
      }
    }
    // Check for H2 heading
    else if (line.startsWith('## ')) {
      if (currentSection) sections.push(currentSection)
      currentSection = {
        title: line.replace('## ', ''),
        content: '',
        level: 2,
      }
    }
    // Add content to current section
    else if (currentSection) {
      currentSection.content += line + '\n'
    }
  }

  if (currentSection) sections.push(currentSection)
  return sections
}

// Parse per-page analysis from markdown content
function parsePerPageAnalysis(content: string) {
  const pages: Array<{
    rank: number
    url: string
    titleTag: string
    metaDescription: string
    intentType: string
    pageType: string
  }> = []

  const lines = content.split('\n')
  let currentPage: any = null

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()

    // Match **Rank X** | URL
    const rankMatch = line.match(/\*\*Rank (\d+)\*\*\s*\|\s*(.+)/)
    if (rankMatch) {
      if (currentPage) {
        pages.push(currentPage)
      }
      currentPage = {
        rank: parseInt(rankMatch[1]),
        url: rankMatch[2],
        titleTag: '',
        metaDescription: '',
        intentType: '',
        pageType: '',
      }
      continue
    }

    // Extract metadata fields
    if (currentPage) {
      const titleMatch = line.match(/- \*\*Title Tag\*\*:\s*(.+)/)
      const metaMatch = line.match(/- \*\*Meta Description\*\*:\s*(.+)/)
      const intentMatch = line.match(/- \*\*Intent Type\*\*:\s*(.+)/)
      const pageTypeMatch = line.match(/- \*\*Page Type\*\*:\s*(.+)/)

      if (titleMatch) currentPage.titleTag = titleMatch[1]
      if (metaMatch) currentPage.metaDescription = metaMatch[1]
      if (intentMatch) currentPage.intentType = intentMatch[1]
      if (pageTypeMatch) currentPage.pageType = pageTypeMatch[1]
    }
  }

  if (currentPage) {
    pages.push(currentPage)
  }

  return pages
}

export default function ReportDisplay({
  analyses,
  crossAnalysisReport,
  onDownload,
  onTabChange,
}: ReportDisplayProps) {
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({})
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copying' | 'success'>('idle')

  // Copy to clipboard for Google Docs
  const handleCopyForDocs = async () => {
    setCopyStatus('copying')

    try {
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

      // Convert markdown to HTML
      const htmlResult = await remark()
        .use(remarkGfm)
        .use(remarkHtml)
        .process(fullReport)

      const html = String(htmlResult)

      // Copy both formats to clipboard
      const clipboardItem = new ClipboardItem({
        'text/plain': new Blob([fullReport], { type: 'text/plain' }),
        'text/html': new Blob([html], { type: 'text/html' })
      })

      await navigator.clipboard.write([clipboardItem])

      setCopyStatus('success')
      setTimeout(() => setCopyStatus('idle'), 2000)
    } catch (error) {
      console.error('Failed to copy:', error)
      setCopyStatus('idle')
      alert('Failed to copy to clipboard')
    }
  }

  // Toggle expand/collapse all
  const toggleAll = (expanded: boolean) => {
    const newState: Record<string, boolean> = {}
    analyses.forEach((analysis, idx) => {
      const sections = parseReportSections(analysis.report || '')
      sections.forEach((section, sectionIdx) => {
        newState[`${idx}-${sectionIdx}`] = expanded
      })
    })
    if (crossAnalysisReport) {
      const sections = parseReportSections(crossAnalysisReport)
      sections.forEach((section, sectionIdx) => {
        newState[`cross-${sectionIdx}`] = expanded
      })
    }
    setExpandedSections(newState)
  }

  return (
    <div className="flex-1 bg-white dark:bg-gray-900 overflow-y-auto">
      <div className="max-w-4xl mx-auto px-8 py-8">
        {/* Header with Download and Expand/Collapse buttons */}
        <div className="flex justify-between items-center mb-6">
          <div className="flex gap-2">
            <button
              onClick={() => toggleAll(true)}
              className="text-sm px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors border border-gray-300 dark:border-gray-700"
              style={{ fontWeight: 400 }}
            >
              Expand All
            </button>
            <button
              onClick={() => toggleAll(false)}
              className="text-sm px-4 py-2 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors border border-gray-300 dark:border-gray-700"
              style={{ fontWeight: 400 }}
            >
              Collapse All
            </button>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleCopyForDocs}
              disabled={copyStatus === 'copying'}
              className="flex items-center gap-2 text-sm px-4 py-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors border border-blue-200 dark:border-blue-800 disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ fontWeight: 500 }}
            >
              {copyStatus === 'idle' && (
                <>
                  Copy Report
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M14 2H6C4.9 2 4 2.9 4 4V16C4 17.1 4.9 18 6 18H14C15.1 18 16 17.1 16 16V4C16 2.9 15.1 2 14 2Z" fill="#4285F4"/>
                    <path d="M14 2H6C4.9 2 4 2.9 4 4V16C4 17.1 4.9 18 6 18H14C15.1 18 16 17.1 16 16V4C16 2.9 15.1 2 14 2Z" stroke="#4285F4" strokeWidth="2"/>
                    <rect x="8" y="6" width="6" height="2" fill="white"/>
                    <rect x="8" y="10" width="6" height="2" fill="white"/>
                    <rect x="8" y="14" width="4" height="2" fill="white"/>
                  </svg>
                </>
              )}
              {copyStatus === 'copying' && 'Copying...'}
              {copyStatus === 'success' && '✓ Copied!'}
            </button>
            <button
              onClick={onDownload}
              className="text-sm px-4 py-2 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-gray-800 rounded-lg transition-colors border border-blue-200 dark:border-blue-800"
              style={{ fontWeight: 400 }}
            >
              Download Report
            </button>
          </div>
        </div>

        {/* Tabs for each query + cross analysis */}
        <Tab.Group onChange={(index) => {
          // Only call onTabChange for analysis tabs, not cross-analysis
          if (index < analyses.length && onTabChange) {
            onTabChange(index)
          }
        }}>
          <Tab.List className="flex gap-3 mb-6">
            {analyses.map((analysis, idx) => (
              <Tab
                key={idx}
                className="rounded-full px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 transition-colors focus:outline-none data-[selected]:bg-blue-600 data-[selected]:text-white data-[hover]:bg-gray-100 dark:data-[hover]:bg-gray-800 data-[selected]:data-[hover]:bg-blue-700 border border-gray-300 dark:border-gray-700 data-[selected]:border-blue-600"
                style={{ fontWeight: 500 }}
              >
                {analysis.keyword}
              </Tab>
            ))}
            {crossAnalysisReport && (
              <Tab
                className="rounded-full px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 transition-colors focus:outline-none data-[selected]:bg-blue-600 data-[selected]:text-white data-[hover]:bg-gray-100 dark:data-[hover]:bg-gray-800 data-[selected]:data-[hover]:bg-blue-700 border border-gray-300 dark:border-gray-700 data-[selected]:border-blue-600"
                style={{ fontWeight: 500 }}
              >
                Cross Analysis
              </Tab>
            )}
          </Tab.List>

          <Tab.Panels>
            {/* Individual Query Panels */}
            {analyses.map((analysis, idx) => (
              <Tab.Panel key={idx}>
                {/* Query Stats */}
                <div className="mb-6 pb-4 border-b border-gray-200 dark:border-gray-700">
                  <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-3" style={{ fontWeight: 600 }}>
                    {analysis.keyword}
                  </h2>
                  <div className="flex gap-4 text-xs text-gray-500 dark:text-gray-400" style={{ fontWeight: 400 }}>
                    <span>{analysis.serpResults.organic_results.length} results</span>
                    <span>•</span>
                    <span>{analysis.scrapedContent.length} pages analyzed</span>
                    <span>•</span>
                    <span>{analysis.serpResults.related_questions.length} questions</span>
                  </div>
                </div>

                {/* Per-Page Analysis - Always visible (no accordion) */}
                {(() => {
                  const perPageSection = parseReportSections(analysis.report || '').find(
                    (section) =>
                      section.title.toLowerCase().includes('per-page analysis') ||
                      section.title.toLowerCase().includes('per page analysis')
                  )
                  return perPageSection ? <URLCards pages={parsePerPageAnalysis(perPageSection.content)} /> : null
                })()}

                {/* Accordion Sections */}
                <div className="space-y-2">
                  {parseReportSections(analysis.report || '')
                    .filter((section, sectionIdx) => {
                      // Skip first section if it's just the report title (redundant with query name)
                      if (sectionIdx === 0 && section.title.toLowerCase().includes('serp report')) {
                        return false
                      }
                      // Skip Per-Page Analysis (rendered above)
                      if (
                        section.title.toLowerCase().includes('per-page analysis') ||
                        section.title.toLowerCase().includes('per page analysis')
                      ) {
                        return false
                      }
                      return true
                    })
                    .map((section, sectionIdx) => {
                      const sectionKey = `${idx}-${sectionIdx}`
                      const isOpen = expandedSections[sectionKey] ?? false

                      return (
                        <Disclosure key={`${sectionIdx}-${isOpen}`} defaultOpen={isOpen}>
                          {({ open }) => (
                            <div className="border border-gray-200 dark:border-gray-700 rounded-lg">
                              <Disclosure.Button
                                onClick={() => {
                                  setExpandedSections((prev) => ({
                                    ...prev,
                                    [sectionKey]: !prev[sectionKey],
                                  }))
                                }}
                                className="flex w-full justify-between items-center px-4 py-3 text-left text-sm font-medium text-gray-900 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg transition-colors"
                              >
                                <span className={section.level === 1 ? 'text-lg font-semibold' : 'text-base'}>
                                  {section.title}
                                </span>
                                {open ? (
                                  <ChevronUpIcon className="h-5 w-5 text-gray-500" />
                                ) : (
                                  <ChevronDownIcon className="h-5 w-5 text-gray-500" />
                                )}
                              </Disclosure.Button>
                              <Disclosure.Panel className="px-4 pb-4 pt-2 text-sm text-gray-700 dark:text-gray-300">
                                <div className="prose prose-sm dark:prose-invert max-w-none report-content">
                                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {section.content}
                                  </ReactMarkdown>
                                </div>
                              </Disclosure.Panel>
                            </div>
                          )}
                        </Disclosure>
                      )
                    })}
                </div>
              </Tab.Panel>
            ))}

            {/* Cross Analysis Panel */}
            {crossAnalysisReport && (
              <Tab.Panel>
                <div className="mb-6 pb-4 border-b border-gray-200 dark:border-gray-700">
                  <h2 className="text-2xl font-semibold text-gray-900 dark:text-gray-100 mb-2" style={{ fontWeight: 600 }}>
                    Cross-Query Analysis
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-gray-400" style={{ fontWeight: 400 }}>
                    Insights across all {analyses.length} keywords
                  </p>
                </div>

                {/* Accordion Sections */}
                <div className="space-y-2">
                  {parseReportSections(crossAnalysisReport)
                    .filter((section, sectionIdx) => {
                      // Skip first section if it's just the report title (redundant)
                      if (sectionIdx === 0 && (
                        section.title.toLowerCase().includes('cross-query') ||
                        section.title.toLowerCase().includes('cross query')
                      )) {
                        return false
                      }
                      return true
                    })
                    .map((section, sectionIdx) => {
                      const sectionKey = `cross-${sectionIdx}`
                      const isOpen = expandedSections[sectionKey] ?? false

                      return (
                        <Disclosure key={`${sectionIdx}-${isOpen}`} defaultOpen={isOpen}>
                          {({ open }) => (
                            <div className="border border-gray-200 dark:border-gray-700 rounded-lg">
                              <Disclosure.Button
                                onClick={() => {
                                  setExpandedSections((prev) => ({
                                    ...prev,
                                    [sectionKey]: !prev[sectionKey],
                                  }))
                                }}
                                className="flex w-full justify-between items-center px-4 py-3 text-left text-sm font-medium text-gray-900 dark:text-gray-100 hover:bg-gray-50 dark:hover:bg-gray-800 rounded-lg transition-colors"
                              >
                                <span className={section.level === 1 ? 'text-lg font-semibold' : 'text-base'}>
                                  {section.title}
                                </span>
                                {open ? (
                                  <ChevronUpIcon className="h-5 w-5 text-gray-500" />
                                ) : (
                                  <ChevronDownIcon className="h-5 w-5 text-gray-500" />
                                )}
                              </Disclosure.Button>
                              <Disclosure.Panel className="px-4 pb-4 pt-2 text-sm text-gray-700 dark:text-gray-300">
                                <div className="prose prose-sm dark:prose-invert max-w-none report-content">
                                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                    {section.content}
                                  </ReactMarkdown>
                                </div>
                              </Disclosure.Panel>
                            </div>
                          )}
                        </Disclosure>
                      )
                    })}
                </div>
              </Tab.Panel>
            )}
          </Tab.Panels>
        </Tab.Group>
      </div>
    </div>
  )
}
