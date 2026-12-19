---
sidebar_position: 5
title: "PR: go_router 18 and lint fixes"
description: go_router 16 → 18 to fix the Customer → Booking → Customer crash, analyzer warnings cleaned up without changing behaviour, and the booking card that opens the customer profile.
---

# PR: go_router 18 and lint fixes

**Branch:** `chore/flutter-3.50-go-router-and-lints`, on top of `chore/flutter-3.50-version-changes` ([Flutter version changes](./version-changes/index.md)). The PR targets that branch.

**Rule:** same as before: the app must behave the same. Where a lint's own suggestion would change behaviour, we did not apply it and say why.

## The commits

| # | Commit | What |
|---|---|---|
| 1 | `2a7616e3a` Chore -> go_router 18 for cross-shell key fix | go_router 16.1.0 → 18.2.1, shell observer setup |
| 2 | `c14ff917b` Chore -> fix analyzer warnings and safe lints | 242 automatic fixes + 3 by hand |
| 3 | `5de26a0d4` Chore -> fix only_use_keep_alive_inside_keep_alive | 9 lines in 3 files |
| 4 | `5b28c6809` Feat -> booking card opens customer profile | Tap the customer card on booking details |

**Result:** `fvm flutter analyze` issues 348 → **95**, still 0 errors. Dev APK builds. Checked on the Android emulator.

## Commit 1: go_router 18

### The crash

**In one line:** go_router is the package that moves between screens. Our app has several **shells**: a shell is a frame (app bar, bottom bar) that stays while the screens inside it change. Customers and Bookings each have their own shell.

**What crashed:** going **Customer → Booking → Customer** opens the Customers shell a second time on top of the Bookings shell. go_router 16 gave both copies the same internal keys and failed with:

```text
!keyReservation.contains(key)
```

**The fix:** go_router 18.1.1: *"Fixes `ShellRoute` page and navigator key collisions when pushing between nested shell routes."*

```diff title="pubspec.yaml"
-  go_router: ^16.0.0
+  go_router: ^18.2.0
```

`pub get` resolved **18.2.1**. go_router 18.0.0 itself *"Migrates to material_ui and cupertino_ui"* and needs Flutter 3.44+, so it only works after the [Flutter version changes](./version-changes/index.md) PR.

### Two side effects, handled

**1. A shell copy cannot share observers.** An *observer* is a listener that is told about every screen change; ours send screen-view analytics (WebEngage, Clarity, Firebase). go_router 18 can build a **second copy** of the Customers or Bookings shell, and the same observer objects cannot listen to two navigators at once (Flutter asserts `observer.navigator == null`). So these two shells get no observers of their own:

```dart title="lib/src/routing/app_router.dart (Customers and Bookings shells)"
buildObservedShellRoute(
  observers: const [],
  notifyRootObserver: true,
  …
)
```

Their screens are still tracked: `notifyRootObserver: true` passes their screen changes to the app's main (root) observers.

**2. go_router 17 changed who hears shell screen changes.** go_router 17.0.0, **breaking change**: *"`ShellRoute`'s navigating changes notify `GoRouter`'s observers by default"* (new `notifyRootObserver`, default `true`). Our other shells already have their own analytics observers, so with the new default every shell screen would be reported **twice** (shell + root), and the root `routeObserver` would see shell screens it never saw before. To keep go_router 16 behaviour, every other shell sets `notifyRootObserver: false`:

```diff title="lib/src/routing/app_router.dart"
   ShellRoute buildObservedShellRoute({
     …
     List<NavigatorObserver>? observers,
+    bool notifyRootObserver = false,
   }) {
     return ShellRoute(
       navigatorKey: navigatorKey,
       observers: observers ?? buildAnalyticsObservers(),
+      notifyRootObserver: notifyRootObserver,
```

```diff title="lib/src/routing/app_router.dart (main tabs)"
         StatefulShellRoute.indexedStack(
+          notifyRootObserver: false,
```

| Shell | Tracked by | Same as go_router 16? |
|---|---|---|
| Main tabs and every other shell | its own analytics observers, once | Yes |
| Customers, Bookings | the root observers, once | Same events, now through the root |

