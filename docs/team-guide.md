---
sidebar_position: 0.5
title: "Team guide: after the merge"
description: What every Grexa developer must do once the Flutter 3.50 PRs are merged into master, step by step with commands.
---

# Team guide: after the merge

This page is for **every developer on the Grexa app**. It assumes these 5 PRs are merged into `master`:

| PR | What it brings |
|---|---|
| #1373 Flutter 3.50 upgrade | Flutter 3.50.0, Gradle 9.5, AGP 9.3.1, iOS 15, UIScene, FlutterFire 4.x |
| #1375 Package upgrades | Kotlin Gradle Plugin 2.4.20, NDK 28.2 |
| #1376 Riverpod 3 | Riverpod 3, Freezed 4, build_runner 2.17 |
| #1377 Version changes | `material_ui` / `cupertino_ui`, RadioGroup, SnackBar, `scrollCacheExtent`, Matrix4 |
| #1378 go_router and lints | go_router 18, lint fixes |

Do the steps **in order**. Steps 1–4 are one-time per machine. Step 5 is for every open branch. Step 6 is how we write code from now on.

Every step has the same three parts:

- **Check:** a command that shows what you have now.
- **Expected:** what it should show.
- **If not:** the command to run. If the check already matches, skip to the next step.

:::tip[Seedhi baat]
Har step mein pehle check command chalao. Jo dikhna chahiye wahi dikhe to aage badho, warna "If not" wali command chalao. Aage se har command `fvm flutter …` / `fvm dart …` se chalegi. Purani branches ko master par rebase karke `build_runner` chalao. Generated files kabhi haath se merge mat karo.
:::

## Versions you need

