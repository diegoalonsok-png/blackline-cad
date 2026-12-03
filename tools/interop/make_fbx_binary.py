"""Writes a small binary FBX 7.4 file (two boxes, one child of the other, a material each,
one compressed array) used to test the binary FBX importer against an independent reader."""
import struct, sys, zlib


class L(int):
    pass


def prop(v):
    if isinstance(v, L):
        return b'L' + struct.pack('<q', v)
    if isinstance(v, bool):
        return b'C' + struct.pack('<?', v)
    if isinstance(v, int):
        return b'L' + struct.pack('<q', v) if abs(v) > 2**31 - 1 else b'I' + struct.pack('<i', v)
    if isinstance(v, float):
        return b'D' + struct.pack('<d', v)
    if isinstance(v, str):
        b = v.encode()
        return b'S' + struct.pack('<I', len(b)) + b
    if isinstance(v, tuple):  # (type, values, compress)
        t, vals, comp = v
        raw = b''.join(struct.pack('<' + {'d': 'd', 'i': 'i'}[t], x) for x in vals)
        data = zlib.compress(raw) if comp else raw
        return t.encode() + struct.pack('<III', len(vals), 1 if comp else 0, len(data)) + data
    raise TypeError(v)


def node(name, props=(), kids=(), offset=0):
    pb = b''.join(prop(p) for p in props)
    nb = name.encode()
    head_len = 13 + len(nb) + len(pb)
    body = b''
    pos = offset + head_len
    for k in kids:
        kb = node(*k, offset=pos)
        body += kb
        pos += len(kb)
    if kids:
        body += b'\0' * 13
    end = offset + head_len + len(body)
    return struct.pack('<IIIB', end, len(props), len(pb), len(nb)) + nb + pb + body


def p70(*rows):
    return ('Properties70', (), [('P', r) for r in rows])


def box(gid, comp):
    v = [0, 0, 0, 100, 0, 0, 100, 100, 0, 0, 100, 0, 0, 0, 100, 100, 0, 100, 100, 100, 100, 0, 100, 100]
    q = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]
    idx = [i for f in q for i in f[:-1] + [-f[-1] - 1]]
    return ('Geometry', (L(gid), 'Geometry::Box\x00\x01Geometry', 'Mesh'), [
        ('Vertices', (('d', [float(x) for x in v], comp),)),
        ('PolygonVertexIndex', (('i', idx, False),)),
    ])


def model(mid, name, t):
    return ('Model', (L(mid), 'Model::' + name + '\x00\x01Model', 'Mesh'), [
        p70(('Lcl Translation', 'Lcl Translation', '', 'A', *[float(x) for x in t]))])


def material(mid, name, rgb):
    return ('Material', (L(mid), 'Material::' + name + '\x00\x01Material', ''), [
        p70(('DiffuseColor', 'Color', '', 'A', *rgb))])


def build():
    top = [
        ('FBXHeaderExtension', (), [('FBXVersion', (7400,))]),
        ('GlobalSettings', (), [p70(('UpAxis', 'int', 'Integer', '', 2), ('UnitScaleFactor', 'double', 'Number', '', 1.0))]),
        ('Objects', (), [box(10, True), box(11, False), model(20, 'Mesa', (0, 0, 0)), model(21, 'Silla', (300, 0, 0)),
                         material(30, 'Madera', (0.6, 0.4, 0.2)), material(31, 'Rojo', (0.8, 0.1, 0.1))]),
        ('Connections', (), [('C', ('OO', L(c), L(q))) for c, q in ((20, 0), (21, 20), (10, 20), (11, 21), (30, 20), (31, 21))]),
    ]
    out = b'Kaydara FBX Binary  \x00\x1a\x00' + struct.pack('<I', 7400)
    for k in top:
        out += node(*k, offset=len(out))
    out += b'\0' * 13
    return out


if __name__ == '__main__':
    open(sys.argv[1], 'wb').write(build())
