---
sidebar_position: 1
title: FVM
description: What FVM is and how the Grexa app uses it to run Flutter 3.50.0 on one branch only.
---

# FVM (Flutter Version Management)

**In one line:** FVM lets each project, or each branch, use its own Flutter version.

## The problem it solves

Normally there is one Flutter installed on a laptop. If we upgrade it to 3.50.0, every branch builds with 3.50.0, including `master` and release branches that are not ready for it.

## How it works

- Many Flutter versions are kept side by side in `~/fvm/versions/` (for example `3.32.8` and `3.50.0`).
- A small file `.fvmrc` in the project says which one this project uses.
- `fvm flutter …` reads `.fvmrc` and runs that version. Plain `flutter …` still runs the global one.
- `fvm use` creates `.fvm/flutter_sdk`, a link to the right version on your machine. This link is personal, so `.fvm/` goes in `.gitignore`.

## In Grexa

| | `master` | `feat/flutter-3.50-upgrade` |
|---|---|---|
| `.fvmrc` | none | `"flutter": "3.50.0"` |
| Command | `flutter …` | `fvm flutter …` |
| Version | 3.32.8 (global) | 3.50.0 |

Switching branches automatically switches the Flutter version, because `.fvmrc` comes with the branch.

## How to explain it to someone

> We keep the old and the new Flutter on the laptop at the same time. A file in the branch says which one to use, so the upgrade branch uses the new one and everything else stays on the old one.

:::tip[Seedhi baat]
FVM se ek hi laptop par do Flutter versions rehte hain. Branch ki `.fvmrc` decide karti hai kaunsa chalega. Upgrade branch par hamesha `fvm flutter` chalao.
:::

## Official links

- FVM docs: https://fvm.app/documentation/getting-started/configuration
