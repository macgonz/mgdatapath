/* MGDataPath — mini spreadsheet formula engine (Excel / Google Sheets style) */
(function (root) {
  const GRID = {
    A1: 'Item', B1: 'Category', C1: 'Price', D1: 'Qty', E1: 'Branch',
    A2: 'Latte', B2: 'Coffee', C2: 65, D2: 12, E2: 'Silom',
    A3: 'Espresso', B3: 'Coffee', C3: 50, D3: 8, E3: 'Ari',
    A4: 'Mocha', B4: 'Coffee', C4: 75, D4: 5, E4: 'Silom',
    A5: 'Thai tea', B5: 'Tea', C5: 40, D5: 10, E5: 'Ari',
    A6: 'Green tea', B6: 'Tea', C6: 45, D6: 6, E6: 'Silom',
    A7: 'Croissant', B7: 'Bakery', C7: 55, D7: 7, E7: 'Ari',
    A8: 'Brownie', B8: 'Bakery', C8: 60, D8: 4, E8: 'Silom',
    A9: 'Americano', B9: 'Coffee', C9: 55, D9: 9, E9: 'Ari',
    A10: 'Lemon tea', B10: 'Tea', C10: 50, D10: 3, E10: 'Silom',
    A11: 'Muffin', B11: 'Bakery', C11: 45, D11: 11, E11: 'Ari'
  };

  class FErr extends Error {}
  const err = m => { throw new FErr(m); };

  function tokenize(s) {
    const t = []; let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '"') { let j = i + 1, v = ''; while (j < s.length) { if (s[j] === '"') { if (s[j + 1] === '"') { v += '"'; j += 2; continue; } break; } v += s[j++]; } if (j >= s.length) err('A text value is missing its closing "'); t.push({ k: 'str', v }); i = j + 1; continue; }
      let m = s.slice(i).match(/^\$?[A-Z]{1,2}\$?\d+(:\$?[A-Z]{1,2}\$?\d+)?/i);
      if (m && !/^[A-Z]+\(/i.test(s.slice(i)) ) {
        const after = s[i + m[0].length];
        if (!(after && /[A-Z_(]/i.test(after))) { t.push({ k: 'ref', v: m[0].toUpperCase().replace(/\$/g, '') }); i += m[0].length; continue; }
      }
      m = s.slice(i).match(/^\d+(\.\d+)?/);
      if (m) { t.push({ k: 'num', v: parseFloat(m[0]) }); i += m[0].length; continue; }
      m = s.slice(i).match(/^[A-Z_][A-Z0-9_.]*/i);
      if (m) { t.push({ k: 'id', v: m[0].toUpperCase() }); i += m[0].length; continue; }
      m = s.slice(i).match(/^(<>|<=|>=|[-+*/^&=<>(),;:%])/);
      if (m) { t.push({ k: 'op', v: m[0] === ';' ? ',' : m[0] }); i += m[0].length; continue; }
      err('Unexpected character "' + c + '"');
    }
    return t;
  }

  function parse(tokens) {
    let p = 0;
    const peek = () => tokens[p], next = () => tokens[p++];
    const isOp = v => peek() && peek().k === 'op' && peek().v === v;
    function expr() { return cmp(); }
    function cmp() { let l = concat(); while (peek() && peek().k === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(peek().v)) { const o = next().v; l = { t: 'bin', o, l, r: concat() }; } return l; }
    function concat() { let l = add(); while (isOp('&')) { next(); l = { t: 'bin', o: '&', l, r: add() }; } return l; }
    function add() { let l = mul(); while (isOp('+') || isOp('-')) { const o = next().v; l = { t: 'bin', o, l, r: mul() }; } return l; }
    function mul() { let l = pow(); while (isOp('*') || isOp('/')) { const o = next().v; l = { t: 'bin', o, l, r: pow() }; } return l; }
    function pow() { let l = unary(); while (isOp('^')) { next(); l = { t: 'bin', o: '^', l, r: unary() }; } return l; }
    function unary() { if (isOp('-')) { next(); return { t: 'neg', e: unary() }; } if (isOp('+')) { next(); return unary(); } return pct(); }
    function pct() { let e = prim(); while (isOp('%')) { next(); e = { t: 'bin', o: '/', l: e, r: { t: 'num', v: 100 } }; } return e; }
    function prim() {
      const k = next();
      if (!k) err('The formula ends too early');
      if (k.k === 'num') return { t: 'num', v: k.v };
      if (k.k === 'str') return { t: 'str', v: k.v };
      if (k.k === 'ref') return k.v.includes(':') ? { t: 'range', v: k.v } : { t: 'ref', v: k.v };
      if (k.k === 'op' && k.v === '(') { const e = expr(); if (!isOp(')')) err('Missing a closing )'); next(); return e; }
      if (k.k === 'id') {
        if (k.v === 'TRUE' || k.v === 'FALSE') { if (isOp('(')) { next(); next(); } return { t: 'bool', v: k.v === 'TRUE' }; }
        if (!isOp('(')) err('Unknown name "' + k.v + '" — did you forget quotes around text?');
        next(); const args = [];
        if (!isOp(')')) { do { if (isOp(',')) { args.push({ t: 'blank' }); continue; } args.push(expr()); } while (isOp(',') && next()); }
        if (!isOp(')')) err('Missing a closing ) after ' + k.v);
        next(); return { t: 'fn', n: k.v, a: args };
      }
      err('Unexpected "' + k.v + '"');
    }
    const e = expr();
    if (p < tokens.length) err('Unexpected "' + tokens[p].v + '"');
    return e;
  }

  const colN = c => c.split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0);
  const colS = n => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const split = r => { const m = r.match(/^([A-Z]+)(\d+)$/); return [colN(m[1]), +m[2]]; };
  function expand(r) {
    const [a, b] = r.split(':'); const [c1, r1] = split(a), [c2, r2] = split(b); const rows = [];
    for (let y = Math.min(r1, r2); y <= Math.max(r1, r2); y++) { const row = []; for (let x = Math.min(c1, c2); x <= Math.max(c1, c2); x++) row.push(colS(x) + y); rows.push(row); }
    return rows;
  }

  const isNum = v => typeof v === 'number';
  const flat = a => Array.isArray(a) ? a.flat(Infinity) : [a];
  const toNum = v => { if (isNum(v)) return v; if (typeof v === 'boolean') return v ? 1 : 0; if (v === '' || v == null) return 0; const n = Number(v); if (isNaN(n)) err('#VALUE! — "' + v + '" is text, not a number'); return n; };
  const toStr = v => v == null ? '' : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : isNum(v) ? String(Math.round(v * 1e10) / 1e10) : String(v);
  const toBool = v => typeof v === 'boolean' ? v : isNum(v) ? v !== 0 : String(v).toUpperCase() === 'TRUE';
  const nums = args => args.flatMap(a => a.range ? flat(a.v).filter(isNum) : flat(a.v).map(toNum));
  function crit(c) {
    if (isNum(c)) return v => isNum(v) && v === c;
    const m = String(c).match(/^(<>|<=|>=|=|<|>)?(.*)$/); const op = m[1] || '='; const rhs = m[2];
    const n = rhs !== '' && !isNaN(Number(rhs)) ? Number(rhs) : null;
    const rx = /[*?]/.test(rhs) ? new RegExp('^' + rhs.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i') : null;
    return v => {
      if (n !== null && isNum(v)) return { '=': v === n, '<>': v !== n, '<': v < n, '>': v > n, '<=': v <= n, '>=': v >= n }[op];
      if (n !== null && op !== '=' && op !== '<>') return false;
      const s = toStr(v).toLowerCase(), r = rhs.toLowerCase();
      const eq = rx ? rx.test(toStr(v)) : s === r;
      return op === '<>' ? !eq : op === '=' ? eq : false;
    };
  }
  const serial = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 864e5);
  const fromSerial = n => new Date(Date.UTC(1899, 11, 30) + n * 864e5);
  const pairs = (args, start) => { const out = []; for (let i = start; i < args.length; i += 2) out.push([flat(args[i].v), crit(args[i + 1].v)]); return out; };

  const FN = {
    SUM: a => nums(a).reduce((x, y) => x + y, 0),
    AVERAGE: a => { const n = nums(a); if (!n.length) err('#DIV/0! — no numbers to average'); return n.reduce((x, y) => x + y, 0) / n.length; },
    MIN: a => Math.min(...nums(a)), MAX: a => Math.max(...nums(a)),
    MEDIAN: a => { const n = nums(a).sort((x, y) => x - y); const h = n.length >> 1; return n.length % 2 ? n[h] : (n[h - 1] + n[h]) / 2; },
    COUNT: a => a.flatMap(x => flat(x.v)).filter(isNum).length,
    COUNTA: a => a.flatMap(x => flat(x.v)).filter(v => v !== '' && v != null).length,
    COUNTBLANK: a => a.flatMap(x => flat(x.v)).filter(v => v === '' || v == null).length,
    ROUND: a => { const d = a[1] ? toNum(a[1].v) : 0, f = 10 ** d; return Math.round(toNum(a[0].v) * f + 1e-9 * Math.sign(toNum(a[0].v))) / f; },
    ROUNDUP: a => { const f = 10 ** toNum(a[1] ? a[1].v : 0); return Math.ceil(toNum(a[0].v) * f - 1e-9) / f; },
    ROUNDDOWN: a => { const f = 10 ** toNum(a[1] ? a[1].v : 0); return Math.floor(toNum(a[0].v) * f + 1e-9) / f; },
    ABS: a => Math.abs(toNum(a[0].v)), INT: a => Math.floor(toNum(a[0].v)),
    LARGE: a => nums([a[0]]).sort((x, y) => y - x)[toNum(a[1].v) - 1],
    SMALL: a => nums([a[0]]).sort((x, y) => x - y)[toNum(a[1].v) - 1],
    SUMPRODUCT: a => { const L = a.map(x => flat(x.v).map(v => isNum(v) ? v : 0)); return L[0].reduce((s, _, i) => s + L.reduce((p, l) => p * l[i], 1), 0); },
    IF: a => toBool(a[0].v) ? (a[1] ? a[1].v : true) : (a[2] ? a[2].v : false),
    IFS: a => { for (let i = 0; i < a.length; i += 2) if (toBool(a[i].v)) return a[i + 1].v; err('#N/A — no condition was TRUE'); },
    AND: a => a.flatMap(x => flat(x.v)).every(toBool), OR: a => a.flatMap(x => flat(x.v)).some(toBool), NOT: a => !toBool(a[0].v),
    COUNTIF: a => flat(a[0].v).filter(crit(a[1].v)).length,
    SUMIF: a => { const r = flat(a[0].v), s = a[2] ? flat(a[2].v) : r, f = crit(a[1].v); return r.reduce((t, v, i) => t + (f(v) && isNum(s[i]) ? s[i] : 0), 0); },
    AVERAGEIF: a => { const r = flat(a[0].v), s = a[2] ? flat(a[2].v) : r, f = crit(a[1].v); const n = r.map((v, i) => f(v) ? s[i] : null).filter(isNum); if (!n.length) err('#DIV/0!'); return n.reduce((x, y) => x + y, 0) / n.length; },
    COUNTIFS: a => { const P = pairs(a, 0); return P[0][0].filter((_, i) => P.every(([r, f]) => f(r[i]))).length; },
    SUMIFS: a => { const s = flat(a[0].v), P = pairs(a, 1); return s.reduce((t, v, i) => t + (P.every(([r, f]) => f(r[i])) && isNum(v) ? v : 0), 0); },
    AVERAGEIFS: a => { const s = flat(a[0].v), P = pairs(a, 1); const n = s.filter((v, i) => P.every(([r, f]) => f(r[i])) && isNum(v)); if (!n.length) err('#DIV/0!'); return n.reduce((x, y) => x + y, 0) / n.length; },
    LEFT: a => toStr(a[0].v).slice(0, a[1] ? toNum(a[1].v) : 1),
    RIGHT: a => { const s = toStr(a[0].v), n = a[1] ? toNum(a[1].v) : 1; return n ? s.slice(-n) : ''; },
    MID: a => toStr(a[0].v).substr(toNum(a[1].v) - 1, toNum(a[2].v)),
    LEN: a => toStr(a[0].v).length,
    UPPER: a => toStr(a[0].v).toUpperCase(), LOWER: a => toStr(a[0].v).toLowerCase(),
    PROPER: a => toStr(a[0].v).toLowerCase().replace(/(^|[^a-z])([a-z])/g, (m, p, c) => p + c.toUpperCase()),
    TRIM: a => toStr(a[0].v).trim().replace(/ +/g, ' '),
    CONCAT: a => a.flatMap(x => flat(x.v)).map(toStr).join(''),
    CONCATENATE: a => a.flatMap(x => flat(x.v)).map(toStr).join(''),
    TEXTJOIN: a => { const d = toStr(a[0].v), skip = toBool(a[1].v); return a.slice(2).flatMap(x => flat(x.v)).filter(v => !(skip && (v === '' || v == null))).map(toStr).join(d); },
    SUBSTITUTE: a => toStr(a[0].v).split(toStr(a[1].v)).join(toStr(a[2].v)),
    FIND: a => { const i = toStr(a[1].v).indexOf(toStr(a[0].v)); if (i < 0) err('#VALUE! — text not found'); return i + 1; },
    SEARCH: a => { const i = toStr(a[1].v).toLowerCase().indexOf(toStr(a[0].v).toLowerCase()); if (i < 0) err('#VALUE! — text not found'); return i + 1; },
    VALUE: a => toNum(a[0].v),
    TEXT: a => { const v = toNum(a[0].v), f = toStr(a[1].v); const d = (f.split('.')[1] || '').replace(/[^0#]/g, '').length; let s = v.toFixed(d); if (f.includes(',')) s = Number(s).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); return s; },
    ISBLANK: a => a[0].v === '' || a[0].v == null, ISNUMBER: a => isNum(a[0].v), ISTEXT: a => typeof a[0].v === 'string' && a[0].v !== '',
    IFERROR: null, IFNA: null,
    VLOOKUP: a => { const t = a[1].v, key = a[0].v, c = toNum(a[2].v) - 1; const row = t.find(r => toStr(r[0]).toLowerCase() === toStr(key).toLowerCase()); if (!row) err('#N/A — "' + toStr(key) + '" not found'); return row[c]; },
    XLOOKUP: a => { const key = a[0].v, look = flat(a[1].v), ret = flat(a[2].v); const i = look.findIndex(v => toStr(v).toLowerCase() === toStr(key).toLowerCase()); if (i < 0) { if (a[3] && a[3].t !== 'blank') return a[3].v; err('#N/A — "' + toStr(key) + '" not found'); } return ret[i]; },
    MATCH: a => { const key = a[0].v, look = flat(a[1].v); const i = look.findIndex(v => toStr(v).toLowerCase() === toStr(key).toLowerCase()); if (i < 0) err('#N/A — "' + toStr(key) + '" not found'); return i + 1; },
    INDEX: a => { const t = a[0].v; if (!Array.isArray(t)) return t; const r = toNum(a[1].v), c = a[2] ? toNum(a[2].v) : 1; if (t.length === 1) return t[0][r - 1]; const row = t[r - 1]; if (!row) err('#REF!'); return row[c - 1]; },
    DATE: a => serial(toNum(a[0].v), toNum(a[1].v), toNum(a[2].v)),
    YEAR: a => fromSerial(toNum(a[0].v)).getUTCFullYear(), MONTH: a => fromSerial(toNum(a[0].v)).getUTCMonth() + 1, DAY: a => fromSerial(toNum(a[0].v)).getUTCDate(),
    EOMONTH: a => { const d = fromSerial(toNum(a[0].v)); return serial(d.getUTCFullYear(), d.getUTCMonth() + 2 + toNum(a[1].v), 0) + 0; },
    WEEKDAY: a => fromSerial(toNum(a[0].v)).getUTCDay() + 1,
    UNIQUE: a => { const s = new Set(flat(a[0].v).map(toStr)); return [[...s].map(x => [x])].flat(); },
    COUNTUNIQUE: a => new Set(a.flatMap(x => flat(x.v)).filter(v => v !== '' && v != null).map(toStr)).size
  };

  function evaluate(node, cells, hits) {
    const ev = n => evaluate(n, cells, hits);
    switch (node.t) {
      case 'num': case 'str': case 'bool': return node.v;
      case 'blank': return '';
      case 'ref': hits.add(node.v); { const v = cells[node.v]; if (v && v.err) err(v.err); return v === undefined ? '' : v; }
      case 'range': return expand(node.v).map(r => r.map(k => { hits.add(k); const v = cells[k]; return v === undefined ? '' : v; }));
      case 'neg': return -toNum(ev(node.e));
      case 'bin': {
        const l = ev(node.l), r = ev(node.r);
        if (Array.isArray(l) || Array.isArray(r)) err('#VALUE! — use a function like SUM around a range');
        switch (node.o) {
          case '+': return toNum(l) + toNum(r); case '-': return toNum(l) - toNum(r); case '*': return toNum(l) * toNum(r);
          case '/': if (toNum(r) === 0) err('#DIV/0! — dividing by zero'); return toNum(l) / toNum(r);
          case '^': return toNum(l) ** toNum(r); case '&': return toStr(l) + toStr(r);
          default: {
            const A = isNum(l) ? l : toStr(l).toLowerCase(), B = isNum(r) ? r : toStr(r).toLowerCase();
            return { '=': A === B, '<>': A !== B, '<': A < B, '>': A > B, '<=': A <= B, '>=': A >= B }[node.o];
          }
        }
      }
      case 'fn': {
        if (node.n === 'IFERROR' || node.n === 'IFNA') { try { return ev(node.a[0]); } catch (e) { if (e instanceof FErr) return ev(node.a[1]); throw e; } }
        if (node.n === 'IF') { const c = toBool(ev(node.a[0])); return c ? (node.a[1] ? ev(node.a[1]) : true) : (node.a[2] ? ev(node.a[2]) : false); }
        const f = FN[node.n]; if (!f) err('MGDataPath does not know the function ' + node.n + ' yet');
        return f(node.a.map(a => ({ t: a.t, v: ev(a), range: a.t === 'range' })));
      }
    }
  }

  function run(formula, cells) {
    const f = String(formula || '').trim();
    if (!f.startsWith('=')) throw new FErr('Formulas must start with =');
    const hits = new Set();
    let v = evaluate(parse(tokenize(f.slice(1))), cells, hits);
    if (Array.isArray(v)) { const fl = flat(v); v = fl.length === 1 ? fl[0] : err('This returns a list of values — this checker needs a single answer'); }
    if (isNum(v) && !isFinite(v)) err('#NUM! — the result is not a valid number');
    return { v, hits: [...hits] };
  }
  const norm = f => String(f || '').toUpperCase().replace(/\s+/g, '').replace(/\$/g, '');
  root.MGEngine = { GRID, run, norm, FErr, toStr, serial };
  if (typeof module !== 'undefined') module.exports = root.MGEngine;
})(typeof window !== 'undefined' ? window : globalThis);
