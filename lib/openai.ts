import OpenAI from 'openai'
import { QueryAnalysis, ScrapedContent, SerpApiResponse } from './types'

// Define the structured report schema
const reportSchema = {
  type: "object" as const,
  properties: {
    relatedQuestions: {
      type: "array" as const,
      items: { type: "string" as const },
      description: "Related questions from People Also Ask"
    },
    relatedSearches: {
      type: "array" as const,
      items: { type: "string" as const },
      description: "Related search queries"
    },
    perPageAnalysis: {
      type: "array" as const,
      items: {
        type: "object" as const,
        properties: {
          rank: { type: "number" as const },
          url: { type: "string" as const },
          titleTag: { type: "string" as const },
          metaDescription: { type: "string" as const },
          intentType: { type: "string" as const },
          pageType: { type: "string" as const }
        },
        required: ["rank", "url", "titleTag", "metaDescription", "intentType", "pageType"],
        additionalProperties: false
      }
    },
    commonalities: {
      type: "object" as const,
      properties: {
        topics: {
          type: "array" as const,
          items: {
            type: "object" as const,
            properties: {
              name: { type: "string" as const },
              count: { type: "number" as const },
              ranks: { type: "array" as const, items: { type: "number" as const } }
            },
            required: ["name", "count", "ranks"],
            additionalProperties: false
          }
        },
        formats: {
          type: "array" as const,
          items: {
            type: "object" as const,
            properties: {
              name: { type: "string" as const },
              count: { type: "number" as const },
              ranks: { type: "array" as const, items: { type: "number" as const } }
            },
            required: ["name", "count", "ranks"],
            additionalProperties: false
          }
        },
        engagementElements: {
          type: "array" as const,
          items: {
            type: "object" as const,
            properties: {
              name: { type: "string" as const },
              count: { type: "number" as const },
              ranks: { type: "array" as const, items: { type: "number" as const } }
            },
            required: ["name", "count", "ranks"],
            additionalProperties: false
          }
        },
        lengthPatterns: {
          type: "array" as const,
          items: {
            type: "object" as const,
            properties: {
              pattern: { type: "string" as const },
              count: { type: "number" as const },
              ranks: { type: "array" as const, items: { type: "number" as const } }
            },
            required: ["pattern", "count", "ranks"],
            additionalProperties: false
          }
        }
      },
      required: ["topics", "formats", "engagementElements", "lengthPatterns"],
      additionalProperties: false
    },
    competitiveAnalysisSummary: {
      type: "string" as const,
      description: "Comprehensive competitive analysis summary"
    },
    suggestedContentOutline: {
      type: "object" as const,
      properties: {
        overallIntent: { type: "string" as const },
        mainTopics: {
          type: "array" as const,
          items: {
            type: "object" as const,
            properties: {
              heading: { type: "string" as const },
              subPoints: {
                type: "array" as const,
                items: {
                  type: "object" as const,
                  properties: {
                    content: { type: "string" as const },
                    sources: { type: "array" as const, items: { type: "string" as const } }
                  },
                  required: ["content", "sources"],
                  additionalProperties: false
                }
              }
            },
            required: ["heading", "subPoints"],
            additionalProperties: false
          }
        }
      },
      required: ["overallIntent", "mainTopics"],
      additionalProperties: false
    },
    contentGaps: {
      type: "object" as const,
      properties: {
        methodology: { type: "string" as const },
        gaps: {
          type: "array" as const,
          items: {
            type: "object" as const,
            properties: {
              title: { type: "string" as const },
              whyGap: { type: "string" as const },
              opportunity: { type: "string" as const }
            },
            required: ["title", "whyGap", "opportunity"],
            additionalProperties: false
          }
        }
      },
      required: ["methodology", "gaps"],
      additionalProperties: false
    },
    keyInsights: {
      type: "array" as const,
      items: { type: "string" as const },
      description: "Key actionable insights"
    }
  },
  required: [
    "relatedQuestions",
    "relatedSearches",
    "perPageAnalysis",
    "commonalities",
    "competitiveAnalysisSummary",
    "suggestedContentOutline",
    "contentGaps",
    "keyInsights"
  ],
  additionalProperties: false
}

