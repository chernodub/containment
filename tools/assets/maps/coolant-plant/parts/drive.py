"""Split centrifugal casing, keyed drive and seawater-green induction motor."""

from math import cos, radians, sin

from kit import surface
from kit.shapes import lathe, plate, rect, round_bar, sweep


def build(kit):
    def axis(x):
        return (x / 32, -508 / 32, 1.09)

    def rotor(finish, profile, group='static', wear=.42):
        # Profiles run west to east, with stations in map units.
        section = [(radius, (x - 1040) / 32) for x, radius in profile]
        part = kit.add(lathe(section), finish, at=axis(1040), turn=(0, 90, 0),
                group=group, wear=wear, cut=.24)
        if finish in ('ivory', 'sea', 'deep'):
            # Old enamel picked away at the parting faces, oil at the underside.
            surface.tint(part, 0x693E27, lambda v: surface.noise(v, 5.2, 4)**3, .48)
            surface.tint(part, 0x253034, lambda v: (1.22-v[:,2])*1.9, .74)

    def cylinder(finish, left, right, radius, group='static'):
        rotor(finish, [(left, 0), (left, radius), (right, radius), (right, 0)], group)

    def block(finish, x, y, bottom, top, length, width, corner=.045, group='static'):
        kit.add(plate(rect(length, width, corner), top - bottom), finish,
                at=(x / 32, -y / 32, bottom), group=group, wear=.52)

    # Broad sole plates and inset webs carry the casting and endbells.
    for x, span, finish in [(994, 1.02, 'ivory'), (1078, .38, 'deep'), (1124, .38, 'deep')]:
        block('iron', x, 508, .20, .335, span + .13, 1.41)
        block(finish, x, 508, .30, .67, span, 1.06, .085)

    rotor('ivory', [(973, 0), (973, .345), (976, .345), (977, .29),
                    (981, .36), (984, .62), (988, .755), (992, .79),
                    (998, .79), (1002, .75), (1007, .60), (1011, .34), (1011, 0)])
    cylinder('deep', 991, 994, .809)
    # The scroll climbs from the suction boss to the crown of the casting.
    scroll = []
    for i in range(37):
        a = radians(28 + 9 * i)
        radius = .385 + .0085 * i
        scroll.append(((981.7 + .13 * i) / 32, -508 / 32 + radius * sin(a),
                       1.09 + radius * cos(a)))
    kit.add(sweep(round_bar(.093), scroll, up=(1, 0, 0)), 'ivory', wear=.56)
    cylinder('iron', 974, 975.6, .361)
    cylinder('ivory', 998, 1002, .787)
    for angle in range(0, 360, 60):
        a = radians(angle)
        kit.add(lathe([(0, 0), (.092, 0), (.092, .136), (0, .136)], sides=6),
                'dark', at=(1001 / 32, -508 / 32 + .737 * sin(a), 1.09 + .737 * cos(a)),
                turn=(0, 90, 0), wear=.72)

    # North discharge. The pipe starts inside the shell and exits through this ferrule.
    kit.add(lathe([(0, 0), (.34, 0), (.266, .28), (.266, .43), (0, .43)]),
            'ivory', at=(994 / 32, -491 / 32, 1.20), turn=(-90, 0, 0))
    kit.add(lathe([(0, 0), (.326, 0), (.326, .095), (0, .095)]),
            'iron', at=(994 / 32, -479 / 32, 1.20), turn=(-90, 0, 0))

    for x in (1013, 1069):
        block('dark', x, 508, .20, .36, .40, .82)
        block('deep', x, 508, .32, 1.08, .235, .51)
        cylinder('iron', x - 5, x + 5, .325)
    cylinder('dark', 1016, 1019, .234)
    cylinder('dark', 1063, 1066, .234)

    # Grease packed around the gland, a polished retaining lip and a capped oiler.
    with kit.placed(at=axis(1015)):
        for mat, profile in [
            ('night', [(.29,-.063), (.349,-.063), (.349,.098), (.26,.158), (.21,.158), (.21,0)]),
            ('brass', [(.224,.105), (.307,.105), (.307,.164), (.224,.164)]),
        ]:
            kit.add(lathe(profile, sides=16, r=0), mat, turn=(0,90,0))
        kit.add(lathe([(0,.29), (.078,.29), (.078,.455), (0,.455)], sides=8, r=0), 'dark')
        kit.add(lathe([(0,.421), (.106,.421), (.106,.502), (0,.502)], sides=6, r=0), 'brass')
        # Runoff down the pedestal spreads toward the front of the skid.
        kit.add(plate([(-.128,-.24),(-.012,-.24),(-.05,-.301),(-.12,-.276)],
                      .68, r=0), 'night', at=(0,0,-.766))
        kit.add(plate([(-.25,-.36),(-.216,-.526),(-.096,-.575),(.056,-.53),
                       (.108,-.59),(.29,-.565),(.351,-.431),(.21,-.35),(.19,-.25)],
                      .047, r=0), 'night', at=(0,0,-.876))

    # A single heavy key breaks the silhouette once per revolution.
    kit.pivot('coupling', axis(1040))
    cylinder('steel', 1017, 1065, .147, 'coupling')
    rotor('ochre', [(1027, 0), (1027, .245), (1031, .285), (1032, .422),
                    (1048, .422), (1049, .285), (1053, .245), (1053, 0)], 'coupling', .68)
    cylinder('dark', 1038, 1042, .436, 'coupling')
    block('ochre', 1040, 503, 1.37, 1.595, .55, .34, .055, 'coupling')
    block('dark', 1040, 503, 1.56, 1.69, .43, .29, .04, 'coupling')
    block('ivory', 1040, 503, 1.66, 1.718, .17, .245, .025, 'coupling')

    rotor('iron', [(1067, 0), (1067, .37), (1071, .57), (1075, .674),
                   (1081, .674), (1081, 0)])
    rotor('sea', [(1077, 0), (1077, .64), (1082, .695), (1121, .695),
                  (1126, .625), (1126, 0)])
    cylinder('deep', 1121, 1125, .686)
    # Compression flanges with an extruded black gasket. Tangential bolts
    # pinch the split casting while keeping the endbell removable.
    for x in (1081,1122):
        cylinder('rubber', x-1.6, x+1.6, .715)
        cylinder('steel', x-.56, x+.56, .732)
        for angle in (-21, 14, 53, 89):
            a = radians(angle)
            kit.add(lathe([(0,0),(.077,0),(.083,.159),(.061,.191),(0,.191)],
                          sides=6,r=0), 'brass',
                    at=((x-3)/32,-508/32-.701*sin(a),1.09+.701*cos(a)),turn=(0,90,0))
    rotor('iron', [(1124, 0), (1124, .65), (1131, .65), (1136, .56),
                   (1138, .41), (1138, 0)])
    # Leave the top of the stator free for the cable entry.
    for angle in (30, 48, 66, 84, -38, -60):
        a = radians(angle)
        kit.add(plate(rect(1.30, .088, .035), .105), 'sea',
                at=(1101 / 32, -508 / 32 - .65 * sin(a), 1.09 + .65 * cos(a)),
                turn=(angle, 0, 0), wear=.64)

    block('deep', 1107, 495, 1.42, 1.79, .58, .54)
    block('dark', 1107, 495, 1.75, 1.84, .64, .60)
    block('sea', 1107, 495, 1.80, 1.89, .58, .54)
    # Armoured supply comes up through its own compression seal beside
    # the east header foot. It enters the terminal box above the endbell.
    def p(x,y,z):
        return (x/32,-y/32,z)
    path=[p(1112,495,1.66),p(1135,495,1.66),p(1138,484,1.44),
          p(1138,470,.98),p(1136,467,.78),p(1136,467,.284)]
    kit.add(sweep(round_bar(.087,n=10),path,bend=.18), 'rubber')
    for x,mat,r in [(1117,'iron',.16),(1120,'brass',.148),(1123,'dark',.107)]:
        kit.drum(r,.123,at=p(x,495,1.66),turn=(0,90,0),finish=mat,n=8)
    for z,mat,r in [(.287,'iron',.224),(.404,'brass',.155),(.52,'dark',.126)]:
        kit.drum(r,.164,at=p(1136,467,z),finish=mat,n=8)
    for x in (1100,1114):
        kit.drum(.049,.084,at=p(x,495,1.875),finish='steel',n=6)
    for x in (1127,1130):
        kit.drum(.105,.058,at=p(x,495,1.66),turn=(0,90,0),finish='iron',n=10)

    # Wrench chips around the scroll studs and along the first cooling rib.
    # Wrap the missing enamel around the casting so each exposed edge stays seated.
    def chip(x, angle, radius, length, width, finish):
        outline = [(-.52,-.22), (-.18,-.34), (-.13,-.54), (.31,-.42),
                   (.47,-.15), (.29,.04), (.48,.25), (.08,.43),
                   (-.28,.27), (-.23,.09), (-.48,.13)]
        skin = plate([(u*length, v*width) for u, v in outline], .042, r=0, edge=.003)
        for v in skin.verts:
            a = radians(angle) - v[1]/radius
            r = radius + v[2] - .026
            v[1], v[2] = -r*sin(a), r*cos(a)
        kit.add(skin, finish, at=axis(x))

    chip(999.9, 6, .787, .12, .29, 'iron')
    chip(1000, 56, .787, .105, .21, 'copper')
    chip(1088, 8, .695, .39, .186, 'iron')
    chip(1094, 13, .695, .134, .083, 'copper')
    chip(1116, 24, .695, .235, .09, 'iron')
    chip(1094, 25, .695, .13, .078, 'steel')
    chip(1116, 43, .695, .245, .115, 'iron')
