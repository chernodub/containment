"""The lunge. A single locked Cycles stage for the beauty and all five plates."""
import argparse
import json
import random
import sys
from pathlib import Path
sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[4]
DEST = ROOT / 'artifacts/nextgen/aaa-art/title-aaa/a2-lunge'
sys.path[:0] = [str(HERE), str(HERE.parents[1] / 'cand-astra'), str(HERE.parents[1] / 'real')]
from studio import *
from cast import broken_lock
from bpy_extras.object_utils import world_to_camera_view
from carving import sculpt_frames
from shot import setup_shot, lunge_pose, place_cast, set_lighting, refine, atmosphere

parser = argparse.ArgumentParser()
parser.add_argument('stage', choices=['previz','light','finish','details','final'])
parser.add_argument('variant',choices=['low','eye','high'])
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
spec={'exposure':-.65,'camera':{'focus':(.53,-.05,1.66)},'hero':{'cast':'Doorway Breacher','pumpDrop':0,'cant':0}}
setup_shot(spec,args.variant,args.stage)
final=args.stage=='final'
w,h=(2560,1440) if final or args.stage=='details' else (960,540)
scene=init(spec,w,h,56 if final else (48 if args.stage=='details' else 8))
scene.cycles.adaptive_threshold=.024 if final else .065
scene.cycles.adaptive_min_samples=12 if final else 0
if final:
    scene.cycles.denoising_input_passes='RGB_ALBEDO_NORMAL'
    scene.cycles.denoising_prefilter='ACCURATE'
    scene.cycles.denoising_quality='HIGH'
scene.render.threads_mode='FIXED'
scene.render.threads=6
cam=camera(scene,spec['camera'])
bpy.context.view_layer.update()
raw=DEST/'work'
def creature(desc):
    # Freeze the current actor at the chosen animation frame. Keep the new
    # Graveback's actual mantle, face and ivory tusks without sculpt overlays.
    group,meshes,objects=archive.import_v5_creature(desc['file'],desc['mesh'],
        desc['pose'],desc['frame'],desc['loc'],desc['yaw'],desc['height'],
        emissive_scale=desc.get('emission',1))
    body=meshes[0]
    if desc.get('windup'):
        lunge_pose(group,body,desc)
        group['eye']=list(sculpt_frames(body)['head'] @ V((2.72,-.65,4.59)))
    graph=bpy.context.evaluated_depsgraph_get()
    copy=bpy.data.objects.new('Frozen '+body.name,bpy.data.meshes.new_from_object(
        body.evaluated_get(graph),depsgraph=graph,preserve_all_data_layers=True))
    bpy.context.collection.objects.link(copy)
    copy.matrix_world=body.matrix_world.copy()
    for obj in objects: obj.hide_render=True
    return group

def hero(shot):
    with bpy.data.libraries.load(str(raw/'breacher.blend')) as (_,dst):
        dst.collections=[shot['cast']]
    group=dst.collections[0]
    bpy.context.scene.collection.children.link(group)
    bpy.context.view_layer.update()
    pose=Matrix.Translation(shot['loc']) @ Matrix.Rotation(math.radians(shot['yaw']),4,'Z')
    for o in group.objects:
        o.matrix_world=pose @ o.matrix_world
    return group

def at_frame(x,y,depth):
    corners = cam.data.view_frame(scene=scene)
    lo,hi = corners[2],corners[0]
    p = V((lo.x+(hi.x-lo.x)*x,lo.y+(hi.y-lo.y)*y,lo.z))
    return cam.matrix_world @ (p*(depth/-p.z))

def emitter(material, col, power):
    p = material.node_tree.nodes.get('Principled BSDF')
    p.inputs['Emission Color'].default_value = (*rgb(col),1)
    p.inputs['Emission Strength'].default_value = power
    p.inputs['Base Color'].default_value = (*rgb(col),1)