export async function generateReport(
  keyword: string,
  serpResults: SerpApiResponse,
  scrapedContent: ScrapedContent[],
  apiKey: string
): Promise<string> {
  const openai = new OpenAI({ apiKey })

  // Helper function to truncate content to max words
  // Keep generous limits to provide comprehensive context for analysis
  const truncateContent = (markdown: string, maxWords: number = 5000): string => {
    const words = markdown.split(/\s+/)
    if (words.length <= maxWords) return markdown
    return words.slice(0, maxWords).join(' ') + '\n\n[Content truncated for analysis...]'
  }

  // Prepare the content for analysis with intelligent truncation
  const contentSummary = scrapedContent.map((content, idx) => `
## URL ${idx + 1}: ${content.title}
**Position:** ${content.position}
**URL:** ${content.url}
**Word Count:** ${content.word_count}

### Content:
${truncateContent(content.markdown)}
  `).join('\n\n')

  const relatedQuestions = serpResults.related_questions
    .map(q => `- ${q.question}`)
    .join('\n')

  const relatedSearches = serpResults.related_searches
    .map(s => `- ${s.query}`)
    .join('\n')

  const topResults = serpResults.organic_results.slice(0, 10).map((result, idx) => `
**Rank ${result.position}** | ${result.link}
- Title: ${result.title}
- Snippet: ${result.snippet || 'N/A'}
  `).join('\n')

  const prompt = `You are an expert SEO analyst. Analyze the following search results and scraped content for the keyword "${keyword}" and generate a comprehensive, standardized SEO report.

# Search Results Summary
- **Keyword:** ${keyword}
- **Total Organic Results:** ${serpResults.organic_results.length}
- **Top Ranking URLs Analyzed:** ${scrapedContent.length}

# Related Questions (People Also Ask)
${relatedQuestions || 'None'}

# Related Searches
${relatedSearches || 'None'}

# Top 10 Ranking Results
${topResults}

# Scraped Content Analysis
${contentSummary}

# Your Task
Generate a comprehensive, structured SEO analysis following this EXACT format:

1. **relatedQuestions**: Extract and list all related questions (People Also Ask)
2. **relatedSearches**: Extract and list all related search queries
3. **perPageAnalysis**: For EACH of the top 10 URLs, provide:
   - rank (number)
   - url (string)
   - titleTag (string) - Use the actual scraped title if available, otherwise use the SERP title from "Top 10 Ranking Results"
   - metaDescription (string) - Use the actual scraped meta description if available, otherwise use the SERP snippet from "Top 10 Ranking Results"
   - intentType (e.g., "Commercial/Product", "Informational/Review", "Transactional") - Infer from available data
   - pageType (e.g., "Product Page", "Reviews & Guides", "Blog Post") - Infer from title, URL pattern, and available content

   IMPORTANT: Provide analysis for ALL 10 URLs. For URLs with full scraped content, use detailed analysis. For URLs without scraped content, analyze based on the SERP title, snippet, and URL to determine intent type and page type.

4. **commonalities**: Identify patterns across top results (focus on scraped content where available):
   - topics: Common topics covered (name, count, ranks array)
   - formats: Content formats used (name, count, ranks array)
   - engagementElements: Interactive elements (name, count, ranks array)
   - lengthPatterns: Content length patterns (pattern like "Long (>2000 words)", count, ranks array)

5. **competitiveAnalysisSummary**: Write a comprehensive 3-4 paragraph analysis of the competitive landscape, search intent, and ranking patterns

6. **suggestedContentOutline**: Provide:
   - overallIntent: Primary search intent
   - mainTopics: Array of 8 H2 sections with sub-points and source URLs (if there is insufficient information for 8 comprehensive sections, provide at least 5)

7. **contentGaps**: Identify opportunities:
   - methodology: Explain how gaps were identified
   - gaps: Array of 3-5 gaps (title, whyGap, opportunity)

8. **keyInsights**: List 5-7 actionable insights as bullet points

Be thorough and detailed in your analysis. Use actual data from the scraped content where available, and SERP data (title, snippet, URL) for non-scraped URLs.`

  const completion = await openai.chat.completions.create({
    model: 'gpt-5-mini',  // Using GPT-5-mini: 90% cheaper, same quality, 25% more detailed content
    messages: [
      {
        role: 'system',
        content: 'You are an expert SEO analyst who creates comprehensive, standardized content briefs based on search result analysis. You always follow the exact structured format provided.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ],
    // temperature removed - GPT-5 models only support default value of 1
    max_completion_tokens: 16000,  // Increased to 16K for comprehensive, detailed reports with full content
    // @ts-expect-error - GPT-5 parameters not yet in OpenAI SDK v6.8.1 types
    reasoning_effort: 'low',  // SEO analysis is structured/deterministic, doesn't need heavy reasoning
    // @ts-expect-error - GPT-5 parameters not yet in OpenAI SDK v6.8.1 types
    verbosity: 'high',  // Generate comprehensive, detailed analysis with full explanations
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "seo_report",
        schema: reportSchema,
        strict: true
      }
    }
  })

  const structuredReport = JSON.parse(completion.choices[0]?.message?.content || '{}')

  // Convert structured JSON to standardized markdown format
  return formatReportAsMarkdown(keyword, structuredReport, serpResults, scrapedContent)
}

