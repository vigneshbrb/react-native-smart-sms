# Spec Delta

## Purpose

Makes a freshly received OTP available as a keyboard suggestion so the user can enter it in any app with one tap, without leaving that app.

## ADDED Requirements

### Requirement: Sensitive clipboard OTP
When an OTP is detected and "Keyboard OTP suggestion" is on (default on), the app SHALL place the OTP on the clipboard marked as sensitive, so keyboards that show clipboard suggestions offer it and the system hides it from clipboard previews.

#### Scenario: OTP appears in keyboard
- **WHEN** an OTP SMS arrives while the user is on a login screen in another app using Gboard
- **THEN** the OTP is offered in the keyboard suggestion strip within 2 seconds of the SMS arriving

#### Scenario: Sensitive flag
- **WHEN** the OTP is placed on the clipboard
- **THEN** the system clipboard preview masks the value

### Requirement: Clipboard auto-clear
The app SHALL clear the clipboard 60 seconds after placing an OTP only when it can confirm the clipboard still holds that same OTP. If the OS blocks that check, the app SHALL leave the clipboard unchanged.

#### Scenario: User copied something else
- **WHEN** the user copies other text within 60 seconds of an OTP being placed
- **THEN** the app does not clear or change the clipboard

#### Scenario: Clipboard untouched
- **WHEN** 60 seconds pass, the clipboard still holds the OTP and the app can read it
- **THEN** the clipboard is cleared

#### Scenario: OS blocks clipboard check
- **WHEN** 60 seconds pass and the OS does not let the app read the clipboard
- **THEN** the clipboard is left unchanged

### Requirement: Clipboard OTP can be turned off
The app SHALL provide a setting to turn off automatic clipboard OTP; with it off, the OTP is copied only when the user taps Copy.

#### Scenario: Setting off
- **WHEN** "Keyboard OTP suggestion" is off and an OTP arrives
- **THEN** the clipboard is not changed

### Requirement: Opt-in Autofill inline suggestion
The app SHALL offer an Autofill service that the user can enable from settings. When enabled on Android 11+, it SHALL offer the most recent unexpired OTP as an inline suggestion in the keyboard strip for fields that are one-time-code or numeric PIN fields.

#### Scenario: Autofill enabled
- **WHEN** Smart SMS is the selected Autofill service and the user focuses an OTP field within 10 minutes of an OTP arriving
- **THEN** the keyboard strip shows an inline chip with the OTP and tapping it fills the field

#### Scenario: Autofill not enabled
- **WHEN** the user has not selected Smart SMS as the Autofill service
- **THEN** the app does not change the user's Autofill provider or prompt about it outside settings

### Requirement: Autofill disclosure
Before sending the user to the system Autofill setting, the app SHALL explain that selecting Smart SMS replaces their current Autofill provider (for example a password manager).

#### Scenario: Enabling autofill
- **WHEN** the user taps "Enable Autofill OTP"
- **THEN** a dialog states the provider will be replaced and continues to system settings only if the user confirms

### Requirement: OTP expiry for suggestions
The app SHALL stop offering an OTP for keyboard or Autofill suggestion 10 minutes after it was received.

#### Scenario: Expired OTP
- **WHEN** a field is focused 11 minutes after the last OTP
- **THEN** no OTP suggestion is offered
