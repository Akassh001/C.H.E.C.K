const axios = require('axios');

async function testFlow() {
  console.log('=== Testing Live Feed Data Flow ===\n');

  // 1. Send a test scan (like the worker does)
  console.log('1. Sending test message to /api/scan...');
  try {
    const scanRes = await axios.post('http://localhost:8000/api/scan', {
      text: 'TEST MESSAGE: This is a live feed integration test from script.',
      channel: 'telegram:test_channel'
    });
    console.log('   Status:', scanRes.status);
    console.log('   Risk Score:', scanRes.data.risk_score);
    console.log('   Verdict:', scanRes.data.verdict);
  } catch (e) {
    console.error('   FAILED:', e.response?.data || e.message);
    return;
  }

  // 2. Fetch recent scans (like the dashboard does)
  console.log('\n2. Fetching /api/recent...');
  try {
    const recentRes = await axios.get('http://localhost:8000/api/recent');
    console.log('   Total items returned:', recentRes.data.length);
    if (recentRes.data.length > 0) {
      console.log('   Latest item:', JSON.stringify(recentRes.data[0], null, 2));
    }
  } catch (e) {
    console.error('   FAILED:', e.response?.data || e.message);
  }

  console.log('\n=== Test Complete ===');
}

testFlow();
