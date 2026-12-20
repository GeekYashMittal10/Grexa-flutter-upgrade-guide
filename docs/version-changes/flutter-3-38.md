---
sidebar_position: 3
title: Flutter 3.38
description: SnackBars with a button stopped closing by themselves, Android screens animate differently, and iOS moved to UIScene.
---

# Flutter 3.38

One change needs code in Grexa (SnackBar). UIScene is handled in the [Upgrade guide](../steps.md) (Steps 14–16). Two more touch Grexa but need nothing.

## At a glance

| Change | Affects Grexa? | What we did |
|---|---|---|
| [SnackBar with action no longer auto-dismisses](#snackbar-with-action-no-longer-auto-dismisses) | Yes | Added `persist: false` in our SnackBar helper |
| [UISceneDelegate adoption](#uiscenedelegate-adoption) | Yes | Migrated by hand, see [Upgrade guide](../steps.md) Steps 14–16 |
| [Default Android page transition changed](#default-android-page-transition-changed) | Yes | Kept the new animation |
| [Overlay lookup and `OverlayPortal` changes](#overlay-lookup-and-overlayportal-changes) | Yes (`Overlay.of`) | Nothing: we have no `LookupBoundary` |
| Everything else in 3.38 | No | Nothing, see [Not used by Grexa](#not-used-by-grexa) |

## SnackBar with action no longer auto-dismisses

**What changed:** a SnackBar is the small message bar at the bottom of the screen. Before, a SnackBar with a button (`SnackBarAction`) hid itself after its `duration`, like any other SnackBar. Now, if it has a button, it stays on screen until the user taps or swipes it away. A new `persist` setting decides:

| `persist` | Meaning |
|---|---|
| not set (default) | Stays on screen if it has a button |
| `true` | Always stays |
| `false` | Hides after `duration`, even with a button (the old behaviour) |

**What it means for Grexa:** every SnackBar in Grexa goes through one helper, `SnackbarMessage.show` in `lib/src/utils/snackbar_message.dart`. It is the only place in `lib/` that builds a `SnackBar`. Two messages pass a button:

| Message | Button | Where |
|---|---|---|
| "File Downloaded successfully" | Open File | `common/file_handler/file_handler_utils.dart` |
| Pending media upload | View status | `features/gbp/presentation/gbp_controller.dart` |

Without a fix, both would stay on screen until the user swiped them away.

**What we did and why:** added `persist: false` in the helper. One line brings back the old behaviour for every SnackBar. Messages that use `disableAutoDismissDuration` keep their 365-day duration, so they still stay, as before.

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

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/snackbar-with-action-behavior-update)

## UISceneDelegate adoption

**What changed:** on iOS, the app window now belongs to a **scene delegate** instead of the app delegate. Before, one `AppDelegate` did everything, including owning the window and registering plugins in `didFinishLaunchingWithOptions`. Now a `SceneDelegate` owns the window, plugins are registered in `didInitializeImplicitFlutterEngine`, and `Info.plist` names the scene delegate. Apps built with Xcode 27 that do not switch do not open.

**What it means for Grexa:** our `AppDelegate` is customised (WebEngage, downloads, notifications), so Flutter could not migrate it automatically.

**What we did and why:** migrated it by hand, and raised `flutter_contacts` to 2.6.4 because 1.x crashed at start-up with UIScene. Full steps in the [Upgrade guide](../steps.md) (Steps 14–16) and [UIScene](../topics/uiscene.md).

:::tip[Seedhi baat]
iOS ka naya start-up system hai. Hamara AppDelegate custom hai, isliye haath se migrate kiya.
:::

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/uiscenedelegate)

## Default Android page transition changed

**What changed:** a page transition is the animation when a new screen opens. On Android the default changed from "zoom" (`ZoomPageTransitionsBuilder`, 300 ms, the new screen zooms in) to "predictive back" (`PredictiveBackPageTransitionsBuilder`, 450 ms, fades forward when opening and matches Android's back-swipe preview on Android 14+).

**What it means for Grexa:** we don't set `pageTransitionsTheme`, so Android screens now open with the new animation. Nothing breaks; it looks slightly different and a bit slower.

**What we did and why:** kept the new animation, because it matches how Android's own back gesture shows the previous screen. The old look is one setting in the theme, if ever needed:

```dart
pageTransitionsTheme: const PageTransitionsTheme(
  builders: {TargetPlatform.android: ZoomPageTransitionsBuilder()},
),
```

:::tip[Seedhi baat]
Android pe nayi screen khulne ka animation thoda alag dikhega. Humne naya hi rakha, kyunki Android ka back gesture isi se match karta hai.
:::

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/default-android-page-transition)

## Overlay lookup and OverlayPortal changes

**What changed:** an overlay is a layer that floats above the screen (dropdowns, autocomplete lists). `Overlay.of(context)` finds that layer. Before, it searched past any `LookupBoundary` (a "fence" in the widget tree). Now it stops at one. `OverlayPortal.targetsRootOverlay` is also deprecated.

**What it means for Grexa:** `Overlay.of` is used in `app_time_dropdown_picker_widget.dart` and `google_places_autocomplete_widget.dart`.

**What we did and why:** nothing. Our code has no `LookupBoundary` and no `targetsRootOverlay`, so they find the same layer as before.

:::tip[Seedhi baat]
Grexa mein `LookupBoundary` hai hi nahi, isliye time picker aur address autocomplete pehle jaise khulenge.
:::

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/deprecate-overlay-portal-targets-root)

## Not used by Grexa

| Change | Why nothing to do |
|---|---|
| `CupertinoDynamicColor` wide gamut | We don't use `CupertinoDynamicColor` |
| Deprecate `SemanticsProperties.focusable` | We don't set `focusable` |
