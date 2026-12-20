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
| Firebase needs Android 6+ and iOS 15+ | Nothing. Grexa already needs Android 7+ and iOS 15+ |
| FCM token APIs deprecated | Nothing now. They still work |
| Performance Monitoring moved to OkHttp 4 (Android) | Nothing. Our app already uses OkHttp 4.12.0 |
| Keep rule now keeps the Registrar constructor (Android) | This is the [Step 18](./agp9-r8-firebase.md) fix |
| Remote Config can be empty after an iPhone restore | Only if it happens: re-publish the template |

### 1. KTX libraries removed

**What changed:** Firebase used to ship two Android libraries per product, for example `firebase-crashlytics` and `firebase-crashlytics-ktx`. The `-ktx` one only added Kotlin-friendly helpers. Firebase moved those helpers into the main library, so the `-ktx` libraries are no longer in BoM 34.

**Why it touches Grexa:** most of Grexa uses Firebase from Dart, through FlutterFire, and FlutterFire handles this itself. But our own native Android code (`ApiClient.kt`, the after-call popup) uses Crashlytics directly, and it pulled in `firebase-crashlytics-ktx:19.4.3`. That library has no version in BoM 34.

**What we did:** switch to the main library. The class we use, `FirebaseCrashlytics`, is the same in both, so the Kotlin code did not change. We take the version from the BoM, the same one FlutterFire uses, so our library and FlutterFire's always match:

```diff title="android/app/build.gradle"
-    implementation 'com.google.firebase:firebase-crashlytics-ktx:19.4.3'
+    implementation platform('com.google.firebase:firebase-bom:34.19.0')
+    implementation 'com.google.firebase:firebase-crashlytics'
```

### 2. Firebase needs Android 6+ and iOS 15+

**What changed:** Firebase raised its minimum: Android 6.0 (API 23) for the Android libraries, iOS 15 for the iOS SDK.

**Why nothing to do:** Flutter 3.50 had already moved Grexa higher or equal: Android 7.0 (API 24, Step 4) and iOS 15 (Step 12). So Firebase does not drop any extra users.

### 3. FCM token APIs deprecated

**What changed:** to send a push, Firebase needs an ID for each phone. Until now that was the **FCM token**. Firebase now also offers registration with the **Firebase installation ID** (a different ID for the same app install), and marked the old token APIs (`getToken`, `onTokenRefresh`) as **deprecated**.

**Why nothing to do now:** deprecated is not removed. The old APIs still return a token, so push works the same. The new way is opt-in, and we did not turn it on.

**Where Grexa uses it:** on Android we give the token to WebEngage:

```dart title="lib/src/analytics/event_client.dart"
final token = await FirebaseMessaging.instance.getToken();
if (token != null) {
  WebEngagePlugin.setPushToken(token);
}
```

When a future FlutterFire version removes `getToken`, this code has to move to the new API.

### 4. Performance Monitoring moved to OkHttp 4

**What changed:** OkHttp is a library for network calls on Android. Firebase Performance Monitoring moved from OkHttp 3 to OkHttp 4.12.0.

**Why nothing to do:** when two libraries ask for different versions of the same library, Gradle uses the **highest** one. Our app already adds OkHttp 4.12.0 itself (for `ApiClient.kt`). So the app had OkHttp 4.12.0 before and after.

### 5. Remote Config empty after an iPhone restore

**What changed:** Firebase lists a known issue in the iOS SDK. If the app was opened with an SDK older than 12.6.0 and then updated (our case: 11.15.0 → 12.19.3), and the user later restores the iPhone from a backup, Remote Config values may stay empty.

**Why it matters:** Grexa reads settings like force-update (`appRequiredVersion`, `canDismissForceUpdate`) from Remote Config.

**What to do if it happens:** in the Firebase console, publish the Remote Config template again (even with no changes). This forces a full sync. No code change.

:::tip[Seedhi baat]
FlutterFire upgrade se andar ka Firebase bhi naya ho gaya. Humein sirf ek line badalni padi (`-ktx` library hatayi), kyunki hamara apna Kotlin code Crashlytics directly use karta hai. Baaki changes ya to hum use nahi karte, ya pehle se theek hain.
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
