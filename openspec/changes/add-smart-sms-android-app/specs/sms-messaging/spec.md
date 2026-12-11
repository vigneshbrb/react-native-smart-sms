# Spec Delta

## Purpose

Lets the user read, send, receive and manage SMS conversations as the device's default SMS app, with contact names shown in place of numbers.

## ADDED Requirements

### Requirement: Default SMS app role
The app SHALL request the Android default SMS app role on first launch and SHALL work in a read-only, limited mode until the role is granted.

#### Scenario: Role granted
- **WHEN** the user accepts the system prompt to make Smart SMS the default SMS app
- **THEN** the app shows the conversation list with all existing SMS from the device

#### Scenario: Role declined
- **WHEN** the user declines the default SMS app prompt
- **THEN** the app shows a banner explaining what is limited and a button to ask again
- **AND** sending, deleting and marking as read are disabled

### Requirement: Return default role to another app
The app SHALL let the user hand the default SMS role back to another SMS app from settings without losing any messages.

#### Scenario: Switch back to stock Messages
- **WHEN** the user picks "Change default SMS app" in settings and selects another app
- **THEN** all SMS remain in the system message store and are visible in the other app

### Requirement: Conversation list
The app SHALL show conversations grouped by sender, newest first, with sender name, last message preview, time and unread count.

#### Scenario: New message reorders list
- **WHEN** an SMS arrives in an older conversation
- **THEN** that conversation moves to the top and its unread count increases by one

### Requirement: Conversation thread
The app SHALL show all messages of a conversation in time order, with sent and received messages visually distinct and delivery status on sent messages.

#### Scenario: Open thread marks read
- **WHEN** the user opens a conversation with unread messages
- **THEN** all its messages are marked read in the system message store and the unread count clears

### Requirement: Receive SMS
The app SHALL store every incoming SMS in the system message store and SHALL post a notification, including while the app is closed.

#### Scenario: SMS while app is closed
- **WHEN** an SMS arrives and the app process is not running
- **THEN** the message is saved and a notification appears within 2 seconds

### Requirement: Send SMS
The app SHALL send SMS from a thread or a new-message screen, split long messages into parts, and show sent, delivered or failed status.

#### Scenario: Send succeeds
- **WHEN** the user types a message and taps send
- **THEN** the message appears in the thread as sending, then sent, then delivered once the network reports delivery

#### Scenario: Send fails
- **WHEN** sending fails (no signal, airplane mode)
- **THEN** the message shows as failed with a retry action

### Requirement: Delete messages
The app SHALL let the user delete single messages, several selected messages or conversations, or every conversation in the current category tab, after one confirmation that states how many items will be deleted. Deletes SHALL run off the UI thread and the list SHALL refresh when they finish.

#### Scenario: Delete conversation
- **WHEN** the user long-presses a conversation, taps delete and confirms
- **THEN** all its messages are removed from the system message store

#### Scenario: Delete selected conversations
- **WHEN** the user selects 3 conversations and taps delete
- **THEN** a confirmation reads "Delete 3 conversations?" and, on confirm, all 3 are removed from the system message store and their notifications are cleared

#### Scenario: Cancel bulk delete
- **WHEN** the user taps delete with items selected and then cancels the confirmation
- **THEN** nothing is deleted and the selection is kept

#### Scenario: Delete selected messages in a conversation
- **WHEN** the user selects 2 messages in a conversation and confirms delete
- **THEN** only those 2 messages are removed; if no messages remain, the app returns to the conversation list

### Requirement: Selection mode
The app SHALL enter selection mode when the user long-presses a conversation or a message. In selection mode, tapping an item toggles it and the top bar shows the count with Select all, Mark read (conversations only) and Delete. Back exits selection mode.

#### Scenario: Tab change clears selection
- **WHEN** conversations are selected and the user switches category tab
- **THEN** the selection is cleared

#### Scenario: Enter and exit selection mode
- **WHEN** the user long-presses a conversation
- **THEN** that conversation is selected and the top bar shows "1 selected"; pressing Back clears the selection and restores the normal top bar

#### Scenario: Select all in a category tab
- **WHEN** the user is on the Promotions tab with 120 conversations, enters selection mode and taps Select all
- **THEN** the top bar shows "120 selected", including conversations not yet loaded on screen, and conversations from other tabs are not selected

#### Scenario: Not default SMS app
- **WHEN** the user enters selection mode while the app is not the default SMS app
- **THEN** Delete and Mark read are disabled

### Requirement: Mark as read
The app SHALL let the user mark selected conversations as read, and mark every conversation in the current category tab as read from the conversation list menu. Marking read SHALL update the system message store, clear unread counts and dismiss those conversations' notifications.

#### Scenario: Mark all as read
- **WHEN** the user is on the All tab with 15 unread conversations and taps "Mark all as read" in the menu
- **THEN** every message is marked read in the system message store, all unread badges clear and message notifications are dismissed

#### Scenario: Mark selected as read
- **WHEN** the user selects 2 unread conversations and taps Mark read
- **THEN** only those 2 conversations become read and selection mode exits

### Requirement: Contact resolution
When contacts permission is granted, the app SHALL show contact name and photo for numbers that match a device contact, and the number otherwise.

#### Scenario: Known contact
- **WHEN** a conversation's number matches a saved contact
- **THEN** the list and thread show the contact's name and photo

#### Scenario: Contacts permission denied
- **WHEN** contacts permission is not granted
- **THEN** the app shows phone numbers or sender IDs and keeps working

### Requirement: Search
The app SHALL search message text and sender names on the device.

#### Scenario: Search by keyword
- **WHEN** the user searches "invoice"
- **THEN** matching messages are listed with the keyword highlighted, and tapping one opens it in its thread

### Requirement: No RCS
The app SHALL NOT implement RCS. MMS SHALL be received and displayed (text and images) but group MMS compose is out of scope.

#### Scenario: MMS received
- **WHEN** an MMS with an image arrives
- **THEN** the image and text appear in the thread
