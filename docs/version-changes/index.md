---
sidebar_position: 0
title: Flutter version changes
description: Every official Flutter breaking change from 3.32 to 3.50, whether Grexa uses it, and what we change, one commit per Flutter version.
---

# Flutter version changes

Flutter publishes a list of **breaking changes** for every release: things that stop compiling, behave differently, or are now deprecated. We moved from **3.32.8** to **3.50.0**, so every change from 3.32 to 3.50 applies to us.

This page and the pages below go through **every** change on the official list ([docs.flutter.dev/release/breaking-changes](https://docs.flutter.dev/release/breaking-changes)) and answer two questions:

1. **Does Grexa use it?** Checked by searching the code, not guessed.
2. **If yes, what do we change?** Before and after code, and why.

**Branch:** `chore/flutter-3.50-version-changes`, on top of `chore/riverpod-3` ([PR: Riverpod 3](../riverpod-3.md)).

**Rule:** the app must behave the same after each change. We only swap old APIs for their new equivalents. Where Flutter changed behaviour and we keep the new behaviour, the page says so and why.

## Status legend

| Mark | Meaning |
|---|---|
| ✅ Done | Already fixed earlier (main upgrade or another PR); the page links to where |
| ✅ Commit N | Changed in this PR, in that version's commit |
| ➖ Not used | Grexa does not use this API, so nothing to do |
| 🔍 Check | No code change; look at it on a device |
| ⏭️ Later | Needs package updates or a newer Flutter; not in this PR |

## Commits in this PR (one per Flutter version)

| Commit | Flutter version | What changes |
|---|---|---|
| 1 ✅ `c9baabbff` | [3.32](./flutter-3-32.md) | Remove `synthetic-package: false` from `l10n.yaml` |
| 2 ✅ `ad5dabee7` | [3.35](./flutter-3-35.md) | Radio → `RadioGroup` (25 radios, 21 files), `TickerMode.getNotifier` (1 file) |
| 3 ✅ `6511f68ad` | [3.38](./flutter-3-38.md) | SnackBar with a button closes by itself again (`persist: false`) |
| — | [3.41](./flutter-3-41.md) | No code change (only device checks) |
| 4 ✅ `922dc9831` | [3.44](./flutter-3-44.md) | `cacheExtent` → `scrollCacheExtent` (6 places). ListTile inside a coloured box moved to later (needs design OK) |
| — | [3.47](./flutter-3-47.md) | No code change |
| 5 ✅ `faa1cf7b7` | [3.50](./flutter-3-50.md) | `material.dart` → `material_ui`, `cupertino.dart` → `cupertino_ui`, Matrix4 `translate`/`scale` |

## Result

| | Before this PR (on `chore/riverpod-3`) | After this PR |
|---|---|---|
| `fvm flutter analyze` errors | 0 | 0 |
| Deprecation notes (`deprecated_member_use`) | 956 | **2** (both in the generated `app_localizations.dart`) |
| Dev APK | builds | builds (127.8 MB) |

**Commits** (branch `chore/flutter-3.50-version-changes`, not pushed):

```text
faa1cf7b7 Chore -> Flutter 3.50: material_ui and cupertino_ui, Matrix4 translateByDouble/scaleByDouble
922dc9831 Chore -> Flutter 3.44: cacheExtent to scrollCacheExtent
6511f68ad Chore -> Flutter 3.38: keep SnackBar with action auto-dismissing
ad5dabee7 Chore -> Flutter 3.35: Radio to RadioGroup, TickerMode.getValuesNotifier
c9baabbff Chore -> Flutter 3.32: remove synthetic-package from l10n.yaml
```

**Left for later:** ListTile inside a coloured box (3.44, needs design OK), built-in Kotlin (3.44, waits for plugins), the 2 generated-file notes (Flutter 3.50.2).

## The numbers

| Version | Official changes | Affect Grexa | Already done | This PR | Check on device | Later | Not used / nothing to do |
|---|---|---|---|---|---|---|---|
| [3.32](./flutter-3-32.md) (already on `master`) | 10 | 1 | 0 | 1 | 0 | 0 | 9 |
| [3.35](./flutter-3-35.md) | 10 (+1 deprecation) | 4 (+1) | 0 | 2 | 0 | 0 | 9 |
| [3.38](./flutter-3-38.md) | 6 | 4 | 1 | 1 | 0 | 0 | 4 |
| [3.41](./flutter-3-41.md) | 5 | 1 | 0 | 0 | 1 | 0 | 4 |
| [3.44](./flutter-3-44.md) | 9 | 3 | 0 | 1 | 0 | 2 | 6 |
| [3.47](./flutter-3-47.md) | 3 | 0 | 0 | 0 | 0 | 0 | 3 |
| [3.50](./flutter-3-50.md) | 9 (+1 package) | 3 (+1) | 1 | 2 | 1 | 0 | 6 |

"(+1)" is a deprecation the analyzer reports that is not on Flutter's official list: `TickerMode.getNotifier` (3.35) and the `vector_math` rename that Flutter 3.50 pulled in.

## The ones that matter most

| # | Change | Version | Who notices | Status |
|---|---|---|---|---|
| 1 | **UIScene on iOS**: new app start-up system | [3.38](./flutter-3-38.md) | Everyone on iPhone (app would not open with Xcode 27) | ✅ Done in the main upgrade |
| 2 | **Raised minimum Android build tools** | [3.50](./flutter-3-50.md) | Developers, CI (Android would not build) | ✅ Done (main upgrade + Kotlin PR) |
| 3 | **SnackBar with a button no longer closes by itself** | [3.38](./flutter-3-38.md) | Everyone ("File downloaded", "View status") | ✅ Commit 3 |
| 4 | **Material and Cupertino moved to their own packages** | [3.50](./flutter-3-50.md) | Developers (894 imports), translations in 13 languages | ✅ Commit 5 |
| 5 | **Radio buttons use `RadioGroup`** | [3.35](./flutter-3-35.md) | Developers (50 deprecation notes) | ✅ Commit 2 |
| 6 | **ListTile inside a coloured box** | [3.44](./flutter-3-44.md) | Developers (debug error, sent to dev Crashlytics); users see nothing | ⏭️ Later, needs design OK |
| 7 | **FontWeight drives our variable font** | [3.41](./flutter-3-41.md) | Users, if some text looks thicker/thinner | 🔍 Check |
| 8 | **New Android page animation** | [3.38](./flutter-3-38.md) | Android users (slightly different animation) | ➖ Kept the new default |
| 9 | **Built-in Kotlin** | [3.44](./flutter-3-44.md) | Developers (build warning) | ⏭️ Later |
