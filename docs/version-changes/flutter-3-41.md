---
sidebar_position: 4
title: Flutter 3.41
description: FontWeight now also drives variable fonts like our Inter. No code change for 3.41.
---

# Flutter 3.41

Flutter 3.41 has 5 official breaking changes. One can change how Grexa looks (font weight). No code change is needed, so this version has **no commit**.

## At a glance

| Change | Affects Grexa? | What we do |
|---|---|---|
| [FontWeight also controls the weight of variable fonts](#fontweight-now-also-sets-the-thickness-of-variable-fonts) | **Yes** | 🔍 Compare screens; change only if something looks different |
| [Material 3 colour update](#material-3-colour-update) | No | ➖ Our colours are written by hand, not generated |
| Deprecate `containsSemantics` (tests) | No | ➖ We don't use it |
| Deprecate `findChildIndexCallback` in `ListView.separated` | No | ➖ We use `.separated`, never with that callback |
| Merged threads on Linux | No | ➖ We don't ship a Linux app |

## FontWeight now also sets the thickness of variable fonts

**Affects Grexa**

**In one line:** A **variable font** is one font file that can draw every thickness (thin to black) using a "weight" dial called `wght`. Setting `fontWeight` now also turns that dial.

**Before:** For a variable font, `fontWeight` was ignored; only `fontVariations: [FontVariation('wght', …)]` changed the thickness.

**After:** `fontWeight` also sets `wght`. Flutter's page does not say what happens when both are set.

**What it means for Grexa:** Our font is `fonts/Inter-Regular-Variable.ttf`, a variable font. Our text styles set the dial directly:

```dart title="lib/src/common/theme/typography/typography_constants.dart"
TextStyle(
  fontFamily: 'Inter',
  fontSize: size,
  fontVariations: [FontVariation('wght', weight)],
  …
)
```

39 places also set `fontWeight:`, for example `.copyWith(fontWeight: FontWeight.w700)` in `agent_data_label_widget.dart`. On 3.32 that line did nothing for Inter; on 3.41+ it may make that text thicker or thinner.

- **QA / design:** compare a few screens with the current app (bold labels on Home, agent info, CRM lists, booking calendar). If one looks different, we fix that one style.

:::tip[Seedhi baat]
Hamara font ek hi file se har moti-patli likhai banata hai. Ab `fontWeight` bhi uski motai badalta hai. 39 jagah ye set hai, to kuch text thoda alag dikh sakta hai. Screens compare karke dekhna hai.
:::

**Status:** 🔍 Check on a device

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/font-weight-variation)

## Material 3 colour update

**Does not affect Grexa**

**In one line:** Flutter can **generate** a whole colour scheme from one seed colour (`ColorScheme.fromSeed`). The maths behind that changed, so four generated colours (`onPrimaryContainer`, `onSecondaryContainer`, `onTertiaryContainer`, `onErrorContainer`) come out different.

**What it means for Grexa:** We never generate colours. Every colour role is written by hand in `lib/src/common/theme/colors/` (for example `onPrimaryContainer: Neutral.color00` in `dark_color_scheme.dart`), so our colours stay exactly the same.

:::tip[Seedhi baat]
Flutter ne apne-aap colour banane ka formula badla. Hum colours khud likhte hain, isliye kuch nahi badla.
:::

**Status:** ➖ Nothing to do

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/material-color-utilities)
