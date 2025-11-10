# SEO Analyzer Agent - Complete System Overview

## What This Application Is

This is a **Full-Stack Next.js SaaS Application** that automates SEO competitive research. It combines three powerful APIs (SerpAPI, Firecrawl, and OpenAI) to analyze search engine results, scrape top-ranking content, and generate AI-powered competitive analysis reports.

**Tech Stack:**
- Next.js 16 + React 19 (TypeScript)
- Tailwind CSS + Headless UI
- SerpAPI (Google SERP data)
- Firecrawl (web scraping)
- OpenAI GPT-4o-mini (report generation)
- OpenAI Assistants API (chat interface)

---

## Complete Flow: Query to Report

Let me walk you through **exactly** what happens when a user submits a query:

### Phase 1: User Input (Frontend)

**File:** `app/page.tsx:292` + `components/SearchBar.tsx`

1. User types keywords (comma-separated) into the search bar
2. SearchBar fetches recent queries from `/api/jobs/recent-queries` for autocomplete
3. User clicks "Analyze Keywords"
4. Frontend validates input and prepares to submit

### Phase 2: Job Creation

**Endpoint:** `POST /api/analyze`

```typescript
// Frontend sends:
{
  queries: ["best running shoes", "running shoes review"]
}
```

**What happens:**
1. API validates API keys (SERPAPI, FIRECRAWL, OPENAI)
2. Generates cryptographic job ID
3. Creates job file in `.jobs/{jobId}.json`:
```typescript
{
  id: "abc123...",
  status: "pending",
  queries: ["best running shoes", "running shoes review"],
  progress: 0,
  currentQuery: "",
  currentStep: "Initializing..."
}
```
4. **Triggers background processing** via `POST /api/jobs/process`
5. Returns `jobId` to frontend immediately

### Phase 3: Client Polling Begins

**File:** `app/page.tsx:125-165`

Frontend starts polling every 2 seconds:
```typescript
const pollJob = async () => {
  const response = await fetch(`/api/jobs/${jobId}`)
  const job = await response.json()

  setProgress(job.progress)
  setStatus(job.currentStep)

  if (job.status === 'completed') {
    setResults(job.results)
    stopPolling()
  }
}
```

User sees:
- Progress bar updating (0% → 100%)
- Status messages: "Fetching search results...", "Scraping content...", etc.

### Phase 4: Background Processing (The Core Pipeline)

**Endpoint:** `POST /api/jobs/process` (`app/api/jobs/process/route.ts:246`)

This is where the magic happens. For **each keyword**, the system executes:

#### Step 4a: Fetch SERP Results

**Function:** `fetchSearchResults()` in `lib/serpapi.ts:64`

