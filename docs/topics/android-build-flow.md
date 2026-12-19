---
sidebar_position: 4
title: How the Android build works
description: What happens inside `flutter build apk`, which tool does what, and where each one is set in the Grexa app.
---

# How the Android build works

**In one line:** `flutter build apk` compiles our Dart code, then hands over to Android's build system (Gradle + plugins), which compiles the native part and packs everything into one APK.

## Two kinds of code in one app

| Flutter side | Android side |
|---|---|
| Our Dart code (`lib/`) | Kotlin code (`MainActivity.kt`) |
| Widgets, business logic | `AndroidManifest.xml`, resources |
| Dart part of packages | Native (Kotlin/Java) part of plugins, for example Firebase |
| Compiled by **Flutter** | Built by **Gradle + plugins** |

Both end up in the same APK. So even a pure Flutter developer depends on the Android build tools.

## The players

| Player | Job | Where Grexa sets it |
|---|---|---|
| **Gradle** | The build manager. Decides which task runs when and runs it. Not Android-specific | `android/gradle/wrapper/gradle-wrapper.properties` |
| **AGP** (Android Gradle Plugin) | Teaches Gradle how to build an Android app: manifest, resources, DEX, APK, signing. Gives us the `android { }` block | `android/settings.gradle` → `com.android.application` |
| **KGP** (Kotlin Gradle Plugin) | Connects the Kotlin compiler to Gradle. KGP is not the compiler itself; it sets up the "compile Kotlin" tasks | `android/settings.gradle` → `org.jetbrains.kotlin.android` |
| **FGP** (Flutter Gradle Plugin) | The bridge from Flutter to Gradle: compiles Dart, adds Flutter assets and the Flutter plugins' Android code | Comes from the Flutter SDK itself |
| **JDK** (Java) | Gradle and all plugins run on it | Your machine / CI |

Grexa also uses two Firebase Gradle plugins: `com.google.gms.google-services` (reads `google-services.json`) and `com.google.firebase.crashlytics` (uploads crash symbols).

## The files, with Grexa's real code

### `android/settings.gradle`: where versions are chosen

```groovy title="android/settings.gradle (master)"
pluginManagement {
    def flutterSdkPath = { ... properties.getProperty("flutter.sdk") ... }()
    includeBuild("$flutterSdkPath/packages/flutter_tools/gradle")
    ...
}

plugins {
    id "dev.flutter.flutter-plugin-loader" version "1.0.0"
    id "com.android.application" version "8.7.2" apply false
    id "com.google.gms.google-services" version "4.3.15" apply false
    id "com.google.firebase.crashlytics" version "2.8.1" apply false
    id "org.jetbrains.kotlin.android" version "2.1.0" apply false
}

include ":app"
```

- `flutter.sdk` is read from `android/local.properties`. Flutter writes that file on every build. On our branch it points to `~/fvm/versions/3.50.0`.
- `includeBuild(…/flutter_tools/gradle)` loads FGP **from the Flutter SDK**. So a new Flutter version means a new FGP, with new rules.
- `version "…" apply false` means: pick this version, but do not switch it on here. The `app` module switches it on.
- `flutter-plugin-loader` finds the Flutter packages that have Android code and adds them to the build.

### `android/app/build.gradle`: where the app is configured

```groovy title="android/app/build.gradle (master)"
plugins {
    id "com.android.application"
    id 'com.google.gms.google-services'
    id 'com.google.firebase.crashlytics'
    id "kotlin-android"
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id "dev.flutter.flutter-gradle-plugin"
}

android {
    namespace = "ai.grexa.app"
    compileSdk = 36
    defaultConfig {
        applicationId = "ai.grexa.app"
        minSdk = 23
        targetSdk = 36
    }
    // flavors: prod (ai.grexa.app) and dev (ai.grexa.app.dev)
}

flutter {
    source = "../.."
}
```

- `kotlin-android` is the short name of `org.jetbrains.kotlin.android` (KGP).
- `android { }` exists only because AGP is applied. Gradle alone does not know it.
- `flutter { source = "../.." }` tells FGP where the Flutter project (`pubspec.yaml`) is.

| Setting | Meaning |
|---|---|
| `namespace` | Package name for generated Android code |
| `compileSdk` | Which Android API we compile against |
| `minSdk` | Oldest Android the app installs on. See [minSdk](./android-min-sdk.md) |
| `targetSdk` | Which Android version's behaviour the app follows |
| `applicationId` | The app's unique ID on the Play Store |

