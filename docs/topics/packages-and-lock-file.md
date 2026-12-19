---
sidebar_position: 2
title: Packages and the lock file
description: What pubspec.yaml, pubspec.lock and pub get are, and why Flutter 3.50 changed 13 packages by itself.
---

# Packages and the lock file

**In one line:** `pubspec.yaml` says which packages we want, `pubspec.lock` records the exact versions we got, and `pub get` fills the lock file.

## The three pieces

| Piece | What it is | Who edits it |
|---|---|---|
| `pubspec.yaml` | Our wish list, with ranges: `intl: ^0.20.2` means "0.20.2 or newer, below 0.21" | We do |
| `pubspec.lock` | The exact versions picked: `intl 0.20.3` | `pub get` does |
| `pub get` | Reads the wish list, finds versions that fit everyone, writes the lock file | We run it |

The lock file is committed so every developer and CI gets the same versions.

## Why the lock file changed without us touching `pubspec.yaml`

Flutter itself is also a package, and it has its own wish list. Flutter 3.50.0 asks for newer versions of a few packages than 3.32.8 did:

| Package | Flutter 3.50.0 asks for | We had |
|---|---|---|
| `material_color_utilities` | exactly `0.13.0` | 0.11.1 |
| `meta` | `^1.19.0` | 1.16.0 |
| `vector_math` | `^2.4.3` | 2.1.4 |
| `intl` (through `flutter_localizations`) | `^0.20.3` | 0.20.2 |

So `pub get` had to move them up. 13 packages changed in total, plus one new one, `listen`. We did not choose any of them.

## The lines we ignore

- `205 packages have newer versions incompatible with dependency constraints`: newer versions exist, but our `pubspec.yaml` ranges do not allow them. That is information, not an error.
- Lines starting with `!`: packages we force with `dependency_overrides`. These are already on `master`.

## `analysis_options.yaml` change

Flutter 3.50's `pub get` also adds `build/**`, `android/**`, `ios/**` and `web/**` to the analyzer's exclude list. Those folders hold build output and native code, not our Dart code. If we remove the lines, the next `pub get` adds them again, so we keep them.

## How to explain it to someone

> The new Flutter needs slightly newer versions of a few helper packages. Running `pub get` downloaded them and wrote the new versions down. We did not upgrade anything ourselves.

:::tip[Seedhi baat]
`pubspec.yaml` hum likhte hain, `pubspec.lock` `pub get` likhta hai. Flutter 3.50 ko kuch packages ke naye versions chahiye the, isliye lock file badli.
:::

## Official links

- Dependencies and version ranges: https://dart.dev/tools/pub/dependencies
- `pub get`: https://dart.dev/tools/pub/cmd/pub-get
- Lock file: https://dart.dev/tools/pub/glossary#lockfile
