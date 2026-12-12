/* eslint-env jest */
const {execFileSync} = require('child_process');
const path = require('path');
const {check} = require('../scripts/guard');

const KT = 'android/app/src/main/java/app/smartsms/sms/Probe.kt';
const MANIFEST = 'android/app/src/main/AndroidManifest.xml';

describe('project guards', () => {
  it.each([
    [KT, 'import android.util.Log'],
    [KT, '  Log.d("x", body)'],
    [MANIFEST, '<uses-permission android:name="android.permission.INTERNET" />'],
    ['src/util/probe.ts', "fetch('https://example.com')"],
    ['package.json', '{"dependencies": {"@sentry/react-native": "1"}}'],
    ['android/keystore.properties', ''],
  ])('rejects %s: %s', (file, text) => {
    expect(check(file, text)).not.toHaveLength(0);
  });

  it.each([
    [KT, 'SecureLog.d(TAG, "stored")'],
    ['android/app/src/release/AndroidManifest.xml', '<uses-permission android:name="android.permission.INTERNET" tools:node="remove" />'],
    ['android/app/debug.keystore', ''],
  ])('allows %s: %s', (file, text) => {
    expect(check(file, text)).toHaveLength(0);
  });
});

describe('release protection hook', () => {
  const ask = toolInput =>
    execFileSync(process.execPath, [path.join(__dirname, '../.claude/hooks/protect.js')], {
      input: JSON.stringify({tool_input: toolInput}),
      encoding: 'utf8',
    }).includes('"ask"');

  it.each([
    {command: 'npm run release'},
    {command: 'git push && npm run publish-release'},
    {command: 'bash scripts/release.sh --no-commit'},
    {command: 'gh release delete v1.4.0'},
    {file_path: '/repo/release/BUILD.txt'},
    {file_path: '/repo/android/keystore.properties'},
  ])('asks for %p', input => expect(ask(input)).toBe(true));

  it.each([
    {command: 'cat scripts/release.sh'},
    {command: 'grep -n zip scripts/publish-release.sh'},
    {command: 'gh release view v1.4.0'},
    {command: 'npm test'},
    {file_path: '/repo/src/App.tsx'},
  ])('stays quiet for %p', input => expect(ask(input)).toBe(false));
});
