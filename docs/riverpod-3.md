---
sidebar_position: 3
title: "PR 2: Riverpod 3"
description: Riverpod 3, Freezed 4 and build_runner so code generation works on Flutter 3.50, plus the runtime crashes Riverpod 3 caused and how they were fixed without changing behaviour.
---

# PR 2: Riverpod 3

**Branch:** `chore/riverpod-3`, created on top of `chore/flutter-3.50-package-upgrades` ([PR 1](./package-upgrades.md)), so it also has the Kotlin and NDK commits. The PR targets PR 1.

**Goal:** make `build_runner` work on Flutter 3.50 **without changing what the app does**. Every fix below keeps the old behaviour; where Riverpod 3 forces a change, it is listed under "Behaviour that changes".

## The steps

| # | Step | Result |
|---|---|---|
| A | Upgrade Riverpod / Freezed / build_runner and make the app compile | ✅ 0 errors |
| B | Crash 1 on a phone: `Cannot use the Ref of authRepositoryProvider after it has been disposed` | ✅ Fixed |
| C | Crash 2 on web: `authControllerProvider depends on chatAgentConfigNotifierProvider, which may be scoped` | ✅ Fixed |
| D | Same class of problem, found by scanning: notifiers and providers that use `ref` / `state` after an `await` | ✅ Fixed |
| E | `AGENTS.md` rule that caused crash 2 | ✅ Updated |

## Why this PR exists

**Problem:** on Flutter 3.50, `build_runner` crashes. Our generators (Riverpod 2.6, Freezed 3) use analyzer 7, which cannot read the Dart 3.14 SDK. Before it crashes, it deletes every `.g.dart` / `.freezed.dart` file. So nobody can add or change a provider or a Freezed model.

**Why only a major upgrade fixes it:** `fvm flutter pub outdated` shows all these packages as *Resolvable = Current*, so no minor bump exists that supports a newer analyzer. The newest versions need analyzer 13–14:

| Package | Now | New | Why this version |
|---|---|---|---|
| `flutter_riverpod`, `riverpod` | 2.6.1 | 3.5.0 | Needed by `riverpod_generator` 4 |
| `riverpod_annotation` | 2.6.1 | 4.0.8 | Pinned by `riverpod_generator` 4.0.10 |
| `riverpod_generator` | 2.6.5 | 4.0.10 | analyzer `>=13 <15`, `build` 5 |
| `riverpod_lint` | 2.6.5 | 3.2.0 | No longer uses `custom_lint`; it is an analyzer plugin |
| `custom_lint` | 0.7.6 | removed | Not needed by `riverpod_lint` 3.1+ |
| `freezed` | 3.1.0 | 4.0.3 | analyzer 14 |
| `freezed_annotation` | 3.1.0 | 3.1.0 | Unchanged, `freezed` 4.0.3 pins it |
| `json_serializable` | 6.9.5 | 6.15.2 | Needs Dart `^3.12.0`, analyzer `<15` |
| `json_annotation` | 4.9.0 | 4.12.0 | Pinned by `json_serializable` 6.15 |
| `build_runner` | 2.5.4 | 2.17.2 | `build` 5; every generator must allow it |
| `envied_generator`, `envied` | 1.1.1, 1.2.0 | 1.3.11 | Also needs `build` 5 |
| Dart SDK constraint | `>=3.6.0` | `>=3.8.0` | Generated `toJson` code needs language 3.8 (see below) |

**What Grexa code has to change for the compiler** (counted in `lib/`, generated files excluded):

| Breaking change | Grexa | Work |
|---|---|---|
| Generated `XxxRef` types removed, use `Ref` | Already `Ref` everywhere (175 providers) | None |
| `AutoDispose…` types removed | Not used | None |
| `StateProvider` moved to `flutter_riverpod/legacy.dart` | 1 (`onboardingNavHistoryProvider`) | 1 import |
| `.valueOrNull` | 7 uses in 5 files | Fix what the analyzer reports |
| Freezed 4: no `final` in constructor parameters | 1 (`customer_editable_info_model.dart`) | Remove `final` |
| `riverpod_lint` is an analyzer plugin now | `analysis_options.yaml` has `plugins: - custom_lint` | Switch to `plugins: riverpod_lint:` |

**Runtime behaviour that changes** (no compile error, needs testing):

