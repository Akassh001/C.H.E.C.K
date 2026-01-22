const fs = require('fs');
const path = require('path');

const srcDir = 'd:/ccp-phase-1/onnx_models/threat_agent_tokenizer';
const destDir = 'd:/ccp-phase-1/backend-js/tokenizer_model';

console.log(`Copying from ${srcDir} to ${destDir}...`);

if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
}

const files = fs.readdirSync(srcDir);
for (const file of files) {
  const srcFile = path.join(srcDir, file);
  const destFile = path.join(destDir, file);
  fs.copyFileSync(srcFile, destFile);
  console.log(`Copied ${file}`);
}

console.log('Done!');
