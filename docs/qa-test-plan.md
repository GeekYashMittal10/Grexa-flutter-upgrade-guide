---
sidebar_position: 9
title: "QA test plan"
description: What the Flutter 3.50 upgrade changes, before vs after, and the checklist QA must test on Android, iOS and web.
---

# QA test plan

This page is for QA. It lists what the upgrade changed (before vs after), what each change can affect in the app, and a checklist to test before release.

:::tip[Seedhi baat]
Flutter 3.32.8 se 3.50.0 pe gaye. Saath mein Android/iOS ke build tools, Firebase, Riverpod, go_router aur kuch packages bhi upgrade hue. App ka behaviour same rakhne ki koshish ki hai, lekin start-up, notifications, login, contacts, analytics aur navigation andar se badle hain. Neeche wali list poori test karni hai, Android, iOS aur web teeno pe.
:::

## Test builds

| Platform | Build to test | Why |
|---|---|---|
| Android | **Release** APK/AAB (dev and prod flavor) | One crash (app stuck on splash) only showed in release builds. A debug build is not enough |
| iOS | Signed build (TestFlight) on a real iPhone | Start-up on iOS changed completely (UIScene). Test on **iOS 27** and on an older iPhone (iOS 15–18) |
| Web | Chrome, dev build | Login and org search crashed on web during the upgrade |

## Before vs after

### Flutter and platforms

