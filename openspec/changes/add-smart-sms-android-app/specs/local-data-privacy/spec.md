# Spec Delta

## Purpose

Guarantees that message content, contacts and derived data never leave the device and are protected at rest.

## ADDED Requirements

### Requirement: No network access
The app SHALL NOT declare the INTERNET or ACCESS_NETWORK_STATE permission, in its own manifest or through any merged dependency manifest.

#### Scenario: Release build manifest check
- **WHEN** the release APK's merged manifest is inspected
- **THEN** it contains no INTERNET permission

### Requirement: No analytics or crash reporting
The app SHALL NOT include analytics, advertising, crash-reporting or telemetry SDKs.

#### Scenario: Dependency audit
- **WHEN** the dependency tree of the release build is audited
- **THEN** no analytics, ads, crash-reporting or telemetry library is present

### Requirement: No cloud backup
The app SHALL opt out of Android cloud backup and device-to-device transfer for its own data.

#### Scenario: Backup rules
- **WHEN** the system runs a cloud backup
- **THEN** no Smart SMS app data is included

### Requirement: Encrypted local metadata
App-owned data (categories, OTP records, user corrections, settings) SHALL be stored encrypted at rest with a key held in the Android Keystore.

#### Scenario: Raw file inspection
- **WHEN** the app database file is copied off a rooted device
- **THEN** its contents are not readable without the device-bound key

### Requirement: OTP retention
The app SHALL delete stored OTP values from its own store 10 minutes after receipt. The original SMS stays in the system message store.

#### Scenario: Retention elapsed
- **WHEN** 10 minutes pass after an OTP was detected
- **THEN** the extracted OTP value is removed from app storage

### Requirement: No data shared with other apps
The app SHALL NOT expose message data through exported components except those Android requires of a default SMS app, and those SHALL be protected by the system permissions Android defines for them.

#### Scenario: Exported component audit
- **WHEN** another app tries to query Smart SMS components
- **THEN** it gets no message data unless it holds the system-defined SMS permissions

### Requirement: Logs exclude message content
Release builds SHALL NOT write message text, OTPs, phone numbers or contact names to system logs.

#### Scenario: Logcat check
- **WHEN** an OTP SMS is received on a release build
- **THEN** logcat contains no message text, OTP or phone number from the app
