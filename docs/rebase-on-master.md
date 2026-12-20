---
sidebar_position: 6
title: "Rebase on master"
description: How to move the upgrade branches onto a newer master, and how to resolve each kind of conflict.
---

# Rebase on master

While the upgrade is in review, `master` keeps getting new commits. This page shows how to move the upgrade branches on top of the new `master`, and how to fix the conflicts that come.

## Concepts you need

**Rebase.** Takes your commits and replays them, one by one, on top of a newer `master`. The result looks as if you had started your work from the new `master`. Each replayed commit gets a **new hash**.

**Stacked branches.** The upgrade is split into several branches, each built on the one below it. `git rebase --update-refs` rebases the top branch and moves every branch in between with it, so one command moves the whole stack.

**Conflict.** When `master` and your commit changed the same lines, Git stops and asks you to pick. You fix the file, then continue.

**`--force-with-lease`.** A rebase rewrites history, so a normal push is refused. `--force-with-lease` pushes anyway, but **refuses** if someone else pushed to that branch in the meantime, so nobody's work is overwritten.

**Generated files.** `*.g.dart`, `*.freezed.dart` and the l10n files are written by tools (`build_runner`, `gen-l10n`), not by people. They are never merged by hand: you make them again with the tool.

## Steps

### 1. Make backup tags

If anything goes wrong, you can go back to the old branch tips:

```bash
for b in <every branch in the stack>; do
  git tag -f backup/pre-rebase-$(echo $b | tr / -) $b
done
```

### 2. Rebase from the top branch

```bash
git checkout master && git pull --ff-only origin master
git checkout <top branch of the stack>
git rebase --update-refs master
```

### 3. Resolve conflicts

| Conflict in | Do this | Why |
|---|---|---|
| `*.g.dart`, `*.freezed.dart` | Take either side, finish the rebase, then run `fvm dart run build_runner build` | They are generated. `master` may have made them with an older generator (for example Freezed 3) and we with a newer one (Freezed 4). Running the tool makes them correct for both changes |
| l10n generated files | Merge the `.arb` files, then run `fvm flutter gen-l10n` | Same reason: the `.arb` files are the source |
| `pubspec.lock` | Take one side, then run `fvm flutter pub get` | The lock file is made from `pubspec.yaml`. If `pubspec.yaml` merged cleanly, `pub get` writes the right lock |
| Normal Dart files | Merge by hand. Keep **both** changes, and apply the upgrade's rule to `master`'s new code | `master`'s change is a real feature or fix. Copying back our old version would lose it |

To continue after fixing a conflict:

```bash
git add <files>
git rebase --continue
```

For generated files, the commands are:

```bash
git checkout --theirs -- <conflicted generated files>
fvm flutter pub get
fvm dart run build_runner build
```

**Example: a normal Dart file.** `master` rewrote the Add customer radios into a helper that still used `groupValue` / `onChanged` on each `RadioListTile`. Our upgrade had moved radios to `RadioGroup`. Taking our old block would have lost `master`'s new design, so `RadioGroup` was applied again on `master`'s code:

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

**Example: taking master's side.** `master` changed the contacts permission to use `permission_handler` (`Permission.contacts.request()`), while our upgrade had changed the same line to the `flutter_contacts` 2.6.4 API. `master`'s version no longer uses `flutter_contacts` in that file, so our change was not needed there and we took `master`'s.

**Check files that merged without a conflict too.** Git can merge two changes cleanly that still do not fit together. For example, `master` added an `await` in a provider that the upgrade had changed for Riverpod 3. The merged file kept both, and the `ref` was read **before** the `await`, so it is safe on Riverpod 3. Read such files once.

### 4. Check generated files on each branch

After the rebase, run on each branch tip:

```bash
fvm flutter gen-l10n
fvm dart run build_runner build
git status
```

`git status` should show **no changed files**. If `build_runner` changes a `.g.dart` file, an earlier commit edited a provider without running `build_runner`. Put the fix into the commit that last changed that provider's source:

```bash
git commit --fixup=<commit> <files>
GIT_SEQUENCE_EDITOR=true git rebase -i --autosquash --update-refs <branch below>
```

### 5. Analyze and push

```bash
fvm flutter analyze
git push --force-with-lease origin <every branch in the stack>
```

`fvm flutter analyze` should show **0 errors** on every branch.

:::warning[Teammates with these branches checked out]
After a force-push, do **not** `git pull`. Run this instead, once per branch (it throws away the local copy of that branch, so commit or stash first):

```bash
git fetch origin && git checkout <branch> && git reset --hard origin/<branch>
```
:::

:::tip[Seedhi baat]
Pehle backup tag banao, phir top branch se `git rebase --update-refs master` chalao. Generated files kabhi haath se merge mat karo, `build_runner` se dobara banao. Normal Dart files mein dono changes rakho. End mein analyze karke `--force-with-lease` se push karo.
:::
