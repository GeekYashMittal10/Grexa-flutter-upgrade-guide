---
sidebar_position: 6
title: "Riverpod 3 fixes from testing"
description: Two errors found while testing the Customers screens on the Riverpod 3 branch, why Riverpod 3 shows them, and the fix for each.
---

# Riverpod 3 fixes from testing

These two errors showed up while testing the Customers screens on the upgrade branch. Both come from code that was already wrong on `master`. Riverpod 2 hid the problem. Riverpod 3 throws an error instead.

Branch: `fix/customers-riverpod3-ref-fixes` (from `chore/flutter-3.50-go-router-and-lints`).

| # | Error | Where | Fix |
|---|---|---|---|
| 1 | `Cannot use the Ref of customerProfileNotifierProvider after it has been disposed` | Add Lead/Customer → Save, lead status sheet → Save | Repository no longer keeps the notifier. The controller updates it after the API call |
| 2 | `Tried to modify a provider while the widget tree was building.` | Customers list → type in search (web) | Listen to `searchNotifierProvider` directly, not to the derived `searchStateProvider` |

## Concepts you need

| Word | Meaning |
|---|---|
| **Notifier** | A class that holds a provider's state. We change the state with `state = …` |
| **Auto-dispose** | A `@riverpod` provider is deleted when nothing has listened to it for one frame. `ref.watch` and `ref.listen` count as listening. `ref.read` does not |
| **Disposed** | The provider was deleted. Its `Ref` and its notifier must not be used any more |
| **Derived provider** | A provider that only computes a value from another provider, like `searchStateProvider` |
| **`ref.listen`** | Runs a callback every time a provider's value changes |

## 1. Customer profile: notifier used after it was disposed

### Error kya tha

On Add Lead/Customer, tap **Save**. The customer is saved, but the screen shows an error snackbar:

```text
Cannot use the Ref of customerProfileNotifierProvider after it has been disposed.
```

The same happens on the lead status sheet → **Save**.

### Kyun hua

1. `customersRepositoryProvider` read the notifier **once** and saved it inside the repository:

   ```dart title="customers_repository.dart (before)"
   final customerProfileNotifier =
       ref.read(customerProfileNotifierProvider.notifier);
   return CustomersRepository(customerApiClient, customerProfileNotifier);
   ```

2. `CustomerProfileNotifier` is auto-dispose. Only the customer profile screen watches it. On Add Lead/Customer nobody watches it, and `ref.read` does not count as listening, so Riverpod deletes it one frame later.
3. The repository still has the old notifier. After the API call, `updateCustomerBasicInfo` calls `customerProfileNotifier.setCustomerProfile(...)`, which sets `state` on a deleted notifier.
4. **Riverpod 2.6 (`master`):** no error. The update was silently lost.
   **Riverpod 3.5 (branch):** throws `UnmountedRefException`, and the widget's `catch` shows it in the snackbar.

So the bug was already on `master` (the profile update never reached the notifier). Riverpod 3 only made it visible.

