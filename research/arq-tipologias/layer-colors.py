"""Aplica a los DXF de assets/arq-tipologias/v1 los colores de capa de docs/architecture-plan-drawing-standard.md.
Solo agrega el color verdadero (grupo 420) en la tabla de capas; no toca geometria, bloques ni textos. Se puede repetir."""
import glob, gzip, pathlib, re
ROOT = pathlib.Path(__file__).resolve().parents[2]
COLORS = {'PUERTAS': 0xF2BC79, 'VENTANAS': 0x82D5FF, 'SANITARIOS': 0x8AE3DF, 'COCINA': 0xFFD17D,
          'EQUIPAMIENTO': 0xE1B5FF, 'COTAS': 0xFFFFFF}

def patch(text):
    nl = '\r\n' if '\r\n' in text else '\n'
    a = text.index('AcDbSymbolTable', text.index(nl + 'LAYER' + nl)); b = text.index('ENDTAB', a)
    lines = text[a:b].split(nl); out = []; name = None; i = 1
    out.append(lines[0])
    while i + 1 < len(lines):
        code, val = lines[i].strip(), lines[i + 1]
        if code == '0': name = None
        if code == '2': name = val.strip()
        if code == '420' and name in COLORS: i += 2; continue
        out += [lines[i], val]
        if code == '62' and name in COLORS: out += ['420', str(COLORS[name])]
        i += 2
    out += lines[i:]
    return text[:a] + nl.join(out) + text[b:]

if __name__ == '__main__':
    n = 0
    for f in sorted(glob.glob(str(ROOT / 'assets/arq-tipologias/v1/*.dxf.gz'))):
        old = gzip.decompress(open(f, 'rb').read()).decode('utf-8'); new = patch(old)
        if new != old: open(f, 'wb').write(gzip.compress(new.encode('utf-8'), 9, mtime=0)); n += 1
    print(n, 'DXF actualizados')
