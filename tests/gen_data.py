import random, json, datetime
random.seed(42)
menu=[(1,'Latte','Coffee',65),(2,'Espresso','Coffee',50),(3,'Mocha','Coffee',75),(4,'Americano','Coffee',55),
(5,'Thai tea','Tea',40),(6,'Green tea','Tea',45),(7,'Lemon tea','Tea',50),(8,'Croissant','Bakery',55),
(9,'Brownie','Bakery',60),(10,'Muffin','Bakery',45),(11,'Cheesecake','Bakery',85)]
branches=[(1,'Silom','Bangkok','2021-03-01'),(2,'Ari','Bangkok','2022-06-15'),(3,'Nimman','Chiang Mai','2023-11-01'),(4,'Hua Hin','Prachuap Khiri Khan','2025-01-10')]
staff=[(1,'Ploy',1,'Manager',42000,None),(2,'Somchai',1,'Barista',18000,1),(3,'Nok',1,'Barista',17500,1),
(4,'Anan',2,'Manager',40000,None),(5,'Mali',2,'Barista',18500,4),(6,'Krit',2,'Baker',21000,4),
(7,'Dao',3,'Manager',38000,None),(8,'Fah',3,'Barista',17000,7),(9,'Ben',3,'Barista',None,7)]
sales=[]; sid=1
start=datetime.date(2026,1,1)
for i in range(120):
    d=start+datetime.timedelta(days=random.randint(0,180))
    b=random.choice([1,1,2,2,3])
    item=random.choice([1,1,2,3,4,4,5,5,6,7,8,8,9,10])
    st=random.choice([s for s in staff if s[2]==b])[0]
    q=random.randint(1,6)
    sales.append((sid,d.isoformat(),b,item,q,st)); sid+=1
sales.sort(key=lambda r:r[1])
sales=[(i+1,)+r[1:] for i,r in enumerate(sales)]
def v(x): return 'NULL' if x is None else (str(x) if isinstance(x,(int,float)) else "'"+x.replace("'","''")+"'")
sql=["CREATE TABLE menu(item_id INTEGER PRIMARY KEY, item TEXT, category TEXT, price REAL);",
"CREATE TABLE branches(branch_id INTEGER PRIMARY KEY, name TEXT, city TEXT, opened TEXT);",
"CREATE TABLE staff(staff_id INTEGER PRIMARY KEY, name TEXT, branch_id INTEGER, role TEXT, salary INTEGER, manager_id INTEGER);",
"CREATE TABLE sales(sale_id INTEGER PRIMARY KEY, sale_date TEXT, branch_id INTEGER, item_id INTEGER, qty INTEGER, staff_id INTEGER);"]
for t,rows in [('menu',menu),('branches',branches),('staff',staff),('sales',sales)]:
    sql.append(f"INSERT INTO {t} VALUES "+",".join("("+",".join(v(x) for x in r)+")" for r in rows)+";")
open('data/cafe.sql','w').write("\n".join(sql)+"\n")
M={m[0]:m for m in menu}; B={b[0]:b for b in branches}; S={s[0]:s for s in staff}
lines=["sale_id,date,branch,city,item,category,price,qty,total,staff"]
for r in sales:
    m=M[r[3]]; b=B[r[2]]
    lines.append(f"{r[0]},{r[1]},{b[1]},{b[2]},{m[1]},{m[2]},{m[3]},{r[4]},{m[3]*r[4]},{S[r[5]][1]}")
open('data/cafe_sales.csv','w').write("\n".join(lines)+"\n")
js="window.CAFE_SQL="+json.dumps("\n".join(sql))+";\nwindow.CAFE_CSV="+json.dumps("\n".join(lines)+"\n")+";\n"
open('js/data.js','w').write(js)
print(len(sales), sum(M[r[3]][3]*r[4] for r in sales))
