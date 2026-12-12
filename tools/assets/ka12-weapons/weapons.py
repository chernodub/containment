"""Original Containment KA12 arsenal, MIT.

Rebuild shipping GLBs + review renders (keep -t 3 bounded alongside sibling tasks):
  blender -b -t 3 -P tools/assets/ka12-weapons/weapons.py -- --round=5
  node tools/assets/ka12-weapons/pack.mjs

Coordinates and muzzle frames retain the established marine attachment contract:
  +x = weapon left (marine chest / support-hand side)
  -x = weapon right (ejection / studio presentation side)
  +h = weapon up
  +f = weapon forward (toward muzzle)
"""
import json
import math
import struct
import sys
from pathlib import Path
import bpy
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'tools/assets/k10-marine'))
from render_device import choose_render_device

OUT = ROOT / ('public/assets/models' if '--ship-raw' in sys.argv else 'artifacts/nextgen/ka12-final/weapons/models')
OUT.mkdir(parents=True, exist_ok=True)
ROUND = int(next((x.split('=')[1] for x in sys.argv if x.startswith('--round=')), '4'))
ART = ROOT / f'artifacts/nextgen/ka12-final/weapons/round-{ROUND}'
ART.mkdir(parents=True, exist_ok=True)

CLI_THREADS = 3
for idx, arg in enumerate(sys.argv):
    if arg == '-t' and idx + 1 < len(sys.argv):
        try:
            CLI_THREADS = max(1, min(3, int(sys.argv[idx + 1])))
        except ValueError:
            pass

MUZZLES = {
    'pistol': (-.005494060646449406, .005808352723576965, .5036645815229867),
    'rifle': (.0014545085086955553, .05942706372364458, .7237608740884591),
    'shotgun': (.0013561080597542428, .0974400030600058, .870512414880701),
    'plasma': (.0010457294056839272, .0970380869088818, .9437194257579368),
    'rocket': (-.004246423192267871, .1375766392171818, .7139129861427921),
}

EJECTIONS = {
    'pistol': (-.048, .044, .082),
    'rifle': (-.058, .072, .065),
    'shotgun': (-.082, .112, .145),
    'plasma': (-.088, .105, .175),
    'rocket': (-.004246423192267871, .1375766392171818, -.885),
}

PALETTE = {
    # HERO14 value hierarchy: crisp light dorsal shrouds, mid-grey receivers,
    # gunmetal barrels/magazines, dark polymer grips, and restrained accents.
    'ivory': (.84, .88, .80, 1),
    'flare': (.93, .145, .025, 1),
    'marine': (.025, .097, .142, 1),
    'plate': (.105, .20, .25, 1),
    'steel': (.24, .28, .32, 1),
    'graphite': (.032, .046, .061, 1),
    'amber': (.95, .58, .06, 1),
    'cyan': (.10, .74, .89, 1),
    'port': (.010, .015, .020, 1),
    'core': (.04, .76, .98, 1),
    'heat': (.95, .27, .04, 1),
}

parts = []
mats = {}


def xyz(v):
    """Attachment-local (x, height, forward) -> Blender Z-up (x, -forward, height)."""
    return (v[0], -v[2], v[1])


def material(name, color):
    m = bpy.data.materials.new(name)
    m.diffuse_color = color
    m.use_nodes = True
    node = m.node_tree.nodes.get('Principled BSDF')
    node.inputs['Base Color'].default_value = color
    if name == 'graphite':
        node.inputs['Roughness'].default_value = .78
        node.inputs['Metallic'].default_value = .04
    elif name == 'steel':
        node.inputs['Roughness'].default_value = .40
        node.inputs['Metallic'].default_value = .45
    elif name == 'port':
        node.inputs['Roughness'].default_value = .92
        node.inputs['Metallic'].default_value = .0
    else:
        node.inputs['Roughness'].default_value = .58
        node.inputs['Metallic'].default_value = .24
    if name in ('core', 'heat', 'cyan'):
        strength = 2.6 if name in ('core', 'heat') else 1.1
        node.inputs['Emission Color'].default_value = color
        node.inputs['Emission Strength'].default_value = strength
    return m


