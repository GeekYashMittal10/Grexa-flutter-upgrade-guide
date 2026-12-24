---
sidebar_position: 6.5
title: "Riverpod 3: disposed ref fixes"
description: The GBP post Save crash, why Riverpod 3 throws "Cannot use the Ref after it has been disposed", and the fix we applied to every controller with the same problem.
---

# Riverpod 3: disposed ref fixes

While testing the GBP post editor, **Save** showed a red error. The cause was the same as the [Customers error](./riverpod-3-fixes.md#1-customer-profile-notifier-used-after-it-was-disposed): code that uses a provider after Riverpod has already deleted it. So we searched the whole app for this pattern and fixed every place that could hit it.

Riverpod 2 hid this problem. Riverpod 3 throws an error. That is why we only see it after the [Riverpod 3 upgrade](./riverpod-3.md).

## Concepts you need

| Word | Meaning |
|---|---|
| **Auto-dispose** | A `@riverpod` provider is deleted when nothing listens to it. `ref.watch` and `ref.listen` count as listening. `ref.read` does not |
| **Disposed** | The provider was deleted. Its `ref` and its notifier must not be used any more |
| **Notifier** | The class that holds a provider's state. We change the state with `state = …` |
| **`ProviderContainer`** | The place where all providers live. It is never disposed while the app runs. `ref.container` gives it to us |
| **Async gap** | Everything after an `await`. The provider can be deleted while we wait |

## 1. GBP post editor: Save shows a red error

### Error kya tha

GBP → open a draft post → edit title or content → **Save**. A red snackbar shows:

```text
Cannot use the Ref of gbpControllerProvider after it has been disposed. This typically happens if:
- A provider rebuilt, but the previous "build" was still pending and is still performing operations.
  You should therefore either use `ref.onDispose` to cancel pending work, or
  check `ref.mounted` after async gaps or anything that could invalidate the provider.
- You tried to use Ref inside `onDispose` or other life-cycles.
  This is not supported, as the provider is already being disposed.
```

### Kyun hua

1. The screen gets the controller with `ref.read`, then waits for `savePost`:

   ```dart title="lib/src/features/gbp/presentation/edit_post_screen.dart"
   final controller = ref.read(gbpControllerProvider);
   ...
   final isSuccessful = await controller.savePost(shouldSchedule: true);
   ```

2. `gbpControllerProvider` is auto-dispose, and `ref.read` does not listen. Nobody listens, so Riverpod deletes the provider, and its `ref` with it.
3. The provider gave the controller a small function that uses its `ref`:

   ```dart title="gbp_controller.dart (provider)"
   () => ref.read(gbpPostNotifierProvider),
   ```

4. `savePost` called that function **after** an `await`:

   ```dart title="gbp_controller.dart (before)"
   await _savePostContent();

   final postState = _getGbpPostState();
   ```

   By then the provider was deleted, so `ref.read` threw.
5. **Riverpod 2:** a deleted `ref` still worked. **Riverpod 3:** it throws.

Riverpod docs, [3.0 migration](https://riverpod.dev/docs/3.0_migration):

> In Riverpod 3.0, using a Ref after its provider has been disposed throws an `UnmountedRefException`.
>
> In Riverpod 2.0, this did not throw.

[What's new in 3.0](https://riverpod.dev/docs/whats_new): *"In 3.0, Riverpod will throw an error if you try to interact with a disposed Ref/Notifier."*

When auto-dispose deletes a provider: [Automatic disposal](https://riverpod.dev/docs/concepts2/auto_dispose).

### Solution kya hai

Read the post **before** the `await`. The post does not change while it is being saved, so the value is the same.

```diff title="lib/src/features/gbp/presentation/gbp_controller.dart"
   Future<bool> savePost({
     required bool shouldSchedule,
   }) async {
-    await _savePostContent();
-
     final postState = _getGbpPostState();
+    await _savePostContent();
```

:::tip[Seedhi baat]
Controller ka provider `ref.read` se liya, kisi ne suna nahi, to Riverpod ne usko delete kar diya. `await` ke baad hum usi deleted `ref` se post padh rahe the. Ab post `await` se pehle padh lete hain.
:::

## 2. Same problem in 9 controllers: notifier saved, used after `await`

### Kyun hua

Many controller providers read a notifier **once** and keep it inside the controller:

```dart title="bookings_controller.dart (before)"
BookingsController(
  ref.read(bookingsRepositoryProvider),
  ref.read(bookingCalendarsNotifierProvider.notifier),
  ...
);
```

Later the controller calls the API and then updates that notifier:

```dart title="bookings_controller.dart"
final calendars = await _bookingsRepository.getBookingCalendars();
_bookingCalendarsNotifier.allBookingCalendars(calendars);
```

If no screen is watching that notifier when the API call finishes, Riverpod has already deleted it. In Riverpod 3 the notifier's `state` setter checks this first and throws the same error:

```dart title="riverpod 3.5.0: lib/src/core/provider/notifier_provider.dart"
set state(StateT newState) {
  final ref = $ref;
  ref._throwIfInvalidUsage();
  ...
}
```

In normal use the screen watches the notifier, so this does not crash today. It does crash as soon as a screen closes during the API call, or a new screen calls the controller without watching the notifier. That is exactly how the Customers and GBP errors happened, so we fixed all of them now.

### Solution kya hai

The controller keeps the **container** instead of the notifier, and reads the notifier fresh every time it needs it. The container is never disposed. The method bodies do not change, because the old field name is now a getter:

```diff title="lib/src/features/bookings/presentations/bookings_controller.dart"
   BookingsController(
     this._bookingsRepository,
-    this._bookingCalendarsNotifier,
+    this._ref,
     this._orgRepository,
 ...
-  final BookingCalendarsNotifier _bookingCalendarsNotifier;
+  final ProviderContainer _ref;
 ...
+  BookingCalendarsNotifier get _bookingCalendarsNotifier =>
+      _ref.read(bookingCalendarsNotifierProvider.notifier);
 ...
     ref.read(bookingsRepositoryProvider),
-    ref.read(bookingCalendarsNotifierProvider.notifier),
+    ref.container,
```

We already use the container this way in 22 classes, see [Riverpod 3 → ref used after its provider was disposed](./riverpod-3.md#2-crash-ref-used-after-its-provider-was-disposed).

Same change in:

| File | Notifier now read fresh |
|---|---|
| `gbp/presentation/gbp_controller.dart` | GBP post, GBP location, media category counts, post idea credits |
| `crm/customers/presentation/controllers/customers_controller.dart` | Customer profile |
| `bookings/presentations/bookings_controller.dart` | Booking calendars |
| `settings/presentation/settings_config_controller.dart` | Setting extras, setting load state |
| `settings/presentation/notification_settings_controller.dart` | Notification preferences |
| `settings/presentation/settings_controller.dart` | Manage employees |
| `campaigns/presentation/campaign_controller.dart` | Campaign info, campaign segments |
| `shared/data/org_item_selector_repository.dart` | All item groups |
| `chats/settings/data/chat_agent_config_provider.dart` | Chat agent config |

`OrgItemsNotifier` and `OrgItemGroupsNotifier` were left as they are, because they are `keepAlive: true` and never deleted.

**Behaviour change.** If nobody is watching the notifier when the API call finishes, the container creates a fresh notifier, the update goes into it, and it is deleted again. So the update is simply not kept. Before, the app crashed. In normal use the screen is watching, so the update is kept as before.

`CustomersController` used `ref.watch(customerProfileNotifierProvider.notifier)` before. That watch is removed. The profile screens watch the notifier themselves, which keeps it alive while they are open.

| Other option | Why not |
|---|---|
| Make these notifiers `keepAlive: true` | Old data (last customer, last campaign, last post) stays in memory for the whole app. `AGENTS.md` allows `keepAlive` only for app-lifetime state |
| Wrap every update in `try/catch` | Hides the error in 20+ places, and the update is still lost |
| `if (!ref.mounted) return;` | Works only inside a notifier. These are plain controller classes |

:::tip[Seedhi baat]
Controller ne notifier ek baar pakad ke rakh liya tha. Screen band hui, notifier delete ho gaya, aur API ke baad controller usi purane notifier ko update kar raha tha, to Riverpod 3 error deta hai. Ab controller container rakhta hai aur har baar fresh notifier padhta hai.
:::

## 3. `ref` used later in a callback

These three places used the provider's `ref` inside code that runs later: a delayed callback, a dialog button, or after an `await`.

| File | What was wrong | Fix |
|---|---|---|
| `routing/app_router.dart` | `Future.delayed(... ref.read(currentUserNotifierProvider.notifier).clearRedirectData())`. The router provider rebuilds when role, plan or onboarding change, so `ref` can be deleted before the delayed callback runs | Read the notifier into a local before `Future.delayed` |
| `entity_feedback/presentation/open_secondary_form_provider.dart` | The dialog's `onSubmit` did `ref.read(feedbackFormControllerProvider(...))` after the dialog was open | Use the `controller` the provider already has. It is the same object |
| `shared/data/user_identify_provider.dart` | `ref.read(orgRepositoryProvider)` after `await PermissionService.getAllPermissionGrantedStatuses()` | Read `orgRepository` with the other reads, before the first `await` |

```diff title="lib/src/routing/app_router.dart"
+        final currentUserNotifier =
+            ref.read(currentUserNotifierProvider.notifier);
         Future.delayed(Duration.zero, () {
-          ref.read(currentUserNotifierProvider.notifier).clearRedirectData();
+          currentUserNotifier.clearRedirectData();
         });
```

:::tip[Seedhi baat]
Jo kaam baad mein chalta hai (delay, dialog button, `await` ke baad), usme `ref` mat use karo. Jo chahiye, pehle hi padh ke local variable mein rakh lo.
:::

## What we checked and found safe

We checked every controller, repository, notifier and async provider in `lib/src/` (not `.g.dart`):

| Kind | Why it is safe |
|---|---|
| Classes that keep `ref.container` (`AddCustomerController`, `AuthController`, `MediaUploaderService`, …) | The container is never disposed |
| Controllers built from plain values (repositories, strings) | No `ref` and no notifier kept inside |
| Notifiers with an `await` (`SpeechToTextNotifier`) | Already check `if (!ref.mounted) return;` |
| Notifiers without an `await` | Nothing can be deleted in the middle |
| `keepAlive: true` notifiers that watch nothing | Never deleted |

`build_runner` was run. The changed `.g.dart` files had only a new hash line, so they were not committed.

## How to test

| Screen | Steps | Expected |
|---|---|---|
| GBP → draft post | Edit title and content → **Save** | Saved, no red error |
| GBP → scheduled post | Edit → back → **Save changes** | Saved, no red error |
| GBP → media | Change a photo's category | Category counts update |
| GBP → post ideas | Create a post from an idea | Credits update |
| Customer profile | Edit name → **Save**, then go back quickly | No error. Profile shows the new name when opened again |
| Bookings | Create, edit, pause a calendar | List updates, no error |
| Settings | Open Settings, change notification preference, add/edit/delete an employee | Values update, no error |
| Settings → item groups | Add, rename, enable/disable a group | List updates |
| Campaigns | Open a campaign, its analytics and messages, edit it | Data shows, no error |
| Chat agent settings | Change a setting | Saved, no error |
| Login with a redirect link | Open a deep link while logged out, log in | Opens the linked screen, no error |
| Feedback form with a second form | Submit the follow-up form | Saved, no error |

## Rule for new code

- Do not keep `ref.read(someProvider.notifier)` inside a controller or repository. Keep `ref.container` and read the notifier when you need it.
- Do not use `ref` after an `await`, in `Future.delayed`, or in a dialog/button callback. Read what you need first, into a local variable.
- Inside a notifier, after an `await`, check `if (!ref.mounted) return;` before using `ref` or `state`.
