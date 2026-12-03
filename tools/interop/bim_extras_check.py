"""BIM extras in the real app: ARQASSIST house + L stair, spiral stair, column, beam, cylinder
and extruded profile with BIM properties, saved and reopened as .3DJSON, then IFC + quantity take-off.
Usage: python3 tools/interop/bim_extras_check.py OUT_DIR"""
import json, sys
from pathlib import Path
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else 'interop-out').resolve()
sys.argv = [sys.argv[0], str(OUT)]
sys.path.insert(0, str(Path(__file__).parent))
import interop_audit as A
from playwright.sync_api import sync_playwright

EXTRA = [
    {'type': 'stair', 'x': 2, 'y': 12, 'z': 0, 'w': 4.16, 'd': 1.1, 'h': 2.8, 'stepCount': 16, 'stairLayout': 'l', 'stairBuild': 'waist', 'rails': 'both', 'railStyle': 'metal', 'railHeight': .95, 'name': 'Escalera principal', 'styleId': 'stair-l'},
    {'type': 'stair', 'x': 9, 'y': 12, 'z': 0, 'w': 4.16, 'd': .9, 'h': 2.8, 'stepCount': 16, 'stairLayout': 'spiral', 'stairBuild': 'open', 'innerRadius': .1, 'turnAngle': 360, 'rails': 'left', 'styleId': 'stair-spiral'},
    {'type': 'box', 'bimClass': 'Column', 'name': 'Column', 'x': -1, 'y': -1, 'z': 0, 'w': .3, 'd': .3, 'h': 3, 'bimProps': {'FireRating': 'F120', 'Status': 'NEW'}},
    {'type': 'box', 'bimClass': 'Beam', 'name': 'Beam', 'x': 2, 'y': -1, 'z': 2.55, 'w': 6, 'd': .2, 'h': .45},
    {'type': 'cylinder', 'x': 6, 'y': -1, 'z': 0, 'radius': .15, 'h': 3, 'bimClassOverride': 'column', 'bimProps': {'LoadBearing': True}},
    {'type': 'profile2d', 'x': 12, 'y': 0, 'z': 0, 'profilePoints': [[0, 0], [1.2, 0], [1.2, .6], [0, .6]], 'profileClosed': True, 'extrudedHeight': .9, 'name': 'Mesada', 'bimClassOverride': 'furniture'},
]


def main():
    srv, url = A.serve()
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'])
        ctx, pg = A.open_app(b, url)
        print('casa', A.build_house(pg))
        with pg.expect_download() as d:
            A.cmd3d(pg, 'json')
        data = json.loads(Path(d.value.path()).read_text())
        top = max(r['id'] for r in data['records'])
        wall = next(r for r in data['records'] if r['type'] == 'wall')
        wall['bimProps'] = {'FireRating': 'F60', 'AcousticRating': 'Rw 48 dB', 'ThermalTransmittance': 1.35}
        for i, r in enumerate(EXTRA):
            data['records'].append({**r, 'id': top + 1 + i, 'layerId': '0', 'rot': 0, 'openings': []})
        src = OUT / 'bim-extras.3djson'
        src.write_text(json.dumps(data))
        pg.set_input_files('#cad3dLab .fileInput', str(src))
        pg.wait_for_timeout(5000)
        print('abrir', A.status(pg)[:160])
        for command, name in (('ifcout', 'bim-extras.ifc'), ('computo', 'bim-extras-computo.csv'), ('json', 'bim-extras-reabierto.3djson')):
            with pg.expect_download(timeout=60000) as d:
                A.cmd3d(pg, command)
            d.value.save_as(OUT / name)
            print(command, A.status(pg)[:300])
        back = json.loads((OUT / 'bim-extras-reabierto.3djson').read_text())
        print('persistencia', [(r['type'], r.get('bimClassOverride'), r.get('bimProps')) for r in back['records'] if r.get('bimProps') or r.get('bimClassOverride')])
        b.close()
    srv.shutdown()


if __name__ == '__main__':
    main()
