"""Generate original GLBs and orthographic previews. Run with Blender 4.3 in background."""
import bpy, sys, math
from math import pi, sin, cos, tau, radians
from mathutils import Vector
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from collection import OUT, ITEMS

def material(name, rgb, metallic=0, rough=.45):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    node = m.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value = (*rgb,1)
    node.inputs['Roughness'].default_value = rough
    node.inputs['Metallic'].default_value = metallic
    return m

oak = material('Roble', (.52,.273,.108))
teak = material('Teca', (.355,.151,.061))
steel = material('Grafito', (.045,.057,.061), .5, .29)
linen = material('Lino', (.86,.748,.55), 0,.81)
green = material('Salvia', (.21,.36,.284), 0,.82)
brass = material('Latón', (.79,.445,.14), .79, .24)
white = material('Opal', (.98,.936,.78),0,.29)
clay = material('Terracota', (.52,.111,.053), .17)
stone = material('Piedra', (.65,.565,.49),0,.73)
soil = material('Tierra', (.049,.023,.014))
parts = []

def finish(m, edge=0, smooth=False):
    o=bpy.context.object
    o.data.materials.append(m)
    if edge:
        mod=o.modifiers.new('Radio','BEVEL')
        mod.width=edge
        mod.segments=3
        mod.harden_normals=True
    if smooth:
        for p in o.data.polygons:
            p.use_smooth=abs(p.normal.z)<.999
    parts.append(o)
    return o

def box(x,y,z,w,d,h,m,edge=.004,rx=0,rz=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
    o=bpy.context.object
    o.dimensions=(w,d,h)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler=(rx,0,rz)
    return finish(m,min(edge,min(w,d,h)*.46))

def rod(p,q,r,m,n=32):
    a,b=Vector(p),Vector(q)
    bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=(b-a).length,location=(a+b)*.5)
    o=finish(m,0,True)
    o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    return o

def disk(z,r,h,m,x=0,y=0):
    rod((x,y,z),(x,y,z+h),r,m,64)

def lathe(profile,m,n=64):
    # Radius/height profile runs counterclockwise in the r,z plane.
    verts=[(r*cos(tau*i/n),r*sin(tau*i/n),z) for r,z in profile for i in range(n)]
    faces=[(k+i,k+(i+1)%n,k+(i+1)%n+n,k+i+n) for k in range(0,len(verts)-n,n) for i in range(n)]
    faces.extend([tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))])
    mesh=bpy.data.meshes.new('Perfil')
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    ob=bpy.data.objects.new('Perfil',mesh)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active=ob
    return finish(m,0,True)

def polar(n):
    for i in range(n):
        a=i*tau/n
        yield a,cos(a),sin(a)

