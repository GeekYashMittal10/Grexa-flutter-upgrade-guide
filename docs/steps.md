---
sidebar_position: 1
title: Upgrade guide
description: Each error we hit while moving the Grexa app from Flutter 3.32.8 to 3.50.0, and the fix.
slug: /
---

# Upgrade guide

## How we find each step

With Flutter 3.50.0 active, we run these commands in order and fix the **first** thing that fails:

1. `fvm flutter pub get`
2. `fvm flutter analyze`
3. `fvm flutter build apk`
4. `fvm flutter build ios`
5. `fvm flutter build web`
6. `fvm flutter run` on a real device

## The steps

| # | Command | Result | Fix | Know in depth |
|---|---|---|---|---|
| 1 | `fvm use 3.50.0` | Setup | Pin Flutter 3.50.0 in `.fvmrc` | [FVM](./topics/fvm.md) |
| 2 | `fvm flutter pub get` | ✅ No error | Flutter updated 13 packages in `pubspec.lock` and `analysis_options.yaml` by itself | [Packages and the lock file](./topics/packages-and-lock-file.md) |
| 3 | `fvm flutter analyze` | ✅ 0 errors | Nothing fixed. 942 new deprecation notes, left for later | [Analyze and deprecations](./topics/analyze-and-deprecations.md) |
| 4 | `fvm flutter build apk` | ❌ Gradle 8.9 too old | Gradle 8.9 → 9.5.0 ✅ | [How the Android build works](./topics/android-build-flow.md), [Android build tools](./topics/android-build-tools.md), [minSdk](./topics/android-min-sdk.md) |
| 5 | `fvm flutter build apk` | ❌ AGP 8.7.2 too old | AGP 8.7.2 → 9.3.1 ✅ | [Android build tools](./topics/android-build-tools.md) |
| 6 | `fvm flutter build apk` | ❌ `resValue` feature disabled | `buildFeatures { resValues true }` ✅ | [resValue](./topics/android-res-values.md) |
| 7 | `fvm flutter build apk` | ❌ `file_picker`: Java 11 vs Kotlin 1.8 | `file_picker` 10.2.4 → 10.3.10 (lock only) ✅ | [JVM target](./topics/jvm-target.md) |
| 8 | `fvm flutter build apk` | ❌ `insta_assets_crop` compiles against API 31, its libraries need 34 | Override `compileSdk 34` for that plugin ✅ | [compileSdk](./topics/compile-sdk.md) |
| 9 | `fvm flutter build apk` | ❌ `cronet_http` compiles against API 31, `jni` needs 35 | Add `cronet_http` to the same rule, `compileSdk 35` ✅ | [compileSdk](./topics/compile-sdk.md) |
| 10 | `fvm flutter build apk` | ❌ `webengage_flutter_android` compiles against API 33 | `webengage_flutter_android` 2.0.0 → 2.1.0 (lock only) ✅ | [compileSdk](./topics/compile-sdk.md) |
| 11 | `fvm flutter build apk` | ❌ Crashlytics Gradle plugin: `groovy/util/XmlSlurper` | Crashlytics plugin 2.8.1 → 3.0.8, google-services 4.3.15 → 4.6.0 ✅ | [Firebase Gradle plugins](./topics/firebase-gradle-plugins.md) |
| 12 | `fvm flutter build ios --flavor dev -t lib/main_dev.dart --no-codesign` | ℹ️ No error: Flutter moves iOS to 15.0 by itself | Keep Flutter's change | [iOS minimum version](./topics/ios-min-version.md) |
| 13 | same | ❌ `Multiple commands produce … WebEngage.framework` | Turn Swift Package Manager off for the project (same as `master`) ✅ | [CocoaPods and Swift Package Manager](./topics/cocoapods-and-spm.md) |
| 14 | `fvm flutter run --flavor dev -t lib/main_dev.dart` on the iOS 27 simulator | ❌ App does not launch: not migrated to UIScene | Migrate `AppDelegate` to UIScene (by hand, it is customised) | [UIScene](./topics/uiscene.md) |
| 15 | same, after the fix | ❌ Crash in `flutter_contacts` at start-up (fixed in 16) | UIScene: `AppDelegate` + `SceneDelegate` + `Info.plist` | [UIScene](./topics/uiscene.md) |
| 16 | same | ✅ App opens on iOS 27 | `flutter_contacts` 1.1.9+2 → 2.6.4 + 3 Dart lines | [UIScene](./topics/uiscene.md) |
| 17 | — (CI) | `pub get` would fail on Flutter 3.32.x | All 4 workflows → Flutter 3.50.0 ✅ | — |
| 18 | `fvm flutter build apk --flavor dev -t lib/main_dev.dart` + install | ❌ Release APK stuck on splash: `NoSuchMethodException: …Registrar.<init>` | FlutterFire 3.x → 4.x (Firebase BoM 33.16.0 → 34.19.0) ✅ | [Step 18: AGP 9 R8](./agp9-r8-firebase.md) |

## All files changed so far

| File | Before (`master`) | After (branch) | Step | Changed by |
|---|---|---|---|---|
| `.fvmrc` | — (no file) | `"flutter": "3.50.0"` | 1 | Us |
| `.gitignore` | — | `.fvm/` added | 1 | Us |
| `pubspec.lock` | Flutter 3.32.8 package versions, `file_picker` 10.2.4, `webengage_flutter_android` 2.0.0 | 13 SDK packages raised, `file_picker` 10.3.10, `webengage_flutter_android` 2.1.0 | 2, 7, 10 | `pub get` / `pub upgrade` |
| `analysis_options.yaml` | excludes `*.g.dart`, `*.freezed.dart` | also excludes `build/**`, `android/**`, `ios/**`, `web/**` | 2 | Flutter |
| `android/gradle/wrapper/gradle-wrapper.properties` | Gradle 8.9 | Gradle 9.5.0 | 4 | Us |
| `android/app/build.gradle` | `minSdk = 23` | `minSdkVersion = flutter.minSdkVersion` (24) | 4 | Flutter |
| `android/gradle.properties` | — | `android.builtInKotlin=false`, `android.newDsl=false` | 4 | Flutter |
| `android/settings.gradle` | AGP 8.7.2 | AGP 9.3.1 | 5 | Us |
| `android/settings.gradle` | google-services 4.3.15, Crashlytics 2.8.1 | google-services 4.6.0, Crashlytics 3.0.8 | 11 | Us |
| `android/app/build.gradle` | `buildFeatures { buildConfig true }` | + `resValues true` | 6 | Us |
| `android/build.gradle` | — | `compileSdk 35` for `insta_assets_crop` and `cronet_http` only | 8, 9 | Us |
| `ios/Podfile` | `platform :ios, '13.0'` | `platform :ios, '15.0'` | 12 | Flutter |
| `ios/Runner.xcodeproj/project.pbxproj` | 27 × `IPHONEOS_DEPLOYMENT_TARGET = 13.0`, 9 × `12.0` | 36 × `15.0` | 12 | Flutter |
| `ios/Flutter/AppFrameworkInfo.plist` | `MinimumOSVersion` `12.0` | key removed | 12 | Flutter |
| `pubspec.yaml` | — | `flutter: config: enable-swift-package-manager: false` | 13 | Us |
| `ios/Runner/AppDelegate.swift` | plugins registered in `didFinishLaunching` | plugins registered in `didInitializeImplicitFlutterEngine`; new `SceneDelegate` class | 15 | Us |
| `ios/Runner/Info.plist` | no scene setup | `UIApplicationSceneManifest` → `SceneDelegate` | 15 | Us |
| `pubspec.yaml`, `pubspec.lock` | `flutter_contacts` 1.1.9+2 | `flutter_contacts` 2.6.4 | 16 | Us |
| `lib/src/utils/contact_book.dart`, `lib/src/utils/permission_service.dart` | 1.x API | 2.x API (3 lines) | 16 | Us |
| `ios/Podfile.lock` | `Flutter` pod checksum, Podfile checksum, `COCOAPODS: 1.16.2` | new checksums, `COCOAPODS: 1.17.0` | 12, 13 | `pod install` |

## Step 1: Pin Flutter 3.50.0 with FVM

**Command:** `fvm use 3.50.0`

**Result:** setup only, no error.

**Fix:**

```json title=".fvmrc (new file)"
{
  "flutter": "3.50.0"
}
```

```text title=".gitignore (added at the end)"
# FVM Version Cache
.fvm/
```

:::warning[Important]
Only this branch uses Flutter **3.50.0**. `master` and other branches stay on **3.32.8**.

On this branch always run **`fvm flutter …`**, not `flutter …`.
:::

**Files changed:**

| File | Before | After | Changed by |
|---|---|---|---|
| `.fvmrc` | — (no file) | `{ "flutter": "3.50.0" }` | Us |
| `.gitignore` | — | `# FVM Version Cache` + `.fvm/` at the end | Us |

**Read more:** [FVM](./topics/fvm.md)

## Step 2: `fvm flutter pub get`