| What | Before | After | What QA may notice |
|---|---|---|---|
| Flutter | 3.32.8 | 3.50.0 | Small UI differences, see [UI changes](#ui-changes-users-can-see) |
| Dart | 3.8 | 3.14 | Nothing |
| Minimum Android | Android 6 (API 23) | **Android 7 (API 24)** | Android 6 phones can no longer install or update the app |
| Target Android | API 36 | API 36 | Nothing |
| Minimum iOS | iOS 13 | **iOS 15** | iOS 13 and 14 iPhones can no longer install or update the app |
| iOS app start-up | Old `AppDelegate` start | **UIScene** (`SceneDelegate`) | Without it the app did not open on iOS 27. Affects start-up, notifications, deep links |
| Android build tools | Gradle 8.9, AGP 8.7.2, Kotlin 2.1.0, NDK 27 | Gradle 9.5.0, AGP 9.3.1, Kotlin 2.4.20, NDK 28.2 | Release builds are shrunk differently (R8). Test release builds |

### Packages

| Package | Before | After | What it does in the app |
|---|---|---|---|
| `firebase_core` | 3.15.2 | 4.15.2 | Firebase start-up |
| `firebase_messaging` | 15.2.10 | 16.7.1 | Push notifications |
| `firebase_remote_config` | 5.5.0 | 6.7.1 | Force update, feature flags, support links |
| `firebase_analytics` | 11.6.0 | 12.6.1 | Analytics events |
| `firebase_crashlytics` | 4.3.10 | 5.4.1 | Crash reports |
| `firebase_performance` | 0.10.1+10 | 0.11.7 | Network performance traces |
| Firebase Android SDK | Crashlytics KTX 19.4.3 | BoM 34.19.0 | Native Crashlytics (call popup, `ApiClient.kt`) |
| Firebase iOS SDK | 11.15.0 | 12.19.3 | All Firebase on iPhone |
| `webengage_flutter_android` | 2.0.0 | 2.1.0 | WebEngage on Android |
| `flutter_contacts` | 1.1.9+2 | 2.6.4 | Reading phone contacts |
| `file_picker` | 10.2.4 | 10.3.10 | Picking files (CSV import, documents) |
| `go_router` | 16.1.0 | 18.2.1 | All screen navigation, deep links |
| `riverpod` / `flutter_riverpod` | 2.6.1 | 3.5.0 | App state everywhere (login, org, data loading) |
| `material_ui`, `cupertino_ui` | not used | 1.14.0, 1.1.8 | Flutter's widgets moved into these packages |
| `envied` | 1.2.0 | 1.3.11 | Reads API keys at build time |
| `equatable`, `intl`, `json_annotation` | 2.0.7, 0.20.2, 4.9.0 | 2.1.0, 0.20.3, 4.12.0 | Small updates |

Not changed: PostHog, Clarity, WebEngage iOS, `just_audio`, `video_player`, `image_picker`, `speech_to_text`, `call_log`, `flutter_downloader`, `flutter_local_notifications`, `permission_handler`, `in_app_review`, `share_plus`, `crop_image`, `pdfx`. They still need a smoke test, because they now run on new Flutter and new Android/iOS build tools.

### Code changes that can affect behaviour

| Change | Where it shows | Risk |
|---|---|---|
| iOS start-up moved to UIScene; plugins register later | App launch, push tap, deep link on iPhone | **High** |
| Firebase Android rules fixed for the new R8 | Release APK start (was stuck on splash) | **High** |
| Riverpod 3: 22 classes changed how they read app state | Login, logout, org switch, sales, balance, media upload | **High** |
| Riverpod 3: 30 providers lost `dependencies:` | Login / org search on web (was crashing) | Medium |
| Riverpod 3: auto-retry of failed loads turned off | Error screens should look the same as before | Medium |
| Riverpod 3: hidden screens stop updating until shown | A tab in the background refreshes when you open it | Medium |
| go_router 18: Customer → Booking → Customer fixed | Booking details → customer card → profile | Medium |
| go_router 18: shell observers changed | Screen-view analytics (WebEngage, Clarity, Firebase) | Medium |
| Radio buttons moved to `RadioGroup` (25 radios, 21 files) | Every radio choice in forms and sheets | Medium |
| SnackBar with a button: kept the old auto-close (`persist: false`) | "File downloaded", "View status" snackbars | Low |
| Gradient rotate code renamed (`Matrix4`) | Gradient backgrounds and buttons | Low |

## UI changes users can see

| Change | Platform | What to expect |
|---|---|---|
| New Android page animation | Android | Screens open with a fade (predictive back), slightly slower than the old zoom. Expected |
| `fontWeight` now affects our Inter font | All | 39 places set `fontWeight`. Some bold text may look thicker or thinner. Report any text that looks wrong |
| Hidden buttons cannot get keyboard focus | All (keyboard / web) | Feedback Yes/No buttons, while hidden, cannot be tabbed to. Expected |

## Checklist

Mark each one on Android (A), iOS (I) and web (W). "—" means it does not apply on that platform.

### 1. Install and start-up

| # | Test | A | I | W |
|---|---|---|---|---|
| 1.1 | Fresh install, open app: splash, then login screen. No stuck splash | ☐ | ☐ | ☐ |
| 1.2 | **Update** from the current store version (logged in): app opens, user stays logged in, data is there | ☐ | ☐ | — |
| 1.3 | Kill the app, open again while logged in: Home loads | ☐ | ☐ | ☐ |
| 1.4 | App name and icon correct for dev and prod flavor | ☐ | ☐ | — |
| 1.5 | Open with no internet: offline state shows, then recovers when internet is back | ☐ | ☐ | ☐ |
| 1.6 | Force update: set the required version above the app version in Remote Config, the update screen shows | ☐ | ☐ | ☐ |
| 1.7 | Rotate / background and foreground the app: no blank screen | ☐ | ☐ | — |

### 2. Login, org and account

| # | Test | A | I | W |
|---|---|---|---|---|
| 2.1 | Login with phone + OTP. On Android, OTP auto-fills (SMS autofill) | ☐ | ☐ | ☐ |
| 2.2 | Organisation search and select during login (crashed on web before the fix) | ☐ | ☐ | ☐ |
| 2.3 | Switch org: Home, chats, CRM show the new org's data | ☐ | ☐ | ☐ |
| 2.4 | Logout, then login as another user: no old user's data | ☐ | ☐ | ☐ |
| 2.5 | Role-based screens: owner/admin vs manager/staff see the right tabs | ☐ | ☐ | ☐ |
| 2.6 | Change language: texts change in all screens, including dialogs and date pickers | ☐ | ☐ | ☐ |
| 2.7 | **Auth redirect link** (`/auth-redirect?authToken=…&orgId=…&redirectUrl=…`) while logged out: app logs in to that org and opens the `redirectUrl` screen | ☐ | ☐ | ☐ |
| 2.8 | Same link while already logged in to the **same org**: opens the screen directly, no login screen flash | ☐ | ☐ | ☐ |
| 2.9 | Link for a **different org** than the one logged in: switches to that org and opens the screen with its data | ☐ | ☐ | ☐ |
| 2.10 | Link with `locationId`: the right location is selected after opening | ☐ | ☐ | ☐ |
| 2.11 | `redirectUrl` to another website (not `app.grexa.ai`): opens in the browser, app lands on Home | ☐ | ☐ | ☐ |
| 2.12 | Expired token, or an org the user is not part of: goes to the login screen, no endless spinner | ☐ | ☐ | ☐ |
| 2.13 | Auth redirect link with the app killed and with the app in the background | ☐ | ☐ | — |
| 2.14 | Web: after the link opens, **refresh** the page and press **back**: no second login, no loop back to the spinner | — | — | ☐ |

For 2.7–2.14, ask the backend team for fresh auth redirect links for the test org (dev or prod, matching the build). The token in the link expires, so get new links on the day of testing. For 2.12, ask for one link with an expired token and one for an org the test user is not part of.

### 3. Navigation and deep links

| # | Test | A | I | W |
|---|---|---|---|---|
| 3.1 | All bottom tabs open; back from each tab behaves as before | ☐ | ☐ | ☐ |
| 3.2 | Android back button and back gesture (Android 14+): goes back one screen, app does not close by mistake | ☐ | — | — |
| 3.3 | iOS swipe back from the left edge works on pushed screens | — | ☐ | — |
| 3.4 | **Customer → Booking → Customer** (booking card → customer profile): no crash | ☐ | ☐ | ☐ |
| 3.5 | Open `https://app.grexa.ai/...` links (Home, a customer, a chat) from WhatsApp/Notes: app opens on the right screen | ☐ | ☐ | ☐ |
| 3.6 | Deep link while the app is killed and while it is in the background | ☐ | ☐ | — |
| 3.7 | Unknown link opens Home or not-found, not a blank screen | ☐ | ☐ | ☐ |

### 4. Push notifications (Firebase Messaging + local notifications)

| # | Test | A | I | W |
|---|---|---|---|---|
| 4.1 | Allow notification permission on first ask | ☐ | ☐ | ☐ |
| 4.2 | Push received with app in foreground, background and killed | ☐ | ☐ | ☐ |
| 4.3 | Tap a push (each state above): opens the right screen | ☐ | ☐ | ☐ |
| 4.4 | Chat message push opens that chat | ☐ | ☐ | — |
| 4.5 | Local notifications (download done, reminders) show and open correctly | ☐ | ☐ | — |
| 4.6 | Push still arrives after logout and login (token is refreshed) | ☐ | ☐ | ☐ |

### 5. External services

| # | Service | Test | A | I | W |
|---|---|---|---|---|---|
| 5.1 | **WebEngage** | User is identified after login (check user in WebEngage dashboard) | ☐ | ☐ | ☐ |
| 5.2 | **WebEngage** | Events and screen views arrive; in-app messages show | ☐ | ☐ | ☐ |
| 5.3 | **WebEngage** | WebEngage push arrives and opens the app (Android uses the FCM token) | ☐ | ☐ | — |
| 5.4 | **Firebase Analytics** | Events show in DebugView with correct screen names | ☐ | ☐ | ☐ |
| 5.5 | **Firebase Crashlytics** | Force a test crash in dev: it shows in the dev Crashlytics console | ☐ | ☐ | — |
| 5.6 | **Firebase Crashlytics (native)** | Android after-call popup errors still report (native code moved from KTX to BoM) | ☐ | — | — |
| 5.7 | **Firebase Remote Config** | Values load: force update, support links, feature flags | ☐ | ☐ | ☐ |
| 5.8 | **Firebase Performance** | Network traces appear in the console | ☐ | ☐ | — |
| 5.9 | **PostHog** | Events and session arrive for the logged-in user | ☐ | ☐ | ☐ |
| 5.10 | **Microsoft Clarity** | Session recording shows screens in the right order | ☐ | ☐ | ☐ |
| 5.11 | **Google Places** | Address autocomplete shows suggestions and fills the address | ☐ | ☐ | ☐ |
| 5.12 | **In-app review** | Rating prompt flow: skip / rate / cancel all behave as before | ☐ | ☐ | — |

### 6. Contacts, calls and permissions

| # | Test | A | I | W |
|---|---|---|---|---|
| 6.1 | Contacts permission ask, allow and deny | ☐ | ☐ | — |
| 6.2 | Contacts sync / import contacts into CRM (`flutter_contacts` 2.x) | ☐ | ☐ | — |
| 6.3 | Pick a single contact (contact picker) in add customer / add lead | ☐ | ☐ | — |
| 6.4 | Call log sync and **after-call popup** appear after a phone call | ☐ | — | — |
| 6.5 | Tap a phone number: dialer opens | ☐ | ☐ | — |
| 6.6 | Permission deny then "open settings" works | ☐ | ☐ | — |

### 7. Media, files and downloads

| # | Test | A | I | W |
|---|---|---|---|---|
| 7.1 | Pick images from gallery and camera | ☐ | ☐ | ☐ |
| 7.2 | **Crop an image** and upload: the result is not blank or half drawn | ☐ | ☐ | ☐ |
| 7.3 | Pick and upload a video; thumbnail and compression work | ☐ | ☐ | ☐ |
| 7.4 | File picker: CSV/Excel customer import, documents (`file_picker` 10.3.10) | ☐ | ☐ | ☐ |
| 7.5 | Download a file: progress, "File downloaded" snackbar closes by itself, open file works | ☐ | ☐ | ☐ |
| 7.6 | Share (invoice, post, link) opens the share sheet | ☐ | ☐ | ☐ |
| 7.7 | Play a voice note / audio in chat; slider seeks | ☐ | ☐ | ☐ |
| 7.8 | Play a video in chat / posts | ☐ | ☐ | ☐ |
| 7.9 | Open a PDF | ☐ | ☐ | ☐ |
| 7.10 | Speech to text (mic input) | ☐ | ☐ | ☐ |

### 8. Main features (smoke test)

| # | Test | A | I | W |
|---|---|---|---|---|
| 8.1 | Chats: list, open chat, send text/media/template, chat agent settings | ☐ | ☐ | ☐ |
| 8.2 | CRM: customers list, profile, add/edit customer, follow-ups, leads, disposition | ☐ | ☐ | ☐ |
| 8.3 | Sales: add sale, view sale, balance | ☐ | ☐ | ☐ |
| 8.4 | Bookings: list, details, booking card → customer profile | ☐ | ☐ | ☐ |
| 8.5 | GBP: posts, reviews, performance charts | ☐ | ☐ | ☐ |
| 8.6 | Campaigns / marketing: create and send | ☐ | ☐ | ☐ |
| 8.7 | Settings: every tile opens; sliders and radio options save | ☐ | ☐ | ☐ |
| 8.8 | Onboarding steps (new org) complete end to end | ☐ | ☐ | ☐ |
| 8.9 | Pull to refresh and pagination on long lists | ☐ | ☐ | ☐ |

### 9. UI checks

| # | Test | A | I | W |
|---|---|---|---|---|
| 9.1 | Every **radio option** (forms, bottom sheets, filters) selects and saves (moved to `RadioGroup`) | ☐ | ☐ | ☐ |
| 9.2 | Bold and semi-bold text looks the same as the current store app (font weight change) | ☐ | ☐ | ☐ |
| 9.3 | Gradient backgrounds and buttons look the same | ☐ | ☐ | ☐ |
| 9.4 | Snackbars with a button ("View status") close by themselves | ☐ | ☐ | ☐ |
| 9.5 | Dropdowns, time picker and autocomplete lists open in the right place | ☐ | ☐ | ☐ |
| 9.6 | Bottom sheets with text fields move up with the keyboard | ☐ | ☐ | ☐ |
| 9.7 | Dark mode and light mode | ☐ | ☐ | ☐ |
| 9.8 | Notch / dynamic island / Android edge-to-edge: no content under status or nav bar | ☐ | ☐ | — |

## Platform-specific notes

### Android

- Test a **release** build. Debug builds hid the "stuck on splash" crash.
- Minimum is now **Android 7 (API 24)**. Check that an Android 7 phone installs and runs the app.
- Test on one Android 14+ phone for the back gesture and the new page animation.
- **Known Flutter 3.50.0 bug:** on some Android phones (Vulkan), image cropping can upload a blank or half-drawn image ([flutter/196980](https://github.com/flutter/flutter/issues/196980), fixed in 3.50.3). We stay on 3.50.0 for now. If 7.2 fails, report it with the phone model.
- After-call popup and call log sync are native Android code. Test with a real SIM call.

### iOS

- Test on **iOS 27** (the app did not open there before UIScene) and on one older iPhone (iOS 15–18).
- Minimum is now **iOS 15**. iOS 13 and 14 users cannot update.
- Start-up changed: test launch from the icon, from a push and from a link, with the app killed and in the background.
- Contacts: the old `flutter_contacts` crashed the app at launch with UIScene. Check launch, contacts permission and contacts import.
- **Known Flutter 3.50.0 bug:** a plugin message after the app engine shuts down can crash the app ([flutter/195495](https://github.com/flutter/flutter/issues/195495)). Watch Crashlytics for crashes around push notifications or closing the app.
- VoiceOver on iOS 27 may not scroll past visible items in lists ([flutter/192774](https://github.com/flutter/flutter/issues/192774)). Only affects users with VoiceOver on.

### Web

- Login and **organisation search** crashed on web during the upgrade (Riverpod 3). Test them first.
- Auth redirect links (2.7–2.14) run login, org switch and navigation together. On web also test refresh and back after the link opens (2.14).
- File picking, image crop and downloads behave differently on web. Test them on web too.
- Push on web needs browser notification permission.
- Developers: `flutter run -d chrome` can time out on large apps in 3.50.0 ([webdev#2883](https://github.com/dart-lang/webdev/issues/2883)). Not a user issue.

## What to report

For every failure, write:

1. Checklist number (for example 7.2).
2. Platform, device model, OS version, app flavor (dev/prod) and build number.
3. Steps, expected result, actual result.
4. Screenshot or screen recording.
5. Does it also happen on the **current store version**? If yes, it is not caused by this upgrade.
