"""Proxy liviano de movilidad en tiempo real para el visor (solo biblioteca estándar).

Uso:  python3 scripts/movilidad/proxy_tiempo_real.py [--port 8787]
Endpoints (todos JSON, con Access-Control-Allow-Origin: *):
  GET /red/prediccion?paradero=PA433
      Llegadas de buses Red a un paradero (código SIMT = stop_id del GTFS DTPM / campo simt de bip_subidas_paradas).
      Fuente: https://www.red.cl/predictorPlus/prediccion?t=<jwt>&codsimt=<paradero>  (no oficial como API pública:
      es el backend del "¿Cuándo llega?" de red.cl). El jwt se obtiene de la página
      https://www.red.cl/planifica-tu-viaje/cuando-llega/ (variable `$jwt`, base64), expira en ~1 h.
      CORS: la fuente responde Access-Control-Allow-Origin: https://www.red.cl -> el navegador NO puede llamarla directo.
      Respuesta: servicios.item[] con servicio, destino, horaprediccionbus1/2 (texto), distanciabus1/2 (m), ppubus1/2 (patente).
  GET /bikes
      GeoJSON FeatureCollection de estaciones Bike Santiago (GBFS v2, PBSC) con disponibilidad en vivo.
      Fuente: https://santiago.publicbikesystem.net/customer/gbfs/v2/gbfs.json  (CORS: * -> el visor puede llamarla directo;
      este endpoint solo une station_information + station_status).
Caché en memoria: 20 s por paradero, 30 s bicicletas. No hace más de 1 req/s a cada origen.
"""
import base64, json, re, sys, threading, time, urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

UA = {"User-Agent": "Mozilla/5.0 (infra-futuro visor)", "Referer": "https://www.red.cl/planifica-tu-viaje/cuando-llega/"}
GBFS = "https://santiago.publicbikesystem.net/customer/gbfs/v2/pt"
_lock = threading.Lock()
_cache = {}
_token = {"jwt": None, "exp": 0}
_last_call = {}


def _get(url, timeout=15):
    host = urllib.parse.urlparse(url).netloc
    with _lock:
        wait = 1.0 - (time.time() - _last_call.get(host, 0))
        if wait > 0:
            time.sleep(wait)
        _last_call[host] = time.time()
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.read()


def red_token():
    if _token["jwt"] and time.time() < _token["exp"] - 120:
        return _token["jwt"]
    html = _get("https://www.red.cl/planifica-tu-viaje/cuando-llega/?codsimt=PA433").decode("utf-8", "ignore")
    jwt = base64.b64decode(re.search(r"\$jwt = '([^']+)'", html).group(1)).decode()
    payload = jwt.split(".")[1]
    exp = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4))).get("exp", time.time() + 600)
    _token.update(jwt=jwt, exp=exp)
    return jwt


def cached(key, ttl, fn):
    hit = _cache.get(key)
    if hit and time.time() - hit[0] < ttl:
        return hit[1]
    val = fn()
    _cache[key] = (time.time(), val)
    return val


def prediccion(paradero):
    if not re.fullmatch(r"[A-Za-z]{1,3}\d{1,5}", paradero or ""):
        raise ValueError("paradero inválido (ej. PA433)")
    url = f"https://www.red.cl/predictorPlus/prediccion?t={red_token()}&codsimt={paradero.upper()}"
    return json.loads(_get(url))


def bikes():
    info = json.loads(_get(f"{GBFS}/station_information"))["data"]["stations"]
    stat = {s["station_id"]: s for s in json.loads(_get(f"{GBFS}/station_status"))["data"]["stations"]}
    feats = []
    for s in info:
        st = stat.get(s["station_id"], {})
        feats.append({"type": "Feature", "geometry": {"type": "Point", "coordinates": [s["lon"], s["lat"]]},
                      "properties": {"station_id": s["station_id"], "nombre": s.get("name"), "capacidad": s.get("capacity"),
                                     "bicis_disponibles": st.get("num_bikes_available"),
                                     "anclajes_disponibles": st.get("num_docks_available"),
                                     "operativa": st.get("is_renting"), "actualizado": st.get("last_reported")}})
    return {"type": "FeatureCollection", "features": feats}


class H(BaseHTTPRequestHandler):
    def _send(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        q = urllib.parse.parse_qs(u.query)
        try:
            if u.path == "/red/prediccion":
                p = q.get("paradero", [""])[0].upper()
                self._send(200, cached(("red", p), 20, lambda: prediccion(p)))
            elif u.path == "/bikes":
                self._send(200, cached("bikes", 30, bikes))
            else:
                self._send(404, {"error": "usa /red/prediccion?paradero=PA433 o /bikes"})
        except ValueError as e:
            self._send(400, {"error": str(e)})
        except Exception as e:  # error del origen
            self._send(502, {"error": f"{type(e).__name__}: {e}"})


if __name__ == "__main__":
    port = int(sys.argv[sys.argv.index("--port") + 1]) if "--port" in sys.argv else 8787
    print(f"proxy movilidad en http://localhost:{port}")
    ThreadingHTTPServer(("127.0.0.1", port), H).serve_forever()
