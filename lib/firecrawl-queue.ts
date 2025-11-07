import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';

// Queue directory - track active Firecrawl operations
const QUEUE_DIR = path.join(process.cwd(), '.firecrawl-queue');

// Maximum concurrent Firecrawl operations (Firecrawl limit is 5)
const MAX_CONCURRENT_OPERATIONS = 5;

// Timeout for stale locks (if a process crashes)
const LOCK_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes

interface QueueLock {
  id: string;
  jobId: string;
  timestamp: number;
  operation: string;
}

/**
 * Initialize queue directory
 */
async function initQueueDir(): Promise<void> {
  try {
    await fs.mkdir(QUEUE_DIR, { recursive: true });
  } catch (error) {
    console.error('[Queue] Failed to create queue directory:', error);
  }
}

/**
 * Generate unique operation ID
 */
function generateOperationId(): string {
  return crypto.randomBytes(8).toString('hex');
}

/**
 * Get all active locks
 */
async function getActiveLocks(): Promise<QueueLock[]> {
  try {
    await initQueueDir();
    const files = await fs.readdir(QUEUE_DIR);
    const locks: QueueLock[] = [];
    const now = Date.now();

    for (const file of files) {
      if (!file.endsWith('.lock')) continue;

      try {
        const filePath = path.join(QUEUE_DIR, file);
        const data = await fs.readFile(filePath, 'utf-8');
        const lock: QueueLock = JSON.parse(data);

        // Remove stale locks
        if (now - lock.timestamp > LOCK_TIMEOUT_MS) {
          console.log(`[Queue] Removing stale lock: ${lock.id}`);
          await fs.unlink(filePath).catch(() => {});
          continue;
        }

        locks.push(lock);
      } catch (error) {
        // Skip corrupted lock files
        continue;
      }
    }

    return locks;
  } catch (error) {
    console.error('[Queue] Failed to get active locks:', error);
    return [];
  }
}

/**
 * Acquire a slot in the queue
 * Waits until a slot is available if queue is full
 */
export async function acquireSlot(jobId: string, operation: string = 'batch-scrape'): Promise<string> {
  const operationId = generateOperationId();
  const maxWaitTime = 30 * 60 * 1000; // 30 minutes max wait
  const pollInterval = 2000; // Check every 2 seconds
  const startTime = Date.now();

  console.log(`[Queue] Job ${jobId} requesting slot for ${operation} (opId: ${operationId})`);

  while (Date.now() - startTime < maxWaitTime) {
    const activeLocks = await getActiveLocks();

    if (activeLocks.length < MAX_CONCURRENT_OPERATIONS) {
      // Slot available, acquire it
      const lock: QueueLock = {
        id: operationId,
        jobId,
        timestamp: Date.now(),
        operation,
      };

      const lockPath = path.join(QUEUE_DIR, `${operationId}.lock`);
      await fs.writeFile(lockPath, JSON.stringify(lock, null, 2));

      console.log(`[Queue] Job ${jobId} acquired slot ${operationId} (${activeLocks.length + 1}/${MAX_CONCURRENT_OPERATIONS})`);
      return operationId;
    }

    // Queue is full, wait
    const waitTime = Date.now() - startTime;
    console.log(
      `[Queue] Job ${jobId} waiting for slot... (${activeLocks.length}/${MAX_CONCURRENT_OPERATIONS} active, waited ${Math.floor(waitTime / 1000)}s)`
    );

    await new Promise(resolve => setTimeout(resolve, pollInterval));
  }

  throw new Error(`Queue timeout: Failed to acquire slot after ${maxWaitTime / 1000} seconds`);
}

/**
 * Release a slot in the queue
 */
export async function releaseSlot(operationId: string): Promise<void> {
  try {
    const lockPath = path.join(QUEUE_DIR, `${operationId}.lock`);
    await fs.unlink(lockPath);
    console.log(`[Queue] Released slot ${operationId}`);
  } catch (error) {
    // Lock file may have already been removed (stale lock cleanup)
    console.warn(`[Queue] Failed to release slot ${operationId}:`, error);
  }
}

/**
 * Get queue status
 */
export async function getQueueStatus(): Promise<{
  active: number;
  max: number;
  available: number;
  locks: QueueLock[];
}> {
  const locks = await getActiveLocks();
  return {
    active: locks.length,
    max: MAX_CONCURRENT_OPERATIONS,
    available: MAX_CONCURRENT_OPERATIONS - locks.length,
    locks,
  };
}

/**
 * Execute a function with queue control
 * Automatically acquires and releases slots
 */
export async function withQueue<T>(
  jobId: string,
  operation: string,
  fn: () => Promise<T>
): Promise<T> {
  let operationId: string | null = null;

  try {
    operationId = await acquireSlot(jobId, operation);
    const result = await fn();
    return result;
  } finally {
    if (operationId) {
      await releaseSlot(operationId);
    }
  }
}
