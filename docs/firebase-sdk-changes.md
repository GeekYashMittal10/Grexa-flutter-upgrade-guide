---
sidebar_position: 1.6
title: "Firebase SDK changes (BoM 34, iOS 12)"
description: Every breaking change in Firebase Android BoM 33.16.0 → 34.19.0 and Firebase iOS SDK 11.15.0 → 12.19.3, from Firebase's official release notes, and what each one means for Grexa.
---

# Firebase SDK changes (BoM 34, iOS 12)

[Step 18](./agp9-r8-firebase.md) moved FlutterFire from 3.x to 4.x. FlutterFire is only a wrapper: the real Firebase code is the native **Android** and **iOS** SDKs underneath, and those jumped a major version too. This page goes through Firebase's own release notes for exactly the range we jumped and checks each breaking change against Grexa.

| Platform | Before | After | Release notes read |
|---|---|---|---|
| Android | BoM **33.16.0** (June 2025) | BoM **34.19.0** | 34.0.0 … 34.19.0 |
| iOS | SDK **11.15.0** (June 23, 2025) | SDK **12.19.3** (October 22, 2026) | 12.0.0 … 12.19.3 |

**Which Firebase products Grexa uses:** Core, Analytics, Crashlytics, Cloud Messaging (push), Remote Config, Performance Monitoring. Firebase also pulls in Installations, Sessions and A/B Testing for these. Products like Authentication, Firestore, Dynamic Links, AI Logic, App Check are **not** in the app, so their breaking changes are skipped below.

## At a glance

### Android: BoM 33.16.0 → 34.19.0