def _link_mesh_object(name, vertices, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.select_set(False)
    return obj


def finish(obj, name, zone, bevel=.008):
    obj.name = name
    obj.data.name = name
    obj.data.materials.clear()
    obj.data.materials.append(mats[zone])
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel and bevel > 0:
        for poly in obj.data.polygons:
            poly.use_smooth = True
        mod = obj.modifiers.new('Machined edge radii', 'BEVEL')
        mod.width = bevel
        mod.segments = 1
        mod.affect = 'EDGES'
        mod.limit_method = 'ANGLE'
        mod.angle_limit = math.radians(32)
        mod.use_clamp_overlap = True
        mod.harden_normals = True
    obj.select_set(False)
    parts.append(obj)
    return obj


def box(name, p, s, zone='plate', bevel=.006, tilt=0, yaw=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=xyz(p))
    obj = bpy.context.object
    obj.dimensions = (s[0], s[2], s[1])
    if tilt:
        obj.rotation_euler.x = math.radians(tilt)
    if yaw:
        obj.rotation_euler.z = math.radians(yaw)
    return finish(obj, name, zone, bevel)


def cylinder(name, p, radius, length, zone='steel', vertices=12, axis='forward', bevel=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=length, location=xyz(p))
    obj = bpy.context.object
    if axis == 'forward':
        obj.rotation_euler.x = math.pi / 2
    elif axis == 'side':
        obj.rotation_euler.y = math.pi / 2
    b = min(.005, radius * .14) if bevel is None else bevel
    if not b:
        for poly in obj.data.polygons:
            poly.use_smooth = len(poly.vertices) == 4
    return finish(obj, name, zone, b)


def frustum(name, p, r_back, r_front, length, wall=0.0, zone='steel', vertices=16, bevel=.004, bore=True):
    """Clean quad-manifold tapered cylinder or hollow flared cone/venturi (no booleans)."""
    f0 = p[2] - length * .5
    f1 = p[2] + length * .5
    verts = []
    faces = []
    if wall <= 0:
        for f, r in ((f0, r_back), (f1, r_front)):
            for i in range(vertices):
                a = 2 * math.pi * i / vertices
                verts.append(xyz((p[0] + math.cos(a) * r, p[1] + math.sin(a) * r, f)))
        faces.append(tuple(reversed(range(vertices))))
        faces.append(tuple(range(vertices, 2 * vertices)))
        for i in range(vertices):
            j = (i + 1) % vertices
            faces.append((i, j, vertices + j, vertices + i))
    else:
        rb_in = max(.004, r_back - wall)
        rf_in = max(.004, r_front - wall)
        for f, r in ((f0, r_back), (f1, r_front), (f0, rb_in), (f1, rf_in)):
            for i in range(vertices):
                a = 2 * math.pi * i / vertices
                verts.append(xyz((p[0] + math.cos(a) * r, p[1] + math.sin(a) * r, f)))
        n = vertices
        for i in range(n):
            j = (i + 1) % n
            faces.append((i, j, n + j, n + i))
            faces.append((2 * n + j, 2 * n + i, 3 * n + i, 3 * n + j))
            faces.append((j, i, 2 * n + i, 2 * n + j))
            faces.append((n + i, n + j, 3 * n + j, 3 * n + i))
        if bore:
            fm = p[2] - length * .18 if r_front >= r_back else p[2] + length * .18
            rm = (rb_in + rf_in) * .48
            cylinder(name + ' dark throat', (p[0], p[1], fm), rm, .016, 'port', vertices, 'forward', bevel=0)
    obj = _link_mesh_object(name, verts, faces)
    return finish(obj, name, zone, bevel)


def ring(name, p, radius, wall, length, zone='steel', vertices=14, bore=True, bevel=.004):
    """All-quad manifold hollow barrel/collar ring with optional recessed dark bore."""
    return frustum(name, p, radius, radius, length, wall=wall, zone=zone, vertices=vertices, bevel=bevel, bore=bore)


def profile(name, outline, width, zone='plate', x=0.0, bevel=.008):
    """Extrude a side-view (f, h) polygon symmetrically across width at x."""
    n = len(outline)
    vertices = [xyz((x + side * width * .5, h, f)) for side in (-1, 1) for f, h in outline]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    obj = _link_mesh_object(name, vertices, faces)
    return finish(obj, name, zone, bevel)


def top_profile(name, outline, height, thickness, zone='plate', bevel=.008):
    """Extrude a plan-view (f, x) polygon vertically across thickness at height."""
    n = len(outline)
    vertices = [xyz((x, height + side * thickness * .5, f)) for side in (-1, 1) for f, x in outline]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    obj = _link_mesh_object(name, vertices, faces)
    return finish(obj, name, zone, bevel)


def radial_fin(name, cy, angle_rad, outline_fr, thickness=.014, zone='plate', bevel=.0025):
    """Extrude a radial (f, r) strake around barrel axis (0, cy) at angle_rad."""
    ca, sa = math.cos(angle_rad), math.sin(angle_rad)
    tx, ty = -sa, ca
    n = len(outline_fr)
    vertices = [
        xyz((ca * r + side * tx * thickness * .5, cy + sa * r + side * ty * thickness * .5, f))
        for side in (-1, 1)
        for f, r in outline_fr
    ]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    obj = _link_mesh_object(name, vertices, faces)
    return finish(obj, name, zone, bevel)


def frame_loop(name, outer, inner, width, zone='plate', x=0.0, bevel=.006):
    """All-quad manifold extrusion with an open interior window (outer & inner same vertex count & winding)."""
    assert len(outer) == len(inner), f'{name}: outer ({len(outer)}) != inner ({len(inner)})'
    n = len(outer)
    verts = []
    for side in (-1, 1):
        px = x + side * width * .5
        for f, h in outer:
            verts.append(xyz((px, h, f)))
        for f, h in inner:
            verts.append(xyz((px, h, f)))
    faces = []
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
        faces.append((2 * n + j, 2 * n + i, 3 * n + i, 3 * n + j))
        faces.append((i, 2 * n + i, 2 * n + j, j))
        faces.append((n + j, n + i, 3 * n + i, 3 * n + j))
    obj = _link_mesh_object(name, verts, faces)
    return finish(obj, name, zone, bevel)


def screw(f, h, x, r=.011):
    cylinder('Captive hex fastener', (x, h, f), r, .008, 'steel', 6, 'side', bevel=0)
    box('Fastener recess', (x + (.004 if x > 0 else -.004), h, f), (.003, .0035, r * 1.15), 'port', 0)


# Bathys. Nonfunctional prop shells in the animation bank's local coordinates.
# The large plan-view masses and their painted cutouts carry most of the read.
def wrap(f,h,length,width=.078,delta=-.068,label='Hand wrap'):
    base=f+delta
    profile(label,[(f-.072,h+.032),(f+.069,h+.032),(f+.054,h-.044),
                   (base+.047,h-length+.023),(base+.058,h-length-.012),(base-.062,h-length-.012),
                   (base-.053,h-length+.033),(f-.05,h-.054)],width,'graphite',bevel=.012)
    for s in (-1,1):
        profile(label+' inlay',[(f-.036,h-.025),(f+.035,h-.021),(base+.039,h-length+.047),
                     (base-.032,h-length+.048)],.012,'marine',s*width*.49,.004)
        for i in range(3):
            t=.31+i*.154
            box(label+' pad',(s*width*.54,h-t*length,f+delta*t),(.011,.013,.081),'plate',.002,tilt=-8)
    box(label+' flange',(0,h-length,base),(width+.018,.036,.14),'steel',.007)


def bridge_shell(rear,top,accent,heavy=False):
    # A forked composite brace with visible negative space.
    h=top-.068
    frame_loop('Cantilever',[(rear,h-.145),(-.301,h-.029),(-.209,h+.057),
                         (-.222,h+.13),(rear+.048,h+.107),(rear-.034,h+.021)],
                 [(rear+.066,h-.073),(-.365,h+.002),(-.304,h+.043),
                  (-.326,h+.078),(rear+.1,h+.06),(rear+.055,h+.007)],
                  .084 if heavy else .069,'marine',bevel=.009)
    profile('Heel',[(rear-.048,h-.147),(rear+.013,h-.151),(rear+.053,h+.095),
            (rear-.01,h+.09),(rear-.058,h+.021)],.122 if heavy else .103,'graphite',bevel=.013)
    profile('Pale crest',[(rear+.028,h+.057),(-.325,h+.082),(-.26,h+.123),
            (rear+.131,h+.166),(rear+.056,h+.142)],.099,'ivory',bevel=.009)
    for s in (-1,1):
        box('Service tab',(s*.05,h+.117,rear+.167),(.012,.061,.071),accent,.003,tilt=6)


def inset(f,h,x,r,zone='amber'):
    for s in (-1,1):
        cylinder('Recess',(x*s,h,f),r,.022,'port',16,'side',.003)
        cylinder('Metal rim',((x+.011)*s,h,f),r*.81,.017,'steel',16,'side',.0025)
        cylinder('Painted hub',((x+.022)*s,h,f),r*.63,.014,zone,12,'side',.0025)
        cylinder('Recessed hub',((x+.03)*s,h,f),r*.28,.012,'graphite',6,'side',.0015)


def bars(start,h,x,count,pitch,zone='graphite',tall=.063):
    for s in (-1,1):
        for i in range(count):
            box('Louvres',(s*x,h,start+pitch*i),(.017,tall,.024),zone,.003,tilt=-24)


def dial(f,h,width,accent='cyan'):
    box('Display foot',(0,h,f),(width,.038,.187),'graphite',.01)
    box('Display cavity',(0,h+.022,f),(width*.77,.011,.147),'port',.004)
    for i in range(3):
        box('Readout',(0,h+.029,f-.044+i*.042),(width*.5,.007,.021),accent,.002)


def pistol():
    wrap(-.115,-.05,.295,.074)
    profile('Keel',[(-.267,-.048),(-.189,-.09),(.168,-.075),(.239,-.034),
                    (.422,-.013),(.422,.061),(.318,.115),(-.195,.115),(-.269,.044)],.113,'marine',bevel=.014)
    profile('Split prow',[(.13,.052),(.287,-.045),(.454,-.033),(.472,.078),
                (.394,.134),(.183,.134)],.138,'ivory',bevel=.011)
    cylinder('Socket collar',(0,.009,.462),.062,.081,'steel',12)
    cylinder('Black glass',(0,.009,.498),.048,.013,'port',12,bevel=.002)
    profile('Crest',[(-.258,.048),(-.218,.133),(.146,.133),(.21,.081),(.085,.044)],.13,'plate')
    for s in (-1,1):
        profile('Orange flash',[(-.25,.04),(-.199,.132),(-.106,.132),(-.168,.041)],.016,'flare',s*.065,.003)
        box('Pilot light',(s*.071,.099,.024),(.012,.016,.133),'cyan',.002)
        screw(.22,.086,s*.072)
    bars(.297,.072,.071,3,.046)
    inset(-.121,.009,.057,.046,'flare')
    dial(-.069,.152,.096)


def rifle():
    wrap(-.145,-.058,.292,.076)
    wrap(.345,-.042,.157,.075,0,'Support')
    bridge_shell(-.76,.051,'cyan')
    profile('Spine',[(-.334,-.04),(-.229,-.084),(.198,-.074),(.29,-.029),
            (.538,-.022),(.553,.098),(.326,.154),(-.288,.149),(-.361,.07)],.116,'marine',bevel=.014)
    cylinder('Taper core',(0,.059,.569),.049,.265,'graphite',16)
    cylinder('Terminal cap',(0,.059,.672),.066,.099,'steel',10)
    cylinder('Aperture',(0,.059,.718),.049,.012,'port',16,bevel=.002)
    for i in range(4):
        cylinder('Isolator',(0,.059,.536+i*.023),.058,.011,'plate',14,bevel=.002)
    profile('Long mantle',[(-.296,.086),(-.238,.177),(.069,.184),(.144,.105),(.017,.041),
                        (-.164,.037)],.157,'ivory',bevel=.014)
    profile('Fork cowling',[(.142,.088),(.218,.176),(.497,.161),(.582,.103),(.519,.068),
                      (.335,.033),(.216,.04)],.157,'plate',bevel=.009)
    profile('Offset cassette',[(.014,-.028),(.166,-.026),(.183,-.174),(.235,-.268),
                       (.121,-.306),(.069,-.195)],.099,'graphite',bevel=.01)
    for s in (-1,1):
        profile('Flow line',[(.198,.138),(.254,.173),(.528,.139),(.553,.107)],.019,'ivory',s*.08,.004)
        profile('Tail number',[(-.227,.174),(-.163,.057),(-.086,.055),(-.144,.176)],.012,'marine',s*.078,.003)
        box('Cold marker',(s*.079,.093,.069),(.011,.035,.071),'cyan',.003,tilt=-8)
        box('Cassette spine',(s*.05,-.156,.136),(.018,.19,.031),'steel',.004,tilt=16)
    bars(.247,.091,.081,5,.052,'port',.049)
    inset(-.243,.032,.066,.059,'marine')
    dial(.011,.195,.107)


def shotgun():
    wrap(-.135,-.052,.298,.082)
    bridge_shell(-.733,.05,'amber',True)
    profile('Pressure block',[(-.328,-.064),(-.021,-.085),(.108,-.126),(.292,-.083),
             (.337,.138),(.247,.212),(-.195,.207),(-.316,.132)],.158,'marine',bevel=.017)
    for s in (-1,1):
        cylinder('Twin fairing',(s*.056,.096,.581),.065,.522,'steel',14)
        cylinder('Throat',(s*.056,.096,.828),.069,.078,'graphite',14)
        cylinder('Dark recess',(s*.056,.096,.865),.049,.011,'port',14,bevel=.002)
    profile('Canopy',[(-.284,.096),(-.174,.237),(.094,.237),(.245,.144),(.114,.071),(-.115,.056)],.202,'amber',bevel=.018)
    profile('Spine shroud',[(.206,.125),(.345,.221),(.688,.181),(.793,.132),(.739,.071),(.367,.067)],.235,'ivory',bevel=.011)
    profile('Under-barrel pump',[(.309,.047),(.332,-.043),(.579,-.079),(.67,-.013),(.637,.05)],
            .18,'graphite',bevel=.014)
    for s in (-1,1):
        box('Pump action skid',(s*.091,-.008,.484),(.025,.079,.322),'amber',.01)
        for i in range(5):
            box('Pump tactile rib',(s*.101,-.008,.377+i*.052),(.02,.086,.026),'plate',.005,tilt=-12)
        box('Cowl inset',(s*.119,.119,.527),(.016,.047,.293),'graphite',.006)
        box('Latch',(s*.101,.152,-.089),(.018,.047,.104),'ivory',.004,tilt=18)
    bars(.393,.124,.129,5,.057,'steel',.051)
    inset(.177,.018,.089,.092,'amber')
    dial(-.077,.249,.127,'heat')


def plasma():
    wrap(-.105,-.048,.255,.074)
    wrap(.262,-.056,.161,.078,-.01,'Support')
    bridge_shell(-.703,.043,'core')
    profile('Transformer',[(-.382,.085),(-.217,-.058),(.292,-.079),(.437,.035),
                        (.393,.171),(.229,.224),(-.256,.221)],.161,'marine',bevel=.018)
    cylinder('Luminous conduit',(0,.097,.603),.091,.605,'core',24)
    for j in range(7):
        cylinder('Induction vanes',(0,.097,.413+j*.06),.122,.034,'plate' if j%2 else 'steel',16,bevel=.006)
    cylinder('Bezel',(0,.097,.854),.115,.101,'graphite',16)
    cylinder('Lens',(0,.097,.908),.092,.017,'core',16,bevel=.003)
    for s in (-1,1):
        profile('Floating wing',[(.036,.218),(.233,.304),(.546,.287),(.924,.189),
                 (.947,.117),(.808,.12),(.587,.193),(.212,.186)],.067,'ivory',s*.095,.011)
        profile('Lower vane',[(.188,.02),(.657,.019),(.873,.054),(.932,.001),
                 (.693,-.04),(.38,-.081),(.223,-.072)],.061,'plate',s*.094,.009)
        profile('Blue trace',[(.208,.249),(.438,.24),(.64,.214),(.439,.269),(.262,.28)],.012,'cyan',s*.129,.003)
        box('Radial lobe',(s*.078,.098,-.111),(.062,.161,.33),'plate',.022)
    inset(-.096,.089,.108,.103,'cyan')
    inset(.227,.111,.089,.059,'steel')
    bars(-.279,.127,.106,3,.039,'steel')
    dial(-.119,.235,.128,'core')


def rocket():
    wrap(-.105,-.022,.275,.076)
    wrap(.292,-.054,.224,.074,-.018,'Support')
    cylinder('Vessel',(0,.138,-.06),.167,1.421,'marine',20)
    cylinder('Aft housing',(0,.138,-.684),.191,.323,'graphite',16)
    cylinder('Aft bezel',(0,.138,-.82),.211,.113,'steel',12)
    cylinder('Aft cavity',(0,.138,-.879),.17,.012,'port',16,bevel=.002)
    for j in range(4):
        cylinder('Rib',(0,.138,-.681+.053*j),.206,.025,'plate',16,bevel=.004)
    cylinder('Pressure collar',(0,.138,.552),.212,.252,'flare',14,bevel=.016)
    cylinder('Forward lip',(0,.138,.659),.226,.095,'graphite',14,bevel=.009)
    cylinder('Recess',(0,.138,.707),.169,.014,'port',20,bevel=.003)
    cylinder('Pilot',(0,.138,.713),.089,.007,'heat',14,bevel=.001)
    for s in (-1,1):
        profile('Cradle',[(-.469,.033),(-.419,.213),(-.225,.312),(.278,.303),(.44,.216),
                        (.398,.099),(.213,.055),(-.236,.091)],.085,'ivory',s*.134,.018)
        profile('Cheek',[(-.372,.11),(-.195,.26),(.17,.254),(.256,.148),(.013,.113)],.029,'plate',s*.177,.011)
        box('Data strip',(s*.193,.173,-.08),(.013,.034,.221),'heat',.005)
        box('Heat rail',(s*.164,.149,.521),(.137,.092,.271),'steel',.018)
    frame_loop('Lift bow',[(-.34,.257),(-.208,.458),(.138,.458),(.29,.259)],
          [(-.246,.307),(-.171,.39),(.112,.39),(.192,.307)],.106,'graphite',bevel=.013)
    bars(.197,.211,.189,3,.05,'flare',.092)
    inset(-.316,.156,.186,.078,'flare')
    dial(-.035,.469,.107,'heat')


def separate_fore_end(obj):
    """Retain the shared atlas when splitting off the animated shell."""
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='DESELECT')
    bpy.ops.object.vertex_group_set_active(group='pump')
    bpy.ops.object.vertex_group_select()
    bpy.ops.mesh.separate(type='SELECTED')
    bpy.ops.object.mode_set(mode='OBJECT')
    child = next(o for o in bpy.context.selected_objects if o != obj)
    child.name = child.data.name = 'fore-end'
    return child


