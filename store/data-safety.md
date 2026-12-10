# Play Console: Data safety answers

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **No** |
| Is all user data encrypted in transit? | Not applicable: no data is transmitted. The app has no internet permission. |
| Do you provide a way for users to request that their data is deleted? | Data never leaves the device. Uninstalling deletes all app data. |

Why "No" is accurate: Google defines "collect" as transmitting data off the device. Smart SMS processes messages
and contacts only on the device and cannot transmit them (no `INTERNET` permission in the release manifest,
enforced by `:app:verifyReleaseManifest`).

## Other App content forms

| Form | Answer |
|---|---|
| Ads | No ads |
| App access | All functionality available without login. Reviewer note: grant the default SMS role on first launch. |
| Content rating | Communication app. No violence, sexual content or gambling. Users can exchange messages (user-to-user communication: **Yes**, via SMS). |
| Target audience | 18+ (avoids the Families policy; SMS apps handle financial OTPs) |
| News app | No |
| Government app | No |
| Financial features | None (the app only displays bank SMS) |
| Health | None |
