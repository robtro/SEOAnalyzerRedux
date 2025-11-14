'use client'

import { useState, KeyboardEvent, useEffect, useRef } from 'react'
import { apiFetch } from '@/lib/api'

interface RecentQuery {
  query: string
  jobId: string
  createdAt: number
}

interface SearchBarProps {
  onSearch: (queries: string[]) => void
  onLoadJob?: (jobId: string) => void
  isLoading: boolean
}

export default function SearchBar({ onSearch, onLoadJob, isLoading }: SearchBarProps) {
  const [input, setInput] = useState('')
  const [isFocused, setIsFocused] = useState(false)
  const [recentQueries, setRecentQueries] = useState<RecentQuery[]>([])
  const [showDropdown, setShowDropdown] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Fetch recent queries when input changes
  useEffect(() => {
    if (input.trim().length > 0) {
      fetchRecentQueries(input.trim())
    } else {
      setRecentQueries([])
      setShowDropdown(false)
    }
  }, [input])

  const fetchRecentQueries = async (search: string) => {
    try {
      const response = await apiFetch(`/api/jobs/recent-queries?search=${encodeURIComponent(search)}&limit=5`)
      if (response.ok) {
        const data = await response.json()
        setRecentQueries(data.queries)
        setShowDropdown(data.queries.length > 0)
        setSelectedIndex(-1)
      }
    } catch (error) {
      console.error('Failed to fetch recent queries:', error)
    }
  }

  const handleSearch = () => {
    if (!input.trim() || isLoading) return

    // Split by comma to support multiple queries
    const queries = input
      .split(',')
      .map(q => q.trim())
      .filter(q => q.length > 0)

    if (queries.length > 0) {
      setShowDropdown(false)
      onSearch(queries)
    }
  }

  const handleSelectQuery = (recentQuery: RecentQuery, loadExisting: boolean = false) => {
    setInput(recentQuery.query)
    setShowDropdown(false)

    if (loadExisting && onLoadJob) {
      // Load existing job results
      onLoadJob(recentQuery.jobId)
    } else {
      // Run new analysis
      onSearch([recentQuery.query])
    }
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()

      // If a suggestion is selected, use it
      if (selectedIndex >= 0 && selectedIndex < recentQueries.length) {
        handleSelectQuery(recentQueries[selectedIndex], true)
      } else {
        handleSearch()
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex(prev =>
        prev < recentQueries.length - 1 ? prev + 1 : prev
      )
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex(prev => prev > -1 ? prev - 1 : -1)
    } else if (e.key === 'Escape') {
      setShowDropdown(false)
      setSelectedIndex(-1)
    }
  }

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const formatTimeAgo = (timestamp: number) => {
    const seconds = Math.floor((Date.now() - timestamp) / 1000)
    if (seconds < 60) return 'just now'
    const minutes = Math.floor(seconds / 60)
    if (minutes < 60) return `${minutes}m ago`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `${hours}h ago`
    const days = Math.floor(hours / 24)
    return `${days}d ago`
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
      <div className="mb-8 relative" ref={dropdownRef}>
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
            style={{ fontWeight: 400 }}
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

        {/* Autocomplete Dropdown */}
        {showDropdown && recentQueries.length > 0 && (
          <div
            className="absolute left-0 right-0 mx-auto bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-2xl shadow-lg overflow-hidden z-50 mt-2"
            style={{ maxWidth: '584px' }}
          >
            {recentQueries.map((query, index) => (
              <div
                key={`${query.jobId}-${index}`}
                className={`px-5 py-3 cursor-pointer transition-colors ${
                  index === selectedIndex
                    ? 'bg-gray-100 dark:bg-gray-700'
                    : 'hover:bg-gray-50 dark:hover:bg-gray-750'
                }`}
                onClick={() => handleSelectQuery(query, true)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 flex-1">
                    <svg className="w-4 h-4 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="text-sm text-gray-800 dark:text-gray-200" style={{ fontFamily: 'Lexend', fontWeight: 400 }}>
                      {query.query}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400" style={{ fontFamily: 'Lexend', fontWeight: 400 }}>
                      {formatTimeAgo(query.createdAt)}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleSelectQuery(query, false)
                      }}
                      className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
                      style={{ fontFamily: 'Lexend', fontWeight: 400 }}
                    >
                      Re-run
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Buttons - Google-style */}
      <div className="flex justify-center gap-3 mb-8">
        <button
          onClick={handleSearch}
          disabled={isLoading || !input.trim()}
          className="bg-gray-50 dark:bg-gray-800 text-sm text-gray-700 dark:text-gray-300 px-6 py-3 rounded hover:shadow-md hover:ring-1 hover:ring-gray-200 dark:hover:ring-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-150"
          style={{ fontWeight: 400 }}
        >
          {isLoading ? 'Analyzing...' : 'SEO Analysis'}
        </button>
      </div>

      {/* Tip text */}
      <div className="text-center">
        <p className="text-sm text-gray-500 dark:text-gray-400" style={{ fontWeight: 400 }}>
          Tip: Separate multiple keywords with commas for cross-query analysis
        </p>
      </div>
    </div>
  )
}
