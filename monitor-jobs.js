/**
 * Monitor specific job IDs
 */

const jobs = [
  { id: '9b2cfb7b5f72584153e89bbfa5bf0610', user: 'User1', query: 'best running shoes' },
  { id: '9c21fa71b7ddb9b82dfddfc2a20ea496', user: 'User2', query: 'top coffee makers' },
  { id: '918b9fcae62f6a53a39d47de6c3be694', user: 'User3', query: 'best laptops 2024' }
];

const BASE_URL = 'http://localhost:3000';

async function checkJobStatus(job) {
  try {
    const response = await fetch(`${BASE_URL}/api/jobs/${job.id}`);
    if (!response.ok) {
      return { ...job, error: `HTTP ${response.status}` };
    }
    const data = await response.json();
    return { ...job, ...data };
  } catch (error) {
    return { ...job, error: error.message };
  }
}

async function monitorJobs() {
  console.clear();
  console.log('='.repeat(80));
  console.log('Concurrent Job Monitoring');
  console.log('='.repeat(80));
  console.log('');

  const statuses = await Promise.all(jobs.map(checkJobStatus));

  statuses.forEach(status => {
    console.log(`[${status.user}] ${status.query}`);
    console.log(`  Job ID: ${status.id}`);

    if (status.error) {
      console.log(`  ERROR: ${status.error}`);
    } else {
      console.log(`  Status: ${status.status}`);
      console.log(`  Progress: ${status.progress}%`);
      if (status.currentStep) {
        console.log(`  Step: ${status.currentStep}`);
      }
    }
    console.log('');
  });

  const allComplete = statuses.every(s => s.status === 'completed' || s.status === 'failed');

  if (allComplete) {
    console.log('='.repeat(80));
    console.log('All jobs completed!');
    console.log('='.repeat(80));

    const successCount = statuses.filter(s => s.status === 'completed').length;
    console.log(`\nResult: ${successCount}/${statuses.length} jobs completed successfully\n`);

    process.exit(0);
  } else {
    console.log('Checking again in 2 seconds...');
    setTimeout(monitorJobs, 2000);
  }
}

monitorJobs();
