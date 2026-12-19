---
sidebar_position: 3
title: Flutter 3.38
description: SnackBars with a button stopped closing by themselves, Android screens animate differently, and iOS moved to UIScene (already done).
---

# Flutter 3.38

Flutter 3.38 has 6 official breaking changes. 4 touch Grexa: one needs a code change in this PR, one was already done in the main upgrade, two need nothing.

## At a glance

| Change | Affects Grexa? | What we do |
|---|---|---|
| [SnackBar with action no longer auto-dismisses](#snackbar-with-action-no-longer-auto-dismisses) | **Yes** | ✅ Commit 3 (`6511f68ad`): `persist: false` in our SnackBar helper |
| [UISceneDelegate adoption](#uiscenedelegate-adoption) | **Yes** | ✅ Done in the main upgrade (Steps 14–16) |
| [Default Android page transition changed](#default-android-page-transition-changed) | **Yes** | ➖ Keep the new animation |
| [Overlay lookup and `OverlayPortal` changes](#overlay-lookup-and-overlayportal-changes) | **Yes** (`Overlay.of`) | ➖ Nothing needed: we have no `LookupBoundary` |
| `CupertinoDynamicColor` wide gamut | No | ➖ We don't use `CupertinoDynamicColor` |
| Deprecate `SemanticsProperties.focusable` | No | ➖ We don't set `focusable` |

## SnackBar with action no longer auto-dismisses

**Affects Grexa**

**In one line:** A SnackBar is the small message bar at the bottom of the screen. If it has a button (an `action`), it now stays on screen until the user taps or swipes it away.

**Before:** A SnackBar with a `SnackBarAction` hid itself after its `duration`, like any other SnackBar.

**After:** It stays until dismissed. A new `persist` setting decides:

| `persist` | Meaning |
|---|---|
| not set (default) | Stays on screen if it has a button |
| `true` | Always stays |
| `false` | Hides after `duration`, even with a button (the old behaviour) |

**What it means for Grexa:** Every SnackBar in Grexa goes through one helper, `SnackbarMessage.show` in `lib/src/utils/snackbar_message.dart`. Two messages pass a button:

| Message | Button | Where |
|---|---|---|
| "File Downloaded successfully" | Open File | `common/file_handler/file_handler_utils.dart` |
| Pending media upload | View status | `features/gbp/presentation/gbp_controller.dart` |

Without a fix, both would stay on screen until the user swiped them away. Adding `persist: false` in the helper brings back the old behaviour for every SnackBar. Messages that use `disableAutoDismissDuration` keep their 365-day duration, so they still stay, as before.

**Example from Grexa:**

**Before (Flutter 3.32)**

```dart title="lib/src/utils/snackbar_message.dart"
      duration: disableAutoDismissDuration
          ? const Duration(days: 365)
          : Duration(seconds: duration),
      action: action,
      dismissDirection: isDismissible ? DismissDirection.horizontal : null,
```

**After (Flutter 3.50)**

```dart title="lib/src/utils/snackbar_message.dart"
      duration: disableAutoDismissDuration
          ? const Duration(days: 365)
          : Duration(seconds: duration),
      action: action,
      persist: false,
      dismissDirection: isDismissible ? DismissDirection.horizontal : null,
```

:::tip[Seedhi baat]
Button wala SnackBar ab apne aap nahi hatta. Humne ek hi shared helper mein `persist: false` daal diya, isliye Grexa ke sab messages pehle jaise apne time pe hat jaayenge.
:::

**Checked:** `SnackbarMessage.show` is the only place in `lib/` that builds a `SnackBar`, so this one line covers every message.

**Status:** ✅ Done in commit `6511f68ad` — *Chore -> Flutter 3.38: keep SnackBar with action auto-dismissing*

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/snackbar-with-action-behavior-update)

## UISceneDelegate adoption

**Affects Grexa**

**In one line:** On iOS, the app window now belongs to a "scene delegate" instead of the app delegate. Apps built with Xcode 27 that do not switch do not open.

**Before:** One `AppDelegate` did everything, including owning the window and registering plugins in `didFinishLaunchingWithOptions`.

**After:** A `SceneDelegate` owns the window, plugins are registered in `didInitializeImplicitFlutterEngine`, and `Info.plist` names the scene delegate.

**What it means for Grexa:** Our `AppDelegate` is customised (WebEngage, downloads, notifications), so Flutter could not migrate it automatically. It was done by hand in the main upgrade, and `flutter_contacts` was raised to 2.6.4 because 1.x crashed at start-up with UIScene.

:::tip[Seedhi baat]
iOS ka naya start-up system pehle hi upgrade mein laga diya tha. Is PR mein kuch nahi.
:::

**Status:** ✅ Done, see [Upgrade steps](../steps.md) Steps 14–16 and [UIScene](../topics/uiscene.md)

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/uiscenedelegate)

## Default Android page transition changed

**Affects Grexa**

**In one line:** A page transition is the animation when a new screen opens. On Android the default changed from "zoom" (300 ms) to "predictive back" (fade forward, 450 ms).

**Before:** `ZoomPageTransitionsBuilder`: the new screen zooms in.

**After:** `PredictiveBackPageTransitionsBuilder`: matches Android's back-swipe preview (Android 14+), and fades forward when opening.

**What it means for Grexa:** We don't set `pageTransitionsTheme`, so Android screens now open with the new animation. Nothing breaks; it looks slightly different and a bit slower. We keep it because it matches how Android's own back gesture shows the previous screen. If product wants the old look, it is one setting in the theme:

```dart
pageTransitionsTheme: const PageTransitionsTheme(
  builders: {TargetPlatform.android: ZoomPageTransitionsBuilder()},
),
```

:::tip[Seedhi baat]
Android pe nayi screen khulne ka animation thoda alag dikhega. Humne naya hi rakha, kyunki Android ka back gesture isi se match karta hai.
:::

**Status:** ➖ Nothing to do (check the look once on Android)

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/default-android-page-transition)

## Overlay lookup and OverlayPortal changes

**Affects Grexa**

**In one line:** An overlay is a layer that floats above the screen (dropdowns, autocomplete lists). `Overlay.of(context)` finds that layer; it now stops at a `LookupBoundary` (a "fence" in the widget tree).

**Before:** `Overlay.of` searched past any `LookupBoundary`.

**After:** It stops at one. `OverlayPortal.targetsRootOverlay` is also deprecated.

**What it means for Grexa:** `Overlay.of` is used in `app_time_dropdown_picker_widget.dart` and `google_places_autocomplete_widget.dart`. Our code has no `LookupBoundary` and no `targetsRootOverlay`, so they find the same layer as before.

:::tip[Seedhi baat]
Grexa mein `LookupBoundary` hai hi nahi, isliye time picker aur address autocomplete pehle jaise khulenge.
:::

**Status:** ➖ Nothing to do

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/deprecate-overlay-portal-targets-root)
