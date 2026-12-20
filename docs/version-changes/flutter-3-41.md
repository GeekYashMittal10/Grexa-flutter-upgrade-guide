---
sidebar_position: 4
title: Flutter 3.41
description: FontWeight now also drives variable fonts like our Inter. No code change for 3.41.
---

# Flutter 3.41

Flutter 3.41 has 5 official breaking changes. One can change how Grexa looks (font weight). No code change was needed.

## At a glance

| Change | Affects Grexa? | What we did |
|---|---|---|
| [FontWeight also controls the weight of variable fonts](#fontweight-now-also-sets-the-thickness-of-variable-fonts) | **Yes** | No code change. Some text may look slightly thicker or thinner |
| Material 3 colour update | No | Nothing, see below |
| Deprecate `containsSemantics` (tests) | No | Nothing |
| Deprecate `findChildIndexCallback` in `ListView.separated` | No | Nothing |
| Merged threads on Linux | No | Nothing |

## FontWeight now also sets the thickness of variable fonts

**What changed:** a **variable font** is one font file that can draw every thickness (thin to black) using a "weight" dial called `wght`. Before 3.41, `fontWeight` was ignored for a variable font: only `fontVariations: [FontVariation('wght', …)]` changed the thickness. Now `fontWeight` also turns that dial. Flutter's page does not say what happens when both are set.

**What it means for Grexa:** our font is `fonts/Inter-Regular-Variable.ttf`, a variable font. Our text styles set the dial directly:

```dart title="lib/src/common/theme/typography/typography_constants.dart"
TextStyle(
  fontFamily: 'Inter',
  fontSize: size,
  fontVariations: [FontVariation('wght', weight)],
  …
)
```

39 places also set `fontWeight:`, for example `.copyWith(fontWeight: FontWeight.w700)` in `agent_data_label_widget.dart`. On 3.32 that line did nothing for Inter; on 3.41+ it may make that text thicker or thinner.

**What we did and why:** no code change. The app still builds and runs; only the look of some text may change. If one style looks different, we fix that one style.

:::tip[Seedhi baat]
Hamara font ek hi file se har moti-patli likhai banata hai. Ab `fontWeight` bhi uski motai badalta hai. 39 jagah ye set hai, to kuch text thoda alag dikh sakta hai.
:::

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/font-weight-variation)

## Not used by Grexa

| Change | Why it does not affect us |
|---|---|
| Material 3 colour update | Flutter changed the maths that **generates** colours from one seed colour (`ColorScheme.fromSeed`). We never generate colours: every colour role is written by hand in `lib/src/common/theme/colors/`, so our colours stay the same. [Official note](https://docs.flutter.dev/release/breaking-changes/material-color-utilities) |
| Deprecate `containsSemantics` | Test-only API, we don't use it |
| Deprecate `findChildIndexCallback` | We use `ListView.separated`, but never with that callback |
| Merged threads on Linux | We don't ship a Linux app |