def build(code):
    if code=='pergola':
        for x in [-1.57,1.57]:
            for y in [-1.30,1.30]:
                box(x,y,1.2,.14,.14,2.4,teak)
                box(x,y,.09,.162,.162,.18,steel)
                box(x,y,2.32,.151,.151,.13,steel)
                for z in (.06,2.32):
                    rod((x,y-.086,z),(x,y+.086,z),.019,brass,12)
        for y in [-1.30,1.30]:
            box(0,y,2.47,3.6,.14,.16,teak)
        for i in range(19):
            box((i-9)*.19,0,2.625,.075,3,.15,oak)
    elif code=='hongo':
        lathe([(.115,0),(.115,.012),(.102,.022),(.078,.03),(.052,.063),(.036,.146),(.034,.29)],clay)
        disk(.213,.037,.025,brass)
        disk(.245,.17,.009,white)
        lathe([(.188,.25),(.19,.258)]+[(.19*cos(a*.5*pi/16),.258+.162*sin(a*.5*pi/16)) for a in range(1,16)]+[(.002,.42)],clay)
        disk(.248,.19,.006,brass)
    elif code=='banco':
        for x in [-.66,.66]:
            for y in [-.205,.205]:
                box(x,y,.204,.055,.055,.408,steel)
                box(x,y,.012,.09,.09,.024,steel)
            box(x,0,.407,.055,.56,.05,steel)
            box(x,.25,.619,.05,.046,.457,steel,rx=-.115)
        for i in range(6):
            box(0,-.26+i*.09,.452,1.8,.08,.04,oak,.008)
        for i in range(3):
            box(0,.190+i*.014,.563+i*.119,1.8,.04,.113,teak,.007,rx=-.115)
    elif code=='aro':
        for z,h,r,m in [(0,.018,.444,white),(.018,.044,.45,brass)]:
            # Open annulus, with inner and outer cylindrical walls.
            bpy.ops.mesh.primitive_torus_add(major_segments=80,minor_segments=4,major_radius=r-.023,minor_radius=.023,location=(0,0,z+h/2))
            o=finish(m)
            for v in o.data.vertices:
                a=math.atan2(v.co.y,v.co.x)
                d=(v.co.x**2+v.co.y**2)**.5-(r-.023)
                rr=r if d-v.co.z>0 else r-.046
                v.co=(rr*cos(a),rr*sin(a),h/2 if d+v.co.z>0 else -h/2)
        for _,x,y in polar(3):
            rod((.426*x,.426*y,.06),(.06*x,.06*y,1.065),.003,steel,12)
        disk(1.06,.088,.04,steel)
    elif code=='macetero':
        box(0,0,.218,1.47,.45,.428,steel,.024)
        for i in range(5):
            for y in [-.23,.23]:
                box(0,y,.056+.087*i,1.50,.02,.077,oak)
            for x in [-.74,.74]:
                box(x,0,.056+.087*i,.02,.44,.077,oak)
        box(0,0,.433,1.415,.374,.015,soil)
        for x in [-.682,.682]:
            box(x,.186,1.04,.045,.045,1.22,steel)
        for i in range(12):
            box(0,.146,.54+i*.097,1.44,.029,.065,teak)
        box(0,0,.018,1.37,.38,.036,steel)
    elif code=='reposera':
        for x in [-.33,.33]:
            box(x,0,.235,.06,1.96,.10,teak)
            for y in [-.83,.83]:
                box(x,y,.10,.06,.09,.2,teak)
            rod((x,.29,.225),(x,.764,.656),.015,steel)
        for i in range(14):
            box(0,-.936+.086*i,.257,.61,.069,.046,oak)
        box(0,-.363,.341,.625,1.204,.112,linen,.04)
        box(0,.547,.551,.625,.793,.103,green,.042,rx=.60)
        for x in [-.329,.329]:
            box(x,.55,.493,.041,.813,.05,teak,rx=.60)
    elif code=='baliza':
        disk(0,.09,.024,steel)
        disk(.024,.066,.578,steel)
        for a,x,y in polar(20):
            box(x*.068,y*.068,.312,.012,.012,.557,steel,.002,rz=a)
        disk(.60,.084,.021,brass)
        disk(.621,.069,.196,white)
        disk(.817,.09,.033,steel)
        for a,x,y in polar(4):box(.076*x,.076*y,.72,.009,.011,.206,steel,rz=a)
    elif code=='mesa':
        disk(0,.36,.022,steel)
        disk(.022,.105,.658,steel)
        for i in range(-6,7):
            y=i*.091
            w=2*math.sqrt(.60**2-(abs(y)+.043)**2)
            box(0,y,.72,w,.086,.058,oak,.008)
        disk(.665,.414,.024,steel)
        disk(.687,.595,.009,teak)
        # A circular rim frames the individual slats.
        bpy.ops.mesh.primitive_torus_add(major_segments=80,minor_segments=12,major_radius=.585,minor_radius=.015,location=(0,0,.735))
        finish(teak,0,True)
    elif code=='taburete':
        for a,x,y in polar(4):
            rod((.204*x,.204*y,.006),(.125*x,.125*y,.692),.016,steel)
            disk(0,.016,.012,steel,.204*x,.204*y)
        bpy.ops.mesh.primitive_torus_add(major_segments=48,minor_segments=10,major_radius=.177,minor_radius=.011,location=(0,0,.246))
        finish(brass,0,True)
        disk(.672,.172,.027,steel)
        lathe([(.185,.691),(.212,.71),(.22,.75),(.207,.76),(.15,.748),(.05,.739)],oak)
    elif code=='aplique':
        rod((0,.111,.15),(0,.14,.15),.12,steel,64)
        rod((0,-.033,.046),(0,.125,.046),.015,brass)
        disk(0,.056,.069,brass,0,-.020)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,radius=.12,location=(0,-.02,.18))
        finish(white,0,True)
    elif code=='parasol':
        disk(0,.32,.066,stone)
        disk(.066,.065,.195,steel)
        disk(.26,.032,2.29,teak)
        for a,x,y in polar(8):
            rod((0,0,2.475),(1.397*x,1.397*y,2.029),.013,oak)
            rod((0,0,1.68),(.81*x,.81*y,2.22),.012,teak)
            x1,y1=cos(a+pi/4),sin(a+pi/4)
            mesh=bpy.data.meshes.new('Lona')
            mesh.from_pydata([(0,0,2.504),(1.4*x,1.4*y,2.05),(1.4*x1,1.4*y1,2.05),(1.4*x,1.4*y,1.938),(1.4*x1,1.4*y1,1.938)],[],[(0,1,2),(2,1,3,4)])
            mesh.update()
            ob=bpy.data.objects.new('Lona',mesh)
            bpy.context.collection.objects.link(ob)
            bpy.context.view_layer.objects.active=ob
            finish(linen if cos(4*a)>0 else green)
            ob.modifiers.new('Tela','SOLIDIFY').thickness=.004
        disk(2.501,.045,.049,brass)
    elif code=='lineal':
        box(0,0,.048,1.5,.08,.068,steel,.009)
        box(0,0,.012,1.452,.065,.024,white)
        box(0,0,.926,.90,.068,.048,steel)
        for x in [-.414,.414]:
            disk(.08,.004,.829,steel,x)
            disk(.082,.016,.055,brass,x)
    elif code=='sillon':
        for x in [-.385,.385]:
            for y in [-.334,.334]:box(x,y,.265,.056,.056,.53,teak)
            box(x,0,.548,.07,.82,.045,oak,.013)
            box(x,0,.24,.06,.788,.095,teak)
        for y in [-.335,.335]:box(0,y,.235,.724,.065,.085,teak)
        box(0,-.063,.358,.714,.69,.153,green,.062)
        box(0,.29,.585,.707,.186,.36,linen,.069,rx=-.16)
    elif code=='brasero':
        lathe([(.282,0),(.288,.013),(.228,.122),(.22,.158)],steel)
        lathe([(.197,.151),(.267,.177),(.359,.239),(.408,.298),(.449,.402),(.45,.42),(.429,.42),(.392,.316),(.347,.258),(.242,.194),(.139,.19)],clay)
        disk(.191,.223,.016,steel)
    elif code=='tripode':
        for a,x,y in polar(3):
            rod((.257*x,.257*y,.01),(-.028*x,-.028*y,1.281),.017,teak)
            disk(0,.018,.03,brass,.257*x,.257*y)
        disk(1.077,.064,.065,brass)
        disk(1.12,.022,.391,steel)
        bpy.ops.mesh.primitive_cone_add(vertices=64,radius1=.28,radius2=.211,depth=.418,location=(0,0,1.407),end_fill_type='NOTHING')
        finish(linen,0,True).modifiers.new('Lino','SOLIDIFY').thickness=.003
        for z,r in [(1.206,.276),(1.611,.21)]:
            bpy.ops.mesh.primitive_torus_add(major_segments=64,minor_segments=8,major_radius=r,minor_radius=.006,location=(0,0,z))
            finish(brass,0,True)
    elif code=='auxiliar':
        lathe([(.197,0),(.208,.011),(.209,.047),(.16,.081),(.132,.322),(.149,.362),(.19,.402)],clay)
        disk(.397,.201,.018,brass)
        lathe([(.234,.413),(.26,.425),(.26,.471),(.249,.48)],stone)
    else: raise ValueError(code)

