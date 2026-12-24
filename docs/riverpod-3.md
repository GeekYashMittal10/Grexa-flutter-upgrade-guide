---
sidebar_position: 3
title: "Riverpod 3"
description: Why code generation broke on Flutter 3.50, the move to Riverpod 3, Freezed 4 and build_runner 2.17, and the runtime crashes Riverpod 3 caused and how we fixed them.
---

# Riverpod 3

On Flutter 3.50, `build_runner` stopped working. Fixing it needed Riverpod 3, and Riverpod 3 then caused two crashes. This page explains each problem and the fix. Every fix keeps the app behaving as before.

## Concepts you need

| Word | Meaning |
|---|---|
| **Code generation / `build_runner`** | We write `@riverpod` and `@freezed`, and `build_runner` writes the rest of the code into `.g.dart` / `.freezed.dart` files |
| **Generator** | The package that does that writing: `riverpod_generator`, `freezed`, `json_serializable`, `envied_generator` |
| **analyzer** | The Dart package that reads our code. Every generator uses it to understand our classes |
| **Provider** | A Riverpod object that creates and holds a value (a repository, a controller, some state) |
| **`ref`** | What a provider gets to read other providers: `ref.read(...)`, `ref.watch(...)` |
| **Auto-dispose** | `@riverpod` providers are deleted when nothing listens to them any more. `keepAlive: true` providers live for the whole app |
| **`ProviderContainer`** | The place where all providers of the app live. Every `ref` belongs to one container |
| **`ref.mounted`** | `true` while the provider still exists, `false` after it was disposed |

## 1. `build_runner` crashes on Flutter 3.50

### Error kya tha

`fvm dart run build_runner build` crashes on Flutter 3.50. Before it crashes, it **deletes** every `.g.dart` and `.freezed.dart` file. So nobody can add or change a provider or a Freezed model.

### Kyun hua

1. Flutter 3.50 ships **Dart 3.14**.
2. Our generators (Riverpod 2.6, Freezed 3) use **analyzer 7**.
3. analyzer 7 is too old to read the Dart 3.14 SDK, so every generator fails.
4. `fvm flutter pub outdated` shows no small update that fixes it. The generator versions that support a newer analyzer (13–14) are the **next major versions**: Riverpod 3, Freezed 4.

So the only way to get code generation working again is the major upgrade.

### Solution kya hai

**1. New package versions** in `pubspec.yaml`:

| Package | Before | After |
|---|---|---|
| `flutter_riverpod`, `riverpod` | 2.6.1 | 3.5.0 |
| `riverpod_annotation` | 2.6.1 | 4.0.8 |
| `riverpod_generator` | 2.6.5 | 4.0.10 |
| `riverpod_lint` | 2.6.5 | 3.2.0 |
| `custom_lint` | 0.7.6 | removed |
| `freezed` | 3.1.0 | 4.0.3 |
| `json_serializable` | 6.9.5 | 6.15.2 |
| `json_annotation` | 4.9.0 | 4.12.0 |
| `build_runner` | 2.5.4 | 2.17.2 |
| `envied_generator`, `envied` | 1.1.1, 1.2.0 | 1.3.11 |

**2. Dart language 3.8.** The new `json_serializable` writes `?value` in the generated `toJson` code. That syntax needs Dart language 3.8, but our `pubspec.yaml` said 3.6:

```text
'websiteUrl': ?instance.websiteUrl,
              ^
This requires the 'null-aware-elements' language feature to be enabled.
```

```diff title="pubspec.yaml"
-  sdk: ">=3.6.0 <4.0.0"
+  sdk: ">=3.8.0 <4.0.0"
```

3.8 is the lowest version that works. Flutter 3.50 already has Dart 3.14, so nothing else changes.

**3. `riverpod_lint` is now an analyzer plugin.** It no longer needs `custom_lint`. Its hints now show in `fvm flutter analyze` and in the IDE:

```diff title="analysis_options.yaml"
+plugins:
+  riverpod_lint: ^3.2.0
+
 analyzer:
-  plugins:
-    - custom_lint
```

