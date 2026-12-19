---
sidebar_position: 3
title: Analyze and deprecations
description: What flutter analyze reports, what a deprecation is, and which ones Flutter 3.50 shows in the Grexa app.
---

# Analyze and deprecations

**In one line:** `flutter analyze` reads all our Dart code without running it and lists problems as error, warning or info.

## The three levels

| Level | Meaning | Breaks the build? |
|---|---|---|
| **error** | The code does not compile | Yes |
| **warning** | Probably a mistake (unused import, wrong annotation) | No |
| **info** | Style or advice, including deprecations | No |

## What a deprecation is

When Flutter wants to remove or rename something, it first marks it **deprecated**. The old code still works, but analyze shows an info like:

```text
'cacheExtent' is deprecated and shouldn't be used. Use scrollCacheExtent instead.
This feature was deprecated after v3.41.0-0.0.pre.
```

It tells us the new name and from which version it is deprecated. The old one is removed only in a later release.

## How we checked what is new

We ran analyze on `master` with Flutter 3.32.8 and on the branch with 3.50.0, then compared.

| | `master` (3.32.8) | Branch (3.50.0) |
|---|---|---|
| error | 0 | 0 |
| warning | 85 | 85 |
| info | 218 | 1160 |

The 85 warnings are the same on both. The difference is new infos:

| New in 3.50 | Count | Replacement |
|---|---|---|
| `package:flutter/material.dart` | 890 | `package:material_ui/material_ui.dart` |
| Radio `groupValue` / `onChanged` | 25 + 25 | `RadioGroup` |
| `cacheExtent` | 6 | `scrollCacheExtent` |
| `package:flutter/cupertino.dart` | 4 | `package:cupertino_ui/cupertino_ui.dart` |
| `Matrix4.translate` / `scale` | 3 | `translateByDouble` / `scaleByDouble` etc. |
| `GlobalMaterialLocalizations` / `GlobalCupertinoLocalizations` | 2 | Same names from `material_ui` / `cupertino_ui` |
| `TickerMode.getNotifier` | 1 | `TickerMode.getValuesNotifier` |
| `avoid_types_as_parameter_names` (for example `(String) => …`) | 10 | Rename the parameter |
| Legacy analyzer plugin (`custom_lint`) | 1 warning | Nothing yet |

Also, 26 `deprecated_member_use_from_same_package` infos that `master` shows (our own deprecated `primary` color) are no longer reported on 3.50.

## Why we did not fix them in the upgrade

All of these are infos. The app builds and runs with them. This branch only takes changes that fix a build error, a runtime error, or a breaking change, so deprecations are cleaned up in separate PRs.

## How to explain it to someone

> The new Flutter compiles our code with no errors. It shows many notes saying "this old name will go away one day, use the new one". They do not break anything today, so we will clean them up separately.

:::tip[Seedhi baat]
Analyze mein 0 error hain. Jo 942 naye notes hain wo sirf "ye purana naam hai, naya use karo" wali deprecations hain. Abhi kuch nahi tootega, baad mein alag PR mein saaf karenge.
:::

## Official links

- `flutter analyze` and analysis options: https://dart.dev/tools/analysis
- Flutter deprecation policy: https://docs.flutter.dev/release/compatibility-policy#deprecation-policy
- Flutter breaking changes list: https://docs.flutter.dev/release/breaking-changes
