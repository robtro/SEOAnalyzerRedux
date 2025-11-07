'use client'

import { RelatedQuestion, RelatedSearch } from '@/lib/types'

interface SidebarProps {
  relatedQuestions: RelatedQuestion[]
  relatedSearches: RelatedSearch[]
}

export default function Sidebar({ relatedQuestions, relatedSearches }: SidebarProps) {
  return (
    <div className="w-80 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 overflow-y-auto">
      <div className="px-6 py-8">
        {/* Related Searches */}
        {relatedSearches.length > 0 && (
          <div className="mb-8">
            <h3 className="text-base font-semibold mb-4 text-gray-900 dark:text-gray-100" style={{ fontWeight: 600 }}>
              Related Searches
            </h3>
            <div className="space-y-2">
              {relatedSearches.map((search, idx) => (
                <div
                  key={idx}
                  className="text-sm text-blue-600 dark:text-blue-400 hover:underline cursor-pointer bg-gray-50 dark:bg-gray-800 px-3 py-2 rounded-lg"
                  style={{ fontWeight: 400 }}
                >
                  {search.query}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Related Questions */}
        {relatedQuestions.length > 0 && (
          <div>
            <h3 className="text-base font-semibold mb-4 text-gray-900 dark:text-gray-100" style={{ fontWeight: 600 }}>
              People Also Ask
            </h3>
            <div className="space-y-3">
              {relatedQuestions.map((question, idx) => (
                <details
                  key={idx}
                  className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3 cursor-pointer border border-gray-200 dark:border-gray-700"
                >
                  <summary className="text-sm text-gray-900 dark:text-gray-100 hover:text-blue-600 dark:hover:text-blue-400" style={{ fontWeight: 400 }}>
                    {question.question}
                  </summary>
                  <p className="mt-2 text-xs text-gray-600 dark:text-gray-400 leading-relaxed" style={{ fontWeight: 400 }}>
                    {question.snippet}
                  </p>
                </details>
              ))}
            </div>
          </div>
        )}

        {relatedSearches.length === 0 && relatedQuestions.length === 0 && (
          <p className="text-gray-500 dark:text-gray-400 text-sm" style={{ fontWeight: 400 }}>
            No related searches or questions available
          </p>
        )}
      </div>
    </div>
  )
}
