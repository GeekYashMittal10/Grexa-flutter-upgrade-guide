---
sidebar_position: 2
title: "Kotlin and NDK"
description: The two Android version warnings left after the Flutter 3.50 upgrade, why they appear, and how we fixed them.
---

# Kotlin and NDK

After the [Upgrade guide](./steps.md), the Android build passes but prints two version warnings. This page explains both and how we fixed them.

## Concepts you need

| Word | Meaning |
|---|---|
| **Kotlin** | A language for Android code. Flutter's Android side and many plugins have Kotlin code |
| **KGP (Kotlin Gradle Plugin)** | The tool that compiles Kotlin code during the Android build. Its version is set in `android/settings.gradle` |
| **NDK (Native Development Kit)** | Android's tools for C/C++ code. Some plugins (audio, call log, …) have such code, and the NDK compiles it |
| **Gradle picks the highest version** | When two parts of the build ask for different versions of the same tool or library, Gradle uses the **highest** one |

Neither warning stops the build. They are warnings that future Flutter versions will need the newer versions.

## 1. Kotlin version will soon be dropped

### Error kya tha

```bash
fvm flutter build apk
```

```text
Warning: Flutter support for your project's Kotlin version (2.4.10) will soon be dropped.
Please upgrade your Kotlin version to a version of at least 2.4.20 soon.
```

### Kyun hua

1. Flutter 3.50 wants KGP **2.4.20** or newer.
2. Our `android/settings.gradle` asks for KGP **2.1.0**.
3. The warning says **2.4.10**, not 2.1.0. That is because the Flutter Gradle plugin itself brings in KGP 2.4.10, and Gradle picks the highest version. So 2.4.10 wins over our 2.1.0.
4. 2.4.10 is still below Flutter's line of 2.4.20, so Flutter warns.

### Solution kya hai

Set KGP to 2.4.20 in `settings.gradle`:

```diff title="android/settings.gradle"
-    id "org.jetbrains.kotlin.android" version "2.1.0" apply false
+    id "org.jetbrains.kotlin.android" version "2.4.20" apply false
```

After this, the build passes and the warning is gone.

:::tip[Seedhi baat]
Flutter 3.50 ko Kotlin plugin 2.4.20 chahiye. Hum 2.1.0 likhe the, Flutter khud 2.4.10 laa raha tha, dono kam the. `settings.gradle` mein 2.4.20 kar diya, warning chali gayi.
:::

## 2. NDK version mismatch

### Error kya tha

```text
Your project is configured with Android NDK 27.0.12077973, but the following plugin(s)
depend on a different Android NDK version:
- audio_session requires Android NDK 28.2.13676358
- call_log requires Android NDK 28.2.13676358
- … (42 plugins in total)
Fix this issue by using the highest Android NDK version (they are backward compatible).
```

### Kyun hua

1. Our `android/app/build.gradle` fixes the NDK version to `27.0.12077973`. This line was there since the project was first set up.
2. Plugins use `flutter.ndkVersion`, which is **28.2.13676358** in Flutter 3.50.
3. So the app says 27, and 42 plugins say 28.2. Flutter warns about the mismatch.
4. The warning itself gives the fix: use the highest version, because newer NDKs can build code meant for older ones ("backward compatible").

### Solution kya hai

Use the same NDK as the plugins:

```diff title="android/app/build.gradle"
-    ndkVersion = "27.0.12077973"
+    ndkVersion = "28.2.13676358"
```

After this, the build passes and the NDK warning is gone. You need NDK 28.2.13676358 installed (see [Team guide](./team-guide.md)).

:::tip[Seedhi baat]
App NDK 27 bol rahi thi, plugins 28.2 maang rahe the. NDK purana code bhi bana leta hai, to app ko bhi 28.2 pe kar diya.
:::

## What is still printed

| Warning | Why it stays |
|---|---|
| `app` and 19 plugins apply the Kotlin Gradle Plugin, *"which will cause build failures in future versions of Flutter"* | Future Flutter wants AGP's built-in Kotlin. The 19 plugins must publish updated versions first. See [Left for later](./later.md) |
| `source value 8 is obsolete` | Java code inside some packages, not ours |
| `Gradle build failed to produce an .apk file` | Not an error. The app has two flavors, so build with `--flavor dev -t lib/main_dev.dart` (see [Step 4](./steps.md#step-4-fvm-flutter-build-apk)) |
