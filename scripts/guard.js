#!/usr/bin/env node
// Fast checks for the project's privacy and theming rules (see CLAUDE.md).
// Used by `npm run verify`, the git pre-commit hook and the Claude Code hook.
//   node scripts/guard.js            every tracked and new source file
//   node scripts/guard.js a.kt b.ts  only these
'use strict';
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const TELEMETRY = /firebase|crashlytics|analytics|sentry|bugsnag|appcenter|amplitude|mixpanel|segment|admob|appsflyer|onesignal|datadog|newrelic|instabug|clevertap/i;

const RULES = [
  {
    files: /^android\/app\/src\/main\/java\/.*\.(kt|java)$/,
    skip: /\/core\/SecureLog\.kt$/,
    line: /\bandroid\.util\.Log\b|(^|[^.\w])Log\.[vdiwe]\(/,
    message: 'use core/SecureLog: release builds must not log, and never log message content',
  },
  {
    files: /^android\/app\/src\/(main|release)\/AndroidManifest\.xml$/,
    line: /android\.permission\.(INTERNET|ACCESS_NETWORK_STATE)(?![^>]*tools:node="remove")/,
    message: 'the app must have no network permission',
  },
  {files: /^src\/.*\.tsx?$/, line: /\bfetch\(|new (XMLHttpRequest|WebSocket)\b/, message: 'the app is offline: no network calls'},
];

function check(rel, text) {
  const out = [];
  for (const rule of RULES) {
    if (!rule.files.test(rel) || rule.skip?.test(rel)) continue;
    text.split('\n').forEach((l, i) => {
      if (rule.line.test(l)) out.push(`${rel}:${i + 1}: ${rule.message}`);
    });
  }
  if (rel === 'package.json') {
    const pkg = JSON.parse(text);
    for (const dep of Object.keys({...pkg.dependencies, ...pkg.devDependencies})) {
      if (TELEMETRY.test(dep)) out.push(`${rel}: "${dep}" looks like telemetry, which is not allowed`);
    }
  }
  if (/(^|\/)keystore\.properties$|\.jks$|\.keystore$/.test(rel) && rel !== 'android/app/debug.keystore') {
    out.push(`${rel}: signing files must never be committed`);
  }
  return out;
}

const relative = f => path.relative(ROOT, path.resolve(f)).split(path.sep).join('/');

function allFiles() {
  return execFileSync('git', ['ls-files', '-co', '--exclude-standard'], {cwd: ROOT, encoding: 'utf8'})
    .split('\n').filter(Boolean);
}

/** read: how to get a file's text, so the pre-commit hook can check what is staged. */
function run(files, read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8')) {
  return files.flatMap(rel => {
    let text;
    try {
      text = read(rel);
    } catch {
      return []; // deleted or not a file
    }
    return check(rel, text);
  });
}

module.exports = {run, check, relative, ROOT};

if (require.main === module) {
  const args = process.argv.slice(2);
  const staged = args[0] === '--staged';
  const git = a => execFileSync('git', a, {cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
  const problems = staged
    ? run(git(['diff', '--cached', '--name-only', '--diff-filter=ACMR']).split('\n').filter(Boolean), rel => git(['show', `:${rel}`]))
    : run(args.length ? args.map(relative) : allFiles());
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
}
