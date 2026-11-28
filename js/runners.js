/* MGDataPath — in-browser runners: SQL (sql.js, falls back to Pyodide sqlite3) and Python (Pyodide) */
(function () {
  const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';
  const SQLJS = 'https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/';

  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script'); s.src = src; s.onload = res;
      s.onerror = () => rej(new Error('Could not load ' + src + ' — check your internet connection.'));
      document.head.appendChild(s);
    });
  }

  /* ---------- Python ---------- */
  let pyP = null;
  function getPy(onStatus) {
    if (!pyP) pyP = (async () => {
      onStatus && onStatus('Loading Python (about 10 MB, first time only)…');
      if (!window.loadPyodide) await loadScript(PYODIDE + 'pyodide.js');
      const py = await window.loadPyodide({ indexURL: PYODIDE });
      py.FS.writeFile('cafe.csv', window.CAFE_CSV);
      py.runPython("import os\nos.environ['MPLBACKEND']='agg'");
      return py;
    })().catch(e => { pyP = null; throw e; });
    return pyP;
  }

  const PRELUDE = `
def _axes():
    import sys
    if 'matplotlib.pyplot' not in sys.modules: return []
    import matplotlib.pyplot as _p
    return [a for n in _p.get_fignums() for a in _p.figure(n).axes]
def _has(kind):
    from matplotlib.patches import Rectangle
    for a in _axes():
        if kind == 'bar' and any(isinstance(x, Rectangle) for x in a.patches): return True
        if kind == 'line' and len(a.lines) > 0: return True
        if kind == 'scatter' and len(a.collections) > 0: return True
    return False
def _title():
    return any(a.get_title() for a in _axes())
def _labels():
    return any(a.get_xlabel() and a.get_ylabel() for a in _axes())
`;
  const FIGS = `
import sys, io, base64
_imgs = []
if 'matplotlib.pyplot' in sys.modules:
    import matplotlib.pyplot as _p
    for _n in _p.get_fignums():
        _b = io.BytesIO(); _p.figure(_n).savefig(_b, format='png', dpi=96, bbox_inches='tight')
        _imgs.append(base64.b64encode(_b.getvalue()).decode())
    _p.close('all')
_imgs
`;

  async function runPython(code, chk, onStatus) {
    const py = await getPy(onStatus);
    onStatus && onStatus('Preparing packages…');
    const need = code + '\n' + (chk && /_df|pd\./.test(chk) ? 'import pandas' : '') + (chk && /_has|_title|_labels/.test(chk) ? '\nimport matplotlib' : '');
    await py.loadPackagesFromImports(need);
    onStatus && onStatus('Running…');
    let out = '';
    py.setStdout({ batched: s => { out += s + '\n'; } });
    py.setStderr({ batched: s => { out += s + '\n'; } });
    const ns = py.globals.get('dict')();
    let error = null, pass = null, imgs = [];
    try {
      await py.runPythonAsync(code, { globals: ns });
    } catch (e) {
      const lines = String(e.message || e).trim().split('\n');
      const i = lines.findIndex(l => l.includes('File "<exec>"'));
      error = (i >= 0 ? lines.slice(i) : lines.slice(-3)).join('\n').replace(/File "<exec>", /g, '');
    }
    if (!error && chk) {
      try {
        py.runPython(PRELUDE, { globals: ns });
        if (/_df|pd\./.test(chk)) py.runPython("import pandas as pd\n_df = pd.read_csv('cafe.csv')", { globals: ns });
        pass = !!py.runPython('bool(' + chk + ')', { globals: ns });
      } catch (e) { pass = false; }
    }
    try { const r = py.runPython(FIGS, { globals: ns }); imgs = r.toJs(); r.destroy && r.destroy(); } catch (e) { }
    ns.destroy && ns.destroy();
    return { out, error, pass, imgs };
  }

  /* ---------- SQL ---------- */
  let sqlP = null;
  function getSql(onStatus) {
    if (!sqlP) sqlP = (async () => {
      onStatus && onStatus('Loading the SQL engine…');
      try {
        if (!window.initSqlJs) await loadScript(SQLJS + 'sql-wasm.js');
        const SQL = await window.initSqlJs({ locateFile: f => SQLJS + f });
        return { kind: 'sqljs', SQL };
      } catch (e) {
        onStatus && onStatus('Loading SQL through Python…');
        const py = await getPy(onStatus);
        await py.loadPackage('sqlite3');
        return { kind: 'py', py };
      }
    })().catch(e => { sqlP = null; throw e; });
    return sqlP;
  }

  function splitSql(s) {
    const out = []; let cur = '', q = null;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (q) { cur += c; if (c === q) q = null; continue; }
      if (c === "'" || c === '"') { q = c; cur += c; continue; }
      if (c === '-' && s[i + 1] === '-') { while (i < s.length && s[i] !== '\n') i++; cur += '\n'; continue; }
      if (c === ';') { if (cur.trim()) out.push(cur.trim()); cur = ''; continue; }
      cur += c;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  async function execAll(eng, stmts) {
    // returns last result {cols, rows}
    if (eng.kind === 'sqljs') {
      const db = new eng.SQL.Database();
      try {
        db.exec(window.CAFE_SQL);
        let last = { cols: [], rows: [] };
        for (const st of stmts) { const r = db.exec(st); if (r.length) last = { cols: r[r.length - 1].columns, rows: r[r.length - 1].values }; }
        return last;
      } finally { db.close(); }
    }
    eng.py.globals.set('_stmts', JSON.stringify(stmts));
    eng.py.globals.set('_schema', window.CAFE_SQL);
    const r = eng.py.runPython(`
import sqlite3, json
_con = sqlite3.connect(':memory:'); _con.executescript(_schema)
_last = {'cols': [], 'rows': []}
try:
    for _s in json.loads(_stmts):
        _c = _con.execute(_s)
        if _c.description:
            _last = {'cols': [d[0] for d in _c.description], 'rows': [list(x) for x in _c.fetchall()]}
finally:
    _con.close()
json.dumps(_last)`);
    return JSON.parse(r);
  }

  async function runSql(text, after, onStatus) {
    const eng = await getSql(onStatus);
    const stmts = splitSql(text);
    if (!stmts.length) throw new Error('Type a query first.');
    if (after) stmts.push(after);
    try { return await execAll(eng, stmts); }
    catch (e) { throw new Error(String(e.message || e).replace(/^.*?(sqlite3\.)?\w*Error: /s, '').split('\n').slice(-1)[0]); }
  }

  function sameResult(a, b, ordered) {
    if (a.cols.length !== b.cols.length || a.rows.length !== b.rows.length) return false;
    const norm = r => r.map(v => v == null ? 'NULL' : typeof v === 'number' ? String(Math.round(v * 1e6) / 1e6) : String(v)).join('\u0001');
    const A = a.rows.map(norm), B = b.rows.map(norm);
    if (!ordered) { A.sort(); B.sort(); }
    return A.every((x, i) => x === B[i]);
  }

  /* ---------- Chart data ---------- */
  let rows = null;
  function cafeRows() {
    if (rows) return rows;
    const L = window.CAFE_CSV.trim().split('\n'), h = L[0].split(',');
    rows = L.slice(1).map(l => { const v = l.split(','), o = {}; h.forEach((k, i) => o[k] = v[i]); o.qty = +o.qty; o.total = +o.total; o.price = +o.price; return o; });
    return rows;
  }
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function aggregate(dim, m) {
    const g = new Map();
    for (const r of cafeRows()) {
      const k = dim === 'month' ? r.date.slice(0, 7) : r[dim];
      g.set(k, (g.get(k) || 0) + (m === 'revenue' ? r.total : m === 'qty' ? r.qty : 1));
    }
    let a = [...g].map(([k, v]) => ({ k, v }));
    if (dim === 'month') { a.sort((x, y) => x.k < y.k ? -1 : 1); a.forEach(d => d.k = MON[+d.k.slice(5) - 1]); }
    else a.sort((x, y) => y.v - x.v);
    return a;
  }

  window.MGRun = { runPython, runSql, sameResult, aggregate, getPy, getSql };
})();
