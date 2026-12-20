---
sidebar_position: 5
title: Flutter 3.44
description: cacheExtent becomes scrollCacheExtent, ListTile complains inside coloured boxes, and built-in Kotlin is coming.
---

# Flutter 3.44

Flutter 3.44 has 9 official breaking changes. 3 touch Grexa: `cacheExtent` is changed, ListTile and built-in Kotlin wait.

## At a glance

| Change | Affects Grexa? | What we did |
|---|---|---|
| [Deprecated `cacheExtent` and `cacheExtentStyle`](#cacheextent-becomes-scrollcacheextent) | **Yes** | 6 places now use `scrollCacheExtent` |
| [ListTile reports an error in debug inside a coloured widget](#listtile-inside-a-coloured-box) | **Yes** | Waits: the fix makes tap ripples visible, needs a design decision |
| [Migrating Android projects to built-in Kotlin](#built-in-kotlin) | **Yes** | Waits: 19 plugins must update first |
| `IconData` class marked as `final` | No | Nothing, see below |
| Android 17 ignores orientation limits on large screens | Not yet | Nothing, see below |
| Changing `RawMenuAnchor` close order | No | Nothing |
| Deprecate `onReorder` | No | Nothing |
| Deprecate `TextInputConnection.setStyle` | No | Nothing |
| Page transition builders moved | No | Nothing |

## cacheExtent becomes scrollCacheExtent

**What changed:** a scrolling list only builds the items you can see, plus a margin just outside the screen so scrolling is smooth. That margin was set with `cacheExtent` (a number) plus `cacheExtentStyle` (pixels or "screens"). Now one setting, `scrollCacheExtent`, says both: `ScrollCacheExtent.pixels(500)` or `ScrollCacheExtent.viewport(0.5)`. The old names still work but are deprecated.

**What it means for Grexa:** the analyzer reports 6 places:

| File | Margin |
|---|---|
| `features/gbp/presentation/post_screen.dart` | 300 |
| `features/gbp/presentation/overview_screen.dart` | 500 |
| `features/gbp/presentation/media_screen.dart` | 500 |
| `common/widgets/infinite_scroll_builder.dart` (3 lists) | `widget.cacheExtent` (100 by default) |

The leads lists pass `cacheExtent: 500` to **our own** `InfiniteScrollBuilder` widget. That is our parameter, not Flutter's, so it keeps its name; only the place where `InfiniteScrollBuilder` passes it on to Flutter changes. Its fourth list, `MasonryGridView` (package `flutter_staggered_grid_view`), is not deprecated, so it stays as it is.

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

**What we did and why:** swapped the old setting for the new one with the same number. It behaves exactly the same, because Flutter itself turns the old value into the new one (`scroll_view.dart` line 489 does `ScrollCacheExtent.pixels(cacheExtent!)`).

:::tip[Seedhi baat]
List screen ke bahar kitna pehle se bana ke rakhe, uska naam badla. Number wahi hai, to scrolling waisi hi rahegi.
:::

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/scroll-cache-extent)

## ListTile inside a coloured box

**What changed:** when you tap a `ListTile`, Flutter draws a ripple ("ink"). The ink is drawn on the nearest `Material` widget **behind** the tile. If a coloured box sits between the tile and that `Material`, the colour covers the ink and the user never sees the ripple. Before, this was silently hidden. Now Flutter shows an error for it in **debug** builds. Release builds are not affected.

Flutter checks, going up from the tile to the first `Material`: is there a `ColoredBox`, or a `Container` / `DecoratedBox` with a non-transparent `color`? `RadioListTile`, `CheckboxListTile` and `SwitchListTile` contain a `ListTile`, so they count too.

**What it means for Grexa:** we checked all 31 list tiles.

| Where | Why it triggers |
|---|---|
| **Every list tile inside a bottom sheet** (language, API URL, posts/media per week, tax type, lead status, …) | Our shared sheet `lib/src/common/widgets/app_bottomsheet.dart` wraps all sheet content in a `Container` with `BoxDecoration(color: surfaceContainer)` |
| `add_customer_widget.dart` (4 radios) | `Container` with `surfaceContainer` colour around the form |
| `product_details_widget.dart` (1 checkbox) | `Container` with `surfaceContainer` colour |
| `membership_item_card.dart` (1 radio) | `Container` with `surfaceContainerHigh` colour |

- **Users (release build): nothing.** The check is inside an `assert`, which only runs in debug builds.
- **Developers (debug build):** the error goes through `FlutterError.reportError`. Our handler in `main.dart` (`registerErrorHandlers`) sends every such error to Crashlytics as fatal, so opening one of these sheets in debug adds a report to the dev Crashlytics.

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

**Why it waits:** this fix changes how the app looks. The tap ripple, hidden behind the colour until now, would become visible. In the shared sheet, that one line would change every sheet in the app. **What it needs:** a design decision (ripple visible or not), then one line in `app_bottomsheet.dart` plus the 3 files.

:::tip[Seedhi baat]
Tap pe jo halka "ripple" aata hai woh coloured box ke peeche chhup jaata tha. Flutter ab debug mein iska error deta hai, users ko kuch nahi dikhta. Fix karne se ripple dikhne lagega, yaani look badlega, isliye design decision ke baad karenge.
:::

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/list-tile-color-warning)

## Built-in Kotlin

**What changed:** Android's build tool (AGP 9) now understands Kotlin by itself ("built-in Kotlin"). Apps and plugins should stop adding the separate Kotlin Gradle Plugin (KGP).

**What it means for Grexa:** our app and 19 plugins still add KGP, so every Android build warns *"Future versions of Flutter will fail to build…"*. Kotlin itself is already on 2.4.20 ([Kotlin and NDK](../package-upgrades.md)).

**Why it waits:** turning on `android.builtInKotlin=true` needs those 19 plugins to publish updated versions first. **What it needs:** plugin updates, then the switch. See [Left for later](../later.md).

:::tip[Seedhi baat]
Android ka build tool ab Kotlin khud sambhalta hai. Hamare 19 plugins abhi purane tareeke pe hain, unke update aane ke baad karenge.
:::

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/migrate-to-built-in-kotlin)

## Not used by Grexa

| Change | Why it does not affect us |
|---|---|
| `IconData` is now `final` | `app_icons.dart` has `enum AppIconData implements IconData`, but that `IconData` is **our own** abstract class in the same file, not Flutter's. `fvm flutter analyze` has 0 errors. [Official note](https://docs.flutter.dev/release/breaking-changes/icondata-class-marked-final) |
| Android 17 ignores orientation limits on large screens | Only for apps targeting Android 17 (we target 36), and we never lock orientation |
| `RawMenuAnchor` close order | We don't use `RawMenuAnchor` / `MenuAnchor` |
| Deprecate `onReorder` | We have no drag-to-reorder lists |
| Deprecate `TextInputConnection.setStyle` | We don't write custom text inputs |
| Page transition builders moved | We don't use `CupertinoPageTransitionsBuilder` |
