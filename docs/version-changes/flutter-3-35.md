---
sidebar_position: 2
title: Flutter 3.35
description: Radio buttons now get their value from a RadioGroup, TickerMode.getNotifier is replaced, and hidden widgets stop taking focus.
---

# Flutter 3.35

Flutter 3.35 has 10 official breaking changes. 4 touch Grexa; 2 of them need a code change (Radio, and one deprecation the analyzer found that is not on the list: `TickerMode.getNotifier`).

## At a glance

| Change | Affects Grexa? | What we do |
|---|---|---|
| [Redesigned the Radio widget](#redesigned-the-radio-widget) | **Yes** | ✅ Commit 2 (`ad5dabee7`): 25 radios in 21 files under a `RadioGroup` |
| [`TickerMode.getNotifier` deprecated](#tickermodegetnotifier-deprecated) | **Yes** | ✅ Commit 2 (`ad5dabee7`): 1 line in `widget_tree_finder.dart` |
| [Hidden `Visibility` widgets can no longer take focus](#hidden-visibility-widgets-can-no-longer-take-focus) | **Yes** | ➖ Nothing needed: hidden buttons should not take focus |
| [Flutter now sets default `abiFilters` in Android builds](#flutter-now-sets-default-abifilters) | **Yes** | ➖ Nothing needed: our APK already has exactly these 3 |
| [Component theme normalization](#component-theme-normalization) | **Yes** (`InputDecorationTheme`) | ➖ Nothing needed on 3.50.0: no analyzer note |
| Deprecate `DropdownButtonFormField.value` | No | ➖ We don't use `DropdownButtonFormField` |
| Deprecate app bar `color` | No | ➖ We don't set an `AppBarTheme` |
| Removed semantics `elevation` and `thickness` | No | ➖ We never set them |
| The `Form` widget can no longer be a sliver | No | ➖ Checked all 21 files with `slivers:`; no `Form` is placed directly as a sliver |
| Merged threads on macOS and Windows | No | ➖ We don't ship desktop apps |
| `$FLUTTER_ROOT/version` replaced by `bin/cache/flutter.version.json` | No | ➖ CI installs Flutter with `subosito/flutter-action`; no script reads that file |

## Redesigned the Radio widget

**Affects Grexa**

**In one line:** A radio button is the round "pick one" button. A group of them now gets the selected value and the "user picked something" handler from **one parent** `RadioGroup`, instead of every radio carrying both.

**Before:** Each `Radio` / `RadioListTile` had three things: its own `value`, the group's selected value (`groupValue`), and the tap handler (`onChanged`). Ten radios in a list repeated the same `groupValue` and `onChanged` ten times. A disabled radio used `onChanged: null`.

**After:** A `RadioGroup<T>` wraps the list and holds `groupValue` and `onChanged` once. Each radio keeps only its `value`. A disabled radio uses `enabled: false`. The old way still compiles but is deprecated: our analyzer shows 50 notes (25 `groupValue` + 25 `onChanged`).

**What it means for Grexa:**

- **Developers:** 25 radios in 21 files move to `RadioGroup`: language picker, API URL picker, employee role, item tax type, membership item, add/edit customer, lead status, date range, period selector, organisation and location selectors, chat agent picker, chat status, chat templates, GBP category, WhatsApp question card, enum attributes, posts per week, media per week. This work already exists on branch `refactor/radio-group` (`302c0da3c`); it is brought into this commit **without** its import changes (those belong to the 3.50 commit).
- **Users:** No visible change. The same option is selected and the same code runs on tap.
- **QA:** Open each radio list, pick an option, check it is selected and saved. Check disabled options still cannot be picked.

**Example from Grexa:**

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

**How it was done:** the diff of `302c0da3c` was applied with `git apply` (it applied cleanly to all 21 files). That commit had also changed each file's import to `material_ui`; those 21 import lines were put back to `package:flutter/material.dart`, because the import change belongs to the 3.50 commit.

**Result:** `fvm flutter analyze` 0 errors; the 50 `groupValue` / `onChanged` notes are gone. Dev APK builds.

**Status:** ✅ Done in commit `ad5dabee7`, ⏳ QA of the radio lists

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/radio-api-redesign)

## TickerMode.getNotifier deprecated

**Affects Grexa**

**In one line:** `TickerMode` tells a widget whether animations are allowed to run (they are switched off for screens that are not visible). The old helper gave only "on/off"; the new one gives "on/off" plus `forceFrames`.

**Before:** `TickerMode.getNotifier(context)` returned a yes/no value.

**After:** `TickerMode.getValuesNotifier(context)` returns a `TickerModeData`; its `.enabled` is the same yes/no value. The old helper is deprecated ("deprecated after v3.35").

**What it means for Grexa:** `widget_tree_finder.dart` uses it to decide if a widget is on a visible screen. One line changes; the answer is the same.

**Example from Grexa:**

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

**Status:** ✅ Done in commit `ad5dabee7` — *Chore -> Flutter 3.35: Radio to RadioGroup, TickerMode.getValuesNotifier*

## Hidden Visibility widgets can no longer take focus

**Affects Grexa**

**In one line:** `Visibility` can hide a widget but keep it alive (`maintainState: true`). Such a hidden widget can no longer get **keyboard focus** unless you also say `maintainFocusability: true`.

**Before:** A hidden-but-kept widget could still be reached with a keyboard, a TV remote or a switch-access device.

**After:** It cannot, by default.

**What it means for Grexa:** `feedback_boolean_variant.dart` hides the Yes/No choice buttons (keeping their size) while a message is shown on top of them. Hidden buttons should not be reachable, so the new default is correct. Touch users see no difference.

**Example from Grexa:**

```dart title="lib/src/features/entity_feedback/presentation/widgets/variants/feedback_boolean_variant.dart"
Visibility(
  visible: !_showInlineMessage,
  maintainSize: true,
  maintainAnimation: true,
  maintainState: true,
  child: _buildChoices(textStyle),
),
```

No change.

:::tip[Seedhi baat]
Chhupe hue buttons ab keyboard se select nahi honge. Ye sahi hai, isliye kuch nahi badla.
:::

**Status:** ➖ Nothing to do

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/visibility-maintainfocusability)

## Flutter now sets default abiFilters

**Affects Grexa**

**In one line:** An **ABI** is the type of processor an Android phone has. A release APK contains a copy of our compiled code for each ABI it supports. Flutter now picks `armeabi-v7a` (older 32-bit phones), `arm64-v8a` (almost all phones today) and `x86_64` (emulators, Chromebooks) by default.

**Before:** Without `abiFilters`, the build decided on its own.

**After:** Flutter fills in these three for release builds.

**What it means for Grexa:** We set no `abiFilters`. Our release APK contains exactly `lib/armeabi-v7a`, `lib/arm64-v8a` and `lib/x86_64` (checked inside the built APK). Every real phone is covered.

:::tip[Seedhi baat]
APK mein teen tarah ke processors ka code jaata hai, sab real phones cover hain. Humein kuch nahi karna.
:::

**Status:** ➖ Nothing to do

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/default-abi-filters-android)

## Component theme normalization

**Affects Grexa**

**In one line:** Some theme settings in `ThemeData` now use `…ThemeData` classes: `AppBarTheme` → `AppBarThemeData`, `BottomAppBarTheme` → `BottomAppBarThemeData`, `InputDecorationTheme` → `InputDecorationThemeData`.

**What it means for Grexa:** We don't set `AppBarTheme` or `BottomAppBarTheme`. We do build an `InputDecorationTheme` for text fields in `lib/src/common/theme/textfield_theme.dart`. On Flutter 3.50.0 the analyzer reports no error and no deprecation for it, and text fields look the same, so nothing changes now. If a later Flutter deprecates it, the fix is a rename to `InputDecorationThemeData`.

:::tip[Seedhi baat]
Text field ka theme abhi bhi bina kisi warning ke chal raha hai, isliye haath nahi lagaya.
:::

**Status:** ➖ Nothing to do

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/component-theme-normalization-updates)