```typescript
// Calls SerpAPI
const serpData = await fetch(
  `https://serpapi.com/search?q=${keyword}&api_key=${SERPAPI_KEY}`
)
```

**Extracts:**
- Top 10 organic search results (URLs, titles, snippets)
- "People Also Ask" questions
- Related searches
- Position rankings

**Updates job:**
```typescript
{
  currentStep: "Fetching search results for 'best running shoes'...",
  progress: 10
}
```

#### Step 4b: Filter URLs

**Function:** `filterUrls()` in `lib/firecrawl.ts:270`

Removes unwanted URLs:
- ❌ Reddit, Facebook, Yelp, Etsy, YouTube
- ✅ Keeps top 5 clean URLs for scraping

#### Step 4c: Scrape Content (THE COMPLEX PART)

**Function:** `scrapeUrls()` in `lib/firecrawl.ts:270`

This uses a **concurrency queue system** with **intelligent fallback**:

**Concurrency Queue** (`lib/firecrawl-queue.ts:174`):
```typescript
// Max 5 concurrent Firecrawl operations
await acquireSlot()  // Wait for available slot
try {
  await scrapeUrls(urls)
} finally {
  await releaseSlot()  // Free up slot
}
```

**Scraping Strategy (Batch with Sequential Fallback):**

1. **Try Batch Scraping First** (`batchScrapeUrls()`)
   ```typescript
   // Scrapes all 5 URLs in parallel via Firecrawl
   const response = await fetch('https://api.firecrawl.dev/v1/batch/scrape', {
     body: JSON.stringify({ urls: [url1, url2, url3, url4, url5] })
   })
   ```
   - Firecrawl returns batch job ID
   - Poll for completion every 2 seconds
   - Extract markdown content when done
   - **Max retries: 3 attempts**

2. **If Batch Fails → Sequential Scraping** (`scrapeUrlsSequentially()`)
   ```typescript
   // Scrapes URLs one-by-one
   for (const url of urls) {
     const response = await fetch('https://api.firecrawl.dev/v1/scrape', {
       body: JSON.stringify({ url })
     })
     // Immediate markdown response
   }
   ```
   - Slower but more reliable
   - Better error handling per URL

**Updates job every URL:**
```typescript
{
  currentStep: "Scraping https://example.com/best-shoes...",
  progress: 40
}
```

**What's extracted from each URL:**
- Full page content in Markdown
- Word count
- Title
- URL ranking position

#### Step 4d: Generate AI Report

**Function:** `generateReport()` in `lib/openai.ts:~400`

Calls OpenAI GPT-4o-mini with structured schema:

```typescript
const response = await openai.chat.completions.create({
  model: "gpt-4o-mini",
  messages: [
    {
      role: "system",
      content: "You are an expert SEO analyst..."
    },
    {
      role: "user",
      content: `Analyze these top-ranking pages for "${keyword}":

      SERP Results: ${JSON.stringify(serpResults)}
      Scraped Content: ${scrapedContent.map(c => c.content).join('\n\n')}
      `
    }
  ],
  response_format: {
    type: "json_schema",
    json_schema: {
      // Structured schema for consistent output
      name: "seo_analysis",
      schema: {
        type: "object",
        properties: {
          overview: { type: "string" },
          per_page_analysis: [...],
          content_themes: [...],
          gaps_opportunities: [...]
        }
      }
    }
  }
})
```

**AI analyzes:**
- Content themes (what topics appear frequently)
- Content formats (lists, guides, reviews, comparisons)
- Engagement elements (images, videos, CTAs)
- Word count distributions
- Gap analysis (what's missing)
- Strategic recommendations

**Formats as Markdown report:**
```markdown
# SEO Analysis: "best running shoes"

## Overview
The search intent for "best running shoes" is primarily commercial...

## Detailed Analysis by Page
### 1. https://example.com/best-running-shoes
- **Position:** #1
- **Content Type:** Listicle + Product Reviews
- **Word Count:** 2,500 words
...
```

**Updates job:**
```typescript
{
  currentStep: "Generating AI report...",
  progress: 70
}
```

#### Step 4e: Cross-Query Analysis (If Multiple Keywords)

**Function:** `generateCrossQueryAnalysis()` in `lib/openai.ts`

If user submitted multiple keywords, GPT analyzes patterns:
```typescript
// Compares all reports to find:
- Common content themes across queries
- Overlapping top-ranking domains
- Shared engagement strategies
- Universal content gaps
```

Generates a **master report** showing cross-keyword insights.

#### Step 4f: Upload to Vector Store (For Chat)

**Function:** `uploadAnalysisFile()` + `createVectorStore()` in `lib/assistant.ts:185`

```typescript
// Upload analysis JSON to OpenAI
const file = await openai.files.create({
  file: analysisData,
  purpose: "assistants"
})

// Create vector store for semantic search
const vectorStore = await openai.beta.vectorStores.create({
  file_ids: [file.id]
})
```

This enables the "Lucky" chatbot to answer questions about the analysis using file search.

**Final job update:**
```typescript
{
  status: "completed",
  progress: 100,
  currentStep: "Analysis complete!",
  results: {
    analyses: [
      {
        keyword: "best running shoes",
        serpResults: {...},
        scrapedContent: [...],
        report: "# SEO Analysis..."
      }
    ],
    crossAnalysisReport: "# Cross-Query Analysis..."
  },
  vectorStoreId: "vs_abc123",
  fileId: "file_xyz789"
}
```

### Phase 5: Results Display

**Components:** `ReportDisplay.tsx`, `URLCards.tsx`, `Sidebar.tsx`

When polling detects `status: "completed"`, frontend renders:

1. **ReportDisplay** - Tabbed interface
   - One tab per keyword
   - Collapsible sections (Overview, Per-Page Analysis, Themes, etc.)
   - Markdown rendering with syntax highlighting

2. **URLCards** - Scraped content preview
   - Each scraped URL as a card
   - Shows ranking position, word count, title
   - Truncated content preview

3. **Sidebar** - Related content
   - "People Also Ask" questions
   - Related searches from SERP
   - Clickable to re-analyze

4. **Results Header**
   - Download button (exports all reports as Markdown)
   - New Search button
   - Back to home

### Phase 6: Chat with Lucky Assistant (Optional)

**Component:** `ChatSidebar.tsx`
**Endpoint:** `POST /api/chat` (`app/api/chat/route.ts:139`)

User can ask questions about the analysis:
```
User: "What content format works best?"
Lucky: "Based on your analysis, the top-ranking pages use..."
```

**How it works:**
```typescript
// Creates or retrieves "Lucky" assistant
const assistant = await openai.beta.assistants.retrieve("asst_lucky123")

