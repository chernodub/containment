"""Split centrifugal casing, keyed drive and seawater-green induction motor."""

from math import cos, radians, sin

from kit.shapes import lathe, plate, rect, round_bar, sweep


def build(kit):
    def axis(x):
        return (x / 32, -508 / 32, 1.09)

    def rotor(finish, profile, group='static', wear=.42):
        # Profiles run west to east, with stations in map units.
        section = [(radius, (x - 1040) / 32) for x, radius in profile]
        kit.add(lathe(section), finish, at=axis(1040), turn=(0, 90, 0),
                group=group, wear=wear, cut=.24)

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
    rotor('iron', [(1124, 0), (1124, .65), (1131, .65), (1136, .56),
                   (1138, .41), (1138, 0)])
    # Leave an uninterrupted enamel crown between the two banks of fins.
    for angle in (30, 48, 66, 84, -38, -60):
        a = radians(angle)
        kit.add(plate(rect(1.30, .088, .035), .105), 'sea',
                at=(1101 / 32, -508 / 32 - .65 * sin(a), 1.09 + .65 * cos(a)),
                turn=(angle, 0, 0), wear=.64)

    block('deep', 1110, 487, .78, 1.265, .62, .52)
    block('sea', 1110, 487, 1.23, 1.35, .68, .58)
