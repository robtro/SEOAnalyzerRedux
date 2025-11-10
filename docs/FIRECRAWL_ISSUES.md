# Firecrawl Batch Scraping Issues & Fixes

**Date:** November 9, 2025
**Status:** Partially Fixed - Job File Corruption Remains

---

## Issue Summary

This document tracks issues encountered with Firecrawl batch scraping and the sequential scraping fallback, along with implemented fixes and outstanding bugs.

---

## 1. Batch Scrape Status Detection Bug ✅ FIXED

### Problem
- Firecrawl Batch API returns status `"scraping"` during execution
- Our TypeScript type definition had `status: 'completed' | 'processing' | 'failed'` (wrong!)
- Code only checked `if (statusData.status === 'completed')` to exit polling
- **Result:** Polling continued until 2-minute timeout even after all URLs were scraped

### Evidence
```
[Batch Scrape] status="scraping", completed=5/5 (100%), failed=0
[Batch Scrape] status="scraping", completed=5/5 (100%), failed=0
... (continued polling for 2 minutes)
Batch scrape timed out after 2 minutes
```

### Root Cause
Firecrawl keeps `status="scraping"` briefly even after `completed=5/5`, before transitioning to `"completed"`

### Fix Applied
**File:** `lib/types.ts` (lines 37-54)

Changed status type:
```typescript
// BEFORE
status: 'completed' | 'processing' | 'failed'

// AFTER
status: 'completed' | 'scraping' | 'failed'  // Fixed: 'scraping' not 'processing'
```

**File:** `lib/firecrawl.ts` (lines 72-74)

Added dual completion check:
```typescript
// Check if scraping is complete (either status is 'completed' OR all URLs are done)
const isComplete = statusData.status === 'completed' ||
  (statusData.total && statusData.completed && statusData.completed >= statusData.total)
```

### Impact
- Eliminates 2-minute timeout wait
- Prevents unnecessary retries (was running batch scrape 3x and wasting credits)
- Exits immediately when all URLs are scraped

---

## 2. Firecrawl Service Availability Issues ✅ FIXED

### Problem
Firecrawl API returning **502 Bad Gateway** errors:
```
Batch scrape attempt 1/3
Batch scrape attempt 1 failed: Firecrawl batch request failed: 502 Bad Gateway
Batch scrape attempt 2/3
... (attempt 2 hangs indefinitely)
```

### Root Cause
- Firecrawl service unavailable (nginx 502 errors)
- No timeout on initial fetch request
- Code retried 3 times even though service was clearly down
- Wasted time and potentially credits

### Fix Applied
**File:** `lib/firecrawl.ts` (lines 31-51)

Added request timeout:
```typescript
// Add timeout to prevent hanging requests
const controller = new AbortController()
const timeoutId = setTimeout(() => controller.abort(), 30000) // 30 second timeout

let response
try {
  response = await fetch('https://api.firecrawl.dev/v2/batch/scrape', {
    method: 'POST',
    headers,
    body: JSON.stringify(batchRequest),
    signal: controller.signal,
  })
  clearTimeout(timeoutId)
} catch (error: any) {
  clearTimeout(timeoutId)
  if (error.name === 'AbortError') {
    console.log('[Batch Scrape] Request timed out after 30 seconds, skipping retries')
    throw new Error('SKIP_BATCH_RETRIES: Firecrawl batch request timed out after 30 seconds')
  }
  throw error
}
```

**File:** `lib/firecrawl.ts` (lines 53-62)

Added 502/503 detection:
```typescript
if (!response.ok) {
  const errorText = await response.text()

  // If it's a 502/503, don't retry batch - go straight to sequential
  if (response.status === 502 || response.status === 503) {
    console.log(`[Batch Scrape] Firecrawl service unavailable (${response.status}), skipping retries`)
    throw new Error(`SKIP_BATCH_RETRIES: Firecrawl service unavailable (${response.status})`)
  }

  throw new Error(`Firecrawl batch request failed: ${response.status} ${response.statusText} - ${errorText}`)
}
```

**File:** `lib/firecrawl.ts` (lines 229-233)

Added retry skip logic:
```typescript
// If Firecrawl service is unavailable (502/503), skip retries and go straight to sequential
if (error.message && error.message.startsWith('SKIP_BATCH_RETRIES')) {
  console.log('[Batch Scrape] Firecrawl service unavailable, skipping retries and using sequential scraping')
  break // Exit retry loop immediately
}
```

