"""Berth 13. Rebuild the three registered headquarters plates from the repo root:
blender -b -t 6 -P tools/assets/berth13/stage.py
Add -- study to write half-size PNGs under artifacts instead. Like the title,
this is an offline set. Orthographic sight lines through the two ribs separate
the three independent restoration tracks. The front monitors are live DOM.
"""
import bpy
import bmesh
import random
import sys
from pathlib import Path
from math import sin, cos, pi
from mathutils import Vector

study = 'study' in sys.argv
folder = Path('artifacts/headquarters' if study else 'public/assets/ui/berth13')
folder.mkdir(exist_ok=True, parents=True)
mesh_cache = {}

def mat(name, rgb, metal=.4, glow=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*rgb, 1)
    p.inputs['Metallic'].default_value = metal
    p.inputs['Roughness'].default_value = .37
    p.inputs['Emission Color'].default_value = (*rgb, 1)
    p.inputs['Emission Strength'].default_value = glow
    return m

def prop(mesh, m, x, y, z):
    obj = bpy.data.objects.new(m.name, mesh)
    scene.collection.objects.link(obj)
    obj.location = (x,y,z)
    return obj

def block(x,y,z,w,d,h,m,bevel=.04):
    key = m,w,d,h,bevel
    if key not in mesh_cache:
        b = bmesh.new()
        bmesh.ops.create_cube(b, size=1)
        bmesh.ops.scale(b, vec=(w,d,h), verts=b.verts[:])
        if bevel:
            bmesh.ops.bevel(b, geom=b.edges[:], offset=min(bevel,min(w,d,h)*.43),segments=2,affect='EDGES')
        mesh = bpy.data.meshes.new(m.name)
        b.to_mesh(mesh)
        mesh.materials.append(m)
        b.free()
        mesh_cache[key] = mesh
    return prop(mesh_cache[key],m,x,y,z)

def tube(a,b,r,m,n=16,top=None):
    v = Vector(b)-Vector(a)
    key = m,r,n,top
    if key not in mesh_cache:
        bm = bmesh.new()
        bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r,radius2=r if top is None else top,depth=1)
        mesh = bpy.data.meshes.new('turn')
        bm.to_mesh(mesh)
        mesh.materials.append(m)
        bm.free()
        mesh_cache[key] = mesh
    obj = prop(mesh_cache[key],m,*((Vector(a)+Vector(b))*.5))
    obj.rotation_euler = v.to_track_quat('Z','Y').to_euler()
    obj.scale.z = v.length
    return obj

def ring(x,y,z,r,wire,m,tilt=0,spin=0):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=wire, major_segments=64,minor_segments=8,
        location=(x,y,z),rotation=(tilt,0,spin))
    bpy.context.object.data.materials.append(m)

def cord(points,m,r=.036):
    c = bpy.data.curves.new('loom','CURVE')
    c.dimensions='3D'
    c.bevel_depth=r
    c.bevel_resolution=2
    s=c.splines.new('BEZIER')
    s.bezier_points.add(len(points)-1)
    for p,co in zip(s.bezier_points,points):
        p.co=co
        p.handle_left_type=p.handle_right_type='AUTO'
    c.materials.append(m)
    prop(c,m,0,0,0)

def lamp(x,y,z,color,energy,size=1):
    light=bpy.data.lights.new('practical','POINT')
    light.energy=energy
    light.color=color
    light.shadow_soft_size=size
    obj=bpy.data.objects.new('lamp',light)
    scene.collection.objects.link(obj)
    obj.location=(x,y,z)

def crate(x,y,z,paint):
    block(x,y,z+.38,1.26,.86,.74,paint,.09)
    block(x,y,z+.72,1.33,.91,.14,steel)
    for s in (-1,1):
        block(x+s*.43,y,z+.4,.13,.96,.8,rubber)
    block(x,y-.45,z+.45,.41,.05,.16,rubber)
    block(x,y-.49,z+.45,.22,.03,.046,amber)

