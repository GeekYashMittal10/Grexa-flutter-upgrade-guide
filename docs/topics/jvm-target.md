---
sidebar_position: 7
title: JVM target
description: What a JVM target is, why every Android module has a Java and a Kotlin compile task, and why file_picker 10.2.4 fails on AGP 9.
---

# JVM target (Java and Kotlin)

**In one line:** the JVM target is the Java version whose rules the compiled code follows. In one Android module, the Kotlin compile task and the Java compile task must use the same target.

## 1. What is inside `file_picker`

`file_picker` is a Flutter package with two parts:

- **Dart part:** what our Flutter code calls, for example `FilePicker.platform.pickFiles()`.
- **Android part:** the code that opens the file chooser on the phone. It is written in **Kotlin** (`FilePickerPlugin.kt`, `FileUtils.kt`, …). It has no Java files of its own.

When we build the APK, Gradle also compiles this Android part.

## 2. What "compile" and "target" mean

Kotlin code does not run on the phone as it is. It is first compiled into **bytecode**, the format the Java world understands.

That bytecode can be produced following the rules of different Java versions: Java 8, Java 11, Java 17. Which one to use is the **JVM target**.

```text
Kotlin code ──compile──▶ bytecode for Java 8   ← jvmTarget = 1.8
Kotlin code ──compile──▶ bytecode for Java 11  ← jvmTarget = 11
```

## 3. Every Android module has two compile tasks

For each Android module (our `app`, and every plugin such as `file_picker`), Gradle creates two compile tasks:

| Task | Compiles | Its target is set by |
|---|---|---|
| `compileReleaseKotlin` | Kotlin files | `kotlinOptions { jvmTarget }` |
| `compileReleaseJavaWithJavac` | Java files, plus Java code that Android generates for the module | `compileOptions { targetCompatibility }` |

The Java task runs even in a module like `file_picker` that has no Java files of its own.

**The rule:** the Kotlin Gradle plugin checks that **both tasks use the same target**. Their output ends up in the same module, so it must follow the same Java version's rules. If the numbers differ, the build stops with **"Inconsistent JVM-target compatibility"**.

## 4. If a module does not set a target

Android's docs say that when these values are not set, they come from the Java toolchain or a default chosen by AGP, and *"the default values might differ and cause build issues. Therefore, we recommend that you always explicitly specify these values"*.

## 5. What happened in Grexa

`file_picker` 10.2.4 sets only the Kotlin target:

```groovy title="file_picker-10.2.4/android/build.gradle"
kotlinOptions {
    jvmTarget = '1.8'   // Kotlin: Java 8 rules
}
// no compileOptions: the Java task uses AGP's default
```

| | Kotlin task | Java task (AGP default) | Result |
|---|---|---|---|
| `master` (AGP 8.7.2) | 1.8 | matched | ✅ builds |
| Branch (AGP 9.3.1) | 1.8 | **11** | ❌ mismatch |

That is exactly what the error says:

```text
Inconsistent JVM-target compatibility detected for tasks
'compileReleaseJavaWithJavac' (11) and 'compileReleaseKotlin' (1.8).
```

So AGP 9 changed its default, and because `file_picker` never wrote its Java target, the two stopped matching. **The problem is inside the package, not in our code.** Our `app` module writes both targets itself (17 and 17), so it is not affected.

## 6. The fix

`file_picker` 10.3.10 writes both targets:

```groovy title="file_picker-10.3.10/android/build.gradle"
compileOptions {
    sourceCompatibility JavaVersion.VERSION_11
    targetCompatibility JavaVersion.VERSION_11   // Java task: 11
}
kotlinOptions {
    jvmTarget = JavaVersion.VERSION_11.toString() // Kotlin task: 11
}
```

Both are 11, so they match. Our `pubspec.yaml` already allows it (`file_picker: ^10.1.9`), so only `pubspec.lock` changes:

```bash
fvm flutter pub upgrade file_picker
```

We do not go to 13.x: it is a major upgrade, and 10.3.10 is enough to fix this error.

## How to explain it to someone

> Inside the file picker package, the Kotlin part was set to build for Java 8, and the Java part was left to the Android build plugin's default. The new Android build plugin changed that default to Java 11, so the two no longer matched and the build stopped. A newer patch of the same package sets both to Java 11, so we only bumped the package.

:::tip[Seedhi baat]
`file_picker` ne Kotlin ka target 1.8 likha tha aur Java wala AGP par chhod diya tha. AGP 9 ne Java ka default 11 kar diya, to dono alag ho gaye. 10.3.10 mein dono 11 likhe hain, isliye sirf lock file mein version badhaya.
:::

## Official links

- Android: Java versions in Android builds (targets and defaults): https://developer.android.com/build/jdks
- Kotlin: JVM target validation (this exact error): https://kotl.in/gradle/jvm/target-validation
- Kotlin: Gradle JVM toolchain: https://kotl.in/gradle/jvm/toolchain
- `file_picker` changelog: https://pub.dev/packages/file_picker/changelog
- `file_picker` versions: https://pub.dev/packages/file_picker/versions