| Change | Version | Affects Grexa? | What we do |
|---|---|---|---|
| [KTX modules removed](#ktx-modules-removed) | BoM 34.0.0 | **Yes** | ✅ Done in Step 18: `firebase-crashlytics-ktx` → `firebase-crashlytics` |
| [minSdk 23](#android-minsdk-23) | BoM 34.0.0 | **Yes** (rule) | ➖ Nothing: Grexa already uses 24 |
| [Crashlytics: `KeyValueBuilder(crashlytics)` removed](#crashlytics-keyvaluebuilder-constructor-removed) | Crashlytics 20.0.0 | No | ➖ We use `setCustomKey`, not `KeyValueBuilder` |
| [Dynamic Links and Vertex AI removed](#dynamic-links-and-vertex-ai-removed) | BoM 34.0.0 | No | ➖ Not used |
| [Performance Gradle plugin needs Gradle 7.3.3 / AGP 7.0](#performance-monitoring-gradle-plugin-200) | Perf plugin 2.0.0 | No | ➖ We don't apply this plugin |
| [FCM token APIs deprecated](#fcm-token-apis-deprecated) | Messaging 25.1.0 | **Yes** (indirect) | ➖ Still work; watch for FlutterFire's move |
| [Performance Monitoring uses OkHttp 4](#performance-monitoring-uses-okhttp-4) | Perf 22.0.3 | **Yes** | ➖ Nothing: our app already uses OkHttp 4.12.0 |
| [Keep rule with `<init>()`](#keep-rule-with-init) | firebase-components 18.0.1 | **Yes** | ✅ This is the Step 18 fix |

### iOS: 11.15.0 → 12.19.3

| Change | Version | Affects Grexa? | What we do |
|---|---|---|---|
| [Minimum iOS 15](#ios-minimum-15) | 12.0.0 | **Yes** (rule) | ➖ Nothing: Grexa is already iOS 15 (Step 12) |
| [Dynamic Links and old `Options` fields removed](#dynamic-links-and-old-options-fields-removed) | 12.0.0 | No | ➖ Not used |
| [Analytics: `AdIdSupport` subspecs and on-device conversion pods removed](#analytics-subspecs-removed) | 12.0.0 | No | ➖ Not in our `Podfile` |
| [Swift package needs Swift 6.0 (Xcode 16.2+)](#swift-package-needs-swift-60) | 12.0.0 | No | ➖ We use CocoaPods; CI has Xcode 26 anyway |
| [FCM token APIs deprecated](#fcm-token-apis-deprecated) | 12.18.0 | **Yes** (indirect) | ➖ Same as Android |
| [Remote Config empty after a device restore](#remote-config-empty-after-a-device-restore) | Known issue, 12.10.0 notes | **Watch** | ⚠️ If it happens: publish a new Remote Config template |

### Releases overview page

The [releases page](https://firebase.google.com/support/releases) lists, on **July 21, 2025**: *"The Firebase Android SDKs for A/B Testing, … Analytics, … Cloud Messaging, … Crashlytics, … Firebase installations, … Performance Monitoring, … Remote Config … have been updated"* and *"The Firebase Android BoM (Bill of Materials) has been updated to v34.00.0"*. It points to the Android and iOS notes, which are covered below. The other "Breaking changes" on that page are for server tools (Firebase CLI, Cloud Functions SDKs, Gemini models), which the app does not use.

---

## Android

### KTX modules removed

**Affects Grexa**

**In one line:** the `-ktx` libraries (Kotlin helpers) are gone. Their APIs now live in the main libraries.

**Before:** two artifacts per product, for example `firebase-crashlytics` and `firebase-crashlytics-ktx`.

**After:** only `firebase-crashlytics`. BoM 34.0.0 note:

> Breaking Changes: Removed all Kotlin extensions (KTX) modules from the Firebase Android BoM. Instead, use the KTX APIs from the main modules.

**What it means for Grexa:** our own Android code (`android/app/src/main/kotlin/ai/grexa/app/api/ApiClient.kt`, the after-call popup) uses Crashlytics directly, through `firebase-crashlytics-ktx:19.4.3`. That artifact has no BoM-34 version, so we switched to the main one. The class we use, `FirebaseCrashlytics`, is the same in both.

**Example from Grexa:**

```diff title="android/app/build.gradle"
-    implementation 'com.google.firebase:firebase-crashlytics-ktx:19.4.3'
+    implementation platform('com.google.firebase:firebase-bom:34.19.0')
+    implementation 'com.google.firebase:firebase-crashlytics'
```

The Kotlin code itself did not change: `FirebaseCrashlytics.getInstance()`, `recordException`, `log` and `setCustomKey` are all still in Crashlytics 20.

:::tip[Seedhi baat]
`-ktx` wali library band ho gayi. Humare Kotlin code mein sirf ek dependency line badli, code wahi hai.
:::

**Status:** ✅ Done (Step 18, `79715f1c7`).

**Official link:** [Firebase Android release notes, July 21, 2025](https://firebase.google.com/support/release-notes/android)

### Android minSdk 23

**Affects Grexa** (rule only)

**In one line:** almost every Firebase Android library now needs Android 6.0 (API 23) or newer.

**Before:** minSdk 21.

**After:** minSdk 23. Same line in Cloud Messaging 25.0.0, Crashlytics 20.0.0, Performance Monitoring 22.0.0, Remote Config 23.0.0, Firebase installations 19.0.0, A/B Testing 23.0.0:

> Breaking Change: Updated minSdkVersion to API level 23 or higher.

**What it means for Grexa:** nothing to change. Since Flutter 3.50 (Step 4), Grexa uses `flutter.minSdkVersion`, which is **24** (Android 7.0).

:::tip[Seedhi baat]
Firebase ko ab Android 6+ chahiye, hum pehle se Android 7+ pe hain.
:::

**Status:** ➖ Nothing needed.

### Crashlytics: `KeyValueBuilder` constructor removed

**Does not affect Grexa**

**In one line:** Crashlytics 20.0.0: *"Breaking Change: Removed deprecated public constructor `KeyValueBuilder(crashlytics: FirebaseCrashlytics)`."*

**What it means for Grexa:** we searched `android/` and `lib/`: no `KeyValueBuilder`. Our Kotlin code sets keys one by one with `crashlytics.setCustomKey(...)`, which still exists.

**Status:** ➖ Nothing needed.

### Dynamic Links and Vertex AI removed

**Does not affect Grexa**

**In one line:** BoM 34.0.0 removed the Dynamic Links libraries (*"deprecated and soon-to-be shut down"*) and `firebase-vertexai` (renamed to `firebase-ai`).

**What it means for Grexa:** neither is in `pubspec.yaml` or `android/app/build.gradle`. Grexa's deep links use Android App Links / iOS universal links on `app.grexa.ai`, not Firebase Dynamic Links.

**Status:** ➖ Nothing needed.

### Performance Monitoring Gradle plugin 2.0.0

**Does not affect Grexa**

**In one line:** *"Breaking Change: Increased the following minimum required versions: Gradle: 7.3.3, Android Gradle Plugin (AGP): 7.0.0"*.

**What it means for Grexa:** `android/settings.gradle` applies only the Crashlytics Gradle plugin (3.0.8) and google-services (4.6.0), not the Performance one. `firebase_performance` works without it. (We are on Gradle 9.5.0 and AGP 9.3.1 anyway.)

**Status:** ➖ Nothing needed.

### FCM token APIs deprecated

**Affects Grexa** (indirect, Android and iOS)

**In one line:** Firebase Cloud Messaging is moving from **FCM tokens** to registration with the **Firebase installation ID (FID)**. The old token APIs are deprecated, not removed.

**Before:** an app gets a push token with `getToken`, and hears about a new one with `onNewToken` / `didReceiveRegistrationToken`.

**After:** these still work but are marked deprecated:

- Android, Cloud Messaging 25.1.0 (BoM 34.15.0): *"Added support for FCM registration using Firebase installation ID (FID)."* *"Deprecated the existing getToken, deleteToken, and onNewToken APIs."*
- iOS 12.18.0: *"Deprecate token-related APIs (tokenWithCompletion:, deleteTokenWithCompletion:, … FCMToken, messaging:didReceiveRegistrationToken:, and FIRMessagingRegistrationTokenRefreshedNotification) in favor of the new FID-based registration APIs."*

**What it means for Grexa:** on Android, our Dart code gets the push token with FlutterFire's `getToken()` and `onTokenRefresh` and hands it to WebEngage. These call the deprecated Android APIs. On iOS we do not call them ourselves, but the `firebase_messaging` plugin uses the iOS token APIs inside:

```dart title="lib/src/analytics/event_client.dart"
    if (Platform.isAndroid) {
      final token = await FirebaseMessaging.instance.getToken();
      if (token != null) {
        WebEngagePlugin.setPushToken(token);
      }
      FirebaseMessaging.instance.onTokenRefresh.listen((token) {
        WebEngagePlugin.setPushToken(token);
      })
```

Deprecated means "will be removed in a future major version". They still return a token today, so push works the same. The new FID mode is **opt-in** (on iOS through `FirebaseMessagingInstallationIdEnabled`); we did not turn it on. Two fixes for these APIs also came in, and we have them: Android 25.1.2 *"Fixed FCM registration error due to FID_ALREADY_USED"*, iOS 12.19.0 *"Fix an issue where messaging:didReceiveRegistrationToken: was no longer called at app launch when a token was cached."*

:::tip[Seedhi baat]
Push token lene ka purana tareeka abhi bhi chalta hai, bas "deprecated" likha hai. Jab FlutterFire naya tareeka laayega, tab alag PR mein badlenge.
:::

**Status:** ➖ Nothing now. Check on a real phone that push arrives. Revisit when FlutterFire moves to FID registration.

### Performance Monitoring uses OkHttp 4

**Affects Grexa** (dependency only)

**In one line:** Performance Monitoring 22.0.3 (BoM 34.5.0): *"Bumped dependency on OkHttp to v4.12.0 from v3.12.13."*

**What it means for Grexa:** our app already adds OkHttp **4.12.0** itself (`implementation 'com.squareup.okhttp3:okhttp:4.12.0'` in `android/app/build.gradle`, used by `ApiClient.kt`). So the app had OkHttp 4.12.0 before and after, nothing moves.

**Status:** ➖ Nothing needed.

### Keep rule with `<init>()`

**Affects Grexa**

**In one line:** `firebase-components` 18.0.1+ keeps the Registrar constructors in its R8 rule. This is what fixed the release APK stuck on splash.

**Before (18.0.0, BoM 33.16.0):** `-keep class * implements com.google.firebase.components.ComponentRegistrar`

**After (19.0.0, BoM 34.x):** `-keep class * implements com.google.firebase.components.ComponentRegistrar { void <init>(); }`

This one is not in the release notes; we read it from the published library files. Full story in [Step 18](./agp9-r8-firebase.md).

**Status:** ✅ Done.

---

## iOS

### iOS minimum 15

**Affects Grexa** (rule only)

**In one line:** 12.0.0: *"Breaking change: Firebase's minimum supported versions have updated for the following platforms: … iOS 15.0"*.

**What it means for Grexa:** Flutter 3.50 already moved Grexa to iOS 15.0 (`ios/Podfile`: `platform :ios, '15.0'`, Step 12). So Firebase 12 drops nobody extra.

**Status:** ➖ Nothing needed.

### Dynamic Links and old `Options` fields removed

**Does not affect Grexa**

**In one line:** 12.0.0 removed `FirebaseDynamicLinks`, `Options.deepLinkURLScheme` (*"exclusively used by the Dynamic Links SDK"*), `Options.androidClientID` and `Options.trackingID`.

**What it means for Grexa:** none of these are used in `ios/Runner` or `lib/`. FlutterFire builds the Firebase options from `GoogleService-Info.plist`, which does not need them.

**Status:** ➖ Nothing needed.

### Analytics subspecs removed

**Does not affect Grexa**

**In one line:** 12.0.0 Analytics: *"Breaking change: The deprecated AdIdSupport and WithoutAdIdSupport subspecs, FirebaseAnalyticsOnDeviceConversion, and GoogleAppMeasurementOnDeviceConversion pods and equivalent Swift Package Manager targets have been removed."*

**What it means for Grexa:** our `ios/Podfile` names none of these; `firebase_analytics` pulls the normal `FirebaseAnalytics` pod. In `Podfile.lock`, `GoogleAdsOnDeviceConversion` moved 2.1.0 → 3.7.0 by itself; it is a different pod that Analytics still uses.

**Status:** ➖ Nothing needed.

### Swift package needs Swift 6.0

**Does not affect Grexa**

**In one line:** 12.0.0: *"Breaking change: The Firebase Swift package now requires the Swift 6.0 toolchain (Xcode 16.2+)."*

**What it means for Grexa:** this is only for the Swift Package Manager version. Grexa has SPM turned off and installs Firebase through CocoaPods (Step 13). Xcode is 27 on this machine and 26 in CI anyway.

**Status:** ➖ Nothing needed.

### Remote Config empty after a device restore

**Watch**

**In one line:** a known issue written in the 12.10.0 notes, for apps that update from an SDK older than 12.6.0, which is our case (11.15.0).

> A workaround to restore service if Remote Config data remains empty after a device restore is to publish a new version of your Remote Config template in the Firebase console to force a full synchronization. This issue can occur if the app was opened with an older SDK version (< 12.6.0) before upgrading. An automatic fix for this scenario is currently under development.

**What it means for Grexa:** Grexa reads several settings from Remote Config (for example `appRequiredVersion` and `canDismissForceUpdate` for force update). If, after release, iPhone users who **restored their phone from a backup** report missing Remote Config behaviour, the fix is on the Firebase console side: publish the Remote Config template again (even with no changes). No code change.

:::tip[Seedhi baat]
Agar kisi iPhone user ne backup se phone restore kiya aur Remote Config ki values nahi aa rahi, to Firebase console mein Remote Config template dobara publish kar do.
:::

**Status:** ⚠️ Tell QA/Support. Nothing to change in code.

---

## What to test on real phones

| Area | Check |
|---|---|
| Push | Notification arrives; tapping it opens the right screen; on Android, a new install gets a token and WebEngage receives it |
| Crashlytics | A test error shows in the Firebase console for the dev app, also from the native after-call popup |
| Remote Config | Force-update values and other flags load on a fresh install and after an update over the old app |
| Analytics / Performance | Events in DebugView, app start trace in Performance |

## Official links

- [Firebase Android release notes](https://firebase.google.com/support/release-notes/android) (BoM 34.0.0 is under *Update - July 21, 2025*)
- [Firebase iOS release notes](https://firebase.google.com/support/release-notes/ios) (Version 12.0.0 - July 15, 2025)
- [Firebase releases overview](https://firebase.google.com/support/releases) (July 21, 2025)
- [FlutterFire `firebase_core` changelog](https://pub.dev/packages/firebase_core/changelog) (4.0.0)
