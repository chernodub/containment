"""One raked pressure window, the ship's sill and the outboard bearing."""

from math import atan2, degrees, hypot
import numpy as np

from kit import surface
from kit.shapes import outline, rect


def build(k):
    k.finishes.update({
        'pane': ('glass', 0x345A6A, 0xA6CED9),
        'edge': ('paint', 0x55798C, 0xA5CAD5),
        'gasket': ('soft', 0x0B181F, 0x152531),
        'dog': ('paint', 0xC08041, 0xF5C78A),
        'seal': ('paint', 0x345665, 0x8AB0C3),
        'guide': ('paint', 0xDFA970, 0xFFE9BD),
    })

    def block(mat, x, y, base, w, d, h, corner=0, group='static'):
        k.plate(rect(w, d, corner), h, at=(x, y, base), edge=min(.018, h*.23),
                finish=mat, group=group, wear=.28)

    def plan(points):
        return [(x/32, -y/32) for x, y in points]

    def web(points, base, z, finish):
        k.plate(plan(points), z-base, edge=.021, at=(0, 0, base),
                r=0, finish=finish, wear=.28)

    # The outer eastern cheek catches the live radius just past the elbow.
    web([(694,499),(724,449),(763,393),(778,388),(739,495)], -1.08, .17, 'hull')
    web([(701,495),(730,449),(768,397),(773,396),(736,491)], .13, .206, 'dark')

    # The glazing plane follows the skew of the sill and rises northward.
    # All four seats, including the continuous compression seal, share it.
    slope = .397
    plane = ((1, 0, 0, 0), (0, 1, 0, 0),
             (-slope*32/172, slope, 1, .405+slope*(528/32+568/172)),
             (0, 0, 0, 1))
    corners = [(512,375), (568,528), (740,496), (787,368)]
    frame = outline(plan(corners), .48)
    with k.placed(matrix=plane):
        def rim(outer, inner, bottom, top, finish, bevel):
            k.plate(frame.inset(outer), top-bottom, holes=[frame.inset(inner)],
                    at=(0,0,bottom), edge=bevel, finish=finish, wear=.27)

        rim(-.08, .395, -.246, .008, 'hull', .024)
        rim(-.04, .297, -.06, .147, 'edge', .022)
        rim(.22, .402, -.122, .078, 'gasket', .012)
        rim(.36, .417, -.048, .031, 'cold', .009)
        rim(.409, .456, -.069, -.009, 'gasket', .007)
        rim(.035, .141, .096, .182, 'steel', .012)
        pane = k.plate(frame.inset(.31), .112, at=(0,0,-.139), edge=.01,
                       finish='pane', wear=0)
        # Diffuse reflections from the two recessed light banks at the watch.
        # Bake into the laminate itself so they terminate inside the gasket.
        surface.subdivide(pane, .18)
        def reflected(p):
            x = p[:,0] - 18.9 + (p[:,1]+14)*.53
            return np.exp(-((x+.86)/.31)**2)*.62 + np.exp(-((x+.16)/.166)**2)*.38
        surface.tint(pane, 0xC6EBF7, reflected)
        surface.tint(pane, 0x8FCCDF, lambda p: np.clip((p[:,0]-21.1)*.36,0,.61))

        # Compression dogs cover the frame mitres, clear of the view.
        for x,y in plan([(520,382),(574,519),(733,490),(778,375)]):
            block('slate', x, y, -.12, .715, .68, .36, .13)
            block('cold', x, y, .21, .514, .49, .086, .08)
            block('dark', x, y, .25, .239, .212, .095, .045)

            k.lathe([(0,0),(.171,0),(.171,.086),(.114,.112),(0,.112)],
                    sides=8, r=0, at=(x,y,.294), finish='dog')
            block('dark',x,y,.374,.156,.054,.047)

        # The glazing compression is held by over-centre toggle latches.
        # On the inclined lower edge the pale lifting handles project onto
        # the rubber, with the two hinge pins seated in separate shoes.
        for (x,y),(a,b) in zip(corners,corners[1:]):
            span = hypot(a-x,b-y)/32
            with k.placed(at=((x+a)/64,-(y+b)/64,0),turn=degrees(atan2(y-b,a-x))):
                # Full-depth boxed sections support the inclined side rebates.
                block('hull', 0,.19,-3.3,span+.066,.414,3.108)
                for side in (-1,1):
                    with k.placed(at=(side*span*.157,.155,0)):
                        block('gasket',0,0,.043,.445,.555,.166,.06)
                        block('seal',0,-.045,.147,.36,.404,.119,.052)
                        k.lathe([(0,0),(.071,0),(.071,.463),(0,.463)],
                                sides=8,r=0,at=(-.231,-.123,.266),
                                turn=(0,90,0),finish='dog')
                        block('steel',0,.05,.227,.157,.429,.084,.03)
                        block('dark',0,.216,.188,.243,.124,.135)
                for s in (-1,1):
                    block('dark',s*(span/2-.91),.175,.06,.794,.161,.13,.04)
                    block('live',s*(span/2-.91),.171,.169,.57,.086,.05,.024,'reply')

        # One solid bridge carries the far edge. The casting bears on the
        # watch post at one end and the azimuth drive housing at the other.
        with k.placed(at=(650/32,-371/32,0),turn=1.5):
            block('slate',0,.315,-.43,8.91,.79,.588,.11)
            block('cold',0,.188,.115,8.08,.225,.1,.036)
            block('dark',0,.51,.11,8.41,.295,.088,.035)
            for s in (-1,1):
                block('gasket',s*1.52,.508,.175,2.52,.219,.091)
                block('steel',s*1.51,.51,.236,2.32,.117,.053)
                for u in (.55,2.42):
                    block('edge',s*u,.483,.183,.118,.41,.155)
                block('dog',s*2.821,.49,.182,.264,.216,.121)
                block('edge',3.09*s,.372,.128,.325,.69,.131,.035)
                block('steel',3.09*s,.376,.204,.156,.53,.094,.035)

    # Solid shoulders continue the deck cut to the crown of the window.
    web([(485,317),(510,317),(519,364),(514,378),(499,346),(485,346)],-2.81,2.52,'hull')
    web([(489,316),(508,316),(518,363),(513,372),(503,344),(489,344)],2.41,2.64,'slate')
    web([(765,312),(802,315),(801,332),(775,402),(762,374)],-2.85,1.63,'hull')
    web([(767,323),(798,323),(798,338),(780,384),(768,373)],1.59,1.751,'slate')
    for x,y,z in [(503,349,3.17),(798,334,2.65)]:
        with k.placed(at=(x/32,-y/32,0)):
            block('hull',0,.16,-1.2,.62,.94,z+1.2,.08)
            block('edge',0,.01,-.36,.49,.42,z+.427,.055)
            block('dark',0,.17,z-.15,.72,1.02,.31,.065)
            block('slate',0,.045,.35,.68,.74,.27,.09)

    with k.placed(at=(670/32,-371/32,-5.63)):
        # Saddle and diagonal steel spar cantilever from the starboard hull.
        block('slate',0,0,-.45,2.18,2.15,.49,.32)
        block('hull',0,0,-.62,1.92,1.88,.24,.22)
        k.sweep(rect(1.02,.52,.06), [(0,0,-.51),(3.36,-1.2,-.51)],
                finish='slate')
        for s in (-1,1):
            k.sweep(rect(.14,.28,.022), [(.42,s*.42,-.34),(3.38,-1.2+s*.42,-.34)],
                    finish='iron')
        block('hull',3.13,-1.58,-.91,1.02,3.04,5.98,.14)
        # The guide is visible from deck level between the bearing and the
        # pressure shoe. The oversized seal belongs on the outside of the hull.
        path = [(.77,-.54,1.72),(1.24,-.54,1.72),(1.68,-.54,2.13),(2.98,-.54,2.13)]
        k.sweep(rect(.19,.34,.018),path,bend=.16,up=(0,0,1),finish='guide')
        for x in (.88,1.94):
            block('cold',x,-.54,1.51 if x < 1 else 1.92,.1,.325,.42,.023)
        block('iron',2.57,-.54,1.78,.34,.69,.7,.08)
        block('cold',2.39,-.54,1.84,.11,.52,.58,.065)
        block('rubber',2.32,-.54,1.89,.1,.38,.48,.035)

        # Two rising braces transfer the transverse load into the top
        # of the drive casting. The lower joint lies behind the dish.
        beam = [(.42,.63,-.26),(1.65,1.52,1.22),(3.36,1.73,2.87)]
        k.sweep(rect(.19,.235,0),beam,bend=.24,up=(0,0,1),finish='edge')
        k.sweep(rect(.161,.176,0),[(-.42,.63,-.26),(1.68,1.52,1.24)],
                up=(0,0,1),finish='iron')
        block('slate',3.14,1.44,.78,.85,1.08,2.72,.085)
        block('cold',3.02,1.62,2.56,.86,.55,.49,.056)
        block('guide',2.93,1.46,2.72,.82,.16,.152)
        k.sweep(rect(.166,.175,0),[(.25,.84,-.35),(2.86,1.39,1.14)],
                up=(0,0,1),finish='iron')
        for u,v in [((1.26,1.25,.78),(1.97,1.21,.62)),((1.96,1.18,.55),(2.34,1.62,1.9))]:
            k.sweep(rect(.091,.09,0),[u,v],up=(0,0,1),finish='cold')

    # The camera is ship hardware, fixed to the far post rather than the pane.
    with k.placed(at=(800/32,-353/32,2.03)):
        block('iron',0,.42,.27,.18,.95,.18,.04)
        block('rubber',0,0,.24,.34,.34,.11,.1)
        k.pivot('eye',(0,0,0))
        block('slate',0,0,-.035,.58,.58,.34,.065,'eye')
        block('rubber',0,-.24,.006,.42,.245,.208,.047,'eye')
        k.lathe([(0,0),(.116,0),(.116,.17),(.082,.19),(0,.19)],
                sides=16, r=.01, at=(0,-.27,.13), turn=(90,0,0), finish='iron',group='eye')
        k.lathe([(0,0),(.07,0),(.07,.072),(0,.072)],
                sides=16, r=.01, at=(0,-.435,.13), turn=(90,0,0), finish='sodium',group='eye')