def rib(x):
    block(x,3,2.4,.48,1.4,5.6,rubber)
    for i in range(3):
        block(x,2.15,1+i*1.52,.46,.54,1.46,steel,.1)
        block(x,1.86,1+i*1.52,.23,.04,.9,void)
    tube((x,2.8,5.1),(x,1.28,4.35),.28,coal,8)
    block(x,1.35,4.46,.48,.42,.35,white)
    block(x,1.14,4.46,.28,.05,.13,ice)
    block(x,1.29,.34,.64,2.2,.7,steel,.12)
    for i in range(3):
        block(x,.35+i*.32,.7,.43,.17,.025,coal)
    block(x,-2,-.01,.13,5.4,.04,rubber,0)

def well(x,accent):
    for z,r,h,m in [(.12,1.91,.24,void),(.32,1.78,.18,steel),(.47,1.66,.14,coal),(.57,1.51,.1,rubber)]:
        tube((x,1.49,z-h/2),(x,1.49,z+h/2),r,m,24)
    ring(x,1.49,.62,1.38,.043,accent)
    for i in range(20):
        a=i*pi/10
        block(x+1.72*cos(a),1.49+1.72*sin(a),.44,.21,.24,.14,coal).rotation_euler.z=a

def frame(x,level,num):
    block(x,3.54,2.38,4.98,.44,5.18,coal)
    for j in range(8):
        block(x,3.22,.42+.52*j,4.48,.21,.49,steel if level else coal)
        block(x,3.1,.42+.52*j,3.94,.04,.31,rubber)
    for s in (-1,1):
        for i in range(2):
            xx = x+s*(1.84+i*.27)
            tube((xx,2.95,.11),(xx,2.95,4.8),.112,steel if i else copper)
            for z in (.6,2.9,3.1,4.12):
                tube((xx,2.95,z),(xx,2.95,z+.14),.138,rubber)
        block(x+1.66*s,2.87,2.56,.075,.09,2.89,ice if level else red)
    block(x,2.88,4.82,4.73,.91,.58,steel,.13)
    block(x,2.34,4.87,3.2,.22,.29,rubber)
    for i in range(3):
        block(x+(i-1)*.84,2.21,4.86,.75,.05,.093,ice if level else red)
    block(x,3.4,5.2,4.82,1.31,.33,coal,.08)
    for s in (-1,1):
        for j in range(4):
            block(x+s*(1.23+j*.23),3.48,5.38,.11,.84,.025,void)
    if level:
        lamp(x,1.03,4.66,(.72,.88,1),155,.7)
        lamp(x,2.12,2.6,[(1,.22,.04),(.05,.52,1),(.34,1,.46)][num],230)
        return
    lamp(x,1.5,4.2,(1,.17,.04),68,.7)
    lamp(x-.82,1.58,1.73,[(1,.32,.05),(.12,.58,1),(.12,1,.46)][num],95,.8)
    for j in range(7):
        block(x,2.81,.54+j*.58,3.24,.22,.56,coal if j%2 else steel)
    for s in (-1,1):
        block(x+s*.98,2.62,2.39,.16,.29,4.14,rubber)
    for j in range(2):
        block(x,2.36,2.55,3.8,.18,.19,orange).rotation_euler.y=(-1)**j*.51
    block(x,2.21,2.56,.73,.38,.76,rubber,.13)
    for i in (-1,0,1):
        block(x+.15*i,2,2.56,.09,.04,.31,red).rotation_euler.y=.35
    for j in range(num+2):
        cord([(x-2+j*.24,2.03,4.66),(x-1.6+j*.4,1.87,3.56-j*.23),
              (x+1.6-j*.25,1.94,4.65)],rubber,.048)
    crate(x-.82,1,.59,coal)
    if num!=1:
        crate(x-.77,1,1.38,steel)
    crate(x+.85,.44,.55,orange if not num else coal)
    cord([(x-1.9,2,1.5),(x-1.9,.05,.12),(x,-1,.08),(x+1.7,-.6,.06),(x+2.05,1.6,1.2)],rubber,.078)
    for i in range(16):
        block(x+rng.uniform(-1.9,1.9),rng.uniform(-1.36,-.66),.09,rng.uniform(.09,.43),.12,.14,rng.choice([coal,steel,rubber])).rotation_euler.z=rng.random()*pi

