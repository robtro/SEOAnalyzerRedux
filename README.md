# SEO Analyzer Web App

A modern web application that automates SEO research by analyzing search results, scraping top-ranking pages, and generating AI-powered content briefs using OpenAI.

## Features

- **Google-like Search Interface**: Clean, intuitive search bar for entering keywords
- **Real-time Progress Updates**: Server-Sent Events (SSE) stream live progress as analysis runs
- **Multi-Query Support**: Analyze multiple keywords simultaneously with cross-query analysis
- **SERP Analysis**: Fetches top 10 organic results, related questions, and related searches via SerpAPI
- **Content Scraping**: Extracts and converts top 5 ranking pages to markdown using Firecrawl API
- **AI-Powered Reports**: Generates comprehensive SEO content briefs using OpenAI GPT-4
- **Cross-Query Analysis**: Identifies patterns and opportunities across multiple keywords
- **Interactive Results Display**: Left sidebar with related searches/questions, main canvas with reports
- **Download Reports**: Export analysis as markdown files

## Tech Stack

- **Frontend**: Next.js 14, React, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes (Node.js)
- **APIs**: SerpAPI, Firecrawl, OpenAI
- **Real-time Updates**: Server-Sent Events (SSE)

## Installation

### Prerequisites

- Node.js 18+ installed
- API keys for:
  - [SerpAPI](https://serpapi.com) - Google search results
  - [Firecrawl](https://www.firecrawl.dev) - Web scraping
  - [OpenAI](https://platform.openai.com) - AI report generation

### Setup

1. **Install Dependencies**

```bash
npm install
```

2. **Configure API Keys**

Copy the example environment file and add your API keys:

```bash
cp .env.example .env.local
```

Edit `.env.local` and add your keys:

```
SERPAPI_KEY=your_serpapi_key_here
FIRECRAWL_API_KEY=fc-your_firecrawl_key_here
OPENAI_API_KEY=sk-your_openai_key_here
```

3. **Run Development Server**

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage

1. **Enter Keywords**: Type one or more keywords in the search bar (separate multiple keywords with commas)
2. **Click Analyze**: The app will start processing your request
3. **Watch Progress**: Real-time updates show the analysis progress
4. **View Results**:
   - Left sidebar displays related searches and questions
   - Main area shows the AI-generated SEO report
   - Cross-query analysis appears if multiple keywords were analyzed
5. **Download Report**: Click "Download Report" to save as markdown
6. **New Search**: Click "New Search" to start over

## Project Structure

```
seoanalyzeragent/
├── app/
│   ├── api/
│   │   └── analyze/
│   │       └── route.ts          # Main SSE endpoint
│   ├── page.tsx                  # Main search interface
│   ├── layout.tsx                # Root layout
│   └── globals.css               # Global styles
├── components/
│   ├── SearchBar.tsx             # Search input component
│   ├── LoadingAnimation.tsx      # Loading state component
│   ├── Sidebar.tsx               # Related searches & questions
│   └── ReportDisplay.tsx         # Report rendering component
├── lib/
│   ├── types.ts                  # TypeScript types
│   ├── serpapi.ts                # SerpAPI client
│   ├── firecrawl.ts              # Firecrawl client
│   └── openai.ts                 # OpenAI client
├── .env.local                    # Environment variables (not in git)
├── .env.example                  # Environment variables template
└── package.json                  # Dependencies
```

## How It Works

1. **SERP Extraction**: Uses SerpAPI to fetch search results for each keyword
2. **URL Filtering**: Filters out social media/marketplace sites (Reddit, Facebook, Yelp, Etsy)
3. **Content Scraping**: Uses Firecrawl batch API to scrape top 5 URLs in parallel
4. **Report Generation**: OpenAI analyzes the data and generates:
   - Search intent analysis
   - Content format recommendations
   - Key topics and themes
   - Content structure suggestions
   - Competitive gaps
   - Recommended outline
5. **Cross-Query Analysis**: For multiple keywords, identifies patterns and strategic opportunities
6. **Real-time Updates**: All progress streamed to frontend via SSE

## API Endpoints

### POST `/api/analyze`

Main analysis endpoint with SSE streaming.

**Request:**
```json
{
  "queries": ["keyword 1", "keyword 2"]
}
```

**Response:** Server-Sent Events stream with progress updates

**Event Types:**
- `started`: Analysis initiated
- `fetching_serp`: Fetching search results
- `serp_complete`: Search results retrieved
- `scraping_urls`: Scraping content
- `scraping_progress`: Scraping progress update
- `scraping_complete`: Scraping finished
- `generating_report`: Generating AI report
- `report_complete`: Report generated
- `cross_analysis`: Cross-query analysis (if multiple queries)
- `complete`: Analysis complete with final data
- `error`: Error occurred

## Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `SERPAPI_KEY` | SerpAPI key for search results | `abc123...` |
| `FIRECRAWL_API_KEY` | Firecrawl key for web scraping | `fc-abc123...` |
| `OPENAI_API_KEY` | OpenAI key for AI report generation | `sk-abc123...` |

## Development

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Start production server
npm start
```

## Troubleshooting

### Missing API Keys

**Error**: "Missing required API keys"

**Solution**: Ensure `.env.local` exists with all three API keys set.

### SerpAPI Rate Limits

**Error**: SerpAPI returns 429 or rate limit errors

**Solution**: Free tier has limits. Wait or upgrade your plan at [serpapi.com](https://serpapi.com/pricing).

### Firecrawl Timeout

**Error**: Scraping times out or fails

**Solution**: Free tier has rate limits. Reduce number of keywords or upgrade at [firecrawl.dev](https://www.firecrawl.dev/pricing).

### OpenAI Rate Limits

**Error**: OpenAI API returns rate limit errors

**Solution**: Free tier has limits. Wait or add credits at [platform.openai.com](https://platform.openai.com/account/billing).

## Cost Estimates

Based on typical usage:

- **SerpAPI**: ~$0.005 per search (100 free searches/month)
- **Firecrawl**: ~$0.01-0.05 per URL (500 free credits/month)
- **OpenAI**: ~$0.01-0.05 per report using GPT-4o-mini

**Example**: Analyzing 1 keyword (1 search + 5 URLs + 1 report) ≈ $0.10-0.30

## License

MIT

## Support

For issues or questions:
- SerpAPI: [serpapi.com/support](https://serpapi.com/support)
- Firecrawl: [firecrawl.dev/support](https://www.firecrawl.dev/support)
- OpenAI: [platform.openai.com/docs](https://platform.openai.com/docs)
