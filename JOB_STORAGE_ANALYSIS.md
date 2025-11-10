# Job Storage System Analysis & Migration Plan

## Current Implementation

**Storage Method:** File-based JSON storage in `.jobs/` directory

**File Structure:**
- Each job = 1 JSON file (500KB - 1MB per file)
- Atomic writes using temp file + rename pattern
- Includes full scraped content (21-73K words per job)

---

## Identified Performance Bottlenecks

### 1. **`getAllJobs()` Performance Issue** (lib/jobs.ts:207-233)

```typescript
export async function getAllJobs(): Promise<Job[]> {
  const files = await fs.readdir(JOBS_DIR);
  const jobs: Job[] = [];

  for (const file of files) {
    const data = await fs.readFile(filePath, 'utf-8');  // ⚠️ Reads ENTIRE file
    const job: Job = JSON.parse(data);                   // ⚠️ Loads into memory
    jobs.push(job);
  }
  return jobs.sort((a, b) => b.createdAt - a.createdAt);
}
```

**Issues:**
- Reads **ALL** job files from disk every time
- Each job file is **500KB-1MB** (with scraped content)
- Linear memory growth with job count
- No caching mechanism

**Impact by Scale:**
- **100 jobs:** ~100 file reads, **50-100MB memory usage**
- **1,000 jobs:** ~1,000 file reads, **500MB-1GB memory usage**
- **5,000 jobs:** File system directory listing slows down significantly

---

### 2. **`getRecentQueries()` Inefficiency** (lib/jobs.ts:246)

```typescript
export async function getRecentQueries(limit: number = 50): Promise<RecentQuery[]> {
  const allJobs = await getAllJobs();  // ⚠️ Loads ALL jobs just to get 50 queries
  // ... filters in memory ...
}
```

**Problem:** Called for autocomplete dropdown - loads entire dataset to return 50 items

---

### 3. **No Indexing or Query Optimization**

**Current limitations:**
- ❌ Can't query by date range without reading all files
- ❌ Can't filter by status efficiently
- ❌ Can't search by keyword without full scan
- ❌ Can't get job count without reading all files
- ❌ Can't calculate analytics (total cost, popular keywords) without full scan

---

### 4. **File System Limitations**

- Most file systems degrade with **10,000+ files** in one directory
- No atomic multi-file operations
- Risk of inode exhaustion on some systems
- No built-in concurrent access controls

---

### 5. **Storage Inefficiency**

- Stores full scraped content (21-73K words) in every job file
- No compression
- No deduplication (same URL scraped multiple times across jobs)
- Each SERP result stored separately per query

---

## Performance Degradation Timeline

| Job Count | Status | Issues | Memory Usage | Response Time |
|-----------|--------|--------|--------------|---------------|
| **1-50** | ✅ Fine | Current state - works well | < 50MB | < 100ms |
| **50-100** | ⚠️ Noticeable | Autocomplete starts to lag | 50-100MB | 100-500ms |
| **500+** | ❌ Slow | `getAllJobs()` takes 1-2s | 250-500MB | 1-2s |
| **1,000+** | 🔴 Critical | Application sluggish, memory spikes | 500MB-1GB | 2-5s |
| **5,000+** | 💥 Broken | File system listing slow, potential crashes | 2-5GB | > 10s |

---

## Solution Options

### **Option 1: Quick Fix - Metadata Index File**

**Goal:** Optimize current file system without major refactor

**Implementation:**
```typescript
// .jobs/index.json - lightweight metadata only
{
  "lastUpdated": 1762757730965,
  "jobs": [
    {
      "id": "abc123",
      "status": "completed",
      "queries": ["seo tools", "content marketing"],
      "createdAt": 1234567890,
      "completedAt": 1234568000,
      "fileSize": 729000
    }
  ]
}
```

**Changes needed:**
1. Create `updateIndex()` function to maintain index file
2. Modify `saveJob()` to update index atomically
3. Update `getAllJobs()` to read from index
4. Update `getRecentQueries()` to use index

**Benefits:**
- ✅ Fast `getAllJobs()` - only load metadata (< 1MB)
- ✅ Fast autocomplete - no file reads required
- ✅ Can still use files for full job data when needed
- ✅ Minimal code changes
- ✅ No external dependencies

**Limitations:**
- ⚠️ Index file can become large (10K jobs = ~5MB)
- ⚠️ Still limited query capabilities
- ⚠️ Index corruption risk

**Effort:** 2-3 hours
**Good for:** MVP/early stage, 100-1,000 jobs

---

### **Option 2: SQLite Database (Recommended for Production)**

**Goal:** Proper database with indexing, suitable for 100-10,000 jobs

