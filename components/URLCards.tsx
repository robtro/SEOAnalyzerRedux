'use client'

import { useState } from 'react'
import { GlobeAltIcon } from '@heroicons/react/24/outline'

interface PageAnalysis {
  rank: number
  url: string
  titleTag: string
  metaDescription: string
  intentType: string
  pageType: string
}

interface URLCardsProps {
  pages: PageAnalysis[]
}

export default function URLCards({ pages }: URLCardsProps) {
  const [hoveredCard, setHoveredCard] = useState<number | null>(null)

  const getDomain = (url: string) => {
    try {
      return new URL(url).hostname.replace('www.', '')
    } catch {
      return url
    }
  }

  const getIntentColor = (intentType: string) => {
    const intent = intentType.toLowerCase()
    if (intent.includes('commercial')) {
      return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400'
    }
    if (intent.includes('informational')) {
      return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'
    }
    if (intent.includes('transactional')) {
      return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
    }
    if (intent.includes('navigational')) {
      return 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
    }
    return 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
  }

  const getPageTypeColor = (pageType: string) => {
    const type = pageType.toLowerCase()
    if (type.includes('product')) {
      return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
    }
    if (type.includes('blog') || type.includes('article')) {
      return 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400'
    }
    if (type.includes('review') || type.includes('guide')) {
      return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
    }
    if (type.includes('category') || type.includes('listing')) {
      return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400'
    }
    if (type.includes('homepage') || type.includes('landing')) {
      return 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'
    }
    return 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
  }

  return (
    <div className="my-6">
      <div className="flex items-center gap-2 mb-3">
        <GlobeAltIcon className="h-4 w-4 text-gray-900 dark:text-white" />
        <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300">
          Top Ranking URLs ({pages.length})
        </h3>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
        {pages.slice(0, 10).map((page) => (
          <div
            key={page.rank}
            className="relative"
            onMouseEnter={() => setHoveredCard(page.rank)}
            onMouseLeave={() => setHoveredCard(null)}
          >
            {/* Card */}
            <a
              href={page.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group block relative overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-md transition-all duration-200 h-28"
            >
              {/* Content */}
              <div className="relative p-3 flex flex-col justify-between h-full bg-white dark:bg-gray-800">
                {/* Rank badge */}
                <div className="absolute top-2 right-2">
                  <span className="inline-flex items-center justify-center w-6 h-6 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-100 dark:bg-blue-900/30 rounded-full">
                    #{page.rank}
                  </span>
                </div>

                {/* Domain */}
                <div className="flex items-center gap-1.5 pr-8">
                  <img
                    src={`https://www.google.com/s2/favicons?domain=${getDomain(page.url)}&sz=32`}
                    alt=""
                    className="h-3 w-3 flex-shrink-0"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none'
                      e.currentTarget.nextElementSibling?.classList.remove('hidden')
                    }}
                  />
                  <GlobeAltIcon className="h-3 w-3 text-gray-400 flex-shrink-0 hidden" />
                  <p className="text-[10px] text-gray-600 dark:text-gray-300 truncate font-medium">
                    {getDomain(page.url)}
                  </p>
                </div>

                {/* Title */}
                <h4 className="font-medium text-xs text-gray-900 dark:text-white line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-blue-400 leading-tight mt-2">
                  {page.titleTag}
                </h4>

                {/* Page Type Badge */}
                <div className="mt-auto">
                  <span className={`inline-block text-[9px] px-2 py-0.5 rounded-full truncate max-w-full ${getPageTypeColor(page.pageType)}`}>
                    {page.pageType}
                  </span>
                </div>
              </div>
            </a>

            {/* Hover Tooltip */}
            {hoveredCard === page.rank && (
              <div className={`absolute z-50 top-full mt-2 w-80 p-4 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 animate-fade-up ${
                // Position tooltip on right for last column in each grid layout
                page.rank % 2 === 0 ? 'right-0 sm:left-0' : 'left-0'
              } ${
                page.rank % 3 === 0 ? 'sm:right-0 sm:left-auto md:left-0 md:right-auto' : ''
              } ${
                page.rank % 5 === 0 ? 'md:right-0 md:left-auto' : ''
              }`}>
                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">
                        Rank #{page.rank}
                      </span>
                      <span className={`text-[10px] px-2 py-0.5 rounded-full ${getIntentColor(page.intentType)}`}>
                        {page.intentType}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600 dark:text-gray-400 truncate">
                      {page.url}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Title Tag
                    </p>
                    <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2">
                      {page.titleTag}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Meta Description
                    </p>
                    <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-3">
                      {page.metaDescription}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-gray-200 dark:border-gray-700">
                    <span className={`text-[10px] px-2 py-1 rounded ${getPageTypeColor(page.pageType)}`}>
                      {page.pageType}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
