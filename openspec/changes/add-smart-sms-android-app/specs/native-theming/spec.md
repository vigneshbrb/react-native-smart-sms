# Spec Delta

## Purpose

Makes the app look and feel like part of the phone's OS by taking colors, fonts, dark mode and component styling from the system instead of a custom brand theme.

## ADDED Requirements

### Requirement: System dynamic color
On Android 12+, the app SHALL take its color palette from the system wallpaper-based dynamic colors (Material You). On older versions it SHALL use the platform default Material 3 palette.

#### Scenario: Wallpaper changes
- **WHEN** the user changes wallpaper or the OS accent color
- **THEN** the app's colors update to the new system palette on next resume, without reinstall

### Requirement: System font
The app SHALL render all text in the system font chosen by the OS (for example OnePlus Sans on OxygenOS, Roboto on stock Android) and SHALL NOT bundle custom fonts.

#### Scenario: OEM font
- **WHEN** the app runs on a OnePlus device with the system font set to OnePlus Sans
- **THEN** all app text renders in OnePlus Sans

### Requirement: System font size and display size
The app SHALL respect the user's system font scale and display size, and layouts SHALL stay usable up to 200% font scale.

#### Scenario: Large text
- **WHEN** system font size is set to the largest value
- **THEN** text grows accordingly and no text is clipped in the conversation list or thread

### Requirement: System light and dark mode
The app SHALL follow the system light/dark setting and switch live without restart.

#### Scenario: Dark mode toggled
- **WHEN** the user turns on dark mode from quick settings while the app is open
- **THEN** the app switches to dark colors immediately

### Requirement: Native components and behavior
The app SHALL use native-feeling Android patterns: system ripple feedback, edge-to-edge layout with system bar insets, predictive back gesture, and system haptics.

#### Scenario: Edge-to-edge
- **WHEN** the app runs on a device with gesture navigation
- **THEN** content draws behind transparent system bars with correct insets and no content hidden under them

### Requirement: Accessibility
All interactive elements SHALL have content descriptions, at least 48 dp touch targets and contrast that meets WCAG AA with the system palette.

#### Scenario: TalkBack
- **WHEN** TalkBack is on and the user focuses a conversation row
- **THEN** it announces sender, preview, time and unread state
