"""Rack drive along the window return. Stopped hoist in the aft cutaway."""

from math import cos, sin, pi
from kit.shapes import rect


def build(k):
    def bar(finish, x, y, bottom, w, d, top, edge=.018):
        k.plate(rect(w, d, 0), top-bottom, at=(x, y, bottom), edge=edge,
                finish=finish, wear=.37)

    k.finishes.update({
        'drive_ochre': ('paint', 0xD69834, 0xFFE18F),
        'drive_oil': ('soft', 0x161C21, 0x483B30),
    })

    # Local X goes north from the window jamb. A toothed rack continues
    # through the thrust block into the service duct under the angled cheek.
    with k.placed(at=(25, -332/32, 0), turn=90):
        k.plate([(.095, .08), (5.75, .08), (5.75, 1.98), (5.28, 2.35),
                 (1.45, 2.35), (.095, .91)], 1.5, r=0, edge=.036,
                at=(0, 0, -.82), finish='hull')
        bar('iron', 3.48, 2.3, .64, 3.61, .1, .735)
        bar('iron', 2.81, .41, .61, 5.58, .74, .714)
        bar('rubber', 2.83, .47, .678, 5.6, .39, .754)
        bar('steel', 2.8, .28, .67, 5.56, .22, 1.08)
        for x in (.47, 5.16):
            bar('slate', x, .58, .81, .61, 1.07, 1.28)
            bar('cold', x, .57, 1.21, .29, 1.1, 1.31)
        # Leave 30 mm between the solid back and the 830 mm tooth tips.
        # Taper the rack flanks to clear the pinion roots as it rolls.
        pitch = 2*pi*.74/16
        for j in range(14):
            k.plate([(-.065,.355), (.065,.355), (.033,.57), (-.033,.57)],
                    .22, r=0, edge=.009, at=(2.8+(j-6.5)*pitch, 0, .82),
                    finish='cold', wear=.37)
        with k.placed(at=(2.8, 1.25, 0)):
            k.lathe([(0, .51), (.81, .51), (.81, .701), (.54, .701),
                     (.54, .86), (0, .86)], sides=32, r=0, finish='iron')
            teeth = []
            for j in range(16):
                for f, r in ((-.37,.644),(-.21,.83),(.21,.83),(.37,.644)):
                    angle = (j+f)*pi/8
                    teeth.append((r*cos(angle), r*sin(angle)))
            k.plate(teeth, .263, r=0, at=(0, 0, .789), finish='brass', edge=.016)
            k.lathe([(0, .96), (.528, .96), (.528, 1.11), (.39, 1.11),
                     (.39, 1.17), (0, 1.17)], sides=24, r=0, finish='slate')
            k.lathe([(0, 1.1), (.245, 1.1), (.245, 1.26), (0, 1.26)],
                    sides=8, r=.015, finish='cold')
        # Motor in its saddle, behind the reduction gear.
        k.lathe([(0, 0), (.44, 0), (.44, .23), (.35, .23), (.35, 1.4),
                 (.42, 1.4), (.42, 1.57), (0, 1.57)], sides=16, r=0,
                at=(5.23, 1.71, .86), turn=(0, -90, 0), finish='enamel')
        for x in (3.98, 4.18, 4.38, 4.58, 4.78):
            k.lathe([(0, 0), (.401, 0), (.401, .086), (0, .086)],
                    sides=14, r=0, at=(x, 1.71, .86), turn=(0,90,0), finish='iron')
        # Reduction housing clears the 3.63 m swept edge. The spindle
        # enters the lower race below the brass gear.
        bar('slate', 3.857, 1.67, .5, .39, 1.07, 1.04)
        k.lathe([(0, 0), (.099, 0), (.099, .63), (0, .63)], sides=12, r=0,
                at=(3.24, 1.29, .641), turn=(0,90,0), finish='iron')
        # Cast bed with a deep oil tray and two outboard webs. The lower
        # lip follows the diagonal jamb and stops short of the glass.
        k.plate([(.56,.64),(1.98,.64),(1.98,2.18),(1.52,2.18),(.56,1.26)],
                .105, at=(0,0,.645), edge=.024, r=0, finish='drive_oil')
        k.plate([(.66,1.22),(1.6,2.08),(3.68,2.08),(3.68,2.36),
                 (1.45,2.36),(.66,1.57)], .45, at=(0,0,.47), r=0,
                edge=.042, finish='slate', wear=.53)
        bar('drive_ochre', 2.71, 2.23, .876, 1.77, .21, .986)
        for x in (1.72, 3.64):
            bar('iron', x, 2.21, -.91, .21, .49, 1.02)
            bar('cold', x, 2.21, .98, .145, .32, 1.065)
        # Paired sprung bumpers and insulated limit switches. Each plunger
        # faces the moving carriage, with its lead buried in the bed.
        for x, direction in ((.47,1), (5.16,-1)):
            bar('dark', x, .82, .62, .67, .78, .93)
            bar('drive_ochre', x, .58, 1.25, .48, .94, 1.36)
            for y in (.25,.91):
                k.lathe([(0,0),(.083,0),(.083,.1),(0,.1)], sides=6, r=0,
                        at=(x,y,1.324), finish='iron')
            for offset, length, radius, finish in (
                    (.26,.27,.15,'rubber'),(.48,.27,.089,'steel'),
                    (.69,.12,.134,'brass')):
                k.lathe([(0,0),(radius,0),(radius,length),(0,length)],
                        at=(x+direction*offset,.85,.958), turn=(0,90*direction,0),
                        sides=10, r=0, finish=finish)
            sx = x+direction*.52
            bar('slate', sx, 1.169, .665, .42, .3, .979)
            bar('brass', sx, 1.169, .94, .31, .224, 1.035)
            k.plate(rect(.216,.134,0), .052, at=(sx,1.169,1.01),
                    edge=.012, finish='live', group='reply')

        # Bolted pinion cap with a keyed center and a grease port.
        for j in range(6):
            a = j*pi/3
            k.lathe([(0,0),(.051,0),(.051,.081),(0,.081)], sides=6, r=0,
                    at=(2.8+.452*cos(a),1.25+.452*sin(a),1.077), finish='steel')
        bar('iron', 2.8, 1.25, 1.226, .317, .085, 1.298, .012)
        k.lathe([(0,0),(.124,0),(.124,.17),(.069,.17),(.069,.24),(0,.24)],
                at=(3.81,1.42,.997), sides=8, r=0, finish='brass')

        # Motor feet straddle the cooler. A half jacket leaves the fins
        # open on the shaft side. The power tails drop into the junction.
        for x in (4.11,4.89):
            bar('iron', x, 1.751, .51, .204, 1.12, .91)
        with k.placed(at=(4.32,1.71,.86), turn=(0,90,0)):
            k.lathe([(.32,0),(.478,0),(.478,.632),(.32,.632),
                     (.32,.565),(.433,.565),(.433,.067),(.32,.067)],
                    sides=12, arc=132, turn=114, r=0, finish='drive_ochre')
        bar('dark', 5.377, 1.684, .59, .39, .846, 1.103)
        bar('slate', 5.388, 1.681, 1.061, .336, .761, 1.173)
        for y in (1.51,1.862):
            k.pipe([(5.36,y,1.13),(5.36,y,1.37),(5.86,y,1.37),
                    (5.86,y,.32)], .061, bend=.113, n=8,
                   ends=(None,None), finish='brass' if y < 1.6 else 'rubber')
        bar('iron', 5.802, 1.68, -.76, .406, .795, .762)

        # Three descending treads to the compressor access hatch. A hooded
        # work light on the side stringer washes the polished nosings.
        for j in range(3):
            y = 2.522 + j*.375
            z = .57 - j*.17
            bar('dark', 4.65, y, -.53-j*.02, 1.59, .395, z)
            bar('tread', 4.65, y, z-.04, 1.41, .322, z+.042)
            bar('steel', 4.65, y+.135, z-.021, 1.45, .083, z+.069, .012)
        bar('slate', 4.65, 3.551, -.48, 1.6, .477, .157)
        for x in (3.844,5.46):
            bar('hull', x, 2.931, -.65, .192, 1.463, .642)
            bar('iron', x, 2.943, .61, .137, 1.392, .704)
        bar('slate', 5.465, 2.961, .56, .336, 1.026, .972)
        bar('rubber', 5.372, 2.961, .93, .297, .923, 1.036)
        bar('sodium', 5.316, 2.961, .995, .159, .76, 1.092)
        for y in (2.574,3.348):
            bar('iron', 5.373, y, 1.008, .323, .098, 1.131)

        # Both ends socket into metal. The chase under the drive brings the
        # armoured leads through the outboard cheek of the window jamb.
        bar('slate', 1.61, 1.24, -1.04, .63, .85, -.58)
        bar('slate', .54, .24, -1.83, .67, .68, -.45)
        for x, y, end in ((1.48, 1.11, .13), (1.76, 1.38, .39)):
            k.pipe([(x, y, -.9), (x, y, -1.52), (x, end, -1.52), (.6, end, -1.52)],
                   .09, bend=.2, n=10, ends=(None,None), finish='iron')

    # The shaft is outside the south sill. Cropped runners keep the opening
    # low in the foreground. The counterweight runs behind the open car.
    with k.placed(at=(994/32, -35, 0)):
        bar('night', 0, -1.79, -3.92, 6.54, 3.81, -3.62)
        bar('hull', 0, -3.46, -3.88, 6.64, .5, -.28)
        bar('iron', 0, -3.27, -.45, 6.52, .23, -.22)
        bar('slate', 0, -1.02, -1.03, 3.93, 2.16, -.73)
        bar('tread', 0, -1.02, -.84, 3.78, 2.07, -.664)
        for j in (-1, 0, 1):
            bar('iron', j*1.14, -.94, -.76, 1.09, 1.72, -.607)
        bar('steel', 0, -.17, -.71, 3.52, .12, -.565)
        for j in range(6):
            bar('slate' if j % 2 else 'deck', 0, -2.72-j*.01, -1.09+j*.27,
                2.59, .75, -.81+j*.27)
        bar('cold', 0, -2.73, .49, 2.78, .8, .68)
        for s in (-1, 1):
            bar('hull', 3.033*s, -1.65, -3.75, .85, 3.64, .14)
            bar('slate', 3.041*s, -1.55, .05, .58, 3.11, .26)
            bar('iron', s*2.35, -1.23, -3.8, .64, .81, 1.4)
            bar('steel', s*2.137, -1.23, -3.71, .33, .47, 1.5)
            bar('cold', s*2.37, -1.19, 1.34, .71, .93, 1.55)
            bar('dark', s*2.37, -1.19, 1.46, .5, .61, 1.61)
            bar('steel', s*2.37, -1.19, 1.54, .135, .45, 1.69)
            for i in range(5):
                bar('iron', 3.04*s, -.61-i*.49, .18, .64, .22, .31)
            bar('enamel', 1.913*s, -.97, -.95, .18, 2.05, -.17)
            bar('brass', s*2.028, -1.25, -.91, .383, .75, .045)
            bar('slate', s*2.031, -1.257, -.087, .43, .52, .115)
            # Each return passes over a sheave into the counterweight yoke.
            bar('iron', s*1.66, -2.633, -3.77, .23, .59, 2.04)
            bar('dark', s*1.36, -2.47, 1.19, .69, .49, 1.64)
            k.lathe([(0, 0), (.382, 0), (.382, .287), (0, .287)],
                    sides=18, r=.021, at=(1.34*s-.143,-2.31,1.58),
                    turn=(0,90,0), finish='steel')
            k.pipe([(1.34*s,-1.92,-.75),(1.34*s,-1.92,1.96),
                    (1.34*s,-2.7,1.96),(1.34*s,-2.7,.57)],
                   .056, n=8, bend=.385, ends=(None,None), finish='dark')
            bar('brass', 1.25*s, -2.71, .58, .29, .45, .89)
