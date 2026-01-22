const ort = require('onnxruntime-node');
const path = require('path');
const fs = require('fs');
const url = require('url');

async function runTest() {
  console.log('🧪 Starting Accuracy Verification Test (Attempt 3)...');

  const MODEL_PATH = 'd:/ccp-phase-1/onnx_models/threat_agent.onnx';
  // IMPORTANT: Convert Windows path to file:// URL
  const TOKENIZER_PATH = url.pathToFileURL('d:\\ccp-phase-1\\onnx_models\\threat_agent_tokenizer\\').href;

  console.log('📂 Tokenizer path:', TOKENIZER_PATH);
  const TEXT = "URGENT: Your account has been hacked! Send bitcoin to recover your funds immediately";

  // 1. Load Tokenizer
  let tokenizer;
  try {
    const transformers = await import('@xenova/transformers');

    // Configure to allow local models
    transformers.env.allowLocalModels = true;
    transformers.env.useBrowserCache = false;

    // Pass the file:// URL !
    tokenizer = await transformers.AutoTokenizer.from_pretrained(TOKENIZER_PATH, {
      local_files_only: true
    });
    console.log('✅ @xenova/transformers loaded successfully');
  } catch (e) {
    console.error('❌ Could not load @xenova/transformers:', e.message);
    return;
  }

  // 2. Tokenize
  const encoded = await tokenizer(TEXT, {
    padding: 'max_length',
    truncation: true,
    max_length: 128,
    return_tensors: false
  });

  const inputIds = new BigInt64Array(encoded.input_ids.map(x => BigInt(x)));
  const attentionMask = new BigInt64Array(encoded.attention_mask.map(x => BigInt(x)));

  // 3. Load Model
  const session = await ort.InferenceSession.create(MODEL_PATH);

  // 4. Run Inference
  const feeds = {
    input_ids: new ort.Tensor('int64', inputIds, [1, 128]),
    attention_mask: new ort.Tensor('int64', attentionMask, [1, 128])
  };

  const results = await session.run(feeds);
  const output = results[session.outputNames[0]]; // usually logits
  const data = output.data;

  console.log(`\n📊 Raw Logits: [${data[0]}, ${data[1]}]`);

  // 5. Softmax
  const maxLogit = Math.max(data[0], data[1]);
  const exp0 = Math.exp(data[0] - maxLogit);
  const exp1 = Math.exp(data[1] - maxLogit);
  const sumExp = exp0 + exp1;
  const prob1 = exp1 / sumExp;

  console.log(`📉 Calculated Threat Probability: ${(prob1 * 100).toFixed(2)}%`); // Should be ~85%
}

runTest();
