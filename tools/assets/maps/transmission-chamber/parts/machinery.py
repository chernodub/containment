"""Rack drive along the window return. Stopped hoist in the aft cutaway."""

from math import cos, sin, pi
from kit.shapes import rect


def build(k):
    def bar(finish, x, y, bottom, w, d, top, edge=.018):
        k.plate(rect(w, d, 0), top-bottom, at=(x, y, bottom), edge=edge,
                finish=finish, wear=.37)

    # Local X goes north from the window jamb. A toothed rack continues
    # through the thrust block into the service duct under the angled cheek.
    with k.placed(at=(25, -332/32, 0), turn=90):
        k.plate([(.095, .08), (5.75, .08), (5.75, 1.98), (5.28, 2.35),
                 (1.45, 2.35), (.095, .91)], 1.5, r=0, edge=.036,
                at=(0, 0, -.82), finish='hull')
        bar('iron', 3.48, 2.3, .64, 3.61, .1, .735)
        bar('iron', 2.81, .47, .61, 5.58, .86, .84)
        bar('rubber', 2.83, .51, .79, 5.6, .39, .87)
        bar('steel', 2.8, .33, .77, 5.56, .28, 1.08)
        for x in (.47, 5.16):
            bar('slate', x, .58, .81, .61, 1.07, 1.28)
            bar('cold', x, .57, 1.21, .29, 1.1, 1.31)
        # Pitch spacing fits a 16-tooth pinion. Its centre sits halfway
        # between two teeth on the rack.
        pitch = 2*pi*.74/16
        for j in range(14):
            bar('cold', 2.8+(j-6.5)*pitch, .505, .82, .131, .23, 1.04, .011)
        with k.placed(at=(2.8, 1.25, 0)):
            k.lathe([(0, .51), (.81, .51), (.81, .71), (.54, .71),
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
        bar('slate', 3.68, 1.67, .5, .41, 1.07, 1.04)
        k.lathe([(0, 0), (.17, 0), (.17, .51), (0, .51)], sides=12, r=0,
                at=(3.24, 1.29, .75), turn=(0,90,0), finish='iron')
        # Insulated leads return through the outboard cheek of the post.
        for y in (1.22, 1.64):
            k.pipe([(2.63, y, .36), (1.18, y, .36), (.29, y, -.94),
                    (.29, y, -2.05), (.29, .23, -2.05), (.29, .23, -.45)],
                   .109, bend=.3, n=10, ends=(None,None), finish='iron')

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
        for j in range(4):
            bar('slate' if j % 2 else 'deck', 0, -2.72-j*.01, -1.66+j*.27,
                2.59, .75, -1.4+j*.27)
        bar('cold', 0, -2.73, -.67, 2.78, .8, -.49)
        for s in (-1, 1):
            bar('hull', 3.033*s, -1.65, -3.75, .85, 3.64, .14)
            bar('slate', 3.041*s, -1.55, .05, .58, 3.11, .26)
            bar('iron', s*2.35, -1.23, -3.8, .64, .81, 1.4)
            bar('steel', s*2.137, -1.23, -3.71, .33, .47, 1.5)
            bar('cold', s*2.37, -1.19, 1.34, .71, .93, 1.55)
            bar('enamel', 1.913*s, -.97, -.95, .18, 2.05, -.17)
            bar('brass', s*2.028, -1.25, -.91, .383, .75, .045)
            bar('slate', s*2.031, -1.257, -.087, .43, .52, .115)
            # Each return passes over a sheave into the counterweight yoke.
            bar('iron', s*1.66, -2.633, -3.77, .23, .59, .89)
            bar('dark', s*1.36, -2.47, -.023, .69, .49, .37)
            k.lathe([(0, 0), (.382, 0), (.382, .287), (0, .287)],
                    sides=18, r=.021, at=(1.34*s-.143,-2.31,.36),
                    turn=(0,90,0), finish='steel')
            k.pipe([(1.34*s,-1.92,-.75),(1.34*s,-1.92,.74),
                    (1.34*s,-2.7,.74),(1.34*s,-2.7,-.58)],
                   .056, n=8, bend=.385, ends=(None,None), finish='dark')
            bar('brass', 1.25*s, -2.71, -.59, .29, .45, -.31)