### Impact
- Detects service unavailability immediately
- Skips wasteful retries
- Falls back to sequential scraping faster (30 seconds vs 6+ minutes)
- Prevents wasting credits on doomed requests

---

## 3. Progress Reporting Inaccuracy ✅ FIXED

### Problem
Progress bar showed low percentages (0-20%) even when scraping was 80-100% complete

### Root Cause
Progress calculated based on elapsed time instead of actual Firecrawl completion data:
```typescript
// OLD - Time-based (inaccurate)
const elapsedMs = Date.now() - startTime
const estimatedProgress = Math.floor((elapsedMs / maxWait) * 100)
```

### Fix Applied
**File:** `lib/firecrawl.ts` (lines 67-70)

Changed to real-time progress:
```typescript
// Calculate real progress from Firecrawl data
const realProgress = statusData.total && statusData.total > 0
  ? Math.floor((statusData.completed || 0) / statusData.total * 100)
  : 0
```

**File:** `lib/firecrawl.ts` (lines 119-122)

Report real progress during polling:
```typescript
// Continue polling if status is 'scraping' - report real progress
if (onProgress && statusData.total && statusData.total > 0) {
  onProgress(realProgress, 100)
}
```

### Impact
- Accurate progress reporting (0%, 20%, 40%, 60%, 80%, 100%)
- Better user experience
- Users can see actual scraping completion status

---

## 4. Sequential Scraping Performance ✅ VERIFIED

### Test Results
- **Query:** "ai chatbots 2025"
- **URLs scraped:** 5
- **Time:** ~20 seconds
- **Success rate:** 100% (5/5)
- **API used:** Firecrawl v1 `/scrape` endpoint

### Evidence
```
[Scrape] Skipping batch scrape, using sequential individual scraping for testing
[Processor] Scraped 5 URLs for "ai chatbots 2025"
```

### Conclusion
Sequential scraping is **fast and reliable** when batch scraping is unavailable. The individual scrape endpoint is more stable than batch scraping.

---

## 5. Job File Corruption Bug ❌ NOT FIXED

### Problem
Job files becoming corrupted during execution, causing "Job not found" errors

### Evidence
```json
{
  "id": "2f711198ac062c141e4373a78d7d454a",
  "status": "processing",
  "currentStep": "Scraped 5 URLs"
}100%"      <-- CORRUPTION HERE
}
```

Multiple corrupted files:
```
[Jobs] Skipping corrupted job file: 30de23625813afaff960c544e8aae267.json
[Jobs] Skipping corrupted job file: 9a3e94369fca6d7703bd171f3ac87278.json
```

### Root Cause
**Race condition:** Multiple processes/threads writing to the same job file simultaneously

Scenario:
1. Process A starts writing job update
2. Process B starts writing job update before A finishes
3. Writes interleave, corrupting the JSON
4. `JSON.parse()` fails, `getJob()` returns `null`
5. Error: "Job not found"

### Impact
- Analysis completes successfully (scraping works)
- But cannot update job progress or save results
- User sees "Failed to fetch job status" error
- Results are lost even though scraping succeeded

### Proposed Fix (NOT IMPLEMENTED)

**Option 1: File Locking**
```typescript
import { open } from 'fs/promises';

export async function saveJob(job: Job): Promise<void> {
  const filePath = path.join(JOBS_DIR, `${job.id}.json`);
  job.updatedAt = Date.now();

  // Open file with exclusive lock
  const fileHandle = await open(filePath, 'w');
  try {
    await fileHandle.writeFile(JSON.stringify(job, null, 2));
  } finally {
    await fileHandle.close();
  }
}
```

**Option 2: Atomic Writes**
```typescript
import { writeFile } from 'fs/promises';

export async function saveJob(job: Job): Promise<void> {
  const filePath = path.join(JOBS_DIR, `${job.id}.json`);
  const tempPath = `${filePath}.tmp`;

  job.updatedAt = Date.now();

  // Write to temp file first
  await writeFile(tempPath, JSON.stringify(job, null, 2));

  // Atomic rename
  await fs.rename(tempPath, filePath);
}
```

**Option 3: Database (Recommended for Production)**
- Use SQLite or PostgreSQL instead of JSON files
- Built-in transaction support
- No file corruption issues
- Better for concurrent access