def forge(x,lv):
    # Articulated press and heating coils.
    for i in range(4):
        tube((x,1.38,.67+i*.17),(x,1.38,.81+i*.17),.64+i*.069,steel if i%2 else copper,10)
    ring(x,1.38,1.38,.7,.073,amber)
    lamp(x,1.38,1.77,(1,.21,.019),180,.38)
    for k in range(3):
        block(x,1.38,1.48+k*.09,1,.63,.084,amber if k!=1 else orange).rotation_euler.z=k*.22
    for s in ([-1,1] if lv==2 else [-1]):
        p=[(x+s*1.22,1.88,.64),(x+s*1.62,1.88,2.18),(x+s*.76,1.62,3.42),(x+s*.31,1.36,2.28)]
        for a,b in zip(p,p[1:]):
            tube(a,b,.23,orange,8)
            tube(Vector(a)+Vector((0,-.17,0)),Vector(b)+Vector((0,-.17,0)),.078,white)
            xx,y,z=b
            tube((xx,y+.28,z),(xx,y-.28,z),.34,rubber,12)
            tube((xx,y-.28,z),(xx,y-.34,z),.23,steel,12)
            tube((xx,y-.35,z),(xx,y-.36,z),.11,amber,12)
        tube(p[-1],(x+s*.27,1.36,1.83),.2,coal,8,.08)
        cord([p[0],(x+s*1.91,1.83,2.88),(x+s*1.02,1.64,3.73),p[-1]],rubber,.063)
    if lv==2:
        for i in range(22):
            p=(x+rng.uniform(-1.1,1.1),rng.uniform(.32,1.28),rng.uniform(1.48,2.26))
            tube(p,Vector(p)+Vector((.056,0,.082)),.014,amber,6)
    else:
        crate(x+1.24,2,.61,orange)

def relay(x,lv):
    for i in range(4):
        tube((x,1.54,.6+i*.14),(x,1.54,.71+i*.14),.87-i*.1,ice if i==2 else steel,12)
    r=.94 if lv==2 else .65
    lamp(x,.68,2.6,(.09,.75,1),135,.61)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=r,location=(x,1.54,2.68))
    globe=bpy.context.object
    globe.data.materials.append(ice)
    globe.modifiers.new('lattice','WIREFRAME').thickness=.016
    for i in range(1 if lv==1 else 3):
        ring(x,1.54,2.68,r+.42+i*.13,.057,copper if i==1 else white,.88+i*.39,-.54+i*.6)
    for s in (-1,1):
        block(x+s*1.25,1.64,1.02,.52,.62,1.04,coal,.13)
        block(x+s*1.25,1.32,1.02,.14,.04,.63,ice)
        if lv==2:
            tube((x+s*1.82,.74,.1),(x+s*1.82,.74,3.35),.07,steel,8)
            tube((x+s*1.82,.74,2.53),(x+s*1.82,.74,3.21),.09,ice,8)

def garden(x,lv):
    tube((x,1.52,.63),(x,1.52,1.12),1.06,white,16,1.24)
    tube((x,1.52,1.12),(x,1.52,1.18),1.12,coal)
    ring(x,1.52,1.13,1.21,.06,mint)
    lamp(x,.65,1.89,(.44,1,.25),123,.54)
    height=1.27 if lv==1 else 2.75
    tube((x,1.52,1.13),(x,1.52,1.13+height),.158,copper,9,.044)
    for i in range(24*lv):
        a=i*2.39
        z=rng.uniform(.1,.94)
        r=(1-z*.67)*rng.uniform(.55,1.47)
        p=Vector((x+r*cos(a),1.52+r*sin(a),1.13+z*height))
        tube((x,1.52,1.11+z*height*.61),p,.052,copper,6,.02)
        for j in range(4):
            b=a+j*pi/2
            leaf=Vector((.36*cos(b),.36*sin(b),rng.uniform(.06,.46)))
            tube(p,p+leaf,.21,rng.choice(leaves),6,.01)
    if lv==2:
        for i in range(13):
            a=i*2.39
            p=Vector((x+1.04*cos(a),1.52+1.08*sin(a),rng.uniform(1.76,3.31)))
            tube(p,p+Vector((0,0,.18)),.104,amber,8,.073)

