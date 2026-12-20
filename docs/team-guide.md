---
sidebar_position: 0.5
title: "Team guide"
description: Tools a Grexa developer must update for Flutter 3.50.
---

# Team guide

:::tip[Seedhi baat]
Flutter 3.50.0 FVM khud install karega. Xcode, CocoaPods, JDK, Android SDK aur NDK tumhe khud update karne honge.
:::

## 1. Flutter 3.50.0 with FVM

```bash
brew install fvm        # or: brew upgrade fvm
fvm install             # installs Flutter 3.50.0 from .fvmrc
fvm use 3.50.0
```

:::warning
Always use **`fvm flutter`** and **`fvm dart`** in this repo. Plain `flutter` runs your old global version and fails.
:::

## 2. Update these yourself

FVM does not install these. Update them before you build.

| Tool | Version | How to update |
|---|---|---|
| Xcode | 27.0 | App Store |
| CocoaPods | 1.17.0 or newer | `brew upgrade cocoapods` (or `sudo gem install cocoapods`) |
| JDK | 17 or newer | Android Studio's bundled JDK 21 works |
| Android SDK Platform | android-36 | Android Studio → SDK Manager → SDK Platforms |
| Android NDK | 28.2.13676358 | Android Studio → SDK Manager → SDK Tools → NDK (Side by side) |

Then check:

```bash
fvm flutter doctor      # fix anything with ✗
```

## 3. Point your IDE at FVM

**VS Code:** add this to `.vscode/settings.json`, then reload the window:

```json
{
  "dart.flutterSdkPath": ".fvm/flutter_sdk"
}
```

**Android Studio:** Settings → Languages & Frameworks → Flutter → SDK path → `<repo>/.fvm/flutter_sdk`

## 4. Build

```bash
fvm flutter clean
fvm flutter pub get
fvm dart run build_runner build
bash scripts/set-flavor.sh dev     # copies the dev Firebase files, see Step 12
cd ios && pod install --repo-update && cd ..
fvm flutter run --flavor dev -t lib/main_dev.dart
```
