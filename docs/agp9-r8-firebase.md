---
sidebar_position: 1.5
title: "Step 18: Release APK stuck on splash (AGP 9 R8)"
description: Release APKs stayed on the splash screen because AGP 9 removed Firebase's Registrar constructors. Fixed by moving FlutterFire to 4.x.
---

# Step 18: Release APK stuck on splash (AGP 9 R8)

## Concepts you need

**Debug build vs release build.**

| | Debug (`flutter run`) | Release (`flutter build apk`) |
|---|---|---|
| Used for | Daily development | Play Store and real users |
| R8 runs? | No | **Yes** |
| Size | Big | Small |

So a problem caused by R8 shows up **only in release**.

**R8.** Android's tool that shrinks release builds. It looks at the code, finds what is never called, and deletes it. This makes the APK smaller and faster.

**Reflection.** Normal code creates an object by writing `new CrashlyticsRegistrar()`, and R8 can see that line. With reflection, the code only has the class **name as text** (`"CrashlyticsRegistrar"`) and creates the object from it at runtime. R8 cannot see that, so it thinks nobody uses the class and may delete it.

**Keep rule.** A line that tells R8 "do not delete this, it is used by reflection". Libraries ship their own keep rules inside them, so apps do not need to write them.

| Word | Meaning |
|---|---|
| **AGP** | Android Gradle Plugin: the tool that builds the Android app. It also runs R8 |
| **Constructor** | The code that creates an object. In Android logs it is written as `<init>` |
| **Registrar** | A small class in each Firebase part (Crashlytics, Messaging, …). Firebase creates it by reflection at start-up to know what that part provides |
| **FlutterFire** | The Dart packages (`firebase_core`, …) we use. They sit on top of the native Firebase SDK |
| **Firebase BoM** | One version number that picks matching versions of all Firebase Android libraries |

**How Firebase starts:**

```text
App starts
  → Firebase reads the Registrar class names from the app
  → creates each one by reflection: new CrashlyticsRegistrar()
  → Crashlytics, Messaging, … are ready
  → app leaves the splash screen
```

If one constructor is missing, this chain breaks at the second line.

## Error kya tha

The **release** APK opens, shows the splash screen and never moves on. A **debug** run of the same code works fine.

```bash
fvm flutter build apk --flavor dev -t lib/main_dev.dart
adb install -r build/app/outputs/flutter-apk/app-dev-release.apk
adb logcat | grep -iE "flutter|ComponentDiscovery"
```

```text
W ComponentDiscovery: Caused by: java.lang.NoSuchMethodException: com.google.firebase.crashlytics.CrashlyticsRegistrar.<init> []
E flutter : Unhandled Exception: [core/no-app] No Firebase App '[DEFAULT]' has been created - call Firebase.initializeApp()
```

`<init> []` means "the empty constructor". Firebase is looking for the Registrar's constructor, and it is not in the APK.

## Kyun hua

1. Firebase creates its Registrars by **reflection**. No code calls `new CrashlyticsRegistrar()` directly, so R8 keeps that constructor only if a keep rule says so.
2. Our Firebase version had this rule: `-keep class * implements ComponentRegistrar`
   - **AGP 8:** this rule kept the class **and** its empty constructor.
   - **AGP 9:** it keeps only the class. The constructor must be named: `{ void <init>(); }`.
3. So after the AGP 9 upgrade, R8 deleted the constructor → Firebase could not start → the app never left the splash screen.
4. Debug builds do not run R8, so debug worked and hid the problem.

:::tip[Seedhi baat]
AGP 9 mein R8 strict ho gaya. Purane Firebase ka rule constructor ko bachata nahi tha, isliye release APK mein woh delete ho gaya. Firebase start nahi hua, app splash pe atak gaya. Debug mein R8 chalta hi nahi, isliye wahan sab theek tha.
:::

## Solution kya hai: FlutterFire 4.x

Newer Firebase (Firebase BoM 34) already ships the correct rule:

```proguard
-keep class * implements com.google.firebase.components.ComponentRegistrar { void <init>(); }
```

FlutterFire 4.x uses BoM 34, so we upgraded:

| Package | Before | After |
|---|---|---|
| `firebase_core` | 3.15.2 | 4.15.2 |
| `firebase_analytics` | 11.6.0 | 12.6.1 |
| `firebase_crashlytics` | 4.3.10 | 5.4.1 |
| `firebase_messaging` | 15.2.10 | 16.7.1 |
| `firebase_performance` | 0.10.1+10 | 0.11.7 |
| `firebase_remote_config` | 5.5.0 | 6.7.1 |

BoM 34 removed the `-ktx` libraries, so our native Android code changes one line:

```diff title="android/app/build.gradle"
-    implementation 'com.google.firebase:firebase-crashlytics-ktx:19.4.3'
+    implementation platform('com.google.firebase:firebase-bom:34.19.0')
+    implementation 'com.google.firebase:firebase-crashlytics'
```

No other code change was needed. What changed inside Firebase is on [Firebase SDK changes](./firebase-sdk-changes.md).

**Why not just turn the strict mode off?** `android.r8.strictFullModeForKeepRules=false` in `gradle.properties` also works, but it changes R8 for every library. Upgrading Firebase fixes it at the source.

## If you hit these while updating

**`pod update`: "Error in the HTTP2 framing layer"**: a network problem with the CocoaPods CDN. Download the failing file over HTTP/1.1, then run `pod update` again:

```bash
U=https://cdn.jsdelivr.net/cocoa/Specs/8/b/d/FirebaseCore/12.19.3/FirebaseCore.podspec.json
P=${U#https://cdn.jsdelivr.net/cocoa/}
mkdir -p ~/.cocoapods/repos/trunk/$(dirname $P)
curl --http1.1 -o ~/.cocoapods/repos/trunk/$P $U
```

**iOS build: "must be imported from module 'firebase_core.Swift'"**: old build files from FlutterFire 3.x. Run `rm -rf build/ios` and build again.

## Check

A release APK reaches the Get Started screen on Android and iOS.

:::warning
Always test a **release** build before shipping. Debug builds skip R8 and hide this kind of crash.
:::

## Official links

- [AGP 9 release notes: `android.r8.strictFullModeForKeepRules`](https://developer.android.com/build/releases/agp-9-0-0-release-notes)
- [Android: add keep rules](https://developer.android.com/topic/performance/app-optimization/add-keep-rules)
