# Changelog

Each version is published on the GitHub Releases page with the notes below. Only the latest release has a download: an arm64 APK, plus a zip for apps that refuse `.apk` attachments. `npm run release` builds and commits the APK; `npm run publish-release` creates the GitHub release from the matching section here. Add a section for a new version before running them.

## 1.5.1 — 2026-12-12

A new name and icon: Smart SMS is now HushMS.

### Improved
- Renamed to HushMS. The Android package is now `app.hushms`, so it installs next to an older Smart SMS instead of updating it. Set HushMS as your default SMS app, then remove the old one. Your messages stay on the phone; category corrections and settings do not carry over.
- New icon: a privacy shield holding two conversation bubbles. It takes your launcher's shape, follows themed icons, and has dark-mode colors. The notification icon matches.

## 1.5.0 — 2026-12-12

Signed with a private key, and safer replies.

**Before installing:** if you have version 1.4.0 or earlier, uninstall it first. Your messages stay on the phone; categories and app settings reset.

### Security
- A link from another app can no longer change which number a conversation replies to or calls.
- Releases must be signed with a private key. Versions up to 1.4.0 were signed with the public Android debug key; see SECURITY.md.
- Updated the database encryption library (SQLCipher 4.12.0 to 4.21.0) and Okio.

### Behind the scenes
- Apache-2.0 license, third-party notices and a security policy.
- Contributor guide, Claude Code skills and hooks, `npm run verify` and pull request checks.

## 1.4.0 — 2026-12-12

Money alerts you can trust: bank messages are never hidden, and a second charge is called out.

### New
- **Possible duplicate debits and credits are flagged.** When the same amount moves again within 30 minutes on the same account and merchant, both alerts get an amber "⚠ Possible duplicate debit" chip. The available balance confirms when money really moved twice.
- **Warning in the notification.** A new alert that looks like a second charge says so right away, for example "Possible duplicate: ₹500 debited again at SWIGGY, 2 min after the last one", while you can still call your bank.
- **Resent alerts are recognised.** If the bank sends the same alert twice (same reference number, or the balance did not change), it is labelled "Same alert sent again" instead of raising an alarm.
- **Refunds are linked to their debit.** A refund or reversal shows "Refund of an earlier debit", and the debit shows "Reversed · ₹X back". Tap any of these chips to jump to the related message.
- **Daily money summary.** Days with two or more transactions get a line such as "Today · 2 debits ₹2,450 · 1 credit ₹500". A resent alert is counted once.

### Improved
- **Transaction alerts are never grouped.** "+N similar" grouping no longer applies to debits, credits or refunds, and a transaction ends any group, so a collapsed card can never hide one.
- The app now shows its real version (1.4.0) in Android's app info.

### Behind the scenes
- `npm run release` runs every test, builds the arm64 release APK and commits it with a zip and checksums to `release/`. The files are stored in Git LFS, so the repository stays small.

## 1.3.0 — 2026-12-12

Handle messages straight from the notification.

### New
- **Reply, Mark as read and Delete in the notification.** Delete removes only the new messages shown, never the whole conversation.
- **iOS-style conversation notification.** Expanding it shows the recent conversation from both sides. After you reply it shows "You: …" and then dismisses itself.
- **Smart reply chips in the notification**, with "Okay", "Thanks!" and "Talk to you later" when nothing more specific fits.
- **"Message not sent" notification** when a reply from the notification fails, so you can open the chat and retry.

### Improved
- Reply from the notification now works for any phone-number sender that isn't spam, not only personal contacts.
- Partial text selection in a message now shows the selection handles reliably.
- If the on-device reply model fails, suggestions fall back to keywords instead of disappearing.

## 1.2.0 — 2026-12-12

A better conversation view.

### New
- **Tappable links**: web addresses, short links, emails and phone numbers in messages open with a tap.
- **Select part of a message** to copy just a word, code or number. Long-press the time under a bubble to select the whole message.
- **Zoom the conversation text** with two fingers or from the "Text size" menu (0.8× to 2×). The level is remembered.
- **Similar messages grouped**: repeated alerts, offers and OTPs from one sender collapse into one card with "+N similar", which expands in place. Personal chats only group identical messages, three or more in a row.

## 1.1.0 — 2026-12-11

Everyday messaging, made faster.

### New
- **Smart contact picker**: find people by name, initials (`vk` → Vijay Kumar) or digits, with recent and frequent contacts first.
- **One conversation per company**: sender IDs such as `JD-HDFCBK-S`, `AX-HDFCBK` and `HDFCBK` show as one "HDFC Bank" chat. Can be turned off in Settings.
- **Hold to select and swipe gestures**: select messages to copy, share, delete (with Undo), forward or see details; swipe to reply, delete or mark read. Swipe actions can be changed or turned off in Settings → Gestures.
- **Call from the chat** with one tap (opens your phone app; no call permission needed).
- **Send from SIM 1 or SIM 2** on dual-SIM phones, defaulting to the SIM you last used with that person.
- **Do Not Disturb mode**: optional auto-reply while your phone is in Do Not Disturb, and notifications only from people you choose. OTPs always come through.
- **Send animations** for sending, sent and delivered (off when reduced motion is on).

### Improved
- The app follows Android's font size, display size and bold text settings everywhere.
- The OTP copy button only shows while the code is still valid.

### Fixed
- Undo after deleting did not work; the delete went through at once.
- Mark as unread on a company conversation now covers all of its sender IDs.
- Do Not Disturb auto-replies go out from the SIM the message arrived on.

## 1.0.0 — 2026-12-11

The first version of Smart SMS: a privacy-first SMS app for Android.

### Highlights
- **Default SMS app**: receive, send (long messages, delivery status, retry), delete, search and view MMS.
- **OTPs first**: a heads-up notification with the code and a Copy button, hidden on the lock screen by default. The code is offered to your keyboard and cleared from the clipboard after 60 seconds.
- **Automatic categories** on the device: Personal, OTP, Transactions, Updates, Promotions and Spam, each with its own accessible colour and icon.
- **Smart replies** for personal chats, suggested on the device.
- **Inbox tools**: select all, bulk delete, mark as read and move to another category.
- **Accessible**: TalkBack labels, 48 dp touch targets, 200% text size and reduced motion.
- **Private by design**: no internet permission, no analytics and no cloud backup. Everything stays on your phone, and the app's own data (codes, categories) is encrypted.
