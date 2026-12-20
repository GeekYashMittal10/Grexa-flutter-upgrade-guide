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

### 1. Firebase needs a constructor that nobody calls in code

Firebase creates its Registrars by **reflection** (from the class name). No code anywhere writes `new CrashlyticsRegistrar()`. So for R8 this constructor looks **unused**, and R8 keeps it only if a keep rule says so.

### 2. Firebase's keep rule did not name the constructor

Every Firebase library ships its own keep rule. Our Firebase version (`firebase-components` 18.0.0) had:

```proguard
-keep class * implements com.google.firebase.components.ComponentRegistrar
```

This says "keep every Registrar **class**". It says nothing about the constructor.

### 3. AGP 9 reads this rule more strictly

| | What `-keep class X` keeps |
|---|---|
| **AGP 8** | The class **and**, as a bonus, its empty constructor |
| **AGP 9** | Only the class. For the constructor the rule must say `-keep class X { void <init>(); }` |

**Why did Google change this?** The AGP 9 release notes say the new default (`android.r8.strictFullModeForKeepRules=true`) *"allows R8 to keep less"*. Keeping less code means a smaller app. The cost is that keep rules must now name exactly what they need.

So Firebase's rule worked on AGP 8 only because of that bonus. On AGP 9 the bonus is gone.

### 4. Without the constructor, the app cannot start

```text
App starts → Firebase tries new CrashlyticsRegistrar() → constructor is gone
  → NoSuchMethodException → Firebase does not start
  → our start-up code throws → splash screen is never removed
```

The app does not crash and close. It just stays on the splash screen, because the code that removes the splash never runs.

### 5. Why we did not see it for a while

All our checks after the AGP 9 upgrade used **debug** runs (`flutter run`). Debug does not run R8, so the constructor was never deleted there. The problem appeared only when we built the first **release** APK.

### 6. Only Firebase was affected

We built the release APK twice, with the old and the new behaviour, and compared the list of code R8 deleted. Only 20 extra constructors were deleted with the new behaviour:

| Library | Constructors | Problem? |
|---|---|---|
| Firebase | 13 | **Yes**: the Registrars. This is the bug |
| PostHog | 6 | No: they are created with normal `new`, so nothing calls the deleted ones |
| Play Services Tasks | 1 | No: only used by the deleted Firebase code |

:::tip[Seedhi baat]
AGP 9 mein R8 strict ho gaya. Purane Firebase ka rule constructor ko bachata nahi tha, isliye release APK mein woh delete ho gaya. Firebase start nahi hua, app splash pe atak gaya. Debug mein R8 chalta hi nahi, isliye wahan sab theek tha.
:::

## Solution kya hai: FlutterFire 4.x

### Why upgrading fixes it

Firebase fixed its own rule in `firebase-components` **18.0.1**. The fixed rule names the constructor:

```proguard
-keep class * implements com.google.firebase.components.ComponentRegistrar { void <init>(); }
```

But we could not get 18.0.1 by itself. The version comes through this chain:

```text
firebase_core 3.15.2 → Firebase BoM 33.16.0 → firebase-components 18.0.0   (old rule)
firebase_core 4.15.2 → Firebase BoM 34.19.0 → firebase-components 19.0.0   (fixed rule)
```

FlutterFire moved to BoM 34 in `firebase_core` **4.0.0**. So the way to get the fixed rule is FlutterFire 4.x.

### The options we had

| Option | Why we did or did not pick it |
|---|---|
| Turn strict mode off (`android.r8.strictFullModeForKeepRules=false`) | Works, but it changes R8 for **every** library in the app, not only Firebase. It is meant as a temporary switch |
| Write our own keep rule in `proguard-rules.pro` | Works, but it is our own code that copies Firebase's job, and we must remember to remove it later |
| **Upgrade FlutterFire to 4.x** | ✅ Picked. Firebase's own rule is fixed, no extra code in our app, and Firebase is up to date |

We took **4.x**, not 5.x, because 4.x is the smallest jump that has the fix. 5.x brings another Firebase major version (BoM 35, iOS SDK 13), which is a separate upgrade.

### What changed

| Package | Before | After |
|---|---|---|
| `firebase_core` | 3.15.2 | 4.15.2 |
| `firebase_analytics` | 11.6.0 | 12.6.1 |
| `firebase_crashlytics` | 4.3.10 | 5.4.1 |
| `firebase_messaging` | 15.2.10 | 16.7.1 |
| `firebase_performance` | 0.10.1+10 | 0.11.7 |
| `firebase_remote_config` | 5.5.0 | 6.7.1 |

Our native Android code (`ApiClient.kt`, the after-call popup) calls `FirebaseCrashlytics.getInstance()` directly, so the app needs the Crashlytics Android library itself. It used `firebase-crashlytics-ktx`, which BoM 34 removed. We switched to the main library, and take its version from the **same BoM** FlutterFire uses, so the two can never get out of step:

```diff title="android/app/build.gradle"
-    implementation 'com.google.firebase:firebase-crashlytics-ktx:19.4.3'
+    implementation platform('com.google.firebase:firebase-bom:34.19.0')
+    implementation 'com.google.firebase:firebase-crashlytics'
```

No Dart code changed. What else changed inside Firebase is on [Firebase SDK changes](./firebase-sdk-changes.md).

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