### `android/gradle.properties`: switches

Build-wide flags, for example `android.useAndroidX=true`. Flutter 3.50 adds `android.builtInKotlin=false` and `android.newDsl=false` here (see [Android build tools](./android-build-tools.md#files-flutter-changes-by-itself)).

## What happens when you run `fvm flutter build apk`

1. **Flutter CLI starts.** Runs `pub get`, runs its migrators (the `Upgrading build.gradle` lines), writes `local.properties`.
2. **Flutter calls Gradle** through `android/gradlew` (for example the task `assembleRelease`).
3. **Gradle wrapper** downloads/uses the version in `gradle-wrapper.properties`.
4. **Gradle reads `settings.gradle`** and loads AGP, KGP, the Firebase plugins and FGP at the versions listed there.
5. **Gradle configures `app/build.gradle`.** Each plugin is applied in order. When FGP is applied, it **checks the Gradle, AGP, KGP and Java versions**.
6. **Gradle builds a task graph** and runs the tasks, some in parallel:
   - FGP: compile Dart to native code (AOT), collect Flutter assets
   - KGP: compile Kotlin. A separate Java task compiles Java (and generated) code
   - AGP: process resources and manifest, make DEX files
7. **AGP packages and signs** everything into the APK.

Our Step 4 error happened at point 5: `android/app/build.gradle` **line 9** is `id "dev.flutter.flutter-gradle-plugin"`. FGP from Flutter 3.50 checked the Gradle version, found 8.9, and stopped the build before anything was compiled.

## Why versions must match

The tools call each other, so each one needs the others to be new enough:

- AGP 9 needs Gradle 9.
- KGP needs a Gradle and AGP it knows.
- AGP needs a minimum JDK.
- FGP (Flutter 3.50) needs minimum Gradle, AGP, KGP and Java versions.

That is why a Flutter upgrade can force Android tool upgrades even when our Dart code is fine.

## AGP 9 and built-in Kotlin

Until AGP 8, Kotlin was always added with KGP (`kotlin-android`). AGP 9 can compile Kotlin by itself ("built-in Kotlin"). Many Flutter plugins still apply KGP in their own Android build files, and using both ways together can break the build. So Flutter 3.50 sets `android.builtInKotlin=false`, which keeps the old KGP way. We do not remove KGP or turn on built-in Kotlin until all our plugins support it.

## Which layer is the error in?

Not every Android build error means "tool too old". A rough guide:

| Error looks like | Usually the layer |
|---|---|
| `Your project's Gradle/AGP/Kotlin version … is lower than Flutter's minimum` | FGP version check → update that tool |
| `Minimum supported Gradle version is …` | AGP ↔ Gradle mismatch |
| `Kotlin compilation failed`, `e: …kt` | Kotlin code, KGP, or a plugin's Kotlin code |
| `Namespace not specified` | A plugin's `build.gradle` (AGP 8+ rule) |
| `SDK location not found` / `compileSdk` errors | Android SDK setup |
| `Duplicate class …` | Two dependencies bring the same library |
| An error inside `~/.pub-cache/…/android/…` | A third-party Flutter plugin |

## How to explain it to someone

> Flutter compiles our Dart code, but the APK is put together by Android's build system: Gradle runs the build, AGP knows Android, KGP compiles Kotlin, and the Flutter plugin connects Flutter to all of it. The new Flutter brings a new Flutter plugin that refuses old versions of those tools, so we upgrade them one by one.

:::tip[Seedhi baat]
Gradle manager hai, AGP Android ka expert, KGP Kotlin ka, aur FGP Flutter ko in sab se jodta hai. FGP Flutter SDK ke andar se aata hai, isliye Flutter 3.50 aate hi naye rules aaye aur Gradle 8.9 par build ruk gaya.
:::

## Official links

- Gradle wrapper: https://docs.gradle.org/current/userguide/gradle_wrapper.html
- Configure your Android build: https://developer.android.com/build
- AGP and Gradle compatibility: https://developer.android.com/build/releases/gradle-plugin#updating-gradle
- Kotlin Gradle plugin: https://kotlinlang.org/docs/gradle.html
- Flutter: migrate to built-in Kotlin: https://docs.flutter.dev/release/breaking-changes/migrate-to-built-in-kotlin
- Flutter: Android build tool minimum versions: https://docs.flutter.dev/release/breaking-changes/android-build-tool-minimum-versions
