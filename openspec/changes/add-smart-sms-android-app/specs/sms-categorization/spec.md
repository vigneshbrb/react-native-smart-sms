# Spec Delta

## Purpose

Sorts every SMS into categories automatically on the device so the user can filter the inbox, while "All" stays the default view.

## ADDED Requirements

### Requirement: Category set
The app SHALL assign each conversation exactly one category from: Personal, OTP, Transactions, Updates, Promotions, Spam. "All" is a view, not a category.

#### Scenario: Bank debit alert
- **WHEN** an SMS from "AX-HDFCBK" reads "Rs 2,000 debited from A/c XX1234"
- **THEN** it is categorized as Transactions

#### Scenario: Message from a saved contact
- **WHEN** an SMS arrives from a number saved in contacts
- **THEN** it is categorized as Personal

### Requirement: All is the default view
The inbox SHALL open on the "All" tab, which shows every conversation regardless of category.

#### Scenario: App launch
- **WHEN** the user opens the app
- **THEN** the "All" tab is selected and lists all conversations

### Requirement: Category tabs
The inbox SHALL show tabs or filter chips for All and each category, with an unread count per category.

#### Scenario: Filter by category
- **WHEN** the user taps "Promotions"
- **THEN** only conversations in Promotions are listed

### Requirement: On-device classification
Classification SHALL run entirely on the device, with no network access, and SHALL finish within 200 ms per message on the target device.

#### Scenario: Airplane mode
- **WHEN** an SMS arrives while the device is in airplane mode with Wi-Fi off
- **THEN** it is categorized the same as when online

### Requirement: Classify existing messages
After the default role is granted, the app SHALL categorize all existing messages in the background and show progress, without blocking the inbox.

#### Scenario: First run with 10,000 messages
- **WHEN** the role is granted on a device with 10,000 SMS
- **THEN** the "All" tab is usable immediately and category tabs fill in as classification progresses

### Requirement: User correction
The user SHALL be able to move a conversation to another category. The app SHALL keep that choice for future messages from the same sender.

#### Scenario: Move to Personal
- **WHEN** the user moves a sender from Promotions to Personal
- **THEN** that sender's current and future messages appear in Personal

### Requirement: Spam is not hidden from All
Messages in Spam SHALL still appear in All, marked as spam, and SHALL NOT trigger heads-up notifications.

#### Scenario: Spam arrives
- **WHEN** a message is classified as Spam
- **THEN** it posts a silent notification and shows a spam label in All
