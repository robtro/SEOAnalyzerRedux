/**
 * API utility functions
 * Handles basePath for API calls
 */

// Get the basePath from Next.js config
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '/seo-analyzer';

/**
 * Get the full API URL with basePath
 * @param path - API path (e.g., '/api/analyze')
 * @returns Full URL with basePath (e.g., '/seo-analyzer/api/analyze')
 */
export function getApiUrl(path: string): string {
  // Remove leading slash from path if present
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;

  // Return basePath + path
  return `${basePath}/${cleanPath}`;
}

/**
 * Wrapper around fetch that automatically adds basePath to API calls
 * @param path - API path (e.g., '/api/analyze')
 * @param options - Fetch options
 * @returns Fetch response
 */
export async function apiFetch(path: string, options?: RequestInit): Promise<Response> {
  const url = getApiUrl(path);
  return fetch(url, options);
}
