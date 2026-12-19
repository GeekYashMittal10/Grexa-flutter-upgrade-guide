---
sidebar_position: 12
title: CocoaPods and Swift Package Manager
description: The two ways iOS plugins are added to the app, why Flutter 3.50 switched to Swift Package Manager by default, and why WebEngage ended up twice.
---

# CocoaPods and Swift Package Manager

**In one line:** CocoaPods and Swift Package Manager (SPM) are two tools that download iOS libraries and add them to the app. Flutter 3.50 uses SPM by default; before, it used CocoaPods.

## The two tools

| | CocoaPods | Swift Package Manager |
|---|---|---|
| What it is | Older, third-party iOS dependency tool | Apple's own dependency tool, built into Xcode |
| Config file | `ios/Podfile` | `Package.swift` inside each plugin |
| Lock file | `ios/Podfile.lock` | `Package.resolved` (in `…/swiftpm/`) |
| How a Flutter plugin uses it | `<plugin>.podspec` | `Package.swift` |

Many plugins ship both files, so they work either way.

## What changed in Flutter 3.50

| | Flutter 3.32.8 (`master`) | Flutter 3.50.0 (branch) |
|---|---|---|
| SPM on stable | available, **off** | **on by default** (`enabledByDefault: true`) |
| Plugins with `Package.swift` | added through CocoaPods | added through SPM |
| Plugins without `Package.swift` | CocoaPods | still CocoaPods |

So the app now uses **both** tools at once. On the first iOS build Flutter adds a `FlutterGeneratedPluginSwiftPackage` to the Xcode project and a "Prepare Flutter Framework" step to the scheme.

## Why WebEngage appeared twice

`AppDelegate.swift` uses WebEngage directly, so our `Podfile` adds it to the app:

```ruby title="ios/Podfile"
pod 'WebEngage/Core'
pod 'WebEngage/Location'
```

The plugin `webengage_flutter_ios` also needs the WebEngage SDK:

| | `master` (CocoaPods only) | Branch (SPM on) |
|---|---|---|
| Plugin gets WebEngage from | CocoaPods pod `WebEngage/Core` | SPM package `webengage-ios-sdk` |
| App gets WebEngage from | CocoaPods pod `WebEngage/Core` | CocoaPods pod `WebEngage/Core` |
| Result | one shared pod ✅ | two `WebEngage.framework` ❌ |

Xcode refuses to copy two files to the same path: `Multiple commands produce …/WebEngage.framework`.

## Turning SPM off for one project

Flutter supports this in `pubspec.yaml`:

```yaml title="pubspec.yaml"
flutter:
  config:
    enable-swift-package-manager: false
```

Then everything goes back to CocoaPods, as on `master`. This only affects this project, not other Flutter projects on the machine.

## Later

Flutter prints: *"The following plugins do not support Swift Package Manager … This will become an error in a future version of Flutter."* 15 of our plugins are on that list. Moving to SPM fully (including WebEngage) is a separate task with its own testing.

## How to explain it to someone

> iOS libraries can be added by two different tools. The new Flutter switched to Apple's tool by default, while our project still adds WebEngage with the old tool, so WebEngage got added twice and the build stopped. We told Flutter to keep using the old tool for this project, so iOS is set up exactly as before.

:::tip[Seedhi baat]
Flutter 3.50 ne SPM default on kar diya. WebEngage ek baar SPM se aur ek baar Podfile se aaya, isliye do copies ho gayi. `pubspec.yaml` mein SPM off kiya, to sab pehle jaisa CocoaPods se aayega.
:::

## Official links

- Flutter: Swift Package Manager for app developers: https://docs.flutter.dev/packages-and-plugins/swift-package-manager/for-app-developers
- CocoaPods: https://guides.cocoapods.org/using/using-cocoapods.html
- Apple: Swift Package Manager: https://www.swift.org/documentation/package-manager/
