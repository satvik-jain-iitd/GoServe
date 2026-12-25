# What only the owner can do (Android apps)

Do step 1 first. Antigravity needs it for the three staff apps.

## 1. Add the three new apps in Firebase (10 minutes)

1. Open https://console.firebase.google.com and open the project that already has the app `in.goserve.customer`.
2. Click the gear icon, then **Project settings**. Scroll to **Your apps**.
3. Click **Add app**, choose **Android**. In **Android package name** type exactly `in.goserve.kitchen`. App nickname: `GoServe Kitchen`. Click **Register app**. Skip the other steps with **Next**.
4. Do step 3 again with `in.goserve.rider` (nickname `GoServe Rider`).
5. Do step 3 again with `in.goserve.admin` (nickname `GoServe Admin`).
6. In **Your apps**, click any of the Android apps and click **google-services.json** to download it. This one file now holds all four apps.
7. Put this file in place of the old one in the repo, on branch `build/locked-design`:
   `ops/android/customer/app/google-services.json`
   (On GitHub: open that file, click the pencil's arrow, **Upload files** is not needed; simplest is: open the folder `ops/android/customer/app`, click **Add file**, **Upload files**, drop the new `google-services.json`, choose **Commit directly to the build/locked-design branch**.)

Check: open the file on GitHub and search for `in.goserve.kitchen`. It must be there.

## 2. Give Antigravity its work

Open the repo in Antigravity on branch `build/locked-design` and type only this:

> Read the file ops/android/customer/ANTIGRAVITY-PROMPT.md and do exactly what it says. Do nothing else.

When it has finished it writes `ops/android/customer/ANTIGRAVITY-REPORT.md`. Bring that file to Claude.

## 3. Later, not now

- Play Console: three new apps with the ids above (closed test first).
- The two public values of the server for the build: `gsSupabaseUrl` and `gsSupabaseAnon` (the same two the web build uses; they are not secrets).
- A real phone: one test order, to hear the kitchen's bell with the app closed.