| Tool | Version we built and tested with | Why |
|---|---|---|
| FVM | 4.x (we use 4.3.1) | Picks Flutter 3.50.0 for this repo from `.fvmrc` |
| Flutter | **3.50.0** | Pinned in `.fvmrc` |
| Xcode | **27.0** | Our iOS setup (UIScene) is built and tested with it. See [UIScene](./topics/uiscene.md) |
| CocoaPods | 1.17.0 | `Podfile` and `Podfile.lock` changed |
| JDK | 17 or newer (Android Studio's bundled 21 also works) | Gradle 9.5 / AGP 9.3.1 |
| Android SDK Platform | **android-36** | `compileSdk = 36` |
| Android NDK | **28.2.13676358** | Set in `android/app/build.gradle` |
| Gradle | 9.5.0 | Nothing to install, the Gradle wrapper downloads it |

## Step 1: FVM and Flutter 3.50.0

The repo now has a `.fvmrc` file that pins **Flutter 3.50.0**. FVM uses that version for this project only. Your global Flutter stays as it is.

### 1a. FVM

**Check**

```bash
fvm --version
```

**Expected:** `4.x.x`

**If not** (`command not found`):

```bash
brew tap leoafarias/fvm
brew install fvm
```

If it shows `3.x`, update it:

```bash
brew upgrade fvm
```

### 1b. Flutter 3.50.0 for this repo

First get the merged `master`:

```bash
cd grexa-app
git checkout master
git pull
cat .fvmrc
```

**Expected:** `.fvmrc` shows `"flutter": "3.50.0"`.

**Check**

```bash
fvm flutter --version
```

**Expected:** `Flutter 3.50.0 • channel stable`

**If not** (`not installed`, or another version):

```bash
fvm install
fvm use 3.50.0
```

`fvm install` with no version installs the one in `.fvmrc`. `fvm use` links it at `.fvm/flutter_sdk` (ignored by git). Run `git status` afterwards: if `.fvmrc` shows as changed, undo it with `git checkout .fvmrc`.

:::warning
From now on use **`fvm flutter …`** and **`fvm dart …`** for every command in this repo. Plain `flutter` runs your global version, which is probably 3.32.x, and will fail.
:::

More: [FVM](./topics/fvm.md)

## Step 2: iOS tools (Mac only)

### 2a. Xcode

**Check**

```bash
xcodebuild -version
```

**Expected:** `Xcode 27.0`

**If not:** update Xcode from the App Store, then:

```bash
sudo xcode-select -s /Applications/Xcode.app
sudo xcodebuild -runFirstLaunch
```

### 2b. CocoaPods

**Check**

```bash
pod --version
which pod
```

**Expected:** `1.17.0` (or newer)

**If not:** update it the same way you installed it. `which pod` tells you how:

```bash
# which pod shows /opt/homebrew/bin/pod  → installed with Homebrew
brew upgrade cocoapods

# which pod shows a Ruby / gem path      → installed with gem
sudo gem install cocoapods
```

## Step 3: Android tools

### 3a. JDK

**Check**

```bash
fvm flutter doctor -v | grep -i "java"
```

**Expected:** a Java version **17 or newer** (Android Studio's bundled JDK 21 is fine).

**If not:**

```bash
brew install openjdk@17
fvm flutter config --jdk-dir="$(brew --prefix openjdk@17)/libexec/openjdk.jdk/Contents/Home"
```

### 3b. Android SDK Platform 36 and NDK 28.2

Find your Android SDK folder:

```bash
fvm flutter doctor -v | grep "Android SDK at"
```

Use that path below as `ANDROID_SDK` (usually `~/Library/Android/sdk`):

```bash
export ANDROID_SDK=~/Library/Android/sdk
```

**Check**

```bash
ls $ANDROID_SDK/platforms
ls $ANDROID_SDK/ndk
```

**Expected:** `android-36` in the first list, `28.2.13676358` in the second.

**If not:**

```bash
$ANDROID_SDK/cmdline-tools/latest/bin/sdkmanager "platforms;android-36" "ndk;28.2.13676358"
```

If `sdkmanager` is missing: Android Studio → Settings → Languages & Frameworks → Android SDK → SDK Tools → tick **Android SDK Command-line Tools** (and **NDK (Side by side)** → 28.2.13676358 with "Show Package Details").

### 3c. Everything at once

**Check**

```bash
fvm flutter doctor
```

**Expected:** ✓ for Flutter, Android toolchain and Xcode. If Android licenses show ✗:

```bash
fvm flutter doctor --android-licenses
```

## Step 4: IDE and first build

### 4a. Point your IDE at the FVM Flutter

**Check (VS Code):** open any Dart file, the status bar shows the Flutter version. It must be `3.50.0`.

**If not:** add this to `.vscode/settings.json` (this file is not in git, so add it yourself), then run **Developer: Reload Window**:

```json title=".vscode/settings.json"
{
  "dart.flutterSdkPath": ".fvm/flutter_sdk"
}
```

**Android Studio:** Settings → Languages & Frameworks → Flutter → Flutter SDK path → `<your repo>/.fvm/flutter_sdk`.

### 4b. First build

Run these once after pulling the merged `master`:

```bash
fvm flutter clean
fvm flutter pub get
fvm dart run build_runner build
cd ios && pod install --repo-update && cd ..
```

| Command | Why |
|---|---|
| `fvm flutter clean` | Removes build output made with the old Flutter |
| `fvm flutter pub get` | Gets the new packages (Riverpod 3, Freezed 4, FlutterFire 4.x, go_router 18 …) |
| `fvm dart run build_runner build` | Makes your local `env_dev.g.dart` / `env_prod.g.dart` again (they are not in git). You still need your `.env.dev` and `.env.prod` files, same as before |
| `pod install --repo-update` | `Podfile` and `Podfile.lock` changed: iOS 15 minimum, Firebase iOS SDK 12, Swift Package Manager turned off |

:::note
`--delete-conflicting-outputs` is now the default in build_runner 2.17, so you do not need to type it.
:::

If `pod install` fails with **"Error in the HTTP2 framing layer"**, see [that fix](./agp9-r8-firebase.md#pod-update-error-in-the-http2-framing-layer).

**Check that it worked**

```bash
fvm flutter analyze
git status
```

**Expected:** `analyze` shows **0 errors** (infos are fine), and `git status` shows no changed files.

### 4c. Run and build

```bash
# Run (debug)
fvm flutter run --flavor dev -t lib/main_dev.dart

# Android release APK (dev and prod)
fvm flutter build apk --release --flavor dev -t lib/main_dev.dart
fvm flutter build apk --release --flavor prod -t lib/main_prod.dart

# iOS dev IPA for TestFlight (copy the dev Firebase file first)
cp ios/flavors/dev/GoogleService-Info.plist ios/Runner/GoogleService-Info.plist
cp ios/flavors/dev/firebase_app_id_file.json ios/firebase_app_id_file.json
fvm flutter build ipa --release --flavor dev -t lib/main_dev.dart
```

:::warning[Do not pass `--export-method ad-hoc` for a TestFlight upload]
The default export method (`app-store`) makes the two extensions (`NotificationService`, `ContentExtension`) carry the app's version and build number. With `ad-hoc`, they keep `1.0` / `1` from `project.pbxproj`, and App Store Connect sends **ITMS-90473: CFBundleVersion / CFBundleShortVersionString Mismatch** (build 2.52.4 (178) on 19 Dec 2026). Each upload also needs a build number that was not used before for that version: bump it in `pubspec.yaml` or pass `--build-number`.
:::

:::warning[Always test a release build before you ship]
AGP 9 turns on stricter R8 rules. A release APK once got stuck on the splash screen while debug builds worked fine, because debug builds skip R8. See [Step 18](./agp9-r8-firebase.md). Install a **release** APK on a phone before you call a change done.
:::

CI (`.github/workflows/`) is already on Flutter 3.50.0. Nothing to do there.

## Step 5: Update every open branch

Every branch created from the old `master` must be rebased onto the new one.

**Check**

```bash
git checkout <your-branch>
git fetch origin
git merge-base --is-ancestor origin/master HEAD && echo "up to date" || echo "needs rebase"
```

**Expected:** `up to date`

**If not** (`needs rebase`):

```bash
git rebase origin/master
```

### When a conflict comes

| Conflict in | Do this |
|---|---|
| `*.g.dart`, `*.freezed.dart` | **Do not merge by hand.** Take either side, finish the rebase, then run `fvm dart run build_runner build`. It makes the files again with the new generators |
| `app_localizations*.dart` (generated l10n) | Merge the `.arb` files, then run `fvm flutter gen-l10n` |
| `pubspec.lock` | Take `master`'s version, then run `fvm flutter pub get` |
| Normal Dart files | Merge by hand, then apply the rules in Step 6 to your new code |

To continue after fixing a conflict:

```bash
git add <files>
git rebase --continue
```

### After the rebase

```bash
fvm flutter pub get
fvm dart run build_runner build
fvm flutter analyze
```

**Expected:** `flutter analyze` shows **0 errors**. Most errors on an old branch come from the Step 6 rules (old imports, `valueOrNull`, `groupValue` on a Radio).

Then push. A rebase rewrites history, so use:

```bash
git push --force-with-lease
```

## Step 6: How we write code from now on

### 1. Import `material_ui` and `cupertino_ui`

Flutter 3.50 moved Material and Cupertino out of the SDK into their own packages. The old import still works but is deprecated.

**Before**

```dart
import 'package:flutter/material.dart';
import 'package:flutter/cupertino.dart';
```

**After**

```dart
import 'package:material_ui/material_ui.dart';
import 'package:cupertino_ui/cupertino_ui.dart';
```

The one file that keeps the old import on purpose is the color picker wrapper. More: [Flutter 3.50](./version-changes/flutter-3-50.md)

### 2. Radios go inside a `RadioGroup`

`groupValue` and `onChanged` on each `Radio` / `RadioListTile` are deprecated since Flutter 3.35.

**Before**

```dart
RadioListTile(
  value: AddCustomerMode.lead,
  groupValue: addCustomerMode,
  onChanged: (value) => setState(() => addCustomerMode = value!),
  title: Text(context.localized.lead),
)
```

**After**

```dart
RadioGroup<AddCustomerMode>(
  groupValue: addCustomerMode,
  onChanged: (value) => setState(() => addCustomerMode = value!),
  child: RadioListTile(
    value: AddCustomerMode.lead,
    title: Text(context.localized.lead),
  ),
)
```

One `RadioGroup` wraps all radios of the same group. A disabled radio uses `enabled: false`. More: [Flutter 3.35](./version-changes/flutter-3-35.md)

### 3. Show SnackBars only through `SnackbarMessage.show`

Since Flutter 3.38, a SnackBar with an action button **stays on screen** until the user closes it. Our helper `SnackbarMessage.show` (`lib/src/utils/snackbar_message.dart`) passes `persist: false`, so it still hides by itself. Do not call `ScaffoldMessenger.of(context).showSnackBar(...)` directly. More: [Flutter 3.38](./version-changes/flutter-3-38.md)

### 4. Riverpod 3 rules

| Rule | Why |
|---|---|
| After every `await` in a notifier or provider, check `if (!ref.mounted) return;` before using `ref` or `state` | Riverpod 3 **throws** when a disposed `ref` is used. This caused real crashes during the upgrade. See [Riverpod 3](./riverpod-3.md#part-b-crash-1-ref-used-after-its-provider-was-disposed) |
| Do not add `dependencies:` to `@Riverpod(...)` unless the provider is overridden in a nested `ProviderScope` | In Riverpod 3 that makes it a *scoped* provider, and every provider that reads it must list it too, or the app throws at runtime |
| Use `.value`, not `.valueOrNull` | `valueOrNull` was removed. `.value` now does what `valueOrNull` did |
| `StateProvider` needs `import 'package:flutter_riverpod/legacy.dart';` | It moved to the legacy import |
| Provider names stay the same (`currentUserNotifierProvider`, …) | Kept by `build.yaml` (`provider_name_strip_pattern: ""`). Do not rename |
| Failed providers are **not** retried automatically | Riverpod 3 retries by default; we turned it off in `app_restart_widget.dart`, so the app behaves as before |
| A widget that is not visible (hidden tab) stops getting provider updates until it is shown again | Riverpod 3 behaviour, cannot be turned off |

**Before**

```dart
Future<void> load() async {
  final data = await repository.fetch();
  state = data;
}
```

**After**

```dart
Future<void> load() async {
  final data = await repository.fetch();
  if (!ref.mounted) return;
  state = data;
}
```

### 5. Smaller API changes

| Old | New | Since |
|---|---|---|
| `cacheExtent: 500` | `scrollCacheExtent: ScrollCacheExtent.pixels(500)` | Flutter 3.44 |
| `Matrix4..translate(x, y)` | `..translateByDouble(x, y, 0, 1)` | Flutter 3.50 |
| `Matrix4..scale(x, y)` | `..scaleByDouble(x, y, x, 1)` | Flutter 3.50 |

### 6. go_router: keep `observers: const []` on the Customers and Bookings shells

In `lib/src/routing/app_router.dart`, the Customers and Bookings shell routes have `observers: const []`. **Do not remove it.** Without it, Customer → Booking → Customer crashes with an `observer.navigator == null` assertion on go_router 18. Any other shell route that can be pushed twice needs the same. More: [go_router 18](./go-router-and-lints.md)

### 7. Lints: `riverpod_lint` now runs inside `flutter analyze`

`custom_lint` was removed. `riverpod_lint` 3 is now an analyzer plugin (`plugins:` in `analysis_options.yaml`), so its hints show up in `fvm flutter analyze` and in your IDE. You no longer run `dart run custom_lint`.

### 8. Do not format whole files

The Dart SDK constraint is now `>=3.8.0`, so `dart format` uses the new "tall" style. Formatting a whole file changes many unrelated lines, and on all of `lib/` it would change 1088 of 2267 files.

- Turn off **format on save** in this repo until the team decides.
- Format only the lines you changed.

## Checklist

- [ ] `fvm --version` shows 4.x
- [ ] `fvm flutter --version` shows 3.50.0
- [ ] `xcodebuild -version` shows Xcode 27.0, `pod --version` shows 1.17.0 or newer
- [ ] Java 17+, Android SDK Platform `android-36`, NDK `28.2.13676358` installed
- [ ] `fvm flutter doctor` has no ✗
- [ ] IDE uses `.fvm/flutter_sdk`
- [ ] `fvm flutter pub get`, `fvm dart run build_runner build`, `pod install --repo-update` done
- [ ] Every open branch rebased on the new `master`, `fvm flutter analyze` shows 0 errors
- [ ] New code uses `material_ui` imports, `RadioGroup`, `SnackbarMessage.show`, `ref.mounted` after `await`
- [ ] Release build tested on a phone before shipping

**Status:** ✅ Written for after the merge of #1373, #1375, #1376, #1377, #1378
