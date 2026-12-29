# SPDX-License-Identifier: GPL-3.0-or-later
# Este guion se ejecuta dentro de Blender (GNU GPL) y por eso se distribuye bajo GPL-3.0-or-later,
# separado del resto de CAD2D3D, que solo lo invoca como programa externo por línea de comandos.
# Blender es una marca registrada de la Blender Foundation; CAD2D3D no está afiliado a ella.
# CAD2D3D · render local con Blender (gratis). Recibe: escena.glb, estilo, cámara JSON, salida PNG.
import bpy, sys, json, math, mathutils
args = sys.argv[sys.argv.index('--') + 1:]
glb, style, cam_json, out = args[0], args[1], args[2], args[3]
cam = json.loads(cam_json)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
sc = bpy.context.scene
def rgb(name):
    p = name.split('_')
    try: return tuple(int(v) / 255 for v in p[1:4])
    except Exception: return (0.8, 0.8, 0.8)
def mat(name, col, rough=.6, metal=0, trans=0, wood=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if trans:
        slot = b.inputs.get('Transmission Weight') or b.inputs.get('Transmission')
        if slot is not None: slot.default_value = trans
        b.inputs['IOR'].default_value = 1.45
    if wood:
        nt = m.node_tree; w = nt.nodes.new('ShaderNodeTexWave'); w.wave_profile = 'SAW'
        w.inputs['Scale'].default_value = .6; w.inputs['Distortion'].default_value = 6; w.inputs['Detail'].default_value = 4
        tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.6, 5, 1)
        nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], w.inputs['Vector'])
        cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (*[c * .86 for c in col], 1); cr.color_ramp.elements[1].color = (*col, 1)
        nt.links.new(w.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
    return m
WHITE = (0.93, 0.92, 0.90); OAK = (0.78, 0.62, 0.44); DARK = (0.12, 0.13, 0.14)
M = {}
def remap(m):
    c = rgb(m.name); glass = '_t' in m.name.split('mat_')[-1]
    r, g, b = c; warm = r > g > b and r - b > .15; dark = max(c) < .35; green = g > r and g > b
    if style == 'croquis': return M.setdefault('w', mat('w', (0.96, 0.96, 0.95), .8))
    if glass: return M.setdefault('glass', mat('glass', (0.9, 0.95, 1), .02, trans=1))
    if style == 'blanco':
        if warm and not dark: return M.setdefault('oak', mat('oak', OAK, .5, wood=True))
        return M.setdefault('w', mat('w', (0.95, 0.94, 0.92), .75))
    if dark: return M.setdefault('dark', mat('dark', DARK, .35, .6))
    if warm: return M.setdefault('oak', mat('oak', OAK, .45, wood=True))
    if green: return M.setdefault('linen', mat('linen', (0.62, 0.62, 0.60), .95))
    return M.setdefault('wh', mat('wh', WHITE, .6))
# Preserve GLB material colors and PBR data in the physical color mode.
# Transparent CAD materials are treated as dielectrics, not inferred from RGB.
def physical_material(m):
    if not m or not m.use_nodes: return m
    bsdf = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not bsdf or '_t' not in m.name.split('mat_')[-1]: return m
    key = 'physical:' + m.name
    if key not in M:
        g = m.copy(); g.name = key
        b = next(n for n in g.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        a = b.inputs.get('Alpha')
        if a:
            for link in list(a.links): g.node_tree.links.remove(link)
            a.default_value = 1
        tr = b.inputs.get('Transmission Weight') or b.inputs.get('Transmission')
        if tr: tr.default_value = 1
        b.inputs['Roughness'].default_value = .045
        b.inputs['IOR'].default_value = 1.45
        M[key] = g
    return M[key]

mesh_count = 0
lo = mathutils.Vector((1e9, 1e9, 1e9)); hi = -lo
for o in list(bpy.data.objects):
    if o.type != 'MESH' or not o.data.polygons: continue
    mesh_count += 1
    for v in o.bound_box:
        w = o.matrix_world @ mathutils.Vector(v); lo = mathutils.Vector(map(min, lo, w)); hi = mathutils.Vector(map(max, hi, w))
    if style == 'color':
        for i, m in enumerate(o.data.materials):
            if m: o.data.materials[i] = physical_material(m)
        continue
    n = o.name.lower()
    if n.startswith(('losa', 'slab', 'floor', 'piso')):
        o.data.materials.clear(); o.data.materials.append(mat('floor', OAK if style != 'croquis' else (0.95, 0.95, 0.94), .4, wood=style != 'croquis')); continue
    if n.startswith(('muro', 'wall')):
        o.data.materials.clear(); o.data.materials.append(M.setdefault('wall', mat('wall', (0.95, 0.94, 0.92), .85))); continue
    for i, m in enumerate(o.data.materials):
        if m: o.data.materials[i] = remap(m)
if not mesh_count: raise ValueError('Empty render scene')
size = max((hi - lo).length, 4)
bpy.ops.mesh.primitive_plane_add(size=size * 12, location=((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z - .005))
bpy.context.object.data.materials.append(mat('ground', (0.36, 0.38, 0.35) if style == 'color' else (0.97, 0.97, 0.96), .88))
az = math.radians(float(cam.get('sunAzimuth', 215))); el = math.radians(float(cam.get('sunElevation', 42)))
# One physical sky with sun disk, avoiding double solar energy.
wd = bpy.data.worlds.new('Architectural environment'); sc.world = wd; wd.use_nodes = True
nt = wd.node_tree
bg = nt.nodes['Background']
if style == 'color':
    sky = nt.nodes.new('ShaderNodeTexSky')
    sky.sky_type = 'NISHITA'
    sky.sun_elevation = max(0.001, min(math.pi / 2, el))
    sky.sun_rotation = az
    sky.sun_disc = el > 0
    sky.sun_size = math.radians(.53)
    sky.altitude = .1
    sky.air_density = 1
    sky.dust_density = .6
    sky.ozone_density = 1
    nt.links.new(sky.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 1 if el > 0 else .035
else:
    bpy.ops.object.light_add(type='SUN'); sun = bpy.context.object
    sun.rotation_euler = mathutils.Vector((-math.cos(el) * math.cos(az), -math.cos(el) * math.sin(az), -math.sin(el))).to_track_quat('-Z', 'Y').to_euler()
    sun.data.energy = 4.5; sun.data.angle = math.radians(6); sun.data.color = (1, .96, .9)
    bg.inputs['Color'].default_value = (0.95, 0.96, 0.98, 1)
    bg.inputs['Strength'].default_value = .55
bpy.ops.object.camera_add(location=cam['position']); c = bpy.context.object; sc.camera = c
c.rotation_euler = (mathutils.Vector(cam['target']) - mathutils.Vector(cam['position'])).to_track_quat('-Z', 'Y').to_euler()
if cam.get('ortho'):
    c.data.type = 'ORTHO'; c.data.ortho_scale = float(cam.get('orthoScale', size))
else:
    c.data.sensor_fit = 'VERTICAL'; c.data.angle_y = math.radians(max(5, min(150, float(cam.get('fov', 35)))))
sc.render.engine = 'CYCLES'
sc.cycles.samples = max(8, min(256, int(cam.get('samples', 64))))
sc.cycles.use_denoising = True
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = .025
sc.cycles.max_bounces = 12
sc.cycles.diffuse_bounces = 6
sc.cycles.glossy_bounces = 6
sc.cycles.transmission_bounces = 8
sc.cycles.transparent_max_bounces = 8
sc.cycles.sample_clamp_indirect = 10
sc.render.resolution_percentage = 100
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGB'
sc.render.resolution_x = int(cam.get('width', 1600)); sc.render.resolution_y = int(cam.get('height', 1000))
sc.view_settings.view_transform = 'AgX' if bpy.app.version >= (4, 0, 0) else 'Filmic'
sc.view_settings.exposure = 0 if style == 'color' else -.2
if style != 'color':
    sc.render.use_freestyle = True; sc.render.line_thickness_mode = 'ABSOLUTE'; sc.render.line_thickness = 1.3 if style == 'croquis' else .9
    fs = sc.view_layers[0].freestyle_settings; ls = fs.linesets[0] if fs.linesets else fs.linesets.new('l')
    ls.select_by_visibility = True; ls.select_crease = True; ls.select_border = True; ls.select_silhouette = True; fs.crease_angle = math.radians(140)
    lsty = ls.linestyle or bpy.data.linestyles.new('ls'); ls.linestyle = lsty
    lsty.color = (0.12, 0.12, 0.13) if style == 'croquis' else (0.35, 0.35, 0.36)
sc.render.filepath = out
try:
    bpy.ops.render.render(write_still=True)
except RuntimeError as exc:
    # Some distribution builds omit OpenImageDenoise. Do not silently fail or
    # pretend denoising ran. Increase sampling and log the degraded capability.
    if 'without OpenImageDenoiser' not in str(exc): raise
    print('Render quality: OIDN unavailable; retrying without denoising', flush=True)
    sc.cycles.use_denoising = False
    for layer in sc.view_layers:
        if hasattr(layer.cycles, 'use_denoising'):
            layer.cycles.use_denoising = False
    sc.cycles.samples = max(sc.cycles.samples, 128)
    sc.cycles.adaptive_threshold = .015
    bpy.ops.render.render(write_still=True)