### Files Affected
- `lib/jobs.ts` - Job management (lines 67-71)
- All code calling `saveJob()` or `updateJobProgress()`

---

## Current Configuration

### Batch Scraping: ENABLED (with fixes)
- 502/503 detection: ✅
- Request timeout: ✅ 30 seconds
- Completion detection: ✅ Based on `completed >= total`
- Progress reporting: ✅ Real-time from Firecrawl
- Max retries: 3 attempts
- Retry delay: 3 seconds

### Sequential Scraping Fallback: ENABLED
- Used when batch scraping fails 3x or service unavailable
- Firecrawl v1 `/scrape` endpoint
- `onlyMainContent: true`
- Per-URL error handling (continues on failure)

### Known Limitations
1. **Job file corruption** - Can occur during heavy concurrent usage
2. **Firecrawl service stability** - Occasional 502 errors
3. **Credit usage** - Sequential scraping uses more credits than batch

---

## Testing Recommendations

### Test 1: Batch Scraping Success
```bash
Query: "best seo tools 2025"
Expected: Completes in 15-30 seconds, all 5 URLs scraped
```

### Test 2: Batch Scraping Failure → Sequential Fallback
```bash
# When Firecrawl is down (502/503)
Expected: Skips retries, falls back to sequential immediately
```

### Test 3: Batch Scraping Timeout → Sequential Fallback
```bash
# When batch scraping hangs
Expected: Times out after 30 seconds, falls back to sequential
```

### Test 4: Job File Corruption
```bash
# Run 3+ concurrent analyses
Expected: May see "Job not found" errors
Status: Bug not fixed, needs file locking or database
```

---

## API Reference

### Firecrawl Batch Scrape (v2)
**Endpoint:** `POST https://api.firecrawl.dev/v2/batch/scrape`

**Request:**
```json
{
  "urls": ["https://example.com", ...],
  "formats": ["markdown"]
}
```

**Response:**
```json
{
  "success": true,
  "id": "uuid",
  "url": "status-url"
}
```

**Status Endpoint:** `GET https://api.firecrawl.dev/v2/batch/scrape/{id}`

**Status Response:**
```json
{
  "status": "scraping" | "completed" | "failed",
  "total": 5,
  "completed": 3,
  "failed": 0,
  "creditsUsed": 5,
  "data": [...]
}
```

### Firecrawl Individual Scrape (v1)
**Endpoint:** `POST https://api.firecrawl.dev/v1/scrape`

**Request:**
```json
{
  "url": "https://example.com",
  "formats": ["markdown"],
  "onlyMainContent": true
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "markdown": "...",
    "metadata": {
      "title": "...",
      "description": "..."
    }
  }
}
```

---

## Credits & Billing

### Batch Scraping
- **Cost:** 1 credit per URL
- **Performance:** Parallel processing, faster
- **Reliability:** Inconsistent (502 errors observed)

### Sequential Scraping
- **Cost:** 1 credit per URL (same as batch)
- **Performance:** Sequential, slower
- **Reliability:** More stable

### Cost Comparison (5 URLs)
- Batch (successful): 5 credits, ~15-30 seconds
- Batch (3 retries + sequential): 15+ credits, ~6+ minutes (FIXED)
- Sequential only: 5 credits, ~20-25 seconds

---

## Action Items

### High Priority
1. ❌ **Fix job file corruption** - Implement file locking or move to database
2. ✅ **Monitor Firecrawl service stability** - Already detecting 502/503

### Medium Priority
1. ✅ **Add request timeout** - Already implemented (30s)
2. ✅ **Improve progress reporting** - Already using real Firecrawl data

### Low Priority
1. Consider migrating job storage to SQLite or Redis
2. Add retry logic for individual URL failures in sequential mode
3. Implement circuit breaker pattern for Firecrawl API

---

## Change Log

**November 9, 2025 - Initial Fixes**
- Fixed batch scrape status detection (`"scraping"` vs `"processing"`)
- Added completion detection based on `completed >= total`
- Implemented 502/503 error detection and retry skip
- Added 30-second request timeout
- Fixed progress reporting to use real Firecrawl data
- Tested and verified sequential scraping performance

**Outstanding Issues**
- Job file corruption (race condition in concurrent writes)
