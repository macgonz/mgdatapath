# MGDataPath

**Learn data analytics in 12 weeks — 202 hands-on tasks.** Created by macgon.

| Tool | Weeks | Tasks |
|---|---|---|
| Excel | 1–2 | 32 |
| SQL | 3–4 | 45 |
| Google Sheets | 5–6 | 21 |
| Tableau | 7–8 | 37 |
| Power BI | 9–10 | 26 |
| Python | 11–12 | 41 |

Live site: https://macgonz.github.io/mgdatapath/

## What's inside
- **Excel and Sheets:** a built-in mini spreadsheet checks real formulas (SUM, IF, XLOOKUP, SUMIFS, INDEX/MATCH, TEXT…).
- **SQL:** a real SQLite database of a café chain runs in the browser (sql.js).
- **Python:** real Python with pandas and matplotlib runs in the browser (Pyodide, about 10 MB, loaded once).
- **Tableau and Power BI:** chart-building exercises plus step-by-step checklists to do in the real tools.
- Every task ends with a quick quiz. Progress, XP, streaks, certificates, 8 accent colours, dark mode, backup/restore.
- **AI tutor:** English, powered by Google Gemini through a Cloudflare Worker (see `worker/README.md`).
- **Sign in with Google (optional):** progress syncs through the learner's Google Drive, and Google Sheets tasks are checked automatically in a practice spreadsheet the app creates. Setup: `GOOGLE_SETUP.md`. Guests can still use everything except auto-checking.

## Files
- `index.html`, `css/app.css`, `js/app.js` — the app
- `js/engine.js` — spreadsheet formula engine
- `js/runners.js` — SQL and Python runners, chart data
- `js/google.js` — Google sign-in, Drive sync, practice-sheet checks
- `js/config.js` — tutor URL and Google client ID
- `privacy.html` — privacy policy (needed for Google sign-in)
- `tasks/*.js` — all 202 tasks (edit text here)
- `data/` — café practice data (CSV and SQL); regenerate with `python3 tests/gen_data.py`
- `tests/` — checks every task's answer (`node tests/check_tasks.js`, `python3 tests/check_sql.py`, `python3 tests/check_py.py`)

## Turn on the website (once)
1. GitHub → this repo → **Settings → Pages**
2. Source: **Deploy from a branch** · Branch: **main** · Folder: **/ (root)** → Save
3. After 1–2 minutes the site is live at https://macgonz.github.io/mgdatapath/

## Get found on Google
1. Open https://search.google.com/search-console → **Add property** → URL prefix → `https://macgonz.github.io/mgdatapath/`
2. Verify with the **HTML tag** method: copy the `<meta name="google-site-verification" …>` tag into `index.html` inside `<head>`, push, then click Verify.
3. **Sitemaps** → submit `sitemap.xml`. Then **URL inspection** → paste the site URL → **Request indexing**.
Google usually lists a new site within a few days to two weeks.
