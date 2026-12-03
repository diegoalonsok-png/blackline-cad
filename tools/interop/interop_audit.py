"""CAD2D3D · batería de interoperabilidad (gratuita, reproducible).

1. Genera una vivienda real en el programa (ARQASSIST → BIM 2D→3D).
2. Exporta desde el módulo 3D en cada formato.
3. Abre cada archivo con un lector independiente (IfcOpenShell, ezdxf, trimesh, pygltflib).
4. Vuelve a importar cada archivo en CAD2D3D, en una página limpia, y registra lo recuperado.
5. Escribe report.json y report.md.

Uso: python3 tools/interop/interop_audit.py <carpeta_salida>
Requiere: playwright (chromium), ifcopenshell, ezdxf, trimesh, pygltflib.
"""
import functools, http.server, json, os, sys, threading, time, collections, logging, io
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else 'interop-out').resolve()
OUT.mkdir(parents=True, exist_ok=True)
EXPORTS = [  # command, file name, label
    ('ifcout', 'casa-BIM.ifc', 'IFC4 BIM'),
    ('ifcmesh', 'casa-teselado.ifc', 'IFC4 teselado'),
    ('dxf', 'casa-3D.dxf', 'DXF 3D'),
    ('obj', 'casa.obj', 'OBJ + MTL'),
    ('glb', 'casa.glb', 'glTF binario (GLB)'),
    ('stl', 'casa.stl', 'STL'),
    ('ply', 'casa.ply', 'PLY'),
    ('off', 'casa.off', 'OFF'),
    ('dae', 'casa.dae', 'COLLADA (DAE)'),
    ('3ds', 'casa.3ds', '3D Studio (3DS)'),
    ('fbx', 'casa.fbx', 'FBX'),
    ('gltf', 'casa.gltf', 'glTF texto'),
]
HOUSE = 'vivienda con 2 dormitorios, baño, living y cocina'


def serve():
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    h.log_message = lambda *a: None
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, 'http://127.0.0.1:%d/index.html' % srv.server_address[1]


def cmd3d(pg, command):
    pg.evaluate("c=>{const i=document.querySelector('#cad3dCommand');i.focus();i.value=c;i.form.requestSubmit()}", command)


def status(pg):
    return pg.evaluate("document.querySelector('.cad3dStatus')?.textContent||''")


def open_app(browser, url):
    ctx = browser.new_context(accept_downloads=True, viewport={'width': 1500, 'height': 900})
    pg = ctx.new_page()
    pg.goto(url, wait_until='domcontentloaded')
    pg.wait_for_function("Boolean(window.CAD2D_ARQ_SOLVE_PREVIEW&&window.CAD2D_EXTENSIONS?.commands?.ARQASSIST)", timeout=90000)
    pg.evaluate("window.confirm=()=>true;window.alert=()=>{};window.prompt=(m)=>/STL/i.test(String(m))?'m':'2.8; 0; 0.20'")
    return ctx, pg


def build_house(pg):
    pg.evaluate("window.CAD2D_EXTENSIONS.commands.ARQASSIST()")
    pg.evaluate("t=>{const el=document.querySelector('#cadArqInstructionBar [data-arq-text]');el.value=t;el.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#cadArqInstructionBar [data-arq-run]').click();}", HOUSE)
    pg.wait_for_function("document.getElementById('statusHint')?.textContent?.includes('click origin')", timeout=60000)
    b = pg.evaluate("(()=>{const r=document.getElementById('cadCanvas').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()")
    pg.mouse.click(b[0] + b[2] * .35, b[1] + b[3] * .35)
    pg.wait_for_timeout(1500)
    plan = pg.evaluate("""(()=>{const st=CAD2D_CORE.state,k=e=>st.blocks[e.blockName]?.parametric?.kind||'';const es=st.entities;
      return {walls:new Set(es.filter(e=>e.wall2d).map(e=>(e.arqBatch??'')+':'+e.wall2d.group)).size,doors:es.filter(e=>e.type==='blockRef'&&/door/.test(k(e))).length,
       windows:es.filter(e=>e.type==='blockRef'&&/window/.test(k(e))).length,rooms:es.find(e=>e.arqPlan)?.arqPlan?.rooms?.length||0,furniture:es.filter(e=>e.type==='blockRef'&&!/door|window/.test(k(e))).length}})()""")
    pg.click('#cad3dOpen')
    pg.wait_for_function("Boolean(document.querySelector('#cad3dCommand'))", timeout=60000)
    pg.wait_for_timeout(3000)
    cmd3d(pg, 'bimfrom2d')
    pg.wait_for_timeout(4000)
    return plan, status(pg)