def bake_and_join(name):
    """Bathys pipeline: 1-seg gameplay mesh + 3-seg high-poly exploded tangent normal, Cycles AO & curvature."""
    high_parts = []
    for part_index, obj in enumerate(parts):
        offsets = obj.data.attributes.new('k10ExplodedBake', 'FLOAT', 'POINT')
        for value in offsets.data:
            value.value = part_index * 3.0
        high = obj.copy()
        high.data = obj.data.copy()
        bpy.context.collection.objects.link(high)
        for mod in high.modifiers:
            if mod.type == 'BEVEL':
                mod.segments = 3
        high_parts.append(high)

    bpy.ops.object.select_all(action='DESELECT')
    for obj in high_parts:
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        for mod in list(obj.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.context.view_layer.objects.active = high_parts[0]
    bpy.ops.object.join()
    high = bpy.context.object
    high.name = f'{name}-rounded-edge-bake-source'
    high.data.name = f'{name}-rounded-edge-bake-source'
    high.hide_render = True

    bpy.ops.object.select_all(action='DESELECT')
    for obj in parts:
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        for mod in list(obj.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = f'{name}-ka12-arsenal'
    obj.data.name = f'{name}-ka12-arsenal'

    obj.data.calc_loop_triangles()
    count = len(obj.data.loop_triangles)
    if count > 7800:
        dec = obj.modifiers.new('Gameplay triangle budget', 'DECIMATE')
        dec.ratio = 7600 / count
        bpy.ops.object.modifier_apply(modifier=dec.name)

    for index, mat in enumerate(obj.data.materials):
        if mat is None:
            obj.data.materials[index] = mats['graphite']

    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(65), island_margin=.016)
    bpy.ops.object.mode_set(mode='OBJECT')

    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    choose_render_device(scene)
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = CLI_THREADS
    scene.cycles.samples = 24
    scene.cycles.bake_type = 'DIFFUSE'
    scene.render.bake.margin = 4
    scene.render.bake.use_pass_direct = False
    scene.render.bake.use_pass_indirect = False
    scene.render.bake.use_pass_color = True

    images = {}
    bake_passes = [('base', 'DIFFUSE'), ('ao', 'AO'), ('normal', 'NORMAL'), ('curvature', 'EMIT')]
    if name in ('plasma', 'rocket'):
        bake_passes.append(('emission', 'EMIT'))

    for label, bake_type in bake_passes:
        image = bpy.data.images.new(f'{name}-{label}', width=512, height=512, alpha=False)
        if label not in ('base', 'emission'):
            image.colorspace_settings.name = 'Non-Color'
        for mat in obj.data.materials:
            nodes = mat.node_tree.nodes
            tex = nodes.new('ShaderNodeTexImage')
            tex.image = image
            nodes.active = tex
            if label == 'curvature':
                geo = nodes.new('ShaderNodeNewGeometry')
                emit = nodes.new('ShaderNodeEmission')
                mat.node_tree.links.new(geo.outputs['Pointiness'], emit.inputs['Color'])
                mat.node_tree.links.new(emit.outputs[0], nodes.get('Material Output').inputs['Surface'])
            elif label == 'emission':
                emit = nodes.new('ShaderNodeEmission')
                if mat.name.startswith('core'):
                    ecol = PALETTE['core']
                elif mat.name.startswith('heat'):
                    ecol = PALETTE['heat']
                elif mat.name.startswith('cyan'):
                    ecol = (.06, .52, .68, 1)
                else:
                    ecol = (0, 0, 0, 1)
                emit.inputs['Color'].default_value = ecol
                mat.node_tree.links.new(emit.outputs[0], nodes.get('Material Output').inputs['Surface'])

        if label == 'normal':
            for target in (obj, high):
                offsets = target.data.attributes['k10ExplodedBake'].data
                for vertex, offset in zip(target.data.vertices, offsets):
                    vertex.co.x += offset.value
                target.data.update()
            high.hide_render = False
            high.select_set(True)
            bpy.context.view_layer.objects.active = obj
            scene.render.bake.use_selected_to_active = True
            scene.render.bake.cage_extrusion = .007
            scene.render.bake.max_ray_distance = .018

        bpy.ops.object.bake(type=bake_type)

        if label == 'normal':
            for target in (obj, high):
                offsets = target.data.attributes['k10ExplodedBake'].data
                for vertex, offset in zip(target.data.vertices, offsets):
                    vertex.co.x -= offset.value
                target.data.update()
            high.hide_render = True
            high.select_set(False)
            scene.render.bake.use_selected_to_active = False
        images[label] = image

    bpy.data.objects.remove(high, do_unlink=True)
    if 'k10ExplodedBake' in obj.data.attributes:
        obj.data.attributes.remove(obj.data.attributes['k10ExplodedBake'])

    base = list(images['base'].pixels[:])
    ao = list(images['ao'].pixels[:])
    curve = list(images['curvature'].pixels[:])
    for i in range(0, len(base), 4):
        luma = .2126 * base[i] + .7152 * base[i + 1] + .0722 * base[i + 2]
        if luma > .025:
            edge = max(-1.0, min(1.0, (curve[i] - 0.5) * 5.2))
            gain = (.74 + .26 * ao[i]) * (1.0 + .15 * edge)
            for c in range(3):
                base[i + c] = min(1.0, max(0.0, base[i + c] * gain))
    images['base'].pixels[:] = base

    for label, image in images.items():
        image.filepath_raw = str(ART / f'{name}-{label}.png')
        image.file_format = 'PNG'
        image.save()

    final = bpy.data.materials.new(f'K10-{name}-baked-zones')
    final.use_nodes = True
    nodes = final.node_tree.nodes
    shader = nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = .62
    shader.inputs['Metallic'].default_value = .22

    tex = nodes.new('ShaderNodeTexImage')
    tex.image = images['base']
    final.node_tree.links.new(tex.outputs['Color'], shader.inputs['Base Color'])

    normal = nodes.new('ShaderNodeTexImage')
    normal.image = images['normal']
    normalmap = nodes.new('ShaderNodeNormalMap')
    normalmap.inputs['Strength'].default_value = .82
    final.node_tree.links.new(normal.outputs['Color'], normalmap.inputs['Color'])
    final.node_tree.links.new(normalmap.outputs['Normal'], shader.inputs['Normal'])

    if 'emission' in images:
        emissive = nodes.new('ShaderNodeTexImage')
        emissive.image = images['emission']
        final.node_tree.links.new(emissive.outputs['Color'], shader.inputs['Emission Color'])
        shader.inputs['Emission Strength'].default_value = 2.5

    obj.data.materials.clear()
    obj.data.materials.append(final)
    for poly in obj.data.polygons:
        poly.material_index = 0
    obj['authorship'] = 'Original Containment KA12 artwork, MIT'
    return obj


def socket(name, position):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.location = xyz(position)
    return obj


def retain_socket_precision(path, positions):
    """Blender stores transforms as float32; keep the glTF JSON socket translations exact."""
    data = path.read_bytes()
    length = struct.unpack_from('<I', data, 12)[0]
    document = json.loads(data[20:20 + length])
    for node in document['nodes']:
        if node['name'] in positions:
            node['translation'] = list(positions[node['name']])
    encoded = json.dumps(document, separators=(',', ':')).encode()
    encoded += b' ' * (-len(encoded) % 4)
    tail = data[20 + length:]
    path.write_bytes(
        struct.pack('<4sII', b'glTF', 2, 20 + len(encoded) + len(tail))
        + struct.pack('<I4s', len(encoded), b'JSON')
        + encoded
        + tail
    )


def camera_at(position, target, scale, roll_z=0.0):
    cam = bpy.data.objects.new('Review camera', bpy.data.cameras.new('Review camera'))
    bpy.context.collection.objects.link(cam)
    cam.location = position
    quat = (Vector(target) - cam.location).to_track_quat('-Z', 'Y')
    if roll_z:
        quat = quat @ Matrix.Rotation(roll_z, 3, 'Z').to_quaternion()
    cam.rotation_euler = quat.to_euler()
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = scale
    bpy.context.scene.camera = cam
    return cam


def render(name):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    choose_render_device(scene)
    scene.cycles.samples = 48
    scene.cycles.use_denoising = True
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = CLI_THREADS
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs[0].default_value = (.055, .072, .088, 1)
        bg.inputs[1].default_value = 1.0
    else:
        scene.world.color = (.055, .072, .088)
    scene.view_settings.view_transform = 'AgX'
    scene.render.resolution_x = 1050
    scene.render.resolution_y = 700
    scene.render.resolution_percentage = 100

    lights = []
    for p, power, size, col in [
        ((-2.5, -2.2, 3.8), 520, 2.8, (1.0, .97, .93)),
        ((2.8, 1.4, 2.4), 340, 2.2, (.78, .88, 1.0)),
        ((0.0, 2.8, -1.8), 160, 2.5, (.65, .78, .88)),
    ]:
        ldata = bpy.data.lights.new('Studio softbox', 'AREA')
        light = bpy.data.objects.new('Studio softbox', ldata)
        bpy.context.collection.objects.link(light)
        light.location = p
        light.rotation_euler = (Vector((0, 0, -.05)) - light.location).to_track_quat('-Z', 'Y').to_euler()
        ldata.energy = power
        ldata.shape = 'DISK'
        ldata.size = size
        ldata.color = col
        lights.append(light)

    centers = {
        'pistol': (0, -.12, -.09),
        'rifle': (0, .06, -.06),
        'shotgun': (0, -.04, -.02),
        'plasma': (0, -.16, .01),
        'rocket': (0, .08, .04),
    }
    scales = {
        'pistol': {'three-quarter': 1.05, 'side': 1.02, 'top': 0.96},
        'rifle': {'three-quarter': 1.88, 'side': 1.92, 'top': 1.88},
        'shotgun': {'three-quarter': 1.92, 'side': 1.96, 'top': 1.94},
        'plasma': {'three-quarter': 1.85, 'side': 1.88, 'top': 1.84},
        'rocket': {'three-quarter': 1.95, 'side': 1.96, 'top': 1.92},
    }
    tgt = centers[name]
    views = [
        ('three-quarter', (-2.6, -2.6, 2.15), 0.0),
        ('side', (-3.2, tgt[1], tgt[2] + .02), 0.0),
        ('top', (0.0, tgt[1], 4.0), -math.pi / 2),
    ]
    for label, pos, roll in views:
        if '--beauty-only' in sys.argv and label != 'three-quarter':
            continue
        cam = camera_at(pos, tgt, scales[name][label], roll_z=roll)
        scene.render.filepath = str(ART / f'{name}-{label}.png')
        bpy.ops.render.render(write_still=True)
        bpy.data.objects.remove(cam, do_unlink=True)

    for light in lights:
        ldata = light.data
        bpy.data.objects.remove(light, do_unlink=True)
        bpy.data.lights.remove(ldata)


manifest = {
    'license': 'MIT',
    'originalGeometry': True,
    'round': ROUND,
    'textureSize': [512, 512],
    'weapons': {},
}

only = next((x.split('=', 1)[1] for x in sys.argv if x.startswith('--only=')), None)

for name, m in MUZZLES.items():
    if only and name != only:
        continue
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for datablock in (bpy.data.meshes, bpy.data.materials, bpy.data.images):
        for item in list(datablock):
            if item.users == 0:
                datablock.remove(item)

    parts = []
    mats = {k: material(k, v) for k, v in PALETTE.items()}
    globals()[name]()
    if name == 'shotgun':
        for part in parts:
            if part.name.startswith(('Under-barrel pump', 'Pump tactile', 'Pump action')):
                part.vertex_groups.new(name='pump').add(range(len(part.data.vertices)), 1., 'REPLACE')

    if '--forms' in sys.argv:
        total_tris = 0
        total_verts = 0
        deps = bpy.context.evaluated_depsgraph_get()
        for p_obj in parts:
            ev = p_obj.evaluated_get(deps)
            me = ev.to_mesh()
            me.calc_loop_triangles()
            total_tris += len(me.loop_triangles)
            total_verts += len(me.vertices)
            ev.to_mesh_clear()
        manifest['weapons'][name] = {'triangles': total_tris, 'vertices': total_verts, 'parts': len(parts)}
        print(f'KA12 FORMS {name}: parts={len(parts)} tris={total_tris} verts={total_verts}', flush=True)
        render(name)
        continue

    obj = bake_and_join(name)
    animated = [separate_fore_end(obj)] if name == 'shotgun' else []
    ej = EJECTIONS[name]
    muzzle = socket('muzzle', m)
    eject = socket('ejection', ej)

    bpy.ops.object.select_all(action='DESELECT')
    for x in (obj, muzzle, eject, *animated):
        x.select_set(True)
    bpy.context.view_layer.objects.active = obj
    glb_path = OUT / f'{name}.glb'
    bpy.ops.export_scene.gltf(
        filepath=str(glb_path),
        export_format='GLB',
        use_selection=True,
        export_animations=False,
        export_extras=True,
        export_copyright='Containment contributors, original KA12 arsenal geometry and textures, MIT',
    )
    retain_socket_precision(glb_path, {'muzzle': m, 'ejection': ej})
    for mesh in (obj, *animated):
        mesh.data.calc_loop_triangles()
    manifest['weapons'][name] = {
        'triangles': sum(len(mesh.data.loop_triangles) for mesh in (obj, *animated)),
        'vertices': sum(len(mesh.data.vertices) for mesh in (obj, *animated)),
        'muzzle': list(m),
        'ejection': list(ej),
        'bytes': glb_path.stat().st_size,
        'materials': 1,
        'embeddedTextures': ['base', 'normal'] + (['emission'] if name in ('plasma', 'rocket') else []),
        'bakes': ['AO', 'geometric curvature', 'tangent normal'],
        'normalDetail': 'Three-segment rounded machined edges projected onto one-segment gameplay bevels, selected-to-active exploded tangent-space bake.',
    }
    print(f"KA12 BAKED {name}: tris={manifest['weapons'][name]['triangles']} verts={manifest['weapons'][name]['vertices']} bytes={manifest['weapons'][name]['bytes']}", flush=True)
    render(name)

(ART / ('forms-manifest.json' if '--forms' in sys.argv else 'manifest.json')).write_text(json.dumps(manifest, indent=2) + '\n')
print(json.dumps(manifest, indent=2))
