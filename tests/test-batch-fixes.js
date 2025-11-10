// Test batch scrape with proposed fixes
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const apiKey = process.env.FIRECRAWL_API_KEY;

async function testBatchScrapeWithFixes() {
  console.log('Testing batch scrape with FIXES applied...\n');

  const urls = [
    'https://example.com',
    'https://httpbin.org/html',
    'https://www.iana.org/domains/reserved'
  ];

  console.log('='.repeat(70));
  console.log('FIX #1: Removed onlyMainContent parameter');
  console.log('FIX #2: Added "scraping" to status checks');
  console.log('FIX #3: Added total/completed/creditsUsed fields');
  console.log('='.repeat(70) + '\n');

  // FIXED: Removed onlyMainContent
  const request = {
    urls,
    formats: ['markdown'],
    // onlyMainContent: true,  // ❌ REMOVED - not supported in v2
  };

  console.log('📤 Submitting batch scrape request...');
  console.log('Request body:', JSON.stringify(request, null, 2));

  // Submit batch job
  const response = await fetch('https://api.firecrawl.dev/v2/batch/scrape', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('❌ Failed to submit batch job:', errorText);
    return;
  }

  const batchData = await response.json();
  console.log('\n✅ Batch job created:', {
    success: batchData.success,
    id: batchData.id,
    url: batchData.url
  });

  if (!batchData.success || !batchData.id) {
    console.error('❌ Failed to create batch job');
    return;
  }

  const batchId = batchData.id;
  console.log(`\n📊 Polling status for batch job: ${batchId}`);
  console.log('='.repeat(70) + '\n');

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

    if (!statusResponse.ok) {
      console.error(`❌ Failed to check batch status: ${statusResponse.statusText}`);
      return;
    }

    const statusData = await statusResponse.json();

    // FIXED: Now checking for 'scraping' status
    const statusEmoji =
      statusData.status === 'completed' ? '✅' :
      statusData.status === 'scraping' ? '🔄' :
      statusData.status === 'failed' ? '❌' :
      '❓';

    console.log(
      `${statusEmoji} [${elapsed}s] Poll #${pollCount}: ` +
      `status="${statusData.status}" | ` +
      `total=${statusData.total || 0} | ` +
      `completed=${statusData.completed || 0} | ` +
      `failed=${statusData.failed || 0} | ` +
      `credits=${statusData.creditsUsed || 0}`
    );

    // FIXED: Added check for 'scraping' status
    if (statusData.status === 'completed') {
      console.log('\n' + '='.repeat(70));
      console.log('✅ BATCH JOB COMPLETED SUCCESSFULLY!');
      console.log('='.repeat(70));
      console.log(`\n📊 Final Stats:`);
      console.log(`   - Total time: ${elapsed}s`);
      console.log(`   - Total URLs: ${statusData.total || 0}`);
      console.log(`   - Completed: ${statusData.completed || 0}`);
      console.log(`   - Failed: ${statusData.failed || 0}`);
      console.log(`   - Credits used: ${statusData.creditsUsed || 0}`);
      console.log(`   - Results: ${statusData.data?.length || 0} URLs scraped`);
      console.log(`   - Expires at: ${statusData.expiresAt || 'N/A'}`);

      if (statusData.data && statusData.data.length > 0) {
        console.log(`\n📄 Sample result from first URL:`);
        const first = statusData.data[0];
        console.log(`   - URL: ${first.metadata?.sourceURL || 'N/A'}`);
        console.log(`   - Title: ${first.metadata?.title || 'N/A'}`);
        console.log(`   - Markdown length: ${first.markdown?.length || 0} chars`);
      }

      return { success: true, statusData };
    } else if (statusData.status === 'failed') {
      console.log('\n' + '='.repeat(70));
      console.log('❌ BATCH JOB FAILED');
      console.log('='.repeat(70));
      console.log('Status data:', JSON.stringify(statusData, null, 2));
      return { success: false, statusData };
    } else if (statusData.status === 'scraping') {
      // FIXED: Now properly handling 'scraping' status
      const progress = statusData.total > 0
        ? Math.round((statusData.completed / statusData.total) * 100)
        : 0;
      console.log(`   Progress: ${progress}% (${statusData.completed}/${statusData.total})`);
    } else {
      console.log(`   ⚠️  Unknown status: "${statusData.status}"`);
    }

    await new Promise(resolve => setTimeout(resolve, pollInterval));
  }

  console.log('\n' + '='.repeat(70));
  console.log('❌ BATCH JOB TIMED OUT');
  console.log('='.repeat(70));
  console.log(`Total time: ${((Date.now() - startTime) / 1000).toFixed(1)}s`);
  console.log(`Total polls: ${pollCount}`);
  return { success: false, error: 'timeout' };
}

testBatchScrapeWithFixes()
  .then(result => {
    if (result?.success) {
      console.log('\n✅ TEST PASSED: Fixes work correctly!');
      process.exit(0);
    } else {
      console.log('\n❌ TEST FAILED: Batch scrape did not complete');
      process.exit(1);
    }
  })
  .catch(error => {
    console.error('\n💥 TEST ERROR:', error);
    process.exit(1);
  });