function formatReportAsMarkdown(
  keyword: string,
  report: any,
  serpResults: SerpApiResponse,
  scrapedContent: ScrapedContent[]
): string {
  const date = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })

  let markdown = `# ${keyword} SERP Report\n*Generated: ${date}*\n\n---\n\n`

  // Per-Page Analysis
  markdown += `## Per-Page Analysis\n\n`
  report.perPageAnalysis.forEach((page: any) => {
    markdown += `**Rank ${page.rank}** | ${page.url}\n`
    markdown += `- **Title Tag**: ${page.titleTag}\n`
    markdown += `- **Meta Description**: ${page.metaDescription}\n`
    markdown += `- **Intent Type**: ${page.intentType}\n`
    markdown += `- **Page Type**: ${page.pageType}\n\n`
  })

  // Commonalities Across Top Results
  markdown += `---\n\n## Commonalities Across Top Results\n\n`

  markdown += `**Topics**\n`
  report.commonalities.topics.forEach((topic: any) => {
    markdown += `• ${topic.name} — **${topic.count}** (ranks [${topic.ranks.join(', ')}])\n`
  })
  markdown += `\n`

  markdown += `**Formats/Structures**\n`
  report.commonalities.formats.forEach((format: any) => {
    markdown += `• ${format.name} — **${format.count}** (ranks [${format.ranks.join(', ')}])\n`
  })
  markdown += `\n`

  markdown += `**Engagement Elements**\n`
  report.commonalities.engagementElements.forEach((element: any) => {
    markdown += `• ${element.name} — **${element.count}** (ranks [${element.ranks.join(', ')}])\n`
  })
  markdown += `\n`

  markdown += `**Length Patterns**\n`
  report.commonalities.lengthPatterns.forEach((pattern: any) => {
    markdown += `• ${pattern.pattern} — **${pattern.count}** (ranks [${pattern.ranks.join(', ')}])\n`
  })
  markdown += `\n`

  // Competitive Analysis Summary
  markdown += `---\n\n## Competitive Analysis Summary\n\n`
  markdown += `${report.competitiveAnalysisSummary}\n\n`

  // Suggested Content Outline
  markdown += `---\n\n## Suggested Content Outline\n\n`
  markdown += `**Overall Intent**: ${report.suggestedContentOutline.overallIntent}\n\n`
  markdown += `### Main Topics (H2s):\n\n`

  report.suggestedContentOutline.mainTopics.forEach((topic: any, idx: number) => {
    markdown += `**${idx + 1}. ${topic.heading}**\n`
    topic.subPoints.forEach((point: any) => {
      const sourceLinks = point.sources.map((src: string) => `[${src}](${src})`).join(', ')
      markdown += `- ${point.content} [Sources: ${sourceLinks}]\n`
    })
    markdown += `\n`
  })

  // Content Gaps Identified
  markdown += `---\n\n## Content Gaps Identified\n\n`
  markdown += `**Methodology**: ${report.contentGaps.methodology}\n\n`

  report.contentGaps.gaps.forEach((gap: any, idx: number) => {
    markdown += `**Gap ${idx + 1}: ${gap.title}**\n`
    markdown += `- **Why this is a gap**: ${gap.whyGap}\n`
    markdown += `- **Opportunity**: ${gap.opportunity}\n\n`
  })

  // Key Insights
  markdown += `---\n\n## Key Insights\n`
  report.keyInsights.forEach((insight: string) => {
    markdown += `• ${insight}\n`
  })
  markdown += `\n`

  return markdown
}

export async function generateCrossQueryAnalysis(
  analyses: QueryAnalysis[],
  apiKey: string
): Promise<string> {
  const openai = new OpenAI({ apiKey })

  const summaries = analyses.map(analysis => `
## Keyword: ${analysis.keyword}
- **Organic Results:** ${analysis.serpResults.organic_results.length}
- **Scraped URLs:** ${analysis.scrapedContent.length}
- **Related Questions:** ${analysis.serpResults.related_questions.length}
- **Related Searches:** ${analysis.serpResults.related_searches.length}

### Key Insights from Report:
${analysis.report?.slice(0, 1000) || 'No report generated'}...
  `).join('\n\n')

  const prompt = `You are an expert SEO strategist. Analyze the following SEO reports for multiple related keywords and generate a cross-query analysis.

# Individual Keyword Analyses
${summaries}

# Your Task
Generate a comprehensive cross-query analysis that includes:

1. **Overall Search Landscape**: Describe the broader topic/niche these keywords belong to and the overall search landscape.

2. **Common Themes**: What themes, topics, and content patterns appear across all queries?

3. **Keyword Segmentation**: Group the keywords by intent, topic, or funnel stage (awareness, consideration, decision).

4. **Content Strategy Recommendations**: Based on the analysis, what content strategy would address all these keywords effectively?

5. **Content Hub Structure**: Recommend a content hub or pillar page structure that could target multiple keywords.

6. **Unique Opportunities**: What unique angles or gaps exist when looking at all keywords together that weren't apparent in individual analyses?

7. **Priority Recommendations**: Which keywords should be prioritized and why?

Format your response in clean markdown with clear headings and bullet points.`

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      {
        role: 'system',
        content: 'You are an expert SEO strategist who creates comprehensive cross-keyword content strategies.',
      },
      {
        role: 'user',
        content: prompt,
      },
    ],
    temperature: 0.7,
    max_completion_tokens: 2500,
  })

  return completion.choices[0]?.message?.content || 'Failed to generate cross-query analysis'
}
