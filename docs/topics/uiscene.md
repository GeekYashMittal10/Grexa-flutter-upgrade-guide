---
sidebar_position: 13
title: UIScene
description: What the UIScene lifecycle is, why iOS 27 requires it, and why the Grexa app needs a manual migration.
---

# UIScene (iOS app lifecycle)

**In one line:** UIScene is Apple's newer way for an iOS app to start and manage its window. From iOS 27, an app built with Xcode 27 that does not use it does not launch.

## Old way vs new way

| | Old: `AppDelegate` only | New: `AppDelegate` + `SceneDelegate` |
|---|---|---|
| App start-up, push notifications, deep links | `AppDelegate` | `AppDelegate` (app-wide events) |
| The window (what is on screen), foreground/background | `AppDelegate` | `SceneDelegate` (per window, "scene") |
| Declared in `Info.plist` | nothing | `UIApplicationSceneManifest` |

Apple added scenes so one app can have several windows (iPad, external screens). Now every UIKit app must use them.

## Why it is a problem only now

Flutter's breaking-change page: *"Beginning with Xcode 27 (iOS 27 SDK), Apple mandates the UIScene lifecycle for UIKit apps. Flutter apps built with Xcode 27 that do not adopt UIScene fail to launch on startup."*

| | Build | Launch on iOS 27 |
|---|---|---|
| Grexa without UIScene, built with Xcode 27 | ✅ passes, only a warning | ❌ fails |

That is why `build ios` and `build ipa` passed but `run` on the iOS 27 simulator failed with *"Your iOS app has not been migrated to the UIScene lifecycle. UIScene lifecycle is required on iOS 27 and later."*

## Why Flutter did not migrate Grexa by itself

Since Flutter 3.41, Flutter migrates the project automatically **only if `AppDelegate` is unmodified**. Grexa's `ios/Runner/AppDelegate.swift` has custom code (WebEngage start-up, notification delegate), so the migration must be done by hand, following Flutter's guide for a custom `AppDelegate`.

## What to test after the migration

The app start-up path changes, so these must be checked on a real iOS device:

- App opens from a cold start and from the background
- Push notifications (WebEngage, Firebase) arrive, and tapping one opens the right screen
- Deep links / universal links open the right screen
- File downloads (`flutter_downloader`) still report progress

## How to explain it to someone

> Apple changed how iPhone apps start. From iOS 27, an app built with the newest Xcode must use the new "scene" setup or it will not open. Flutter updates simple apps automatically, but ours has custom start-up code for notifications, so we have to update it by hand and then re-test notifications and links.

:::tip[Seedhi baat]
iOS 27 par Xcode 27 se bani app bina UIScene ke khulti hi nahi. Build pass hota hai, sirf launch fail hota hai. Hamara AppDelegate custom hai, isliye Flutter ne khud migrate nahi kiya, haath se karna padega.
:::

## Official links

- Flutter: UIScene breaking change and migration guide: https://docs.flutter.dev/release/breaking-changes/uiscenedelegate
- Apple: Specifying the scenes your app supports: https://developer.apple.com/documentation/uikit/specifying-the-scenes-your-app-supports
