---
sidebar_position: 10
title: Left for later
description: Warnings and clean-ups that do not break the build today, why they wait, and what each one needs.
---

# Left for later

Nothing on this page breaks the build or the app today. Each item says what it is, why it waits, and what it needs.

## Concepts you need

| Word | Meaning |
|---|---|
| **Error** | Stops the build. Must be fixed. |
| **Warning** | The build still works, but the tool says "this will stop working in a future version". |
| **Deprecated** | An API that still works today but will be removed later. The analyzer shows it as an info. |
| **KGP** | Kotlin Gradle Plugin: the old way to add Kotlin support to an Android project or plugin. |
| **Built-in Kotlin** | AGP 9 can compile Kotlin by itself, so KGP is no longer needed. Flutter wants every app and plugin to move to it. |
| **SPM** | Swift Package Manager: Apple's tool to add iOS libraries. Flutter is moving to it from CocoaPods. |
| **Lint** | A style or safety rule the analyzer checks, for example "do not use `print`". |
| **Tall style** | The newer `dart format` layout. It puts more things on separate lines. |

## At a glance

| Item | Can we do it now? | What it waits for |
|---|---|---|
| [KGP warning](#kgp-warning-built-in-kotlin) | Partly | 3 plugins with no new release |
| [compileSdk 35 override](#compilesdk-35-override) | Partly | `insta_assets_crop` is not maintained |
| [SPM warning (iOS)](#swift-package-manager-warning-ios) | No | 14 plugins without SPM, WebEngage duplicate |
| [Extension versions hardcoded](#extension-versions-hardcoded-in-projectpbxproj) | Yes | A small native change |
| [Deprecated Android Kotlin APIs](#deprecated-android-kotlin-apis-in-our-code) | 2 of 3 | `EXTRA_INCOMING_NUMBER` needs a call-sync redesign |
| [Lints (95 issues)](#lints-95-issues) | Yes | Clean-up time |
| [l10n deprecation in a generated file](#l10n-deprecation-in-the-generated-file) | Yes | Flutter 3.50.2 fixes it; we stay on 3.50.0 |
| [Untranslated messages](#untranslated-messages) | Yes | Translation work |
| [`dart format` tall style](#dart-format-tall-style) | Yes | Team decision |

:::tip[Seedhi baat]
Inme se kuch bhi zaroori nahi hai. App build hoti hai, chalti hai, analyze mein 0 errors hain. KGP warning tab tak poori nahi jaayegi jab tak 3 plugins (flutter_downloader, in_app_review, video_compress) naya version nahi laate.
:::

## KGP warning (built-in Kotlin)

**What it is:** every Android build prints:

```text
WARNING: Your Android app project: app located at: android/app/build.gradle
applies the Kotlin Gradle Plugin, which will cause build failures in future versions of Flutter.
```

and lists 22 plugins that also apply KGP.

**Why it comes:** AGP 9 has built-in Kotlin. Our app (`id "kotlin-android"` in `android/app/build.gradle`) and 22 plugins still apply their own KGP. It works today because `android/gradle.properties` has `android.builtInKotlin=false`.

**Why it waits:** a **future** Flutter release will stop allowing KGP, not 3.50. And the app can only switch once the plugins have switched. The plugins fall into three groups:

| Group | Plugins | What it needs |
|---|---|---|
| New version already drops KGP | `clarity_flutter`, `cronet_http`, `flutter_native_contact_picker_plus`, `shared_preferences_android`, `speech_to_text`, FlutterFire (`firebase_*` 5.x) | Version bump. `cronet_http` also needs the `<1.6.0` pin removed. FlutterFire 5.x is a new Firebase BoM, so test a release APK again ([Step 18](./agp9-r8-firebase.md)) |
| New version drops KGP only when `builtInKotlin=true` | `flutter_image_compress_common`, `flutter_libphonenumber_android`, `pdfx`, `photo_manager`, `posthog_flutter` (major), `package_info_plus` + `share_plus` (move together) | Version bump, then flip the flag |
| No release without KGP yet | **`flutter_downloader`**, **`in_app_review`**, **`video_compress`** | Wait for a release, or replace the plugin |
| Big API change | `file_picker` 10.3.10 → 13.6.3 | Rewrite the code that uses it |
| Our own fork | `patrol` (`grexaAi/patrol`, dev only) | We can migrate it ourselves |

**What the app needs, once the plugins are ready:**

1. Set `android.builtInKotlin=true` in `android/gradle.properties`.
2. Remove `id "kotlin-android"` from `android/app/build.gradle`.
3. Move `kotlinOptions { jvmTarget = ... }` to the new `kotlin { compilerOptions { ... } }` block.
4. Remove the `org.jetbrains.kotlin.android` line from `android/settings.gradle`.

Not tried yet: whether a build with `builtInKotlin=true` fails while the 3 blocked plugins still apply KGP. One build will tell.

Official guide: [Migrate to built-in Kotlin](https://docs.flutter.dev/release/breaking-changes/migrate-to-built-in-kotlin/for-app-developers)

## compileSdk 35 override

**What it is:** `android/build.gradle` forces `compileSdk 35` on two plugins that ask for API 31 (Steps 8 and 9).

**Why it waits / what it needs:**

| Plugin | Can the override go? | Why |
|---|---|---|
| `cronet_http` | Yes | It is pinned below 1.6.0 because 1.6.0 needed minSdk 24, and the app was on 23. Flutter 3.50 moved the app to 24, so the reason is gone. 1.10.3 sets compileSdk 35 itself. It is the HTTP client (`native_dio_adapter`), so network calls need a careful check |
| `insta_assets_crop` | No | 0.1.2 is the newest version and still says 31. The package is not maintained |

## Swift Package Manager warning (iOS)

**What it is:** every iOS build prints *"Swift Package Manager is currently disabled. Enabling Swift Package Manager will be required in a future version of Flutter"* and lists 14 plugins that do not support SPM (`flutter_downloader`, `insta_assets_crop`, `pdfx`, `posthog_flutter`, `video_compress`, …).

**Why it waits:** Flutter 3.50 turns SPM on by default. We turned it **off** in `pubspec.yaml`, because with SPM on, WebEngage was added twice (once by CocoaPods, once by SPM) and the build failed. See [CocoaPods and SPM](./topics/cocoapods-and-spm.md).

**What it needs:** the 14 plugins must support SPM, and the WebEngage duplicate must be solved. Like KGP, it becomes an error only in a future Flutter version.

## Extension versions hardcoded in `project.pbxproj`

**What it is:** the two iOS extensions (`NotificationService`, `ContentExtension`) have a fixed version `1.0` and build `1` in `ios/Runner.xcodeproj/project.pbxproj`. The app itself takes its version from `pubspec.yaml`.

**Why it matters:** with the default `app-store` export, Xcode fixes the extension versions and everything is fine. With `--export-method ad-hoc`, the extensions keep `1.0` / `1`, and App Store Connect rejects the upload with **ITMS-90473** (version mismatch).

**For now:** build TestFlight IPAs without `--export-method`.

**What it needs:** make the extensions take the app's version. `$(FLUTTER_BUILD_NAME)` alone does not work there, because the extension targets do not read Flutter's `Generated.xcconfig`. Options: include `Generated.xcconfig` for them, or a build script that copies the app's version.

## Deprecated Android Kotlin APIs in our code

| Code | File | Fix | Now? |
|---|---|---|---|
| `io.flutter.app.FlutterApplication` | `MainApplication.kt` | Extend `android.app.Application` instead | Yes, small |
| `WindowManager.LayoutParams.TYPE_PHONE` | `CallReceiver.kt` | `TYPE_APPLICATION_OVERLAY` on Android 8+, keep `TYPE_PHONE` for Android 7 | Yes, small |
| `TelephonyManager.EXTRA_INCOMING_NUMBER` | `CallReceiver.kt` | No direct replacement. The call-sync feature must move to `CallScreeningService` | No, feature work |

The build line *"Some input files use or override a deprecated API"* comes from plugins' Java code, not ours.

## Lints (95 issues)

**What it is:** `fvm flutter analyze` shows 0 errors and 95 lint issues. Most were already on `master`.

| Rule | Count | Fix |
|---|---|---|
| `avoid_print` | 49 (42 in `sequential_timing_interceptor.dart`) | `debugPrint` or remove |
| `no_leading_underscores_for_local_identifiers` | 19 | Rename `_value` style parameters |
| `avoid_types_as_parameter_names` | 10 | Use `_` or a real name |
| `strict_top_level_inference` | 9 | Add the type |
| warnings | 3 | Remove unused code, fix one `@JsonSerializable` |
| `avoid_public_notifier_properties` | 2 | Shown now because `riverpod_lint` 3 runs inside `flutter analyze` |
| `use_build_context_synchronously` | 1 | Add a `mounted` check |

**Why it waits:** none of them stop the build. It is clean-up, best done in one go after the upgrade.

## l10n deprecation in the generated file

**What it is:** the generated `app_localizations.dart` still uses the old `GlobalMaterialLocalizations` import, so the analyzer shows 2 deprecation infos.

**Why it waits:** `gen-l10n` in Flutter 3.50.0 writes the old import. Flutter 3.50.2 fixes it, but we stay on 3.50.0.

**What it needs:** either add `header: '// ignore_for_file: deprecated_member_use'` to `l10n.yaml`, or leave it until the next Flutter upgrade.

## Untranslated messages

`gen-l10n` prints `51 untranslated message(s)` for each of the 11 non-English languages. This is missing translation work, not an upgrade problem.

## `dart format` tall style

**What it is:** the Dart SDK constraint is now `>=3.8.0`, so `dart format` uses the tall style.

**Why it waits:** formatting all of `lib/` would change 1088 of 2267 files. The team must decide: format everything once, or format only changed lines.