**4. Keep the old provider names.** After the upgrade, `fvm flutter analyze` showed about 1040 errors like *Undefined name `currentUserNotifierProvider`*. The new `riverpod_generator` cuts `Notifier` from the end of the name, so class `CurrentUserNotifier` would make `currentUserProvider`. Renaming every use would touch hundreds of files, so we tell the generator to keep the old names:

```yaml title="build.yaml (new file)"
targets:
  $default:
    builders:
      riverpod_generator:
        options:
          provider_name_strip_pattern: ""
```

**5. Small code fixes** for the last errors:

| Error | Why | Fix |
|---|---|---|
| `valueOrNull` isn't defined | Removed in Riverpod 3. `.value` now does what `valueOrNull` did | `.valueOrNull` → `.value` |
| `StateProvider` isn't defined | Moved to a legacy import | `import 'package:flutter_riverpod/legacy.dart';` |
| `dateOfBirth` isn't defined | Freezed 4 does not allow `final` in the constructor | Remove `final` in `customer_editable_info_model.dart` |
| Undefined name `_` in `app.dart` | In Dart 3.8, `_` means "ignore this", it is no longer a variable | `(_, child)` → `(context, child)` |

**6. Turn off auto-retry.** Riverpod 3 retries a failed provider automatically (up to 10 times). Riverpod 2 did not. To keep the old behaviour, we turned it off where all app providers live:

```diff title="lib/src/common/widgets/app_restart_widget.dart"
-  ProviderContainer _container = ProviderContainer();
+  ProviderContainer _container = ProviderContainer(retry: _noRetry);
+
+  static Duration? _noRetry(int retryCount, Object error) => null;
```

After this, `build_runner` works and `fvm flutter analyze` shows 0 errors.

:::tip[Seedhi baat]
Flutter 3.50 ka Dart naya hai, purane generators usse padh nahi paate the, isliye `build_runner` crash hota tha. Naye generators sirf Riverpod 3 / Freezed 4 ke saath aate hain, to major upgrade karna pada. Provider ke naam aur retry behaviour purane jaise rakhe.
:::

## 2. Crash: `ref` used after its provider was disposed

### Error kya tha

On an Android phone, with a logged-in user, right at app start:

```text
Cannot use the Ref of authRepositoryProvider after it has been disposed.
```

### Kyun hua

1. `authRepositoryProvider` is auto-dispose. The `AuthRepository` class **saves the `ref`** it was created with:

   ```dart title="auth_repository.dart"
   class AuthRepository {
     Ref ref;
     AuthRepository(this.ref) { … }
   }

   @riverpod
   AuthRepository authRepository(Ref ref) {
     return AuthRepository(ref);
   }
   ```

2. At app start we call `await ref.read(authRepositoryProvider).initializeUser();`. `ref.read` creates the provider but does not listen to it. Nobody listens, so Riverpod disposes it at the end of the frame.
3. `initializeUser()` is still running. It waits for API calls, then uses the saved `ref` again.
4. **Riverpod 2:** a disposed `ref` still worked, so this was fine. **Riverpod 3:** using a disposed `ref` throws.

It showed only for a logged-in user, because only then do the start-up API calls take long enough for the provider to be disposed in between.

22 classes save a provider's `ref` this way (`AuthRepository`, `AuthController`, `AddSaleController`, `BalanceController`, `MediaUploaderService`, …).

### Solution kya hai

Save the provider's **container** instead of the `ref`. The container is where all providers live, and it is never disposed while the app runs. It has the same `read`, `invalidate`, `refresh` and `listen` methods, so every `ref.read(…)` line inside the class stays the same:

```diff title="auth_repository.dart (same in 22 classes)"
 class AuthRepository {
-  Ref ref;
+  ProviderContainer ref;
 ...
 @riverpod
 AuthRepository authRepository(Ref ref) {
-  return AuthRepository(ref);
+  return AuthRepository(ref.container);
 }
```

This is what Riverpod 2 effectively did: a disposed `ref` read from the container.

| Other option | Why not |
|---|---|
| Make these providers `keepAlive: true` | Changes behaviour: one instance would live forever. `AuthRepository` would keep an old API client after logout or an API URL switch |
| `ref.keepAlive()` inside every async method | Does not help classes that saved the repository earlier: the provider is already disposed when the method runs |