:::tip[Seedhi baat]
Customer → Booking → Customer pe crash go_router 18 se theek hua. Naye go_router mein screens do baar track ho sakti thi, isliye har shell pe `notifyRootObserver` set kiya, taaki tracking pehle jaisi ek hi baar ho.
:::

**Checked:** Android emulator: Customers → customer → booking → booking details → customer profile, back and forth several times. No `keyReservation` error, no `observer.navigator` assertion.

**Status:** ✅ Done

## Commit 2: analyzer warnings and safe lints

**In one line:** the analyzer flags code that is unused, repeated or written the long way. We fixed only the kinds whose fix gives **exactly the same behaviour**.

**How:** with Dart's own fix tool, limited to these codes (so it cannot touch anything else):

```bash
fvm dart fix --apply --code=unused_import --code=duplicate_import --code=unnecessary_import \
  --code=unnecessary_underscores --code=unnecessary_null_comparison … lib
```

Result: `242 fixes made in 203 files`.

| Lint | Fixes | What it means | Example |
|---|---|---|---|
| `unnecessary_import` | 146 | An import that another import already brings | Riverpod 3 packages export more than before |
| `unnecessary_underscores` | 53 | Since Dart 3.8, `_` can be used for every unused parameter | `(_, __) =>` → `(_, _) =>` |
| `unused_import` | 17 | Import not used at all | line removed |
| `invalid_null_aware_operator` | 5 | `?.` on a value that can never be null | `bodyXs?.copyWith` → `bodyXs.copyWith` |
| `duplicate_import` | 5 | Same import twice | line removed |
| `unnecessary_null_comparison` | 2 (+1 by hand) | `!= null` on a value that can never be null (always true) | see below |
| `unnecessary_null_in_if_null_operators` | 2 | `x ?? null` is just `x` | `toIso8601String() ?? null` → `toIso8601String()` |
| `prefer_const_constructors` | 2 | Widget can be `const` | `Text("Recent Calls")` → `const Text(…)` |
| 10 others (1 each) | 10 | Cast, `!`, braces, string `+`, `final` field, child order, function type syntax | `'/' + x.join('/')` → `'/${x.join('/')}'` |

**Example (`org_expiry_provider.dart`):** `gracePeriod` cannot be null at this point (checked a few lines above), so the extra check was always true:

**Before**

```dart title="lib/src/features/org_expiry/data/org_expiry_provider.dart"
final gracePeriodDate = gracePeriod != null
    ? DateTime(gracePeriod.year, gracePeriod.month, gracePeriod.day)
    : null;
return gracePeriodDate != null && gracePeriodDate.isBefore(todayDate);
```

**After**

```dart title="lib/src/features/org_expiry/data/org_expiry_provider.dart"
final gracePeriodDate = DateTime(
  gracePeriod.year,
  gracePeriod.month,
  gracePeriod.day,
);
return gracePeriodDate.isBefore(todayDate);
```

**Fixed by hand:**

| Where | Fix |
|---|---|
| `retargeting_screen.dart` | Removed `final data = snapshot.data ?? …`, never used, only reads a value |
| `view_sale.dart` | Removed `DateTime? pendingAmountDueDate;`, never used (the callback has its own parameter of the same name) |
| `manage_employees_widget.dart` | Inside `if (selfUser != null)`, `enabled: selfUser == null` is always `false`, so written as `enabled: false` |

**Left as they are (the fix would change behaviour):**

| Warning | Why we kept it |
|---|---|
| `add_customer_shell.dart`: field `_currentRoute` never read | Setting it calls `RouteHelper.findRoute(…)!`, which fills a route cache and throws on a missing route. Removing it changes behaviour |
| `lead_disposition_update_body.dart`: `invalid_annotation_target` on `@JsonSerializable(includeIfNull: false)` | The generator **does** use it: the `.g.dart` writes `'status': ?instance.status` (skips nulls). Removing it would send `null` fields to the backend |
| `business_information_widget.dart`: `_addSocialMediaLink` never used | Its only caller is commented out (line 565), so the feature is parked. Deleting it is a product decision |
| 49 `avoid_print` | Changing `print` changes what is logged where |
| 19 `no_leading_underscores_for_local_identifiers`, 10 `avoid_types_as_parameter_names` | Fixes are renames; `AGENTS.md` asks not to rename existing variables in an unrelated PR |