**Schema:**
```sql
CREATE TABLE jobs (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL,
  queries TEXT NOT NULL,  -- JSON array: ["keyword1", "keyword2"]
  created_at INTEGER NOT NULL,
  started_at INTEGER,
  completed_at INTEGER,
  progress INTEGER DEFAULT 0,
  file_path TEXT,  -- Reference to .jobs/{id}.json for full data
  file_id TEXT,    -- OpenAI file ID
  vector_store_id TEXT,
  error TEXT
);

CREATE INDEX idx_status ON jobs(status);
CREATE INDEX idx_created_at ON jobs(created_at DESC);
CREATE INDEX idx_completed_at ON jobs(completed_at DESC);

CREATE TABLE job_queries (
  job_id TEXT NOT NULL,
  query TEXT NOT NULL,
  query_lower TEXT NOT NULL,  -- For case-insensitive search
  created_at INTEGER NOT NULL,
  FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE
);

CREATE INDEX idx_query_lower ON job_queries(query_lower);
CREATE INDEX idx_query_created ON job_queries(created_at DESC);
```

**Hybrid approach:**
- **SQLite** for metadata, queries, filtering, search
- **File system** for large scraped content and full results

**Example queries:**
```typescript
// Get recent queries efficiently
db.prepare(`
  SELECT DISTINCT query, job_id, created_at
  FROM job_queries
  WHERE job_id IN (SELECT id FROM jobs WHERE status = 'completed')
  ORDER BY created_at DESC
  LIMIT 50
`).all();

// Get jobs by date range
db.prepare(`
  SELECT * FROM jobs
  WHERE created_at BETWEEN ? AND ?
  ORDER BY created_at DESC
`).all(startDate, endDate);

// Analytics: most popular keywords
db.prepare(`
  SELECT query_lower, COUNT(*) as count
  FROM job_queries
  GROUP BY query_lower
  ORDER BY count DESC
  LIMIT 10
`).all();
```

**Benefits:**
- ✅ Fast queries with indexes
- ✅ Efficient pagination
- ✅ Analytics queries (popular keywords, usage stats)
- ✅ ACID guarantees
- ✅ Handles 10,000+ jobs easily
- ✅ No external server needed (SQLite = embedded)
- ✅ Better-sqlite3 package has excellent Node.js support

**Libraries:**
- `better-sqlite3` - synchronous, fastest
- `@prisma/client` - type-safe ORM (optional)

**Effort:** 1-2 days
**Good for:** Production, 1,000-10,000 jobs

---

### **Option 3: PostgreSQL (For Scale)**

**Goal:** Enterprise-grade database for high scale or multi-tenant SaaS

**Additional features over SQLite:**
- Full-text search on keywords (using tsvector)
- JSON/JSONB columns for flexible queries
- Better concurrent access handling
- Horizontal scaling capabilities
- Cloud hosting options (Railway, Supabase, Neon)
- Backup/restore tools

**Schema additions:**
```sql
CREATE TABLE jobs (
  -- ... same as SQLite ...
  metadata JSONB,  -- Flexible storage for future fields
  search_vector tsvector  -- Full-text search index
);

CREATE INDEX idx_search ON jobs USING GIN(search_vector);
CREATE INDEX idx_metadata ON jobs USING GIN(metadata);
```

**Full-text search example:**
```sql
SELECT * FROM jobs
WHERE search_vector @@ to_tsquery('english', 'seo & tools')
ORDER BY ts_rank(search_vector, to_tsquery('english', 'seo & tools')) DESC;
```

**Benefits:**
- ✅ All SQLite benefits +
- ✅ Full-text search
- ✅ Better concurrency
- ✅ Cloud-native deployment
- ✅ Scales to millions of jobs

**Effort:** 2-3 days
**Good for:** 10,000+ jobs, multi-tenant, SaaS product

---

## Recommended Migration Path

### **Stage 1: Now (< 100 jobs)**
- ✅ Keep current file system
- ✅ Add automatic cleanup (run daily)

```typescript
// Add to API route or cron job
setInterval(() => {
  cleanupOldJobs(7 * 24 * 60 * 60 * 1000); // Keep 7 days
}, 24 * 60 * 60 * 1000); // Run daily
```

### **Stage 2: Soon (100-500 jobs)**
- 🔧 Implement Option 1: Metadata Index File
- Monitor performance metrics
- Set up alerts for slow queries

### **Stage 3: Later (500-5,000 jobs)**
- 🔧 Migrate to Option 2: SQLite
- Keep file storage for backward compatibility
- Gradual migration of old jobs

### **Stage 4: Scale (5,000+ jobs)**
- 🔧 Consider Option 3: PostgreSQL
- Or optimize SQLite further (WAL mode, read replicas)

---

## Immediate Action Items

### 1. **Add Automatic Cleanup** (Priority: High)

