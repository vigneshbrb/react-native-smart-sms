# Spec Delta

## Purpose

Defines which permissions the app asks for, when and why, and how it coexists with other apps without changing their behavior.

## ADDED Requirements

### Requirement: Permission set
The app SHALL request only: default SMS role (which covers SMS/MMS send, receive and read), READ_CONTACTS, POST_NOTIFICATIONS and READ_PHONE_STATE (only to list the active SIMs and their service state for dual-SIM sending; granted with the SMS role). It SHALL NOT request location, storage, phone-call, microphone, camera, accessibility or overlay permissions.

#### Scenario: Manifest audit
- **WHEN** the release merged manifest is inspected
- **THEN** only SMS/MMS, READ_CONTACTS, POST_NOTIFICATIONS, READ_PHONE_STATE and RECEIVE_BOOT_COMPLETED permissions are listed

### Requirement: Onboarding order with rationale
On first launch the app SHALL show a short screen explaining each permission before asking: default SMS role first, then notifications, then contacts.

#### Scenario: First launch
- **WHEN** the user opens the app for the first time
- **THEN** each system permission prompt is preceded by a one-line explanation of why it is needed

### Requirement: Graceful denial
The app SHALL keep working when contacts or notifications are denied, show what is limited, and link to system settings to grant later.

#### Scenario: Notifications denied
- **WHEN** notification permission is denied
- **THEN** the app shows a banner that OTP alerts are off with a button to open system settings

### Requirement: No impact on other apps
The app SHALL NOT change other apps' settings, clipboard content (except its own OTP), Autofill provider, keyboard, or notifications, and SHALL NOT run persistent foreground services.

#### Scenario: Clipboard owned by another app
- **WHEN** another app's text is on the clipboard and no OTP arrives
- **THEN** Smart SMS never reads or modifies the clipboard

#### Scenario: Battery
- **WHEN** the app is idle in the background for 24 hours
- **THEN** it holds no wake locks or foreground services and is woken only by SMS broadcasts

### Requirement: Role loss handling
If another app becomes the default SMS app, Smart SMS SHALL stop writing to the message store, stop posting new-message notifications and show a prompt to restore the role when next opened.

#### Scenario: Role taken by another app
- **WHEN** the user makes another app the default SMS app
- **THEN** Smart SMS posts no duplicate notifications for new SMS
