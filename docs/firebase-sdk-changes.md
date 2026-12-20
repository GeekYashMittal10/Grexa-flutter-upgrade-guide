---
sidebar_position: 1.6
title: "Firebase SDK changes (BoM 34, iOS 12)"
description: What changed inside Firebase when FlutterFire moved to 4.x, and what it means for Grexa.
---

# Firebase SDK changes (BoM 34, iOS 12)

In [Step 18](./agp9-r8-firebase.md) we moved FlutterFire from 3.x to 4.x. This page explains what changed **inside Firebase** because of that, and whether Grexa needs to do anything.

## Concepts you need

**FlutterFire vs Firebase SDK.** Our Dart code uses FlutterFire packages (`firebase_core`, `firebase_messaging`, …). These are only a thin Dart layer. The real work is done by Google's **native Firebase SDKs**: one for Android, one for iOS. When FlutterFire goes up a major version, the native SDKs underneath go up a major version too.

```text
Our Dart code  →  FlutterFire (firebase_core 4.x)  →  Firebase Android SDK (BoM 34)
                                                    →  Firebase iOS SDK (12.x)
```

| Word | Meaning |
|---|---|
| **Firebase BoM** | "Bill of Materials". One version number for Android that picks matching versions of every Firebase library. We write the BoM version once, and the Crashlytics, Messaging, … versions come from it. |
| **KTX library** | An extra Kotlin helper library that Firebase used to ship next to each main library, for example `firebase-crashlytics-ktx`. |
| **minSdk / iOS minimum** | The oldest Android or iOS version an app or library supports. |
| **FCM token** | The ID of one phone for push notifications. Push services (WebEngage, Firebase) send a notification to this ID. |
| **Deprecated** | Still works today, but will be removed in a future version. |
| **Remote Config** | Settings we change from the Firebase console without a new app release (for example force-update). |

**What moved:**

| Platform | Before | After |
|---|---|---|
| Android | BoM 33.16.0 | BoM 34.19.0 |
| iOS | SDK 11.15.0 | SDK 12.19.3 |

Grexa uses these Firebase parts: Core, Analytics, Crashlytics, Cloud Messaging (push), Remote Config, Performance Monitoring.

## Changes that touch Grexa

| Change | What we do |
|---|---|
| KTX libraries removed (Android) | One line changed in `android/app/build.gradle` |
| Firebase needs Android 6+ and iOS 15+ | Nothing. Grexa already needs Android 7+ (Step 4) and iOS 15+ (Step 12) |
| FCM token APIs deprecated | Nothing now. They still work |
| Performance Monitoring moved to OkHttp 4 (Android) | Nothing. Our app already uses OkHttp 4.12.0 |
| Keep rule now keeps the Registrar constructor (Android) | This is the [Step 18](./agp9-r8-firebase.md) fix |
| Remote Config can be empty after an iPhone restore | Only if it happens: re-publish the template |

### KTX libraries removed

Firebase moved the Kotlin helpers into the main libraries, so the `-ktx` libraries are gone in BoM 34.

Our native Android code (`ApiClient.kt`, the after-call popup) used `firebase-crashlytics-ktx`. We switched to the main library. The class we use, `FirebaseCrashlytics`, is the same, so the Kotlin code did not change:

```diff title="android/app/build.gradle"
-    implementation 'com.google.firebase:firebase-crashlytics-ktx:19.4.3'
+    implementation platform('com.google.firebase:firebase-bom:34.19.0')
+    implementation 'com.google.firebase:firebase-crashlytics'
```

### FCM token APIs deprecated

Firebase is moving push registration from the **FCM token** to the **Firebase installation ID** (another ID for the same app install). The old token APIs (`getToken`, `onTokenRefresh`) are only **deprecated**: they still return a token, so push works the same.

Grexa uses them on Android to give the token to WebEngage:

```dart title="lib/src/analytics/event_client.dart"
final token = await FirebaseMessaging.instance.getToken();
if (token != null) {
  WebEngagePlugin.setPushToken(token);
}
```

When FlutterFire moves to the new API, we change this then.

### Remote Config empty after an iPhone restore

Firebase lists a known issue for apps that update from an iOS SDK older than 12.6.0 (we were on 11.15.0). If a user restores their iPhone from a backup, Remote Config values may stay empty. If that happens, the fix is in the Firebase console: publish the Remote Config template again (even with no changes). No code change.

:::tip[Seedhi baat]
FlutterFire upgrade se andar ka Firebase bhi naya ho gaya. Humein sirf ek line badalni padi (`-ktx` library hatayi). Baaki changes ya to hum use nahi karte, ya pehle se theek hain.
:::

## Not used by Grexa

These breaking changes are for Firebase features Grexa does not use, so nothing to do:

- Dynamic Links removed (Grexa's links use App Links / universal links)
- Vertex AI renamed to Firebase AI
- Crashlytics `KeyValueBuilder` constructor removed (we use `setCustomKey`)
- Performance Monitoring Gradle plugin (we don't apply it)
- iOS: old `Options` fields and Analytics `AdIdSupport` pods removed
- iOS: the Swift package needs Swift 6 (we use CocoaPods)

## Official links

- [Firebase Android release notes](https://firebase.google.com/support/release-notes/android)
- [Firebase iOS release notes](https://firebase.google.com/support/release-notes/ios)
- [FlutterFire `firebase_core` changelog](https://pub.dev/packages/firebase_core/changelog)
