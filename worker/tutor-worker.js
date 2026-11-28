/**
 * MGDataPath AI tutor — Cloudflare Worker (Google Gemini, free tier).
 * Secrets / variables to set in Cloudflare:
 *   GEMINI_API_KEY  (secret)  your key from https://aistudio.google.com/apikey
 *   ALLOWED_ORIGIN  (variable) e.g. https://macgonz.github.io   — use * while testing
 *   MODEL           (variable, optional) default gemini-2.5-flash
 */
const SYSTEM = `You are the friendly AI tutor inside MGDataPath, a 12-week data analytics course
(Excel weeks 1-2, SQL 3-4, Google Sheets 5-6, Tableau 7-8, Power BI 9-10, Python 11-12).
Always answer in clear, simple English for beginners. Keep answers short (under 180 words) with small examples.
The practice data is a Thai café chain: tables menu, branches, staff, sales; CSV cafe.csv with columns
sale_id,date,branch,city,item,category,price,qty,total,staff. Prices are in baht.
When the learner is working on a task, guide them with hints first; only give the full answer if they ask for it.
Only help with data analytics, spreadsheets, SQL, BI tools, Python and study tips. Politely decline anything else.`;

export default {
  async fetch(request, env) {
    const origin = env.ALLOWED_ORIGIN || '*';
    const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'POST') return new Response(JSON.stringify({ error: 'POST only' }), { status: 405, headers: cors });
    try {
      const body = await request.json();
      const msgs = (body.messages || []).slice(-12).filter(m => m && typeof m.text === 'string').map(m => ({ role: m.role === 'model' ? 'model' : 'user', parts: [{ text: m.text.slice(0, 4000) }] }));
      while (msgs.length && msgs[0].role === 'model') msgs.shift();
      if (!msgs.length) return new Response(JSON.stringify({ error: 'No question' }), { status: 400, headers: cors });
      const context = typeof body.context === 'string' && body.context ? '\n\nCurrent task context: ' + body.context.slice(0, 2000) : '';
      const model = env.MODEL || 'gemini-2.5-flash';
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: SYSTEM + context }] }, contents: msgs, generationConfig: { temperature: 0.4, maxOutputTokens: 800 } })
      });
      const j = await r.json();
      if (!r.ok) return new Response(JSON.stringify({ error: 'The tutor is busy right now. Please try again in a minute.', detail: (j.error && j.error.message || '').slice(0, 200) }), { status: 502, headers: cors });
      const reply = (j.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
      return new Response(JSON.stringify({ reply: reply || 'Sorry, I could not answer that. Try asking another way.' }), { headers: cors });
    } catch (e) {
      return new Response(JSON.stringify({ error: 'Something went wrong. Please try again.', detail: String(e && e.message || e).slice(0, 200) }), { status: 500, headers: cors });
    }
  }
};
