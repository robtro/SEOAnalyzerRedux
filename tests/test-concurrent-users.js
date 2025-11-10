/**
 * Test script to simulate 3 concurrent users
 * Tests SerpAPI handling and job ID tracking
 */

const BASE_URL = 'http://localhost:3000';

// Simulate 3 different users with different queries
const users = [
  { id: 'User1', queries: ['best running shoes'] },
  { id: 'User2', queries: ['top coffee makers'] },
  { id: 'User3', queries: ['best laptops 2024'] }
];

async function createJob(userId, queries) {
  console.log(`\n[${userId}] Creating job with queries: ${queries.join(', ')}`);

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

async function pollJobStatus(userId, jobId) {
  console.log(`[${userId}] Starting to poll job ${jobId}`);

  let attempts = 0;
  const maxAttempts = 120; // 2 minutes max (120 * 1 second)

  while (attempts < maxAttempts) {
    const response = await fetch(`${BASE_URL}/api/jobs/${jobId}`);

    if (!response.ok) {
      throw new Error(`Failed to get status for ${userId}: ${response.statusText}`);
    }

    const data = await response.json();
    const status = data.status;
    const progress = data.progress || 0;

    console.log(`[${userId}] Job ${jobId} - Status: ${status}, Progress: ${progress}%`);

    if (status === 'completed') {
      console.log(`[${userId}] ✓ Job completed successfully!`);
      return { success: true, jobId, data };
    }

    if (status === 'failed') {
      console.log(`[${userId}] ✗ Job failed: ${data.error}`);
      return { success: false, jobId, error: data.error };
    }

    // Wait 1 second before next poll
    await new Promise(resolve => setTimeout(resolve, 1000));
    attempts++;
  }

  console.log(`[${userId}] ✗ Job timed out after ${maxAttempts} seconds`);
  return { success: false, jobId, error: 'Timeout' };
}

async function testConcurrentUsers() {
  console.log('='.repeat(60));
  console.log('Testing 3 Concurrent Users');
  console.log('='.repeat(60));

  const startTime = Date.now();

  try {
    // Step 1: Create all jobs concurrently
    console.log('\n--- Phase 1: Creating jobs for all users ---');
    const jobPromises = users.map(user =>
      createJob(user.id, user.queries)
        .then(jobId => ({ userId: user.id, jobId }))
    );

    const jobs = await Promise.all(jobPromises);
    console.log('\n--- All jobs created successfully ---');

    // Step 2: Poll all jobs concurrently
    console.log('\n--- Phase 2: Monitoring job progress ---');
    const statusPromises = jobs.map(job =>
      pollJobStatus(job.userId, job.jobId)
    );

    const results = await Promise.all(statusPromises);

    // Step 3: Report results
    const endTime = Date.now();
    const totalTime = ((endTime - startTime) / 1000).toFixed(2);

    console.log('\n' + '='.repeat(60));
    console.log('Test Results Summary');
    console.log('='.repeat(60));
    console.log(`Total time: ${totalTime} seconds\n`);

    results.forEach((result, index) => {
      const user = users[index];
      console.log(`${user.id}:`);
      console.log(`  Job ID: ${result.jobId}`);
      console.log(`  Status: ${result.success ? '✓ SUCCESS' : '✗ FAILED'}`);
      if (!result.success) {
        console.log(`  Error: ${result.error}`);
      }
      console.log('');
    });

    const successCount = results.filter(r => r.success).length;
    console.log(`\nOverall: ${successCount}/${results.length} jobs completed successfully`);
    console.log('='.repeat(60));

  } catch (error) {
    console.error('\n✗ Test failed with error:', error.message);
    process.exit(1);
  }
}

// Run the test
testConcurrentUsers();