| Change in Riverpod 3 | Effect on Grexa |
|---|---|
| A provider that fails is retried automatically (up to 10 times, 200 ms → 6.4 s) | A failing API call is repeated. Can be turned off with `retry: (retryCount, error) => null` on `ProviderScope` (`main.dart`) and on the `ProviderContainer` in `app_restart_widget.dart` |
| Listeners in widgets that are not visible are paused | Hidden tabs stop updating until shown again |
| Using `ref` / `state` after the provider is disposed throws `UnmountedRefException` | 74 notifier classes; an `await` followed by `state = …` on a closed screen now throws |
| Reading a failed provider throws `ProviderException` (original error inside) | 8 files read `.future`; `catch` blocks that check the error type may need `e.exception` |
| All providers compare state with `==` | Usually no visible change |

## Part A: make code generation work

**1. Packages** (`pubspec.yaml`): the versions in the table above. `fvm flutter pub get` resolved them: analyzer 7.6.0 → 14.8.0, `build` 2.5.4 → 5.0.0, `custom_lint` and its 4 helper packages removed.

**2. `riverpod_lint` as an analyzer plugin** (`analysis_options.yaml`):

```diff title="analysis_options.yaml"
+plugins:
+  riverpod_lint: ^3.2.0
+
 analyzer:
-  plugins:
-    - custom_lint
```

**3. First `build_runner` run failed:**

```text
'websiteUrl': ?instance.websiteUrl,
              ^
This requires the 'null-aware-elements' language feature to be enabled.
```

`json_serializable` 6.10+ writes `?value` (null-aware elements) in `toJson`. That needs Dart language **3.8**, but `pubspec.yaml` said `sdk: ">=3.6.0"`, so our code was read as Dart 3.6.

```diff title="pubspec.yaml"
-  sdk: ">=3.6.0 <4.0.0"
+  sdk: ">=3.8.0 <4.0.0"
```

3.8 is the lowest version that works. Flutter 3.50 ships Dart 3.14, so nothing else changes for the build.

**4. Second run:** ✅ `Built with build_runner/aot in 62s`. No generated file was deleted. One warning asked for `json_annotation` `^4.12.0` (it said `^4.9.0`), so that line was raised too. `--delete-conflicting-outputs` is no longer needed: build_runner 2.17 always does it.

**5. `fvm flutter analyze`: 1040 errors.** Almost all were *Undefined name `currentUserNotifierProvider`* (and other `…NotifierProvider`). `riverpod_generator` 3 changed the default `provider_name_strip_pattern` to `Notifier$`, so class `CurrentUserNotifier` now makes `currentUserProvider`. Renaming every use would touch hundreds of files, so we keep the old names:

```yaml title="build.yaml (new file)"
targets:
  $default:
    builders:
      riverpod_generator:
        options:
          provider_name_strip_pattern: ""
```

**6. The last 9 errors**, fixed by hand:

| Error | Fix |
|---|---|
| `dateOfBirth` isn't defined (Freezed 4 ignores `final` in the constructor) | `final DateTime? dateOfBirth,` → `DateTime? dateOfBirth,` in `customer_editable_info_model.dart` |
| `valueOrNull` isn't defined (7 places, 5 files) | `.valueOrNull` → `.value`. In Riverpod 3, `value` does what `valueOrNull` did: the previous value during loading/error, else `null` (riverpod 3.5.0 source, `async_value.dart`) |
| `StateProvider` isn't defined | Import `package:flutter_riverpod/legacy.dart` in `onboarding/utils/constants.dart` |
| Undefined name `_` in `app.dart` | With language 3.8, `_` is a wildcard and cannot be used as a variable: `builder: (_, child)` + `MediaQuery.of(_)` → `(context, child)` + `MediaQuery.of(context)` |

**7. Auto-retry turned off,** so the app behaves as before. All app providers live in the `ProviderContainer` of `AppRestartWidget` (the root `ProviderScope` only wraps it):

```diff title="lib/src/common/widgets/app_restart_widget.dart"
-  ProviderContainer _container = ProviderContainer();
+  ProviderContainer _container = ProviderContainer(retry: _noRetry);
+
+  static Duration? _noRetry(int retryCount, Object error) => null;
 ...
-      _container = ProviderContainer();
+      _container = ProviderContainer(retry: _noRetry);
```

### Result of Part A

- `fvm flutter analyze`: ✅ **0 errors**
- `fvm flutter build apk --flavor dev -t lib/main_dev.dart`: ✅ `Built build/app/outputs/flutter-apk/app-dev-release.apk (125.4MB)`

**Analyzer changes compared with `feat/flutter-3.50-upgrade`:**

