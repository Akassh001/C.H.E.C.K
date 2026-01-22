const axios = require('axios');

async function run() {
  try {
    console.log('1. Testing GET /api/channels');
    const getRes = await axios.get('http://localhost:8000/api/channels');
    console.log('GET Status:', getRes.status);
    console.log('GET Data:', getRes.data);

    console.log('2. Testing POST /api/channels');
    const postRes = await axios.post('http://localhost:8000/api/channels', {
      name: '@debug_auto_test'
    });
    console.log('POST Status:', postRes.status);
    console.log('POST Data:', postRes.data);

  } catch (e) {
    console.error('Test Failed!');
    if (e.response) {
      console.error('Status:', e.response.status);
      console.error('Data:', e.response.data);
    } else {
      console.error(e.message);
    }
  }
}

run();