def export_all(pg):
    files = {}
    for command, name, label in EXPORTS:
        try:
            with pg.expect_download(timeout=30000) as d:
                cmd3d(pg, command)
            d.value.save_as(OUT / name)
            files[name] = {'label': label, 'status': status(pg), 'bytes': (OUT / name).stat().st_size}
            if command == 'obj':
                with pg.expect_download(timeout=10000) as d2:
                    pass
                d2.value.save_as(OUT / 'CAD2D3D.mtl')
        except Exception as e:
            files[name] = {'label': label, 'error': str(e).splitlines()[0][:200], 'status': status(pg)}
    return files


def check_ifc(path):
    import ifcopenshell, ifcopenshell.validate, ifcopenshell.geom, ifcopenshell.util.element as ue
    f = ifcopenshell.open(str(path))
    log = logging.getLogger('ifc-validate'); buf = io.StringIO(); hd = logging.StreamHandler(buf); log.addHandler(hd); log.setLevel(logging.ERROR)
    ifcopenshell.validate.validate(f, log); log.removeHandler(hd)
    s = ifcopenshell.geom.settings(); ok = bad = 0
    for p in f.by_type('IfcElement'):
        if p.is_a('IfcOpeningElement'):
            continue
        try:
            ifcopenshell.geom.create_shape(s, p); ok += 1
        except Exception:
            bad += 1
    classes = collections.Counter(p.is_a() for p in f.by_type('IfcProduct'))
    return {'reader': 'IfcOpenShell %s' % ifcopenshell.version, 'schema': f.schema, 'validation_errors': len([l for l in buf.getvalue().splitlines() if l.strip()]),
            'geometry_ok': ok, 'geometry_failed': bad, 'classes': dict(classes),
            'hosted_doors_windows': sum(1 for e in f.by_type('IfcDoor') + f.by_type('IfcWindow') if e.FillsVoids),
            'quantities': len(f.by_type('IfcElementQuantity')), 'materials': sorted({m.Name for m in f.by_type('IfcMaterial')})}


def check_dxf(path):
    import ezdxf
    from ezdxf import recover
    doc, aud = recover.readfile(str(path))
    msp = doc.modelspace()
    meshes = [e for e in msp if e.dxftype() == 'POLYLINE' and e.is_poly_face_mesh]
    return {'reader': 'ezdxf %s' % ezdxf.__version__, 'audit_errors': len(aud.errors), 'entities_by_layer': dict(collections.Counter(e.dxf.layer for e in msp)),
            'polyface_meshes': len(meshes), 'faces': sum(len(list(p.faces())) for p in meshes) + sum(1 for e in msp if e.dxftype() == '3DFACE')}


def check_assimp(path):
    import assimp_py
    sc = assimp_py.import_file(str(path), assimp_py.Process_Triangulate)
    names = set(m.name for m in sc.meshes)
    return {'reader': 'Assimp (assimp_py)', 'objects': len(sc.meshes), 'faces': int(sum(m.num_faces for m in sc.meshes)),
            'materials': len(sc.materials), 'named_objects': len(names),
            'extent_m': assimp_extent(sc, path)}


def assimp_extent(sc, path):
    # Assimp leaves FBX in file units (cm when UnitScaleFactor is applied); report the size in metres.
    import numpy as np
    pts = np.concatenate([np.asarray(m.vertices, dtype=float).reshape(-1, 3) for m in sc.meshes])
    ext = pts.max(0) - pts.min(0)
    return [round(float(x), 2) for x in ext]


def check_mesh(path):
    import trimesh
    sc = trimesh.load(str(path), force='scene', process=False)
    geoms = list(sc.geometry.values())
    mats = set()
    for g in geoms:
        m = getattr(g.visual, 'material', None)
        if m is not None and getattr(m, 'name', None):
            mats.add(m.name)
    r = {'reader': 'trimesh %s' % trimesh.__version__, 'objects': len(geoms), 'faces': int(sum(len(g.faces) for g in geoms)), 'materials': len(mats),
         'bounds_m': [round(float(v), 3) for v in sc.bounds.flatten()] if len(geoms) else None, 'object_names_sample': list(sc.geometry.keys())[:6]}
    if str(path).endswith('.glb'):
        import pygltflib
        g = pygltflib.GLTF2().load(str(path))
        r['gltf'] = {'reader': 'pygltflib', 'nodes': len(g.nodes), 'meshes': len(g.meshes), 'materials': len(g.materials), 'asset': g.asset.version}
    return r


def reimport(browser, url, name):
    ctx, pg = open_app(browser, url)
    try:
        pg.click('#cad3dOpen'); pg.wait_for_function("Boolean(document.querySelector('#cad3dCommand'))", timeout=60000); pg.wait_for_timeout(2500)
        before = pg.evaluate("document.querySelectorAll('#cad3dLab .objectList li, #cad3dLab [data-record-id]').length")
        pg.set_input_files('#cad3dLab .cad3dOBJInput', str(OUT / name))
        t0 = time.time(); msg = ''
        while time.time() - t0 < 120:
            msg = status(pg)
            if any(w in msg.lower() for w in ('importado', 'objects', 'error', 'no se pudo', 'supera')) and 'leyendo' not in msg.lower():
                break
            pg.wait_for_timeout(500)
        return {'status': msg[:300]}
    finally:
        ctx.close()


