#!/usr/bin/env node
// Writes the licenses of everything that ships inside the APK. Run after changing dependencies:
//   npm run notices        (needs the Android SDK; builds a release JS bundle and asks Gradle what it links)
// Fails on any license that is not permissive, so a copyleft dependency cannot slip in unnoticed.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const {execFileSync} = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'android/app/src/main/assets/THIRD_PARTY_NOTICES.txt');
const ALLOWED = new Set(['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', '0BSD', 'BSL-1.0', 'CC0-1.0', 'Unlicense']);

// Native code compiled into the .so files, which no package manager lists.
const VENDORED = [
  ['Folly', 'Apache-2.0'], ['glog', 'BSD-3-Clause', 'glog'], ['double-conversion', 'BSD-3-Clause', 'double-conversion'],
  ['{fmt}', 'MIT', 'fmt'], ['fast_float', 'Apache-2.0'], ['Boost', 'BSL-1.0', 'boost'], ['Yoga', 'MIT', 'yoga'],
  ['Hermes', 'MIT', 'hermes'], ['Fresco', 'MIT', 'fresco'], ['SQLCipher (includes SQLite, public domain)', 'BSD-3-Clause', 'sqlcipher'],
  ['LibTomCrypt (inside SQLCipher), public domain', 'Unlicense'], ['LLVM libc++', 'Apache-2.0'], ['Material Design icon paths', 'Apache-2.0'], ['Bolts', 'MIT', 'bolts'],
];

const run = (cmd, args, cwd = ROOT) => execFileSync(cmd, args, {cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
const text = file => fs.readFileSync(file, 'utf8').replace(/\r/g, '').trim();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'notices-'));

/** npm packages that are really in the JS bundle. */
function npmPackages() {
  const map = path.join(tmp, 'bundle.map');
  run('npx', ['react-native', 'bundle', '--platform', 'android', '--dev', 'false', '--entry-file', 'index.js',
    '--bundle-output', path.join(tmp, 'bundle.js'), '--sourcemap-output', map]);
  const dirs = new Set();
  const walk = m => {
    for (const s of m.sources ?? []) {
      const hit = /^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(s);
      if (hit) dirs.add(path.resolve(ROOT, hit[1]));
    }
    for (const section of m.sections ?? []) walk(section.map);
  };
  walk(JSON.parse(fs.readFileSync(map, 'utf8')));
  return [...dirs].map(dir => {
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    const file = fs.readdirSync(dir).find(f => /^(licen[cs]e|copying)/i.test(f));
    const license = typeof pkg.license === 'string' ? pkg.license : pkg.license?.type;
    return {name: `${pkg.name} ${pkg.version}`, license, text: file ? text(path.join(dir, file)) : ''};
  });
}

function findPom(group, name, version) {
  const base = path.join(os.homedir(), '.gradle/caches/modules-2/files-2.1', group, name, version);
  if (!fs.existsSync(base)) return null;
  for (const hash of fs.readdirSync(base)) {
    const pom = path.join(base, hash, `${name}-${version}.pom`);
    if (fs.existsSync(pom)) return fs.readFileSync(pom, 'utf8');
  }
  return null;
}

function spdx(licenseName) {
  if (/apache/i.test(licenseName)) return 'Apache-2.0';
  if (/\bMIT\b/i.test(licenseName)) return 'MIT';
  if (/BSD.*3|3.clause/i.test(licenseName)) return 'BSD-3-Clause';
  if (/BSD/i.test(licenseName)) return 'BSD-2-Clause';
  return licenseName;
}

// Artifacts whose POM names no license (checked by hand against their repositories).
const UNDECLARED = [
  [/^androidx\.|^com\.google\.(guava|code\.findbugs|errorprone|ai\.edge)|^org\.jetbrains/, 'Apache-2.0'],
  [/^com\.facebook\./, 'MIT'],
  [/^net\.zetetic:/, 'BSD-3-Clause'],
];

