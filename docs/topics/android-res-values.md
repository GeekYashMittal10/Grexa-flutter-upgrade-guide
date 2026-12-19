---
sidebar_position: 6
title: resValue
description: What an Android resource and resValue are, how the Grexa app name comes from them, and why AGP 9 needs resValues turned on.
---

# resValue (app name per flavor)

**In one line:** `resValue` creates an Android resource from the build file at build time, without writing an XML file. Grexa uses it to give the `prod` and `dev` apps different names.

## 1. What an Android "resource" is

In an Android app, text, colors and images are not written inside the code. They live in separate files called **resources**, and are used by name.

For example, the name under the app icon on the phone comes from here:

```xml title="android/app/src/main/AndroidManifest.xml (line 24)"
<application android:label="@string/app_name" ...>
```

`@string/app_name` means: **find the string resource called `app_name` and use its value here.**

## 2. Where that value is normally written

Normally in a file `res/values/strings.xml`:

```xml
<string name="app_name">Grexa</string>
```

**Grexa has no such file.** `app_name` is not defined in any `res` folder.

## 3. Where Grexa's value comes from: `resValue`

Grexa has two flavors: `prod` (the real app) and `dev` (the testing app). Their names must be different, so that both can be installed on one phone and told apart. So the name is given **in the build file**:

```groovy title="android/app/build.gradle"
prod {
    resValue "string", "app_name", "Grexa"
}
dev {
    resValue "string", "app_name", "Grexa Dev"
}
```

Read it as: *"while building, create a **string** resource named **app_name** with the value **Grexa**."*

```text
prod build → app_name = "Grexa"      → phone shows "Grexa"
dev build  → app_name = "Grexa Dev"  → phone shows "Grexa Dev"
```

## 4. Why the build failed

`resValue` is an AGP **feature** with an on/off switch (`android.defaults.buildfeatures.resvalues`):

| | Switch default |
|---|---|
| AGP 8.7.2 (before) | **On**: nothing to write |
| AGP 9.3.1 (now) | **Off**: each module that needs it must turn it on |

Our flavors still use `resValue`, but the switch is now off, so AGP stops:

```text
Product Flavor prod contains custom resource values, but the feature is disabled.
```

## 5. The fix

Turn the switch back on, only in the `app` module, because only `app` uses it:

```diff title="android/app/build.gradle"
     buildFeatures {
         buildConfig true
+        resValues true
     }
```

AGP's notes recommend turning it on only in the modules that need it, instead of for the whole project in `gradle.properties`.

Removing the `resValue` lines instead would leave `app_name` undefined, and `@string/app_name` in the manifest would break.

## How to explain it to someone

> The app's name ("Grexa" or "Grexa Dev") is created by the build file using `resValue`. The new Android build plugin switched that feature off by default, so we switched it back on with one line. Users see no difference; the name stays the same.

:::tip[Seedhi baat]
Grexa ka app naam `strings.xml` mein nahi, build file mein `resValue` se banta hai. AGP 9 ne ye feature default band kar diya, isliye `resValues true` likh ke on kiya. Naam wahi rahega.
:::

## Official links

- AGP 9.0 release notes (`android.defaults.buildfeatures.resvalues`: true → false): https://developer.android.com/build/releases/agp-9-0-0-release-notes
- App resources overview: https://developer.android.com/guide/topics/resources/providing-resources
- String resources: https://developer.android.com/guide/topics/resources/string-resource
- Build variants and flavors: https://developer.android.com/build/build-variants