Riverpod docs, [3.0 migration](https://riverpod.dev/docs/3.0_migration):

> In Riverpod 3.0, using a Ref after its provider has been disposed throws an `UnmountedRefException`.
>
> In Riverpod 2.0, this did not throw.

And [What's new in 3.0](https://riverpod.dev/docs/whats_new): *"In 3.0, Riverpod will throw an error if you try to interact with a disposed Ref/Notifier."*

When auto-dispose deletes a provider: [Automatic disposal](https://riverpod.dev/docs/concepts2/auto_dispose).

### Solution kya hai

Follow the app's normal flow: **widget → controller → repository → API, result saved to the notifier**. The repository only calls the API. The controller reads the notifier when it needs it and updates it after the API call.

**Repository: no notifier any more**

```diff title="lib/src/features/crm/customers/data/customers_repository.dart"
-  final customerProfileNotifier =
-      ref.read(customerProfileNotifierProvider.notifier);
-  return CustomersRepository(customerApiClient, customerProfileNotifier);
+  return CustomersRepository(customerApiClient);
```

`setCustomerEditableInfo` and the `customerProfileNotifier` field are removed from the repository. `fetchCustomerDetails` only returns the model, and `updateCustomerBasicInfo` only calls the API.

**Add Lead/Customer controller: read the notifier fresh, after the API call**

```diff title="lib/src/features/crm/customers/imports/presentation/controllers/add_customer_controller.dart"
     await ref.read(customersRepositoryProvider).updateCustomerBasicInfo(
           customerId,
           customerProfileBasicInfo,
         );
+    ref
+        .read(customerProfileNotifierProvider.notifier)
+        .setCustomerProfile(customerProfileBasicInfo);
   }
```

**Customers controller: takes over `setCustomerEditableInfo`**

```diff title="lib/src/features/crm/customers/presentation/controllers/customers_controller.dart"
   Future<CustomerModel> getCustomerProfile(String customerId) async {
-    return await customersRepository.fetchCustomerDetails(customerId);
+    final profileData =
+        await customersRepository.fetchCustomerDetails(customerId);
+    setCustomerEditableInfo(profileData);
+    return profileData;
   }
```

`updateCustomerBasicInfo` and `getCustomerWithPhoneNumber` in the same controller also update the notifier after the API call. The controller now reads the notifier fresh from the container each time, see [Riverpod 3: disposed ref fixes](./riverpod-3-disposed-ref-fixes.md#2-same-problem-in-9-controllers-notifier-saved-used-after-await).

`customers_repository.g.dart` and `customers_controller.g.dart` are regenerated by `build_runner` (only the hash line changes).

| Other option | Why not |
|---|---|
| Make `CustomerProfileNotifier` `keepAlive: true` | Hides the error, but the last customer's data stays in memory for the whole app. `AGENTS.md` allows `keepAlive` only for app-lifetime state |
| Wrap the call in `try/catch` and ignore it | The update is still lost, same as on `master` |

:::tip[Seedhi baat]
Repository ne notifier ek baar pakad ke rakh liya tha. Screen band hui, notifier delete ho gaya, phir bhi repository usi purane notifier pe `state` set kar rahi thi. Riverpod 2 chup-chaap update kho deta tha, Riverpod 3 error deta hai. Ab controller API call ke baad fresh notifier padh ke update karta hai.
:::

## 2. Customers search: provider changed while the screen was building

### Error kya tha

On web, Customers list → type in the search bar:

```text
Uncaught (in promise) DartError: Tried to modify a provider while the widget tree was building.
If you are encountering this error, chances are you tried to modify a provider
in a widget life-cycle, such as but not limited to:
- build
- initState
...
    at [_debugCanModifyProviders] (provider_scope.dart:374:7)
    at [_notifyListeners] (element.dart:918:38)
    at ...$NotifierProviderElement.new.setValue (element.dart:525:7)
```

### Kyun hua

1. `customer_groups_filter_widget.dart` listened to the **derived** provider `searchStateProvider`. When the search text changed, it reset the group tab:

   ```dart title="customer_groups_filter_widget.dart (before)"
   ref.listen(searchStateProvider(SearchBarKeys.customerListing),
       (previous, next) {
     final notifier = ref.read(customerListingNotifierProvider.notifier);
     if (next.searchQuery.isNotEmpty) {
       notifier.setSelectedGroupTab('');
     } else {
       notifier.setSelectedGroupTab('all');
     }
   });
   ```

2. `searchStateProvider` only computes a value from `searchNotifierProvider`:

   ```dart title="lib/src/common/widgets/app_search_bar/search_notifier.dart"
   @riverpod
   SearchState searchState(Ref ref, SearchBarKeys searchBarKey) {
     return ref.watch(
       searchNotifierProvider.select(
         (states) => states[searchBarKey] ?? _initialSearchState(searchBarKey),
       ),
     );
   }
   ```

3. Typing sets `searchNotifierProvider`. `searchStateProvider` is not recomputed at that moment, only marked as out of date. It is recomputed when a widget reads it while building.
4. So our `ref.listen` callback runs **during a widget build**, and calls `setSelectedGroupTab(...)`, which changes `customerListingNotifierProvider`.
5. `flutter_riverpod` does not allow changing a provider while widgets are building, so it throws. The check is in `flutter_riverpod` `lib/src/core/provider_scope.dart` (`_debugCanModifyProviders`). We saw it only on the Riverpod 3 branch, not on `master`.

### Solution kya hai

Listen to `searchNotifierProvider` itself. It changes right when the text field's `onChanged` sets the new text, which is a normal callback, not a build. So the listener now runs outside build.

```diff title="lib/src/features/crm/customers/presentation/widgets/customer_groups_filter_widget.dart"
-    ref.listen(searchStateProvider(SearchBarKeys.customerListing),
-        (previous, next) {
+    ref.listen(
+        searchNotifierProvider.select(
+          (states) => (
+            states[SearchBarKeys.customerListing]?.searchQuery ?? '',
+            states[SearchBarKeys.customerListing]?.isSearchMode ?? false,
+          ),
+        ), (previous, next) {
       final notifier = ref.read(customerListingNotifierProvider.notifier);
-      if (next.searchQuery.isNotEmpty) {
+      if (next.$1.isNotEmpty) {
```

**Why we select `isSearchMode` too.** The old listener ran on **any** change of `SearchState`. If we selected only `searchQuery`, tapping the search icon (search mode on, text still empty) would stop resetting the tab to `'all'`. Selecting both keeps the old behaviour.

Riverpod docs on `ref.listen` inside `build`: [Refs](https://riverpod.dev/docs/concepts2/refs) (*"It is safe to use WidgetRef.listen inside the `build` method of a widget."*). The listen call itself was fine. The problem was the provider change inside its callback while widgets were building.

:::tip[Seedhi baat]
Hum ek derived provider ko sun rahe the, jo screen build hote waqt dobara calculate hota hai. Usi waqt listener chal ke dusra provider badal raha tha, aur build ke beech provider badalna allowed nahi hai. Ab seedha asli notifier ko sunte hain, jo text type karte hi badalta hai, build ke bahar.
:::

## How to test

| Screen | Steps | Expected |
|---|---|---|
| Add Lead/Customer | Add a new lead with a name → **Save** | Saved, no error snackbar |
| Customer profile → lead status sheet | Change status → **Save** | Saved, no error snackbar, profile shows the new values |
| Customer profile → edit info | Change name → **Save** | Profile shows the new name |
| Chat detail → edit customer name | Change name → **Save** | Saved, no error |
| Customers list (web and mobile) | Tap search, type a name | No red error. No group tab is selected while text is typed |
| Customers list | Clear the text, close search | Group tab goes back to **All** |

## Rule for new code

- Do not save `ref.read(someProvider.notifier)` inside a repository, service, or any object that lives longer than one call. Read the notifier when you need it, in the controller.
- Do not change a provider from a `ref.listen` on a **derived** provider. Listen to the notifier that actually changes.
- After an `await` in a notifier, check `if (!ref.mounted) return;` before using `ref` or `state` (see [Riverpod 3](./riverpod-3.md#4-same-problem-in-other-places-state-after-await)).

The same error came back on the GBP post editor. That fix, and the search of the whole app for this pattern, is in [Riverpod 3: disposed ref fixes](./riverpod-3-disposed-ref-fixes.md).
