'use client'

interface LoadingAnimationProps {
  message: string
  progress?: number
}

export default function LoadingAnimation({ message, progress }: LoadingAnimationProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12">
      {/* Animated spinner */}
      <div className="relative w-24 h-24 mb-6">
        <div className="absolute inset-0 border-4 border-gray-200 dark:border-gray-700 rounded-full"></div>
        <div className="absolute inset-0 border-4 border-blue-500 rounded-full border-t-transparent animate-spin"></div>
      </div>

      {/* Message */}
      <p className="text-lg text-gray-700 dark:text-gray-300 mb-4 text-center max-w-md">
        {message}
      </p>

      {/* Progress bar */}
      {typeof progress === 'number' && (
        <div className="w-full max-w-md">
          <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-500 transition-all duration-500 ease-out"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 text-center mt-2">
            {progress}% complete
          </p>
        </div>
      )}
    </div>
  )
}
