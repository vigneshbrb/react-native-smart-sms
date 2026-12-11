# Spec Delta

## Purpose

Finds one-time passwords in incoming SMS and shows them prominently in the notification bar so the user can read or copy them without opening the app.

## ADDED Requirements

### Requirement: OTP extraction
The app SHALL detect a 4 to 8 character numeric or alphanumeric code in an incoming SMS when the message also contains an OTP keyword (OTP, code, verification, passcode, PIN, one-time, or equivalents in Hindi and other supported languages).

#### Scenario: Numeric OTP
- **WHEN** an SMS reads "123456 is your OTP for login. Do not share it."
- **THEN** the app extracts "123456" as the OTP

#### Scenario: Alphanumeric OTP
- **WHEN** an SMS reads "Use code G-482913 to verify your account"
- **THEN** the app extracts "G-482913" and the copyable value is "482913" unless the service requires the prefix

#### Scenario: Not an OTP
- **WHEN** an SMS reads "Your order 456789 has shipped"
- **THEN** no OTP is extracted

### Requirement: Ignore look-alike numbers
The app SHALL NOT treat amounts, dates, times, phone numbers, account-number fragments or order IDs as OTPs.

#### Scenario: Amount and OTP in one message
- **WHEN** an SMS reads "OTP 845210 for txn of Rs 12,500.00 on card XX4321"
- **THEN** only "845210" is extracted

### Requirement: Highlighted OTP notification
The app SHALL post a high-priority heads-up notification for an OTP message, with the OTP in large bold text in the title, the sender name, and a Copy action.

#### Scenario: OTP arrives
- **WHEN** an OTP SMS arrives
- **THEN** a heads-up notification shows the code as the title, for example "845210", and the sender below it
- **AND** a "Copy" action button is shown

#### Scenario: Copy from notification
- **WHEN** the user taps "Copy" on the OTP notification
- **THEN** the OTP is copied to the clipboard and a brief confirmation shows

### Requirement: OTP notification on lock screen
The OTP notification SHALL hide the code on a locked device unless the user enables "Show OTP on lock screen" in settings.

#### Scenario: Locked device default
- **WHEN** an OTP arrives while the device is locked and the setting is off
- **THEN** the lock screen shows "OTP from <sender>" without the code

### Requirement: OTP notification expiry
The app SHALL dismiss the OTP notification automatically after 10 minutes, or earlier when the user copies the code or opens the message.

#### Scenario: Auto dismiss
- **WHEN** 10 minutes pass after an OTP notification was posted
- **THEN** the notification is removed while the message stays in the inbox

### Requirement: OTP highlight in thread
The app SHALL highlight a detected OTP inside the message bubble with a tap-to-copy chip.

#### Scenario: Copy from thread
- **WHEN** the user taps the OTP chip in a message bubble
- **THEN** the OTP is copied to the clipboard
