---
sidebar_position: 7
title: Flutter 3.50
description: Material and Cupertino move to their own packages, Android build tools were raised (done), and Matrix4 helpers are renamed.
---

# Flutter 3.50

Flutter 3.50 has 9 official breaking changes. 3 touch Grexa: one needs the biggest code change of this PR, one was done already, one only needs a deep-link check. A package that Flutter 3.50 raised (`vector_math`) adds one more small change.

## At a glance

| Change | Affects Grexa? | What we do |
|---|---|---|
| [Migrate to standalone `material_ui` and `cupertino_ui`](#standalone-material_ui-and-cupertino_ui) | **Yes** | ✅ Commit 5 (`faa1cf7b7`): 894 imports + 2 packages + localization delegates |
| [Matrix4 `translate` / `scale` renamed](#matrix4-translate-and-scale) (package, not on the official list) | **Yes** | ✅ Commit 5 (`faa1cf7b7`): 3 calls in `gradient_constants.dart` |
| [Raised minimum Android build tool versions](#raised-minimum-android-build-tool-versions) | **Yes** | ✅ Done: Gradle, AGP in the main upgrade; Kotlin in the Kotlin PR |
| [Stricter Android `Intent` verification](#stricter-android-intent-verification) | **Yes** (deep links) | 🔍 Check deep links; no code change |
| Flutter Gradle Plugin uses the AGP Variant API | No | ➖ Our Gradle files don't touch `applicationVariants` or version codes; the build passes |
| Restrict Android engine flags in release mode | No | ➖ No engine flags in the manifest or native code |
| `DropdownButtonFormField` gets `enabled`, `onChanged` optional | No | ➖ We don't use `DropdownButtonFormField` |
| Soft hyphens render at line breaks | No | ➖ No soft hyphen character (U+00AD) in code or translations |
| Web `viewport-fit=cover` SafeArea support | No | ➖ `web/index.html` has no `viewport-fit=cover` |
| `WidgetSpan` order in right-to-left text | No | ➖ All 13 app languages are left-to-right |

## Standalone material_ui and cupertino_ui

**Affects Grexa**

**In one line:** Material widgets (`Scaffold`, `ElevatedButton`, `ListTile`, `showDialog`, …) and Cupertino (iOS-style) widgets moved out of the Flutter SDK into their own packages, `material_ui` and `cupertino_ui`.

**Before:** They came with Flutter: `import 'package:flutter/material.dart';`.

**After:** They come from packages: `import 'package:material_ui/material_ui.dart';`. The old import still works on 3.50 but is deprecated. Flutter can update them separately from the SDK.

**What it means for Grexa:**

- **Developers:** about 890 files import `material.dart` and 4 import `cupertino.dart`. They are the ~894 blue "deprecated" notes in the editor. Every one changes to the new import. `material_ui` 1.14.0 and `cupertino_ui` 1.1.8 are already in `pubspec.lock` (Riverpod 3.5 brought them in); they are added to `pubspec.yaml` as direct packages.
- **Translations:** see [the translations part](#translations-localizationsdelegates) below.
- **Users:** no change. The widgets are the same code, only shipped from a different package.
- **QA:** every screen, in English and in at least one other language (Hindi).

**Example from Grexa:**

**Before**

```dart title="lib/src/features/settings/presentation/widgets/language_picker_sheet_widget.dart"
import 'package:flutter/material.dart';
```

**After**

```dart title="lib/src/features/settings/presentation/widgets/language_picker_sheet_widget.dart"
import 'package:material_ui/material_ui.dart';
```

```diff title="pubspec.yaml"
 dependencies:
+  material_ui: ^1.14.0
+  cupertino_ui: ^1.1.8
```

### How the imports were changed

With Flutter's own migration tool, limited to this one fix:

```bash
fvm dart fix --apply --code=migrate_design_widgets lib
```

Result: `895 fixes made in 894 files`. Only import lines changed (checked in the diff: 889 × `material.dart` → `material_ui`, 4 × `cupertino.dart` → `cupertino_ui`; `alert_dialogs.dart` had both). No other line in any Dart file changed.

**One surprise:** `dart fix` also added two lines to `pubspec.yaml` on its own (its "missing dependency" fix): `flutter_web_plugins: any` and `just_audio_web: any`. The first breaks the build:

```text
Because grexa_app depends on flutter_web_plugins any which doesn't exist
(could not find package flutter_web_plugins at https://pub.dev), version solving failed.
```

`flutter_web_plugins` comes with the Flutter SDK, not from pub.dev. Both lines are unrelated to this change, so they were removed.

### Translations (localizationsDelegates)

**The problem:** `material_ui` has its **own** `MaterialLocalizations` class (`material_ui-1.14.0/lib/src/material_localizations.dart`), a different type from Flutter's. Material widgets now ask for `material_ui`'s type (for button labels, date pickers, dialogs, "Back" tooltips). But the app's helper list, `AppLocalizations.localizationsDelegates`, comes from the **generated** `app_localizations.dart`, and on Flutter 3.50.0 the generator still lists only Flutter's old helpers from `flutter_localizations`. So in Hindi and the other 12 languages, `material_ui` widgets would find no translations. Flutter's page warns about exactly this.

**The fix:** add `material_ui`'s helpers **after** the generated list:

**Before**

```dart title="lib/src/app.dart"
localizationsDelegates: AppLocalizations.localizationsDelegates,
```

**After**

```dart title="lib/src/app.dart"
localizationsDelegates: const [
  ...AppLocalizations.localizationsDelegates,
  ...GlobalMaterialLocalizations.delegates,
],
```

(`GlobalMaterialLocalizations` here is `material_ui`'s, which brings its Material, Cupertino and Widgets helpers.)

**Why it is safe:** Flutter loads only the **first** helper of each type that supports the language (`localizations.dart`, `_loadAll`: *"Only load the first delegate for each delegate type"*). So:

- our own translations and Flutter's old types come from the generated list, exactly as before (third-party packages still use Flutter's old types);
- `material_ui` / `cupertino_ui` types now also get all 13 languages;
- duplicates (like `GlobalWidgetsLocalizations`) are skipped, not errors.

The generated file itself still names the old helpers, so 2 deprecation notes stay in `app_localizations.dart`. We must not edit a generated file; Flutter 3.50.2's generator writes the new names.

:::tip[Seedhi baat]
Material widgets ab alag package se aate hain, ~894 files ka sirf import badla. Translations ke liye naye package ke helpers bhi app mein jod diye, taaki Hindi aur baaki bhashaon mein dialogs aur date picker sahi chalein.
:::

### Result

- `fvm flutter analyze`: 0 errors. Deprecation notes: 894 import notes → 0. Left: 2 in the generated `app_localizations.dart`.
- `fvm flutter build apk --flavor dev -t lib/main_dev.dart`: ✅ `app-dev-release.apk (127.8MB)`. It is 2.3 MB bigger than before, because the app now carries both Flutter's built-in Material (still used by third-party packages) and `material_ui`.
- Android emulator (debug): logged-in cold start → Home, then AI Leads, Chats, GBP, Campaigns, Bookings, booking calendar setup, App videos, Customers, Sale history, Media assets, media viewer. No red error and no *"No MaterialLocalizations found"* in the log.

**Status:** ✅ Done in commit `faa1cf7b7` — *Chore -> Flutter 3.50: material_ui and cupertino_ui, Matrix4 translateByDouble/scaleByDouble*

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/material-ui-and-cupertino-ui)

## Matrix4 translate and scale

**Affects Grexa**

**In one line:** A `Matrix4` describes how to move, turn or stretch something on screen. Flutter 3.50 raised the `vector_math` package from 2.1.4 to 2.4.4, which renamed `translate` (move) and `scale` (stretch) to `translateByDouble` and `scaleByDouble`, with every number written out.

**Before:** `translate(x, y)` meant "move by x, y, and 0 in depth". `scale(x, y)` meant "stretch by x, y, and **x** in depth" (vector_math: `scaleByDouble(x, y ?? x, z ?? x, 1.0)`).

**After:** the same calls with all four numbers written: `translateByDouble(x, y, 0, 1)` and `scaleByDouble(x, y, x, 1)`.

**What it means for Grexa:** `gradient_constants.dart` uses them to rotate a gradient. The new calls give exactly the same matrix.

**Example from Grexa:**

**Before**

```dart title="lib/src/common/theme/gradients/gradient_constants.dart"
return Matrix4.identity()
  ..translate(center.dx, center.dy)
  ..rotateZ(radians)
  ..scale(length / bounds.width, 1.0)
  ..translate(-center.dx, -center.dy);
```

**After**

```dart title="lib/src/common/theme/gradients/gradient_constants.dart"
return Matrix4.identity()
  ..translateByDouble(center.dx, center.dy, 0, 1)
  ..rotateZ(radians)
  ..scaleByDouble(length / bounds.width, 1.0, length / bounds.width, 1)
  ..translateByDouble(-center.dx, -center.dy, 0, 1);
```

:::tip[Seedhi baat]
Gradient ghumane wale function ke naam badle. Purane function andar se yahi numbers lagate the, humne bas likh diye. Gradient bilkul same dikhega.
:::

**Status:** ✅ Done in commit `faa1cf7b7`

## Raised minimum Android build tool versions

**Affects Grexa**

**In one line:** Flutter 3.50 refuses to build with older Android build tools: it needs Gradle 9.3.1+, AGP 9.1.1+ and Kotlin 2.4.10+, and warns below Gradle 9.5.0, AGP 9.3.1 and Kotlin 2.4.20.

**What it means for Grexa:** all done. Gradle 8.9 → 9.5.0 and AGP 8.7.2 → 9.3.1 in the main upgrade; Kotlin 2.1.0 → 2.4.20 in the Kotlin PR.

:::tip[Seedhi baat]
Android build tools pehle hi update ho chuke hain.
:::

**Status:** ✅ Done, see [Upgrade steps](../steps.md) Steps 4–5 and [Kotlin and NDK](../package-upgrades.md)

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/android-build-tool-minimum-versions)

## Stricter Android Intent verification

**Affects Grexa**

**In one line:** An **Intent** is Android's message for "open this app/screen". In release builds, Flutter now ignores the special extras `route` and `dart_entrypoint` unless the Intent comes from the app itself, so other apps cannot push our app to a hidden screen.

**What it means for Grexa:** our native Android code never sends these extras. Links into the app come through normal deep links (`<intent-filter>` for `https://` and `app://` in `AndroidManifest.xml`), which still work. Nothing to change; deep links are on the QA list anyway.

:::tip[Seedhi baat]
Bahar ki apps ab chupke se hamari app ki koi bhi screen nahi khol sakti. Hum ye extras use hi nahi karte; deep links pehle jaise chalenge, bas ek baar check karna hai.
:::

**Status:** 🔍 Check deep links on Android

[Read the official note →](https://docs.flutter.dev/release/breaking-changes/stricter-android-entrypoint-intent-verification)
