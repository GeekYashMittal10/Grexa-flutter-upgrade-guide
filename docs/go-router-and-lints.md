---
sidebar_position: 5
title: "go_router 18 and lint fixes"
description: go_router 16 → 18 to fix the Customer → Booking → Customer crash, analyzer warnings cleaned up without changing behaviour, and the booking card that opens the customer profile.
---

# go_router 18 and lint fixes

This page has four parts:

1. go_router 18: fixes a crash when going Customer → Booking → Customer
2. Safe lint fixes: analyzer warnings fixed without changing behaviour
3. keepAlive providers: a new Riverpod warning, fixed without changing behaviour
4. Booking card opens the customer profile

After all four, `fvm flutter analyze` goes from 348 issues to **95**, still 0 errors.

## 1. go_router 18: Customer → Booking → Customer crash

### Concepts you need

| Word | Meaning |
|---|---|
| **go_router** | The package that moves between screens in our app |
| **Shell** | A frame (app bar, bottom bar) that stays on screen while the screens inside it change. Customers and Bookings each have their own shell |
| **Key** | An internal ID Flutter gives each navigator and page. Two things on screen must never share one |
| **Observer** | A listener that is told about every screen change. Ours send screen-view analytics (WebEngage, Clarity, Firebase) |
| **Root observer** | The app's main observers, at the top level, outside every shell |

### Error kya tha

Going **Customer → Booking → Customer** crashed:

```text
!keyReservation.contains(key)
```

### Kyun hua

1. Customer → Booking opens the Bookings shell on top of the Customers shell.
2. Booking → Customer then opens the Customers shell **a second time**, on top of the Bookings shell.
3. go_router 16 gave both copies of the Customers shell the **same internal keys**.
4. Flutter does not allow two things with the same key, so it crashed.

### Solution kya hai

go_router fixed this in 18.1.1: *"Fixes `ShellRoute` page and navigator key collisions when pushing between nested shell routes."*

```diff title="pubspec.yaml"
-  go_router: ^16.0.0
+  go_router: ^18.2.0
```

`pub get` resolved **18.2.1**. go_router 18 itself uses `material_ui` / `cupertino_ui` and needs Flutter 3.44+, so it only works after the [Flutter version changes](./version-changes/index.md).

The new go_router brought two side effects. Both are handled so analytics stays the same as before.

**Side effect 1: a shell copy cannot share observers.**

- go_router 18 can now build a **second copy** of the Customers or Bookings shell.
- One observer object can listen to only one navigator at a time. With two copies, Flutter fails with `observer.navigator == null`.
- So these two shells get **no observers of their own**, and pass their screen changes up to the root observers instead (`notifyRootObserver: true`). Their screens are still tracked.

```dart title="lib/src/routing/app_router.dart (Customers and Bookings shells)"
buildObservedShellRoute(
  observers: const [],
  notifyRootObserver: true,
  …
)
```

**Side effect 2: go_router 17 changed who hears shell screen changes.**

- Since go_router 17, every shell **also** tells the root observers about its screen changes, by default (`notifyRootObserver` defaults to `true`).
- Our other shells already have their own analytics observers. With the new default, every screen in them would be reported **twice**: once by the shell, once by the root.
- So every other shell sets `notifyRootObserver: false`, which is the go_router 16 behaviour:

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

| Shell | Tracked by | Same as before? |
|---|---|---|
| Main tabs and every other shell | Its own analytics observers, once | Yes |
| Customers, Bookings | The root observers, once | Same events, now through the root |

:::warning
Keep `observers: const []` on the Customers and Bookings shells. Without it, Customer → Booking → Customer crashes again with `observer.navigator == null`.
:::

:::tip[Seedhi baat]
Customer → Booking → Customer pe crash go_router 18 se theek hua. Naye go_router mein screens do baar track ho sakti thi, isliye har shell pe `notifyRootObserver` set kiya, taaki tracking pehle jaisi ek hi baar ho.
:::

## 2. Safe lint fixes

### Concepts you need

**Analyzer / lint.** `flutter analyze` reads the code and flags things that are unused, repeated or written the long way. Each kind of warning has a name (a "lint"), for example `unused_import`.

**`dart fix`.** Dart's own tool that fixes some lints automatically. With `--code=…` it fixes only the lints you name, nothing else.

### What we fixed

We fixed only the kinds whose fix gives **exactly the same behaviour**:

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

**Example:** `gracePeriod` cannot be null at this point (checked a few lines above), so the extra check was always true:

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

### What we left, and why

