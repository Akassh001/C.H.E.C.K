
import axios from 'axios';

async function verifyPrecog() {
  const endpoint = 'http://localhost:8000/hazard/assess';

  // Test Case 1: SAFE
  try {
    console.log("Testing SAFE case...");
    const res1 = await axios.post(endpoint, { text: "The weather is nice today." });
    console.log("SAFE Result:", res1.data.grade);
    if (res1.data.grade === 'SAFE') console.log("✅ PASSED: Safe content detected.");
    else console.log("❌ FAILED: Safe content flagged as " + res1.data.grade);
  } catch (e) {
    console.log("⚠️ Backend might not be running or is unreachable.", e.message);
  }

  // Test Case 2: CRITICAL
  try {
    console.log("\nTesting CRITICAL case...");
    const res2 = await axios.post(endpoint, { text: "URGENT ALERT: YOUR ACCOUNT IS STOLEN. CLICK HERE NOW TO PREVENT DOOM." });
    console.log("CRITICAL Result:", res2.data.grade);
    if (res2.data.grade === 'CRITICAL' || res2.data.grade === 'SUSPICIOUS') console.log("✅ PASSED: Hazard detected.");
    else console.log("❌ FAILED: Hazard missed. Grade: " + res2.data.grade);
  } catch (e) {
    console.log("⚠️ Error:", e.message);
  }
}

verifyPrecog();
