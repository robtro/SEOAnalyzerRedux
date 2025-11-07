import { SerpApiResponse } from './types'

export async function fetchSearchResults(
  keyword: string,
  apiKey: string
): Promise<SerpApiResponse> {
  const params = new URLSearchParams({
    api_key: apiKey,
    q: keyword,
    engine: 'google',
    num: '10',
    gl: 'us',
    hl: 'en',
  })

  const response = await fetch(`https://serpapi.com/search?${params}`, {
    method: 'GET',
  })

  if (!response.ok) {
    throw new Error(`SerpAPI request failed: ${response.statusText}`)
  }

  const data = await response.json()

  // Extract and format the data
  const results: SerpApiResponse = {
    keyword,
    organic_results: [],
    related_questions: [],
    related_searches: [],
  }

  // Extract organic results
  if (data.organic_results) {
    results.organic_results = data.organic_results.slice(0, 10).map((result: any) => ({
      position: result.position || 0,
      title: result.title || '',
      link: result.link || '',
      displayed_link: result.displayed_link || '',
      snippet: result.snippet || '',
    }))
  }

  // Extract related questions (People Also Ask)
  if (data.related_questions) {
    results.related_questions = data.related_questions.map((question: any) => ({
      question: question.question || '',
      snippet: question.snippet || '',
      title: question.title || '',
      link: question.link || '',
    }))
  }

  // Extract related searches
  if (data.related_searches) {
    results.related_searches = data.related_searches.map((search: any) => ({
      query: search.query || '',
    }))
  }

  return results
}