def title_set():
    broken_lock()
    # Open the fractured leaf to give the brood their own playing space.
    for o in scene.objects:
        if o.name.startswith(('Near shutter |','Pressure door |','Door | guide')):
            o.location.x -= .053
            if o.name.startswith('Near shutter |'):
                o.location.x += .058
        if o.type == 'FONT' or o.name.startswith(('Near shutter | chipped','Near plane |','Suspended hot spall')):
            o.hide_render = True
    emitter(bpy.data.materials['Lock | emergency orange'],'68c3cf',1.8)
    emitter(bpy.data.materials['Lock | diffused warning lens'],'9bdbdf',1.95)
    bpy.data.lights['Breach | slit shaft'].color = rgb('75e2ef')
    bpy.data.lights['Breach | slit shaft'].energy = 130
    metal = mat('Lantern | oxidised guard','554a3b',.72,.42,.52)
    basalt = mat('Lantern | graphite','233037',.57,.49,.42)
    lens = mat('Lantern | amber diffuser','ffb95f' if args.stage=='previz' else 'ffaf5d',.09,.27,.12,3.3 if args.stage!='previz' else 4.4)
    slab('Broken gallery step',(-.43,4.02,.66),(.79,1.02,.76),basalt,.13,.022,(0,-4,-11))
    for k in range(3):
        slab('Split anti-slip tread',(-.42,3.71+k*.19,1.042),(.75,.041,.018),metal,.012,.002,(0,-4,-11))
    origin = at_frame(.855,.927,3.95) if args.stage!='previz' else at_frame(.933,.910,3.65)
    # A caged service light anchored into the starboard wall.
    def pos(dx,dy,dz): return origin + V((dx,dy,dz))
    slab('Starboard service chase',pos(.182,.24,-.46),(.25,.25,1.35),basalt,.04,.016,(0,-5,0))
    slab('Lamp bolting plate',pos(.135,.09,.04),(.43,.11,.21),basalt,.023,.012,(0,-15,0))
    slab('Guard socket',origin,(.30,.16,.115),metal,.024,.009,(0,-15,0))
    slab('Frosted amber glass',pos(0,-.082,.002),(.25,.095,.089),lens,.018,.012,(0,-15,0))
    for k in range(-2,3):
        x=k*.054
        cable('Bent wire cage',[pos(x,-.073,-.055+x*.26),pos(x,-.145,-.038+x*.26),pos(x,-.145,.037+x*.26),pos(x,-.075,.060+x*.26)],.005,metal)
    cable('Fixture cable',[pos(.15,.021,.015),pos(.24,.041,.09),pos(.18,.041,.34)],.014,basalt)
    # Frame the far right corner with the near edge of a buckled hatch surround.
    for offset,material in ((.0,basalt),(.012,metal)):
        cable('Starboard rail', [at_frame(x+offset,y,1.65) for x,y in ((.807,-.06),(.897,.032),(.974,.08),(1.05,.106))],.044 if not offset else .012,material)
    for o in scene.objects:
        if o.type in ('MESH','CURVE','FONT'):
            o['plate'] = 'foreground' if o.name.startswith('Starboard rail') else 'background'
    # Low coolant wisp under the muzzle. Backlit atmosphere behind the actors stays in the room pass.
    import lock
    before = set(bpy.data.objects)
    lock.vapour()
    for o in set(bpy.data.objects)-before:
        o['plate']='fog'
        o.location=at_frame(.64,.104,2.21)
        o.scale=(.63,.37,.31)
        if 'split seam' in o.name: o.hide_render=True
    for desc in spec['brood']:
        before=set(bpy.data.objects)
        grp=creature(desc)
        pieces=[o for o in set(bpy.data.objects)-before if o.type in ('MESH','CURVE') and not o.hide_render]
        place_cast(scene,cam,pieces,grp,desc,at_frame)
        for o in pieces:o['plate']='midground'
    before=set(bpy.data.objects)
    cast=hero(spec['hero'])
    pivot=V((.88,-.24,1.53))
    cant=Matrix.Translation(pivot) @ Matrix.Rotation(math.radians(2),4,'X') @ Matrix.Rotation(math.radians(spec['hero']['cant']),4,'Y') @ Matrix.Translation(-pivot)
    bpy.context.view_layer.update()
    for o in set(bpy.data.objects)-before:
        o.matrix_world=cant @ o.matrix_world
        o['plate']='hero'
        if o.type == 'FONT': o.hide_render=True
    pose=cant @ Matrix.Translation(spec['hero']['loc']) @ Matrix.Rotation(math.radians(spec['hero']['yaw']),4,'Z')
    bpy.context.view_layer.update()
    points={}
    for side in ('R','L'):
        point=world_to_camera_view(scene,cam,pose @ V(cast['hand.'+side]))
        points[side]=[point.x,1-point.y]
    if args.stage!='previz':
        for f in ('index','middle','ring','pinky'):
            point=world_to_camera_view(scene,cam,pose @ V(cast[f+'.tip']))
            points[f]=[point.x,1-point.y]
    (raw/'wrists.json').write_text(json.dumps(points))
    set_lighting(scene,cam,at_frame,args.stage)
    if args.stage in ('finish','details','final'):
        atmosphere(scene,cam,at_frame)
        refine(scene,cam,at_frame)


def render(path,alpha=False):
    scene.render.film_transparent=alpha
    scene.render.image_settings.color_mode='RGBA' if alpha else 'RGB'
    scene.render.filepath=str(path)
    bpy.ops.render.render(write_still=True)

title_set()
if final or args.stage=='details':
    from measure import record
    record(scene,cam,raw)
if final:
    # The registered layers supply the static cover and the moving one alike.
    render(raw/'beauty.png')
    drawables=[o for o in scene.objects if o.type in ('MESH','CURVE','FONT') and not o.hide_render and o.visible_camera]
    for layer in ('background','room-brood','midground','hero','foreground','fog'):
        for o in drawables:
            own=o.get('plate','background')
            mask=(layer=='midground' and own=='background' and not o.name.startswith(('Atmosphere |','Cold vapour |')))
            o.is_holdout=mask
            o.visible_camera=(own==layer or mask or layer=='room-brood' and own in ('background','midground'))
        render(raw/(layer+'.png'),layer not in ('background','room-brood'))
elif args.stage=='details':
    scene.render.use_border=True
    scene.render.use_crop_to_border=True
    scene.render.border_min_x=.535
    scene.render.border_max_x=.773
    scene.render.border_min_y=.477
    scene.render.border_max_y=.65
    render(raw/'hold-detail.png')
else:
    render(DEST/'previz'/(args.variant+'.png') if args.stage=='previz' else raw/(args.stage+'.png'))
