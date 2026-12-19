---
sidebar_position: 11
title: iOS minimum version
description: What the iOS deployment target is and why Flutter 3.50 moves the Grexa app from iOS 13 to iOS 15.
---

# iOS minimum version (deployment target)

**In one line:** the deployment target is the oldest iOS version the app can be installed on. It is the iOS version of Android's [minSdk](./android-min-sdk.md).

## Where it is set

The same number is written in several places, and they must agree:

| File | Setting |
|---|---|
| `ios/Podfile` | `platform :ios, '13.0'`: the oldest iOS the pods are built for |
| `ios/Runner.xcodeproj/project.pbxproj` | `IPHONEOS_DEPLOYMENT_TARGET`: once per target (app, `NotificationService`, `ContentExtension`) and per build configuration (Debug/Release/Profile × dev/prod) |
| `ios/Flutter/AppFrameworkInfo.plist` | `MinimumOSVersion` for the Flutter part of the app |

In Grexa on `master` these said 12.0 or 13.0 (36 entries in `project.pbxproj`: 27 × 13.0, 9 × 12.0).

## Why Flutter 3.50 needs iOS 15

Flutter's engine (`Flutter.framework`, the part that draws every screen) is itself built for iOS 15. Its own `Info.plist` in Flutter 3.50.0 says:

```xml
<key>MinimumOSVersion</key>
<string>15.0</string>
```

An app cannot support an older iOS than the engine it contains. So Flutter 3.50 has a migration (`ios_deployment_target_migration.dart`) that runs before every iOS build, replaces any 12.0/13.0 with 15.0 in `Podfile` and `project.pbxproj`, removes `MinimumOSVersion` from `AppFrameworkInfo.plist`, and prints:

```text
Updating minimum iOS deployment target to 15.0.
```

## What it means for users

| iOS version | After the upgrade |
|---|---|
| iOS 15 and newer | No difference |
| iOS 13, iOS 14 | Cannot install or update to the new version; they keep the version they have |

## How to explain it to someone

> The new Flutter only runs on iOS 15 or newer, so the app now needs iOS 15. Flutter updated the settings by itself. People on iOS 13 or 14 keep their current version but will not get updates.

:::tip[Seedhi baat]
Flutter 3.50 ka engine khud iOS 15 maangta hai, isliye app ab iOS 15+ par hi install hogi. Flutter ne Podfile, project.pbxproj aur AppFrameworkInfo.plist khud badal diye. iOS 13/14 wale users ko naya update nahi milega.
:::

## Official links

- Flutter supported platforms: https://docs.flutter.dev/reference/supported-platforms
- Apple: deployment target (`IPHONEOS_DEPLOYMENT_TARGET`): https://developer.apple.com/documentation/xcode/build-settings-reference#iOS-Deployment-Target
