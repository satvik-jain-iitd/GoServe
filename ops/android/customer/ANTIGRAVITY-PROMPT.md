# Task for Antigravity: make the Android project compile. Nothing else.

You are working in the repository GoServe, on the branch `build/locked-design`. Read this whole file before you do anything.

## The one goal

The Android code in `ops/android/customer/` was written by hand and was never compiled. Your job is to make it compile and make its existing unit tests pass, by the smallest possible fixes. You do not add features. You do not improve anything. You do not clean up anything.

## Rules. Every one of them is absolute.

1. Work only on the branch `build/locked-design`. Never switch to `main`. Never merge. Never rebase. Never use `git push --force`. Never use `git reset --hard`. Never delete a branch.
2. You may change files only inside the folder `ops/android/customer/`. You must not open-and-save, move, rename or delete any file outside it. The folders `app/`, `supabase/`, `scripts/`, `docs/`, `.github/` are forbidden.
3. Inside `ops/android/customer/` you may edit only: files ending in `.kt`, the two `build.gradle` files, `gradle.properties`, `gradle/wrapper/gradle-wrapper.properties`, and the `AndroidManifest.xml` files. You must not edit `google-services.json`, pictures, layouts, `offline.html`, or any file ending in `.md` except your report.
4. Never delete a file. Never delete a function or a class. Never rewrite a whole file. Never replace a file with a new version. Change only the exact lines that the compiler names in an error.
5. Never delete or change a comment, except on a line you must fix.
6. Never change what the code does. If a fix would change behaviour (for example removing a call, changing a text that a person sees, changing a number, changing a permission), do not do it. Write it in the report and stop working on that error.
7. Never change a test to make it pass, with one exception written in step 5 below.
8. Never add a new library, except if the compiler says a class of `androidx.core` is missing; then you may only change the version number of `androidx.core:core-ktx`.
9. Never put a password, key or token in any file.
10. If you are not sure, do nothing and write the question in the report.
11. Before every commit run `git status` and `git diff --stat`. If any file outside `ops/android/customer/` is listed, run `git checkout -- <that file>` and do not commit it.

## Steps. Do them in this order. Do not skip one.

### Step 1. Check where you are

Run:

```
git checkout build/locked-design
git pull origin build/locked-design
git log --oneline -1
cd ops/android/customer
```

Write the commit id you see into the report.

### Step 2. Compile the customer app only

Run:

```
./gradlew :app:compileCustomerDebugKotlin
```

If there is no `gradlew` file, stop and write that in the report. Do not create one.

### Step 3. Fix compile errors, one at a time

For each error the compiler prints:

1. Read the file name and the line number in the error.
2. Open only that file. Look only at that line and the few lines around it.
3. Make the smallest change that removes the error and keeps the meaning. Typical allowed fixes:
   - a missing `import` line;
   - a type that needs `?` or `!!` or `?: ""`;
   - `Array<String>` that must be `Array<out String>`;
   - a wrong name of an Android constant or method (use the name from the official Android documentation for the same thing);
   - an annotation that the compiler does not accept at that place: remove only the annotation;
   - a Gradle setting that the installed Gradle or Kotlin plugin names as wrong: change only that setting.
4. Run the compile command of step 2 again.
5. When that error is gone, commit only this fix:

```
git add ops/android/customer
git status
git commit -m "fix(android): <what the compiler said, in a few words>"
```

The first line of a commit message must be 72 characters or fewer and must start with `fix(android): `.

Repeat until `./gradlew :app:compileCustomerDebugKotlin` ends with `BUILD SUCCESSFUL`.

If the same error is still there after 3 tries, stop trying. Write the full error text in the report and go to step 6.

### Step 4. Build the customer app

Run:

```
./gradlew :app:assembleCustomerDebug
```

Fix errors by the same rules as step 3. Errors about signing or a missing keystore are not yours: write them in the report and continue.

### Step 5. Run the existing unit tests

Run:

```
./gradlew :app:testCustomerDebugUnitTest
```

The tests are Java files in `app/src/test/java/in/goserve/customer/`. They call the Kotlin code.

- If a test does not COMPILE because it cannot find a method (for example `Bridge.handle` or `LocationAsk.step`): fix the Kotlin file, not the test. Usually `@JvmStatic` is missing on that function, or the function is not public.
- The one exception: if a Java test class implements the interface `Bridge.Native` and the compiler says it must implement the method `more`, add this one method to that test class and change nothing else in it:

```java
@Override public boolean more(String call, java.util.function.Consumer<String> done) { return false; }
```

- If a test COMPILES but FAILS: do not change the test and do not change the code. Write the test name and the failure text in the report.

### Step 6. The three staff apps

First check the file `app/google-services.json`. Search in it for the text `in.goserve.kitchen`.

- If the text is NOT there: do not build the staff apps. Write in the report: "google-services.json has no staff apps yet. The owner must do step 1 of OWNER-STEPS.md." Go to step 7.
- If the text IS there, run these three commands, one after the other, and fix compile errors by the same rules as step 3:

```
./gradlew :app:assembleKitchenDebug
./gradlew :app:assembleRiderDebug
./gradlew :app:assembleAdminDebug
```

### Step 7. Write the report

Create the file `ops/android/customer/ANTIGRAVITY-REPORT.md` with exactly these parts:

```
# Antigravity report
Start commit: <id from step 1>
End commit: <id of your last commit>

## Result of each command
- compileCustomerDebugKotlin: SUCCESS or FAILED
- assembleCustomerDebug: SUCCESS or FAILED
- testCustomerDebugUnitTest: SUCCESS or FAILED (<number> tests, <number> failed)
- assembleKitchenDebug: SUCCESS, FAILED or NOT RUN
- assembleRiderDebug: SUCCESS, FAILED or NOT RUN
- assembleAdminDebug: SUCCESS, FAILED or NOT RUN

## Every change I made
One line for each: file, line number, what was there, what is there now, the error it fixed.

## What I could not fix
The full error text of each, and what I tried.

## Questions
Anything I was not sure about.
```

Write only true things. If a command was not run, write NOT RUN. Never write SUCCESS for a command you did not see end with `BUILD SUCCESSFUL`.

### Step 8. Push

Run:

```
cd ../../..
git status
git diff --stat origin/build/locked-design
```

Every file in the list must start with `ops/android/customer/`. If one does not, stop, do not push, and write it in the report.

Then run:

```
git add ops/android/customer/ANTIGRAVITY-REPORT.md
git commit -m "docs(android): report of the first compile"
git push origin build/locked-design
```

If the push is refused, run `git pull --no-rebase origin build/locked-design` once and push again. If it is refused again, stop.

## You are finished

Say only: "Done. The report is in ops/android/customer/ANTIGRAVITY-REPORT.md." Do not start any other work.
