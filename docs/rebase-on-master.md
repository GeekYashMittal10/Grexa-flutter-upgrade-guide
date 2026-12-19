---
sidebar_position: 6
title: "Rebase on master (19 Dec 2026)"
description: How the 5-branch stack was moved onto the latest master, which conflicts came, how each was resolved, and the new commit hashes.
---

# Rebase on master (19 Dec 2026)

While the upgrade PRs were open, `master` got 7 new commits. The whole stack of 5 branches was moved on top of the new `master` (`e6bd257f0`) in one go.

:::tip[Seedhi baat]
Master ke 7 commits upgrade ke khilaaf nahi the, har jagah dono changes rakhe. Sirf 3 jagah conflict aaya: contacts permission (master wala liya), Freezed files (`build_runner` se dobara banayi), aur Add customer ke radio (master ke naye code par RadioGroup dobara lagaya). Saari 5 branches par 0 analyze errors, release APK aur iOS build dono chale.
:::

## The 7 commits on master

| Commit | What it did | Touched upgrade files? |
|---|---|---|
| `df8cea426` Logout crash fix (#1366) | `login_via_otp_screen`: `.last` → `.lastOrNull`; `configure_ai_agents`: null plan guard | Yes, only imports on our side |
| `a5e59c98f` Exclude suggested data (#1344) | 4 onboarding models get `@JsonKey(includeToJson: false)`, generated with Freezed 3 | Yes, generated files |
| `9fd0feef6` WebEngage web event fix (#1368) | `EventClient` WebEngage code from static to instance, read through `eventClientProvider` | Yes, Riverpod 3 file |
| `e846574de` Offering step min 5 (#1332) | ARB text, validator, widget, `pubspec` version 2.52.0+178 | Yes, l10n and `pubspec.yaml` |
| `7925144cf` Contacts permission via permission_handler (#1363) | `FlutterContacts.requestPermission()` → `Permission.contacts.request()` | Yes, `flutter_contacts` 2.6.4 file |
| `78b05014e` Paid customer amount compulsory (#1345) | `add_customer_widget` redesigned, radios moved to `_buildRadioListTile()` with `groupValue` | Yes, RadioGroup file |
| `e6bd257f0` Meetings step reload on resume (#1335) | `WidgetsBindingObserver` reloads meetings when the app comes back | Only imports |

## How it was done

Backup tags first, so the old tips can always come back:

```bash
for b in feat/flutter-3.50-upgrade chore/flutter-3.50-package-upgrades chore/riverpod-3 \
         chore/flutter-3.50-version-changes chore/flutter-3.50-go-router-and-lints; do
  git tag -f backup/pre-rebase-$(echo $b | tr / -) $b
done
```

Then one rebase from the top branch. `--update-refs` moves the 4 branches in between too:

```bash
git checkout master && git pull --ff-only origin master
git checkout chore/flutter-3.50-go-router-and-lints
git rebase --update-refs master
```

## The 3 conflicts

### 1. `permission_service.dart` (commit "flutter_contacts 2.6.4")

| | Code |
|---|---|
| Ours | `FlutterContacts.permissions.request(PermissionType.read)` (2.6.4 API) |
| Master | `Permission.contacts.request()` from `permission_handler`, opens Settings when permanently denied |

**Took master's version.** It no longer imports `flutter_contacts` in this file, so our API change is not needed there. `PERMISSION_CONTACTS=1` is already in `ios/Podfile`. Our 2.6.4 change in `contact_book.dart` stays.

### 2. Onboarding Freezed / `.g.dart` files (commit "Riverpod 3, Freezed 4")

Master's files were generated with **Freezed 3**, ours with **Freezed 4**. Generated files are never merged by hand:

```bash
git checkout --theirs -- <conflicted generated files>
fvm flutter pub get
fvm dart run build_runner build
```

Only the 7 conflicted files changed. Check: the `suggested…` fields appear only in `fromJson`, not in `toJson`, so master's change came through.

### 3. `add_customer_widget.dart` (commit "Radio to RadioGroup")

Master rewrote the radios into a helper that still uses `groupValue` / `onChanged` on each `RadioListTile`. Copying our old block back would have lost master's new design, so RadioGroup was applied again on master's code:

**Before (master)**

```dart
Widget _buildRadioListTile(String title, AddCustomerMode value) {
  ...
  child: RadioListTile(
    value: value,
    groupValue: addCustomerMode,
    selected: isSelected,
    ...
    onChanged: (value) {
      setState(() {
        addCustomerMode = value as AddCustomerMode;
      });
    },
  ),
```

**After**

```dart
RadioGroup<AddCustomerMode>(
  groupValue: addCustomerMode,
  onChanged: (value) {
    setState(() {
      addCustomerMode = value as AddCustomerMode;
    });
  },
  child: Row(
    spacing: Sizes.p12,
    children: [
      Expanded(child: _buildRadioListTile(context.localized.lead, AddCustomerMode.lead)),
      Expanded(child: _buildRadioListTile(context.localized.paid_customer, AddCustomerMode.paidCustomer)),
    ],
  ),
),
```

The helper lost `groupValue` and `onChanged`.

### Merged without conflict, checked by hand

`we_initialize_and_user_identify_provider.dart` now has both: master's `await ref.read(eventClientProvider).initializeWebEngage()` (reads `ref` **before** the `await`, so it is safe on Riverpod 3) and our `ref.container.read(userIdentifyProvider(...))` after it.

## An old mistake found on the way

After the rebase, `build_runner` changed 5 `.g.dart` files on the top branch, only the debug hash line:

```text
-    r'6a973a478efd3ca32e15f61ba48ce2f26444386d';
+    r'892fb84b849f64e10ef6ed1c7ad6059690d723aa';
```

The pre-rebase branch had the same stale hashes: the "safe lints" and "keepAlive" commits edited providers without running `build_runner`. Each fix went into the commit that last changed that provider's source:

| File | Folded into |
|---|---|
| `api_client.g.dart`, `app_startup.g.dart`, `contact_book.g.dart` | Chore -> fix only_use_keep_alive_inside_keep_alive |
| `org_expiry_provider.g.dart` | Chore -> fix analyzer warnings and safe lints |
| `app_router.g.dart` | Chore -> go_router 18 for cross-shell key fix |

```bash
git commit --fixup=<commit> <files>
GIT_SEQUENCE_EDITOR=true git rebase -i --autosquash --update-refs chore/flutter-3.50-version-changes
```

## Checks

| Check | Result |
|---|---|
| `fvm flutter gen-l10n` + `fvm dart run build_runner build` on each branch tip (not on the base branch) | ✅ no file changed |
| `fvm flutter analyze` on all 5 tips | ✅ 0 errors |
| Top branch vs pre-rebase top branch | ✅ only master's 7 commits differ |
| Release APK (dev) on a phone | ✅ works |
| iOS IPA, uploaded to TestFlight | ✅ 2.52.4 (178) ready for internal testing |

Pushed with:

```bash
git push --force-with-lease origin feat/flutter-3.50-upgrade chore/flutter-3.50-package-upgrades \
  chore/riverpod-3 chore/flutter-3.50-version-changes chore/flutter-3.50-go-router-and-lints
```

## New commit hashes

Hashes in the other pages are from **before** this rebase. Use this table to find the new one.

| Old | New | Commit |
|---|---|---|
| `efa435ec2` | `8f8730f94` | Chore -> Pin Flutter 3.50.0 with FVM |
| `3678c27ab` | `8711bca1c` | Chore -> Resolve packages on Flutter 3.50.0 |
| `2b0fadfe9` | `bc1400643` | Chore -> Gradle 9.5.0 for Flutter 3.50 |
| `4ef9e1661` | `3d2a1f9ba` | Chore -> Android Gradle Plugin 9.3.1 for Flutter 3.50 |
| `0693de16a` | `73baa82ab` | Fix -> Enable resValues for AGP 9 flavor app names |
| `4529515a5` | `732a4d5c0` | Fix -> file_picker 10.3.10 for AGP 9 JVM target |
| `5aaebc64b` | `0696dda19` | Fix -> compileSdk 35 for insta_assets_crop and cronet_http on AGP 9 |
| `91aba227f` | `0c44a86da` | Fix -> webengage_flutter_android 2.1.0 for AGP 9 |
| `b9d9d8f69` | `38741e34d` | Fix -> Crashlytics Gradle plugin 3.0.8 and google-services 4.6.0 for Gradle 9 |
| `38424236e` | `a134a58cf` | Chore -> iOS 15 minimum for Flutter 3.50 |
| `32324b387` | `42e7fc575` | Fix -> Disable Swift Package Manager to avoid duplicate WebEngage |
| `254f66508` | `e37354022` | Fix -> Migrate iOS app to UIScene for iOS 27 |
| `a7661e983` | `815d86ed3` | Fix -> flutter_contacts 2.6.4 for UIScene start-up crash |
| `36cdcd644` | `b6b4b0175` | Chore -> CI on Flutter 3.50.0 |
| `79715f1c7` | `88d24ec52` | Fix -> FlutterFire 4.x for AGP 9 R8 strict keep rules |
| `1d44a9123` | `dbad613f5` | Chore -> Kotlin Gradle Plugin 2.4.20 |
| `90dbbe262` | `375445694` | Chore -> NDK 28.2.13676358 |
| `035a71641` | `efc8a5552` | Chore -> Riverpod 3, Freezed 4 and build_runner for Flutter 3.50 |
| `c9baabbff` | `f9592d6d1` | Chore -> Flutter 3.32: remove synthetic-package from l10n.yaml |
| `ad5dabee7` | `89786cf35` | Chore -> Flutter 3.35: Radio to RadioGroup, TickerMode.getValuesNotifier |
| `6511f68ad` | `42b544221` | Chore -> Flutter 3.38: keep SnackBar with action auto-dismissing |
| `922dc9831` | `0904fc4cd` | Chore -> Flutter 3.44: cacheExtent to scrollCacheExtent |
| `faa1cf7b7` | `b8e954826` | Chore -> Flutter 3.50: material_ui and cupertino_ui, Matrix4 |
| `2a7616e3a` | `6c7ed7c2b` | Chore -> go_router 18 for cross-shell key fix |
| `c14ff917b` | `6148dd13d` | Chore -> fix analyzer warnings and safe lints |
| `5de26a0d4` | `f294743ea` | Chore -> fix only_use_keep_alive_inside_keep_alive |
| `5b28c6809` | `91862524a` | Feat -> booking card opens customer profile |

**Status:** ✅ Done, all 5 branches pushed