| Rule | Before | After | Why |
|---|---|---|---|
| `only_use_keep_alive_inside_keep_alive` (warning) | 0 | 9 | `riverpod_lint` now runs inside `flutter analyze`; before, its lints only showed with `dart run custom_lint`. Hidden before, not new |
| `avoid_public_notifier_properties` | 0 | 2 | Same |
| `unnecessary_import` | 4 | 146 | Riverpod 3 packages export more, so some imports are now repeats |
| `unnecessary_underscores` | 0 | 53 | Language 3.8: `(_, __)` can be `(_, _)` |
| `invalid_annotation_target` (warning) | 49 | 1 | Fixed by the new `json_serializable` / Freezed |
| `require_trailing_commas` | 99 | 0 | Language 3.8 |
| `analysis_options_deprecated_plugins` (warning) | 1 | 0 | `custom_lint` plugin removed |

## Part B: crash 1, `ref` used after its provider was disposed

**Where:** Android phone, logged-in user, right at app start.

**Error (red screen):**

```text
Cannot use the Ref of authRepositoryProvider after it has been disposed. This typically happens if:
- A provider rebuilt, but the previous "build" was still pending and is still performing operations.
  You should therefore either use `ref.onDispose` to cancel pending work, or
  check `ref.mounted` after async gaps or anything that could invalidate the provider.
- You tried to use Ref inside `onDispose` or other life-cycles.
```

**Why it happens, step by step:**

1. `authRepositoryProvider` is auto-dispose (`@riverpod`). The `AuthRepository` class **stores the `ref`** it was created with:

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

2. App start calls `await ref.read(authRepositoryProvider).initializeUser();` (`app_startup.dart`). `ref.read` creates the provider but does not listen to it, so Riverpod disposes it at the end of the frame.
3. `initializeUser()` / `setupNecessaryDataForApp()` keep running: they `await` API calls, then call `ref.read(...)` again on the stored `ref`.
4. **Riverpod 2:** a disposed `ref` still read from the app's `ProviderContainer`, so this worked. **Riverpod 3:** it throws `UnmountedRefException`.

On the simulator the user was logged out, start-up finished quickly, and the crash did not show. On a logged-in phone the longer API calls hit it.

**How many places:** 22 classes store a provider's `Ref` this way (repositories, controllers and services such as `AuthRepository`, `AuthController`, `AddSaleController`, `BalanceController`, `MediaUploaderService`, `OnboardingOrchestrator`, `SanitizePhone`, `FormValidation`, …). Two more files store a `WidgetRef`; those are not affected.

**Fix, with the same behaviour as before:** store the provider's **container** instead of the `ref`. `Ref.container` is public in Riverpod 3 (`ref.dart`: *"The ProviderContainer that this provider is associated with"*), and `ProviderContainer` has the same `read`, `invalidate`, `refresh` and `listen` methods. So every `ref.read(…)` line inside the class stays exactly the same and reads from the same place it did in Riverpod 2.

```diff title="lib/src/features/authentication/data/auth_repository.dart (same in 22 classes)"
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

The field keeps its name (`ref`), so no other line in the class changes. After the type change, `fvm flutter analyze` showed exactly 23 errors, all of the form *"The argument type 'Ref' can't be assigned to the parameter type 'ProviderContainer'"* at the place the class is created, and nothing else. That proves none of these classes used anything a container cannot do (`watch`, `onDispose`).

**Why not the other options:**

| Option | Why not |
|---|---|
| Make these providers `keepAlive: true` | Changes behaviour: one instance would live for the whole app. `AuthRepository` caches `userApiClient` in its constructor, so after an API URL switch or logout it would keep the old client |
| `ref.keepAlive()` inside every async method | Fails for instances that were stored earlier (for example `AuthController` keeps `_authRepository` from its constructor): that provider is already disposed when the method runs |

## Part C: crash 2, scoped providers

**Where:** web (Chrome), organisation search during login.

**Error (red box):**

```text
Bad state: The provider `authControllerProvider` depends on `chatAgentConfigNotifierProvider`,
which may be scoped. Yet `chatAgentConfigNotifierProvider` is not part of
`authControllerProvider`'s `dependencies` list.
```

**Why:** writing `dependencies:` on a provider marks it as **scoped**: a provider that can be overridden in a nested `ProviderScope`.

```dart title="chat_agent_config_notifier.dart"
@Riverpod(keepAlive: false, dependencies: [])
class ChatAgentConfigNotifier …
```

Riverpod 3 checks at runtime that every provider reading a scoped provider also lists it. Riverpod 2 did not. That is why `fvm flutter analyze` showed **191 `provider_dependencies` warnings** after Part A: 191 places that could crash like this.

**The real cause:** 30 providers in 28 files declared `dependencies:`, but the app **never overrides a provider in a nested `ProviderScope`**. The only `overrides:` are in `test/routing/route_diagnostics_test.dart`, on the top-level scope, which does not need `dependencies`. So the lists did nothing in Riverpod 2 and crash in Riverpod 3.

**Fix:** remove `dependencies:` from those 30 annotations:

```diff
-@Riverpod(dependencies: [OrgConfigNotifier])
+@riverpod
 …