:::tip[Seedhi baat]
Class ne `ref` save kar liya tha, provider band ho gaya, phir bhi class usko use kar rahi thi. Riverpod 2 chup tha, Riverpod 3 error deta hai. `ref` ki jagah container save kiya, jo kabhi band nahi hota.
:::

## 3. Crash: "which may be scoped"

### Error kya tha

On web, in organisation search during login:

```text
Bad state: The provider `authControllerProvider` depends on `chatAgentConfigNotifierProvider`,
which may be scoped. Yet `chatAgentConfigNotifierProvider` is not part of
`authControllerProvider`'s `dependencies` list.
```

### Kyun hua

1. Writing `dependencies:` on a provider marks it as **scoped**: a provider that can be replaced inside a nested `ProviderScope`.

   ```dart title="chat_agent_config_notifier.dart"
   @Riverpod(keepAlive: false, dependencies: [])
   class ChatAgentConfigNotifier …
   ```

2. Riverpod 3 checks at runtime that every provider that reads a scoped provider also lists it. Riverpod 2 did not check this.
3. 30 providers in Grexa had `dependencies:`. But the app **never replaces a provider in a nested `ProviderScope`**. So these lists did nothing in Riverpod 2, and crash in Riverpod 3.
4. `fvm flutter analyze` showed 191 `provider_dependencies` warnings: 191 places that could crash like this.

### Solution kya hai

Remove `dependencies:` from those 30 providers. `keepAlive` stays the same:

```diff
-@Riverpod(dependencies: [OrgConfigNotifier])
+@riverpod
 …
-@Riverpod(keepAlive: true, dependencies: [])
+@Riverpod(keepAlive: true)
```

The `provider_dependencies` warnings went from 191 to 0. The rule in `AGENTS.md` that told us to add these lists was changed too: only add `dependencies:` if the provider is replaced in a nested `ProviderScope`.

:::tip[Seedhi baat]
`dependencies:` likhne se provider "scoped" ban jaata hai, aur Riverpod 3 uske liye sakht check karta hai. Hum scoped providers use hi nahi karte, to 30 jagah se `dependencies:` hata diya.
:::

## 4. Same problem in other places: `state` after `await`

Riverpod 2 ignored `state = …` on a disposed notifier. Riverpod 3 throws. So we searched every notifier and async provider for `ref` or `state` used after an `await`:

| Found | Fix |
|---|---|
| `SpeechToTextNotifier` sets `state` after `await` and inside speech callbacks | `if (!ref.mounted) return;` before each |
| `weInitializeAndUserIdentify` reads another provider after an `await` | Read through the container: `ref.container.read(...)` |

The rule for new code: after every `await` in a notifier, check `if (!ref.mounted) return;` before using `ref` or `state`.

Two more errors of this kind were found later while testing the Customers screens: see [Riverpod 3 fixes from testing](./riverpod-3-fixes.md). The GBP post editor error and the fix for every controller with the same problem: see [Riverpod 3: disposed ref fixes](./riverpod-3-disposed-ref-fixes.md).

## Behaviour that changes in Riverpod 3

| Change | Effect on Grexa |
|---|---|
| Failed providers are retried automatically | Turned off, see Solution 1.6 |
| Widgets that are not visible stop getting provider updates | A hidden tab updates when it is shown again. Riverpod has no way to turn this off |
| Reading a failed provider throws `ProviderException` with the original error inside | A `catch` that checks the error type may need `e.exception` |

## New analyzer hints

`riverpod_lint` now runs inside `fvm flutter analyze`, so some hints show up that were hidden before (they only showed with `dart run custom_lint`). For example `only_use_keep_alive_inside_keep_alive`. The code did not change. These are fixed on [go_router and lints](./go-router-and-lints.md).

## Watch out: `dart format`

With `sdk: ">=3.8.0"`, `dart format` uses Dart's newer "tall" style. Formatting all of `lib/` would change 1088 of 2267 files. Format only the lines you change, not whole files.
