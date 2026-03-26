const ts = require('typescript');
const fs = require('fs');
const path = require('path');

const configPath = path.resolve(__dirname, 'tsconfig.json');
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const opts = config.compilerOptions || {};
opts.noEmit = true;
opts.skipLibCheck = true;

const files = [
  'src/services/report.service.ts',
  'src/controllers/report.controller.ts',
  'src/services/genome.service.ts',
  'src/controllers/genome.controller.ts',
  'src/app.module.ts'
];

const program = ts.createProgram(files, opts);
const diagnostics = ts.getPreEmitDiagnostics(program);

if (diagnostics.length === 0) {
  console.log('BUILD CHECK: All files compile successfully!');
} else {
  diagnostics.forEach(d => {
    const fn = d.file ? d.file.fileName : 'unknown';
    const msg = ts.flattenDiagnosticMessageText(d.messageText, '\n');
    const line = d.file && d.start ? d.file.getLineAndCharacterOfPosition(d.start).line + 1 : '?';
    console.log(`${fn}:${line} - ${msg}`);
  });
  console.log(`\nTotal errors: ${diagnostics.length}`);
}
