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

console.log('\n=== Test: Responses API vs Chat Completions ===\n');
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

console.log('=== Testing Responses API ===\n');
console.log('Request Parameters:');
console.log('- model: gpt-5');
console.log('- reasoning.effort: low');
console.log('- text.verbosity: high');
console.log('- max_output_tokens: 16000');
console.log('- background: false (synchronous)');
console.log('\nStarting API call...\n');

const startTime = Date.now();

try {
  const response = await openai.responses.create({
    model: 'gpt-5',
    input: prompt,
    reasoning: {
      effort: 'low',
      summary: 'auto'  // NEW: Get reasoning summary
    },
    text: {
      verbosity: 'high',
      format: {
        type: 'json_schema',
        name: 'seo_report',  // Name is required at the format level for Responses API
        schema: reportSchema,
        strict: true
      }
    },
    max_output_tokens: 16000,
    store: true,
    background: false  // Synchronous for testing
  });

  const elapsedTime = ((Date.now() - startTime) / 1000).toFixed(2);

  console.log(`\n=== Response Received (${elapsedTime}s) ===\n`);
  console.log('Response Structure:');
  console.log(`- id: ${response.id}`);
  console.log(`- object: ${response.object}`);
  console.log(`- created_at: ${response.created_at}`);
  console.log(`- model: ${response.model}`);
  console.log(`- output items: ${response.output.length}`);
  console.log('\nOutput Items:');

  response.output.forEach((item, idx) => {
    console.log(`\n  Item ${idx + 1}:`);
    console.log(`  - id: ${item.id}`);
    console.log(`  - type: ${item.type}`);
    console.log(`  - status: ${item.status || 'N/A'}`);

    if (item.type === 'reasoning') {
      console.log(`  - summary length: ${item.summary?.length || 0}`);
      if (item.summary && item.summary.length > 0) {
        console.log(`  - reasoning summary: ${JSON.stringify(item.summary[0], null, 2)}`);
      }
    }

    if (item.type === 'message') {
      console.log(`  - role: ${item.role}`);
      console.log(`  - content items: ${item.content.length}`);

      item.content.forEach((content, cidx) => {
        console.log(`    Content ${cidx + 1}:`);
        console.log(`    - type: ${content.type}`);
        if (content.type === 'output_text') {
          console.log(`    - text length: ${content.text.length} chars`);
        }
      });
    }
  });

  // Extract the actual report content
  const messageItem = response.output.find(item => item.type === 'message');
  const textContent = messageItem?.content.find(c => c.type === 'output_text');
  const reportJson = textContent?.text;

  if (reportJson) {
    const structuredReport = JSON.parse(reportJson);

    console.log('\n=== Report Analysis ===\n');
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

    console.log('\n=== SUCCESS ===');
    console.log('✅ Responses API works correctly!');
    console.log(`✅ Generated ${structuredReport.suggestedContentOutline.mainTopics.length} comprehensive H2 topics`);
    console.log(`✅ Total response time: ${elapsedTime}s`);

    // Compare with original Chat Completions result
    console.log('\n=== Comparison with Chat Completions ===');
    console.log('Chat Completions API:');
    console.log('- Response time: ~60-90s (estimated from logs)');
    console.log('- Generated: 8 H2 topics');
    console.log('- Report length: 17,819 chars');
    console.log('\nResponses API:');
    console.log(`- Response time: ${elapsedTime}s`);
    console.log(`- Generated: ${structuredReport.suggestedContentOutline.mainTopics.length} H2 topics`);
    console.log(`- Report length: ${reportJson.length} chars`);
    console.log(`- Has reasoning summary: ${response.output.some(i => i.type === 'reasoning') ? 'Yes' : 'No'}`);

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
