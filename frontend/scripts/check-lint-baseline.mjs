// Compares an ESLint JSON report against a baseline count of known problems.
//
// The baseline is 0: every problem that predated CI was fixed in December 2026. A count
// rather than a bare `eslint .` keeps the door open for a deliberate, documented exception,
// but new problems should be fixed, not added to the baseline.
import { readFileSync } from 'node:fs';

const BASELINE = 0;
const report = JSON.parse(readFileSync('eslint-report.json', 'utf8'));

const errors = report.reduce((n, file) => n + file.errorCount, 0);
const warnings = report.reduce((n, file) => n + file.warningCount, 0);
const total = errors + warnings;

for (const file of report) {
  if (file.errorCount || file.warningCount) {
    const name = file.filePath.split('/frontend/').pop();
    console.log(`  ${name}: ${file.errorCount} error(s), ${file.warningCount} warning(s)`);
  }
}
console.log(`\neslint: ${errors} error(s), ${warnings} warning(s) -- total ${total}, baseline ${BASELINE}`);

if (total > BASELINE) {
  console.error(`\nFAIL: ${total - BASELINE} new lint problem(s) introduced.`);
  process.exit(1);
}
if (total < BASELINE) {
  console.log(`\nBelow baseline. Lower BASELINE in this file to ${total} to lock the improvement in.`);
}
