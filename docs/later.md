---
sidebar_position: 10
title: Left for later
description: Warnings and upgrades we chose not to do in the Flutter 3.50 upgrade, why, and what each one needs. Checked on 19 Dec 2026.
---

# Left for later

The Flutter 3.50 upgrade only contains changes that fix a build error, a runtime error, or a Flutter breaking change. Everything on this page **does not break the build or the app today**. Each item says why it waits and what it needs.

Checked on **19 Dec 2026** on `chore/flutter-3.50-go-router-and-lints` (after the rebase on `master`), from a debug APK build log and `fvm flutter analyze`. Plugin facts come from the `android/build.gradle` of each plugin's **latest version on pub.dev**, not from changelogs.

:::tip[Seedhi baat]
Inme se kuch bhi zaroori nahi hai. App build hoti hai, chalti hai, analyze mein 0 errors hain. KGP warning poori tarah tab tak nahi jaayegi jab tak 3 plugins (flutter_downloader, in_app_review, video_compress) naya version nahi laate. Ye kaam agle Flutter upgrade ke saath karna sabse sasta padega.
:::

## At a glance

| Item | Can we fix it now? | Blocked by |
|---|---|---|
| [KGP warning](#kgp-warning-built-in-kotlin) | Partly | 3 plugins with no migrated release |
| [compileSdk 35 override](#compilesdk-35-override) | Partly | `insta_assets_crop` is not maintained |
| [Swift Package Manager warning (iOS)](#swift-package-manager-warning-ios) | No | 14 plugins without SPM support, WebEngage duplicate |
| [Extension versions hardcoded](#extension-versions-hardcoded-in-projectpbxproj) | Yes | Nothing, small native change |
| [Deprecated Android Kotlin APIs](#deprecated-android-kotlin-apis-in-our-code) | 2 of 3 | `EXTRA_INCOMING_NUMBER` needs a call-sync redesign |
| [Lints (95 issues)](#lints-95-issues) | Yes | Nothing, it is a separate `Chore` PR |
| [l10n deprecation in generated file](#l10n-deprecation-in-the-generated-file) | Yes | Fixed for real in Flutter 3.50.2; we stay on 3.50.0 |
| [Untranslated messages](#untranslated-messages) | Yes | Translation work, not an upgrade item |
| [`dart format` tall style](#dart-format-tall-style) | Yes | Team decision |

## KGP warning (built-in Kotlin)

Every Android build prints:

```text
WARNING: Your Android app project: app located at: android/app/build.gradle
applies the Kotlin Gradle Plugin, which will cause build failures in future versions of Flutter.

WARNING: Your app uses the following plugins that apply Kotlin Gradle Plugin (KGP): clarity_flutter,
cronet_http, file_picker, firebase_analytics, firebase_core, firebase_crashlytics, firebase_performance,
firebase_remote_config, flutter_downloader, flutter_image_compress_common, flutter_libphonenumber_android,
flutter_native_contact_picker_plus, in_app_review, package_info_plus, patrol, pdfx, photo_manager,
posthog_flutter, share_plus, shared_preferences_android, speech_to_text, video_compress
Future versions of Flutter will fail to build if your app uses plugins that apply KGP.
```

**Why it comes:** AGP 9 understands Kotlin by itself ("built-in Kotlin"). Our app (`id "kotlin-android"` in `android/app/build.gradle`) and 22 plugins still apply their own Kotlin Gradle Plugin. It works today because `android/gradle.properties` has `android.builtInKotlin=false`. A **future** Flutter release will stop allowing it, not 3.50.

### Plugin by plugin

| Plugin | Ours | Latest | KGP gone in latest? | What it needs |
|---|---|---|---|---|
| clarity_flutter | 1.9.0 | 1.10.1 | ✅ Yes (skips KGP on AGP 9) | Version bump |
| cronet_http | 1.5.0 | 1.10.3 | ✅ Yes | Remove the `<1.6.0` pin, see [compileSdk](#compilesdk-35-override) |
| flutter_native_contact_picker_plus | 1.3.1 | 1.3.2 | ✅ Yes | Version bump |
| shared_preferences_android | 2.4.11 | 2.5.5 | ✅ Yes | Version bump |
| speech_to_text | 7.3.0 | 7.5.0 | ✅ Yes | Version bump |
| firebase_core, analytics, crashlytics, performance, remote_config | core 4.15.2 | core 5.3.0 | ✅ Yes (only reacts if KGP is present) | Move the whole FlutterFire set to 5.x together. New Firebase BoM, so test a **release** APK again (see [Step 18](./agp9-r8-firebase.md)) |
| file_picker | 10.3.10 | 13.6.3 | ✅ Yes | Dart API changed, files using it must be rewritten |
| flutter_image_compress_common | 1.0.6 | 1.1.1 | ✅ Only when `builtInKotlin=true` | Bump, then flip the flag |
| flutter_libphonenumber_android | 1.4.1 | 2.1.1 | ✅ Only when `builtInKotlin=true` | Bump `flutter_libphonenumber` to 2.8.4, then flip the flag |
| pdfx | 2.9.2 | 2.11.1 | ✅ Only when `builtInKotlin=true` | Bump, then flip the flag |
| photo_manager | 3.8.3 | 3.12.0 | ✅ Only when `builtInKotlin=true` | Bump, then flip the flag |
| posthog_flutter | 5.17.0 | 6.6.0 | ✅ Only when `builtInKotlin=true` | Major version, check its changelog |
| package_info_plus | 8.3.0 | 10.2.2 | ✅ Only when `builtInKotlin=true` | Move together with `force_update_helper` 0.4.0 and `share_plus` 13 |
| share_plus | 11.0.0 | 13.3.1 | ✅ Only when `builtInKotlin=true` | Move together with `package_info_plus` 10 |
| **flutter_downloader** | 1.12.0 | 1.12.1 | ❌ **No**, always applies KGP | Wait for a release, or replace the plugin |
| **in_app_review** | 2.0.12 | 2.0.12 | ❌ **No**, always applies KGP | Wait for a release, or replace the plugin |
| **video_compress** | 3.1.4 | 3.1.4 | ❌ **No**, always applies KGP | Wait for a release, or replace the plugin |
| patrol (our fork `grexaAi/patrol`) | fork | fork | ❌ No | We can migrate the fork ourselves. Dev dependency only |

### The app itself

When the plugins are ready:

1. Set `android.builtInKotlin=true` in `android/gradle.properties`.
2. Remove `id "kotlin-android"` from `android/app/build.gradle`.
3. Move `kotlinOptions { jvmTarget = ... }` to the new `kotlin { compilerOptions { ... } }` block.
4. Remove the `org.jetbrains.kotlin.android` line from `android/settings.gradle`.

Not tested yet: whether a build with `builtInKotlin=true` fails while flutter_downloader, in_app_review or video_compress still apply KGP. One build will tell.

Official guide: [Migrate to built-in Kotlin (app developers)](https://docs.flutter.dev/release/breaking-changes/migrate-to-built-in-kotlin/for-app-developers)

## compileSdk 35 override

`android/build.gradle` forces `compileSdk 35` on two plugins, because they ask for API 31, which AGP 9 cannot build with.

| Plugin | Can the override go? | Details |
|---|---|---|
| cronet_http | ✅ Yes | `pubspec.yaml` pins `cronet_http: ">=1.5.0 <1.6.0"` with the comment *"cronet_http 1.6.0+ requires Android minSdk 24; the app supports minSdk 23"*. Flutter 3.50 already moved the app to minSdk 24, so the reason is gone. 1.10.3 sets `compileSdkVersion 35` itself. It is part of the HTTP client (`native_dio_adapter`), so test network calls |
| insta_assets_crop | ❌ No | 0.1.2 is the latest version and still says `compileSdk 31`. The package is not maintained. The override stays for it |

## Swift Package Manager warning (iOS)

Every iOS build prints:

```text
Swift Package Manager is currently disabled. Enabling Swift Package Manager will be required in a future version of Flutter.
The following plugins do not support Swift Package Manager for ios:
  - flutter_downloader
  - flutter_image_compress_common
  - flutter_libphonenumber_ios
  - get_thumbnail_video
  - insta_assets_crop
  - objective_c
  - cupertino_http
  - open_file_ios
  - patrol
  - pdfx
  - permission_handler_apple
  - posthog_flutter
  - sms_autofill
  - video_compress
This will become an error in a future version of Flutter.
```

**Why it comes:** Flutter 3.50 turns SPM on by default. We turned it **off** on purpose in `pubspec.yaml` (`flutter: config: enable-swift-package-manager: false`), because with SPM on, WebEngage was linked twice, once by CocoaPods and once by SPM. See [CocoaPods and SPM](./topics/cocoapods-and-spm.md).

**What it needs:** the 14 plugins above must support SPM, and the WebEngage duplicate must be solved, before SPM can be turned on. Like the KGP warning, it fails only in a **future** Flutter version, not 3.50.

## Extension versions hardcoded in `project.pbxproj`

The two iOS extensions (`NotificationService`, `ContentExtension`) have `MARKETING_VERSION = 1.0` and `CURRENT_PROJECT_VERSION = 1` in `ios/Runner.xcodeproj/project.pbxproj` (18 build configurations, same on `master`). The app takes its version from `pubspec.yaml`.

With the default `app-store` export this does not matter: all App Store builds up to 2.52.3 (177) were delivered without warnings. With `--export-method ad-hoc`, the extensions kept `1.0` / `1`, and App Store Connect sent **ITMS-90473** (version / build number mismatch) for 2.52.4 (178).

**Today:** build TestFlight IPAs without `--export-method` (see [Team guide](./team-guide.md#4c-run-and-build)).

**Proper fix (separate `Fix` PR):** make the extensions take the app's version. `$(FLUTTER_BUILD_NAME)` alone does not work there, because the extension targets only use the Pods `.xcconfig` files, not Flutter's `Generated.xcconfig`. Options: include `Generated.xcconfig` for the extension targets, or a build-phase script that copies the app's version into them.

## Deprecated Android Kotlin APIs in our code

| Code | File | Fix | Do it? |
|---|---|---|---|
| `io.flutter.app.FlutterApplication` | `android/app/src/main/kotlin/ai/grexa/app/MainApplication.kt` | Extend `android.app.Application` instead | ✅ Small change |
| `WindowManager.LayoutParams.TYPE_PHONE` | `CallReceiver.kt` | `TYPE_APPLICATION_OVERLAY` on Android 8+, keep `TYPE_PHONE` for Android 7 (minSdk is 24) | ✅ Small change |
| `TelephonyManager.EXTRA_INCOMING_NUMBER` | `CallReceiver.kt` | No direct replacement. Needs the call-sync feature moved to `CallScreeningService` | ❌ Feature work, not an upgrade item |

The build line *"Note: Some input files use or override a deprecated API"* comes from plugins' Java code, not ours.

## Lints (95 issues)

`fvm flutter analyze` shows 0 errors and 95 issues. Most were already on `master` (`flutter_lints` 6.0.0 is on both).

| Rule | Count | Where | Fix |
|---|---|---|---|
| `avoid_print` | 49 | 42 in `lib/src/api/sequential_timing_interceptor.dart`, the rest in 7 files | `debugPrint` or remove |
| `no_leading_underscores_for_local_identifiers` | 19 | Callback parameters like `_value` | Rename |
| `avoid_types_as_parameter_names` | 10 | Callbacks like `(String) =>` | Use `_` or a real name |
| `strict_top_level_inference` | 9 | Missing type annotations | Add the type |
| warnings | 3 | Unused `_currentRoute` (`add_customer_shell.dart`), unused `_addSocialMediaLink` (`business_information_widget.dart`), `@JsonSerializable` on a non-class (`lead_disposition_update_body.dart`) | Remove or fix |
| `avoid_public_notifier_properties` | 2 | `booking_calendars_notifier.dart`, `booking_details_notifier.dart` | Shown now because `riverpod_lint` 3 runs inside `flutter analyze` (before, it ran through `custom_lint`) |
| `use_build_context_synchronously` | 1 | `connect_step_widget.dart` | Add a `mounted` check |

Do this as one `Chore` PR from `master` after the upgrade is merged.

## l10n deprecation in the generated file

```text
info • 'GlobalMaterialLocalizations' is deprecated ... Use GlobalMaterialLocalizations from package:material_ui/material_ui.dart instead
     • lib/src/common/localization/languages/app_localizations.dart:100:9
```

`gen-l10n` in Flutter 3.50.0 still writes the old import. Flutter 3.50.2 fixes it. We decided to stay on **3.50.0**, so the options are:

- add `header: '// ignore_for_file: deprecated_member_use'` to `l10n.yaml`, or
- leave the 2 infos until the next Flutter upgrade.

## Untranslated messages

`gen-l10n` prints `51 untranslated message(s)` for each of the 11 non-English languages (as, bn, gu, hi, kn, ml, mr, or, pa, ta, te). This is missing translation work, not an upgrade problem.

## `dart format` tall style

The SDK constraint is now `>=3.8.0`, so `dart format` uses the "tall" style. Formatting all of `lib/` would change 1088 of 2267 files. The team needs to decide: one big format PR, or format only changed lines. See [Team guide](./team-guide.md#8-do-not-format-whole-files).

## Already done (was on the old list)

| Item | Where |
|---|---|
| CI on Flutter 3.50.0 | PR #1373 |
| compileSdk back to 36 | PR #1373 |
| Kotlin Gradle Plugin 2.4.20, NDK 28.2 | PR #1375 |
| Riverpod 3 / Freezed 4 / working `build_runner` | PR #1376 |
| Radio → RadioGroup, `material_ui` imports (942 deprecations → 2) | PR #1377 |
| go_router 18 | PR #1378 |
| `dio_http2_adapter` security bump | Not needed: `master` replaced it with `native_dio_adapter` |
| Flutter 3.50.x patch | Decided: stay on 3.50.0 |

**Status:** ⏭️ Left for later, nothing here blocks the release
