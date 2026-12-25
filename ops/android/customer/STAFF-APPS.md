# Four Android apps from one shell (26 Dec 2026)

One Gradle project, four apps: `customer` (in.goserve.customer), `kitchen`, `rider`, `admin` (in.goserve.kitchen, .rider, .admin). The screens are the web app in a WebView; what the phone must do itself is Kotlin.

Build one: `./gradlew assembleKitchenRelease -PgsHost=<host> -PgsSupabaseUrl=<url> -PgsSupabaseAnon=<public key>` (also `Rider`, `Admin`, `Customer`).

What the three staff apps have more than the customer's:
- The bell with the app closed (`StaffAlert`, `RingService`): a message of level `ring` rings on the alarm line, over the lock screen, until it is answered or 60 seconds pass. Buttons do their one thing on the server (`NoticeActionReceiver`).
- Set up this phone (`setup`, `setup:<part>` on the bridge): alerts, lock screen, battery saver, start by itself, silent, the rider's place.
- Rider: his place every 10 seconds while he is online, also with the app closed (`RiderPlaceService`). It stops when the server no longer takes his sign-in, about an hour after the app was last open.
- Kitchen: `hear`, the phone's own speech to words.

Not done yet, said plainly:
- Nothing here was compiled or run (owner's word, 26 Dec). The first build will need small fixes.
- `google-services.json` holds only the customer app. The three new apps must be added in Firebase, and the file replaced, before a staff app builds.
- The server must send the new messages as data only (title, body, level, tag, send, receipt, buttons as JSON text, url, stop).
- The bubble over the map (018), the live cards 001/002, the trip card 017 and the line 014 are not built.
- App links (assetlinks.json) and Play listings for the three new ids.
