"""Prime-focus tracking dish, including the rotary joint and south guide stub."""

from math import cos, radians, sin

from mathutils import Matrix, Vector
from kit.shapes import along, rect

VERTEX = Vector((665 / 32, -366 / 32, -3.015))
AXIS = Vector((-.415, .485, .765)).normalized()
UP = Vector((0, 0, 1))
AXLE = UP.cross(AXIS).normalized()
BASE = Vector((670 / 32, -371 / 32, -5.63))


def shaft(kit, a, b, radius, finish, sides=10, tip=None):
    length = (b - a).length
    kit.lathe([(0, 0), (radius, 0), (tip or radius, length), (0, length)],
              sides=sides, r=0, turn=along(a, b), finish=finish)


def reflector(kit):
    # Wind from the inner back edge outwards, then return on the optical face.
    radii = [.24 + 2.32 * i / 12 for i in range(13)]
    front = [(r, .52 * (r / 2.56)**2) for r in radii]
    section = [(r, z - .105) for r, z in front] + front[::-1]
    for i in range(12):
        kit.lathe(section, sides=7, arc=29, turn=30*i + .5, r=0,
                  finish='dish_mist' if i % 2 == 0 else 'dish_ivory')

    # Concentric splice between inner and outer reflector petals. Each
    # edge of the joint follows the local paraboloid, with a bright lip.
    kit.lathe([(1.71,.211),(1.765,.225),(1.765,.256),(1.71,.243)],
              sides=72,r=0,finish='edge_fork')
    kit.lathe([(2.518,.452),(2.57,.48),(2.57,.544),(2.518,.539)],
              sides=84,r=0,finish='dish_ivory')

    # Continuous rolled channel behind the seams. Its outer lip stops below the face.
    kit.lathe([(2.39, .31), (2.53, .31), (2.56, .34), (2.56, .38),
               (2.52, .395), (2.51, .45), (2.42, .405), (2.42, .35),
               (2.39, .345)], sides=84, r=0, finish='cold')
    for i in range(6):
        rib = [(r, z - .08) for r, z in front[1:]]
        back = [(r, z - .21 + .052*r) for r, z in rib]
        kit.lathe(back + rib[::-1], arc=3, sides=2, r=0,
                  turn=13.5 + 60*i, finish='iron')

    kit.lathe([(0, -.69), (.33, -.69), (.42, -.32), (.59, -.19),
               (.59, -.055), (.39, -.055), (.39, .042), (.32, .073),
               (0, .073)], sides=36, r=0, finish='iron')
    kit.lathe([(.28, .02), (.44, .02), (.44, .058), (.28, .058)],
              sides=36, r=0, finish='steel')


def feed(kit):
    # Open bell with the throat at the 3.15 m focus.
    kit.lathe([(.355, 2.94), (.395, 2.94), (.395, 3.005), (.36, 3.005),
               (.183, 3.29), (.13, 3.29), (.13, 3.15)],
              sides=32, r=0, finish='dish_mist')
    shaft(kit, UP*3.13, UP*3.34, .146, 'dark', 24)
    shaft(kit, UP*3.22, UP*3.36, .226, 'dish_copper', 24)
    shaft(kit, UP*3.33, UP*3.55, .194, 'iron', 24)
    for z in (3.34, 3.425, 3.51):
        shaft(kit, UP*z, UP*(z+.043), .226, 'steel', 24)
    shaft(kit, UP*3.52, UP*3.575, .151, 'slate', 20)

    kit.lathe([(.291,3.012),(.378,3.012),(.378,3.094),(.262,3.094)],
              sides=20,r=0,finish='guide_horn')
    shaft(kit, UP*3.546, UP*3.623, .145, 'guide_horn', 12)
    kit.lathe([(0,3.606),(.087,3.606),(.087,3.645),(0,3.645)],
              sides=12,r=0,finish='live',group='reply')

    for angle in (15, 135, 255):
        radial = Vector((cos(radians(angle)), sin(radians(angle)), 0))
        tangent = UP.cross(radial)
        foot = radial*2.39 + UP*.46
        head = radial*.175 + UP*3.265
        shaft(kit, foot-UP*.075, foot+UP*.093, .128, 'iron', 12, .095)

        shaft(kit, foot+UP*.044, foot+UP*.102, .139, 'guide_horn', 10)
        knee_base = foot.lerp(head,.83)
        shaft(kit, knee_base, knee_base.lerp(head,.48),
              .081, 'guide_horn', 8, .069)

        # A shallow triangular web in the radial plane leaves the sky between legs open.
        knee = foot.lerp(head, .32) + radial*.19 + UP*.17
        shaft(kit, foot, head, .066, 'cold', 10, .047)
        shaft(kit, foot, knee, .041, 'steel')
        shaft(kit, knee, head, .041, 'steel', 10, .027)
        shaft(kit, knee, foot.lerp(head, .17), .029, 'iron', 8)
        shaft(kit, knee, foot.lerp(head, .51), .029, 'iron', 8)
        shaft(kit, knee-tangent*.06, knee+tangent*.06, .062, 'cold', 10)


