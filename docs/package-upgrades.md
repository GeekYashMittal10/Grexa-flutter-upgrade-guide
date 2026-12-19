---
sidebar_position: 2
title: "PR 1: Kotlin and NDK"
description: Kotlin Gradle Plugin and NDK upgrades that the Flutter 3.50 Android build warns about.
---

# PR 1: Kotlin and NDK

The main upgrade ([Upgrade steps](./steps.md)) only fixed what stopped a build or broke the app. Its Android build still prints two version warnings. This PR fixes those. Riverpod 3 and code generation are in [PR 2](./riverpod-3.md).

**Branch:** `chore/flutter-3.50-package-upgrades`, created from `feat/flutter-3.50-upgrade`.

**Rule:** one step = one change = one commit. After each change we run the same build again and check that the warning is gone and nothing new broke.

## The steps

| # | Change | Warning / problem it fixes | Status |
|---|---|---|---|
| P1 | Kotlin Gradle Plugin 2.1.0 → 2.4.20 | *Kotlin version will soon be dropped* | ✅ |
| P2 | NDK 27.0.12077973 → 28.2.13676358 | Plugins want NDK 28.2 | ✅ |

## Before: what the build prints today

**Command:** `fvm flutter build apk` on `chore/flutter-3.50-package-upgrades`, before any change.

**Result:** ✅ both APKs are built (`app-dev-release.apk`, `app-prod-release.apk`, 59 MB each). These warnings are printed:

| Warning | Fixed in |
|---|---|
| Flutter support for your project's Kotlin version (2.4.10) will soon be dropped. Upgrade to at least 2.4.20 | P1 |
| `app` applies the Kotlin Gradle Plugin, which will cause build failures in future versions of Flutter | Later (built-in Kotlin) |
| 19 plugins apply KGP (`clarity_flutter`, `cronet_http`, `file_picker`, `firebase_analytics`, …) | Later (built-in Kotlin) |
| Project uses NDK 27.0.12077973, 42 plugins depend on 28.2.13676358 | P2 |
| `source value 8 is obsolete` | Nothing: inside packages |
| `l10n.yaml`: `synthetic-package` no longer has any effect | Not in this PR |
| 51 untranslated messages per language | Not part of the upgrade |

The last line, `Gradle build failed to produce an .apk file`, is not an error. The app has two flavors (`dev`, `prod`), so Gradle builds both and the Flutter tool cannot pick one. Same as in [Step 4](./steps.md#step-4-fvm-flutter-build-apk).

## Step P1: Kotlin Gradle Plugin 2.1.0 → 2.4.20

**Command:** `fvm flutter build apk`

**Warning:**

```text
Warning: Flutter support for your project's Kotlin version (2.4.10) will soon be dropped.
Please upgrade your Kotlin version to a version of at least 2.4.20 soon.

Potential fix: Your project's KGP version is typically defined in the plugins block of the
`settings.gradle` file, by a plugin with the id of org.jetbrains.kotlin.android.
```

**Why it says 2.4.10 when `settings.gradle` says 2.1.0:** Gradle uses the highest version of a plugin that anything in the build asks for. The Flutter Gradle plugin brings in KGP 2.4.10, so 2.4.10 wins over our 2.1.0.

**Fix:**

```diff title="android/settings.gradle"
-    id "org.jetbrains.kotlin.android" version "2.1.0" apply false
+    id "org.jetbrains.kotlin.android" version "2.4.20" apply false
```

**Result after the fix:** `fvm flutter build apk` ✅ both APKs built (dev 23:23, prod 23:25). The *Kotlin version will soon be dropped* warning is **gone**. Still printed, as expected: the built-in Kotlin warnings (`app` + 19 plugins) and the NDK warning (P2).

**Files changed:** `android/settings.gradle` (1 line)

**Commit:** `Chore -> Kotlin Gradle Plugin 2.4.20`

**Status:** ✅ Done

## Step P2: NDK 27.0.12077973 → 28.2.13676358

**Command:** `fvm flutter build apk`

**Warning:**

```text
Your project is configured with Android NDK 27.0.12077973, but the following plugin(s)
depend on a different Android NDK version:
- audio_session requires Android NDK 28.2.13676358
- call_log requires Android NDK 28.2.13676358
- … (42 plugins in total)
Fix this issue by using the highest Android NDK version (they are backward compatible).
```

**Fix:**

```diff title="android/app/build.gradle"
-    ndkVersion = "27.0.12077973"
+    ndkVersion = "28.2.13676358"
```

**Result after the fix:** `fvm flutter build apk` ✅ both APKs built (dev 23:28, prod 23:29). The NDK warning is **gone**. Only the built-in Kotlin warnings (`app` + 19 plugins) are still printed; they are left for later.

**Files changed:** `android/app/build.gradle` (1 line)

**Commit:** `Chore -> NDK 28.2.13676358`

**Status:** ✅ Done

## Result

| Commit | Message | Files |
|---|---|---|
| `1d44a9123` | Chore -> Kotlin Gradle Plugin 2.4.20 | `android/settings.gradle` |
| `90dbbe262` | Chore -> NDK 28.2.13676358 | `android/app/build.gradle` |

Only the built-in Kotlin warnings are left; they need plugin upgrades and come later.

**Build command note:** P1 and P2 were checked with `fvm flutter build apk` (no `-t`), which compiles `lib/main.dart`. That checks the Android/Gradle side, which is what these two steps change. For the real app use `fvm flutter build apk --flavor dev -t lib/main_dev.dart`; it builds one flavor (faster) and does not print the `Gradle build failed to produce an .apk file` line.