def desk(x):
    # Tilt the display toward the camera. The projected inner face is 3.13 x 1.76.
    y,z=-3.48,1.36
    block(x,y,.23,4.36,2.14,.47,coal,.16)
    block(x,y,.57,3.21,1.15,.84,rubber,.1)
    block(x,y-.48,.32,3.75,.81,.18,steel,.075)
    block(x,y-.9,.32,1.44,.05,.053,ice)
    for s in (-1,1):
        block(x+s*1.83,y,.97,.48,1.36,1.65,steel,.18)
        block(x+s*1.86,y-.74,1.16,.22,.22,.73,coal)
        for i in range(4):
            block(x+s*1.86,y-.87,1.45-i*.17,.14,.025,.066,amber if not i else rubber)
    for i,m in enumerate([steel,rubber,void]):
        block(x,y-i*.12,z+i*.053,3.61-i*.24,.24,2.16-i*.2,m,.076).rotation_euler.x=-.42

def assemble(level):
    block(0,0,-.45,16,11,.83,void)
    for col in range(-7,8):
        for row in range(-5,4):
            block(col,row,-.04,.98,.98,.13,coal if (col+row)%3 else steel,.037)
    for i,x in enumerate((-5,0,5)):
        for s in (-1,1):
            block(x+s*2.18,-1.34,.04,.046,5.23,.022,white)
            for j in range(10):
                block(x+s*1.96,-1.78-.29*j,.04,.24,.105,.021,orange).rotation_euler.z=s*.48
        well(x,[amber,ice,mint][i] if level else red)
        frame(x,level,i)
        if level:
            [forge,relay,garden][i](x,level)
        desk(x)
    for x in (-7.5,-2.5,2.5,7.5):
        rib(x)
    lamp(0,-6,7,(.47,.72,1),1250,4)
    for x in (-6,6):
        lamp(x,-3.96,4,(.58,.78,1),389,2.4)
        lamp(x,-1,.52,(.13,.49,.93),82,1.3)

for level in [0,1,2]:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mesh_cache.clear()
    rng=random.Random(13)
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=4 if study else 18
    scene.cycles.max_bounces=4
    scene.cycles.use_denoising=True
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.world=bpy.data.worlds.new('dusk')
    scene.world.color=(.021,.042,.068)
    void=mat('glass',(.003,.008,.012))
    rubber=mat('gasket',(.014,.019,.027),.1)
    coal=mat('cast',(.056,.085,.11))
    steel=mat('deck',(.19,.254,.295),.66)
    white=mat('enamel',(.82,.78,.68),.21)
    copper=mat('brass',(.42,.17,.047),.57)
    orange=mat('paint',(.8,.19,.021),.27)
    ice=mat('signal',(.07,.67,1),0,4)
    amber=mat('filament',(1,.34,.04),0,6)
    red=mat('standby',(1,.084,.013),0,3)
    mint=mat('grow',(.16,1,.5),0,4)
    leaves=[mat('leaf',c,0,.18) for c in [(.17,.48,.08),(.57,.72,.07),(.02,.26,.12),(.04,.54,.24)]]
    assemble(level)
    target=Vector((0,0,2.04))
    bpy.ops.object.camera_add(location=target+Vector((0,-20*cos(.42),20*sin(.42))))
    cam=bpy.context.object
    cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type='ORTHO'
    cam.data.ortho_scale=15
    scene.camera=cam
    scene.render.resolution_x=1800
    scene.render.resolution_y=1080
    scene.render.resolution_percentage=50 if study else 100
    scene.render.image_settings.file_format='PNG' if study else 'WEBP'
    scene.render.image_settings.quality=93
    scene.render.filepath=str((folder/f'deck-{level}').resolve())
    bpy.ops.render.render(write_still=True)