**Command:** `fvm flutter pub get`

**Result:** no error.

```text
Changed 13 dependencies!
205 packages have newer versions incompatible with dependency constraints.
Upgrading analysis_options.yaml to exclude build and platform directories.
```

**Fix:** none needed from us. Flutter changed two files by itself:

- `pubspec.lock`: 13 packages that Flutter itself depends on moved up (for example `meta` 1.16.0 → 1.19.0, `intl` 0.20.2 → 0.20.3). `pubspec.yaml` did not change.
- `analysis_options.yaml`: added `build/**`, `android/**`, `ios/**`, `web/**` to the analyzer's exclude list.

**Why:** Flutter 3.50.0 asks for these package versions. We keep both changes.

**Files changed:**

| File | Before | After | Changed by |
|---|---|---|---|
| `pubspec.lock` | 13 packages at Flutter 3.32.8 versions (e.g. `meta` 1.16.0) | Flutter 3.50.0 versions (e.g. `meta` 1.19.0), plus new `listen` 1.0.1; Dart `>=3.8.0` → `>=3.13.0-0` | `pub get` |
| `analysis_options.yaml` | `exclude`: `**/*.g.dart`, `**/*.freezed.dart` | + `build/**`, `android/**`, `ios/**`, `web/**` | Flutter |

**Read more:** [Packages and the lock file](./topics/packages-and-lock-file.md)

## Step 3: `fvm flutter analyze`

**Command:** `fvm flutter analyze`

**Result:** **0 errors.** The Dart code compiles on Flutter 3.50.0.

| | `master` (3.32.8) | Branch (3.50.0) |
|---|---|---|
| error | 0 | 0 |
| warning | 85 | 85 |
| info | 218 | 1160 |

**Fix:** none. The extra notes are deprecations: old APIs that still work but will be removed later. The biggest one is `package:flutter/material.dart` → `package:material_ui/material_ui.dart` (890 places).

**Why:** a deprecation does not break the build or the app, so it does not belong in this branch.

**Files changed:** none.

**Read more:** [Analyze and deprecations](./topics/analyze-and-deprecations.md)

## Step 4: `fvm flutter build apk`

**Command:** `fvm flutter build apk`

**Error:**

```text
Upgrading build.gradle
Upgrading gradle.properties
Upgrading gradle.properties

FAILURE: Build failed with an exception.
* Where:
Build file 'android/app/build.gradle' line: 9
* What went wrong:
Error: Your project's Gradle version (8.9.0) is lower than Flutter's
minimum supported version of 9.3.1. Please upgrade your Gradle version.
```

**Fix:**

```diff title="android/gradle/wrapper/gradle-wrapper.properties"
-distributionUrl=https\://services.gradle.org/distributions/gradle-8.9-all.zip
+distributionUrl=https\://services.gradle.org/distributions/gradle-9.5.0-all.zip
```

**Why:** Flutter 3.50 stops the build if Gradle is below 9.3.1. We use 9.5.0 because Flutter shows a warning below that.

**Flutter also changed two files by itself** (the `Upgrading …` lines):

```diff title="android/app/build.gradle"
-        minSdk = 23
+        minSdkVersion = flutter.minSdkVersion
```

```diff title="android/gradle.properties"
+# This builtInKotlin flag was added automatically by Flutter migrator
+android.builtInKotlin=false
+# This newDsl flag was added automatically by Flutter migrator
+android.newDsl=false
```

`flutter.minSdkVersion` is **24**, so the app will **no longer install on Android 6**. See [minSdk](./topics/android-min-sdk.md).

**Result after the fix:** the Gradle error is gone. The same check now stops on AGP (Step 5).

**Why line 9:** `android/app/build.gradle` line 9 is `id "dev.flutter.flutter-gradle-plugin"`. The Flutter Gradle plugin comes from the Flutter SDK, so the 3.50 version brought the new version check.

**Files changed:**

| File | Before | After | Changed by |
|---|---|---|---|
| `android/gradle/wrapper/gradle-wrapper.properties` | `gradle-8.9-all.zip` | `gradle-9.5.0-all.zip` | Us |
| `android/app/build.gradle` | `minSdk = 23` | `minSdkVersion = flutter.minSdkVersion` (24) | Flutter |
| `android/gradle.properties` | — | `android.builtInKotlin=false`, `android.newDsl=false` | Flutter |

**Read more:** [How the Android build works](./topics/android-build-flow.md), [Android build tools](./topics/android-build-tools.md)

## Step 5: AGP 8.7.2 is too old

**Command:** `fvm flutter build apk`

**Error:**

```text
* Where:
Build file 'android/app/build.gradle' line: 9
* What went wrong:
Failed to apply plugin 'dev.flutter.flutter-gradle-plugin'.
> Error: Your project's Android Gradle Plugin version (Android Gradle Plugin version 8.7.2)
  is lower than Flutter's minimum supported version of Android Gradle Plugin version 9.1.1.
```

**Fix:**

```diff title="android/settings.gradle"
-    id "com.android.application" version "8.7.2" apply false
+    id "com.android.application" version "9.3.1" apply false
```

**Why:** same Flutter 3.50 version check as Step 4, now for AGP. It needs 9.1.1 or newer, and warns below 9.3.1, so we use 9.3.1. Gradle 9.5.0 from Step 4 is new enough for AGP 9.3.1.

**Files changed:**

| File | Before | After | Changed by |
|---|---|---|---|
| `android/settings.gradle` | `com.android.application` version `8.7.2` | version `9.3.1` | Us |

**Read more:** [Android build tools](./topics/android-build-tools.md)

**Result after the fix:** the AGP error is gone. Two new things show up: a Kotlin **warning** and a new **error** (Step 6).

## Step 6: `resValue` feature is disabled

**Command:** `fvm flutter build apk`

**Error:**

```text
* Where:
Build file 'android/build.gradle' line: 24
* What went wrong:
A problem occurred configuring project ':app'.
> com.android.builder.errors.EvalIssueException: Product Flavor prod contains
  custom resource values, but the feature is disabled.
```

**What it means:** the app name comes from `@string/app_name`, and our flavors create that string with `resValue` (there is no `strings.xml` for it). See [resValue](./topics/android-res-values.md).

```groovy title="android/app/build.gradle"
prod {
    resValue "string", "app_name", "Grexa"
}
dev {
    resValue "string", "app_name", "Grexa Dev"
}
```

AGP 9 turns the `resValues` feature **off** by default (`android.defaults.buildfeatures.resvalues`: `true` → `false`). So AGP refuses these lines. `android/build.gradle` line 24 is only `project.evaluationDependsOn(":app")`, the place where `:app` gets configured. The real problem is in `app/build.gradle`.

**Fix:** turn the feature back on, only in the `app` module, inside the existing `buildFeatures` block:

```diff title="android/app/build.gradle"
     buildFeatures {
         buildConfig true
+        resValues true
     }
```

**Why here and not in `gradle.properties`:** AGP's notes recommend enabling it only in the modules that need it. Only `app` uses `resValue`.

**Also in the output (warning, not error):**

```text
Warning: Flutter support for your project's Kotlin version (2.4.10) will soon be dropped.
Please upgrade your Kotlin version to a version of at least 2.4.20 soon.
```