| Warning | Why we kept it |
|---|---|
| `add_customer_shell.dart`: field `_currentRoute` never read | Setting it calls `RouteHelper.findRoute(…)!`, which fills a route cache and throws on a missing route. Removing it changes behaviour |
| `lead_disposition_update_body.dart`: `invalid_annotation_target` on `@JsonSerializable(includeIfNull: false)` | The generator **does** use it: the `.g.dart` writes `'status': ?instance.status` (skips nulls). Removing it would send `null` fields to the backend |
| `business_information_widget.dart`: `_addSocialMediaLink` never used | Its only caller is commented out, so the feature is parked. Deleting it is a product decision |
| 49 `avoid_print` | Changing `print` changes what is logged where |
| 19 `no_leading_underscores_for_local_identifiers`, 10 `avoid_types_as_parameter_names` | Fixes are renames of existing variables, which `AGENTS.md` asks not to do |

:::tip[Seedhi baat]
Sirf wahi lint theek kiye jinse app ka kaam bilkul nahi badalta: faltu imports, faltu null checks, `__` → `_`. Jo badalne se behaviour badalta, wo chhod diye aur wajah likh di.
:::

## 3. keepAlive providers reading short-lived providers

### Concepts you need

| Word | Meaning |
|---|---|
| **keepAlive provider** | Lives as long as the app. Built once |
| **Normal `@riverpod` provider** | Destroyed when nobody uses it, built again when needed |
| **`ref.watch`** | Read a value **and** rebuild when it changes. Links the two providers' lifetimes |
| **`ref.read`** | Read the value once, right now. No link |
| **`ref.container`** | The app's container, where all providers live |

### Error kya tha

`fvm flutter analyze` showed 9 new warnings from `riverpod_lint`:

```text
If a provider is declared as `keepAlive`, it can only use providers that are also declared as `keepAlive`.
Either stop marking this provider as `keepAlive` or mark the used provider as `keepAlive` too
```

| keepAlive provider | Reads these short-lived providers |
|---|---|
| `getApiClient` (`api_client.dart`) | `selectedOrg`, `connectivityService` |
| `appStartup` (`app_startup.dart`) | `connectivityService`, `authRepository`, `isLoggedIn`, `callPopupQueueService`, `balanceController` |
| `contactBook` (`contact_book.dart`) | `sanitizePhone` |

### Kyun hua

1. The lint warns when a long-lived provider uses a short-lived one, because it may hold on to something that was already destroyed.
2. The code is the same as before. Only the **lint is new in `flutter analyze`**: `riverpod_lint` used to run through `custom_lint` and never showed there. Since [Riverpod 3](./riverpod-3.md) it runs inside the analyzer.
3. These 3 providers only do **one-time reads** (`ref.read`, never `watch`). A one-time read links no lifetimes, so there is no real problem. The lint just cannot tell.

### Solution kya hai

| Option | What would happen |
|---|---|
| Make the 7 read providers `keepAlive` (lint's suggestion) | They would be built once and never again. `selectedOrg` and `isLoggedIn` would keep their first value; `AuthRepository` would keep its first API client after an API URL switch or logout |
| Remove `keepAlive` from these 3 (lint's suggestion) | `appStartup` would run more than once; the shared API client would be rebuilt |
| **Read from `ref.container`** | ✅ Picked. Same value, same moment, same lifetimes |

Inside a provider, `ref.read(x)` already reads from the app's container. Writing `ref.container.read(x)` says that directly, so the lint sees that no keepAlive provider depends on a short-lived one:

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

The objects that keep a reference (`SanitizePhone`, `AuthRepository`) already hold the container, not a `ref`, since [Riverpod 3](./riverpod-3.md#2-crash-ref-used-after-its-provider-was-disposed).

:::tip[Seedhi baat]
Lint ke dono suggestion app ka behaviour badalte. Ye providers sirf ek baar value padhte hain, isliye wahi padhai `ref.container.read` se ki. Value aur lifetime same, warning khatam.
:::

## 4. Booking card opens the customer profile

On **Booking details**, tapping the customer card opens that customer's profile. If the booking has no customer id, the tap does nothing (no broken page).

```dart title="lib/src/features/bookings/presentations/widgets/booking_details_content.dart"
onTap: customerId == null || customerId.isEmpty
    ? null
    : () => context.pushNamed(
          CustomerRoutes.customerProfile.name,
          pathParameters: {'id': customerId},
        ),
```

`booking_customer_details_section.dart` gets an `onTap` and wraps the card in a `GestureDetector`.

It needs part 1: this link is exactly the Booking → Customer path that crashed on go_router 16.
