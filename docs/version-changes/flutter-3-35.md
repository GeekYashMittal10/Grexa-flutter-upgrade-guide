---
sidebar_position: 2
title: Flutter 3.35
description: Radio buttons now get their value from a RadioGroup, TickerMode.getNotifier is replaced, and hidden widgets stop taking focus.
---

# Flutter 3.35

Two changes need code in Grexa: the Radio redesign, and `TickerMode.getNotifier` (a deprecation the analyzer reports that is not on Flutter's official list). Three more touch Grexa but need nothing.

## At a glance

| Change | Affects Grexa? | What we did |
|---|---|---|
| [Redesigned the Radio widget](#redesigned-the-radio-widget) | Yes | 25 radios in 21 files now sit under a `RadioGroup` |
| [`TickerMode.getNotifier` deprecated](#tickermodegetnotifier-deprecated) | Yes | 1 line in `widget_tree_finder.dart` |
| [Hidden `Visibility` widgets can no longer take focus](#hidden-visibility-widgets-can-no-longer-take-focus) | Yes | Nothing: hidden buttons should not take focus |
| [Flutter now sets default `abiFilters` in Android builds](#flutter-now-sets-default-abifilters) | Yes | Nothing: our APK already has exactly these 3 |
| [Component theme normalization](#component-theme-normalization) | Yes (`InputDecorationTheme`) | Nothing on 3.50.0: no analyzer note |
| Everything else in 3.35 | No | Nothing, see [Not used by Grexa](#not-used-by-grexa) |

## Redesigned the Radio widget

**What changed:** a radio button is the round "pick one" button. Before, each `Radio` / `RadioListTile` carried three things: its own `value`, the group's selected value (`groupValue`) and the tap handler (`onChanged`). Ten radios in a list repeated the same `groupValue` and `onChanged` ten times, and a disabled radio used `onChanged: null`.

Now a `RadioGroup<T>` wraps the list and holds `groupValue` and `onChanged` **once**. Each radio keeps only its `value`. A disabled radio uses `enabled: false`. The old way still compiles but is deprecated.

**What it means for Grexa:** the analyzer showed 50 notes (25 `groupValue` + 25 `onChanged`) from 25 radios in 21 files: language picker, API URL picker, employee role, item tax type, membership item, add/edit customer, lead status, date range, period selector, organisation and location selectors, chat agent picker, chat status, chat templates, GBP category, WhatsApp question card, enum attributes, posts per week, media per week. Users see no change: the same option is selected and the same code runs on tap.

**What we did and why:** moved every radio list under a `RadioGroup`, so the deprecation notes are gone and the behaviour stays the same.

**Before (Flutter 3.32)**

```dart title="lib/src/features/settings/presentation/widgets/language_picker_sheet_widget.dart"
child: ListView.builder(
  controller: scrollController,
  itemCount: locales.length,
  itemBuilder: (_, index) {
    final locale = locales[index].toLanguageTag();
    return RadioListTile<String>(
      title: Text(localeNameToLabelMap[locale] ?? locale),
      value: locale,
      groupValue: selected,
      onChanged: (value) {
        if (value == null) return;
        ref.read(appLocalizationsNotifierProvider.notifier)
            .updateLocaleFromInApp([Locale(value)]);
        Navigator.pop(context);
      },
    );
  },
),
```

**After (Flutter 3.35+)**

```dart title="lib/src/features/settings/presentation/widgets/language_picker_sheet_widget.dart"
child: RadioGroup<String>(
  groupValue: selected,
  onChanged: (value) {
    if (value == null) return;
    ref.read(appLocalizationsNotifierProvider.notifier)
        .updateLocaleFromInApp([Locale(value)]);
    Navigator.pop(context);
  },
  child: ListView.builder(
    controller: scrollController,
    itemCount: locales.length,
    itemBuilder: (_, index) {
      final locale = locales[index].toLanguageTag();
      return RadioListTile<String>(
        title: Text(localeNameToLabelMap[locale] ?? locale),
        value: locale,
      );
    },
  ),
),
```

:::tip[Seedhi baat]
Pehle har radio button ko batana padta tha "kaunsa selected hai" aur "tap pe kya karna hai". Ab ye dono baatein ek baar upar `RadioGroup` ko batate hain. App waisa hi chalega, bas code saaf ho gaya.
:::

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/radio-api-redesign)

## TickerMode.getNotifier deprecated

**What changed:** `TickerMode` tells a widget whether animations are allowed to run (they are switched off for screens that are not visible). The old helper `TickerMode.getNotifier(context)` gave only "on/off". The new `TickerMode.getValuesNotifier(context)` returns a `TickerModeData`; its `.enabled` is the same "on/off", plus a `forceFrames` value.

**What it means for Grexa:** `widget_tree_finder.dart` uses it to decide if a widget is on a visible screen.

**What we did and why:** changed one line to the new helper. The answer is the same.

**Before**

```dart title="lib/src/common/utils/widget_tree_finder.dart"
static bool isVisible(Element element) {
  final isOnCurrentRoute = ModalRoute.isCurrentOf(element) ?? true;
  return isOnCurrentRoute && TickerMode.getNotifier(element).value;
}
```

**After**

```dart title="lib/src/common/utils/widget_tree_finder.dart"
static bool isVisible(Element element) {
  final isOnCurrentRoute = ModalRoute.isCurrentOf(element) ?? true;
  return isOnCurrentRoute &&
      TickerMode.getValuesNotifier(element).value.enabled;
}
```

:::tip[Seedhi baat]
"Screen dikh rahi hai ya nahi" poochhne ka function naam badal gaya. Jawab wahi milta hai.
:::

## Hidden Visibility widgets can no longer take focus

**What changed:** `Visibility` can hide a widget but keep it alive (`maintainState: true`). Before, such a hidden widget could still be reached with a keyboard, a TV remote or a switch-access device. Now it cannot get **keyboard focus**, unless you also set `maintainFocusability: true`.

**What it means for Grexa:** `feedback_boolean_variant.dart` hides the Yes/No buttons (keeping their size) while a message is shown on top of them:

```dart title="lib/src/features/entity_feedback/presentation/widgets/variants/feedback_boolean_variant.dart"
Visibility(
  visible: !_showInlineMessage,
  maintainSize: true,
  maintainAnimation: true,
  maintainState: true,
  child: _buildChoices(textStyle),
),
```

**What we did and why:** nothing. Hidden buttons should not be reachable, so the new default is correct. Touch users see no difference.

:::tip[Seedhi baat]
Chhupe hue buttons ab keyboard se select nahi honge. Ye sahi hai, isliye kuch nahi badla.
:::

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/visibility-maintainfocusability)

## Flutter now sets default abiFilters

**What changed:** an **ABI** is the type of processor an Android phone has. A release APK holds a copy of our compiled code for each ABI it supports. Before, without `abiFilters`, the build decided on its own. Now Flutter fills in three for release builds: `armeabi-v7a` (older 32-bit phones), `arm64-v8a` (almost all phones today) and `x86_64` (emulators, Chromebooks).

**What it means for Grexa:** we set no `abiFilters`, and our release APK contains exactly `lib/armeabi-v7a`, `lib/arm64-v8a` and `lib/x86_64`.

**What we did and why:** nothing. Every real phone is covered.

:::tip[Seedhi baat]
APK mein teen tarah ke processors ka code jaata hai, sab real phones cover hain. Humein kuch nahi karna.
:::

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/default-abi-filters-android)

## Component theme normalization

**What changed:** some theme settings in `ThemeData` now use `…ThemeData` classes: `AppBarTheme` → `AppBarThemeData`, `BottomAppBarTheme` → `BottomAppBarThemeData`, `InputDecorationTheme` → `InputDecorationThemeData`.

**What it means for Grexa:** we don't set `AppBarTheme` or `BottomAppBarTheme`. We do build an `InputDecorationTheme` for text fields in `lib/src/common/theme/textfield_theme.dart`.

**What we did and why:** nothing. On Flutter 3.50.0 the analyzer reports no error and no deprecation for it, and text fields look the same. If a later Flutter deprecates it, the fix is a rename to `InputDecorationThemeData`.

:::tip[Seedhi baat]
Text field ka theme abhi bhi bina kisi warning ke chal raha hai, isliye haath nahi lagaya.
:::

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/component-theme-normalization-updates)

## Not used by Grexa

| Change | Why nothing to do |
|---|---|
| Deprecate `DropdownButtonFormField.value` | We don't use `DropdownButtonFormField` |
| Deprecate app bar `color` | We don't set an `AppBarTheme` |
| Removed semantics `elevation` and `thickness` | We never set them |
| The `Form` widget can no longer be a sliver | No `Form` is placed directly as a sliver |
| Merged threads on macOS and Windows | We don't ship desktop apps |
| `$FLUTTER_ROOT/version` replaced by `bin/cache/flutter.version.json` | CI installs Flutter with `subosito/flutter-action`; no script reads that file |
