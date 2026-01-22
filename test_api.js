const axios = require('axios');

async function testRoutes() {
  try {
    console.log('Testing /api/channels...');
    const res = await axios.get('http://localhost:8000/api/channels');
    console.log('Success!', res.data);

    // Add dummy
    // console.log('Adding channel...');
    // await axios.post('http://localhost:8000/api/channels', { name: '@debug_temp' });

  } catch (error) {
    if (error.response) {
      console.error('Error Status:', error.response.status);
      console.error('Error Data:', error.response.data);
      console.error('URL tried:', error.config.url);
    } else {
      console.error('Error:', error.message);
    }
  }
}

testRoutes();