-@Riverpod(keepAlive: true, dependencies: [])
+@Riverpod(keepAlive: true)
 …
-@Riverpod(keepAlive: false, dependencies: [])
+@riverpod
```

`keepAlive` values are unchanged (`keepAlive: false` is the default of `@riverpod`). `posthog_initialize.dart` imported `user_identify_provider.dart` only for its `dependencies` list, so that import was removed too.

**Result:** `provider_dependencies` warnings 191 → **0**.

## Part D: other `ref` / `state` use after an `await`

We scanned every notifier class and every async functional provider for `ref` or `state` used after an `await`.

**What Riverpod 2 did:** setting `state` on a disposed notifier did nothing (riverpod 2.6.1 `element.dart`, `setState`: stores the value and notifies listeners; a disposed provider has none). **Riverpod 3** throws. So the change with the same meaning is: skip the work when the provider is gone.

| Found | Fix |
|---|---|
| `SpeechToTextNotifier`: `state = …` after `await service.initialize()`, `await service.stopListening()`, and inside the speech callbacks | `if (!ref.mounted) return;` before each. In `onResult` only the state update is skipped; `onResult(text)` is still called, as before |
| `AudioFileHandler` | Nothing: it already checks `if (_disposed) return;` after every `await` |
| `weInitializeAndUserIdentify` (auto-dispose, read with `.future` and no listener) reads `userIdentifyProvider` after `await EventClient.initializeWebEngage()` | That one read goes through the container: `ref.container.read(userIdentifyProvider(…))`, what Riverpod 2 effectively did |
| `appStartup` | Nothing: `keepAlive: true`, never disposed while running |

## Part E: `AGENTS.md`

Its Riverpod rule said *"Declare generated-provider dependencies when a provider depends on another generated provider that can be disposed."* That rule created the 30 lists in Part C. It now says not to add `dependencies:` unless the provider is overridden in a nested `ProviderScope`, and to check `ref.mounted` after an `await`.

## Result

### Watch out: `dart format` now uses the new style

With `sdk: ">=3.8.0"`, `dart format` uses the "tall" style of Dart 3.7+. Run on all of `lib/`, it would change **1088 of 2267 files**. We did **not** run it; our edits match the old style. After this merges, anyone who formats a whole file (for example *format on save*) gets unrelated line changes in their diff. This needs a team decision (one big format PR, or format only changed lines).

## Behaviour that changes (cannot be turned off)

Riverpod 3 pauses listeners of widgets that are not visible (`TickerMode`), and its docs say *"There is currently no way to disable this behavior globally"*. A hidden tab updates when it is shown again.

## Checked on the Android emulator

`fvm flutter run --flavor dev -t lib/main_dev.dart` on the Pixel 10 emulator (debug), after Parts B–D:

| Flow | Result |
|---|---|
| Fresh install → login screen | ✅ |
| Login → activate agent → Home | ✅ APIs `200 OK`, user identified (the `weInitializeAndUserIdentify` path from Part D) |
| Home ↔ Customers tabs | ✅ |
| Red errors, `UnmountedRefException`, `Bad state` in the log | None |

## Still to test on a device

| Check | Why |
|---|---|
| Logged-in cold start on Android and iOS | Crash 1 (Part B) |
| Login → organisation search on web | Crash 2 (Part C) |
| Every screen that uses one of the 22 classes: add sale, view sale, add lead, lead disposition, hot leads, add customer, notification settings, balance, WhatsApp comms, media picker and upload, onboarding, growth agent, in-app review | Part B |
| Voice input: start, stop, close the screen while listening | Part D |
| Switch tabs, come back, data still updates | Paused listeners |

**Status:** ✅ Builds, analyzer clean, ⏳ device QA