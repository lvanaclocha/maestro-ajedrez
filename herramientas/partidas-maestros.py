"""Reduce los PGN de retransmisiones de Lichess (CC BY-SA 4.0) a las partidas entre jugadores fuertes, una por línea en JSON.
   zstd -dc lichess_db_broadcast_2026-11.pgn.zst | python3 herramientas/partidas-maestros.py > 2026-11.ndjson"""
import sys, re, json
MIN = 2300
MAQUINAS = re.compile(r'\bTCEC\b|computer|engine', re.I)  # torneos entre programas: ahí no hay maestros
H = re.compile(r'^\[(\w+) "(.*)"\]$'); EV = re.compile(r'\[%eval ([^\]]+)\]'); TOK = re.compile(r'\{[^}]*\}|\d+\.+|[^\s{}]+'); vistos = set(); n = k = 0
def fuera(h, mov):
    global n, k
    n += 1
    try: a, b = int(h.get('WhiteElo', 0)), int(h.get('BlackElo', 0))
    except ValueError: return
    if a < MIN or b < MIN or h.get('Variant', 'Standard') != 'Standard' or 'FEN' in h or h.get('Result') not in ('1-0', '0-1', '1/2-1/2'): return
    m, e, mal = [], [], []
    for t in TOK.findall(mov):
        if t[0] == '{':
            x = EV.search(t)
            if x and m and len(e) < len(m): e += [None] * (len(m) - 1 - len(e)) + [x[1]]
        elif t[0].isdigit() and t.endswith('.') or t in ('1-0', '0-1', '1/2-1/2', '*') or t[0] in '$(': continue
        else:
            mal.append(1 if t.endswith(('?', '??')) or '?' in t else 0); m.append(t.rstrip('?!'))
    if len(m) < 16 or MAQUINAS.search(h.get('BroadcastName') or h.get('Event', '')): return
    clave = (h.get('White'), h.get('Black'), ' '.join(m[:40]), h.get('Result'))
    if clave in vistos: return
    vistos.add(clave); k += 1; url = h.get('GameURL', '').rstrip('/').split('/')
    print(json.dumps({'b': h.get('White'), 'n': h.get('Black'), 'eb': a, 'en': b, 'tb': h.get('WhiteTitle', ''), 'tn': h.get('BlackTitle', ''), 'r': h['Result'], 'd': h.get('Date', ''), 'f': int(bool(h.get('WhiteFideId') and h.get('BlackFideId'))), 't': h.get('BroadcastName') or h.get('Event', ''), 'c': h.get('TimeControl', ''), 'eco': h.get('ECO', ''), 'ap': h.get('Opening', ''), 'u': '/'.join(url[-2:]), 'm': ' '.join(m), 'e': e if sum(x is not None for x in e) > len(m) * .9 else None}, ensure_ascii=False, separators=(',', ':')))
h, mov = {}, []
for l in sys.stdin:
    l = l.rstrip('\n'); q = H.match(l)
    if q:
        if mov: fuera(h, ' '.join(mov)); h, mov = {}, []
        h[q[1]] = q[2]
    elif l: mov.append(l)
if mov: fuera(h, ' '.join(mov))
print(n, 'leídas', k, 'elegidas', file=sys.stderr)
