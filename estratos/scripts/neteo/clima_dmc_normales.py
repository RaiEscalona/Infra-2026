"""Parsea el producto DMC RE3006 (normales diarias 1991-2020, Quinta Normal 330020):
tabla de precipitación ACUMULADA diaria normal; deriva totales mensuales por diferencia.
Uso: uv run python -I clima_dmc_normales.py <html>  -> JSON a stdout."""
import sys, re, html, json
t = open(sys.argv[1], encoding="utf-8").read()
tb = t[t.find("<table"):]
# cada fila empieza con <td>DIA</td> (sin clase); los meses cortos traen menos celdas al final
grid = {}
for chunk in re.split(r"<td>", tb)[1:]:
    cells = [html.unescape(re.sub(r"<[^>]+>", "", c)).strip() for c in re.findall(r"(?:^|<td[^>]*>)(.*?)</td>", chunk, flags=re.S)]
    if not cells or not cells[0].isdigit():
        continue
    vals = [float(x) if re.fullmatch(r"-?\d+(\.\d+)?", x) else None for x in cells[1:13]]
    grid[int(cells[0])] = vals + [None] * (12 - len(vals))
last = []
for m in range(12):
    vals = [grid[d][m] for d in sorted(grid) if grid[d][m] is not None]
    last.append(vals[-1])
monthly = [round(last[0], 1)] + [round(last[m] - last[m - 1], 1) for m in range(1, 12)]
json.dump({"acumulado_fin_mes_mm": last, "mensual_mm": monthly, "anual_mm": last[-1], "dias": len(grid)}, sys.stdout)
