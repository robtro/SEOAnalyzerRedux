'use client'

import { useState, KeyboardEvent, useEffect, useRef } from 'react'
import { apiFetch } from '@/lib/api'

interface RecentQuery {
  query: string
  jobId: string
  createdAt: number
}

interface ResultsHeaderProps {
  onNewSearch: (query?: string, jobId?: string) => void
}

export default function ResultsHeader({ onNewSearch }: ResultsHeaderProps) {
  const [input, setInput] = useState('')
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
    if (!input.trim()) return
    setShowDropdown(false)
    // Pass the query to trigger new search
    onNewSearch(input.trim())
  }

  const handleSelectQuery = (recentQuery: RecentQuery, loadExisting: boolean = false) => {
    setInput(recentQuery.query)
    setShowDropdown(false)

    if (loadExisting) {
      // Load existing job results
      onNewSearch(recentQuery.query, recentQuery.jobId)
    } else {
      // Run new analysis
      onNewSearch(recentQuery.query)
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
    <header className="sticky top-0 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 z-50">
      <div className="flex items-center gap-6 px-6 py-3">
        {/* Logo */}
        <button
          onClick={() => onNewSearch()}
          className="text-2xl font-semibold text-gray-700 dark:text-gray-200 hover:opacity-80 transition-opacity flex-shrink-0"
          style={{ fontFamily: 'Lexend, sans-serif', fontWeight: 600 }}
        >
          SEO Analyzer
        </button>

        {/* Search Bar */}
        <div className="flex-1 max-w-2xl relative" ref={dropdownRef}>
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

          {/* Autocomplete Dropdown */}
          {showDropdown && recentQueries.length > 0 && (
            <div className="absolute left-0 right-0 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-xl shadow-lg overflow-hidden z-50 mt-1">
              {recentQueries.map((query, index) => (
                <div
                  key={`${query.jobId}-${index}`}
                  className={`px-4 py-2 cursor-pointer transition-colors ${
                    index === selectedIndex
                      ? 'bg-gray-100 dark:bg-gray-700'
                      : 'hover:bg-gray-50 dark:hover:bg-gray-750'
                  }`}
                  onClick={() => handleSelectQuery(query, true)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 flex-1">
                      <svg className="w-3 h-3 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span className="text-xs text-gray-800 dark:text-gray-200" style={{ fontFamily: 'Lexend', fontWeight: 400 }}>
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
      </div>
    </header>
  )
}