def pedestal(kit):
    hub = VERTEX - AXIS*.52
    shaft(kit, hub-AXLE*.94, hub+AXLE*.94, .245, 'dark', 24)
    for sign in (-1, 1):
        side = AXLE*sign
        root = BASE + side*.47 + UP*.49
        bearing = hub + side*.69
        kit.sweep(rect(.31, .49, .022), [root, root+UP*.47, bearing],
                  up=UP.cross(side), bend=.32, finish='edge_fork' if sign == 1 else 'slate')
        if sign == 1:
            # Painted return catches starlight on the fork facing the glass.
            lip = side*.205
            kit.sweep(rect(.19, .095, .014), [root+lip, root+UP*.47+lip, bearing+lip],
                      up=side, bend=.32, finish='cold')
        brace = UP.cross(side)*.26
        shaft(kit, root+UP*.03+brace, bearing, .115, 'cold' if sign == 1 else 'iron', 12, .08)
        for start, end, radius, finish in (
                (.46, .87, .366, 'cold'), (.82, .93, .322, 'dish_mist'),
                (.91, .988, .259, 'dark'), (.96, 1.025, .172, 'dish_ivory')):
            shaft(kit, hub+side*start, hub+side*end, radius, finish, 24)

    # Recess the underside at the south port, below the uninterrupted bearing race.
    kit.lathe([(.32, 0), (1.01, 0), (1.01, .165), (.32, .165)],
              sides=45, arc=328, turn=286, at=BASE, finish='iron', r=0)
    kit.lathe([(0, .14), (1.04, .14), (1.04, .235), (.92, .235),
               (.92, .39), (1, .39), (1, .48), (.82, .62), (0, .62)],
              sides=48, at=BASE, finish='slate', r=0)
    kit.lathe([(.88, .27), (.976, .27), (.976, .35), (.88, .35)],
              sides=48, at=BASE, finish='steel', r=0)

    # Driven elbow behind the bearing. Its transverse section feeds the wall.
    elbow = BASE + Vector((0, -.54, 0))
    kit.sweep(rect(.19, .34, .018),
              [hub, elbow+UP*(hub.z-BASE.z), elbow+UP*1.72,
               elbow+Vector((.85, 0, 1.72))],
              up=(1, 0, 0), bend=.23, chamfer=0, finish='dish_copper')
    kit.sweep(rect(.27, .425, .02), [elbow+UP*2.15, elbow+UP*2.26],
              up=(1, 0, 0), finish='cold')


def build(kit):
    kit.finishes.update({
        'guide_horn': ('paint', 0xDEA252, 0xFAD69C),
        'edge_fork': ('paint', 0x748E9B, 0xC2DADC),
        'dish_ivory': ('paint', 0xE2E8E7, 0xF5F6F1),
        'dish_mist': ('paint', 0xB5D2DF, 0xE1ECEF),
        'dish_copper': ('metal', 0xBD804A, 0xE5B77A),
    })
    with kit.placed(matrix=along(VERTEX, VERTEX+AXIS) @ Matrix.Scale(.82, 4)):
        reflector(kit)
        feed(kit)
    pedestal(kit)
