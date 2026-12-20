---
sidebar_position: 1
title: Flutter 3.32
description: Changes from Flutter 3.32. Grexa was already on 3.32.8, so only one leftover line in l10n.yaml needed removing.
---

# Flutter 3.32

Grexa was already on **Flutter 3.32.8** before the upgrade, so every 3.32 change was already live in the app. Only one thing was left: a line in `l10n.yaml` that Flutter 3.50 now warns about.

## At a glance

| Change | Affects Grexa? | What we did |
|---|---|---|
| [Localized messages are generated into source](#localized-messages-are-generated-into-source) | Yes | Removed `synthetic-package: false` from `l10n.yaml` |
| Everything else in 3.32 | No | Nothing, see [Not used by Grexa](#not-used-by-grexa) |

## Localized messages are generated into source

**What changed:** Flutter turns our translation files (`.arb`) into Dart code. That code used to go into a hidden, auto-made ("synthetic") package called `flutter_gen`, imported as `package:flutter_gen/...`. Apps could opt out with `synthetic-package: false` in `l10n.yaml`. Now there is no synthetic package: the code always goes into the project. The `synthetic-package` switch does nothing, and Flutter 3.50 prints a warning on every build:

```text
l10n.yaml: The argument "synthetic-package" no longer has any effect and should be removed.
```

**What it means for Grexa:** Grexa already worked the new way. `l10n.yaml` writes the files into `lib/src/common/localization/languages/`, and no file imports `flutter_gen`. Only the old switch was left.

**What we did and why:** removed the line. It changes nothing in the generated files; it only removes the warning.

**Before**

```yaml title="l10n.yaml"
synthetic-package: false

arb-dir: lib/src/common/localization/languages
template-arb-file: app_en.arb
```

**After**

```yaml title="l10n.yaml"
arb-dir: lib/src/common/localization/languages
template-arb-file: app_en.arb
```

:::tip[Seedhi baat]
Translations ka code hum pehle se apne `lib/` folder mein banate the. Bas ek purani line bachi thi jo ab kuch nahi karti aur warning deti hai, use hata diya.
:::

[Read the official note →](https://flutter.dev/to/flutter-gen-deprecation)

## Not used by Grexa

| Change | Why nothing to do |
|---|---|
| Deprecate `SystemContextMenuController.show` | We don't use the system context menu controller |
| Deprecate `ExpansionTileController` | We don't use `ExpansionTileController` |
| Deprecate `RouteTransitionRecord.markForRemove` | We don't write custom route transitions |
| Deprecate `ThemeData.indicatorColor` | We don't set `indicatorColor` |
| Material theme updates (`CardTheme` → `CardThemeData`, `DialogTheme` → `DialogThemeData`, `TabBarTheme` → `TabBarThemeData`) | We don't set these themes. `_UpgradeAgentCardTheme` and `TaskCardThemeData` are our own classes |
| `.flutter-plugins-dependencies` replaces `.flutter-plugins` | Build files only; `.gitignore` already ignores both |
| Default `goldenFileComparator` for integration tests | We have no golden (screenshot) tests |
| Deprecate `InputDecoration.maintainHintHeight` | We don't use it |
| Underdamped spring formula changed | We never create a `SpringDescription` |
