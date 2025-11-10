import OpenAI from 'openai';
import { readFileSync } from 'fs';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config({ path: '.env.local' });

// Load the job data
const jobData = JSON.parse(readFileSync('.jobs/ab007cc556d05f295146686710e3c70c.json', 'utf-8'));
const analysis = jobData.results.analyses[0];

const keyword = analysis.keyword;
const serpResults = analysis.serpResults;
const scrapedContent = analysis.scrapedContent;

console.log('\n=== Test: GPT-5-mini vs GPT-5 Performance ===\n');
console.log(`Keyword: ${keyword}`);
console.log(`SERP Results: ${serpResults.organic_results.length}`);
console.log(`Scraped Content: ${scrapedContent.length} URLs`);
console.log(`Total Words: ${scrapedContent.reduce((sum, c) => sum + c.word_count, 0)}\n`);

// Initialize OpenAI
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Define the structured report schema (same as lib/openai.ts)
const reportSchema = {
  type: "object",
  properties: {
    relatedQuestions: {
      type: "array",
      items: { type: "string" },
      description: "Related questions from People Also Ask"
    },
    relatedSearches: {
      type: "array",
      items: { type: "string" },
      description: "Related search queries"
    },
    perPageAnalysis: {
      type: "array",
      items: {
        type: "object",
        properties: {
          rank: { type: "number" },
          url: { type: "string" },
          titleTag: { type: "string" },
          metaDescription: { type: "string" },
          intentType: { type: "string" },
          pageType: { type: "string" }
        },
        required: ["rank", "url", "titleTag", "metaDescription", "intentType", "pageType"],
        additionalProperties: false
      }
    },
    commonalities: {
      type: "object",
      properties: {
        topics: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              count: { type: "number" },
              ranks: { type: "array", items: { type: "number" } }
            },
            required: ["name", "count", "ranks"],
            additionalProperties: false
          }
        },
        formats: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              count: { type: "number" },
              ranks: { type: "array", items: { type: "number" } }
            },
            required: ["name", "count", "ranks"],
            additionalProperties: false
          }
        },
        engagementElements: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string" },
              count: { type: "number" },
              ranks: { type: "array", items: { type: "number" } }
            },
            required: ["name", "count", "ranks"],
            additionalProperties: false
          }
        },
        lengthPatterns: {
          type: "array",
          items: {
            type: "object",
            properties: {
              pattern: { type: "string" },
              count: { type: "number" },
              ranks: { type: "array", items: { type: "number" } }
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
      type: "string",
      description: "Comprehensive competitive analysis summary"
    },
    suggestedContentOutline: {
      type: "object",
      properties: {
        overallIntent: { type: "string" },
        mainTopics: {
          type: "array",
          items: {
            type: "object",
            properties: {
              heading: { type: "string" },
              subPoints: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    content: { type: "string" },
                    sources: { type: "array", items: { type: "string" } }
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
      type: "object",
      properties: {
        methodology: { type: "string" },
        gaps: {
          type: "array",
          items: {
            type: "object",
            properties: {
              title: { type: "string" },
              whyGap: { type: "string" },
              opportunity: { type: "string" }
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
      type: "array",
      items: { type: "string" },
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
};

// Helper function to truncate content (same as lib/openai.ts)
const truncateContent = (markdown, maxWords = 5000) => {
  const words = markdown.split(/\s+/);
  if (words.length <= maxWords) return markdown;
  return words.slice(0, maxWords).join(' ') + '\n\n[Content truncated for analysis...]';
};

// Prepare the content for analysis (same as lib/openai.ts)
const contentSummary = scrapedContent.map((content, idx) => `
## URL ${idx + 1}: ${content.title}
**Position:** ${content.position}
**URL:** ${content.url}
**Word Count:** ${content.word_count}

### Content:
${truncateContent(content.markdown)}
`).join('\n\n');

const relatedQuestions = serpResults.related_questions
  .map(q => `- ${q.question}`)
  .join('\n');

const relatedSearches = serpResults.related_searches
  .map(s => `- ${s.query}`)
  .join('\n');

const topResults = serpResults.organic_results.slice(0, 10).map((result, idx) => `
**Rank ${result.position}** | ${result.link}
- Title: ${result.title}
- Snippet: ${result.snippet || 'N/A'}
`).join('\n');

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

Be thorough and detailed in your analysis. Use actual data from the scraped content where available, and SERP data (title, snippet, URL) for non-scraped URLs.`;

console.log('=== Testing GPT-5-mini ===\n');
console.log('Request Parameters:');
console.log('- model: gpt-5-mini');
console.log('- reasoning.effort: low');
console.log('- text.verbosity: high');
console.log('- max_output_tokens: 16000');
console.log('\nStarting API call...\n');

const startTime = Date.now();

try {
  const response = await openai.chat.completions.create({
    model: 'gpt-5-mini',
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
    max_completion_tokens: 16000,
    // @ts-expect-error - GPT-5 parameters
    reasoning_effort: 'low',
    // @ts-expect-error - GPT-5 parameters
    verbosity: 'high',
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "seo_report",
        schema: reportSchema,
        strict: true
      }
    }
  });

  const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);

  console.log(`\n=== Response Received (${elapsedTime}s) ===\n`);

  const reportJson = response.choices[0]?.message?.content;

  if (reportJson) {
    const structuredReport = JSON.parse(reportJson);

    console.log('=== Report Analysis ===\n');
    console.log(`Related Questions: ${structuredReport.relatedQuestions.length}`);
    console.log(`Related Searches: ${structuredReport.relatedSearches.length}`);
    console.log(`Per-Page Analysis: ${structuredReport.perPageAnalysis.length} pages`);
    console.log(`Topics: ${structuredReport.commonalities.topics.length}`);
    console.log(`Formats: ${structuredReport.commonalities.formats.length}`);
    console.log(`Suggested Outline Topics: ${structuredReport.suggestedContentOutline.mainTopics.length}`);
    console.log(`Content Gaps: ${structuredReport.contentGaps.gaps.length}`);
    console.log(`Key Insights: ${structuredReport.keyInsights.length}`);

    console.log('\n=== Suggested Content Outline (H2 Topics) ===\n');
    structuredReport.suggestedContentOutline.mainTopics.forEach((topic, idx) => {
      console.log(`${idx + 1}. ${topic.heading}`);
      console.log(`   - Sub-points: ${topic.subPoints.length}`);
    });

    console.log('\n=== Competitive Analysis Summary (Preview) ===\n');
    console.log(structuredReport.competitiveAnalysisSummary.substring(0, 300) + '...\n');

    console.log('=== SUCCESS ===');
    console.log('✅ GPT-5-mini works correctly!');
    console.log(`✅ Generated ${structuredReport.suggestedContentOutline.mainTopics.length} comprehensive H2 topics`);
    console.log(`✅ Total response time: ${elapsedTime}s`);
    console.log(`✅ Report length: ${reportJson.length} chars`);

    // Token usage
    console.log('\n=== Token Usage ===');
    console.log(`Prompt tokens: ${response.usage.prompt_tokens.toLocaleString()}`);
    console.log(`Completion tokens: ${response.usage.completion_tokens.toLocaleString()}`);
    console.log(`Total tokens: ${response.usage.total_tokens.toLocaleString()}`);

    // Cost estimation (GPT-5-mini pricing from OpenAI docs)
    // Input: $0.25/1M tokens, Output: $1.00/1M tokens
    const inputCost = (response.usage.prompt_tokens / 1_000_000) * 0.25;
    const outputCost = (response.usage.completion_tokens / 1_000_000) * 1.00;
    const totalCost = inputCost + outputCost;

    console.log('\n=== Cost Estimate (GPT-5-mini) ===');
    console.log(`Input cost: $${inputCost.toFixed(4)} (${response.usage.prompt_tokens.toLocaleString()} tokens @ $0.25/1M)`);
    console.log(`Output cost: $${outputCost.toFixed(4)} (${response.usage.completion_tokens.toLocaleString()} tokens @ $1.00/1M)`);
    console.log(`Total cost: $${totalCost.toFixed(4)}`);

    // Comparison with GPT-5
    // GPT-5 pricing: Input: $2.50/1M, Output: $10.00/1M
    const gpt5InputCost = (response.usage.prompt_tokens / 1_000_000) * 2.50;
    const gpt5OutputCost = (response.usage.completion_tokens / 1_000_000) * 10.00;
    const gpt5TotalCost = gpt5InputCost + gpt5OutputCost;

    console.log('\n=== Cost Comparison ===');
    console.log(`GPT-5 would cost: $${gpt5TotalCost.toFixed(4)}`);
    console.log(`GPT-5-mini cost: $${totalCost.toFixed(4)}`);
    console.log(`Savings: $${(gpt5TotalCost - totalCost).toFixed(4)} (${((1 - totalCost/gpt5TotalCost) * 100).toFixed(1)}% cheaper)`);

    console.log('\n=== Full Comparison Table ===');
    console.log('┌─────────────────────┬──────────────┬──────────────┐');
    console.log('│ Metric              │ GPT-5        │ GPT-5-mini   │');
    console.log('├─────────────────────┼──────────────┼──────────────┤');
    console.log(`│ Response Time       │ ~60-90s      │ ${elapsedTime}s         │`);
    console.log(`│ H2 Topics Generated │ 8            │ ${structuredReport.suggestedContentOutline.mainTopics.length}            │`);
    console.log(`│ Report Length       │ 17,819 chars │ ${reportJson.length.toLocaleString()} chars │`);
    console.log(`│ Cost per query      │ $${gpt5TotalCost.toFixed(4)}      │ $${totalCost.toFixed(4)}      │`);
    console.log(`│ Cost savings        │ -            │ ${((1 - totalCost/gpt5TotalCost) * 100).toFixed(1)}%        │`);
    console.log('└─────────────────────┴──────────────┴──────────────┘');

  } else {
    console.error('\n❌ Could not extract report JSON from response');
  }

} catch (error) {
  const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);
  console.error(`\n=== ERROR (${elapsedTime}s) ===\n`);
  console.error('Error name:', error.name);
  console.error('Error message:', error.message);
  if (error.response) {
    console.error('Response status:', error.response.status);
    console.error('Response data:', JSON.stringify(error.response.data, null, 2));
  }
  console.error('\nFull error:', error);
}
