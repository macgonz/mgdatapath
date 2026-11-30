/* MGDataPath — main app */
{
  const TOOLS = window.MG_TOOLS;
  const ICONS = {
    excel: '<rect x="6" y="6" width="28" height="28" rx="4" fill="#1d7a46"/><path d="M14 14l12 12M26 14L14 26" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>',
    sql: '<ellipse cx="20" cy="11" rx="11" ry="4.5" fill="#2563c9"/><path d="M9 11v18c0 2.5 5 4.5 11 4.5s11-2 11-4.5V11" fill="#2563c9"/><path d="M9 17.5c0 2.5 5 4.5 11 4.5s11-2 11-4.5M9 23.5c0 2.5 5 4.5 11 4.5s11-2 11-4.5" fill="none" stroke="#fff" stroke-width="1.6"/>',
    sheets: '<path d="M10 5h14l8 8v22H10z" fill="#23a566"/><rect x="14" y="17" width="14" height="12" fill="none" stroke="#fff" stroke-width="2"/><path d="M14 23h14M21 17v12" stroke="#fff" stroke-width="2"/>',
    tableau: '<path d="M20 8v24M8 20h24" stroke="#e8762d" stroke-width="4" stroke-linecap="round"/><path d="M11 10v6M8 13h6M29 24v6M26 27h6M29 10v6M26 13h6M11 24v6M8 27h6" stroke="#2563c9" stroke-width="2.5" stroke-linecap="round"/>',
    powerbi: '<rect x="9" y="18" width="6" height="14" rx="2" fill="#f2c811"/><rect x="17" y="12" width="6" height="20" rx="2" fill="#e0b000"/><rect x="25" y="6" width="6" height="26" rx="2" fill="#c99700"/>',
    python: '<path d="M20 6c-6 0-6 3-6 5v3h7v2H11c-3 0-5 2-5 6s2 6 5 6h3v-4c0-3 2-5 5-5h7c2 0 4-2 4-4v-4c0-3-3-5-10-5z" fill="#2f6db5"/><path d="M20 34c6 0 6-3 6-5v-3h-7v-2h10c3 0 5-2 5-6s-2-6-5-6h-3v4c0 3-2 5-5 5h-7c-2 0-4 2-4 4v4c0 3 3 5 10 5z" fill="#f2c811"/>'
  };
  const icon = (id, s = 40) => `<svg width="${s}" height="${s}" viewBox="0 0 40 40" aria-hidden="true">${ICONS[id]}</svg>`;
  const APP_VERSION = '1.0';
  // 4 neon accents: fill colour, text-on-fill colour, readable link colour on light backgrounds
  const NEON = { '#ff2e88': ['Neon pink', '#13242e', '#d4006a'], '#00e5ff': ['Neon cyan', '#13242e', '#00809a'], '#39ff14': ['Neon green', '#13242e', '#1f8a00'], '#b026ff': ['Neon purple', '#ffffff', '#8a00e0'] };
  const ACCENTS = Object.keys(NEON);
  // Screenshot checks: for "do it on your computer" tasks without a Google Sheets check, when the AI tutor is connected
  const SHOT = x => !!(x && x.k === 'd' && !(x.gs && G.enabled && S.google) && window.MG_CONFIG && window.MG_CONFIG.tutorUrl);
  function shrink(file) {
    return new Promise((res, rej) => {
      const im = new Image(), u = URL.createObjectURL(file);
      im.onload = () => { const k = Math.min(1, 1400 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); res(c.toDataURL('image/jpeg', 0.82).split(',')[1]); };
      im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('bad image')); };
      im.src = u;
    });
  }
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const $ = id => document.getElementById(id);
  const fmt = v => typeof v === 'number' ? (Math.round(v * 100) / 100).toLocaleString('en-US') : v === true ? 'TRUE' : v === false ? 'FALSE' : v;

  /* ---------- course index ---------- */
  const ALL = [];
  TOOLS.forEach(tool => tool.tasks.forEach((t, i) => {
    t.tool = tool; t.idx = i; t.id = ALL.length + 1;
    t.week = i < tool.split[0] ? tool.weeks[0] : tool.weeks[1];
    ALL.push(t);
  }));
  const TOTAL = ALL.length;
  const weekTasks = w => ALL.filter(t => t.week === w);
  const toolOfWeek = w => TOOLS.find(t => t.weeks.includes(w));

  /* ---------- state ---------- */
  const KEY = 'mgdatapath-v1';
  const blank = () => ({ done: {}, xp: 0, name: '', accent: ACCENTS[0], theme: 'auto', free: false, days: [], backups: [], drafts: {}, google: null, welcomed: false, dirty: false });
  const G = window.MGGoogle;
  const xpOf = done => Object.keys(done).reduce((a, id) => a + (ALL[id - 1] ? (ALL[id - 1].project ? 50 : 20) / (done[id] === 2 ? 2 : 1) : 0), 0);
  let S = blank();
  try { const r = localStorage.getItem(KEY); if (r) S = Object.assign(blank(), JSON.parse(r)); } catch (e) { }
  S.xp = xpOf(S.done);
  if (!NEON[S.accent]) S.accent = ACCENTS[0];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
  const today = () => new Date().toISOString().slice(0, 10);
  function autoBackup() {
    const snap = { t: new Date().toISOString(), done: Object.assign({}, S.done), xp: S.xp };
    const last = S.backups[0];
    if (last && last.t.slice(0, 13) === snap.t.slice(0, 13)) S.backups[0] = snap; else S.backups.unshift(snap);
    S.backups = S.backups.slice(0, 7);
  }
  function streak() {
    const set = new Set(S.days); let n = 0; const d = new Date();
    if (!set.has(today())) d.setDate(d.getDate() - 1);
    while (set.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  const doneCount = list => list.filter(t => S.done[t.id]).length;
  const weekDone = w => doneCount(weekTasks(w)) === weekTasks(w).length;
  const unlocked = w => S.free || w === 1 || weekDone(w - 1);
  const currentWeek = () => { for (let w = 1; w <= 12; w++) if (!weekDone(w)) return w; return 12; };
  const toolDone = tool => tool.tasks.every(t => S.done[t.id]);
  function applyLook() {
    const n = NEON[S.accent] || NEON[ACCENTS[0]], st = document.documentElement.style;
    st.setProperty('--route', S.accent); st.setProperty('--on-route', n[1]); st.setProperty('--route-ink', `light-dark(${n[2]}, ${S.accent})`);
    if (S.theme === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', S.theme);
  }
  function complete(t, helped) {
    if (S.done[t.id] === 1 || (S.done[t.id] && helped)) return false;
    const fresh = !S.done[t.id];
    S.done[t.id] = helped ? 2 : 1; S.xp = xpOf(S.done); S.dirty = true;
    if (!S.days.includes(today())) S.days.push(today());
    S.days = S.days.slice(-400);
    autoBackup(); save(); quietSync(); return fresh;
  }

  /* ---------- Google sync ---------- */
  let syncState = '';
  const syncData = () => ({ app: 'MGDataPath', v: 2, saved: new Date().toISOString(), resetAt: S.resetAt || 0, done: S.done, name: S.name, days: S.days, sheet: S.google && S.google.sheet || null });
  function merge(remote) {
    if (!remote || typeof remote.done !== 'object') return;
    // A reset or restore wins over older progress: whichever side did it last decides.
    const rA = +remote.resetAt || 0, lA = +S.resetAt || 0;
    if (rA > lA) { S.done = Object.assign({}, remote.done); S.days = (remote.days || []).slice(-400); S.resetAt = rA; }
    else if (rA === lA) {
      const d = Object.assign({}, remote.done);
      for (const k in S.done) d[k] = d[k] === 1 || S.done[k] === 1 ? 1 : S.done[k];
      S.done = d;
      S.days = [...new Set([...(remote.days || []), ...S.days])].sort().slice(-400);
    } // lA > rA: this device reset or restored more recently, so the older cloud progress is replaced
    if (!S.name && remote.name) S.name = remote.name;
    if (remote.sheet && S.google && !S.google.sheet) S.google.sheet = remote.sheet;
    S.xp = xpOf(S.done);
  }
  async function syncNow() {
    syncState = 'Syncing…'; paintSync();
    try {
      await G.withAuth(async () => { merge(await G.pull()); await G.push(syncData()); }, S.google && S.google.email);
      S.dirty = false; S.google.synced = new Date().toISOString(); save(); syncState = ''; updateTop(); const y = window.scrollY; render(); window.scrollTo(0, y);
    } catch (e) { syncState = e.message; paintSync(); }
  }
  async function quietSync() {
    if (!G.enabled || !S.google || !G.valid()) return;
    try { await G.push(syncData()); S.dirty = false; S.google.synced = new Date().toISOString(); save(); } catch (e) { }
    updateTop();
  }
  async function googleSignIn() {
    try {
      const u = await G.signIn();
      const switching = S.google && S.google.email !== u.email;
      S.google = Object.assign(switching ? {} : (S.google || {}), u); S.welcomed = true; save();
      await syncNow();
    } catch (e) { syncState = e.message; render(); }
  }
  function googleSignOut() { G.signOut(); S.google = null; save(); render(); }
  const ago = iso => { if (!iso) return 'not yet'; const m = Math.round((Date.now() - new Date(iso)) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : new Date(iso).toLocaleDateString(); };
  function syncLine() {
    if (!G.enabled || !S.google) return '';
    const live = G.valid();
    return `<div class="syncl" id="syncl"><span>${syncState ? esc(syncState) : live && !S.dirty ? 'Progress synced to Google · ' + ago(S.google.synced) : 'Signed in as ' + esc(S.google.email)}</span>${live && !S.dirty ? '' : '<button class="btn ghost small" id="syncbtn">Sync now</button>'}</div>`;
  }
  function paintSync() { const el = $('syncl'); if (el) { el.outerHTML = syncLine(); bindSync(); } }
  function bindSync() { const b = $('syncbtn'); if (b) b.onclick = syncNow; }
  const GBTN = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.2C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.5 28.5c-.5-1.4-.8-2.9-.8-4.5s.3-3.1.8-4.5l-7.9-6.2C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg>';
  const googleButton = (id, label) => `<button class="btn gbtn" id="${id}">${GBTN}<span>${label || 'Continue with Google'}</span></button>`;
  function welcome() {
    if (!G.enabled || S.welcomed || S.google) return;
    const d = document.createElement('div'); d.className = 'modal';
    d.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="wt" style="text-align:center"><h2 id="wt" style="margin-top:0">Welcome to MGDataPath</h2><p class="sub">Sign in to save your progress to your Google account and have your Google Sheets work checked automatically.</p>${googleButton('wg')}<button class="btn ghost" id="wguest" style="width:100%;margin-top:8px">Continue as guest</button><p class="note" style="margin-top:12px">MGDataPath only sees the files it creates in your Google Drive.</p></div>`;
    document.body.appendChild(d);
    d.querySelector('#wg').onclick = () => { d.remove(); S.welcomed = true; save(); googleSignIn(); };
    d.querySelector('#wguest').onclick = () => { d.remove(); S.welcomed = true; save(); };
  }

  /* ---------- views ---------- */
  function pathView() {
    const d = doneCount(ALL), cw = currentWeek(), next = weekTasks(cw).find(t => !S.done[t.id]);
    const first = S.name ? esc(S.name.trim().split(' ')[0]) : '';
    const greet = !next ? `${first ? 'Amazing, ' + first + '!' : 'Amazing!'} All 12 weeks done` : d ? `${first ? 'Hey ' + first + ', w' : 'W'}eek ${cw} is waiting` : `${first ? 'Hey ' + first + ', y' : 'Y'}our 12-week path starts here`;
    return `<section class="hero" aria-labelledby="heroT">
      <span class="blob b1" aria-hidden="true"></span><span class="blob b2" aria-hidden="true"></span>
      <p class="greet">${greet}</p>
      <h1 id="heroT">From cells<br>to <mark>code.</mark></h1>
      <nav class="tchips" aria-label="Tools">${TOOLS.map(t => `<a href="#week-${t.weeks[0]}">${t.name === 'Google Sheets' ? 'Sheets' : t.name}</a>`).join('')}</nav>
      ${next ? `<a class="hcta" href="#task-${next.id}"><div><b>${d ? 'Continue' : 'Start'}: ${esc(next.t)}</b><span>Task ${next.id} · ${next.tool.name} · week ${next.week}</span></div><svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 8.5v7l5.5-3.5z" fill="currentColor"/></svg></a>`
        : `<a class="hcta" href="#cert-all"><div><b>Course complete!</b><span>View your certificate</span></div><svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 8.5v7l5.5-3.5z" fill="currentColor"/></svg></a>`}
    </section>
    ${syncLine()}
    <div class="route">${TOOLS.map(tool => {
      const n = doneCount(tool.tasks), full = n === tool.tasks.length;
      return `<div class="stn${full ? ' full' : ''}"><div class="row"><div class="ic">${icon(tool.id)}</div>
      <div><h3>${tool.name}</h3><div class="meta">Week ${tool.weeks[0]}–${tool.weeks[1]} · ${tool.tasks.length} tasks</div></div>
      <span class="pct">${n}/${tool.tasks.length}</span></div>
      <div class="bar"><i style="width:${n / tool.tasks.length * 100}%;background:${tool.color}"></i></div>
      <div class="wks">${tool.weeks.map((w, i) => `<a href="#week-${w}" class="${unlocked(w) ? '' : 'lock'}">Week ${w}<small>${unlocked(w) ? doneCount(weekTasks(w)) + '/' + tool.split[i] : 'Locked'}</small></a>`).join('')}</div>
      ${full ? `<a class="cert-link" href="#cert-${tool.id}">View ${tool.name} certificate →</a>` : ''}</div>`;
    }).join('')}</div>`;
  }

  function weekView(w) {
    const tool = toolOfWeek(w), list = weekTasks(w), open = unlocked(w), wi = tool.weeks.indexOf(w);
    return `<div class="chips" role="tablist" aria-label="Weeks">${Array.from({ length: 12 }, (_, i) => i + 1).map(n => `<a href="#week-${n}" class="${n === w ? 'on' : weekDone(n) ? 'dn' : unlocked(n) ? '' : 'lk'}" aria-label="Week ${n}">${n}</a>`).join('')}</div>
    <div class="eyebrow">Week ${w} of 12</div>
    <h1>${tool.name} · ${wi === 0 ? 'part 1' : 'part 2'}</h1>
    <p class="sub">${esc(tool.blurb[wi])} ${list.length} tasks.</p>
    <div class="bar"><i style="width:${doneCount(list) / list.length * 100}%;background:${tool.color}"></i></div>
    ${open ? '' : `<div class="lockbox"><b>This week is locked.</b><p>Finish week ${w - 1} first, or switch on <a href="#profile">free mode</a> to open everything.</p></div>`}
    <ol class="tl" style="margin-top:14px">${list.map(t => {
      const inner = `<span class="num">${S.done[t.id] ? '✓' : t.id}</span><span class="t">${esc(t.t)}</span><span class="k">${S.done[t.id] ? 'Done' : (t.project ? '+50 XP' : '+20 XP')}</span>`;
      return `<li class="${S.done[t.id] ? 'done' : ''}">${open ? `<a href="#task-${t.id}">${inner}</a>` : `<div style="opacity:.6">${inner}</div>`}</li>`;
    }).join('')}</ol>
    ${weekDone(w) && w < 12 ? `<a class="btn" href="#week-${w + 1}">Go to week ${w + 1} →</a>` : ''}`;
  }

  const KIND = { f: 'Try it in the sheet', s: 'Write the query', p: 'Write the code', c: 'Build the chart', d: 'Do it on your computer' };
  function taskView(t) {
    if (!unlocked(t.week)) return `<h1>Task ${t.id} is locked</h1><p>Finish week ${t.week - 1} first, or turn on free mode in <a href="#profile">Settings</a>.</p><a class="btn" href="#week-${currentWeek()}">Go to my current week</a>`;
    const x = t.x, prev = ALL[t.id - 2], next = ALL[t.id];
    let ex = '';
    if (x) {
      ex = `<div class="card" id="ex"><div class="step">${x.k === 'd' && x.gs && G.enabled && S.google ? 'Do it in your practice sheet' : KIND[x.k]}</div>${x.ask ? `<p>${x.ask}</p>` : ''}`;
      if (x.k === 'f') ex += `<div class="sheet" id="sheet"></div>
        <div class="fbar"><label for="f">${x.cell}</label><input id="f" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="=" aria-label="Formula for ${x.cell}"></div>
        <div class="btns"><button class="btn" id="run">Check</button><button class="btn ghost hidden" id="show">Show answer</button></div>`;
      if (x.k === 's') ex += `<details class="schema"><summary>Database tables</summary><ul>
        <li><b>menu</b>(item_id, item, category, price)</li><li><b>branches</b>(branch_id, name, city, opened)</li>
        <li><b>staff</b>(staff_id, name, branch_id, role, salary, manager_id)</li><li><b>sales</b>(sale_id, sale_date, branch_id, item_id, qty, staff_id)</li></ul></details>
        <textarea class="code" id="code" spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off" aria-label="SQL query" aria-describedby="edtip" placeholder="SELECT …">${esc(S.drafts[t.id] || '')}</textarea>
        <div class="btns"><button class="btn" id="run">Run &amp; check</button><button class="btn ghost hidden" id="show">Show answer</button></div><p class="note" id="edtip">Tip: Ctrl+Enter runs. Press Esc, then Tab, to leave the editor. The database resets on every run.</p>`;
      if (x.k === 'p') ex += `<textarea class="code" id="code" spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off" aria-label="Python code" aria-describedby="edtip" style="min-height:200px">${esc(S.drafts[t.id] || x.code || '')}</textarea>
        <div class="btns"><button class="btn" id="run">Run &amp; check</button><button class="btn ghost hidden" id="stop">Stop</button><button class="btn ghost" id="reset">Reset code</button><button class="btn ghost hidden" id="show">Show answer</button></div><p class="note" id="edtip">Tip: Ctrl+Enter runs. Press Esc, then Tab, to leave the editor. <code>cafe.csv</code> (120 sales) is ready to open.</p>`;
      if (x.k === 'c') ex += `<div class="pick">
        <label>Chart type<select id="ct"><option value="">Choose…</option><option value="bar">Bar</option><option value="line">Line</option><option value="pie">Pie</option></select></label>
        <label>Group by<select id="cd"><option value="">Choose…</option><option value="category">Category</option><option value="branch">Branch</option><option value="item">Item</option><option value="month">Month</option></select></label>
        <label>Value<select id="cm"><option value="">Choose…</option><option value="revenue">Revenue (฿)</option><option value="qty">Cups sold</option><option value="orders">Orders</option></select></label></div>
        <div class="chart" id="chart"><p class="note">Pick a chart type, a field to group by and a value.</p></div>
        <div class="btns"><button class="btn" id="run">Check my chart</button></div>`;
      if (x.k === 'd' && x.gs && G.enabled) ex += S.google ? `<div class="gsheet">${S.google.sheet ? `<a class="sheetlink" href="${esc(S.google.sheet.url)}" target="_blank" rel="noopener"><b>MGDataPath practice</b><span>Open in Google Sheets ↗</span></a>` : '<button class="btn ghost" id="mksheet">Create my practice sheet</button>'}
        <p class="note">Do the steps in your practice sheet, then tap <b>Check my sheet</b>.</p></div>` : `<div class="gsheet"><p class="note">Sign in with Google and this task is checked automatically in your own practice sheet.</p>${googleButton('gsin', 'Sign in to check my sheet')}</div>`;
      if (x.k === 'd') ex += `<p class="note">Practice data: <a href="data/cafe_sales.csv" download>café sales CSV (120 rows)</a> · <a href="data/cafe.sql" download>SQL version</a></p>
        <ul class="checks">${x.steps.map((s, i) => `<li><label><input type="checkbox" data-i="${i}"><span>${esc(s)}</span></label></li>`).join('')}</ul>
        ${x.gs && G.enabled && S.google ? '<div class="btns"><button class="btn" id="gcheck">Check my sheet</button></div><ul class="results" id="gres"></ul>' : ''}
        ${SHOT(x) ? `<div class="shot"><p class="note"><b>Prove it with a screenshot.</b> When you've finished, take a screenshot of your result and upload it. The AI checks that it shows the finished task.</p>
          <label class="btn ghost" for="shotf">Choose screenshot</label><input type="file" id="shotf" accept="image/*" class="vh">
          <div id="shotprev"></div><div class="btns"><button class="btn hidden" id="shotgo">Check my screenshot</button><button class="btn ghost hidden" id="shotskip">Mark done without a check (half XP)</button></div></div>` : ''}`;
      ex += `<div class="msg" id="m" role="status"></div><div id="res"></div></div>`;
    }
    return `<div class="crumbs"><a href="#week-${t.week}">← Week ${t.week} · ${t.tool.name}</a><a href="#tutor" id="askT">Ask the tutor</a></div>
    <div class="eyebrow">Task ${t.id} of ${TOTAL}${t.project ? ' · Project' : ''}</div>
    <h1>${esc(t.t)}</h1>
    ${S.done[t.id] ? `<div class="done-banner">✓ You have completed this task${S.done[t.id] === 2 ? ' with help (half XP) — do it again without Show answer to earn full XP' : '. Practise again any time'}.</div>` : ''}
    <div class="card"><div class="step">Learn</div><div>${t.l}</div>${((window.MG_MORE || {})[t.tool.id] || [])[t.idx] ? `<div class="more">${window.MG_MORE[t.tool.id][t.idx]}</div>` : ''}</div>
    ${ex}
    <div class="card ${x && !S.done[t.id] ? 'hidden' : ''}" id="quiz"><div class="step">Quick check <span id="qn"></span></div><div id="qbox"></div>
      <div class="msg" id="qm" role="status"></div>
      <div class="btns hidden" id="nqw"><button class="btn" id="nq">Next question →</button></div>
      <div class="btns hidden" id="fin"><button class="btn" id="next">${next ? 'Complete · next task →' : 'Finish the course'}</button></div></div>
    <div class="crumbs">${prev ? `<a href="#task-${prev.id}">← ${prev.id}. ${esc(prev.t)}</a>` : '<span></span>'}${next && (S.done[t.id] || S.free) ? `<a href="#task-${next.id}">${next.id}. ${esc(next.t)} →</a>` : ''}</div>`;
  }

  function showQuiz() { const q = $('quiz'); q.classList.remove('hidden'); q.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }
  const msg = (cls, text) => { const m = $('m'); m.className = 'msg ' + cls; m.textContent = text; };

  function sheetHTML(cells, tgt, hits) {
    const keys = Object.keys(cells).concat(tgt);
    const maxR = Math.max(12, ...keys.map(k => +k.match(/\d+/)[0]));
    let h = '<table><thead><tr><th></th>' + 'ABCDEFGH'.split('').map(c => `<th>${c}</th>`).join('') + '</tr></thead><tbody>';
    for (let r = 1; r <= maxR; r++) {
      h += `<tr><th>${r}</th>`;
      for (const c of 'ABCDEFGH') {
        const k = c + r, v = cells[k];
        const cls = [typeof v === 'string' ? 'txt' : '', k === tgt ? 'tgt' : '', hits.includes(k) ? 'hit' : ''].join(' ').trim();
        h += `<td class="${cls}">${v === undefined ? '' : esc(fmt(v))}</td>`;
      }
      h += '</tr>';
    }
    return h + '</tbody></table>';
  }

  function bindTask(t) {
    const x = t.x;
    $('askT').onclick = () => { tutorCtx = t; };
    let tries = 0, helped = false;
    const passed = () => { if (!$('quiz').classList.contains('hidden')) return; showQuiz(); };
    const showBtn = () => { tries++; if (tries >= 2 && $('show')) $('show').classList.remove('hidden'); };
    if (x && x.k === 'f') {
      const E = window.MGEngine, cells = Object.assign({}, E.GRID, x.cells || {});
      const paintSheet = (c, hits) => { const sh = $('sheet'); sh.innerHTML = sheetHTML(c, x.cell, hits); const td = sh.querySelector('.tgt'); if (td) sh.scrollLeft = Math.max(0, td.offsetLeft - sh.clientWidth / 2 + td.offsetWidth / 2); };
      paintSheet(cells, []);
      const want = E.run(x.sol, cells).v, f = $('f');
      const check = () => {
        try {
          const { v, hits } = E.run(f.value, cells);
          paintSheet(Object.assign({}, cells, { [x.cell]: v }), hits);
          const same = typeof want === 'number' ? typeof v === 'number' && Math.abs(v - want) < 1e-6 : E.toStr(v) === E.toStr(want);
          const shape = !x.need || new RegExp(x.need).test(f.value.toUpperCase().replace(/\s+/g, ''));
          if (same && shape) { msg('ok', `Correct — ${x.cell} = ${fmt(v)}. Now a quick check.`); passed(); }
          else if (same) { msg('bad', 'Right answer, but use the method from the lesson so the formula keeps working when data changes.'); showBtn(); }
          else { msg('bad', `That gives ${fmt(v)}. Not quite — read the task again and try once more.`); showBtn(); }
        } catch (e) { msg('bad', e.message); showBtn(); }
      };
      $('run').onclick = check; f.onkeydown = e => { if (e.key === 'Enter') check(); };
      $('show').onclick = () => { helped = true; f.value = x.sol; msg('', 'Here is one correct answer. Press Check to see it work. (Using the answer gives half XP.)'); };
    }
    if (x && (x.k === 's' || x.k === 'p')) {
      const ta = $('code');
      let tabFree = false;
      ta.addEventListener('keydown', e => {
        if (e.key === 'Escape') { tabFree = true; return; }
        if (e.key === 'Tab' && tabFree) { tabFree = false; return; }
        if (e.key !== 'Shift') tabFree = false;
        if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText('    ', s, ta.selectionEnd, 'end'); }
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('run').click(); }
      });
      ta.addEventListener('input', () => { S.drafts[t.id] = ta.value; save(); });
      $('show').onclick = () => { helped = true; ta.value = x.sol; S.drafts[t.id] = ta.value; save(); msg('', 'Here is one correct answer. Run it, then try to rewrite it yourself. (Using the answer gives half XP.)'); };
      if ($('reset')) $('reset').onclick = () => { ta.value = x.code || ''; delete S.drafts[t.id]; save(); };
      const run = $('run');
      if ($('stop')) $('stop').onclick = () => { window.MGRun.stopPython(); };
      run.onclick = async () => {
        run.disabled = true; $('res').innerHTML = '';
        if ($('stop')) $('stop').classList.remove('hidden');
        try {
          if (x.k === 's') {
            const mine = await window.MGRun.runSql(ta.value, x.after, s => msg('', s));
            const sol = await window.MGRun.runSql(x.sol, x.after);
            $('res').innerHTML = resultTable(mine);
            if (window.MGRun.sameResult(mine, sol, x.ord)) { msg('ok', `Correct — ${mine.rows.length} row${mine.rows.length === 1 ? '' : 's'}. Now a quick check.`); passed(); }
            else {
              const hint = mine.cols.length !== sol.cols.length ? `Expected ${sol.cols.length} column${sol.cols.length > 1 ? 's' : ''}, you returned ${mine.cols.length}.` : mine.rows.length !== sol.rows.length ? `Expected ${sol.rows.length} rows, you returned ${mine.rows.length}.` : x.ord ? 'Right size, but some values or the order differ.' : 'Right size, but some values differ.';
              msg('bad', 'Not quite. ' + hint); showBtn();
            }
          } else {
            const r = await window.MGRun.runPython(ta.value, x.chk, s => msg('', s));
            $('res').innerHTML = `<div class="out${r.error ? ' err' : ''}">${esc(r.error ? (r.out ? r.out + '\n' : '') + r.error : (r.out || '(no output)'))}${r.imgs.map(b => `<img alt="Your chart" src="data:image/png;base64,${b}">`).join('')}</div>`;
            const ok = !r.error && (x.chk ? r.pass : x.out ? r.out.trim() === x.out : true);
            if (ok) { msg('ok', 'Correct! Now a quick check.'); passed(); }
            else { msg('bad', r.error ? 'Your code has an error — read the message below.' : 'It ran, but the result is not what the task asks for yet.'); showBtn(); }
          }
        } catch (e) { msg('bad', (x.k === 's' ? 'SQL error: ' : '') + e.message); showBtn(); }
        run.disabled = false; if ($('stop')) $('stop').classList.add('hidden');
      };
    }
    if (x && x.k === 'c') {
      const draw = () => drawChart($('ct').value, $('cd').value, $('cm').value);
      ['ct', 'cd', 'cm'].forEach(id => $(id).onchange = draw);
      $('run').onclick = () => {
        const c = { type: $('ct').value, dim: $('cd').value, m: $('cm').value }, w = x.want;
        if (!c.type || !c.dim || !c.m) return msg('bad', 'Choose all three options first.');
        const bad = [];
        if (c.dim !== w.dim) bad.push('Check what you group by — what is the question comparing?');
        if (c.m !== w.m) bad.push('Check the value — revenue is money, cups is quantity, orders counts sales.');
        if (c.type !== w.type) bad.push({ bar: 'Comparing or ranking groups? A bar chart is clearest.', line: 'Showing change over time? Use a line.', pie: 'Showing parts of a whole? This is the rare case for a pie.' }[w.type]);
        if (!bad.length) { msg('ok', 'Spot on — that chart answers the question. Now a quick check.'); passed(); }
        else { msg('bad', bad.join('\n')); }
      };
    }
    const auto = x && x.k === 'd' && ((x.gs && G.enabled && S.google) || SHOT(x));
    if (SHOT(x)) {
      let img = null, fails = 0;
      $('shotf').onchange = async e => {
        const f = e.target.files[0]; if (!f) return;
        try { img = await shrink(f); $('shotprev').innerHTML = `<img src="data:image/jpeg;base64,${img}" alt="Your screenshot" class="shotimg">`; $('shotgo').classList.remove('hidden'); msg('', 'Screenshot ready. Tap Check my screenshot.'); }
        catch (er) { msg('bad', 'That file could not be opened as an image.'); }
      };
      $('shotgo').onclick = async () => {
        const b = $('shotgo'); b.disabled = true; msg('', 'The AI is looking at your screenshot…');
        try {
          const r = await fetch(window.MG_CONFIG.tutorUrl.replace(/\/+$/, '') + '/review', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-MGDataPath': '1' },
            body: JSON.stringify({ mime: 'image/jpeg', image: img, task: `${t.tool.name} — ${t.t}\nSteps:\n- ${x.steps.join('\n- ')}` }) });
          const j = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(j.error || 'The checker is busy.');
          if (j.pass) { msg('ok', '✓ ' + (j.feedback || 'Looks right!') + ' Now a quick check.'); passed(); }
          else { fails++; msg('bad', (j.feedback || 'This does not look like the finished task yet.') + (j.seen ? `\n(I can see: ${j.seen})` : '')); if (fails >= 2) $('shotskip').classList.remove('hidden'); }
        } catch (er) { fails++; msg('bad', er.message + ' You can try again.'); if (fails >= 2) $('shotskip').classList.remove('hidden'); }
        b.disabled = false;
      };
      $('shotskip').onclick = () => { helped = true; msg('', 'Okay — marked without a check. You will get half XP for this task.'); passed(); };
    }
    if (x && x.k === 'd' && x.gs && G.enabled) {
      if ($('gsin')) $('gsin').onclick = googleSignIn;
      if ($('mksheet')) $('mksheet').onclick = async () => {
        const b = $('mksheet'); b.disabled = true; b.textContent = 'Creating your sheet…';
        try { S.google.sheet = await G.withAuth(() => G.createSheet(window.CAFE_CSV), S.google.email); save(); quietSync(); render(); }
        catch (e) { b.disabled = false; b.textContent = 'Create my practice sheet'; msg('bad', e.message); }
      };
      if ($('gcheck')) $('gcheck').onclick = async () => {
        const b = $('gcheck');
        if (!S.google.sheet) return msg('bad', 'Create your practice sheet first.');
        b.disabled = true; msg('', 'Reading your sheet…');
        try {
          const book = await G.withAuth(() => G.readSheet(S.google.sheet.id), S.google.email);
          const res = G.check(x.gs, G.facts(book));
          $('gres').innerHTML = res.map(r => `<li class="${r.ok ? 'ok' : 'bad'}"><span>${r.ok ? '✓' : '✕'}</span>${esc(r.text)}</li>`).join('');
          if (res.every(r => r.ok)) { msg('ok', 'Your sheet passes every check. Now a quick check.'); passed(); }
          else msg('bad', `${res.filter(r => r.ok).length} of ${res.length} checks passed. Fix the ✕ items in your sheet and check again.`);
        } catch (e) {
          if (e.status === 404) { S.google.sheet = null; save(); render(); return; }
          msg('bad', e.message);
        }
        b.disabled = false;
      };
    }
    if (x && x.k === 'd') {
      const boxes = [...document.querySelectorAll('.checks input')];
      const key = 'steps' + t.id; const saved = (S.drafts[key] || '').split(',');
      boxes.forEach(b => { b.checked = saved.includes(b.dataset.i); });
      const upd = () => {
        S.drafts[key] = boxes.filter(b => b.checked).map(b => b.dataset.i).join(','); save();
        if (auto) return msg('', `${boxes.filter(b => b.checked).length} of ${boxes.length} steps ticked. ${SHOT(x) ? 'Upload your screenshot when you are done.' : "Tap Check my sheet when you're done."}`);
        if (boxes.every(b => b.checked)) { msg('ok', 'All steps done. Now a quick check.'); passed(); }
        else msg('', `${boxes.filter(b => b.checked).length} of ${boxes.length} steps ticked.`);
      };
      boxes.forEach(b => b.onchange = upd);
      if (!auto && boxes.every(b => b.checked)) passed();
    }
    const QS = [t.q].concat(((window.MG_EXTRAQ || {})[t.tool.id] || [])[t.idx] || []);
    let qi = 0;
    const showQ = () => {
      const q = QS[qi], order = shuffle(q[1].map((_, i) => i)), qm = $('qm');
      $('qn').textContent = QS.length > 1 ? `· question ${qi + 1} of ${QS.length}` : '';
      $('qbox').innerHTML = `<p><b>${esc(q[0])}</b></p><div class="opts">${order.map(i => `<button data-i="${i}">${esc(q[1][i])}</button>`).join('')}</div>`;
      qm.className = 'msg'; qm.textContent = ''; $('nqw').classList.add('hidden');
      document.querySelectorAll('#qbox .opts button').forEach(b => b.onclick = () => {
        if (b.disabled) return;
        if (+b.dataset.i === q[2]) {
          b.classList.add('right'); document.querySelectorAll('#qbox .opts button').forEach(o => { o.disabled = true; });
          qm.className = 'msg ok'; qm.textContent = 'Yes! ' + q[3];
          if (qi < QS.length - 1) $('nqw').classList.remove('hidden'); else $('fin').classList.remove('hidden');
        } else { b.classList.add('wrong'); b.disabled = true; qm.className = 'msg bad'; qm.textContent = 'Not quite — read the lesson again and have another go.'; }
      });
    };
    $('nq').onclick = () => { qi++; showQ(); $('qbox').querySelector('button').focus(); };
    showQ();
    $('next').onclick = () => {
      const fresh = complete(t, helped); updateTop();
      const nx = ALL[t.id];
      if (fresh && toolDone(t.tool)) { location.hash = '#cert-' + t.tool.id; return; }
      location.hash = nx ? (unlocked(nx.week) ? '#task-' + nx.id : '#week-' + t.week) : '#cert-all';
    };
  }

  function resultTable(r) {
    if (!r.cols.length) return '<p class="note">The query ran but returned no table.</p>';
    const shown = r.rows.slice(0, 200);
    return `<div class="res"><table><thead><tr>${r.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${shown.map(row => `<tr>${row.map(v => `<td class="${typeof v === 'number' ? 'n' : ''}">${v == null ? '<i>NULL</i>' : esc(typeof v === 'number' ? Math.round(v * 100) / 100 : v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note">${r.rows.length} row${r.rows.length === 1 ? '' : 's'}${r.rows.length > 200 ? ' (first 200 shown)' : ''}</p>`;
  }

  let chartRO = null;
  function drawChart(type, dim, m) {
    const box = $('chart'); if (chartRO) { chartRO.disconnect(); chartRO = null; }
    if (!type || !dim || !m) { box.innerHTML = '<p class="note">Pick a chart type, a field to group by and a value.</p>'; return; }
    const data = window.MGRun.aggregate(dim, m), max = Math.max(...data.map(d => d.v));
    const lab = { revenue: 'Revenue (฿)', qty: 'Cups sold', orders: 'Orders' }[m];
    const num = v => Math.round(v).toLocaleString('en-US');
    if (type === 'bar') { box.innerHTML = `<p class="note">${lab} by ${dim}</p>` + data.map(d => `<div class="hb"><span>${esc(d.k)}</span><i style="width:${d.v / max * 100}%"></i><b>${num(d.v)}</b></div>`).join(''); return; }
    box.innerHTML = `<p class="note">${lab} by ${dim}</p><svg id="csvg" role="img" aria-label="${type} chart of ${lab} by ${dim}"></svg>`;
    const s = $('csvg');
    const paint = () => {
      const W = s.clientWidth || 600, H = s.clientHeight || 280, css = getComputedStyle(document.documentElement);
      const route = css.getPropertyValue('--route').trim(), ink = css.getPropertyValue('--mute').trim() || '#52646d';
      if (type === 'line') {
        const L = 56, R = 16, T = 16, B = 34, n = data.length;
        const X = i => L + (n === 1 ? (W - L - R) / 2 : i * (W - L - R) / (n - 1)), Y = v => T + (1 - v / max) * (H - T - B);
        let g = `<line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="${ink}" opacity=".4"/>`;
        [0, .5, 1].forEach(f => { g += `<text x="${L - 8}" y="${Y(max * f) + 4}" text-anchor="end" font-size="12" fill="${ink}">${num(max * f)}</text>`; });
        g += `<polyline fill="none" stroke="${route}" stroke-width="3" points="${data.map((d, i) => X(i) + ',' + Y(d.v)).join(' ')}"/>`;
        data.forEach((d, i) => { g += `<circle cx="${X(i)}" cy="${Y(d.v)}" r="5" fill="${route}"/>`; if (W > 420 || n < 8) g += `<text x="${X(i)}" y="${H - 12}" text-anchor="middle" font-size="12" fill="${ink}">${esc(d.k)}</text>`; });
        s.innerHTML = g; return;
      }
      const tot = data.reduce((a, d) => a + d.v, 0), r = Math.min(H / 2 - 10, W / 4), cx = Math.min(r + 10, W / 2), cy = H / 2;
      const pal = [route, '#2563c9', '#1d7a46', '#e8762d', '#7c3aed', '#0f8b8d', '#a16207', '#64748b', '#c62828', '#0ea5e9', '#84cc16'];
      let a0 = -Math.PI / 2, g = '';
      data.forEach((d, i) => {
        const a1 = a0 + d.v / tot * Math.PI * 2, large = a1 - a0 > Math.PI ? 1 : 0;
        g += data.length === 1 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${pal[0]}"/>` : `<path d="M${cx},${cy} L${cx + r * Math.cos(a0)},${cy + r * Math.sin(a0)} A${r},${r} 0 ${large} 1 ${cx + r * Math.cos(a1)},${cy + r * Math.sin(a1)} Z" fill="${pal[i % pal.length]}" stroke="var(--card)" stroke-width="2"/>`;
        a0 = a1;
      });
      const lx = cx + r + 20;
      data.slice(0, 11).forEach((d, i) => { g += `<rect x="${lx}" y="${16 + i * 22}" width="12" height="12" rx="2" fill="${pal[i % pal.length]}"/><text x="${lx + 18}" y="${26 + i * 22}" font-size="13" fill="currentColor">${esc(d.k)} · ${Math.round(d.v / tot * 100)}%</text>`; });
      s.innerHTML = g;
    };
    paint(); chartRO = new ResizeObserver(paint); chartRO.observe(s);
  }

  /* ---------- tutor ---------- */
  let tutorCtx = null;
  const chat = [{ a: 1, t: "Hi! I'm your MGDataPath tutor. Ask me anything about Excel, SQL, Google Sheets, Tableau, Power BI or Python — or paste an error message and I'll explain it." }];
  const OFFLINE = [
    [/xlookup|vlookup|lookup|index|match/, 'XLOOKUP finds a value in one column and returns the matching value from another:\n=XLOOKUP("Mocha", A2:A11, C2:C11) → 75\nAdd a 4th argument for "not found" text.'],
    [/\$|absolute/, 'A $ locks a reference so it does not move when copied. =C2*$H$1 always uses H1.'],
    [/join/, 'A JOIN combines tables on a shared key:\nSELECT s.qty, m.item FROM sales s JOIN menu m ON s.item_id = m.item_id;\nLEFT JOIN keeps every row from the left table.'],
    [/group/, 'GROUP BY runs an aggregate per group:\nSELECT branch_id, SUM(qty) FROM sales GROUP BY branch_id;\nIn pandas: df.groupby("branch")["qty"].sum()'],
    [/pandas|dataframe|python/, 'Load data with pandas:\nimport pandas as pd\ndf = pd.read_csv("cafe.csv")\nprint(df.head())'],
    [/dax|calculate|power bi/, 'CALCULATE changes the filter of a measure:\nSilom revenue = CALCULATE([Revenue], Sales[branch] = "Silom")'],
    [/tableau|lod|fixed/, 'In Tableau, dimensions (blue) group, measures (green) are added up. {FIXED [branch] : SUM([total])} computes per branch regardless of the view.']
  ];
  function tutorView() {
    const live = !!(window.MG_CONFIG && window.MG_CONFIG.tutorUrl);
    return `<h1>AI tutor</h1>
    <p class="sub">Stuck? Ask in plain English. ${live ? '' : '<br><span class="note">The live AI tutor is not connected yet, so you will get short built-in answers.</span>'}</p>
    ${tutorCtx ? `<div class="ctx"><span>About task ${tutorCtx.id}: <b>${esc(tutorCtx.t)}</b></span><button id="clrctx" aria-label="Remove task context">✕</button></div>` : ''}
    <div class="chat" id="chat" aria-live="polite">${chat.map(c => `<div class="b ${c.a ? 'ai' : 'me'}${c.wait ? ' wait' : ''}">${esc(c.t)}</div>`).join('')}</div>
    ${chat.length < 2 ? `<div class="qchips">${(tutorCtx ? ['Explain this task more simply', 'Give me a hint, not the answer', 'Show another example'] : ['What does $ do in a formula?', 'LEFT JOIN vs INNER JOIN?', 'How do I start with pandas?', 'Bar or line chart?']).map(q => `<button>${q}</button>`).join('')}</div>` : ''}
    <form class="ask" id="ask"><textarea id="q" rows="1" placeholder="Ask about Excel, SQL, Python…" aria-label="Your question"></textarea><button class="btn">Send</button></form>`;
  }
  async function askTutor(text) {
    chat.push({ a: 0, t: text });
    const url = window.MG_CONFIG && window.MG_CONFIG.tutorUrl;
    if (!url) {
      const l = text.toLowerCase(), hit = OFFLINE.find(r => r[0].test(l));
      chat.push({ a: 1, t: hit ? hit[1] : 'Good question! The live AI tutor will answer this once it is connected. For now, re-read the lesson card or try the "Show answer" button after two attempts.' });
      return render();
    }
    chat.push({ a: 1, t: 'Thinking…', wait: true }); render();
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-MGDataPath': '1' }, body: JSON.stringify({
        context: tutorCtx ? `The learner is on task ${tutorCtx.id} "${tutorCtx.t}" (${tutorCtx.tool.name}, week ${tutorCtx.week}). Lesson: ${tutorCtx.l.replace(/<[^>]+>/g, '')} Exercise: ${(tutorCtx.x && tutorCtx.x.ask || '').replace(/<[^>]+>/g, '')}` : '',
        messages: chat.filter(c => !c.wait).slice(-12).map(c => ({ role: c.a ? 'model' : 'user', text: c.t }))
      }) });
      let j = {}; try { j = await r.json(); } catch (e) { }
      chat.pop(); chat.push({ a: 1, t: j.reply || ((j.error || 'Sorry, I could not answer that.') + (r.ok ? '' : ` (tutor error ${r.status}${j.detail ? ': ' + j.detail : ''})`)) });
    } catch (e) { chat.pop(); chat.push({ a: 1, t: 'I could not reach the tutor (' + (e.message || 'network error') + '). Check ALLOWED_ORIGIN in Cloudflare and your internet connection.' }); }
    render();
  }
  function bindTutor() {
    const send = v => { if (v.trim()) askTutor(v.trim()); };
    $('ask').onsubmit = e => { e.preventDefault(); send($('q').value); };
    $('q').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send($('q').value); } };
    document.querySelectorAll('.qchips button').forEach(b => b.onclick = () => send(b.textContent));
    if ($('clrctx')) $('clrctx').onclick = () => { tutorCtx = null; render(); };
  }

  /* ---------- profile / settings ---------- */
  function profileView() {
    const acct = !G.enabled ? '' : S.google ? `<div class="card"><div class="step">Google account</div>
      <div class="acct">${S.google.picture ? `<img src="${esc(S.google.picture)}" alt="" width="44" height="44" referrerpolicy="no-referrer">` : `<span class="av">${esc((S.google.name || '?')[0])}</span>`}<div><b>${esc(S.google.name)}</b><div class="note">${esc(S.google.email)}</div></div><button class="btn ghost small" id="gout">Sign out</button></div>
      ${syncLine()}${S.google.sheet ? `<p class="note" style="margin-top:10px">Practice sheet: <a href="${esc(S.google.sheet.url)}" target="_blank" rel="noopener">MGDataPath practice ↗</a></p>` : ''}</div>`
      : `<div class="card"><div class="step">Google account</div><p class="note">Sign in to keep your progress on every device and get your Google Sheets work checked automatically.</p>${googleButton('gin')}${syncState ? `<div class="msg bad">${esc(syncState)}</div>` : ''}</div>`;
    return `<h1>Settings</h1>
    ${acct}
    <div class="card"><div class="step">Your name (for certificates)</div>
      <div class="field"><input type="text" id="nm" value="${esc(S.name)}" placeholder="Your full name" autocomplete="name"></div></div>
    <div class="card"><div class="step">Look</div>
      <div class="seg" id="th">${['auto', 'light', 'dark'].map(v => `<button data-v="${v}" class="${S.theme === v ? 'on' : ''}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}</div>
      <p class="note" style="margin-top:12px">Accent colour</p>
      <div class="swatches">${ACCENTS.map(c => `<button data-c="${c}" class="${S.accent === c ? 'on' : ''}" style="background:${c}" aria-label="${NEON[c][0]}" title="${NEON[c][0]}"></button>`).join('')}</div></div>
    <div class="card"><div class="step">Learning</div>
      <label class="toggle"><input type="checkbox" id="free" ${S.free ? 'checked' : ''}> Free mode — open every week without finishing the one before</label></div>
    <div class="card"><div class="step">Backup and restore</div>
      <p class="note">Progress is saved in this browser. Download a backup to move it to another device.</p>
      <div class="btns"><a class="btn" id="dl" download="mgdatapath-backup.json" href="#">Download backup</a><button class="btn ghost" id="cp">Copy backup text</button></div>
      <div class="field"><label for="up" class="note">Restore from a backup file</label><input type="file" id="up" accept=".json,application/json"></div>
      <div class="field"><label for="paste" class="note">…or paste backup text</label><textarea id="paste" rows="3"></textarea><button class="btn ghost small" id="pr" style="justify-self:start">Restore pasted text</button></div>
      <p class="note">Automatic backups (taken when you complete tasks):</p>
      <ul class="log">${S.backups.length ? S.backups.map((b, i) => `<li><span>${new Date(b.t).toLocaleString()} · ${Object.keys(b.done).length} tasks · ${b.xp} XP</span><button class="btn ghost small" data-b="${i}">Restore</button></li>`).join('') : '<li>No automatic backups yet.</li>'}</ul>
      <div class="msg" id="m" role="status"></div></div>
    ${/Android/i.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches && !document.referrer.startsWith('android-app://') ? `<div class="card"><div class="step">Android app</div><p class="note">Install MGDataPath as an app on this phone.</p><a class="btn" href="https://github.com/macgonz/mgdatapath/releases/latest/download/MGDataPath.apk">Download the APK</a></div>` : ''}
    <div class="card"><div class="step">Start over</div><button class="btn ghost" id="rs">Reset all progress</button></div>
    <div class="card about"><div class="step">About</div>
      <div class="acct"><span class="appic"><svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><path d="M7 25 L13 17 L19 21 L27 9" fill="none" stroke="#d6127e" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="1 5.5"/><circle cx="27" cy="9" r="3.5" fill="#bfe3ee"/><circle cx="7" cy="25" r="3" fill="#bfe3ee"/></svg></span>
        <div><b>MGDataPath</b><div class="note">Version ${APP_VERSION} · created by macgon</div></div></div>
      <ul class="rows">
        <li><span>Practice data</span><a href="data/cafe_sales.csv" download>Café sales CSV ↓</a></li>
        <li><span>Privacy policy</span><a href="privacy.html" target="_blank" rel="noopener">Open ↗</a></li>
        <li><span>AI tutor</span>${window.MG_CONFIG && window.MG_CONFIG.tutorUrl ? '<b class="okc">Connected</b>' : '<span class="note">Built-in answers only</span>'}</li>
      </ul>
      <p class="note">Built with Pyodide (Python), sql.js (SQL) and Google Gemini (AI tutor). Practice data is made up for learning.</p></div>`;
  }
  function confirmBox(text, onYes) {
    const d = document.createElement('div'); d.className = 'modal';
    d.innerHTML = `<div role="dialog" aria-modal="true"><p><b>${esc(text)}</b></p><div class="btns"><button class="btn" id="yes">Yes</button><button class="btn ghost" id="no">Cancel</button></div></div>`;
    document.body.appendChild(d); d.querySelector('#no').focus();
    d.querySelector('#no').onclick = () => d.remove();
    d.querySelector('#yes').onclick = () => { d.remove(); onYes(); };
  }
  function restoreFrom(obj) {
    if (!obj || typeof obj.done !== 'object') throw new Error('bad');
    S = Object.assign(blank(), S, { done: obj.done, name: obj.name ?? S.name, days: obj.days || S.days, dirty: true, resetAt: Date.now() }); S.xp = xpOf(S.done);
    save(); applyLook(); updateTop(); render(); msg('ok', 'Progress restored.');
    if (S.google && G.enabled) syncNow();
  }
  function bindProfile() {
    if ($('gin')) $('gin').onclick = googleSignIn;
    if ($('gout')) $('gout').onclick = () => confirmBox('Sign out of Google? Your progress stays on this device.', googleSignOut);
    bindSync();
    $('nm').oninput = e => { S.name = e.target.value; save(); };
    document.querySelectorAll('#th button').forEach(b => b.onclick = () => { S.theme = b.dataset.v; save(); applyLook(); render(); });
    document.querySelectorAll('.swatches button').forEach(b => b.onclick = () => { S.accent = b.dataset.c; save(); applyLook(); render(); });
    $('free').onchange = e => { S.free = e.target.checked; save(); };
    const data = () => JSON.stringify({ app: 'MGDataPath', v: 1, saved: new Date().toISOString(), done: S.done, xp: S.xp, name: S.name, days: S.days });
    $('dl').onclick = () => { $('dl').href = URL.createObjectURL(new Blob([data()], { type: 'application/json' })); };
    $('cp').onclick = async () => { try { await navigator.clipboard.writeText(data()); msg('ok', 'Backup copied. Paste it somewhere safe.'); } catch (e) { $('paste').value = data(); msg('', 'Copying is blocked here — the backup text is in the box below; select and copy it.'); } };
    $('up').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { restoreFrom(JSON.parse(t)); } catch (er) { msg('bad', 'That file is not an MGDataPath backup.'); } }); };
    $('pr').onclick = () => { try { restoreFrom(JSON.parse($('paste').value)); } catch (e) { msg('bad', 'That text is not an MGDataPath backup.'); } };
    document.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { const snap = S.backups[+b.dataset.b]; confirmBox(`Restore progress from ${new Date(snap.t).toLocaleString()}?`, () => restoreFrom(snap)); });
    $('rs').onclick = () => confirmBox(S.google && G.enabled ? 'Delete all progress and XP on every device signed in to this Google account? Your automatic backups on this device are kept.' : 'Delete all progress and XP on this device? Your automatic backups are kept.', () => {
      const keep = S.backups, acct = S.google, look = { accent: S.accent, theme: S.theme, name: S.name };
      S = Object.assign(blank(), look); S.backups = keep; S.google = acct; S.welcomed = true; S.resetAt = Date.now(); S.dirty = true; S.xp = 0;
      save(); applyLook(); updateTop(); render();
      if (S.google && G.enabled) syncNow();
    });
  }

  /* ---------- certificate ---------- */
  function certView(id) {
    const tool = TOOLS.find(t => t.id === id), all = id === 'all';
    const ok = all ? doneCount(ALL) === TOTAL : tool && toolDone(tool);
    if (!ok) return `<h1>Not yet!</h1><p>Finish every ${all ? '' : (tool ? tool.name + ' ' : '')}task to unlock this certificate.</p><a class="btn" href="#path">Back to my path</a>`;
    const latest = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
    return `<div class="cert">
      ${all ? '' : icon(tool.id, 56)}
      <div class="eyebrow" style="color:#a8551b">Certificate of completion</div>
      <div class="big">${all ? 'Data Analytics in 12 Weeks' : tool.name}</div>
      <p>This certifies that</p>
      <div class="who">${esc(S.name || 'Your name')}</div>
      <p>completed ${all ? `all ${TOTAL} tasks across Excel, SQL, Google Sheets, Tableau, Power BI and Python` : `all ${tool.tasks.length} ${tool.name} tasks (weeks ${tool.weeks[0]}–${tool.weeks[1]})`} on MGDataPath.</p>
      <p class="note" style="color:#52646d">${latest} · ${S.xp} XP · MGDataPath by macgon</p></div>
    ${S.name ? '' : '<p class="note">Add your name in <a href="#profile">Settings</a> to personalise this certificate.</p>'}
    <div class="btns"><button class="btn" id="pt">Print or save as PDF</button><a class="btn ghost" href="#path">Back to my path</a></div><div class="msg" id="m"></div>`;
  }

  /* ---------- router ---------- */
  function updateTop() {
    $('xp').textContent = S.xp; const s = streak(); $('streak').textContent = s ? s + '-day streak ·' : '';
    const p = $('syncpill'); if (p) p.classList.toggle('hidden', !(G.enabled && S.google && S.dirty));
  }
  let lastHash = null;
  function render() {
    const h = location.hash.slice(1) || 'path', v = $('view');
    const same = h === lastHash, keepY = window.scrollY; lastHash = h;
    let tab = 'path', title = 'MGDataPath — Learn Data Analytics in 12 Weeks', after = null;
    if (/^task-\d+$/.test(h) && ALL[+h.slice(5) - 1]) { const t = ALL[+h.slice(5) - 1]; v.innerHTML = taskView(t); tab = 'week'; title = `${t.t} · ${t.tool.name} · MGDataPath`; if (unlocked(t.week)) after = () => bindTask(t); }
    else if (/^week(-\d+)?$/.test(h)) { const w = Math.min(12, Math.max(1, +(h.split('-')[1] || currentWeek()))); v.innerHTML = weekView(w); tab = 'week'; title = `Week ${w} · ${toolOfWeek(w).name} · MGDataPath`; }
    else if (h === 'tutor') { v.innerHTML = tutorView(); tab = 'tutor'; after = bindTutor; title = 'AI tutor · MGDataPath'; }
    else if (h === 'profile') { v.innerHTML = profileView(); tab = 'profile'; after = bindProfile; title = 'Settings · MGDataPath'; }
    else if (h.startsWith('cert-')) { v.innerHTML = certView(h.slice(5)); after = () => { const p = $('pt'); if (p) p.onclick = () => { try { window.print(); } catch (e) { msg('bad', 'Printing is not available here — open the site in your browser.'); } }; }; }
    else { v.innerHTML = pathView(); after = bindSync; }
    document.title = title;
    ['path', 'week', 'tutor', 'profile'].forEach(n => $('n-' + n).classList.toggle('on', n === tab));
    updateTop();
    if (after) after();
    if (h === 'tutor') { const c = $('chat'); window.scrollTo(0, chat.length > 1 ? document.body.scrollHeight : 0); if (c && chat.length > 1) $('q').focus({ preventScroll: true }); }
    else window.scrollTo(0, same ? keepY : 0);
  }
  window.addEventListener('hashchange', render);
  if ($('syncpill')) $('syncpill').onclick = syncNow;
  applyLook(); render(); welcome();
}
