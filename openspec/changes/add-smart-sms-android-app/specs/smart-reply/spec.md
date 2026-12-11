# Spec Delta

## Purpose

Suggests short, relevant replies inside a conversation, generated on the device, so the user can answer with one tap.

## ADDED Requirements

### Requirement: Reply suggestions in thread
When the latest message in a conversation is incoming and from a person (Personal category), the app SHALL show up to 3 reply suggestion chips above the compose box.

#### Scenario: Question received
- **WHEN** a contact sends "Are you coming for dinner tonight?"
- **THEN** up to 3 suggestions such as "Yes", "Sorry, can't make it", "What time?" appear

#### Scenario: Tap suggestion
- **WHEN** the user taps a suggestion
- **THEN** its text is placed in the compose box for review and is not sent automatically

### Requirement: No replies to machine senders
The app SHALL NOT show text reply suggestions for alphanumeric sender IDs or short codes (OTP, Transactions, Promotions, Updates, Spam).

#### Scenario: Bank alert
- **WHEN** the latest message is from "VM-ICICIB"
- **THEN** no text reply chips are shown

### Requirement: Context action chips
For an OTP message the app SHALL show a "Copy code" chip instead of reply suggestions.

#### Scenario: OTP thread
- **WHEN** the user opens a thread whose latest message contains an OTP
- **THEN** a "Copy code" chip is shown and tapping it copies the OTP

### Requirement: On-device suggestions
Suggestions SHALL be generated on the device with no network access, and SHALL appear within 300 ms of opening the thread or receiving the message.

#### Scenario: Offline
- **WHEN** the device has no network
- **THEN** suggestions still appear

### Requirement: Suggestions in notification
The message notification for a Personal message SHALL include an inline Reply action and the same suggestions as system smart-reply choices.

#### Scenario: Reply from notification
- **WHEN** the user taps a suggestion in the notification
- **THEN** the reply is sent and the notification updates to show it

### Requirement: Smart reply can be turned off
The app SHALL provide a setting to turn off reply suggestions.

#### Scenario: Turned off
- **WHEN** smart reply is off
- **THEN** no reply chips appear in threads or notifications