// Attaches vector store with analysis data
const thread = await openai.beta.threads.create({
  messages: [{ role: "user", content: userMessage }],
  tool_resources: {
    file_search: {
      vector_store_ids: [vectorStoreId]
    }
  }
})

// Streams response
const run = await openai.beta.threads.runs.create({
  assistant_id: assistant.id,
  thread_id: thread.id,
  stream: true
})
```

Lucky uses **file search** to answer questions contextually based on the uploaded analysis.

---

## Key Technical Details

### Timing

**Single keyword:** 1-2 minutes
- SERP fetch: 2-5 seconds
- URL scraping: 30-60 seconds (batch) or 60-90 seconds (sequential)
- AI report: 20-40 seconds
- Total: ~60-120 seconds

**Three keywords:** 2-7 minutes (depending on batch vs sequential)

### Concurrency Control

**File:** `lib/firecrawl-queue.ts:174`

Uses file-based locks in `.firecrawl-queue/`:
- Max 5 concurrent Firecrawl operations
- Lock files: `slot-1.lock`, `slot-2.lock`, etc.
- Auto-cleanup of stale locks (10 min timeout)
- Prevents rate limit errors

### Error Handling

1. **Batch scraping fails** → Automatic fallback to sequential
2. **Individual URL fails** → Skip and continue with others
3. **AI generation fails** → Retry with exponential backoff
4. **Job files corrupted** → Graceful error messages
5. **API keys missing** → Clear validation errors

### Data Persistence

**Job files:** `.jobs/{jobId}.json`
- Contains full analysis results
- Enables job history
- Can reload previous analyses
- Auto-cleanup after 24+ hours

**Queue locks:** `.firecrawl-queue/slot-{N}.lock`
- Tracks active operations
- Contains timestamp and metadata
- Cleaned up on completion

---

## Architecture Overview

### Project Structure

```
/Users/jeremy/seoanalyzeragent/
├── app/                          # Next.js App Router
│   ├── api/                      # Backend API endpoints
│   │   ├── analyze/              # Job creation
│   │   │   └── route.ts          # POST: Create new job
│   │   ├── jobs/
│   │   │   ├── [id]/             # Job retrieval
│   │   │   │   └── route.ts      # GET: Job status
│   │   │   ├── process/          # Background processing
│   │   │   │   └── route.ts      # POST: Core pipeline (246 lines)
│   │   │   └── recent-queries/   # Search history
│   │   │       └── route.ts      # GET: Autocomplete
│   │   ├── chat/                 # AI assistant
│   │   │   └── route.ts          # POST: Lucky chat (139 lines)
│   │   └── queue/                # Queue monitoring
│   │       └── status/
│   │           └── route.ts      # GET: Queue status
│   ├── page.tsx                  # Main UI (292 lines)
│   ├── layout.tsx                # Root layout
│   └── globals.css               # Global styles
│
├── components/                   # React components
│   ├── SearchBar.tsx             # Search input + autocomplete
│   ├── ProcessingView.tsx        # Progress display
│   ├── ReportDisplay.tsx         # Multi-tab report viewer
│   ├── ResultsHeader.tsx         # Results toolbar
│   ├── URLCards.tsx              # Scraped content cards
│   ├── ChatSidebar.tsx           # Lucky assistant chat
│   ├── Sidebar.tsx               # Related searches/questions
│   └── LoadingAnimation.tsx      # Loading spinner
│
├── lib/                          # Business logic
│   ├── types.ts                  # TypeScript interfaces (90 lines)
│   ├── jobs.ts                   # Job persistence (237 lines)
│   ├── serpapi.ts                # SERP API client (64 lines)
│   ├── firecrawl.ts              # Web scraping (270 lines)
│   ├── firecrawl-queue.ts        # Concurrency queue (174 lines)
│   ├── openai.ts                 # Report generation (~400 lines)
│   └── assistant.ts              # Assistants API (185 lines)
│
├── .jobs/                        # Job data persistence
├── .firecrawl-queue/             # Queue lock files
├── public/                       # Static assets
└── Configuration files
```

### File Reference (Key Files)

| File | Lines | Purpose |
|------|-------|---------|
| `app/page.tsx` | 292 | Main UI orchestration, polling, state |
| `app/api/jobs/process/route.ts` | 246 | **Core processing pipeline** |
| `lib/firecrawl.ts` | 270 | Web scraping with fallback logic |
| `lib/openai.ts` | ~400 | AI report generation |
| `lib/firecrawl-queue.ts` | 174 | Concurrency queue management |
| `lib/jobs.ts` | 237 | Job persistence & management |
| `lib/assistant.ts` | 185 | Chat interface (Assistants API) |
| `components/ReportDisplay.tsx` | ~300 | Multi-tab report viewer |
| `components/SearchBar.tsx` | ~150 | Search input with autocomplete |

---

## Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         USER INTERFACE                          │
│                        (React Components)                       │
└─────────────────────────┬───────────────────────────────────────┘
                          │
                          ▼
                   [SearchBar Input]
                          │
                          ▼
                  POST /api/analyze
                          │
                          ├─→ Create Job in .jobs/
                          └─→ Return jobId
                          │
                          ▼
           Poll /api/jobs/{jobId} (every 2s)
           ├─→ Update progress bar
           ├─→ Show status message
           └─→ Wait for completion
                          │
                          ▼
┌─────────────────────────────────────────────────────────────────┐
│               BACKGROUND PROCESSING PIPELINE                    │
│                  (POST /api/jobs/process)                       │
│                                                                 │
│  For each keyword:                                              │
│                                                                 │
│  1. Fetch SERP Results (SerpAPI)                                │
│     ├─→ Top 10 organic results                                 │
│     ├─→ People Also Ask questions                              │
│     └─→ Related searches                                       │
│                                                                 │
│  2. Filter URLs (Firecrawl)                                     │
│     └─→ Remove social/marketplace URLs                         │
│     └─→ Keep top 5 clean URLs                                  │
│                                                                 │
│  3. Scrape URLs (with Queue + Fallback)                         │
│     ├─→ acquireSlot() [max 5 concurrent]                       │
│     ├─→ Try: Batch scrape (parallel)                           │
│     │   └─→ Fail after 3 retries                               │
│     ├─→ Fallback: Sequential scrape (one-by-one)               │
│     └─→ releaseSlot()                                          │
│                                                                 │
│  4. Generate AI Report (OpenAI GPT-4o-mini)                     │
│     └─→ Structured analysis with schema                        │
│                                                                 │
│  5. Cross-Query Analysis (if multiple keywords)                 │
│     └─→ Find patterns across all queries                       │
│                                                                 │
│  6. Upload to Vector Store (OpenAI)                             │
│     └─→ Enable Lucky assistant chat                            │
│                                                                 │
└─────────────────────────┬───────────────────────────────────────┘
                          │
                          ▼
                  Job Status: completed
                          │
                          ▼
┌─────────────────────────────────────────────────────────────────┐
│                      RESULTS DISPLAY                            │
│                                                                 │
│  ├─→ ReportDisplay (tabbed reports)                             │
│  ├─→ URLCards (scraped content preview)                         │
│  ├─→ Sidebar (related searches/PAA)                             │
│  └─→ ChatSidebar (Lucky assistant)                              │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## External API Integration

### 1. SerpAPI
**Purpose:** Fetch Google search results
**Endpoint:** `https://serpapi.com/search`
**Cost:** ~$0.005 per search
**What we get:**
- Organic search results (top 10)
- "People Also Ask" questions
- Related searches
- Position rankings

