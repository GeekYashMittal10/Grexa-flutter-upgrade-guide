---
sidebar_position: 1.5
title: "Step 18: Release APK stuck on splash (AGP 9 R8)"
description: Release APKs stayed on the splash screen because AGP 9's stricter R8 keep rules removed Firebase's Registrar constructors. Fixed by moving FlutterFire to 4.x (Firebase Android BoM 34, iOS SDK 12).
---

# Step 18: Release APK stuck on splash (AGP 9 R8)

**Branch:** `feat/flutter-3.50-upgrade` (the base branch), added on top of Step 17. All stacked PR branches were rebased on it.

**Commit:** `79715f1c7` Fix -> FlutterFire 4.x for AGP 9 R8 strict keep rules

## The problem

**In one line:** the **release** APK opens, shows the Grexa splash screen and never moves on. A **debug** run of the same code works fine.

**When it started:** Step 5, commit `4ef9e1661` *Chore -> Android Gradle Plugin 9.3.1 for Flutter 3.50* (AGP 8.7.2 → 9.3.1). Every release APK built after that commit has the problem.

**How to reproduce:**

```bash
fvm flutter build apk --flavor dev -t lib/main_dev.dart
adb install -r build/app/outputs/flutter-apk/app-dev-release.apk
adb logcat | grep -iE "flutter|ComponentDiscovery"
```

### When it came and how we found it

| When | What happened |
|---|---|
| 18 Dec, 16:11 | Step 5, `4ef9e1661`: AGP 8.7.2 → 9.3.1. **The problem starts here.** Nothing showed it yet: the build passed, and all checks after it used **debug** runs (`flutter run`), where R8 does not run. |
| 18 Dec – 19 Dec | Steps 6–17 and PRs 1–4 were built and tested with debug runs on the emulator and simulator. Everything worked. |
| 19 Dec, 04:56 | First **release** APK (`flutter build apk`) built from `chore/flutter-3.50-package-upgrades` and installed on a phone: stuck on the splash screen. |
| 19 Dec, 11:34 | Same APK installed on the Android emulator, `adb logcat` read: `NoSuchMethodException: …Registrar.<init> []` (output below). |
| 19 Dec, 11:36 | Commits that touch Android build files listed with `git log master..HEAD -- android/`. The error is about R8 keep rules, which AGP owns, so the suspect is the AGP 9 commit `4ef9e1661`. |
| 19 Dec, 11:38 | **Proof 1:** with `android.r8.strictFullModeForKeepRules=false` (AGP 8 behaviour) the release APK works. So it is this AGP 9 default. |
| 19 Dec, 11:52 | **Proof 2:** release APK built again with the default `true`, R8's `usage.txt` compared with the `false` build. Only Firebase Registrar constructors are removed in a way that matters (table below). |
| 19 Dec, 12:12 | Fix (FlutterFire 4.x) built as release with strict mode **on**: app reaches Get Started on Android; 12:32 on iOS. |

**Method in short:** reproduce on the emulator → read the native log → list the commits that changed Android build files → turn AGP 9's new default off to prove the cause → compare what R8 removed with it on and off → fix at the source (the library's keep rule) instead of switching the default off.

### Exact console output

From the Android emulator (Pixel 10), release APK built from `chore/flutter-3.50-package-upgrades` before the fix:

```text
W ComponentDiscovery: Caused by: java.lang.NoSuchMethodException: com.google.firebase.installations.FirebaseInstallationsKtxRegistrar.<init> []
W ComponentDiscovery: Caused by: java.lang.NoSuchMethodException: com.google.firebase.messaging.FirebaseMessagingKtxRegistrar.<init> []
W ComponentDiscovery: Caused by: java.lang.NoSuchMethodException: com.google.firebase.crashlytics.CrashlyticsRegistrar.<init> []
I flutter : Error initializing Crashlytics: [core/no-app] No Firebase App '[DEFAULT]' has been created - call Firebase.initializeApp()
E flutter : [ERROR:flutter/runtime/dart_vm_initializer.cc(40)] Unhandled Exception: [core/no-app] No Firebase App '[DEFAULT]' has been created - call Firebase.initializeApp()
E flutter : #0      MethodChannelFirebase.app (package:firebase_core_platform_interface/src/method_channel/method_channel_firebase.dart:192)
E flutter : #1      Firebase.app (package:firebase_core/src/firebase.dart:79)
E flutter : #2      FirebaseCrashlytics.instance (package:firebase_crashlytics/src/firebase_crashlytics.dart:33)
E flutter : #3      CrashyticsClient._crashlytics (package:grexa_app/src/analytics/crashytics_client.dart:15)
E flutter : #4      CrashyticsClient.recordError (package:grexa_app/src/analytics/crashytics_client.dart)
E flutter : #5      registerErrorHandlers.<anonymous closure> (package:grexa_app/main.dart:90)
E flutter : #6      PlatformDispatcher._dispatchError (dart:ui/platform_dispatcher.dart:1505)
E flutter : #7      _onError (dart:ui/hooks.dart:418)
E flutter :
E flutter : [ERROR:flutter/runtime/dart_vm_initializer.cc(40)] Unhandled Exception: PlatformException(java.util.concurrent.ExecutionException: java.util.concurrent.ExecutionException: java.util.concurrent.ExecutionException: java.lang.NullPointerException: FirebaseCrashlytics component is not present., ExecutionException, ...
E flutter : Caused by: java.lang.NullPointerException: FirebaseCrashlytics component is not present.
E flutter : 	at io.flutter.plugins.firebase.core.FlutterFirebasePluginRegistry.lambda$getPluginConstantsForFirebaseApp$0(...)
```

The important line is the first one: **`NoSuchMethodException: …Registrar.<init> []`**. `<init>` is Java's name for a constructor, and `[]` means "with no arguments". The app is looking for an empty constructor that is not in the APK any more.

## Why debug works and release does not

| | Debug (`flutter run`) | Release (`flutter build apk`) |
|---|---|---|
| R8 (code shrinker) runs? | No | **Yes** |
| Every class and constructor in the APK? | Yes | Only what R8 thinks is used |
| Firebase starts? | ✅ | ❌ (before the fix) |

**R8** is the Android tool that makes release APKs smaller. It removes every class, method and constructor that it cannot see being used. Code that is only reached **by reflection** (created from a class name at runtime) is invisible to R8, so libraries ship **keep rules** that tell R8 "do not remove this".

## How Firebase starts (and why it needs the constructor)

Firebase is split into parts: Crashlytics, Messaging, Installations, Analytics and so on. Each part has a small **Registrar** class that tells Firebase what it provides. At start-up, Firebase reads the Registrar class names from the app's manifest and creates each one by reflection:

```text
"com.google.firebase.crashlytics.CrashlyticsRegistrar"  →  Class.forName(...)  →  new CrashlyticsRegistrar()
```

No Dart, Java or Kotlin code ever writes `new CrashlyticsRegistrar()`, so R8 only keeps that empty constructor if a keep rule says so.

## What AGP 9 changed

**In one line:** AGP 9 reads keep rules more strictly. `-keep class X` now keeps the class, but **not** its empty constructor.

**Before (AGP 8):** `-keep class X` kept the class **and**, as a side effect, its no-argument constructor.

**After (AGP 9):** the new default `android.r8.strictFullModeForKeepRules=true` drops that side effect. To keep the constructor, the rule has to say it: `-keep class X { void <init>(); }`.

**What it means for Grexa:** our Firebase version shipped exactly the old-style rule. The R8 configuration of our build (`build/app/outputs/mapping/devRelease/configuration.txt`) showed:

```proguard title="from com.google.firebase:firebase-components:18.0.0"
-keep class * implements com.google.firebase.components.ComponentRegistrar
-keep,allowshrinking interface com.google.firebase.components.ComponentRegistrar
```

No `{ void <init>(); }`. On AGP 9, R8 kept the Registrar classes but removed their constructors, so the full chain was:

1. App starts → Firebase tries `new CrashlyticsRegistrar()` and the others by reflection.
2. Constructor is gone → `NoSuchMethodException: …Registrar.<init> []`.
3. Firebase cannot start → `No Firebase App '[DEFAULT]'`, `FirebaseCrashlytics component is not present`.
4. Start-up throws, `FlutterNativeSplash.remove()` is never called → **the splash screen stays forever**.

### What the official docs say

**AGP 9.0 release notes**, section *Behavior changes*. The table opens with *"AGP 9.0 includes updates to the following Gradle properties' defaults. This gives you the choice to preserve the AGP 8.13 behavior when upgrading"*. Our property's row:

| Property | Function | AGP 8.13 → AGP 9.0 | Recommendation |
|---|---|---|---|
| `android.r8.strictFullModeForKeepRules` | *"Allows R8 to keep less by not implicitly keeping the default constructor when a class is kept. That is, `-keep class A` no longer implies `-keep class A { <init>(); }`"* | `false` → `true` | *"If your project's keep rules are already complete, no change is required."* *"Replace `-keep class A` with `-keep class A { <init>(); }` in your project's keep rules for any cases where you need the default constructor to be kept."* |

**Android: Add keep rules**, section *Class specification*:

> Starting in Android Gradle Plugin (AGP) 9.0 (with R8 full mode and `android.r8.strictFullModeForKeepRules=true` enabled by default), omitting the member specification keeps only the class itself and no longer implicitly keeps its default constructor (`void <init>();`). Always specify members explicitly when constructors or methods are invoked reflectively.

and section *Omit the member specification*:

> In AGP 8.x (or when `android.enableR8.fullMode=false` or `android.r8.strictFullModeForKeepRules=false`), R8 implicitly expands `-keep class com.example.MyClass` to include `void <init>();`.

That is exactly our case. Firebase creates its Registrars "reflectively", and its rule was the "omitting the member specification" kind.

**Firebase Android release notes**, top of the page: *"we stopped releasing new versions of the KTX modules, and we removed the KTX libraries from the Firebase Android BoM (v34.0.0)"*. That is why `firebase-crashlytics-ktx` had to change (see below).

**FlutterFire `firebase_core` changelog**, 4.0.0:

> **BREAKING** **FEAT**: bump iOS SDK to version 12.0.0 (#17549).
> **BREAKING** **FEAT**: bump Android SDK to version 34.0.0 (#17554).

**Firebase's own rule fix:** we did not find it in Firebase's release notes, so we checked the published `firebase-components` files on Google's Maven repository ourselves (the `proguard.txt` inside each `.aar`). 18.0.0 has the rule without `<init>`, and 18.0.1 / 19.0.0 / 20.0.0 have `{ void <init>(); }` (shown further down).

:::tip[Seedhi baat]
AGP 9 ne R8 ke rules strict kar diye. Purane Firebase ke rule mein constructor ka naam nahi tha, isliye release APK mein Firebase ke Registrar ke constructor delete ho gaye. Firebase start nahi hua aur app splash pe atak gaya. Debug mein R8 chalta hi nahi, isliye wahan sab theek tha.
:::

## Was only Firebase affected?

Yes. We built the release APK twice, once with the old behaviour (`strictFullModeForKeepRules=false`) and once with AGP 9's default (`true`), and compared R8's `usage.txt` (the list of everything R8 removed). Only **20 constructors** are removed in strict mode and not in the old mode:

| Library | Constructors | Problem? |
|---|---|---|
| Firebase | 13 | ❌ **Yes, this is the crash.** The Registrars (`CrashlyticsRegistrar`, `FirebaseMessagingKtxRegistrar`, `FirebaseInstallationsKtxRegistrar` and their `.ktx` copies). The other Crashlytics classes (`CrashlyticsCore`, `FileStore`, …) went with them, because only the Registrar called them. |
| PostHog | 6 | ✅ No. Gson `TypeToken` helpers written as `new TypeToken<…>(){}`: they are created with `new`, not by reflection, so R8 only removed constructors that nothing calls. |
| Play Services Tasks | 1 | ✅ No. Only used by the removed Crashlytics code. |
| WorkManager, Room, Glide, others | 0 | ✅ Nothing changed. |

## The options we looked at

| Option | What | Verdict |
|---|---|---|
| `android.r8.strictFullModeForKeepRules=false` in `gradle.properties` | Turns AGP 9's strict reading off for the whole app | Works, but only a migration switch. It changes R8 for every library, not just Firebase. |
| Our own rule in `android/app/proguard-rules.pro` | `-keep class * implements …ComponentRegistrar { void <init>(); }` | Works and is targeted, but it is custom code we have to remember and later remove. |
| **Upgrade FlutterFire to 4.x** | Newer Firebase ships the fixed rule itself | ✅ **Chosen.** No custom rule, no global switch, Firebase is current. |

Firebase fixed its own rule in `firebase-components` **18.0.1**. We checked the rule inside the published files:

```proguard title="firebase-components 18.0.1, 19.0.0, 20.0.0"
-keep class * implements com.google.firebase.components.ComponentRegistrar { void <init>(); }
-keep,allowshrinking interface com.google.firebase.components.ComponentRegistrar
```

We were on 18.0.0 because of this chain:

```text
firebase_core 3.15.2 → Firebase Android BoM 33.16.0 → firebase-common 21.0.0 → firebase-components 18.0.0
```

The next major BoM (34.0.0) brings `firebase-components` 19.0.0. FlutterFire moved to BoM 34 in `firebase_core` **4.0.0**.

## The fix: FlutterFire 4.x

### Versions

| Package | Before | After |
|---|---|---|
| `firebase_core` | 3.15.2 | **4.15.2** |
| `firebase_analytics` | 11.6.0 | 12.6.1 |
| `firebase_crashlytics` | 4.3.10 | 5.4.1 |
| `firebase_messaging` | 15.2.10 | 16.7.1 |
| `firebase_performance` | 0.10.1+10 | 0.11.7 |
| `firebase_remote_config` | 5.5.0 | 6.7.1 |
| Firebase Android BoM | 33.16.0 | **34.19.0** |
| `firebase-components` (Android) | 18.0.0 | **19.0.0** |
| Firebase iOS SDK | 11.15.0 | **12.19.3** |

We stayed on the 4.x line: it is the smallest jump that fixes the problem. 5.x (BoM 35, iOS SDK 13) is a separate decision. Every breaking change inside the native Firebase SDKs for this jump is checked on [Firebase SDK changes](./firebase-sdk-changes.md).

### Breaking changes in FlutterFire 4.x and what they mean for Grexa

| Breaking change | Affects Grexa? | What we do |
|---|---|---|
| Android BoM 34: the `-ktx` libraries are removed | **Yes** | ✅ `firebase-crashlytics-ktx` → `firebase-crashlytics` (below) |
| `firebase_analytics` 12 removes `setCurrentScreen` and `logSetCheckoutOption` | No | ➖ We don't call them (`Clarity.setCurrentScreenName` is a different package) |
| BoM 34 needs Android `minSdk` 23+ | No | ➖ Flutter 3.50 already uses 24 |
| iOS SDK 12 needs iOS 15+ | No | ➖ Already iOS 15 (Step 12) |
| Other plugins: only the native SDK version moves | No | ➖ No Dart API change |

No other package in the app depends on Firebase, so nothing else moved.

### Grexa code before/after

```diff title="pubspec.yaml"
-  firebase_core: ^3.10.0
-  firebase_remote_config: ^5.3.1
+  firebase_core: ^4.15.2
+  firebase_remote_config: ^6.7.1
 ...
-  firebase_crashlytics: ^4.3.10
-  firebase_analytics: ^11.6.0
+  firebase_crashlytics: ^5.4.1
+  firebase_analytics: ^12.6.1
 ...
-  firebase_messaging: ^15.2.10
+  firebase_messaging: ^16.7.1
 ...
-  firebase_performance: ^0.10.1+10
+  firebase_performance: ^0.11.7
```

Our native Android code (`android/app/src/main/kotlin/ai/grexa/app/api/ApiClient.kt`, used by the after-call popup) calls `FirebaseCrashlytics.getInstance()` directly, so the app module still needs Crashlytics. The `-ktx` artifact no longer exists in BoM 34, and the plain one has the same `FirebaseCrashlytics` class. We take its version from the same BoM that FlutterFire uses, so both always match:

```diff title="android/app/build.gradle"
-    implementation 'com.google.firebase:firebase-crashlytics-ktx:19.4.3'
+    implementation platform('com.google.firebase:firebase-bom:34.19.0')
+    implementation 'com.google.firebase:firebase-crashlytics'
```

`pubspec.lock` and `ios/Podfile.lock` changed automatically (`pub get`, `pod update` of the Firebase pods only).

**Not changed:** `android/gradle.properties`. AGP 9's strict mode stays **on**.

## Two problems on the way, and their fixes

### `pod update`: "Error in the HTTP2 framing layer"

```text
[!] CDN: trunk URL couldn't be downloaded: https://cdn.jsdelivr.net/cocoa/Specs/8/b/d/FirebaseCore/12.19.3/FirebaseCore.podspec.json Response: Error in the HTTP2 framing layer
```

A network problem between CocoaPods and the CDN, not in our code: the same URL downloads fine with `curl`. Fix: download the failing file into CocoaPods' cache over HTTP/1.1 and run `pod update` again (needed twice, for `FirebaseCore` and `GoogleUtilities`):

```bash
U=https://cdn.jsdelivr.net/cocoa/Specs/8/b/d/FirebaseCore/12.19.3/FirebaseCore.podspec.json
P=${U#https://cdn.jsdelivr.net/cocoa/}
mkdir -p ~/.cocoapods/repos/trunk/$(dirname $P)
curl --http1.1 -o ~/.cocoapods/repos/trunk/$P $U
```

### iOS build: "must be imported from module 'firebase_core.Swift'"

```text
Modules Issue (Xcode): Definition of 'FLTFirebaseCorePlugin' must be imported from module 'firebase_core.Swift' before it is required
/Users/silicon/grexa/grexa-app/ios/Runner/GeneratedPluginRegistrant.m:243:3
```

`firebase_core` 4.x rewrote its iOS plugin in Swift, so the Objective-C header `FLTFirebaseCorePlugin.h` no longer exists. An old copy from the 3.x build was still in `build/ios/Debug-dev-iphonesimulator/firebase_core/…/Headers/`, and `GeneratedPluginRegistrant.m` picked it up. Fix: delete the old iOS build output (`rm -rf build/ios`) and build again. Nothing to commit.

## Check

| Check | Result |
|---|---|
| `fvm flutter analyze` | ✅ 0 errors (base branch and top of the stack) |
| `configuration.txt` | ✅ Rule now from `firebase-components:19.0.0` with `{ void <init>(); }` |
| `usage.txt` | ✅ No Registrar constructor removed (only 2 private constructors of helper classes) |
| Release APK, Android emulator, strict mode **on** | ✅ `FirebaseApp initialization successful`, `Initializing Firebase Crashlytics 20.1.1`, app reaches **Get Started** |
| iOS simulator (iPhone 18 Pro) | ✅ `[Firebase/Crashlytics] Version 12.19.3`, app reaches **Get Started**, push permission prompt shows |

Still to test on real phones: push notification arrives and opens the right screen, a Crashlytics event shows in the console, Remote Config values load, Analytics events in DebugView.

:::note[Seen in the log, not from this change]
`Error initializing Crashlytics: [core/no-app] …` still prints once at start-up. `lib/main.dart` calls `CrashyticsClient.initialize()` (line 53) before `Firebase.initializeApp()` (line 56), same as on `master`. The error is caught and the app continues. Out of scope here.
:::

## Stack after this commit

The fix sits right after the AGP 9 commits on the base branch, and every PR branch was rebased on it:

```text
feat/flutter-3.50-upgrade
  efa435ec2  Pin Flutter 3.50.0 with FVM
  3678c27ab  Resolve packages on Flutter 3.50.0
  2b0fadfe9  Gradle 9.5.0
  4ef9e1661  AGP 9.3.1                         ← problem came here (strict keep rules on)
  0693de16a … 36cdcd644  Steps 6–17
  79715f1c7  FlutterFire 4.x                   ← fix (new)
chore/flutter-3.50-package-upgrades      1d44a9123 Kotlin 2.4.20, 90dbbe262 NDK 28.2
chore/riverpod-3                         035a71641 Riverpod 3 (pubspec.lock regenerated)
chore/flutter-3.50-version-changes       c9baabbff … faa1cf7b7  Flutter 3.32 … 3.50
chore/flutter-3.50-go-router-and-lints   2a7616e3a … 5b28c6809  go_router 18, lints, booking card
```

Every PR branch below the fix was built on a base that already had AGP 9, so release APKs from **all** of them were stuck on splash until this rebase. Old hashes before the rebase: package-upgrades `339e7ad24`, riverpod-3 `a267ffe0b`, version-changes `34b58e335`, go-router-and-lints `d0ea74cca`.

### How the stack was rebased

The new commit went on the base branch, so each PR branch was moved onto the new tip of the branch below it (`git rebase --onto <new parent> <old parent> <branch>`), bottom to top. The only conflict was `pubspec.lock` in the Riverpod 3 commit: both sides changed it. `pubspec.yaml` merged cleanly, so the lock was regenerated from it (`git checkout --theirs pubspec.lock` + `fvm flutter pub get`), which gives FlutterFire 4.15.2 **and** Riverpod 3.5.0. After the rebase, `fvm flutter analyze` showed 0 errors on the top branch, and the branches were pushed with `--force-with-lease`.

### Next time: rebase the whole stack in one command

Whenever a lower branch gets new commits (a review fix, another base fix), run this. `--update-refs` (git 2.38+) rebases the top branch and moves every branch in between with it:

```bash
cd ~/grexa/grexa-app && git fetch origin && \
git checkout chore/flutter-3.50-go-router-and-lints && \
git rebase --update-refs feat/flutter-3.50-upgrade && \
fvm flutter pub get && fvm flutter analyze --no-fatal-infos --no-fatal-warnings && \
git push --force-with-lease origin \
  chore/flutter-3.50-package-upgrades chore/riverpod-3 \
  chore/flutter-3.50-version-changes chore/flutter-3.50-go-router-and-lints
```

- If the new commits are on a **middle** branch (for example `chore/riverpod-3`), put that branch name in place of `feat/flutter-3.50-upgrade`.
- If the rebase stops on `pubspec.lock`: `git checkout --theirs pubspec.lock && fvm flutter pub get && git add pubspec.lock && git rebase --continue`, then run the rest of the command (`pub get` onwards).
- `--force-with-lease` refuses to push if someone else pushed to the branch in the meantime, so nobody's work is overwritten.

**Teammates with these branches checked out** must not `git pull` after a force-push. Run this instead, once per branch they have (it throws away their local copy of that branch, so commit or stash first):

```bash
git fetch origin && git checkout <branch> && git reset --hard origin/<branch>
```

**Status:** ✅ Done.

## Official links

- [AGP 9 release notes: `android.r8.strictFullModeForKeepRules`](https://developer.android.com/build/releases/agp-9-0-0-release-notes)
- [Android: add keep rules](https://developer.android.com/topic/performance/app-optimization/add-keep-rules)
- [Firebase Android release notes (BoM 34.0.0)](https://firebase.google.com/support/release-notes/android)
- [FlutterFire `firebase_core` 4.0.0 changelog](https://pub.dev/packages/firebase_core/changelog)