```typescript
// app/api/cleanup/route.ts
export async function GET() {
  await cleanupOldJobs(7 * 24 * 60 * 60 * 1000); // 7 days
  return Response.json({ success: true });
}
```

Set up cron job or use Next.js middleware to call daily.

### 2. **Add Monitoring** (Priority: Medium)

```typescript
// Track performance metrics
const startTime = Date.now();
const jobs = await getAllJobs();
const duration = Date.now() - startTime;

console.log(`[Performance] getAllJobs() took ${duration}ms for ${jobs.length} jobs`);

if (duration > 1000) {
  console.warn('[Performance] getAllJobs() is slow - consider database migration');
}
```

### 3. **Set Job Count Alert** (Priority: Low)

```typescript
const jobCount = (await fs.readdir(JOBS_DIR)).length;

if (jobCount > 100) {
  console.warn(`[Jobs] ${jobCount} jobs in storage - consider implementing metadata index`);
}

if (jobCount > 500) {
  console.error(`[Jobs] ${jobCount} jobs - database migration recommended!`);
}
```

---

## Cost Analysis

### Storage Costs

**Current (File-based):**
- 500KB-1MB per job
- 1,000 jobs = 500MB-1GB disk space
- Free on most hosting (Vercel, Railway include storage)

**SQLite:**
- ~10KB per job metadata (90% reduction)
- 500KB-1MB per job for full data files
- 1,000 jobs = 10MB database + 500MB files
- Minimal cost increase

**PostgreSQL:**
- ~15KB per job (with indexes)
- Additional cloud database cost: $5-20/month
- Better cost efficiency at scale due to compression

### Development Costs

| Option | Development Time | Ongoing Maintenance |
|--------|-----------------|---------------------|
| Status Quo | 0 hours | High (performance issues) |
| Metadata Index | 2-3 hours | Low |
| SQLite | 1-2 days | Very Low |
| PostgreSQL | 2-3 days | Low (managed service) |

---

## Decision Matrix

| Criteria | File System | Metadata Index | SQLite | PostgreSQL |
|----------|-------------|----------------|--------|------------|
| **Performance (< 100 jobs)** | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ |
| **Performance (1000+ jobs)** | ⭐ | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ |
| **Query Flexibility** | ⭐ | ⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ |
| **Setup Complexity** | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐ |
| **Operational Cost** | $0 | $0 | $0 | $5-20/mo |
| **Scalability** | ⭐ | ⭐⭐ | ⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ |
| **Data Integrity** | ⭐⭐⭐ | ⭐⭐⭐ | ⭐⭐⭐⭐⭐ | ⭐⭐⭐⭐⭐ |

---

## Migration Checklist

### Metadata Index Migration (Option 1)

- [ ] Create index file structure
- [ ] Implement `updateIndex()` function
- [ ] Update `saveJob()` to maintain index
- [ ] Modify `getAllJobs()` to read from index
- [ ] Update `getRecentQueries()` to use index
- [ ] Add index validation on startup
- [ ] Test with existing jobs
- [ ] Monitor performance improvements

### SQLite Migration (Option 2)

- [ ] Install `better-sqlite3` package
- [ ] Design database schema
- [ ] Create migration script
- [ ] Implement database wrapper functions
- [ ] Update all job operations to use DB
- [ ] Keep file storage for scraped content
- [ ] Migrate existing jobs (background task)
- [ ] Add database backup strategy
- [ ] Test concurrent access
- [ ] Monitor query performance

### PostgreSQL Migration (Option 3)

- [ ] Set up cloud PostgreSQL instance
- [ ] Install `pg` or `@prisma/client`
- [ ] Design schema with JSONB support
- [ ] Create migration scripts
- [ ] Implement connection pooling
- [ ] Update all job operations
- [ ] Set up automated backups
- [ ] Configure read replicas (if needed)
- [ ] Load testing
- [ ] Monitor database metrics

---

## Key Takeaways

1. **Current system works well < 100 jobs** - no immediate action needed
2. **Add cleanup job now** - prevent unlimited growth
3. **Monitor performance** - set alerts at 100, 500, 1000 jobs
4. **Plan migration at 100-500 jobs** - metadata index or SQLite
5. **File storage is OK** for large scraped content - don't move to DB

---

## References

- [better-sqlite3 Documentation](https://github.com/WiseLibs/better-sqlite3)
- [Prisma ORM](https://www.prisma.io/)
- [PostgreSQL Full-Text Search](https://www.postgresql.org/docs/current/textsearch.html)
- [Node.js File System Performance](https://nodejs.org/api/fs.html)

---

**Last Updated:** 2025-01-10
**Current Job Count:** ~15 jobs
**Status:** ✅ File system performing well
