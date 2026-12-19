---
sidebar_position: 5
title: Android build tools
description: What Gradle, AGP, the Kotlin plugin and Java do, and the minimum versions Flutter 3.50 requires.
---

# Android build tools

**In one line:** Gradle runs the Android build, AGP teaches it how to build an Android app, the Kotlin plugin compiles Kotlin code, and Java runs all of them.

This page is about **versions**. For how the build works step by step, see [How the Android build works](./android-build-flow.md).

## The four tools

| Tool | What it does | Where Grexa sets it |
|---|---|---|
| **Gradle** | The build manager. Runs every step: compile, add packages, produce the APK | `android/gradle/wrapper/gradle-wrapper.properties` |
| **AGP** (Android Gradle Plugin) | Adds the Android-specific steps to Gradle | `android/settings.gradle` (`com.android.application`) |
| **KGP** (Kotlin Gradle Plugin) | Compiles Kotlin code (our `MainActivity` and many plugins) | `android/settings.gradle` (`org.jetbrains.kotlin.android`) |
| **Java (JDK)** | Gradle itself runs on Java | Your machine / CI |

### The Gradle wrapper

We do not install Gradle by hand. `gradle-wrapper.properties` holds a download link:

```properties
distributionUrl=https\://services.gradle.org/distributions/gradle-9.5.0-all.zip
```

On the first build it downloads that exact Gradle. So every developer and CI uses the same version, and changing the number in this one line upgrades Gradle for everyone.

## What Flutter 3.50 checks

Before every Android build, Flutter checks the versions. Below the **error** line the build stops. Below the **warning** line it only warns. Numbers from Flutter 3.50.0's `DependencyVersionChecker.kt`:

| Tool | Error below | Warning below | Grexa on `master` |
|---|---|---|---|
| Gradle | 9.3.1 | 9.5.0 | 8.9 ❌ |
| AGP | 9.1.1 | 9.3.1 | 8.7.2 ❌ |
| KGP | 2.4.10 | 2.4.20 | 2.1.0 ❌ |
| Java | 17 | 17 | 17 ✅ |

Gradle is checked first, so it was our first error. Each fix shows the next one.

The error message offers `--android-skip-build-dependency-validation` to skip the check. We do not use it: the old tools are not supported by Flutter 3.50 and would fail later in a less clear way.

## Files Flutter changes by itself

On the first Android build, Flutter 3.50 runs "migrators" that edit our files (the `Upgrading build.gradle` / `Upgrading gradle.properties` lines):

- `android/app/build.gradle`: `minSdk = 23` → `minSdkVersion = flutter.minSdkVersion`. See [minSdk](./android-min-sdk.md).
- `android/gradle.properties`: adds `android.builtInKotlin=false` and `android.newDsl=false`. AGP 9 turns on a new built-in Kotlin support and a new build-file format by default. Setting both to `false` keeps the old behaviour, because many plugins are not ready for the new one yet.

## Why Kotlin shows 2.4.10

After AGP was raised, the build printed `Kotlin version (2.4.10)` even though `settings.gradle` says `2.1.0`.

- The Flutter Gradle plugin in Flutter 3.50.0 has its own dependency: `implementation("org.jetbrains.kotlin:kotlin-gradle-plugin:2.4.10")` (in `flutter_tools/gradle/build.gradle.kts`).
- When two places ask for different versions of the same library, Gradle uses the **highest** one. So 2.1.0 is silently replaced by 2.4.10.
- That is why it is only a **warning** (2.4.10 is not below the 2.4.10 error line, but it is below the 2.4.20 warning line), not an error.

The fix is still to write the real version in `settings.gradle`, so the file matches what is actually used.

## AGP 9 turns off `resValues`

AGP 9 changed the default of `android.defaults.buildfeatures.resvalues` from `true` to `false`. Grexa's `prod` and `dev` flavors set the app name with `resValue`, so `app` has to turn it back on with `buildFeatures { resValues true }`. Full explanation: [resValue](./android-res-values.md).

## How to explain it to someone

> The Android app is built by a set of tools. The new Flutter refuses to work with the old versions of those tools, so we update them one by one: Gradle first, then the Android plugin, then the Kotlin plugin. Users do not see any of this.

:::tip[Seedhi baat]
Gradle build chalata hai, AGP usko Android sikhata hai, KGP Kotlin compile karta hai. Flutter 3.50 purane versions par build rok deta hai, isliye teeno ek-ek karke upgrade karne hain. User ko kuch nahi dikhega.
:::

## Official links

- Flutter: raised minimum Android build tool versions: https://docs.flutter.dev/release/breaking-changes/android-build-tool-minimum-versions
- Flutter: migrate to built-in Kotlin: https://docs.flutter.dev/release/breaking-changes/migrate-to-built-in-kotlin
- Gradle wrapper: https://docs.gradle.org/current/userguide/gradle_wrapper.html
- Gradle releases: https://gradle.org/releases/
- AGP and Gradle compatibility: https://developer.android.com/build/releases/gradle-plugin#updating-gradle
- AGP 9.0 release notes (default changes such as `resValues`): https://developer.android.com/build/releases/agp-9-0-0-release-notes
- AGP 9.0 DSL changes (`android.newDsl`): https://developer.android.com/build/releases/agp-9-0-0-release-notes#android-gradle-plugin-changed-dsl
