---
sidebar_position: 9
title: minSdk
description: What minSdk is and why Flutter 3.50 moves the Grexa app from Android 6 to Android 7 as the oldest supported version.
---

# minSdk (oldest Android version)

**In one line:** `minSdk` is the oldest Android version the app can be installed on.

## How it works

Each Android version has an API level number:

| API level | Android version |
|---|---|
| 23 | Android 6 |
| 24 | Android 7 |

If a phone's Android is older than `minSdk`, the Play Store does not offer the app, and the APK does not install.

## What changed in Grexa

| | Before | After |
|---|---|---|
| `android/app/build.gradle` | `minSdk = 23` | `minSdkVersion = flutter.minSdkVersion` |
| Value | 23 (Android 6) | **24 (Android 7)** |

We did not make this change. Flutter 3.50 did it during the first `fvm flutter build apk` (the `Upgrading build.gradle` line).

## Why we cannot keep 23

Flutter 3.50 has a migrator that runs before every Android build. It looks for `minSdk` (or `minSdkVersion`) set to **16–23** in `android/app/build.gradle` and replaces it with `flutter.minSdkVersion`, which is **24** in Flutter 3.50.0. If we change it back to 23, the next build changes it again.

## Who is affected

- **Users on Android 6:** cannot install the new version and will not get updates. Users on Android 7 and newer see no difference.
- **Product / QA:** should know about this before release, and can check how many active users are on Android 6.

## How to explain it to someone

> The new Flutter does not support Android 6 any more. After this upgrade, the app needs Android 7 or newer. People still on Android 6 keep their current version but will not get updates.

:::tip[Seedhi baat]
Flutter 3.50 ke saath app Android 6 par install nahi hogi, kam se kam Android 7 chahiye. Ye Flutter khud har build par set karta hai, hum 23 wapas nahi rakh sakte.
:::

## Official links

- Android API levels: https://developer.android.com/tools/releases/platforms
- `minSdk` in the manifest/build file: https://developer.android.com/guide/topics/manifest/uses-sdk-element
- Flutter supported platforms: https://docs.flutter.dev/reference/supported-platforms
