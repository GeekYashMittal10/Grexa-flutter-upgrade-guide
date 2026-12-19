---
sidebar_position: 6
title: Flutter 3.47
description: Nothing in Flutter 3.47 changes Grexa code.
---

# Flutter 3.47

Flutter 3.47 has 3 official breaking changes. None touches Grexa code, so this version has **no commit**.

## At a glance

| Change | Affects Grexa? | What we do |
|---|---|---|
| Semantics `header` replaced by `headingLevel` on iOS and Android | No | ➖ We never set `header: true` on `Semantics`. The `header:` in `settings_search_results_widget.dart` and `scaffold_with_navigation_bar.dart` are our own widget parameters |
| Removal of `describeEnum` | No | ➖ Not used (it would be a compile error, and `fvm flutter analyze` has 0 errors) |
| OpenGL ES render-to-texture stored top-down | No | ➖ We have no custom shaders (`FragmentShader`) or `flutter_gpu` |

## Note: the generated translations file

Flutter 3.47 also deprecated `GlobalMaterialLocalizations` / `GlobalCupertinoLocalizations` from `flutter_localizations`; the new ones live in `material_ui` / `cupertino_ui`. Our only use is in the **generated** `app_localizations.dart`, which must not be edited by hand. Flutter's generator on 3.50.0 still writes the old names (fixed in Flutter 3.50.2). This ties in with the 3.50 import change; see [Flutter 3.50](./flutter-3-50.md#translations-localizationsdelegates).

:::tip[Seedhi baat]
3.47 mein Grexa ke code ke liye kuch nahi. Translations wali file Flutter khud banata hai, uska hal 3.50 wale commit mein.
:::
