# Turn on "Sign in with Google" (one time, about 10 minutes, free)

Sign-in lets learners keep progress on every device and have their Google Sheets tasks checked automatically.
MGDataPath only asks for **non-sensitive** permissions (files it creates + a hidden progress file), so Google does not require an app review.

## 1. Create a Google Cloud project
1. Open https://console.cloud.google.com and sign in.
2. Project picker (top left) → **New project** → name it `MGDataPath` → Create → select it.

## 2. Turn on the two APIs
**APIs & Services → Library** → search and **Enable**:
- Google Sheets API
- Google Drive API

## 3. Set up the sign-in screen
**Google Auth Platform** (or APIs & Services → OAuth consent screen) → **Get started**:
- App name: `MGDataPath` · User support email: your Gmail
- Audience: **External**
- Contact email: your Gmail → Agree → **Create**

Then:
- **Branding** → Application home page `https://macgonz.github.io/mgdatapath/` · Privacy policy `https://macgonz.github.io/mgdatapath/privacy.html` · Authorized domain `macgonz.github.io` → Save. (Skip the logo — uploading one triggers a review.)
- **Data Access → Add or remove scopes** → tick `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`, `.../auth/drive.file`, `.../auth/drive.appdata` → Update → Save.

## 4. Create the client ID
**Clients → Create client** → Application type **Web application** → name `MGDataPath web`
- Authorized JavaScript origins: `https://macgonz.github.io`
- Create → copy the **Client ID** (ends with `.apps.googleusercontent.com`).

## 5. Publish
**Audience → Publish app** → Confirm. (While in "Testing", only test users you add can sign in.)

## 6. Put the ID in the app
Edit `js/config.js` on GitHub (pencil icon) and paste it:
```js
googleClientId: '1234567890-abc.apps.googleusercontent.com'
```
Commit. After a minute, the site shows "Continue with Google".
