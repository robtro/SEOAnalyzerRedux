import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';

// Job directory - using .jobs in project root
const JOBS_DIR = path.join(process.cwd(), '.jobs');

export interface Job {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  queries: string[];
  createdAt: number;
  updatedAt: number;
  startedAt?: number;
  completedAt?: number;
  progress: number; // 0-100
  currentQuery?: string;
  currentStep?: string;
  lastCompletedIndex?: number; // For resume logic
  results?: any;
  error?: string;
  fileId?: string; // OpenAI file ID for uploaded analysis
  vectorStoreId?: string; // OpenAI vector store ID
}

/**
 * Initialize jobs directory
 */
export async function initJobsDir(): Promise<void> {
  try {
    await fs.mkdir(JOBS_DIR, { recursive: true });
  } catch (error) {
    console.error('Failed to create jobs directory:', error);
  }
}

/**
 * Generate unique job ID
 */
export function generateJobId(): string {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Create a new job
 */
export async function createJob(queries: string[]): Promise<Job> {
  await initJobsDir();

  const job: Job = {
    id: generateJobId(),
    status: 'pending',
    queries,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    progress: 0,
    lastCompletedIndex: -1,
  };

  await saveJob(job);
  console.log(`[Jobs] Created job ${job.id} with ${queries.length} queries`);
  return job;
}

/**
 * Save job to disk using atomic write to prevent corruption
 */
export async function saveJob(job: Job): Promise<void> {
  const filePath = path.join(JOBS_DIR, `${job.id}.json`);
  const tempPath = `${filePath}.tmp.${Date.now()}.${Math.random().toString(36).slice(2)}`;

  job.updatedAt = Date.now();

  try {
    // Write to temporary file first
    await fs.writeFile(tempPath, JSON.stringify(job, null, 2), 'utf-8');

    // Atomic rename - this is atomic on most filesystems
    // If another process is reading, they get the old or new version, never corrupted
    await fs.rename(tempPath, filePath);
  } catch (error) {
    // Clean up temp file on error
    try {
      await fs.unlink(tempPath);
    } catch {
      // Ignore cleanup errors
    }
    throw error;
  }
}

/**
 * Get job by ID
 */
export async function getJob(jobId: string): Promise<Job | null> {
  try {
    const filePath = path.join(JOBS_DIR, `${jobId}.json`);
    const data = await fs.readFile(filePath, 'utf-8');

    try {
      return JSON.parse(data);
    } catch (parseError) {
      // File is corrupted, log and return null
      console.error(`[Jobs] Corrupted job file detected: ${jobId}.json - ${parseError}`);
      console.error(`[Jobs] Corrupted content (first 200 chars): ${data.slice(0, 200)}`);

      // Optionally: Move corrupted file to .corrupted for debugging
      try {
        await fs.rename(filePath, `${filePath}.corrupted.${Date.now()}`);
        console.log(`[Jobs] Moved corrupted file to backup`);
      } catch {
        // Ignore rename errors
      }

      return null;
    }
  } catch (error) {
    // File doesn't exist or can't be read
    return null;
  }
}

/**
 * Update job status
 */
export async function updateJobStatus(
  jobId: string,
  status: Job['status'],
  updates: Partial<Job> = {}
): Promise<void> {
  const job = await getJob(jobId);
  if (!job) {
    console.warn(`[Jobs] Cannot update status for job ${jobId} - job not found (may have been deleted or corrupted)`);
    return; // Gracefully skip instead of throwing
  }

  job.status = status;
  Object.assign(job, updates);

  if (status === 'processing' && !job.startedAt) {
    job.startedAt = Date.now();
  }
  if (status === 'completed' || status === 'failed') {
    job.completedAt = Date.now();
    job.progress = status === 'completed' ? 100 : job.progress;
  }

  console.log(`[Jobs] Job ${jobId} status: ${status} (progress: ${job.progress}%)`);
  await saveJob(job);
}

/**
 * Update job progress
 */
export async function updateJobProgress(
  jobId: string,
  progress: number,
  currentQuery?: string,
  currentStep?: string
): Promise<void> {
  const job = await getJob(jobId);
  if (!job) {
    console.warn(`[Jobs] Cannot update progress for job ${jobId} - job not found (may have been deleted or corrupted)`);
    return; // Gracefully skip instead of throwing
  }

  job.progress = Math.min(100, Math.max(0, progress));
  if (currentQuery) {
    job.currentQuery = currentQuery;
  }
  if (currentStep) {
    job.currentStep = currentStep;
  }

  await saveJob(job);
}

/**
 * Delete old jobs (cleanup)
 */
export async function cleanupOldJobs(maxAgeMs: number = 24 * 60 * 60 * 1000): Promise<void> {
  try {
    await initJobsDir();
    const files = await fs.readdir(JOBS_DIR);
    const now = Date.now();

    for (const file of files) {
      if (!file.endsWith('.json')) continue;

      const filePath = path.join(JOBS_DIR, file);
      const data = await fs.readFile(filePath, 'utf-8');
      const job: Job = JSON.parse(data);

      if (now - job.updatedAt > maxAgeMs) {
        await fs.unlink(filePath);
        console.log(`[Jobs] Cleaned up old job ${job.id}`);
      }
    }
  } catch (error) {
    console.error('Failed to cleanup old jobs:', error);
  }
}

/**
 * Get all jobs sorted by most recent
 */
export async function getAllJobs(): Promise<Job[]> {
  try {
    await initJobsDir();
    const files = await fs.readdir(JOBS_DIR);
    const jobs: Job[] = [];

    for (const file of files) {
      if (!file.endsWith('.json')) continue;

      try {
        const filePath = path.join(JOBS_DIR, file);
        const data = await fs.readFile(filePath, 'utf-8');
        const job: Job = JSON.parse(data);
        jobs.push(job);
      } catch (parseError) {
        // Skip corrupted job files
        console.warn(`[Jobs] Skipping corrupted job file: ${file}`);
      }
    }

    // Sort by most recent first
    return jobs.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    console.error('Failed to get all jobs:', error);
    return [];
  }
}

export interface RecentQuery {
  query: string;
  jobId: string;
  createdAt: number;
  status: Job['status'];
}

/**
 * Get recent unique queries with their job IDs
 * Returns the most recent job for each unique query
 */
export async function getRecentQueries(limit: number = 50): Promise<RecentQuery[]> {
  const allJobs = await getAllJobs();
  const queryMap = new Map<string, RecentQuery>();

  // Get completed jobs only
  const completedJobs = allJobs.filter(job => job.status === 'completed');

  for (const job of completedJobs) {
    for (const query of job.queries) {
      const normalizedQuery = query.toLowerCase().trim();

      // Only add if we haven't seen this query or if this job is more recent
      if (!queryMap.has(normalizedQuery) ||
          job.createdAt > (queryMap.get(normalizedQuery)?.createdAt || 0)) {
        queryMap.set(normalizedQuery, {
          query: query, // Keep original casing
          jobId: job.id,
          createdAt: job.createdAt,
          status: job.status,
        });
      }
    }
  }

  // Convert to array and sort by most recent, then limit
  return Array.from(queryMap.values())
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, limit);
}