### 2. Firecrawl
**Purpose:** Web scraping and content extraction
**Endpoints:**
- `POST /v1/batch/scrape` (batch mode)
- `POST /v1/scrape` (sequential mode)
- `GET /v1/batch/scrape/{id}` (batch status)

**Cost:** ~$0.01-0.05 per URL
**Rate Limits:** 5 concurrent operations (enforced by our queue)
**What we get:**
- Full page content in Markdown
- Clean text extraction
- Word count

### 3. OpenAI
**Purpose:** AI report generation and chat
**APIs Used:**
- Chat Completions (GPT-4o-mini) - Report generation
- Assistants API - Lucky chat interface
- Files API - Upload analysis data
- Vector Stores - Semantic search for chat

**Cost:** ~$0.01-0.05 per report
**Models:**
- `gpt-4o-mini` - Report generation
- `gpt-4o` - Lucky assistant (configurable)

---

## Environment Variables

Required in `.env.local`:
```bash
SERPAPI_KEY=your_serpapi_key
FIRECRAWL_API_KEY=fc-...
OPENAI_API_KEY=sk-...
```

---

## Deployment Considerations

### Current State
- File-based job persistence (`.jobs/` directory)
- File-based queue locks (`.firecrawl-queue/` directory)
- No database required
- Stateless API design

