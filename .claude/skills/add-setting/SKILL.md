---
name: add-setting
description: Add a user setting (on/off toggle or a fixed list of choices) that is stored natively and shown on the Settings screen.
---

# Add a setting

**Toggle**
1. `data/Settings.kt`: key constant, typed getter with its default, add to `KEYS` and `all()`.
2. `src/data/types.ts`: add to `AppSettings`.
3. `src/screens/Settings.tsx`: add a `row(key, title, description)` in the right `List.Section`.
4. `jest.setup.js`: add the default to the `getSettings` mock.

**Fixed choices**
1. `core/ChoiceSetting.kt`: declare a `ChoiceSetting(key, default, allowed)`.
2. `data/Settings.kt`: include it in `setChoice` and `choices()`.
3. `src/data/types.ts` / `api.ts`: typed getter and setter (see `setThreadZoom`, `setGesture`).
4. UI: see `components/GestureSettingsSection.tsx`.

Native code reads the same `Settings` class, so background behaviour (notifications, OTP) can honor it with no
JS running. Settings live in the encrypted `settings` table: a new key needs no migration.

Defaults should be the private, least surprising option. Test the default and unknown-value cases
(`ChoiceSettingTest.kt`).
