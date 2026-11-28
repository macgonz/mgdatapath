# AI tutor setup (Cloudflare Worker + Google Gemini, free)

1. Get a free Gemini API key: https://aistudio.google.com/apikey
2. Cloudflare dashboard → **Workers & Pages → Create → Create Worker** → name it `mgdatapath-tutor` → Deploy.
3. **Edit code** → replace everything with `tutor-worker.js` from this folder → Deploy.
4. Worker → **Settings → Variables and Secrets**:
   - `GEMINI_API_KEY` — type **Secret** — your key
   - `ALLOWED_ORIGIN` — `https://macgonz.github.io`
   - `MODEL` (optional) — default is `gemini-2.5-flash`
5. Copy the worker address (like `https://mgdatapath-tutor.<you>.workers.dev`) into `js/config.js`:
   ```js
   window.MG_CONFIG = { tutorUrl: 'https://mgdatapath-tutor.<you>.workers.dev' };
   ```
6. Commit and push. The tutor now answers live, in English, and knows which task the learner is on.

The key stays secret inside Cloudflare — it is never in the website code.