`settings.gradle` still says Kotlin 2.1.0, but the build uses 2.4.10. The Flutter Gradle plugin itself depends on `kotlin-gradle-plugin:2.4.10`, and Gradle always picks the highest version it is asked for. See [Why Kotlin shows 2.4.10](./topics/android-build-tools.md#why-kotlin-shows-2410). This is handled after the error.

**Files changed:**

| File | Before | After | Changed by |
|---|---|---|---|
| `android/app/build.gradle` | `buildFeatures { buildConfig true }` | `buildFeatures { buildConfig true; resValues true }` | Us |

**Read more:** [resValue](./topics/android-res-values.md)

**Result after the fix:** the build gets past configuration and starts compiling. It now stops on `file_picker` (Step 7), and prints several warnings.

## Step 7: `file_picker` Java and Kotlin targets do not match

**Command:** `fvm flutter build apk`

**Error:**

```text
Execution failed for task ':file_picker:compileReleaseKotlin'.
> Inconsistent JVM-target compatibility detected for tasks
  'compileReleaseJavaWithJavac' (11) and 'compileReleaseKotlin' (1.8).
```

**What it means:** every Android module has two compile tasks, one for Kotlin and one for Java, and the Kotlin Gradle plugin requires both to use the same JVM target. In `file_picker` the Kotlin task targets **1.8** and the Java task targets **11**, so the build stops.

`file_picker` 10.2.4 (only Kotlin files) sets only the Kotlin target and leaves the Java target to AGP's default:

```groovy title="file_picker-10.2.4/android/build.gradle"
kotlinOptions {
    jvmTarget = '1.8'
}
// no compileOptions: the Java task uses AGP's default
```

On AGP 8.7.2 the default matched. On AGP 9.3.1 it is 11, so they no longer match. The problem is inside the package, not in our code. Our `app` sets both to 17 itself.

**Fix:** use `file_picker` 10.3.10, which sets both to 11:

```groovy title="file_picker-10.3.10/android/build.gradle"
compileOptions {
    sourceCompatibility JavaVersion.VERSION_11
    targetCompatibility JavaVersion.VERSION_11
}
kotlinOptions {
    jvmTarget = JavaVersion.VERSION_11.toString()
}
```

```bash
fvm flutter pub upgrade file_picker
```

`pubspec.yaml` already allows it (`file_picker: ^10.1.9`), so only `pubspec.lock` changes: `file_picker 10.3.10 (was 10.2.4)`, nothing else. 10.3.10 is the newest 10.x. 13.x is a major upgrade and is not needed.

**Warnings in the same output (not errors, handled later):**

| Warning | What it means | Plan |
|---|---|---|
| Kotlin version (2.4.10) will soon be dropped | Below Flutter's 2.4.20 warning line | Raise KGP in `settings.gradle` |
| `app` applies the Kotlin Gradle Plugin | Future Flutter wants AGP's built-in Kotlin instead | Later, once plugins support it |
| 20 plugins apply KGP | Same, inside packages (`file_picker`, `firebase_analytics`, …) | Wait for package updates |
| NDK 27.0.12077973, plugins want 28.2.13676358 | Native toolkit version is older than plugins expect | Check after the build passes |
| `source value 8 is obsolete` | Some package's Java code still targets Java 8 | Nothing: inside a package, harmless |

**Files changed:**

| File | Before | After | Changed by |
|---|---|---|---|
| `pubspec.lock` | `file_picker` 10.2.4 | `file_picker` 10.3.10 | `pub upgrade file_picker` |

**Read more:** [JVM target](./topics/jvm-target.md)

**Result after the fix:** `file_picker` compiles. The build gets much further (Dart is compiled, icons are tree-shaken) and stops on `insta_assets_crop` (Step 8).

## Step 8: `insta_assets_crop` compiles against Android API 31

**Command:** `fvm flutter build apk`

**Error (1 of 20, all the same kind):**

```text
Execution failed for task ':insta_assets_crop:checkReleaseAarMetadata'.
> 20 issues were found when checking AAR metadata:
   1. Dependency 'androidx.fragment:fragment:1.7.1' requires libraries and applications that
      depend on it to compile against version 34 or later of the Android APIs.
      :insta_assets_crop is currently compiled against android-31.
```

**What it means:**

- Every Flutter plugin has its own small Android project, with its own `compileSdk`. Our app's `compileSdk = 36` does not apply to plugins.
- The plugin `insta_assets_crop` (used by `insta_assets_picker`) compiles with **31**.
- The AndroidX libraries it uses (`fragment`, `core`, `window`) need **34** or more.
- AGP checks this at build time. 31 is less than 34, so the build stops.

**Why it did not fail before:**

| | Plugin | Libraries need | AGP | Result |
|---|---|---|---|---|
| Flutter 3.32.8 | 31 | 34 | 8.7.2 | ✅ Builds |
| Flutter 3.50.0 | 31 | 34 | **9.3.1** | ❌ Fails |

The plugin and the libraries did not change. Only AGP changed:

- **AGP 8** runs this check only on the **app** module. The app is on 36, so it passes. The plugin is never checked.
- **AGP 9** runs this check on **every plugin** too. That is why the failing task is the plugin's own: `:insta_assets_crop:checkReleaseAarMetadata`.

So the mismatch was always there. AGP 8 just never looked at it.

**How to check the numbers** (see [compileSdk](./topics/compile-sdk.md#how-to-find-the-numbers)):

```bash
# What the plugin compiles with → compileSdk 31
grep -n -i compileSdk ~/.pub-cache/hosted/pub.dev/insta_assets_crop-0.1.2/android/build.gradle

# What the library needs → minCompileSdk=34
f=$(find ~/.gradle/caches -path "*androidx.fragment/fragment/1.7.1*" -name "*.aar" | head -1)
unzip -p "$f" META-INF/com/android/build/gradle/aar-metadata.properties | grep minCompileSdk
```

**Why not update the plugin:** 0.1.2 is already the newest version. There is no newer one to take.

**Fix:** in `android/build.gradle`, raise `compileSdk` for this one plugin:

```diff title="android/build.gradle"
             project.android {
                 if (namespace == null) {
                     namespace project.group
                 }
             }
+            if (project.name == 'insta_assets_crop') {
+                project.android {
+                    compileSdk 34
+                }
+            }
         }
         }
```

**Why this is safe:** `compileSdk` is only used while building. It does not change which phones can install the app (`minSdk`) or how the app behaves on the phone (`targetSdk`).

**Why only this plugin:** most plugins are already on 36. Setting all plugins to 34 would lower them.

:::tip[Seedhi baat]
Plugin 31 pe tha, libraries 34 maangti hain. Purana AGP sirf app ko check karta tha, naya AGP har plugin ko bhi check karta hai. Plugin ka naya version nahi hai, isliye sirf is plugin ka `compileSdk` badha diya. Users par koi fark nahi.
:::

**Files changed:**

| File | Before | After | Changed by |
|---|---|---|---|
| `android/build.gradle` | — | `if (project.name == 'insta_assets_crop') { project.android { compileSdk 34 } }` inside the existing `subprojects { afterEvaluate { … } }` block | Us |

**Read more:** [compileSdk](./topics/compile-sdk.md)

**Result after the fix:** `insta_assets_crop` passes. The same check now fails on `cronet_http` (Step 9).

## Step 9: `cronet_http` compiles against Android API 31

**Command:** `fvm flutter build apk`

**Error (1 of 21):**

```text
Execution failed for task ':cronet_http:checkReleaseAarMetadata'.
> 21 issues were found when checking AAR metadata:
   1. Dependency ':jni' requires libraries and applications that depend on it
      to compile against version 35 or later of the Android APIs.
      :cronet_http is currently compiled against android-31.
```

**What it means:** the same problem as Step 8, in a second plugin.

- `cronet_http` (the Android HTTP client used by `native_dio_adapter`) compiles with **31**.
- The `jni` library it uses needs **35**.
- `jni` is itself a Flutter plugin. A plugin asks its users for at least its own `compileSdk`, and `jni` has 35.

**Why it did not fail before:** same as Step 8. AGP 8 never checked plugins.

**How to check the numbers** (see [compileSdk](./topics/compile-sdk.md#how-to-find-the-numbers)):

```bash
# What the plugin compiles with → compileSdkVersion 31
grep -n -i compileSdk ~/.pub-cache/hosted/pub.dev/cronet_http-1.5.0/android/build.gradle

# What jni needs → compileSdk 35
grep -n -i compileSdk ~/.pub-cache/hosted/pub.dev/jni-0.14.2/android/build.gradle
```

**Why not update the plugin:** `pubspec.yaml` keeps it below 1.6.0 on purpose:

```yaml title="pubspec.yaml"
  # cronet_http 1.6.0+ requires Android minSdk 24; the app supports minSdk 23.
  cronet_http: ">=1.5.0 <1.6.0"
```

Flutter 3.50 already moves the app to `minSdk` 24 (Step 4), so this limit can be removed later. That is in [Left for later](./later.md).

**Fix:** add `cronet_http` to the same rule, and use **35**, the highest number any error asks for:

```diff title="android/build.gradle"
-            if (project.name == 'insta_assets_crop') {
+            if (project.name in ['insta_assets_crop', 'cronet_http']) {
                 project.android {
-                    compileSdk 34
+                    compileSdk 35
                 }
             }
```

35 works for both plugins and is still below the app's 36.

:::tip[Seedhi baat]
Step 8 wali problem, doosre plugin mein. Isko 35 chahiye tha, to dono plugins ko ek hi rule mein 35 pe daal diya.
:::

**Files changed:**

| File | Before | After | Changed by |
|---|---|---|---|
| `android/build.gradle` | `if (project.name == 'insta_assets_crop')` → `compileSdk 34` | `if (project.name in ['insta_assets_crop', 'cronet_http'])` → `compileSdk 35` | Us |

**Read more:** [compileSdk](./topics/compile-sdk.md)

**Result after the fix:** `cronet_http` passes. The same check now fails on `webengage_flutter_android` (Step 10).

## Step 10: `webengage_flutter_android` compiles against Android API 33

**Command:** `fvm flutter build apk`

**Error (1 of 16):**

```text
Execution failed for task ':webengage_flutter_android:checkReleaseAarMetadata'.
> 16 issues were found when checking AAR metadata:
   1. Dependency 'androidx.fragment:fragment:1.7.1' requires libraries and applications that
      depend on it to compile against version 34 or later of the Android APIs.
      :webengage_flutter_android is currently compiled against android-33.
```

**What it means:** the same problem as Steps 8 and 9, in a third plugin.

- `webengage_flutter_android` 2.0.0 (the Android part of `webengage_flutter`) compiles with **33**.
- The AndroidX libraries it uses (`fragment`, `core`) need **34**.

**Why it did not fail before:** same as Step 8. AGP 8 never checked plugins.

**How to check the numbers** (see [compileSdk](./topics/compile-sdk.md#how-to-find-the-numbers)):

```bash
# What the plugin compiles with → compileSdkVersion 33
grep -n -i compileSdk ~/.pub-cache/hosted/pub.dev/webengage_flutter_android-2.0.0/android/build.gradle

# What the library needs → minCompileSdk=34
f=$(find ~/.gradle/caches -path "*androidx.fragment/fragment/1.7.1*" -name "*.aar" | head -1)
unzip -p "$f" META-INF/com/android/build/gradle/aar-metadata.properties | grep minCompileSdk
```

**Why update the plugin this time:** unlike Steps 8 and 9, a fixed version exists. `webengage_flutter_android` **2.1.0** compiles with 34 and supports AGP 9:

```groovy title="webengage_flutter_android-2.1.0/android/build.gradle"
compileSdk = 34
```

So we take the new version instead of adding it to the rule.

**Fix:**

```bash
fvm flutter pub upgrade webengage_flutter_android
```

Only `pubspec.lock` changes (2.0.0 → 2.1.0). The WebEngage SDK inside stays the same: both versions use the newest 5.x.

:::tip[Seedhi baat]
Step 8 aur 9 wali problem, teesre plugin mein. Is baar plugin ka naya version (2.1.0) already 34 pe hai, to rule mein daalne ki jagah plugin hi update kar diya.
:::

**Files changed:**

| File | Before | After | Changed by |
|---|---|---|---|
| `pubspec.lock` | `webengage_flutter_android` 2.0.0 | `webengage_flutter_android` 2.1.0 | `pub upgrade webengage_flutter_android` |

**Read more:** [compileSdk](./topics/compile-sdk.md)

**Result after the fix:** `webengage_flutter_android` passes. All Android code now compiles; the build stops at the very end, on the Crashlytics upload task (Step 11).

## Step 11: Crashlytics Gradle plugin fails on Gradle 9

**Command:** `fvm flutter build apk`

**Error:**

```text
Execution failed for task ':app:uploadCrashlyticsMappingFileDevRelease'
(registered by plugin 'com.google.firebase.crashlytics').
> groovy/util/XmlSlurper
```

**What it means:**

- Everything compiled. The build failed in the last part, where the **Crashlytics Gradle plugin** uploads the mapping file (used to make crash reports readable) to Firebase.
- That plugin, version **2.8.1**, uses a Groovy class called `groovy.util.XmlSlurper`.
- Gradle 9 upgraded Groovy from 3 to 4. Gradle's upgrade guide: *"The update to Groovy 4 comes with many breaking changes, such as the removal of legacy packages"* and *"classes that used to be in packages like `groovy.util` are now in different packages"*. `XmlSlurper` now lives in `groovy.xml`.
- So on Gradle 9.5.0 (Step 4) the class is simply not there, and the old plugin crashes. The error text `groovy/util/XmlSlurper` is the name of the missing class.

**Fix:** move to Crashlytics Gradle plugin **v3** (3.0.8, the newest). Firebase's v3 upgrade guide lists its minimum requirements: Android Gradle plugin 8.1+ (we have 9.3.1) and **google-services Gradle plugin 4.4.1+**. Ours is 4.3.15, so it must move too. We take 4.6.0, the newest.

```diff title="android/settings.gradle"
-    id "com.google.gms.google-services" version "4.3.15" apply false
-    id "com.google.firebase.crashlytics" version "2.8.1" apply false
+    id "com.google.gms.google-services" version "4.6.0" apply false
+    id "com.google.firebase.crashlytics" version "3.0.8" apply false
```

**Anything else to migrate for v3?** No. v3 changed some `firebaseCrashlytics { }` settings, but Grexa's `android/app/build.gradle` has no such block; it only applies the plugin. The Crashlytics library in the app (`firebase-crashlytics-ktx:19.4.3`) is separate and does not change.

**Files changed:**

| File | Before | After | Changed by |
|---|---|---|---|
| `android/settings.gradle` | `google-services` 4.3.15, `crashlytics` 2.8.1 | `google-services` 4.6.0, `crashlytics` 3.0.8 | Us |

**Read more:** [Firebase Gradle plugins](./topics/firebase-gradle-plugins.md)

**Result after the fix:** ✅ **the Android build succeeds.** Gradle finished without `FAILURE`, and both flavors were built:

```text
build/app/outputs/flutter-apk/app-dev-release.apk    (≈ 59 MB)
build/app/outputs/flutter-apk/app-prod-release.apk   (≈ 59 MB)
```

The last line of the output is **not** a build error:

```text
Gradle build failed to produce an .apk file. It's likely that this file was generated under
/Users/silicon/grexa/grexa-app/build, but the tool couldn't find it.
```

Grexa has two flavors (`prod`, `dev`). Without `--flavor`, Gradle builds both (`app-prod-release.apk`, `app-dev-release.apk`), but Flutter looks for a single `app-release.apk` and does not find it. CI builds with a flavor (`flutter build appbundle --flavor prod -t lib/main_prod.dart` in `release-android.yml`), so from now on we build the same way:

```bash
fvm flutter build apk --flavor prod -t lib/main_prod.dart
```

## Android build: where we are

The Android build passes. These warnings are still printed. They do not stop the build:

| Warning | Cause | Possible fix |
|---|---|---|
| Kotlin version (2.4.10) will soon be dropped | `settings.gradle` says KGP 2.1.0, but the Flutter Gradle plugin pulls 2.4.10. Below Flutter's 2.4.20 warning line | KGP 2.1.0 → 2.4.20 in `settings.gradle` |
| NDK 27.0.12077973, plugins want 28.2.13676358 | `android/app/build.gradle` pins `ndkVersion = "27.0.12077973"` (since the first project setup). Flutter 3.50's default `flutter.ndkVersion` is `28.2.13676358`, and the plugins use that | `ndkVersion` → `28.2.13676358` |
| `app` and 20 plugins apply the Kotlin Gradle Plugin | Future Flutter wants AGP's built-in Kotlin | Later, once the plugins support it |
| `source value 8 is obsolete` | Java code inside some packages still targets Java 8 | Nothing, inside packages |
| `l10n.yaml`: `synthetic-package` no longer has any effect | Flutter removed the synthetic `flutter_gen` package | Remove the line (later) |
| 51 untranslated messages per language | Missing translations in our ARB files (we did not touch them) | Not part of the upgrade |

None of these warnings stop the build, so they are left for later. Next: the iOS build.

## Step 12: iOS build: Flutter moves the app to iOS 15

**Command:**

```bash
bash scripts/set-flavor.sh dev
fvm flutter build ios --flavor dev -t lib/main_dev.dart --no-codesign
```

- `set-flavor.sh dev` is an old script already in the repo (not added by the upgrade). It copies the **dev** config files into place:

  | Copies | To | Used by |
  |---|---|---|
  | `ios/flavors/dev/GoogleService-Info.plist` | `ios/Runner/GoogleService-Info.plist` | Firebase on iOS |
  | `ios/flavors/dev/firebase_app_id_file.json` | `ios/firebase_app_id_file.json` | Crashlytics on iOS |
  | `web/env_variables_dev.js` | `web/env_variables.js` | Web build |
  | `firebase.dev.json` | `firebase.json` | FlutterFire |

  **Why we need it:** `ios/Runner/GoogleService-Info.plist` is part of the Xcode project (Runner → Build Phases → Copy Bundle Resources), but it is git-ignored, because dev and prod need different files. If it is missing, the iOS build fails. Run the script once per flavor before building. The repo `README.md` already says to run it.
- `--flavor dev -t lib/main_dev.dart` builds the dev app, the same flavor we use for daily work.
- `--no-codesign` because we only check that the app compiles. Signing (certificates, provisioning profiles) is not part of this step.

**Output (first lines):**

```text
Updating minimum iOS deployment target to 15.0.
Upgrading project.pbxproj
Upgrading AppFrameworkInfo.plist
Upgrading Podfile
```

**What it means:** before building, Flutter 3.50 checks the oldest iOS version the project supports. Ours said 12.0/13.0. Flutter's own engine (`Flutter.framework`) now needs **iOS 15.0** (its `Info.plist` says `MinimumOSVersion` `15.0`), so an app that claims to run on iOS 13 is not possible any more. Flutter's migration (`flutter_tools/lib/src/ios/migrations/ios_deployment_target_migration.dart`) rewrites every 12.0/13.0 to 15.0 by itself.

**Files changed:**

| File | Before | After | Changed by |
|---|---|---|---|
| `ios/Podfile` | `platform :ios, '13.0'` | `platform :ios, '15.0'` | Flutter |
| `ios/Runner.xcodeproj/project.pbxproj` | 27 × `IPHONEOS_DEPLOYMENT_TARGET = 13.0`, 9 × `12.0` (app, extensions, all build configurations) | 36 × `15.0` | Flutter |
| `ios/Flutter/AppFrameworkInfo.plist` | `<key>MinimumOSVersion</key><string>12.0</string>` | key removed (Flutter now sets it at build time) | Flutter |

**What it means for users:** iPhones on **iOS 13 and 14 cannot install** the new version. iOS 15 and newer see no difference. Product/QA should know this before release, like the Android 6 change in Step 4.

**What we do:** keep Flutter's change. It is forced by the engine; going back to 13.0 is not possible with Flutter 3.50.

**Read more:** [iOS minimum version](./topics/ios-min-version.md)

## Step 13: two copies of `WebEngage.framework`

**Command:** same as Step 12.

**Error:**

```text
Adding Swift Package Manager integration...
The following plugins do not support Swift Package Manager for ios: flutter_contacts, … (15 plugins)
Running pod install...
Failed to build iOS app
Error (Xcode): Multiple commands produce
'…/build/ios/Release-dev-iphoneos/Runner.app/Frameworks/WebEngage.framework'
```

**What it means, step by step:**

1. Every outside library (Firebase, WebEngage, …) is copied into the app as a **framework**, into one folder: `Runner.app/Frameworks/`. That folder can hold only **one** file with a given name.
2. iOS libraries can be brought in by two tools: **CocoaPods** (older, list in `ios/Podfile`) and **Swift Package Manager / SPM** (Apple's own, built into Xcode).
3. WebEngage is needed in two places:
   - **Our app:** `ios/Runner/AppDelegate.swift` has `import WebEngage`, so `ios/Podfile` has `pod 'WebEngage/Core'` and `pod 'WebEngage/Location'`.
   - **The plugin `webengage_flutter_ios`:** it uses the WebEngage SDK inside.
4. **On `master` (Flutter 3.32.8)** Flutter used only CocoaPods. App and plugin both asked CocoaPods, and CocoaPods brought **one** shared copy.
5. **On the branch (Flutter 3.50.0)** SPM is **on by default** (`flutter_tools/lib/src/features.dart`: stable `enabledByDefault: true`; in 3.32.8 it was available but off). Every plugin that supports SPM now comes through SPM. `webengage_flutter_ios` 2.0.0 supports SPM (its `Package.swift` pulls `webengage-ios-sdk`), so the plugin now brings **its own** WebEngage through SPM, while our Podfile still brings one through CocoaPods.
6. The two tools do not know about each other. Both copy a `WebEngage.framework` to the same place, and Xcode stops: *"Multiple commands produce"* means *"two different steps produce the same file"*.

```text
master:  app ─┐
              ├─▶ CocoaPods ─▶ 1 × WebEngage.framework ✅
         plugin┘

branch:  app    ─▶ CocoaPods ─▶ WebEngage.framework ─┐
                                                     ├─▶ Runner.app/Frameworks/ ❌
         plugin ─▶ SPM       ─▶ WebEngage.framework ─┘
```

**What else Flutter changed while adding SPM** (these are undone by the fix):

| File | Change |
|---|---|
| `ios/Runner.xcodeproj/project.pbxproj` | Adds `FlutterGeneratedPluginSwiftPackage` (package reference and link) |
| `ios/Runner.xcodeproj/xcshareddata/xcschemes/dev.xcscheme` | Adds a "Run Prepare Flutter Framework Script" pre-action |
| `ios/Podfile.lock` | Removes the plugins that now come from SPM |
| `ios/Runner.xcworkspace/xcshareddata/swiftpm/`, `ios/Runner.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/` | New folders |

**Fix:** turn SPM off for this project, so all iOS plugins come from CocoaPods again, exactly as on `master`. Flutter documents this per-project setting:

```diff title="pubspec.yaml"
 flutter:
+  config:
+    enable-swift-package-manager: false
   uses-material-design: true
```

Then remove what Flutter added for SPM (the iOS 15 changes from Step 12 stay; Flutter re-applies the `project.pbxproj` part on the next build):

```bash
git checkout -- ios/Runner.xcodeproj/project.pbxproj ios/Runner.xcodeproj/xcshareddata/xcschemes/dev.xcscheme ios/Podfile.lock
rm -rf ios/Runner.xcworkspace/xcshareddata/swiftpm ios/Runner.xcodeproj/project.xcworkspace/xcshareddata/swiftpm
```

**Why not move WebEngage to SPM instead:** that means removing `pod 'WebEngage/Core'` and `pod 'WebEngage/Location'` from the Podfile and relying on SPM. SPM only gives `WebEngageCore` (no Location), and may give a different SDK version than CocoaPods (WebEngage 7.0.3 today). That touches push notifications and location tracking and needs its own testing. Turning SPM off keeps iOS exactly as it is on `master`.

**Later:** Flutter warns that the 15 plugins without SPM support *"will become an error in a future version of Flutter"*. Moving fully to SPM is a separate task.

**Files changed:**

| File | Before | After | Changed by |
|---|---|---|---|
| `pubspec.yaml` | `flutter:` with no `config` | `config: enable-swift-package-manager: false` | Us |
| SPM changes listed above | added by Flutter | removed | Us |

**Read more:** [CocoaPods and Swift Package Manager](./topics/cocoapods-and-spm.md)

**Result after the fix:** ✅ **the iOS build succeeds.**

```text
Swift Package Manager is currently disabled. Enabling Swift Package Manager will be required
in a future version of Flutter.
Running pod install...
Xcode build done.
✓ Built build/ios/iphoneos/Runner.app (83.8MB)
```

The first line is a warning, not an error: it only reminds us that SPM is off.

After the build, the only iOS changes left on the branch are the iOS 15 ones from Step 12, plus a small `ios/Podfile.lock` update from `pod install`:

| Line in `ios/Podfile.lock` | Before | After | Why |
|---|---|---|---|
| `Flutter:` checksum | `e0871f40…` | `71a624a5…` | New Flutter engine (3.50.0) |
| `PODFILE CHECKSUM` | `7f8493ba…` | `018a975b…` | `Podfile` changed (`15.0`) |
| `COCOAPODS` | `1.16.2` | `1.17.0` | CocoaPods version on this Mac |

No pod versions changed. WebEngage is still `7.0.3` from CocoaPods, as on `master`.

## iOS build: where we are

`fvm flutter build ios --flavor dev -t lib/main_dev.dart --no-codesign` builds `Runner.app` without signing. That proves the app **compiles**. It is not yet an installable or uploadable file:

| Output | Command | Signed? | Use |
|---|---|---|---|
| `build/ios/iphoneos/Runner.app` | `flutter build ios --no-codesign` | No | Proves the code compiles |
| `build/ios/ipa/*.ipa` | `flutter build ipa` | Yes | Install on devices / upload to App Store / TestFlight |

### Signed build (archive and IPA)

```bash
fvm flutter build ipa --flavor dev -t lib/main_dev.dart --export-options-plist=ios/ExportOptions.plist
```

| Part | Result |
|---|---|
| Archive (compile + sign with the Development certificate, team `L2QV6W834P`) | ✅ `Built build/ios/archive/Runner.xcarchive (354.9MB)`, Deployment Target 15.0, Display Name "Grexa Dev" |
| Export to IPA (`method: app-store` from `ios/ExportOptions.plist`) | ❌ `No signing certificate "iOS Distribution" found`, and the app and extensions need provisioning profiles with Push Notifications, Associated Domains and App Groups |

**This is a signing setup issue on this Mac, not an upgrade issue.** An App Store IPA must be signed with the **iOS Distribution** certificate and App Store provisioning profiles. This Mac only has an **Apple Development** certificate. CI has the distribution certificate and the three profiles (`main`, `notification`, `content_ext`) as GitHub secrets (`release-ios.yml`, "Import signing certificate" and "Install provisioning profiles"). The upgrade part, archiving the app with Flutter 3.50, worked.

For a testing IPA on this Mac, export with the development method instead:

```bash
fvm flutter build ipa --flavor dev -t lib/main_dev.dart --export-method development
```

Result: ✅ `Building debugging IPA… ✓ Built IPA to build/ios/ipa (41.5MB)` → `build/ios/ipa/Grexa Dev.ipa`. It installs only on devices registered in the team's development profile.

### UIScene: a launch problem, not a build problem

Every iOS build prints:

```text
To ensure your app continues to launch on upcoming iOS versions, UIScene lifecycle support will soon be required.
```

This never stops a build. Flutter's breaking-change page says: *"Beginning with Xcode 27 (iOS 27 SDK), Apple mandates the UIScene lifecycle for UIKit apps. Flutter apps built with Xcode 27 that do not adopt UIScene fail to launch on startup."* This Mac builds with **Xcode 27.0**, and `ios/Runner/Info.plist` has no `UIApplicationSceneManifest` (no UIScene setup). Flutter migrates only an unmodified `AppDelegate` automatically; Grexa's `AppDelegate.swift` is customised (WebEngage, notifications), so it is not migrated.

So the build passes, but the app is expected to **fail at launch**. This can only be confirmed by installing it on a device. That is the next check.

Still printed, not blocking:

| Warning | Plan |
|---|---|
| UIScene lifecycle support will soon be required | Check on a real device built with Xcode 27 |
| 15 plugins do not support Swift Package Manager | Later, with the move to SPM |

## Step 14: the app does not launch on iOS 27 (UIScene)

**Command:**

```bash
fvm flutter run --flavor dev -t lib/main_dev.dart -d <iPhone 18 Pro simulator, iOS 27.0>
```

**Result:** the build succeeds (`Xcode build done. 222.8s`), then the app **fails to launch**:

```text
════════════════════════════════════════════════════════════════════════════════
Your iOS app has not been migrated to the UIScene lifecycle.
UIScene lifecycle is required on iOS 27 and later.

To migrate your app, please follow the migration guide at:
  https://flutter.dev/to/uiscene-migration
════════════════════════════════════════════════════════════════════════════════
```

In Flutter 3.50.0 this text is `kUISceneMigrationRequiredError` in `flutter_tools/lib/src/ios/devices.dart`, documented as *"The error message shown when an iOS app fails to launch because it has not been migrated to the UIScene lifecycle."*

**What it means:** this is the warning every build printed ("UIScene lifecycle support will soon be required") turning into a real failure. It is not a build error, so `build ios` and `build ipa` passed; it only shows when the app is started on iOS 27. Flutter's breaking-change page: *"Beginning with Xcode 27 (iOS 27 SDK), Apple mandates the UIScene lifecycle for UIKit apps. Flutter apps built with Xcode 27 that do not adopt UIScene fail to launch on startup."*

- `ios/Runner/Info.plist` has no `UIApplicationSceneManifest`.
- Flutter migrates only an unmodified `AppDelegate`. Grexa's `AppDelegate.swift` is customised (WebEngage, notification delegate), so it was not migrated.

**Same build on a real iPhone below iOS 27:**

```bash
fvm flutter run --flavor dev -t lib/main_dev.dart --release -d <iPhone 13, iOS 26.6.2, cable>
```

```text
Xcode build done.        160.8s
Installing and launching... 13.0s
Flutter run key commands.
```

The app installs and launches on iOS 26.6.2. So the UIScene requirement only bites on **iOS 27 and later**, as the message says. Users on iOS 26 or older are not affected, but every iPhone that updates to iOS 27 would get an app that does not open.

(Before this run, the phone needed **Developer Mode** turned on in Settings → Privacy & Security. Without it Flutter prints `No Xcode build settings have been found` or `To use 'iPhone' for development, enable Developer Mode`. That is phone setup, not part of the upgrade.)

**Fix:** migrate the iOS app to UIScene by hand (Step 15).

**Read more:** [UIScene](./topics/uiscene.md)

## Step 15: migrate the iOS app to UIScene

Flutter's guide for an app with a **custom** `AppDelegate` has three parts. Grexa needs all three.

### 1. Register plugins when Flutter's engine is ready, not at app start

With UIScene the app starts first and the Flutter engine (and its window) is created later, inside the scene. Flutter's guide: *"you must now register plugins in a new `didInitializeImplicitFlutterEngine` callback. Conform your AppDelegate to the `FlutterImplicitEngineDelegate` protocol and move the `GeneratedPluginRegistrant` registration to `didInitializeImplicitFlutterEngine`."*

```diff title="ios/Runner/AppDelegate.swift"
-@objc class AppDelegate: FlutterAppDelegate {
+@objc class AppDelegate: FlutterAppDelegate, FlutterImplicitEngineDelegate {
   override func application(…didFinishLaunchingWithOptions…) -> Bool {
     WebEngage.sharedInstance().application(application, didFinishLaunchingWithOptions: launchOptions)
-    GeneratedPluginRegistrant.register(with: self)
     FlutterDownloaderPlugin.setPluginRegistrantCallback(registerPlugins)
     …
     return super.application(application, didFinishLaunchingWithOptions: launchOptions)
   }
+
+  func didInitializeImplicitFlutterEngine(_ engineBridge: FlutterImplicitEngineBridge) {
+    GeneratedPluginRegistrant.register(with: engineBridge.pluginRegistry)
+  }
 }
```

What stays in `didFinishLaunching`, unchanged: WebEngage start-up, the `flutter_downloader` / `flutter_local_notifications` background callbacks, and `UNUserNotificationCenter.current().delegate = self`. These are app-wide (not window) work, which stays in the `AppDelegate`. The two notification methods in the `AppDelegate` extension also stay as they are.

### 2. A `SceneDelegate` that also gives the window back to the `AppDelegate`

With UIScene, the window belongs to the scene, so `AppDelegate.window` becomes `nil`. Three of our plugins read exactly that property to show their screens:

| Plugin | Code (in the plugin) | Without the window |
|---|---|---|
| `flutter_contacts` | `UIApplication.shared.delegate!.window!!.rootViewController!` | **crash** (force unwrap) |
| `flutter_downloader` | `[UIApplication sharedApplication].delegate.window.rootViewController` | cannot show its UI |
| `open_file_ios` | `[UIApplication sharedApplication].delegate.window.rootViewController` | cannot open files |

So we use our own `SceneDelegate`. Flutter's guide: *"If you implement your own SceneDelegate, you must subclass `FlutterSceneDelegate`."* After Flutter sets up the scene's window, it copies that window to the `AppDelegate`:

```swift title="ios/Runner/AppDelegate.swift (new class, same file)"
class SceneDelegate: FlutterSceneDelegate {
  override func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    super.scene(scene, willConnectTo: session, options: connectionOptions)
    (UIApplication.shared.delegate as? FlutterAppDelegate)?.window = window
  }
}
```

It is in `AppDelegate.swift` instead of a new `SceneDelegate.swift`, because a new Swift file would also have to be added to `project.pbxproj`. Same file, no project change.

### 3. Tell iOS to use scenes (`Info.plist`)

Flutter's guide: *"add an Application Scene Manifest entry to your Info.plist."* For a Swift project with its own `SceneDelegate`, the class name is `$(PRODUCT_MODULE_NAME).SceneDelegate`. `Main` is the storyboard the app already uses (`UIMainStoryboardFile` = `Main`).

```xml title="ios/Runner/Info.plist (added after LSRequiresIPhoneOS)"
<key>UIApplicationSceneManifest</key>
<dict>
  <key>UIApplicationSupportsMultipleScenes</key>
  <false/>
  <key>UISceneConfigurations</key>
  <dict>
    <key>UIWindowSceneSessionRoleApplication</key>
    <array>
      <dict>
        <key>UISceneClassName</key>
        <string>UIWindowScene</string>
        <key>UISceneConfigurationName</key>
        <string>flutter</string>
        <key>UISceneDelegateClassName</key>
        <string>$(PRODUCT_MODULE_NAME).SceneDelegate</string>
        <key>UISceneStoryboardFile</key>
        <string>Main</string>
      </dict>
    </array>
  </dict>
</dict>
```

`plutil -lint ios/Runner/Info.plist` → `OK`.

**Files changed:**

| File | Before | After | Changed by |
|---|---|---|---|
| `ios/Runner/AppDelegate.swift` | `FlutterAppDelegate`; plugins registered in `didFinishLaunching` | + `FlutterImplicitEngineDelegate`; plugins registered in `didInitializeImplicitFlutterEngine`; + `SceneDelegate` class | Us |
| `ios/Runner/Info.plist` | no `UIApplicationSceneManifest` | scene manifest pointing to `SceneDelegate` | Us |

**Must be tested on a real iPhone after this change:** cold start and resume, push notifications (WebEngage, Firebase) arriving and opening the right screen, deep links, file download progress, opening a downloaded file, the contacts picker.

**Read more:** [UIScene](./topics/uiscene.md)

**Result on the iOS 27 simulator:** the UIScene warning is gone from the build and the app starts, but **crashes immediately**:

```text
flutter_contacts/SwiftFlutterContactsPlugin.swift:435: Fatal error: Unexpectedly found nil while unwrapping an Optional value
```

`flutter_contacts` 1.1.9+2 reads the window **while it is being registered**:

```swift title="flutter_contacts-1.1.9+2/ios/Classes/SwiftFlutterContactsPlugin.swift:435"
public static func register(with registrar: FlutterPluginRegistrar) {
    …
    let rootViewController = UIApplication.shared.delegate!.window!!.rootViewController!
```

With UIScene, plugins are registered while Flutter's screen is still being created, before there is a window with a root view controller. Copying the window to the `AppDelegate` cannot help: we tried copying it both after and before `super.scene(…)`, and both crashed the same way. (`flutter_downloader` and `open_file_ios` read the window only when they are used, so the copy after `super` is still right for them.)

`flutter_contacts` 2.x fixes this: its changelog for 2.0.0-beta.4 says *"Migrate to UISceneDelegate"*, and it finds the window through the scene (`UIApplication.shared.connectedScenes…`). 2.x is a rewrite with a new Dart API, so this is a decision (next step).

## Step 16: `flutter_contacts` crashes the app on start-up with UIScene

**The problem, simply:**

1. When the app starts, every plugin "registers" itself (says hello to Flutter).
2. `flutter_contacts` 1.1.9+2 does something extra while registering: it grabs the app's screen holder (the **window**) and the first screen in it (the **root view controller**), and uses `!` to say *"this will never be empty"*.
3. Before UIScene, the window existed when plugins registered, so this worked.
4. With UIScene, plugins register **while Flutter's screen is still being built**. The window and its first screen do not exist yet.
5. `!` on something empty = **crash**. The app closes before showing anything.

```text
flutter_contacts/SwiftFlutterContactsPlugin.swift:435: Fatal error: Unexpectedly found nil while unwrapping an Optional value
```

```swift title="flutter_contacts-1.1.9+2/ios/Classes/SwiftFlutterContactsPlugin.swift:435"
let rootViewController = UIApplication.shared.delegate!.window!!.rootViewController!
```

**Why we could not fix it in our code:** the crash is inside the plugin, at a moment our `SceneDelegate` cannot reach. Giving the window to the `AppDelegate` earlier (before `super.scene(…)`) did not help: same crash. A "fake window" trick would work but depends on the plugin's internals, so we did not use it.

**Why `flutter_contacts` 2.6.4:**

- Its changelog, 2.0.0-beta.4: *"Migrate to UISceneDelegate"*.
- It no longer reads the window at registration. It looks for the window only when it needs it, through the scene:

  ```swift title="flutter_contacts-2.6.4/…/common/ViewControllerUtils.swift"
  static func rootViewController() -> UIViewController? {
      let scene = UIApplication.shared.connectedScenes.first { $0 is UIWindowScene } as? UIWindowScene
      return scene?.windows.first { $0.isKeyWindow }?.rootViewController
  ```
- It needs Flutter ≥ 3.44 and Android `minSdk` 24, both already true on this branch.

2.x is a rewrite with a new Dart API. Grexa uses only two calls, so the change is small:

| Grexa code | 1.x | 2.x |
|---|---|---|
| Read all contacts (`contact_book.dart`) | `FlutterContacts.getContacts(withProperties: true)` | `FlutterContacts.getAll(properties: ContactProperties.allProperties)` |
| Contact name | `contact.displayName` (`String`) | `contact.displayName` (`String?`) → `?? ''` |
| Ask permission (`permission_service.dart`) | `FlutterContacts.requestPermission()` | `FlutterContacts.permissions.request(PermissionType.read)` |

- `getAll` with `ContactProperties.allProperties`: same data as 1.x `withProperties: true`, which fetched every property except photos. `allProperties` is the 2.x set for "everything except photos", so the app reads the same contact data as before.
- `displayName ?? ''`: in 2.x a contact can have no name. `ContactBookResult.name` is a non-null `String`, so an empty name is used, not a made-up one.

```diff title="pubspec.yaml"
-  flutter_contacts: ^1.1.9+2
+  flutter_contacts: ^2.6.4
```

```diff title="lib/src/utils/contact_book.dart"
-              name: contact.displayName,
+              name: contact.displayName ?? '',
…
-      await FlutterContacts.getContacts(withProperties: true);
+      await FlutterContacts.getAll(properties: ContactProperties.allProperties);
```

```diff title="lib/src/utils/permission_service.dart"
-    await FlutterContacts.requestPermission();
+    await FlutterContacts.permissions.request(PermissionType.read);
```

`fvm flutter pub get`: `flutter_contacts 2.6.4 (was 1.1.9+2)`, `Changed 1 dependency!`. `fvm flutter analyze` on both files: no errors (one existing `unnecessary_import` info, also on `master`).

**Files changed:**

| File | Before | After | Changed by |
|---|---|---|---|
| `pubspec.yaml` | `flutter_contacts: ^1.1.9+2` | `flutter_contacts: ^2.6.4` | Us |
| `pubspec.lock` | `flutter_contacts` 1.1.9+2 | `flutter_contacts` 2.6.4 | `pub get` |
| `lib/src/utils/contact_book.dart` | `getContacts(withProperties: true)`, `displayName` | `getAll(properties: ContactProperties.allProperties)`, `displayName ?? ''` | Us |
| `lib/src/utils/permission_service.dart` | `requestPermission()` | `permissions.request(PermissionType.read)` | Us |

**Must be tested on Android and iOS:** contact permission dialog, importing contacts from the phone book (names and numbers appear), and the app still opens when contact permission is denied.

**First build after the upgrade failed, because of an old build file:**

```text
Error (Xcode): 'FlutterContactsPlugin' has different definitions in different modules
```

`build/ios/…/flutter_contacts.framework/Headers/` still had `FlutterContactsPlugin.h` from the 1.x build. 2.x is Swift only and has no such header, but Xcode's incremental build did not delete the old file, so Xcode saw the same class twice. `fvm flutter clean` fixed it. CI always builds from scratch, so it will not see this. **After changing a plugin's major version locally, run `fvm flutter clean` once.**

**Result on the iOS 27 simulator (clean build):**

```text
Xcode build done.                                           115.2s
Syncing files to device iPhone 18 Pro...                    655ms
Flutter run key commands.
```

✅ The app opens on iOS 27 and keeps running. No UIScene error, no `flutter_contacts` crash.

One log line appears at start-up and is **not** from the upgrade:

```text
flutter: Error initializing Crashlytics: [core/no-app] No Firebase App '[DEFAULT]' has been created
```

In `lib/main.dart`, `CrashyticsClient.initialize()` (line 53) runs before `Firebase.initializeApp(...)` (line 56), and the app is named `grexa-app-dev`, not `[DEFAULT]`. This order is the same on `master`; the branch does not touch it.

## Final check: all three builds

After `fvm flutter clean`, built one after another on Flutter 3.50.0:

| Platform | Command | Result |
|---|---|---|
| Android | `fvm flutter build apk --flavor dev -t lib/main_dev.dart` | ✅ `app-dev-release.apk` (124.7 MB) |
| iOS | `fvm flutter build ios --flavor dev -t lib/main_dev.dart --no-codesign` | ✅ `Runner.app` (84.2 MB), no UIScene warning |
| Web | `fvm flutter build web` | ✅ `build/web` (`main.dart.js` 12.8 MB) |
| iOS 27 simulator | `fvm flutter run --flavor dev -t lib/main_dev.dart` | ✅ App opens and runs |
| iPhone 13, iOS 26.6.2 | `fvm flutter run --flavor dev -t lib/main_dev.dart --release` | ✅ App opens (before Steps 15–16) |

**Web:** the build is the normal JavaScript build and it passes. Flutter also tries a WebAssembly (Wasm) "dry run" and prints warnings such as *"WebAssembly compilation failed due to legacy web imports"* (`dart:html`, `pdfx`, `image`). These are only about a possible future Wasm build; they do not affect the JavaScript build Grexa ships. Nothing changed for web in this branch.

**APK size:** the APK contains three CPU types (arm64-v8a, armeabi-v7a, x86_64) and its native libraries are stored **uncompressed** (`extractNativeLibs=false` in the built manifest, `Stored` in the zip). Android reads them directly from the APK this way, but the file on disk is bigger. Play Store releases use the App Bundle (`build appbundle`), which sends each phone only its own CPU type and compresses the download. The ≈59 MB APK from Step 11 was deleted by `flutter clean`, so the two cannot be compared byte by byte; compare the release App Bundle with `master` before release.

## Summary: what this branch changes

Only changes that fix a build error, a launch failure or a crash caused by the upgrade:

| # | Change | Why |
|---|---|---|
| 1 | `.fvmrc` 3.50.0, `.gitignore` `.fvm/` | Use Flutter 3.50.0 on this branch only |
| 2 | `pubspec.lock` (13 SDK packages), `analysis_options.yaml` | Done by Flutter / `pub get` |
| 4 | Gradle 8.9 → 9.5.0 | Flutter 3.50 minimum |
| 4 | `minSdk` 23 → 24, `builtInKotlin` / `newDsl` flags | Done by Flutter's migrators |
| 5 | AGP 8.7.2 → 9.3.1 | Flutter 3.50 minimum |
| 6 | `resValues true` | AGP 9 turned it off; app name per flavor needs it |
| 7 | `file_picker` 10.2.4 → 10.3.10 | Java/Kotlin target mismatch on AGP 9 |
| 8, 9 | `compileSdk 35` for `insta_assets_crop`, `cronet_http` | AGP 9 AAR metadata check; no fixed versions |
| 10 | `webengage_flutter_android` 2.0.0 → 2.1.0 | Same check; fixed version exists |
| 11 | Crashlytics plugin 3.0.8, google-services 4.6.0 | Gradle 9 removed `groovy.util.XmlSlurper` |
| 12 | iOS 13 → 15 | Done by Flutter; engine needs iOS 15 |
| 13 | Swift Package Manager off | WebEngage was added twice |
| 15 | UIScene (`AppDelegate`, `SceneDelegate`, `Info.plist`) | App does not launch on iOS 27 without it |
| 16 | `flutter_contacts` 1.1.9+2 → 2.6.4 | 1.x crashes on start-up with UIScene |
| 18 | FlutterFire 4.x (BoM 34.19.0, iOS SDK 12.19.3), `firebase-crashlytics` from the BoM | AGP 9 R8 removed Firebase Registrar constructors; release APK stuck on splash |

**Before release:** CI moved to Flutter 3.50.0 (Step 17); still to do: real-device testing of notifications, deep links, downloads, opening files and contacts on Android and iOS; tell Product/QA that Android 6 and iOS 13/14 are dropped.

**Left for later (warnings only):** Kotlin plugin 2.1.0 → 2.4.20, NDK 27 → 28.2, built-in Kotlin, Swift Package Manager, the 942 deprecation notes (`material_ui` etc.), `l10n.yaml` `synthetic-package`, Wasm.

## Commits on the branch

:::note
The hashes on this page are from before the [rebase on master](./rebase-on-master.md) on 19 Dec 2026. The new hashes are in the table on that page.
:::

`feat/flutter-3.50-upgrade`, 14 commits on top of `master` (`44d03c5f6`), one per step. Step 3 changed no files, and Steps 8 and 9 share one rule in `android/build.gradle`, so they are one commit. Not pushed yet.

| Step | Commit | Message | Files |
|---|---|---|---|
| 1 | `efa435ec2` | Chore -> Pin Flutter 3.50.0 with FVM | `.fvmrc`, `.gitignore` |
| 2 | `3678c27ab` | Chore -> Resolve packages on Flutter 3.50.0 | `analysis_options.yaml`, `pubspec.lock` |
| 4 | `2b0fadfe9` | Chore -> Gradle 9.5.0 for Flutter 3.50 | `gradle-wrapper.properties`, `android/app/build.gradle` (minSdk), `android/gradle.properties` |
| 5 | `4ef9e1661` | Chore -> Android Gradle Plugin 9.3.1 for Flutter 3.50 | `android/settings.gradle` |
| 6 | `0693de16a` | Fix -> Enable resValues for AGP 9 flavor app names | `android/app/build.gradle` |
| 7 | `4529515a5` | Fix -> file_picker 10.3.10 for AGP 9 JVM target | `pubspec.lock` |
| 8, 9 | `5aaebc64b` | Fix -> compileSdk 35 for insta_assets_crop and cronet_http on AGP 9 | `android/build.gradle` |
| 10 | `91aba227f` | Fix -> webengage_flutter_android 2.1.0 for AGP 9 | `pubspec.lock` |
| 11 | `b9d9d8f69` | Fix -> Crashlytics Gradle plugin 3.0.8 and google-services 4.6.0 for Gradle 9 | `android/settings.gradle` |
| 12 | `38424236e` | Chore -> iOS 15 minimum for Flutter 3.50 | `Podfile`, `Podfile.lock`, `project.pbxproj`, `AppFrameworkInfo.plist` |
| 13 | `32324b387` | Fix -> Disable Swift Package Manager to avoid duplicate WebEngage | `pubspec.yaml` |
| 15 | `254f66508` | Fix -> Migrate iOS app to UIScene for iOS 27 | `AppDelegate.swift`, `Info.plist` |
| 16 | `a7661e983` | Fix -> flutter_contacts 2.6.4 for UIScene start-up crash | `pubspec.yaml`, `pubspec.lock`, `Podfile.lock`, `contact_book.dart`, `permission_service.dart` |
| 17 | `36cdcd644` | Chore -> CI on Flutter 3.50.0 | 4 files in `.github/workflows/` |
| 18 | `79715f1c7` | Fix -> FlutterFire 4.x for AGP 9 R8 strict keep rules | `pubspec.yaml`, `pubspec.lock`, `android/app/build.gradle`, `ios/Podfile.lock` |

In total: 22 files, 154 lines added, 91 removed, compared with `master`.

## Before release

The branch builds and the app opens, but three things must happen before this goes to users.

### 1. CI must use Flutter 3.50.0 ✅ done in Step 17

All four workflows that install Flutter still pin an old version:

| Workflow | Runner | Flutter now | What it does |
|---|---|---|---|
| `.github/workflows/release-android.yml` | `ubuntu-latest`, Java 17 | `3.32.8` | Builds the Play Store App Bundle (`--flavor prod`) |
| `.github/workflows/release-ios.yml` | `macos-26`, Xcode 26 | `3.32.8` | Builds the App Store IPA (`--flavor prod`) |
| `.github/workflows/go-router-routes.yml` | `ubuntu-latest` | `3.32.6` | Route checks |
| `.github/workflows/route-conflicts.yml` | `ubuntu-latest` | `3.32.6` | Route checks |

**Why they would fail as they are:** this branch's `pubspec.lock` needs Dart `>=3.13.0-0` (Step 2) and `flutter_contacts` 2.6.4 needs Flutter `>=3.44.0` (Step 16). Flutter 3.32.x ships Dart 3.8, so `flutter pub get` fails on every workflow.

**What else was checked:**

- Android CI already uses Java 17, which Flutter 3.50 needs. Gradle downloads 9.5.0 by itself from the wrapper.
- iOS CI uses Xcode 26. Flutter 3.50.0 needs Xcode 15 or newer and recommends 16 (`flutter_tools/lib/src/macos/xcode.dart`), so Xcode 26 is fine. The UIScene requirement comes with Xcode 27; the app is already migrated (Step 15), so moving CI to Xcode 27 later is safe.

### 2. Test on real phones

The app start-up path (UIScene) and the contacts plugin changed, and several Android tools moved to new major versions. Before release, test on at least one real iPhone (ideally iOS 27) and one real Android phone:

| Area | What to check | Why it may be affected |
|---|---|---|
| App start | Cold start, resume from background | UIScene (Step 15) |
| Push notifications | WebEngage and Firebase notifications arrive; tapping one opens the right screen | UIScene changes how the app is opened |
| Deep links | `https://app.grexa.ai/...` links open the right screen | UIScene changes how links reach the app |
| File download | Download shows progress and finishes | `flutter_downloader` reads `AppDelegate.window` (Step 15) |
| Open file | A downloaded file opens | `open_file_ios` reads `AppDelegate.window` |
| Contacts | Permission dialog, then importing contacts shows names and numbers; app still works if permission is denied | `flutter_contacts` 2.6.4 (Step 16), Android and iOS |
| Crash reports | A test crash shows up in Firebase Crashlytics with readable names | Crashlytics Gradle plugin 3.0.8 (Step 11) |
| App name | Prod shows "Grexa", dev shows "Grexa Dev" | `resValues` (Step 6) |

### 3. Tell Product and QA which phones are dropped

| Platform | Before | After | Why |
|---|---|---|---|
| Android | Android 6 and newer (`minSdk` 23) | **Android 7 and newer** (`minSdk` 24) | Flutter 3.50 sets it (Step 4) |
| iOS | iOS 13 and newer | **iOS 15 and newer** | Flutter 3.50 engine needs iOS 15 (Step 12) |

Users on the dropped versions keep the version they have but get no updates. Check how many active users are on Android 6 or iOS 13/14 before release.

## Step 17: CI on Flutter 3.50.0

**Why:** CI installs Flutter with `subosito/flutter-action` and a fixed `flutter-version`. On 3.32.x (Dart 3.8) `flutter pub get` fails on this branch, because `pubspec.lock` now needs Dart `>=3.13.0-0` and `flutter_contacts` 2.6.4 needs Flutter `>=3.44.0`. Details in "Before release" above.

**Fix:**

```bash
sed -i '' 's/flutter-version: "3.32.8"/flutter-version: "3.50.0"/' .github/workflows/release-android.yml .github/workflows/release-ios.yml
sed -i '' "s/flutter-version: '3.32.6'/flutter-version: '3.50.0'/" .github/workflows/go-router-routes.yml .github/workflows/route-conflicts.yml
```

**Files changed:**

| File | Before | After |
|---|---|---|
| `.github/workflows/release-android.yml` | `flutter-version: "3.32.8"` | `flutter-version: "3.50.0"` |
| `.github/workflows/release-ios.yml` | `flutter-version: "3.32.8"` | `flutter-version: "3.50.0"` |
| `.github/workflows/go-router-routes.yml` | `flutter-version: '3.32.6'` | `flutter-version: '3.50.0'` |
| `.github/workflows/route-conflicts.yml` | `flutter-version: '3.32.6'` | `flutter-version: '3.50.0'` |

Nothing else in the workflows needed a change: Android CI already uses Java 17, Gradle comes from the wrapper, and iOS CI's Xcode 26 meets Flutter 3.50's minimum (15).

**Commit:** `36cdcd644` Chore -> CI on Flutter 3.50.0
