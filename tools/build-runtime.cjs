// Run after npm ci. Output is code only: no template, certificates, IDs or fonts.
const fs = require('node:fs');
const path = require('node:path');
const parts = ['pdf-lib/dist/pdf-lib.min.js', '@pdf-lib/fontkit/dist/fontkit.umd.min.js'];
const output = parts.map(p => fs.readFileSync(require.resolve(p), 'utf8').replace(/\/\/# sourceMappingURL=.*$/gm, '')).join('\n');
fs.writeFileSync(path.join(__dirname, '../apps-script/PdfRuntime.gs'), output);
console.log('Built pinned PDF runtime. Install in Apps Script; keep font and template private.');
