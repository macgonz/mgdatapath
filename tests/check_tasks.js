globalThis.window = globalThis;
require('../js/engine.js');
for (const f of ['excel','sql','sheets','tableau','powerbi','python']) require('../tasks/'+f+'.js');
const E = window.MGEngine, fs = require('fs');
let n = 0, bad = 0; const sql = [], py = [];
const expect = {excel:[32,1,2],sql:[45,3,4],sheets:[21,5,6],tableau:[37,7,8],powerbi:[26,9,10],python:[41,11,12]};
for (const tool of window.MG_TOOLS) {
  const e = expect[tool.id];
  if (tool.tasks.length !== e[0] || tool.split[0]+tool.split[1] !== e[0] || tool.weeks[0]!==e[1]) { console.log('COUNT MISMATCH', tool.id, tool.tasks.length); bad++; }
  tool.tasks.forEach((t, i) => {
    n++;
    if (!t.t || !t.l || !t.q || t.q.length !== 4 || t.q[2] >= t.q[1].length) { console.log('BAD FIELDS', tool.id, i, t.t); bad++; }
    const x = t.x; if (!x) return;
    if (x.k === 'f') {
      const cells = Object.assign({}, E.GRID, x.cells || {});
      try { const r = E.run(x.sol, cells); const okNeed = !x.need || new RegExp(x.need).test(x.sol.toUpperCase().replace(/\s+/g,''));
        if (!okNeed) { console.log('NEED FAIL', t.t); bad++; }
        console.log('  f', tool.id, String(i+1).padStart(2), x.cell, '=>', JSON.stringify(r.v), '|', t.t);
      } catch (er) { console.log('FORMULA ERR', t.t, er.message); bad++; }
    }
    if (x.k === 's') sql.push({ id: tool.id + (i+1), sol: x.sol, after: x.after || null });
    if (x.k === 'p') py.push({ id: tool.id + (i+1), code: x.code || '', sol: x.sol, chk: x.chk || null, out: x.out || null });
    if (x.k === 'c' && !(['bar','line','pie'].includes(x.want.type) && ['category','branch','item','month'].includes(x.want.dim) && ['revenue','qty','orders'].includes(x.want.m))) { console.log('CHART BAD', t.t); bad++; }
    if (x.k === 'd' && !(x.steps && x.steps.length)) { console.log('STEPS BAD', t.t); bad++; }
  });
}
fs.writeFileSync('/tmp/sql_tasks.json', JSON.stringify(sql)); fs.writeFileSync('/tmp/py_tasks.json', JSON.stringify(py));
console.log('TOTAL', n, 'problems', bad, 'sql', sql.length, 'py', py.length);
