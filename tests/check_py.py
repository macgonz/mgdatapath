import json, os, io, contextlib, re, shutil, tempfile
os.environ['MPLBACKEND'] = 'agg'
src = open('js/runners.js').read()
PRELUDE = re.search(r'const PRELUDE = `(.*?)`;', src, re.S).group(1)
d = tempfile.mkdtemp(); shutil.copy('data/cafe_sales.csv', os.path.join(d, 'cafe.csv')); os.chdir(d)
fails = 0
for t in json.load(open('/tmp/py_tasks.json')):
    ns = {}; buf = io.StringIO()
    try:
        with contextlib.redirect_stdout(buf): exec(t['sol'], ns)
        ok = True
        if t['chk']:
            exec(PRELUDE, ns)
            if re.search(r'_df|pd\.', t['chk']): exec("import pandas as pd\n_df = pd.read_csv('cafe.csv')", ns)
            ok = bool(eval(t['chk'], ns))
        if t['out']: ok = buf.getvalue().strip() == t['out']
        import matplotlib.pyplot as plt; plt.close('all')
        print(('PASS' if ok else 'FAIL'), t['id']); fails += (not ok)
    except Exception as e:
        print('ERROR', t['id'], repr(e)); fails += 1
print('fails', fails)
