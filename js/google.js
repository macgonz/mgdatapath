/* MGDataPath — Sign in with Google, progress sync (Drive app data) and practice-sheet checking.
   Uses Google Identity Services in the browser; no server needed.
   Permissions: only files this app creates (drive.file) + a hidden app-data file for progress (drive.appdata). */
(function () {
  const CID = (window.MG_CONFIG || {}).googleClientId || '';
  const SCOPES = ['openid', 'email', 'profile', 'https://www.googleapis.com/auth/drive.file', 'https://www.googleapis.com/auth/drive.appdata'];
  const PROGRESS = 'mgdatapath-progress.json';
  let token = null, exp = 0, gisP = null, progressId = null;

  function loadGis() {
    if (!gisP) gisP = new Promise((res, rej) => {
      if (window.google && google.accounts && google.accounts.oauth2) return res();
      const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
      s.onload = res; s.onerror = () => { gisP = null; rej(new Error('Could not load Google sign-in. Check your internet connection.')); };
      document.head.appendChild(s);
    });
    return gisP;
  }
  if (CID) loadGis().catch(() => { });

  function getToken(prompt, hint) {
    return loadGis().then(() => new Promise((res, rej) => {
      const tc = google.accounts.oauth2.initTokenClient({
        client_id: CID, scope: SCOPES.join(' '), hint: hint || undefined,
        callback: r => {
          if (r.error) return rej(new Error('Google sign-in did not finish.'));
          if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPES[3], SCOPES[4])) return rej(new Error('Please allow MGDataPath to use its own files in your Google Drive — tick both boxes on the Google screen.'));
          token = r.access_token; exp = Date.now() + (Number(r.expires_in || 3600) - 60) * 1000; res(token);
        },
        error_callback: e => rej(new Error(e && e.type === 'popup_closed' ? 'The Google window was closed.' : e && e.type === 'popup_failed_to_open' ? 'Your browser blocked the Google window. Allow pop-ups for this site and try again.' : 'Google sign-in did not finish.'))
      });
      tc.requestAccessToken({ prompt });
    }));
  }
  const valid = () => !!token && Date.now() < exp;
  const NEED = 'NEED_AUTH';

  async function api(url, opts = {}) {
    if (!valid()) throw new Error(NEED);
    const r = await fetch(url, Object.assign({}, opts, { headers: Object.assign({ Authorization: 'Bearer ' + token }, opts.headers || {}) }));
    if (r.status === 401) { token = null; throw new Error(NEED); }
    if (!r.ok) { let m = ''; try { m = (await r.json()).error.message; } catch (e) { } const er = new Error(m || 'Google returned an error (' + r.status + ').'); er.status = r.status; throw er; }
    const ct = r.headers.get('content-type') || '';
    return ct.includes('json') ? r.json() : r.text();
  }
  // run fn; if the token is missing or expired, ask Google again (must be called from a tap/click)
  async function withAuth(fn, hint) {
    try { return await fn(); }
    catch (e) { if (e.message !== NEED) throw e; await getToken('', hint); return fn(); }
  }

  async function signIn() {
    await getToken('select_account');
    const u = await api('https://www.googleapis.com/oauth2/v3/userinfo');
    return { email: u.email, name: u.name || u.email, picture: u.picture || '' };
  }
  function signOut() {
    if (token && window.google && google.accounts) try { google.accounts.oauth2.revoke(token, () => { }); } catch (e) { }
    token = null; exp = 0; progressId = null;
  }

  /* ---- progress file in the hidden app-data folder ---- */
  async function findProgress() {
    if (progressId) return progressId;
    const r = await api('https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&fields=files(id,modifiedTime)&q=' + encodeURIComponent(`name='${PROGRESS}'`));
    progressId = r.files && r.files[0] ? r.files[0].id : null;
    return progressId;
  }
  async function pull() {
    const id = await findProgress(); if (!id) return null;
    const t = await api('https://www.googleapis.com/drive/v3/files/' + id + '?alt=media');
    try { return typeof t === 'string' ? JSON.parse(t) : t; } catch (e) { return null; }
  }
  async function push(data) {
    const body = JSON.stringify(data), id = await findProgress();
    if (id) return api('https://www.googleapis.com/upload/drive/v3/files/' + id + '?uploadType=media', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body });
    const b = 'mgdp' + Date.now();
    const multi = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: PROGRESS, parents: ['appDataFolder'] })}\r\n--${b}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${b}--`;
    const r = await api('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: multi });
    progressId = r.id; return r;
  }

  /* ---- practice spreadsheet ---- */
  async function createSheet(csv) {
    const r = await api('https://sheets.googleapis.com/v4/spreadsheets', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ properties: { title: 'MGDataPath practice' }, sheets: [{ properties: { title: 'Data', gridProperties: { frozenRowCount: 1 } } }] }) });
    const values = csv.trim().split('\n').map(l => l.split(','));
    await api(`https://sheets.googleapis.com/v4/spreadsheets/${r.spreadsheetId}/values/Data!A1?valueInputOption=USER_ENTERED`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ values }) });
    return { id: r.spreadsheetId, url: r.spreadsheetUrl };
  }
  async function readSheet(id) {
    const fields = 'spreadsheetUrl,sheets(properties(title,gridProperties(rowCount)),charts(chartId),protectedRanges(protectedRangeId),conditionalFormats(booleanRule(condition(type))),data(rowData(values(userEnteredValue,dataValidation(condition(type)),pivotTable(source)))))';
    return api(`https://sheets.googleapis.com/v4/spreadsheets/${id}?fields=${encodeURIComponent(fields)}`);
  }

  // Turn the spreadsheet into simple facts the task checks can test
  function facts(book) {
    const f = { sheets: [], formulas: [], validations: [], pivots: 0, charts: 0, protectedRanges: 0, condFormats: 0, dataRows: 0 };
    for (const sh of book.sheets || []) {
      f.sheets.push(sh.properties.title);
      f.charts += (sh.charts || []).length; f.protectedRanges += (sh.protectedRanges || []).length; f.condFormats += (sh.conditionalFormats || []).length;
      let rows = 0;
      for (const d of sh.data || []) for (const row of d.rowData || []) {
        let any = false;
        for (const c of row.values || []) {
          if (c.userEnteredValue) { any = true; if (c.userEnteredValue.formulaValue) f.formulas.push({ sheet: sh.properties.title, f: c.userEnteredValue.formulaValue }); }
          if (c.dataValidation && c.dataValidation.condition) f.validations.push(c.dataValidation.condition.type);
          if (c.pivotTable) f.pivots++;
        }
        if (any) rows++;
      }
      if (sh.properties.title === 'Data') f.dataRows = rows;
    }
    return f;
  }
  // spec items: {formula:'regex'}, {rows:121}, {validation:'BOOLEAN'}, {pivot:1}, {chart:1}, {protect:1}, {cond:1}, {tabs:2}
  function check(spec, f) {
    return spec.map(s => {
      let ok = false;
      if (s.formula) { const re = new RegExp(s.formula, 'i'); ok = f.formulas.some(x => re.test(x.f)); }
      else if (s.rows) ok = f.dataRows >= s.rows;
      else if (s.validation) ok = f.validations.includes(s.validation);
      else if (s.pivot) ok = f.pivots >= s.pivot;
      else if (s.chart) ok = f.charts >= s.chart;
      else if (s.protect) ok = f.protectedRanges >= s.protect;
      else if (s.cond) ok = f.condFormats >= s.cond;
      else if (s.tabs) ok = f.sheets.length >= s.tabs;
      return { ok, text: s.msg };
    });
  }

  window.MGGoogle = { enabled: !!CID, valid, signIn, signOut, withAuth, pull, push, createSheet, readSheet, facts, check };
})();
