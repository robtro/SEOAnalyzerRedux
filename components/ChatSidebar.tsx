'use client'

export default function ChatSidebar() {
  return (
    <div className="w-80 bg-gray-50 dark:bg-gray-800 border-l border-gray-200 dark:border-gray-700 overflow-y-auto">
      <div className="p-6">
        <div className="bg-white dark:bg-gray-700 rounded-lg p-6 border border-gray-200 dark:border-gray-600">
          <h3 className="text-lg font-semibold mb-4 text-gray-900 dark:text-gray-100">
            AI Assistant
          </h3>

          <div className="mb-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                </svg>
              </div>
              <p className="text-sm text-gray-700 dark:text-gray-300" style={{ fontWeight: 200 }}>
                Ask me anything about your SEO analysis results
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <button className="w-full text-left px-4 py-3 bg-gray-50 dark:bg-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-500 transition-colors">
              <p className="text-sm text-gray-700 dark:text-gray-200" style={{ fontWeight: 200 }}>
                What are the key insights?
              </p>
            </button>
            <button className="w-full text-left px-4 py-3 bg-gray-50 dark:bg-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-500 transition-colors">
              <p className="text-sm text-gray-700 dark:text-gray-200" style={{ fontWeight: 200 }}>
                How can I improve my rankings?
              </p>
            </button>
            <button className="w-full text-left px-4 py-3 bg-gray-50 dark:bg-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-500 transition-colors">
              <p className="text-sm text-gray-700 dark:text-gray-200" style={{ fontWeight: 200 }}>
                Explain the competitive landscape
              </p>
            </button>
          </div>

          <div className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-600">
            <div className="relative">
              <input
                type="text"
                placeholder="Type your question..."
                className="w-full px-4 py-2 pr-10 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                style={{ fontWeight: 200 }}
              />
              <button className="absolute right-2 top-1/2 -translate-y-1/2 text-blue-500 hover:text-blue-600">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 p-4 bg-blue-50 dark:bg-gray-700 rounded-lg">
          <p className="text-xs text-gray-600 dark:text-gray-400" style={{ fontWeight: 200 }}>
            💡 This AI assistant can help clarify your analysis results, suggest improvements, and answer questions about your SEO strategy.
          </p>
        </div>
      </div>
    </div>
  )
}
