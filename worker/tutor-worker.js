/**
 * MGDataPath AI tutor — Cloudflare Worker (Google Gemini, free tier).
 *
 * Settings (Cloudflare › your worker › Settings › Variables and Secrets):
 *   GEMINI_API_KEY  (Secret, required)  your key from https://aistudio.google.com/apikey  (GEMINI_KEY also works)
 *   ALLOWED_ORIGIN  (Text, optional)    https://macgonz.github.io  — leave out to allow any site
 *   MODELS          (Text, optional)    models to try in order, comma-separated
 *
 * Open https://<your-worker>.workers.dev/test in a browser to check the setup.
 */
const DEFAULT_MODELS = ['gemini-2.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-lite-latest', 'gemini-2.5-flash', 'gemini-3.5-flash', 'gemini-flash-latest'];

const SYSTEM = `You are the friendly AI tutor inside MGDataPath, a 12-week data analytics course
(Excel weeks 1-2, SQL 3-4, Google Sheets 5-6, Tableau 7-8, Power BI 9-10, Python 11-12).
Always answer in clear, simple English for beginners. Keep answers short (under 180 words) with small examples.
The practice data is a Thai café chain: tables menu, branches, staff, sales; CSV cafe.csv with columns
sale_id,date,branch,city,item,category,price,qty,total,staff. Prices are in baht.
When the learner is working on a task, guide them with hints first; only give the full answer if they ask for it.
Only help with data analytics, spreadsheets, SQL, BI tools, Python and study tips. Politely decline anything else.
Use plain text (no markdown headings or tables); short code lines are fine.`;

const keyOf = env => String(env.GEMINI_API_KEY || env.GEMINI_KEY || '').trim();
const models = env => {
  const list = (env.MODELS ? String(env.MODELS).split(',') : DEFAULT_MODELS).map(m => m.trim()).filter(Boolean);
  if (env.MODEL) list.unshift(String(env.MODEL).trim());
  return [...new Set(list)];
};

// Ask Gemini, moving to the next model when one is busy (503), rate-limited (429) or missing (404).
async function ask(env, system, contents) {
  const tried = []; let limited = false;
  for (const model of models(env)) {
    const call = thinking => {
      const gc = { temperature: 0.4, maxOutputTokens: 900 };
      if (thinking) gc.thinkingConfig = thinking;
      return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': keyOf(env) },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: gc })
      });
    };
    const thinking = /lite/.test(model) ? null : /2\.5/.test(model) ? { thinkingBudget: 0 } : { thinkingLevel: 'low' };
    let r;
    try {
      r = await call(thinking);
      if (r.status === 400 && thinking) r = await call(null);
    } catch (e) { tried.push({ model, error: 'unreachable' }); continue; }
    if (r.ok) {
      const d = await r.json();
      const cand = d.candidates && d.candidates[0];
      const text = cand && cand.content && Array.isArray(cand.content.parts) ? cand.content.parts.map(p => p.text || '').join('').trim() : '';
      if (text) return { text, model, tried };
      tried.push({ model, status: 200, error: 'empty', reason: (cand && cand.finishReason) || 'none' });
      continue;
    }
    const detail = (await r.text()).slice(0, 300);
    tried.push({ model, status: r.status, detail });
    if (r.status === 429) limited = true;
    if (![429, 500, 503, 404].includes(r.status)) break; // 400/403 = key or request problem; other models won't help
  }
  return { error: limited ? 'rate_limited' : 'upstream', tried };
}

export default {
  async fetch(request, env) {
    const allowed = String(env.ALLOWED_ORIGIN || '*').trim().replace(/\/+$/, '');
    const origin = request.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': allowed === '*' ? '*' : (origin === allowed ? origin : allowed),
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      'Content-Type': 'application/json'
    };
    const json = (o, status = 200) => new Response(JSON.stringify(o, null, 2), { status, headers: cors });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/test') {
      if (!keyOf(env)) return json({ ok: false, problem: 'GEMINI_API_KEY is not set in Settings › Variables and Secrets (type Secret), then Deploy.' });
      const r = await ask(env, SYSTEM, [{ role: 'user', parts: [{ text: 'In one sentence: what does SUM do in Excel?' }] }]);
      return json({ ok: !!r.text, answeredBy: r.model || null, answer: r.text || null, allowedOrigin: allowed, tried: r.tried, error: r.error || null });
    }
    if (request.method === 'GET') return json({ ok: true, service: 'MGDataPath tutor', keySet: !!keyOf(env), allowedOrigin: allowed, models: models(env), test: url.origin + '/test' });
    if (request.method !== 'POST') return json({ error: 'not_found' }, 404);
    if (!keyOf(env)) return json({ error: 'The tutor is not set up yet (missing GEMINI_API_KEY).' }, 500);

    let body;
    try { body = await request.json(); } catch (e) { return json({ error: 'Bad request.' }, 400); }
    const msgs = (Array.isArray(body.messages) ? body.messages : []).slice(-12)
      .filter(m => m && typeof m.text === 'string' && m.text.trim())
      .map(m => ({ role: m.role === 'model' ? 'model' : 'user', parts: [{ text: m.text.slice(0, 4000) }] }));
    while (msgs.length && msgs[0].role === 'model') msgs.shift();
    if (!msgs.length) return json({ error: 'No question.' }, 400);
    const context = typeof body.context === 'string' && body.context ? '\n\nCurrent task context: ' + body.context.slice(0, 2000) : '';

    const r = await ask(env, SYSTEM + context, msgs);
    if (r.text) return json({ reply: r.text, model: r.model });
    const last = r.tried[r.tried.length - 1] || {};
    return json({
      error: r.error === 'rate_limited' ? 'The tutor has had too many questions in a short time. Please wait a minute and try again.' : 'The tutor could not answer right now. Please try again.',
      detail: last.status ? last.status + ' ' + String(last.detail || last.error || '').replace(/\s+/g, ' ').slice(0, 160) : (last.error || '')
    }, r.error === 'rate_limited' ? 429 : 502);
  }
};
