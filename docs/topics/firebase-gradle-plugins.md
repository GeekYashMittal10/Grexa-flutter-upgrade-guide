---
sidebar_position: 10
title: Firebase Gradle plugins
description: What the google-services and Crashlytics Gradle plugins do, and why Gradle 9 needs newer versions.
---

# Firebase Gradle plugins

**In one line:** two small Firebase plugins run during the Android build: `google-services` reads our Firebase config, and `crashlytics` uploads files that make crash reports readable.

## The two plugins

| Plugin | Job during the build | Set in |
|---|---|---|
| `com.google.gms.google-services` | Reads `google-services.json` and turns it into Android resources, so Firebase knows which project the app belongs to | `android/settings.gradle` |
| `com.google.firebase.crashlytics` | After a release build, uploads the **mapping file** to Firebase. Release builds rename classes to short names (obfuscation); the mapping file turns them back into real names in crash reports | `android/settings.gradle` |

These are **build tools**, not the Firebase libraries inside the app. The app's Crashlytics library (`firebase-crashlytics-ktx`) and the Flutter packages (`firebase_crashlytics`, …) are separate and did not change.

## Why the old Crashlytics plugin broke

Gradle build scripts and many Gradle plugins use **Groovy**, a language that runs on Java. Gradle bundles its own Groovy.

| | Gradle 8.9 (`master`) | Gradle 9.5.0 (branch) |
|---|---|---|
| Groovy inside | 3.x | **4.0** |
| `groovy.util.XmlSlurper` | exists | **removed** (now `groovy.xml.XmlSlurper`) |

Crashlytics plugin 2.8.1 was built against the old name. On Gradle 9 that class does not exist, so the upload task crashes with the class name as the message:

```text
Execution failed for task ':app:uploadCrashlyticsMappingFileDevRelease'.
> groovy/util/XmlSlurper
```

## Why google-services also moved

Crashlytics Gradle plugin **v3** needs:

- Android Gradle plugin **8.1+** (we have 9.3.1)
- google-services Gradle plugin **4.4.1+** (we had 4.3.15)

So both versions change together in `android/settings.gradle`.

## How to explain it to someone

> The newer Gradle removed an old helper class that the Crashlytics build plugin still used, so the build crashed while uploading crash-report files. The newer Crashlytics plugin does not use it. That newer plugin also needs a newer Google services plugin, so we updated both. The Firebase code inside the app is unchanged.

:::tip[Seedhi baat]
Gradle 9 ke andar Groovy 4 hai, jisme `groovy.util.XmlSlurper` hata diya gaya. Purana Crashlytics plugin (2.8.1) usi ko dhoondh raha tha. Crashlytics 3.0.8 lagaya, aur uske liye google-services 4.4.1+ chahiye tha, isliye 4.6.0. App ke andar ka Firebase nahi badla.
:::

## Official links

- Gradle 9 upgrade guide (Groovy 3 → 4): https://docs.gradle.org/current/userguide/upgrading_major_version_9.html
- Upgrade to Crashlytics Gradle plugin v3 (minimum requirements): https://firebase.google.com/docs/crashlytics/upgrade-to-crashlytics-gradle-plugin-v3
- Firebase Android release notes: https://firebase.google.com/support/release-notes/android
- google-services Gradle plugin: https://developers.google.com/android/guides/google-services-plugin
