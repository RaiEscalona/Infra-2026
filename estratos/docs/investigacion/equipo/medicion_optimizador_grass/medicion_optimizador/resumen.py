import json,sys
for line in sys.stdin:
    if not line.startswith('{"P"'): continue
    d=json.loads(line)
    print({k:d[k] for k in ['P','candidatos','grupos','cols','binX','binZ','rows','nnz','tGen','memMB']})
    for s in d['solves']: print(f"  {s['label']:20s} {s['ms']:6d} ms  {s['status']:10s} gap={s.get('gap')}  A={s.get('A')} M={s.get('M')} slack={s.get('slack')}")
    print('  IIS', d['iis']); print('  total', d['totalFrenteMs'])
