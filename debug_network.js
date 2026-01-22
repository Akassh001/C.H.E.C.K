const dns = require('dns');

console.log('--- Network Diagnostics ---');

// 1. Check DNS Resolution
console.log('1. Testing DNS Resolution for Supabase...');
dns.lookup('zmjbzgwwlzerffqnopgu.supabase.co', (err, address, family) => {
  if (err) {
    console.error('❌ DNS Lookup Failed:', err.message);
  } else {
    console.log(`✅ DNS Lookup Successful: ${address} (IPv${family})`);
  }
});

// 2. Check Fetch Connectivity
async function checkConnectivity() {
  console.log('\n2. Testing HTTP Connectivity...');

  // Check Google (General Internet)
  try {
    console.log('   Pinging google.com...');
    await fetch('https://www.google.com', { method: 'HEAD' });
    console.log('   ✅ Google is reachable.');
  } catch (e) {
    console.error('   ❌ Google is unreachable:', e.message);
  }

  // Check Supabase
  try {
    console.log('   Pinging Supabase Project...');
    const response = await fetch('https://zmjbzgwwlzerffqnopgu.supabase.co', { method: 'HEAD' });
    console.log(`   ✅ Supabase is reachable (Status: ${response.status})`);
  } catch (e) {
    console.error('   ❌ Supabase is unreachable:', e.cause || e.message);
  }
}

checkConnectivity();
