import json,sys
for f in sys.argv[1:]:
    for line in open(f):
        if not line.startswith('{"P"'): continue
        d=json.loads(line); p=d['P']
        print(f"== L={p['L']} B={p['B']} cand={d['candidatos']} grupos={d['grupos']} cols={d['cols']} filas={d['rows']} zf={d['binZ']} total={d['total']} ms monotono={d['frenteMonotono']}")
        for s in d['solves']: print(f"   {s['label']:14s} {s['ms']:5d} ms {s['status']:9s} gap={s['gap']}%  A={s.get('A')} M={s.get('M')} h={s.get('h')}")
