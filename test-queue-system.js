/**
 * Test Firecrawl queue system with 8 concurrent jobs
 * Verifies that we never exceed 5 concurrent Firecrawl operations
 */

const BASE_URL = 'http://localhost:3000';

// 8 users with different queries
const users = [
  { id: 'User1', queries: ['best headphones 2024'] },
  { id: 'User2', queries: ['top gaming chairs'] },
  { id: 'User3', queries: ['best standing desks'] },
  { id: 'User4', queries: ['top mechanical keyboards'] },
  { id: 'User5', queries: ['best monitors 2024'] },
  { id: 'User6', queries: ['top webcams'] },
  { id: 'User7', queries: ['best desk lamps'] },
  { id: 'User8', queries: ['top ergonomic mice'] }
];

async function createJob(userId, queries) {
  console.log(`[${userId}] Creating job with queries: ${queries.join(', ')}`);

  const response = await fetch(`${BASE_URL}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ queries })
  });

  if (!response.ok) {
    throw new Error(`Failed to create job for ${userId}: ${response.statusText}`);
  }

  const data = await response.json();
  console.log(`[${userId}] Job created: ${data.jobId}`);
  return data.jobId;
}

async function getQueueStatus() {
  try {
    const response = await fetch(`${BASE_URL}/api/queue/status`);
    if (!response.ok) return null;
    return await response.json();
  } catch (error) {
    return null;
  }
}

async function getJobStatus(jobId) {
  try {
    const response = await fetch(`${BASE_URL}/api/jobs/${jobId}`);
    if (!response.ok) return null;
    return await response.json();
  } catch (error) {
    return null;
  }
}

async function monitorQueueAndJobs(jobMap) {
  const maxQueueSize = { value: 0 };
  const completedJobs = new Set();

  console.log('\n' + '='.repeat(100));
  console.log('QUEUE MONITORING - Watching Firecrawl concurrency (Max allowed: 5)');
  console.log('='.repeat(100));

  while (completedJobs.size < users.length) {
    // Get queue status
    const queueStatus = await getQueueStatus();

    if (queueStatus) {
      // Track maximum queue size observed
      if (queueStatus.active > maxQueueSize.value) {
        maxQueueSize.value = queueStatus.active;
      }

      // Display queue status
      const bar = '█'.repeat(queueStatus.active) + '░'.repeat(queueStatus.max - queueStatus.active);
      console.log(`\n[QUEUE] Active: ${queueStatus.active}/${queueStatus.max} ${bar}`);

      if (queueStatus.active > 5) {
        console.error(`\n⚠️  WARNING: Queue exceeded limit! Active: ${queueStatus.active}`);
      }

      // Show active operations
      if (queueStatus.locks && queueStatus.locks.length > 0) {
        console.log('Active operations:');
        queueStatus.locks.forEach(lock => {
          const age = Math.floor((Date.now() - lock.timestamp) / 1000);
          console.log(`  • Job ${lock.jobId.substring(0, 8)}: ${lock.operation} (${age}s)`);
        });
      }
    }

    // Check job statuses
    console.log('\nJob Statuses:');
    for (const [userId, jobId] of Object.entries(jobMap)) {
      const job = await getJobStatus(jobId);
      if (!job) continue;

      const statusSymbol =
        job.status === 'completed' ? '✓' :
        job.status === 'failed' ? '✗' :
        job.status === 'processing' ? '⟳' : '○';

      console.log(`  ${statusSymbol} [${userId}] ${job.status.padEnd(10)} ${job.progress}% - ${job.currentStep || ''}`);

      if (job.status === 'completed' || job.status === 'failed') {
        completedJobs.add(userId);
      }
    }

    // Wait before next check
    await new Promise(resolve => setTimeout(resolve, 3000));
  }

  console.log('\n' + '='.repeat(100));
  console.log('TEST RESULTS');
  console.log('='.repeat(100));
  console.log(`Maximum concurrent Firecrawl operations observed: ${maxQueueSize.value}`);
  console.log(`Limit respected: ${maxQueueSize.value <= 5 ? '✓ YES' : '✗ NO'}`);
  console.log(`All jobs completed: ${completedJobs.size}/${users.length}`);
  console.log('='.repeat(100) + '\n');

  return maxQueueSize.value <= 5;
}

async function testQueue() {
  console.log('='.repeat(100));
  console.log('Testing Firecrawl Queue System with 8 Concurrent Jobs');
  console.log('='.repeat(100));

  try {
    // Create all 8 jobs concurrently
    console.log('\n--- Creating 8 jobs simultaneously ---\n');
    const jobPromises = users.map(user =>
      createJob(user.id, user.queries)
        .then(jobId => ({ userId: user.id, jobId }))
    );

    const jobs = await Promise.all(jobPromises);
    const jobMap = Object.fromEntries(jobs.map(j => [j.userId, j.jobId]));

    console.log('\n--- All jobs created! Starting queue monitoring ---');

    // Monitor queue and jobs
    const queueRespected = await monitorQueueAndJobs(jobMap);

    if (queueRespected) {
      console.log('✓ Queue system test PASSED - Firecrawl concurrency limit respected');
      process.exit(0);
    } else {
      console.error('✗ Queue system test FAILED - Firecrawl concurrency limit exceeded');
      process.exit(1);
    }

  } catch (error) {
    console.error('\n✗ Test failed with error:', error.message);
    process.exit(1);
  }
}

testQueue();
