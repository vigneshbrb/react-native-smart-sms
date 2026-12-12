# Contributing

Fork, branch, build your feature, open a pull request against `main`.

## Set up

You need Node ≥ 22.11, JDK 17 and the Android SDK (details in the [README](README.md)).
Git LFS is optional: without it `release/` holds small pointer files, which is fine for development.

```bash
npm install
```

```bash
echo "sdk.dir=$ANDROID_HOME" > android/local.properties
```

Optional pre-commit hook (guards and lint on what you commit):

```bash
npm run hooks
```

## Check your work

```bash
npm run verify
```

```bash
npm run verify:android
```

For UI or SMS behaviour, try it on an emulator too: `scripts/avd-oneplus13.sh`, `npm start`,
`npm run android`, then `scripts/send-sms.sh HDFCBK "845210 is your OTP"`.

## What a pull request needs

- One feature or fix, with tests for the logic it adds.
- No network access, telemetry or new permissions. The full list of rules is in [CLAUDE.md](CLAUDE.md);
  it applies to people too.
- Screenshots (light and dark) for UI changes, with made-up messages only.
- A line under `## Unreleased` in `CHANGELOG.md` for user-visible changes.
- No version bump and no changes to `release/`: the maintainer releases.

## Bigger features

Describe the feature first as an OpenSpec change so it can be discussed before you build it:

```bash
npm install -g @fission-ai/openspec
```

It adds `openspec/changes/<name>/` with a proposal, design, specs and tasks. Open an issue or a draft pull
request with just that folder.

## License

Smart SMS is licensed under [Apache-2.0](LICENSE). What you contribute is under the same license (section 5),
so only send work you have the right to share. If you add, remove or upgrade a dependency, run
`npm run notices` and commit the result; copyleft licenses are rejected.

## Using Claude Code

The repo is set up for it. Open the folder and accept the workspace trust prompt after reading
`.claude/settings.json`:

- `CLAUDE.md` gives it the architecture and rules.
- Skills in `.claude/skills/`: `verify-change`, `add-native-method`, `add-setting`, `tune-detection`,
  `run-on-emulator`, and the `openspec-*` workflow.
- Hooks run the guards after each edit and ask before anything touches releases or signing.
- Personal preferences go in `.claude/settings.local.json` (gitignored).
