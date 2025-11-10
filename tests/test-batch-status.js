// Test batch scrape status polling
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const apiKey = process.env.FIRECRAWL_API_KEY;

async function testBatchStatus() {
  console.log('Creating batch scrape job...\n');

  const urls = [
    'https://example.com',
    'https://httpbin.org/html',
    'https://www.google.com'
  ];

  const request = {
    urls,
    formats: ['markdown'],
    onlyMainContent: true,
  };

  // Submit batch job
  const response = await fetch('https://api.firecrawl.dev/v2/batch/scrape', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });

  const batchData = await response.json();
  console.log('Batch job created:', batchData);

  if (!batchData.success || !batchData.id) {
    console.error('Failed to create batch job');
    return;
  }

  const batchId = batchData.id;
  console.log(`\nPolling status for batch job: ${batchId}\n`);

  // Poll for completion
  const maxWait = 120000; // 2 minutes
  const pollInterval = 3000; // 3 seconds
  const startTime = Date.now();
  let pollCount = 0;

  while (Date.now() - startTime < maxWait) {
    pollCount++;
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

    const statusResponse = await fetch(
      `https://api.firecrawl.dev/v2/batch/scrape/${batchId}`,
      {
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        }
      }
    );

    const statusData = await statusResponse.json();
    console.log(`[${elapsed}s] Poll #${pollCount}: status=${statusData.status}, total=${statusData.total || 0}, completed=${statusData.completed || 0}, failed=${statusData.failed || 0}`);

    if (statusData.status === 'completed') {
      console.log('\n✓ Batch job completed!');
      console.log(`Total time: ${elapsed}s`);
      console.log(`Results: ${statusData.data?.length || 0} URLs scraped`);
      return;
    } else if (statusData.status === 'failed') {
      console.log('\n✗ Batch job failed!');
      console.log('Status data:', JSON.stringify(statusData, null, 2));
      return;
    }

    await new Promise(resolve => setTimeout(resolve, pollInterval));
  }

  console.log('\n✗ Batch job timed out after 2 minutes');
  console.log(`Total polls: ${pollCount}`);
}

testBatchStatus();
