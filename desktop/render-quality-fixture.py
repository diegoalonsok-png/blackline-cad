# SPDX-License-Identifier: GPL-3.0-or-later
# Original synthetic BIM-like scene; no third-party assets.
import bpy, sys, os, json
folder = sys.argv[sys.argv.index('--')+1]
os.makedirs(folder, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
def material(name,c,rough=.65,metal=0):
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    return m
concrete=material('mat_170_165_155',(.43,.40,.35))
wood=material('mat_156_87_41',(.33,.12,.045),.43)
blue=material('mat_40_84_130',(.03,.09,.22),.35)
metal=material('mat_35_35_35',(.04,.04,.04),.22,.85)
glass=material('mat_220_240_250_t25',(.76,.87,.95),.06)
white=material('mat_230_230_230',(.8,.8,.8))
def box(n,p,dim,m):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p)
    o=bpy.context.object;o.name=n;o.dimensions=dim
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(m)
box('slab', (0,0,.12),(8,6,.24),concrete)
box('roof', (0,0,3.2),(8.4,6.4,.25),concrete)
box('wall back',(0,2.9,1.65),(8,.2,3),white)
box('wall side',(-3.9,0,1.65),(.2,6,3),concrete)
box('wall side2',(3.9,0,1.65),(.2,6,3),wood)
for x in [-3.85,-1.95,0,1.95,3.85]:
    box('window mullion',(x,-2.9,1.65),(.075,.12,3),metal)
for x in [-2.9,-.975,.975,2.9]:
    box('window glazing',(x,-2.9,1.65),(1.8,.025,2.9),glass)
box('sofa',(0,.65,.45),(2.6,.95,.55),blue)
box('sofa back',(0,1.03,.93),(2.6,.22,.65),blue)
box('table',(0,-.65,.55),(1.4,.65,.10),wood)
for x in [-.6,.6]:
    for y in [-.88,-.42]:
        box('table leg',(x,y,.28),(.06,.06,.5),metal)
bpy.ops.export_scene.gltf(filepath=os.path.join(folder,'scene.glb'),export_format='GLB')
for name,pos,target,fov in [('exterior',(11,-13,7),(0,0,1.5),40),('interior',(3,-2,1.65),(-1,1,1.3),60)]:
    cam=dict(position=pos,target=target,fov=fov,sunAzimuth=245,sunElevation=38,width=960,height=600,samples=48)
    with open(os.path.join(folder,name+'.json'),'w') as f: json.dump(cam,f)
