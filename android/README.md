# MGDataPath Android app (APK)

The app is a **Trusted Web Activity**: it opens https://macgonz.github.io/mgdatapath/ full screen in Chrome,
so Google sign-in works and the app is always up to date — no rebuild needed when lessons change.

## Download
https://github.com/macgonz/mgdatapath/releases/latest/download/MGDataPath.apk

GitHub builds a new APK automatically whenever anything in `android/` changes
(or run it by hand: **Actions → Build Android APK → Run workflow**).

## Signing key (do this once, before sharing the app widely)
Add two secrets in **Settings → Secrets and variables → Actions → New repository secret**:
- `ANDROID_KEYSTORE_BASE64` — contents of `keystore-base64.txt`
- `ANDROID_KEYSTORE_PASSWORD` — contents of `password.txt`

Keep `mgdatapath-release.jks` and the password safe and private — you need the same key for every update
and for the Play Store. Never commit them to the repo.

## Hide the address bar (full-screen mode)
Android only shows the app full screen after it confirms you own the website:
1. Create a public repo named **macgonz.github.io** (your root GitHub Pages site).
2. Add an empty file `.nojekyll` and the file `.well-known/assetlinks.json` (copy `android/assetlinks.json` from this repo).
3. Turn on Pages for it (Settings → Pages → main / root).
Until then the app works normally but shows a thin address bar at the top.

Status: macgonz.github.io now serves `.well-known/assetlinks.json` for the release key.

## Play Store
Use the same release key as your upload key. In Play Console, after enabling Play App Signing,
add Google's app-signing SHA-256 fingerprint to `assetlinks.json` too.

