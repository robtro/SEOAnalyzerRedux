'use client'

import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'

interface ProcessingViewProps {
  query: string
  statusMessage: string
  progress: number
}

export default function ProcessingView({ query, statusMessage, progress }: ProcessingViewProps) {
  const [displayedMessage, setDisplayedMessage] = useState(statusMessage)
  const [rotatingMessages, setRotatingMessages] = useState<string[]>([])
  const [messageIndex, setMessageIndex] = useState(0)

  // Dynamic thinking messages (shown when backend doesn't provide specific status)
  const thinkingMessages = [
    'Initializing analysis...',
    'Searching the web...',
    'Analyzing top results...',
    'Gathering insights...',
    'Processing data...',
    'Almost there...',
  ]

  useEffect(() => {
    // If we have a real status message from backend, use it
    if (statusMessage && statusMessage !== 'Creating job...' && statusMessage !== 'Job created, processing...') {
      setDisplayedMessage(statusMessage)
      return
    }

    // Otherwise, cycle through thinking messages
    const interval = setInterval(() => {
      setMessageIndex((prev) => (prev + 1) % thinkingMessages.length)
    }, 2000) // Change message every 2 seconds

    return () => clearInterval(interval)
  }, [statusMessage])

  useEffect(() => {
    if (!statusMessage || statusMessage === 'Creating job...' || statusMessage === 'Job created, processing...') {
      setDisplayedMessage(thinkingMessages[messageIndex])
    }
  }, [messageIndex])

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4">
      {/* Query - Animated larger */}
      <div className="opacity-0 animate-fade-up mb-8">
        <h1 className="text-3xl md:text-4xl font-semibold text-gray-900 dark:text-white text-center">
          {query}
        </h1>
      </div>

      {/* Status with spinner */}
      <div className="opacity-0 animate-fade-up" style={{ animationDelay: '200ms' }}>
        <div className="flex items-center gap-3 text-gray-600 dark:text-gray-400">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span className="text-base">{displayedMessage}</span>
        </div>
      </div>

      {/* Optional progress indicator */}
      {progress > 0 && progress < 100 && (
        <div className="mt-6 w-64 opacity-0 animate-fade-up" style={{ animationDelay: '400ms' }}>
          <div className="h-1 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-500 transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}
    </div>
  )
}