def main():
    srv, url = serve()
    report = {'date': time.strftime('%Y-%m-%d %H:%M'), 'house': HOUSE}
    with sync_playwright() as p:
        browser = p.chromium.launch(args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'])
        ctx, pg = open_app(browser, url)
        report['plan2d'], report['bim_from_2d'] = build_house(pg)
        report['exports'] = export_all(pg)
        ctx.close()
        for command, name, label in EXPORTS:
            e = report['exports'][name]
            if 'error' in e:
                continue
            try:
                e['independent'] = check_ifc(OUT / name) if name.endswith('.ifc') else check_dxf(OUT / name) if name.endswith('.dxf') else check_assimp(OUT / name) if name.endswith(('.3ds', '.fbx', '.dae')) else check_mesh(OUT / name)
                if name.endswith('.dae'):
                    try:
                        import collada
                        c = collada.Collada(str(OUT / name), ignore=[collada.common.DaeUnsupportedError])
                        e['independent_pycollada'] = {'geometries': len(c.geometries), 'materials': len(c.materials), 'nodes': len(c.scene.nodes) if c.scene else 0, 'errors': len(c.errors)}
                    except Exception as err: e['independent_pycollada'] = {'error': str(err)[:200]}
                if name.endswith(('.obj', '.glb', '.gltf')):
                    try: e['independent_assimp'] = check_assimp(OUT / name)
                    except Exception as err: e['independent_assimp'] = {'error': str(err)[:200]}
            except Exception as err:
                e['independent'] = {'error': str(err)[:300]}
            try:
                e['reimport_cad2d3d'] = reimport(browser, url, name)
            except Exception as err:
                e['reimport_cad2d3d'] = {'error': str(err).splitlines()[0][:200]}
        report['imports_from_other_programs']={}
        for sample in sorted((ROOT/'tools/interop/samples').glob('*.ifc')):
            target=OUT/sample.name
            target.write_bytes(sample.read_bytes())
            try: report['imports_from_other_programs'][sample.name]=reimport(browser,url,sample.name)
            except Exception as err: report['imports_from_other_programs'][sample.name]={'error':str(err).splitlines()[0][:200]}
        browser.close()
    srv.shutdown()
    (OUT / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=1))
    lines = ['# Interoperabilidad CAD2D3D · ' + report['date'], '', 'Vivienda de prueba: ' + HOUSE, '', 'Planta 2D: ' + json.dumps(report['plan2d'], ensure_ascii=False), '', '| Formato | Tamaño | Lector independiente | Resultado | Reimportación en CAD2D3D |', '|---|---|---|---|---|']
    for command, name, label in EXPORTS:
        e = report['exports'][name]
        ind = e.get('independent', {})
        if 'error' in e:
            lines.append('| %s | — | — | export falló: %s | — |' % (label, e['error'])); continue
        if name.endswith('.ifc'):
            res = '%s · %d errores · geometría %d/%d · %s' % (ind.get('schema'), ind.get('validation_errors', -1), ind.get('geometry_ok', 0), ind.get('geometry_ok', 0) + ind.get('geometry_failed', 0), ', '.join('%s %d' % (k.replace('Ifc', ''), v) for k, v in sorted(ind.get('classes', {}).items())))
        elif name.endswith('.dxf'):
            res = '%d errores · %d mallas · capas %s' % (ind.get('audit_errors', -1), ind.get('polyface_meshes', 0), ', '.join('%s %d' % kv for kv in ind.get('entities_by_layer', {}).items()))
        else:
            res = '%d objetos · %d caras · %d materiales' % (ind.get('objects', 0), ind.get('faces', 0), ind.get('materials', 0)) if 'error' not in ind else 'error: ' + ind['error']
        lines.append('| %s | %.0f KB | %s | %s | %s |' % (label, e['bytes'] / 1024, ind.get('reader', '—'), res, (e.get('reimport_cad2d3d') or {}).get('status') or (e.get('reimport_cad2d3d') or {}).get('error', '—')))
    lines += ['', '## IFC de otros programas → CAD2D3D', '', '| Archivo | Resultado de la importación |', '|---|---|']
    for k, v in report.get('imports_from_other_programs', {}).items():
        lines.append('| %s | %s |' % (k, v.get('status') or v.get('error')))
    (OUT / 'report.md').write_text('\n'.join(lines) + '\n')
    print('\n'.join(lines))


if __name__ == '__main__':
    main()