### For Production Scale
1. **Database Migration**
   - Replace `.jobs/` with PostgreSQL/MongoDB
   - Store job state, results, and history
   - Enable multi-instance deployment

2. **Queue System**
   - Replace file-based locks with Redis
   - Distributed concurrency control
   - Better scalability

3. **Caching**
   - Cache SERP results (24h TTL)
   - Cache scraped content (7d TTL)
   - Reduce API costs

4. **Rate Limiting**
   - Per-user request limits
   - Fair usage enforcement

5. **Monitoring**
   - Track API costs per job
   - Monitor success/failure rates
   - Queue depth metrics

---

## Cost Breakdown

**Per Single Keyword Analysis:**
- SerpAPI: $0.005
- Firecrawl (5 URLs): $0.05-0.25
- OpenAI report: $0.01-0.05
- **Total: $0.10-0.30**

**Per 3-Keyword Analysis:**
- **Total: $0.30-0.90**

**Monthly Estimates (100 analyses/month):**
- **Cost: $10-30/month**

---

## Summary

**The Complete Journey:**

1. **User types keywords** → SearchBar
2. **Job created** → Returns jobId instantly
3. **Background processing starts:**
   - Fetch SERP data (SerpAPI)
   - Scrape top 5 URLs (Firecrawl with queue + fallback)
   - Generate AI report (OpenAI GPT-4o-mini)
   - Cross-query analysis (if multiple keywords)
   - Upload to vector store (for chat)
4. **Frontend polls** → Shows real-time progress
5. **Results displayed** → Tabbed reports, URL cards, sidebar
6. **User can chat** → Ask questions via Lucky assistant

**Time:** 1-2 min per keyword | **Cost:** ~$0.10-0.30 per keyword

This is a well-architected system with intelligent fallback strategies, concurrency control, real-time progress tracking, and rich interactive UI. The separation of concerns between frontend/backend is clean, and error handling is robust throughout.

---

## Key Innovations

1. **Intelligent Fallback Strategy**
   - Batch scraping (fast) with automatic sequential fallback (reliable)
   - Never fails completely - degrades gracefully

2. **Concurrency Queue System**
   - File-based lock mechanism
   - Prevents API rate limit errors
   - Auto-cleanup of stale locks

3. **Real-time Progress Tracking**
   - Job status updates every step
   - User sees exactly what's happening
   - No black box processing

4. **Structured AI Output**
   - JSON schema for consistent reports
   - Predictable data structure
   - Easy to parse and display

5. **Interactive Chat Assistant**
   - Context-aware using vector search
   - Can answer specific questions about analysis
   - Leverages OpenAI Assistants API

---

## Git Status (Current)

**Branch:** `frontend`

**Modified:**
- `lib/firecrawl.ts` - Batch scraping improvements
- `lib/types.ts` - Type refinements

**Untracked:**
- Test scripts (test-batch-*.js)
- FIRECRAWL_ISSUES.md
- monitor-jobs.js

**Recent Commits:**
- Add frontend UI enhancements and report improvements
- Fix Railway SSL error: Use localhost for internal API calls
- Fix TypeScript error: Change Disclosure 'open' prop to 'defaultOpen'
- Add .firecrawl-queue to gitignore
- Add Firecrawl concurrency queue and search history autocomplete
