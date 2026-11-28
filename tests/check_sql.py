import json, sqlite3
schema = open('data/cafe.sql').read()
for t in json.load(open('/tmp/sql_tasks.json')):
    con = sqlite3.connect(':memory:'); con.executescript(schema)
    try:
        cur = None
        for s in [x for x in t['sol'].split(';') if x.strip()] + ([t['after']] if t['after'] else []):
            cur = con.execute(s)
        rows = cur.fetchall() if cur.description else []
        print(f"{t['id']:8} {len(rows):3} rows  {rows[:2]}")
        if not rows: print('   !!! EMPTY')
    except Exception as e:
        print('ERROR', t['id'], e)
