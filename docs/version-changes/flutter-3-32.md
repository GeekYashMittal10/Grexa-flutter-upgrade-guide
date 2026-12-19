---
sidebar_position: 1
title: Flutter 3.32
description: Changes from Flutter 3.32. Master already ran 3.32.8, so these were live before the upgrade; only one leftover line in l10n.yaml remains.
---

# Flutter 3.32

`master` already runs **Flutter 3.32.8**, so every 3.32 change was already live in the app before this upgrade. We still checked each one. Only one thing is left: a line in `l10n.yaml` that Flutter 3.50 now warns about.

## At a glance

| Change | Affects Grexa? | What we do |
|---|---|---|
| [Localized messages are generated into source](#localized-messages-are-generated-into-source) | **Yes** | ✅ Commit 1 (`c9baabbff`): removed `synthetic-package: false` |
| Deprecate `SystemContextMenuController.show` | No | ➖ We don't use the system context menu controller |
| Deprecate `ExpansionTileController` | No | ➖ We don't use `ExpansionTileController` |
| Deprecate `RouteTransitionRecord.markForRemove` | No | ➖ We don't write custom route transitions |
| Deprecate `ThemeData.indicatorColor` | No | ➖ We don't set `indicatorColor` |
| Material Theme System Updates (`CardTheme` → `CardThemeData`, `DialogTheme` → `DialogThemeData`, `TabBarTheme` → `TabBarThemeData`) | No | ➖ We don't set these themes. `_UpgradeAgentCardTheme` and `TaskCardThemeData` in our code are our own classes |
| `.flutter-plugins-dependencies` replaces `.flutter-plugins` | No | ➖ Build files only; `.gitignore` already ignores both |
| Default `goldenFileComparator` for integration tests | No | ➖ We have no golden (screenshot) tests |
| Deprecate `InputDecoration.maintainHintHeight` | No | ➖ We don't use it |
| Underdamped spring formula changed | No | ➖ We never create a `SpringDescription` |

## Localized messages are generated into source

**Affects Grexa**

**In one line:** Flutter turns our translation files (`.arb`) into Dart code. That code used to go into a hidden package called `flutter_gen`; now it always goes into our own `lib/` folder.

**Before:** By default the generated code went into a "synthetic" (hidden, auto-made) package, imported as `package:flutter_gen/...`. Apps could opt out with `synthetic-package: false` in `l10n.yaml`.

**After:** There is no synthetic package any more. The code always goes into the project. The `synthetic-package` switch does nothing, and Flutter 3.50 prints a warning on every build:

```text
l10n.yaml: The argument "synthetic-package" no longer has any effect and should be removed.
```

**What it means for Grexa:** Grexa already worked the new way: `l10n.yaml` writes the files into `lib/src/common/localization/languages/`, and no file imports `flutter_gen`. Only the old switch is left. Removing it changes nothing in the generated files; it only removes the warning.

**Example from Grexa:**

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

**Result:** the warning is gone from the build. `fvm flutter gen-l10n` writes the same files as before (no change in `lib/src/common/localization/languages/`).

**Status:** ✅ Done in commit `c9baabbff` — *Chore -> Flutter 3.32: remove synthetic-package from l10n.yaml*

[Read the official note →](https://flutter.dev/to/flutter-gen-deprecation)
