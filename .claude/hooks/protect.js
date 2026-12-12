// PreToolUse: ask the person before anything touches releases or signing, which are the maintainer's.
'use strict';
const fs = require('fs');

const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const {file_path: file = '', command = ''} = input.tool_input ?? {};

// Only where a command starts, so reading or searching the release scripts does not prompt.
const RELEASE_COMMAND =
  /(^|[;&|\n(])\s*(npm run (publish-)?release\b|(bash |sh )?(\.\/)?scripts\/(publish-)?release\.sh|gh release (create|delete|delete-asset|edit|upload)\b)/;

let reason = '';
if (/(^|\/)release\/(SmartSMS[^/]*|BUILD\.txt)$|keystore\.properties$|\.(jks|keystore)$/.test(file.replace(/\\/g, '/'))) {
  reason = `${file} is a release or signing file.`;
} else if (RELEASE_COMMAND.test(command)) {
  reason = 'This builds or publishes a release, which only the maintainer does.';
}

if (reason) {
  console.log(JSON.stringify({
    hookSpecificOutput: {hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: reason},
  }));
}
