// Checks that the tree evaluator shipped in web/app.js reproduces the
// Python model's predictions stored in model.json ("checks").
// Usage: node tests/parity.mjs dist/model.json
import { readFileSync } from 'node:fs';

const M = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const src = readFileSync(new URL('../web/app.js', import.meta.url), 'utf8');
const body = src.match(/^function adjust\(x\)\{.*\}$/m);
if (!body) throw new Error('adjust() not found in web/app.js');
const adjust = new Function('M', body[0] + '; return adjust;')(M);

let worst = 0;
for (const [x, expected] of M.checks) worst = Math.max(worst, Math.abs(adjust(x) - expected));
console.log(`${M.checks.length} checks, max difference ${worst.toExponential(2)}`);
if (!(worst < 1e-6)) process.exit(1);
