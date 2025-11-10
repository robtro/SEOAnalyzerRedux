// Test batch scrape API call
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

const apiKey = process.env.FIRECRAWL_API_KEY;

async function testBatchScrape() {
  console.log('Testing batch scrape with current parameters...\n');

  const urls = [
    'https://example.com',
    'https://httpbin.org/html'
  ];

  // Test 1: Current implementation (with onlyMainContent)
  console.log('Test 1: WITH onlyMainContent parameter');
  const request1 = {
    urls,
    formats: ['markdown'],
    onlyMainContent: true,
  };

  console.log('Request body:', JSON.stringify(request1, null, 2));

  try {
    const response1 = await fetch('https://api.firecrawl.dev/v2/batch/scrape', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request1),
    });

    const text1 = await response1.text();
    console.log('Status:', response1.status);
    console.log('Response:', text1);

    if (response1.ok) {
      console.log('✓ Success!\n');
    } else {
      console.log('✗ Failed!\n');
    }
  } catch (error) {
    console.error('✗ Error:', error.message, '\n');
  }

  // Test 2: Without onlyMainContent
  console.log('\nTest 2: WITHOUT onlyMainContent parameter');
  const request2 = {
    urls,
    formats: ['markdown'],
  };

  console.log('Request body:', JSON.stringify(request2, null, 2));

  try {
    const response2 = await fetch('https://api.firecrawl.dev/v2/batch/scrape', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request2),
    });

    const text2 = await response2.text();
    console.log('Status:', response2.status);
    console.log('Response:', text2);

    if (response2.ok) {
      console.log('✓ Success!');
    } else {
      console.log('✗ Failed!');
    }
  } catch (error) {
    console.error('✗ Error:', error.message);
  }
}

testBatchScrape();
