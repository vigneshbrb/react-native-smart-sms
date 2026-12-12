# Play Console: Permissions declaration (SMS)

Play Console → App content → Sensitive permissions → SMS and Call Log permissions.

**Core functionality:** Default SMS handler

**Permissions declared:** READ_SMS, SEND_SMS, RECEIVE_SMS, RECEIVE_MMS, RECEIVE_WAP_PUSH

**Description of core functionality (paste):**

> HushMS is a full SMS messaging app that users set as their default SMS handler. It reads, sends, receives,
> stores and deletes SMS/MMS messages as its primary function: a conversation list, message threads, compose,
> search and delivery status. Its added features also need these permissions: highlighting one-time
> passwords in notifications, sorting messages into categories, and suggesting replies. An optional Do Not
> Disturb auto-reply, off by default, sends a reply the user wrote to senders the user allows. All processing
> happens on the device. The app has no INTERNET permission, so message data never leaves the phone. The app asks
> the user to become the default SMS app through the system RoleManager prompt (ROLE_SMS) on first launch. It
> works in a limited, read-only mode until the role is granted.

**Video demonstration:** required. Record about 60 s on a device:
1. First launch, then the system "Set HushMS as your default SMS app" prompt
2. Receiving an SMS and the OTP heads-up notification with Copy
3. Opening a thread, sending a reply, delivery status
4. Category tabs, with All as the default

Upload it unlisted (YouTube or Drive) and paste the link.
