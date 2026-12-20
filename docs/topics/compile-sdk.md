---
sidebar_position: 8
title: compileSdk
description: What compileSdk is, how it differs from minSdk and targetSdk, and why insta_assets_crop needs a higher one.
---

# compileSdk

**In one line:** `compileSdk` is the Android API version the code is compiled against. It decides which Android APIs the code can use, nothing else.

## Three different numbers

| Setting | Question it answers | Changes what users get? |
|---|---|---|
| `minSdk` | Which is the oldest Android the app installs on? | Yes: older phones cannot install |
| `targetSdk` | Which Android version's behaviour rules does the app follow? | Yes: runtime behaviour |
| `compileSdk` | Which Android API list does the compiler know about? | No: build time only |

So raising `compileSdk` does not change which phones can install the app, and does not change how the app behaves. It only lets the compiler see newer APIs.

## Every module has its own

Our `app` has `compileSdk = 36`. But each plugin is its own Android module with its own `compileSdk`, written by the plugin's author in the plugin's `build.gradle`.

## AAR metadata

Android libraries (AARs) carry a small metadata file. One thing it says is: *"whoever uses me must compile against at least API N."* AGP checks this in the `check…AarMetadata` task. If a module uses a library but compiles against a lower API, AGP stops:

```text
Dependency 'androidx.fragment:fragment:1.7.1' requires libraries and applications that
depend on it to compile against version 34 or later of the Android APIs.
:insta_assets_crop is currently compiled against android-31.
```

## How to find the numbers

You need two numbers: what the **plugin** compiles with, and what the **library** needs.

**1. Read the error.** It already has both:

```text
Dependency 'androidx.fragment:fragment:1.7.1' requires ... compile against version 34 or later
:webengage_flutter_android is currently compiled against android-33.
```

- `version 34 or later` = what the library needs
- `compiled against android-33` = what the plugin compiles with

**2. Plugin's `compileSdk`: open its `build.gradle`.** Flutter plugins are downloaded to `~/.pub-cache`. Take the version from `pubspec.lock`:

```bash
grep -n -i compileSdk ~/.pub-cache/hosted/pub.dev/webengage_flutter_android-2.0.0/android/build.gradle
```

```text
25:    compileSdkVersion 33
```

**3. What the library needs: look inside its AAR.** Every AndroidX library has a small file `aar-metadata.properties` inside its `.aar`. AGP reads this file:

```bash
f=$(find ~/.gradle/caches -path "*androidx.core/core/1.13.1*" -name "*.aar" | head -1)
unzip -p "$f" META-INF/com/android/build/gradle/aar-metadata.properties
```

```text
minCompileSdk=34
```

`minCompileSdk=34` means: whoever uses me must have `compileSdk` 34 or more.

If the library is another Flutter plugin (like `jni` in Step 9), it asks for at least its own `compileSdk`. Check its `build.gradle` the same way as in point 2.

**4. Compare.** Plugin 33 < library 34, so AGP 9 stops the build.

## What happened in Grexa

- `insta_assets_crop` 0.1.2 (pulled in by `insta_assets_picker`) has `compileSdk 31`. It is the newest version, so there is nothing to upgrade to.
- The AndroidX libraries in the build come from the Flutter engine. Flutter 3.32.8 and 3.50.0 ask for the same versions (`fragment` 1.7.1, `core` 1.13.1, `window-java` 1.2.0), and these need 34.
- On `master` (AGP 8.7.2) the build passed. AGP 8 runs this check only on the **app** module (on 36), so plugins are never checked. AGP 9.3.1 runs it on every plugin too, so it now fails on this one.

## The fix

We cannot edit the plugin's own file (it lives in `~/.pub-cache` and is replaced on every `pub get`). Instead, the root `android/build.gradle` already has a hook that runs for every plugin module (`subprojects { afterEvaluate { … } }`; Grexa uses it to fill a missing `namespace`). We add one rule there:

```groovy title="android/build.gradle"
if (project.name == 'insta_assets_crop') {
    project.android {
        compileSdk 34
    }
}
```

Only this plugin is changed, and only its `compileSdk`. 34 is the lowest value the error asks for.

## Why not set it for every module

| Idea | What happens |
|---|---|
| Set the **app** to 34 | Nothing useful. The app is already on 36, and the app's number does not apply to plugins |
| Force **every plugin** to 34 | Most plugins use `flutter.compileSdkVersion` (36 in Flutter 3.50.0). They would go **down** to 34 and could hit this error themselves later |
| Force **every plugin** to 36 | Would probably work, but changes 40+ modules to fix one. Bigger change, harder to review |
| Set **only `insta_assets_crop`** to 34 | Fixes the error, touches nothing else ✅ |

The same thing then happened with `cronet_http` (compileSdk 31, and its `jni` dependency needs 35). It was added to the same rule, and the value raised to 35 so one rule covers both:

```groovy title="android/build.gradle"
if (project.name in ['insta_assets_crop', 'cronet_http']) {
    project.android {
        compileSdk 35
    }
}
```

Then `webengage_flutter_android` 2.0.0 (compileSdk 33) failed too. That one was **not** added to the rule, because its version 2.1.0 already compiles against 34 (and supports AGP 9). Upgrading the package is better than overriding it, whenever a fixed version exists.

## How to explain it to someone

> One photo-cropping plugin is built against an old list of Android APIs, while the Android libraries it uses need a newer list. The new Android build plugin now checks this and stops. We tell the build to use the newer list for that one plugin. It does not change which phones can install the app or how it behaves.

:::tip[Seedhi baat]
`compileSdk` sirf build time ka number hai: compiler ko kaunsi Android APIs pata hain. `insta_assets_crop` 31 par tha, uski libraries ko 34 chahiye. Humne sirf us plugin ke liye 34 kar diya. Phones aur app behaviour par koi asar nahi.
:::

## Official links

- `compileSdk`, `minSdk`, `targetSdk`: https://developer.android.com/build/configure-app-module
- AAR metadata (`minCompileSdk`): https://developer.android.com/build/publish-library/prep-lib-release
- `insta_assets_crop` on pub.dev: https://pub.dev/packages/insta_assets_crop
