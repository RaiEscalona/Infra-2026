# Descarga por rangos en paralelo, con reintento por trozo, del tile de altura de copa Meta/WRI que cubre Santiago.
import urllib.request, os, sys, concurrent.futures as cf, time
URL = 'https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/210231031.tif'
OUT = 'data/neteo/arbolado/raw/210231031.tif'
SIZE = 332331833; CH = 8 * 1024 * 1024
parts = [(i, min(i + CH, SIZE) - 1) for i in range(0, SIZE, CH)]
tmp = OUT + '.rangos'
with open(tmp, 'ab') as f: f.truncate(SIZE)
done_f = tmp + '.ok'; done = set(open(done_f).read().split()) if os.path.exists(done_f) else set()
def get(p):
    a, b = p
    if str(a) in done: return a
    for k in range(6):
        try:
            r = urllib.request.urlopen(urllib.request.Request(URL, headers={'Range': f'bytes={a}-{b}'}), timeout=60).read()
            assert len(r) == b - a + 1
            with open(tmp, 'r+b') as f: f.seek(a); f.write(r)
            with open(done_f, 'a') as f: f.write(f'{a}\n')
            return a
        except Exception as e:
            time.sleep(2 + k)
    raise RuntimeError(f'trozo {a} falló')
with cf.ThreadPoolExecutor(10) as ex:
    for n, _ in enumerate(ex.map(get, parts)): print(n + 1, '/', len(parts), flush=True)
os.replace(tmp, OUT); os.remove(done_f); print('DONE')
