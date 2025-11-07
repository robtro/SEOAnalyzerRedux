'use client'

import { useState, KeyboardEvent } from 'react'

interface SearchBarProps {
  onSearch: (queries: string[]) => void
  isLoading: boolean
}

export default function SearchBar({ onSearch, isLoading }: SearchBarProps) {
  const [input, setInput] = useState('')
  const [isFocused, setIsFocused] = useState(false)

  const handleSearch = () => {
    if (!input.trim() || isLoading) return

    // Split by comma to support multiple queries
    const queries = input
      .split(',')
      .map(q => q.trim())
      .filter(q => q.length > 0)

    if (queries.length > 0) {
      onSearch(queries)
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleSearch()
    }
  }

  return (
    <div className="w-full max-w-2xl mx-auto px-4">
      {/* Logo - Single color with Lexend Semibold */}
      <div className="mb-8 text-center pt-24">
        <h1 className="text-7xl font-semibold mb-6 select-none text-gray-700 dark:text-gray-200" style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 600 }}>
          SEO Analyzer
        </h1>
      </div>

      {/* Search Bar - Google-style */}
      <div className="mb-8">
        <div
          className={`flex items-center w-full bg-white dark:bg-gray-800 rounded-full border border-gray-300 dark:border-gray-600 px-5 py-4 transition-all duration-200 ${
            isFocused
              ? 'shadow-lg border-transparent'
              : 'hover:shadow-md'
          }`}
          style={{ maxWidth: '584px', margin: '0 auto' }}
        >
          {/* Search Icon */}
          <svg
            className="w-5 h-5 text-gray-400 mr-3 flex-shrink-0"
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

          {/* Input */}
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder="Search keywords to analyze"
            disabled={isLoading}
            className="flex-1 text-base outline-none bg-transparent dark:text-white disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ fontWeight: 200 }}
          />

          {/* Clear Button */}
          {input && !isLoading && (
            <button
              onClick={() => setInput('')}
              className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors mr-2"
            >
              <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Buttons - Google-style */}
      <div className="flex justify-center gap-3 mb-8">
        <button
          onClick={handleSearch}
          disabled={isLoading || !input.trim()}
          className="bg-gray-50 dark:bg-gray-800 text-sm text-gray-700 dark:text-gray-300 px-6 py-3 rounded hover:shadow-md hover:ring-1 hover:ring-gray-200 dark:hover:ring-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-150"
          style={{ fontWeight: 200 }}
        >
          {isLoading ? 'Analyzing...' : 'SEO Analysis'}
        </button>
      </div>

      {/* Tip text */}
      <div className="text-center">
        <p className="text-sm text-gray-500 dark:text-gray-400" style={{ fontWeight: 200 }}>
          Tip: Separate multiple keywords with commas for cross-query analysis
        </p>
      </div>
    </div>
  )
}
