'use client'

import { useState, useRef, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import { apiFetch } from '@/lib/api'

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

interface ChatSidebarProps {
  jobId: string | null
}

export default function ChatSidebar({ jobId }: ChatSidebarProps) {
  const [message, setMessage] = useState('')
  const [conversationHistory, setConversationHistory] = useState<ChatMessage[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [threadId, setThreadId] = useState<string | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const presetQuestions = [
    "What are the main content themes across top results?",
    "How can I improve my content strategy?",
    "What keywords are competitors targeting?",
    "Summarize the key insights from this analysis"
  ]

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [conversationHistory])

  const handleSendMessage = async (messageToSend?: string) => {
    const textToSend = messageToSend || message.trim()
    if (!textToSend || isLoading || !jobId) return

    // Add user message to conversation
    const userMessage: ChatMessage = { role: 'user', content: textToSend }
    setConversationHistory(prev => [...prev, userMessage])
    setMessage('')
    setIsLoading(true)

    try {
      const response = await apiFetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          jobId,
          threadId, // Pass existing threadId for conversation continuity
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to get response')
      }

      const data = await response.json()

      // Store threadId for future messages
      if (data.threadId && !threadId) {
        setThreadId(data.threadId)
      }

      // Add assistant response to conversation
      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: data.response,
      }
      setConversationHistory(prev => [...prev, assistantMessage])
    } catch (error) {
      console.error('Chat error:', error)
      const errorMessage: ChatMessage = {
        role: 'assistant',
        content: 'Sorry, I encountered an error. Please try again.',
      }
      setConversationHistory(prev => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }

  const handlePresetClick = (question: string) => {
    handleSendMessage(question)
  }

  // Show message if no job available
  if (!jobId) {
    return (
      <div className="w-96 bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-gray-700 flex flex-col h-full items-center justify-center p-6">
        <p className="text-sm text-gray-500 dark:text-gray-400 text-center" style={{ fontFamily: 'Lexend', fontWeight: 400 }}>
          Run an analysis to start chatting with Lucky
        </p>
      </div>
    )
  }

  return (
    <div className="w-96 bg-white dark:bg-gray-900 border-l border-gray-200 dark:border-gray-700 flex flex-col h-full">
      {/* Header */}
      <div className="p-6 pb-4 border-b border-gray-200 dark:border-gray-700">
        <div className="flex items-center gap-3">
          {/* Lucky Icon */}
          <img
            src="/lucky.png"
            alt="Lucky"
            className="w-12 h-12 flex-shrink-0"
          />
          <h2 className="text-xl text-gray-900 dark:text-gray-100" style={{ fontFamily: 'Lexend', fontWeight: 600 }}>
            Chat with Lucky
          </h2>
        </div>
      </div>

      {/* Main Content Area - Preset Questions or Chat History */}
      <div className="flex-1 overflow-y-auto p-6">
        {conversationHistory.length === 0 ? (
          // Show preset questions when no conversation
          <>
            <div className="space-y-3">
              {presetQuestions.map((question, idx) => (
                <button
                  key={idx}
                  onClick={() => handlePresetClick(question)}
                  disabled={isLoading}
                  className="w-full text-left px-5 py-4 bg-gray-100 dark:bg-gray-800 rounded-2xl hover:bg-gray-200 dark:hover:bg-gray-750 transition-colors border border-gray-200 dark:border-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <p className="text-sm text-gray-800 dark:text-gray-200" style={{ fontFamily: 'Lexend', fontWeight: 400 }}>
                    {question}
                  </p>
                </button>
              ))}
            </div>

            <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700">
              <p className="text-xs text-gray-500 dark:text-gray-400" style={{ fontFamily: 'Lexend', fontWeight: 400 }}>
                Ask Lucky about your analysis results, content strategy, or competitive insights
              </p>
            </div>
          </>
        ) : (
          // Show conversation history
          <div className="space-y-4">
            {conversationHistory.map((msg, idx) => (
              <div
                key={idx}
                className={`${
                  msg.role === 'user'
                    ? 'ml-8 bg-blue-50 dark:bg-blue-900/20'
                    : 'mr-8 bg-gray-50 dark:bg-gray-800'
                } rounded-2xl px-4 py-3`}
              >
                <div className="text-xs font-semibold mb-1 text-gray-500 dark:text-gray-400" style={{ fontFamily: 'Lexend', fontWeight: 600 }}>
                  {msg.role === 'user' ? 'You' : 'Lucky'}
                </div>
                <div className="text-sm text-gray-800 dark:text-gray-200 prose prose-sm dark:prose-invert max-w-none" style={{ fontFamily: 'Lexend', fontWeight: 400 }}>
                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="mr-8 bg-gray-50 dark:bg-gray-800 rounded-2xl px-4 py-3">
                <div className="text-xs font-semibold mb-1 text-gray-500 dark:text-gray-400" style={{ fontFamily: 'Lexend', fontWeight: 600 }}>
                  Lucky
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input Area at Bottom */}
      <div className="p-6 pt-4 border-t border-gray-200 dark:border-gray-700">
        <div className="relative">
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleSendMessage()
              }
            }}
            placeholder="Enter a prompt here"
            rows={3}
            disabled={isLoading}
            className="w-full px-4 py-3 pr-12 text-sm rounded-2xl border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ fontFamily: 'Lexend', fontWeight: 400 }}
          />
          <button
            onClick={() => handleSendMessage()}
            disabled={!message.trim() || isLoading}
            className="absolute right-3 bottom-3 w-8 h-8 flex items-center justify-center rounded-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <svg className="w-4 h-4 text-gray-700 dark:text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}