def export(item):
    code,es,en,_,w,d,h,_=item
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    parts.clear()
    build(code)
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    obj=bpy.context.object
    obj.name=obj.data.name='Patio '+code
    print('DIM',code,*[round(v,4) for v in obj.dimensions],flush=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/(code+'.glb')), use_selection=True, export_format='GLB',export_yup=True,export_cameras=False,export_lights=False)
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=12
    scene.cycles.max_bounces=4
    scene.cycles.use_denoising=False
    scene.render.film_transparent=True
    scene.render.resolution_x,scene.render.resolution_y,scene.render.resolution_percentage=820,710,100
    scene.world.use_nodes=True
    bg=scene.world.node_tree.nodes.get('Background')
    bg.inputs[0].default_value=(.84,.895,1,1)
    bg.inputs[1].default_value=.63
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    span=max(w,d,h)
    center=Vector((0,0,h/2))
    for pt,power,size in [((-1.3,-1.8,2.2),86,1.65),((1,1.6,1.65),61,1.5),((1.5,-.75,1.1),19,1.3)]:
        loc=Vector(pt)*span+center
        bpy.ops.object.light_add(type='AREA', location=loc)
        light=bpy.context.object
        light.data.energy=power*span**2
        light.data.size=size*span
        light.rotation_euler=(center-loc).to_track_quat('-Z','Y').to_euler()
    direction=Vector((.82,-1.55,.91 if code not in ['aro','mesa','brasero'] else 1.23)).normalized()
    bpy.ops.object.camera_add(location=center+direction*span*4)
    cam=bpy.context.object
    cam.rotation_euler=(-direction).to_track_quat('-Z','Y').to_euler()
    scene.camera=cam
    cam.data.type='ORTHO'
    cam.data.clip_start=.001
    bpy.context.view_layer.update()
    inv=cam.matrix_world.inverted()
    pts=[inv@v.co for v in obj.data.vertices]
    x0,x1,y0,y1=min(p.x for p in pts),max(p.x for p in pts),min(p.y for p in pts),max(p.y for p in pts)
    cam.location+=cam.rotation_euler.to_matrix()@Vector(((x0+x1)/2,(y0+y1)/2,0))
    cam.data.ortho_scale=max(x1-x0,(y1-y0)*820/710)*1.126
    scene.render.image_settings.file_format='WEBP'
    scene.render.image_settings.color_mode='RGBA'
    scene.render.image_settings.quality=91
    scene.render.filepath=str(OUT/(code+'.webp'))
    bpy.ops.render.render(write_still=True)

if __name__=='__main__':
    codes=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    for item in ITEMS:
        if not codes or item[0] in codes: export(item)
