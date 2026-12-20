---
sidebar_position: 0
title: Flutter version changes
description: Every official Flutter breaking change from 3.32 to 3.50, whether Grexa uses it, and what we changed.
---

# Flutter version changes

## Concepts you need

| Word | Meaning |
|---|---|
| **Breaking change** | Something Flutter changed that can stop old code from compiling, or make it behave differently |
| **Deprecated** | Still works today, but Flutter will remove it later. The analyzer shows a blue note |
| **Migration** | Moving old code to the new API that does the same thing |

Flutter publishes a [list of breaking changes](https://docs.flutter.dev/release/breaking-changes) for every release. We moved from **3.32.8** to **3.50.0**, so every change from 3.32 to 3.50 applies to us.

The pages below go through **every** change on that list and answer two questions:

1. **Does Grexa use it?** Checked by searching the code.
2. **If yes, what do we change?** Before and after code, and why.

**Rule:** the app must behave the same after each change. We only swap old APIs for their new equivalents. Where Flutter changed behaviour and we keep the new behaviour, the page says why.

## What changes in Grexa, per version

| Flutter version | What we changed |
|---|---|
| [3.32](./flutter-3-32.md) | Removed `synthetic-package: false` from `l10n.yaml` |
| [3.35](./flutter-3-35.md) | Radio → `RadioGroup` (25 radios, 21 files), `TickerMode.getNotifier` (1 file) |
| [3.38](./flutter-3-38.md) | SnackBar with a button closes by itself again (`persist: false`) |
| [3.41](./flutter-3-41.md) | No code change |
| [3.44](./flutter-3-44.md) | `cacheExtent` → `scrollCacheExtent` (6 places) |
| [3.47](./flutter-3-47.md) | No code change |
| [3.50](./flutter-3-50.md) | `material.dart` → `material_ui`, `cupertino.dart` → `cupertino_ui`, Matrix4 `translate`/`scale` |

**Result:** `fvm flutter analyze` has 0 errors, and the deprecation notes went from **956** to **2** (both in the generated `app_localizations.dart`).

**Left for later:** ListTile inside a coloured box (3.44, needs a design decision), built-in Kotlin (3.44, waits for plugins), the 2 generated-file notes (fixed in a newer Flutter).

## The ones that matter most

| Change | Version | Who notices | What we did |
|---|---|---|---|
| **UIScene on iOS**: new app start-up system | [3.38](./flutter-3-38.md) | Everyone on iPhone (app would not open with Xcode 27) | Migrated |
| **Raised minimum Android build tools** | [3.50](./flutter-3-50.md) | Developers (Android would not build) | Upgraded Gradle, AGP, Kotlin |
| **SnackBar with a button no longer closes by itself** | [3.38](./flutter-3-38.md) | Everyone ("File downloaded", "View status") | Kept the old behaviour |
| **Material and Cupertino moved to their own packages** | [3.50](./flutter-3-50.md) | Developers (894 imports), translations in 13 languages | Changed the imports |
| **Radio buttons use `RadioGroup`** | [3.35](./flutter-3-35.md) | Developers (50 deprecation notes) | Moved to `RadioGroup` |
| **ListTile inside a coloured box** | [3.44](./flutter-3-44.md) | Developers (debug error); users see nothing | Left for later, needs a design decision |
| **FontWeight drives our variable font** | [3.41](./flutter-3-41.md) | Users, if some text looks thicker or thinner | No code change |
| **New Android page animation** | [3.38](./flutter-3-38.md) | Android users (slightly different animation) | Kept the new default |
| **Built-in Kotlin** | [3.44](./flutter-3-44.md) | Developers (build warning) | Left for later |

:::tip[Seedhi baat]
Flutter har version mein kuch purani cheezein badalta hai. Humne har change check kiya: jo Grexa use karta hai woh naye tareeke pe le aaye, app ka behaviour same rakha. Baaki ya to hum use nahi karte, ya baad mein karenge.
:::
