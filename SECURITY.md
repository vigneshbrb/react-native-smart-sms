# Security

## Reporting a vulnerability

Please report it privately: on the repository's **Security** tab, choose **Report a vulnerability**. If that
button is not there, open an issue that only asks for a private contact, with no details. Never put real
messages, phone numbers or codes in a report.

Only the latest version gets fixes.

## Known issue: releases up to 1.4.0 use the public debug key

Those APKs are signed with `android/app/debug.keystore`, which is in this repository. Anyone can sign an APK
with it that Android accepts as an update, giving it the app's SMS access and data.

- Install APKs only from this repository's Releases page, or build the app yourself.
- From 1.5.0, releases are signed with a private key. Uninstall an older app before installing it.
- A genuine APK has this signing certificate SHA-256 (check with `apksigner verify --print-certs`):
  `289b3e09a01304dfcdc11190b6909cbfb5dd7e8f173569c7048865ae3457bd80` Messages stay
  in Android's SMS store; categories and settings are reset.

## What the app protects, and what it does not

- No network permission, so the app cannot send data anywhere. The release build fails if one appears.
- App metadata is encrypted with SQLCipher under an Android Keystore key. Messages themselves live in Android's
  SMS store, which other apps with SMS permission can read.
- A new OTP is copied to the clipboard (on by default, cleared after 60 seconds when still unchanged). Some
  keyboards and clipboard tools can read it.
- With the Autofill option on, the latest OTP is offered to any app's field that looks like an OTP field. Check
  which app you are in before tapping it.
