// PostToolUse (Edit/Write): run the project guards, and ESLint for JS/TS, on the edited file.
// Exit 2 sends the problems back to Claude so it fixes them.
'use strict';
const {execFileSync} = require('child_process');
const fs = require('fs');
const path = require('path');
const guard = require('../../scripts/guard');

const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const file = input.tool_input?.file_path;
if (!file) process.exit(0);
const rel = guard.relative(file);
if (rel.startsWith('..') || rel.startsWith('.claude/')) process.exit(0);

const problems = guard.run([rel]);
const eslint = path.join(guard.ROOT, 'node_modules/eslint/bin/eslint.js');
if (/\.(tsx?|jsx?)$/.test(rel) && fs.existsSync(eslint) && fs.existsSync(file)) {
  try {
    execFileSync(process.execPath, [eslint, '--quiet', rel], {cwd: guard.ROOT, encoding: 'utf8', stdio: 'pipe'});
  } catch (e) {
    problems.push(e.stdout || e.stderr);
  }
}
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(2);
}