:::tip[Seedhi baat]
Sirf wahi lint theek kiye jinse app ka kaam bilkul nahi badalta: faltu imports, faltu null checks, `__` → `_`. Jo badalne se behaviour badalta, wo chhod diye aur wajah likh di.
:::

**Status:** ✅ Done

## Commit 3: keepAlive providers reading short-lived providers

**The warning (riverpod_lint):**

```text
If a provider is declared as `keepAlive`, it can only use providers that are also declared as `keepAlive`.
Either stop marking this provider as `keepAlive` or mark the used provider as `keepAlive` too
```

**In one line:** a `keepAlive` provider lives as long as the app; a normal `@riverpod` provider is destroyed when nobody uses it. The lint warns when a long-lived one uses a short-lived one, because it may hold on to something that was destroyed.

**Why it appeared now:** `riverpod_lint` used to run through `custom_lint` and never showed in `flutter analyze`. Since [Riverpod 3](./riverpod-3.md) it runs inside the analyzer. The code was the same before.

**Where (9 lines):**

| keepAlive provider | Reads these short-lived providers |
|---|---|
| `getApiClient` (`api_client.dart`) | `selectedOrg`, `connectivityService` |
| `appStartup` (`app_startup.dart`) | `connectivityService`, `authRepository`, `isLoggedIn`, `callPopupQueueService`, `balanceController` |
| `contactBook` (`contact_book.dart`) | `sanitizePhone` |

**Why not the lint's two suggestions:**

| Suggestion | What would change |
|---|---|
| Make the 7 read providers `keepAlive` | They would be built once and never again. `selectedOrg` and `isLoggedIn` would keep their first value; `AuthRepository` would keep its first API client after an API URL switch or logout |
| Remove `keepAlive` from these 3 | `appStartup` would run more than once; the shared API client would be rebuilt |

**The fix that keeps the meaning:** these 3 providers only make **one-time reads** (`ref.read`, never `watch`). Inside a provider, `ref.read(x)` already reads from the app's container and links no lifetimes. Writing it as `ref.container.read(x)` says that directly, so no keepAlive provider depends on a short-lived one:

**Before**

```dart title="lib/src/api/api_client.dart"
final selectedOrg = ref.read(selectedOrgProvider);
final connectivityService = ref.read(connectivityServiceProvider);
```

**After**

```dart title="lib/src/api/api_client.dart"
final selectedOrg = ref.container.read(selectedOrgProvider);
final connectivityService = ref.container.read(connectivityServiceProvider);
```

Same value, same moment, same lifetimes. The objects that keep a reference (`SanitizePhone`, `AuthRepository`) already hold the container, not a `ref`, since [Riverpod 3, Part B](./riverpod-3.md#part-b-crash-1-ref-used-after-its-provider-was-disposed).

:::tip[Seedhi baat]
Lint ke dono suggestion app ka behaviour badalte. Ye providers sirf ek baar value padhte hain, isliye wahi padhai `ref.container.read` se ki. Value aur lifetime same, warning khatam.
:::

**Checked:** all 9 warnings gone; Android emulator logged-in cold start (`appStartup`) → Home, user identified.

**Status:** ✅ Done

## Commit 4: booking card opens the customer profile

**What:** on **Booking details**, tapping the customer card opens that customer's profile. If the booking has no customer id, the tap does nothing (no broken page).

```dart title="lib/src/features/bookings/presentations/widgets/booking_details_content.dart"
onTap: customerId == null || customerId.isEmpty
    ? null
    : () => context.pushNamed(
          CustomerRoutes.customerProfile.name,
          pathParameters: {'id': customerId},
        ),
```

`booking_customer_details_section.dart` gets an `onTap` and wraps the card in a `GestureDetector`. This is the same change as the earlier branch `feat/booking-card-customer-profile` (`19d3cd84c`). It needs commit 1, because this link is exactly the Booking → Customer path that crashed on go_router 16.

**Note for review:** this is a `Feat` in a PR of `Chore` commits; it is here on purpose because it depends on the go_router fix.

**Checked:** Android emulator: Booking details → tap customer → Customer profile, several times, no errors.

**Status:** ✅ Done
