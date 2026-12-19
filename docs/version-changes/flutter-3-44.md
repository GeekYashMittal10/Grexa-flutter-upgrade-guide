---
sidebar_position: 5
title: Flutter 3.44
description: cacheExtent becomes scrollCacheExtent, ListTile complains inside coloured boxes, and built-in Kotlin is coming.
---

# Flutter 3.44

Flutter 3.44 has 9 official breaking changes. 3 touch Grexa: one is changed in this PR (`cacheExtent`), two wait (ListTile needs a design decision, built-in Kotlin needs plugin updates).

## At a glance

| Change | Affects Grexa? | What we do |
|---|---|---|
| [Deprecated `cacheExtent` and `cacheExtentStyle`](#cacheextent-becomes-scrollcacheextent) | **Yes** | ✅ Commit 4 (`922dc9831`): 6 places use `scrollCacheExtent` |
| [ListTile reports an error in debug inside a coloured widget](#listtile-inside-a-coloured-box) | **Yes** | ⏭️ Later: the fix makes tap ripples visible, needs design OK |
| [Migrating Android projects to built-in Kotlin](#built-in-kotlin) | **Yes** | ⏭️ Later: 19 plugins must update first |
| [`IconData` class marked as `final`](#icondata-is-now-final) | No | ➖ Our `AppIconData` uses our own `IconData` class |
| Android 17 ignores orientation limits on large screens | Not yet | ➖ Only for apps targeting Android 17 (we target 36), and we never lock orientation |
| Changing `RawMenuAnchor` close order | No | ➖ We don't use `RawMenuAnchor` / `MenuAnchor` |
| Deprecate `onReorder` | No | ➖ We have no drag-to-reorder lists |
| Deprecate `TextInputConnection.setStyle` | No | ➖ We don't write custom text inputs |
| Page transition builders moved | No | ➖ We don't use `CupertinoPageTransitionsBuilder` |

## cacheExtent becomes scrollCacheExtent

**Affects Grexa**

**In one line:** A scrolling list only builds the items you can see, plus a margin just outside the screen so scrolling is smooth. That margin was `cacheExtent: 500` (pixels); it is now `scrollCacheExtent: ScrollCacheExtent.pixels(500)`.

**Before:** `cacheExtent` (a number) plus `cacheExtentStyle` (pixels or "screens").

**After:** One setting, `scrollCacheExtent`, that says both: `ScrollCacheExtent.pixels(500)` or `ScrollCacheExtent.viewport(0.5)`. The old names still work but are deprecated.

**What it means for Grexa:** the analyzer reports 6 places:

| File | Margin |
|---|---|
| `features/gbp/presentation/post_screen.dart` | 300 |
| `features/gbp/presentation/overview_screen.dart` | 500 |
| `features/gbp/presentation/media_screen.dart` | 500 |
| `common/widgets/infinite_scroll_builder.dart` (3 lists) | `widget.cacheExtent` (100 by default) |

The leads lists pass `cacheExtent: 500` to **our own** `InfiniteScrollBuilder` widget. That is our parameter, not Flutter's, so it keeps its name; only the place where `InfiniteScrollBuilder` passes it on to Flutter changes. Its fourth list, `MasonryGridView` (package `flutter_staggered_grid_view`), is not deprecated, so it stays as it is.

**Why it is exactly the same:** Flutter itself turns the old value into the new one: `scroll_view.dart` line 489 does `ScrollCacheExtent.pixels(cacheExtent!)` when only `cacheExtent` is given.

**Example from Grexa:**

**Before**

```dart title="lib/src/features/gbp/presentation/post_screen.dart"
child: CustomScrollView(
  controller: scrollController,
  cacheExtent: 300.0,
  slivers: [
```

**After**

```dart title="lib/src/features/gbp/presentation/post_screen.dart"
child: CustomScrollView(
  controller: scrollController,
  scrollCacheExtent: const ScrollCacheExtent.pixels(300.0),
  slivers: [
```

:::tip[Seedhi baat]
List screen ke bahar kitna pehle se bana ke rakhe, uska naam badla. Number wahi hai, to scrolling waisi hi rahegi.
:::

**Result:** `fvm flutter analyze` 0 errors; the 6 `cacheExtent` notes are gone.

**Status:** ✅ Done in commit `922dc9831` — *Chore -> Flutter 3.44: cacheExtent to scrollCacheExtent*

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/scroll-cache-extent)

## ListTile inside a coloured box

**Affects Grexa**

**In one line:** When you tap a `ListTile`, Flutter draws a ripple ("ink"). The ink is drawn on the nearest `Material` widget **behind** the tile. If a coloured box sits between the tile and that `Material`, the colour covers the ink and the user never sees the ripple. Flutter now shows an error for this in **debug** builds.

**Before:** No warning. The ripple was silently hidden.

**After:** In debug builds, an error names the `ListTile` and the coloured widget. Release builds are not affected.

**What Flutter checks:** going up from the tile to the first `Material`, is there a `ColoredBox`, or a `Container` / `DecoratedBox` with a non-transparent `color`? (`RadioListTile`, `CheckboxListTile` and `SwitchListTile` contain a `ListTile`, so they count too. Source: `material_ui` `list_tile.dart`, `_findIntermediateWidget`.)

**What it means for Grexa:** we checked all 31 list tiles.

| Where | Why it triggers |
|---|---|
| **Every list tile inside a bottom sheet** (language, API URL, posts/media per week, tax type, lead status, …) | Our shared sheet `lib/src/common/widgets/app_bottomsheet.dart` (`_BottomSheetContent`) wraps all sheet content in a `Container` with `BoxDecoration(color: surfaceContainer)` |
| `add_customer_widget.dart` (4 radios) | `Container` with `surfaceContainer` colour around the form |
| `product_details_widget.dart` (1 checkbox) | `Container` with `surfaceContainer` colour |
| `membership_item_card.dart` (1 radio) | `Container` with `surfaceContainerHigh` colour |

**Effect today:**

- **Users (release build): nothing.** The check is inside an `assert`, which only runs in debug builds.
- **Developers (debug build):** the error is sent through `FlutterError.reportError`. Our handler in `main.dart` (`registerErrorHandlers`) passes every such error to Crashlytics as a fatal error, so opening one of these sheets in debug adds a report to the dev Crashlytics.

**The fix** (from Flutter's page): put a see-through `Material` right around the tile, so the ink is drawn above the colour:

**Before**

```dart title="lib/src/features/org_item_selector/presentation/membership_item_card.dart"
return Container(
  decoration: BoxDecoration(
    color: context.appTheme.colorScheme.surfaceContainerHigh,
    …
  ),
  child: Column(… RadioListTile(…) …),
);
```

**After**

```dart title="lib/src/features/org_item_selector/presentation/membership_item_card.dart"
return Container(
  decoration: BoxDecoration(
    color: context.appTheme.colorScheme.surfaceContainerHigh,
    …
  ),
  child: Material(
    type: MaterialType.transparency,
    child: Column(… RadioListTile(…) …),
  ),
);
```

**Why we did not do it in this PR:** this fix is not "same behaviour". The tap ripple, hidden behind the colour until now, would become visible. In the shared sheet that one line would change every sheet in the app (including other tappable rows), and `AGENTS.md` asks for design sign-off on shared widget changes. This PR only keeps behaviour the same, so the ListTile fix is a separate task once design agrees.

:::tip[Seedhi baat]
Tap pe jo halka "ripple" aata hai wo coloured box ke peeche chhup jaata tha. Flutter ab debug mein iska error deta hai, users ko kuch nahi dikhta. Fix karne se ripple dikhne lagega, yaani look badlega, isliye design se pooch ke alag PR mein karenge.
:::

**Status:** ⏭️ Later: needs a design decision (ripple visible or not), then one line in `app_bottomsheet.dart` plus the 3 files

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/list-tile-color-warning)

## Built-in Kotlin

**Affects Grexa**

**In one line:** Android's build tool (AGP 9) now understands Kotlin by itself ("built-in Kotlin"). Apps and plugins should stop adding the separate Kotlin Gradle Plugin (KGP).

**What it means for Grexa:** our app and 19 plugins still add KGP, so every Android build warns *"Future versions of Flutter will fail to build…"*. We already raised Kotlin to 2.4.20 ([Kotlin and NDK](../package-upgrades.md)). Turning on `android.builtInKotlin=true` needs those 19 plugins to publish updated versions first.

:::tip[Seedhi baat]
Android ka build tool ab Kotlin khud sambhalta hai. Hamare 19 plugins abhi purane tareeke pe hain, unke update aane ke baad alag PR mein karenge.
:::

**Status:** ⏭️ Later, separate PR

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/migrate-to-built-in-kotlin)

## IconData is now final

**Does not affect Grexa**

**In one line:** Flutter's `IconData` class can no longer be extended or implemented by app code.

**What it means for Grexa:** `lib/src/common/widgets/app_icons.dart` has `enum AppIconData implements IconData`, but that `IconData` is **our own** abstract class defined in the same file (with `svgAsset`, `heroIcon`, `path`), not Flutter's. So nothing breaks: `fvm flutter analyze` has 0 errors.

:::tip[Seedhi baat]
Naam same hai par class hamari apni hai, Flutter wali nahi. Kuch nahi karna.
:::

**Status:** ➖ Nothing to do

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/icondata-class-marked-final)
