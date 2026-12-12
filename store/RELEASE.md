# Releasing to Google Play

## One-time setup (you)

1. Create a Google Play developer account at play.google.com/console ($25, ID verification).
2. Create the app: name "HushMS", default language, App, Free.
3. Keep the upload key safe: `smartsms-upload.jks` + `keystore.properties` (sent to you separately, never in git).
   Put both in `android/` locally. Play App Signing holds the real app-signing key; if you lose the upload key,
   Google can reset it.
4. Privacy policy URL: https://github.com/vigneshbrb/react-native-smart-sms/blob/main/store/privacy-policy.md

## Signing GitHub releases

`npm run release` needs a private key. Create one once, keep it and its password out of git, and back both up:
losing it means users cannot update.

```bash
keytool -genkeypair -v -keystore android/smartsms-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
```

Then create `android/keystore.properties` with `storeFile=../smartsms-upload.jks`, `storePassword`,
`keyAlias=upload` and `keyPassword`. An app already installed from a debug-signed release must be uninstalled
before the newly signed one will install.

## Build the bundle

```bash
cd android && ./gradlew bundleRelease
```

Output: `android/app/build/outputs/bundle/release/app-release.aab`. The build fails if the manifest gains a
network permission or a permission outside the allowed set.

Before each new upload, raise `versionCode` (and `versionName`) in `android/app/build.gradle`.

Package name: `app.hushms`. An app's package name can never change after the first upload.

**Internal testing first:** Testing → Internal testing → create a release, upload the `.aab`, add your own Google
account as a tester, and open the opt-in link on the phone.

## Play Console steps

1. **App content:** fill in Privacy policy, Ads, App access, Content rating, Target audience and Data safety
   (`store/data-safety.md`), plus the SMS permissions declaration (`store/sms-permissions-declaration.md`, needs
   the demo video).
2. **Main store listing:** paste from `store/listing.md`, then upload the icon, feature graphic and screenshots.
3. **Testing → Closed testing:** create a track, upload the `.aab`, add testers. New personal developer
   accounts need **12+ testers opted in for 14 days** before production access.
4. **Production:** apply for production access, promote the release, then submit for review. SMS-permission
   apps get manual review, often several days.

## Before you submit

- [ ] App tested on a real phone (OnePlus 13): onboarding, OTP notification, keyboard OTP, categories, smart reply,
      switching back to the old SMS app
- [ ] `e2e/run.sh` passes on the `oneplus13` emulator
- [ ] Screenshots captured
- [ ] Demo video recorded
- [ ] Support email set in the listing
