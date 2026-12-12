---
name: add-native-method
description: Add or change a call between the React Native UI and Kotlin (TurboModule method or event). Use when a feature needs data or an Android API that JS cannot reach.
---

# Add a native method

Change all of these, in order:

1. **Spec**: `src/native/NativeMessages.ts` (messages, data) or `NativeSmsRole.ts` (system, role,
   settings screens). Codegen types only: `number`, `string`, `boolean`, `Object`, `ReadonlyArray`,
   `Promise`. Add a doc comment.
2. **Kotlin**: override it in `android/.../smartsms/rn/MessagesModule.kt` or `SmsRoleModule.kt`.
   - Numbers arrive as `Double`; convert with `.toLong()` / `.toInt()`.
   - Disk or provider work goes in `async(promise) { ... }` (IO executor), never the calling thread.
   - Writes to the SMS store start with `requireRole()`, then emit `changed(threadId)`.
   - Keep the logic itself in `core/` or `data/` so it can be unit tested.
3. **Wrapper**: `src/data/api.ts`, typed with shapes from `types.ts`. Screens call `api`, not the module.
4. **Mock**: `jest.setup.js`.
5. **Test**: JUnit for the Kotlin logic, Jest for the UI behaviour.

Codegen runs during the Gradle build: after a spec change, rebuild with `npm run android` (a Metro reload is
not enough).

Events follow the same path: declare a `CodegenTypes.EventEmitter` in the spec, add a type to
`rn/Events.kt`, and forward it in the module's `listener`.
