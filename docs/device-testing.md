---
sidebar_position: 7
title: Device testing
description: What to test on real phones before the Flutter 3.50 upgrade ships, and which change each test covers.
---

# Device testing

Test on **real phones** with **release** builds. Debug builds skip R8 and can hide crashes (see [Step 18](./agp9-r8-firebase.md)).

Builds to use:

```bash
# Android
fvm flutter build apk --release --flavor dev -t lib/main_dev.dart

# iOS (TestFlight)
cp ios/flavors/dev/GoogleService-Info.plist ios/Runner/GoogleService-Info.plist
cp ios/flavors/dev/firebase_app_id_file.json ios/firebase_app_id_file.json
fvm flutter build ipa --release --flavor dev -t lib/main_dev.dart
```

:::tip[Seedhi baat]
Sabse pehle iPhone par section 1 poora karo, sabse zyada badlav wahin hai. Phir sections 2–4 kisi ek phone par, aur section 5 Android release APK par.
:::

## 1. iOS: UIScene, iOS 15, SPM off

| Test | What to check | Change it covers |
|---|---|---|
| Cold start | Close the app fully, open it. Splash, then Home, no hang | UIScene / SceneDelegate |
| Warm start | Send to background, come back. Same screen | UIScene lifecycle |
| Push notification arrives | WebEngage and Firebase pushes arrive; rich notification shows its image | SPM off (WebEngage), Firebase iOS SDK 12, NotificationService / ContentExtension |
| Tap a notification | From a closed app and from background. Right screen opens | UIScene + deeplinks |
| Deeplink / app link | A `https://app.grexa.ai/...` link opens the app | UIScene |
| File download | Download a PDF or invoice, open it from the "Open File" SnackBar | `flutter_downloader` needs the window from SceneDelegate |
| Contacts | Pick a contact: permission asked the first time; deny, try again → Settings opens | `flutter_contacts` 2.6.4 + master's `permission_handler` change |
| Onboarding meetings step | Open the external link, come back. Meetings reload | Master's fix + UIScene lifecycle |

## 2. Riverpod 3 (both platforms)

| Test | What to check |
|---|---|
| Login → logout → login with another account | No crash, no old data |
| Switch org | Data of the new org only |
| Switch tabs | A hidden tab shows fresh data when opened again (Riverpod 3 pauses hidden widgets) |
| Open a screen with internet off | Error shown once. Auto-retry is off, so the API must not be called again and again |
| Speech to text | Leaving the screen while speaking does not crash (`ref.mounted` fix) |
| WebEngage events | After login, events reach the WebEngage dashboard (master's fix + `ref.container` change) |

## 3. Flutter API changes

| Test | What to check | Change |
|---|---|---|
| SnackBar with a button ("File Downloaded → Open File", GBP "View status") | Hides by itself after a few seconds | 3.38 `persist` |
| Radios: language picker, employee role, tax type, lead status, date range, org selector, Add customer → Lead / Paid customer | Picks the right option; disabled radios do not react | RadioGroup |
| Paid customer form | Amount is required (master's feature), radios work | RadioGroup applied again in the rebase |
| Long lists (customers, leads, chats) | Smooth scroll, no missing items | `scrollCacheExtent` |
| Gradient cards / buttons | Look the same as before | Matrix4 |
| Org brand colour picker | Opens and works | Legacy Material wrapper |
| Hindi or another language | Date pickers and dialogs translated | l10n delegates |

## 4. go_router 18

| Test | What to check |
|---|---|
| Customer → Booking → Customer (booking card → customer profile) | No crash (it crashed before go_router 18) |
| Every bottom tab, then back | Goes back to the right place |
| Open screens from deeplinks and notifications | Right screen; a wrong link goes to Home |

## 5. Android (release APK only)

| Test | What to check | Change |
|---|---|---|
| Cold start | No hang on splash | R8 strict rules + FlutterFire 4.x |
| Crashlytics | App shows up in the Firebase console | FlutterFire 4.x |
| OTP autofill | OTP fills by itself | `sms_autofill` |
| Attach a file | Pick and upload works | `file_picker` 10.3.10 |
| App name | "Grexa Dev" on dev, "Grexa" on prod | `resValues` |
| Call sync (where enabled) | Overlay appears on an incoming call | AGP 9 / Kotlin 2.4.20 |

## 6. Oldest supported devices

| Device | Why |
|---|---|
| iPhone on iOS 15 | New iOS minimum (was 13) |
| Android 7 (API 24) phone | New Android minimum (was 23) |

## Results

| Area | Android | iOS |
|---|---|---|
| Release build starts | ✅ dev release APK works | ✅ 2.52.4 (178) on TestFlight, ready for internal testing |
| Sections 1–6 | ⏳ Not tested yet | ⏳ Not tested yet |

**Status:** ⏳ In progress
