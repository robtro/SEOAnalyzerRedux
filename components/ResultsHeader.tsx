'use client'

import { useState, KeyboardEvent } from 'react'

interface ResultsHeaderProps {
  onNewSearch: (query?: string) => void
}

export default function ResultsHeader({ onNewSearch }: ResultsHeaderProps) {
  const [input, setInput] = useState('')

  const handleSearch = () => {
    if (!input.trim()) return
    // Pass the query to trigger new search
    onNewSearch(input.trim())
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleSearch()
    }
  }

  return (
    <header className="sticky top-0 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 z-50">
      <div className="flex items-center gap-6 px-6 py-3">
        {/* Logo */}
        <button
          onClick={onNewSearch}
          className="text-2xl font-semibold text-gray-700 dark:text-gray-200 hover:opacity-80 transition-opacity flex-shrink-0"
          style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 600 }}
        >
          SEO Analyzer
        </button>

        {/* Search Bar */}
        <div className="flex-1 max-w-2xl">
          <div className="flex items-center w-full bg-white dark:bg-gray-800 rounded-full border border-gray-300 dark:border-gray-600 px-4 py-2 hover:shadow-md transition-shadow">
            <svg
              className="w-4 h-4 text-gray-400 mr-3 flex-shrink-0"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search keywords to analyze"
              className="flex-1 text-sm outline-none bg-transparent dark:text-white"
              style={{ fontWeight: 400 }}
            />

            {input && (
              <button
                onClick={() => setInput('')}
                className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors"
              >
                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