function mavenLicense(id) {
  if (id.startsWith('com.parse.bolts:')) return 'MIT'; // POM says BSD, but the repository's LICENSE is MIT
  let [group, name, version] = id.split(':');
  for (let depth = 0; depth < 4; depth++) {
    const pom = findPom(group, name, version);
    if (!pom) break;
    const block = /<licenses>([\s\S]*?)<\/licenses>/.exec(pom)?.[1];
    const declared = block && /<name>([^<]+)<\/name>/.exec(block)?.[1];
    if (declared) return spdx(declared.trim());
    const parent = /<parent>([\s\S]*?)<\/parent>/.exec(pom)?.[1];
    if (!parent) break;
    [group, name, version] = ['groupId', 'artifactId', 'version'].map(t => new RegExp(`<${t}>([^<]+)`).exec(parent)?.[1]);
  }
  return UNDECLARED.find(([group_]) => group_.test(id))?.[1];
}

/** Java/Kotlin/native artifacts Gradle links into the release build. */
function mavenArtifacts() {
  const init = path.join(tmp, 'list.gradle');
  fs.writeFileSync(init, `allprojects { tasks.register("listShipped") { doLast {
    if (project.name != "app") return
    project.configurations.releaseRuntimeClasspath.incoming.resolutionResult.allComponents.each {
      if (it.id instanceof org.gradle.api.artifacts.component.ModuleComponentIdentifier) println "SHIPPED " + it.id.displayName
    } } } }\n`);
  return run('./gradlew', ['-q', '--init-script', init, ':app:listShipped'], path.join(ROOT, 'android'))
    .split('\n').filter(l => l.startsWith('SHIPPED ')).map(l => l.slice(8).trim()).sort()
    .filter(id => !/-bom:/.test(id)) // version lists, no code
    .map(id => ({name: id, license: mavenLicense(id)}));
}

function main() {
  const npm = npmPackages().sort((a, b) => a.name.localeCompare(b.name));
  const maven = mavenArtifacts();
  const vendored = VENDORED.map(([name, license, file]) => ({
    name, license, text: file ? text(path.join(__dirname, 'license-texts', `${file}.txt`)) : '',
  }));

  const bad = [...npm, ...maven, ...vendored].filter(d => !ALLOWED.has(d.license));
  if (bad.length) {
    console.error(`Unknown or non-permissive licenses:\n${bad.map(d => `  ${d.name}: ${d.license}`).join('\n')}`);
    process.exit(1);
  }

  const lines = [
    'Smart SMS — third-party software notices',
    'Smart SMS itself is licensed under Apache-2.0. It includes the software below, each under its own license.',
    'The Apache License 2.0 text is at the end of this file and applies to every entry marked Apache-2.0.',
    'Generated by scripts/third-party-notices.js; do not edit.',
    '',
  ];
  const list = (title, items) => {
    lines.push(`== ${title} ==`, ...items.map(d => `${d.name} — ${d.license}`), '');
  };
  list('JavaScript packages', npm);
  list('Android libraries', maven);
  list('Compiled-in native code and assets', vendored);
  lines.push(
    '== Data files ==',
    'OkHttp includes the Public Suffix List (okhttp3/internal/publicsuffix), under the Mozilla Public License 2.0:',
    'https://mozilla.org/MPL/2.0/ — source: https://publicsuffix.org/list/public_suffix_list.dat',
    '',
  );
  lines.push('== Copyright notices and license texts ==', '');
  // Packages from one repository share a license file: print each text once, under all its owners.
  const texts = new Map();
  for (const d of [...npm, ...vendored]) if (d.text) texts.set(d.text, [...(texts.get(d.text) ?? []), d.name]);
  for (const [body, names] of texts) lines.push(`--- ${names.join(', ')} ---`, body, '');
  lines.push('--- Apache License 2.0 ---', text(path.join(ROOT, 'LICENSE')), '');
  fs.writeFileSync(OUT, lines.join('\n'));
  console.log(`${path.relative(ROOT, OUT)}: ${npm.length} JavaScript, ${maven.length} Android, ${vendored.length} native`);
  const textless = npm.filter(d => !d.text).map(d => d.name);
  if (textless.length) console.log(`No license file in the package (license named only): ${textless.join(', ')}`);
}

try {
  main();
} finally {
  fs.rmSync(tmp, {recursive: true, force: true});
}
