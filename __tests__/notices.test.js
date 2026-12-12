/* eslint-env jest */
const fs = require('fs');
const path = require('path');
const pkg = require('../package.json');

const notices = fs.readFileSync(path.join(__dirname, '../android/app/src/main/assets/THIRD_PARTY_NOTICES.txt'), 'utf8');

// Catches a new or upgraded runtime dependency whose notice was not regenerated.
it('lists every shipped dependency at its installed version (else run `npm run notices`)', () => {
  const shipped = Object.keys(pkg.dependencies);
  const missing = shipped
    .map(d => `${d} ${require(`../node_modules/${d}/package.json`).version} — `)
    .filter(line => !notices.includes(line));
  expect(missing).toEqual([]);
});
