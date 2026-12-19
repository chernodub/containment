"""Laminated corner, elevation-drive support and the return to the hull."""

from math import atan2, degrees, hypot
from kit.shapes import rect


def build(k):
    k.finishes.update({
        'pane': ('glass', 0x578397),
        'edge': ('paint', 0x48677A, 0x80AFBD),
        'gasket': ('soft', 0x0B181F, 0x10232F),
        'guide': ('paint', 0xDFA970, 0xFFE9BD),
    })

    def block(mat, x, y, base, w, d, h, corner=0, group='static'):
        k.plate(rect(w, d, corner), h, at=(x, y, base), edge=min(.018, h*.23),
                finish=mat, group=group, wear=.28)

    # The pressure shoe wraps the tip of the corner. It contains the section
    # of the active radius beyond the walkable deck.
    def shoe(points, base, z, finish):
        k.plate([(x/32, -y/32) for x, y in points], z-base, edge=.021,
                at=(0, 0, base), r=0, finish=finish)

    shoe([(694,499),(724,449),(763,393),(778,388),(739,495)], -1.08, .17, 'hull')
    shoe([(701,495),(730,449),(768,397),(773,396),(736,491)], .13, .206, 'dark')

    corners = [(502,346),(568,528),(740,496),(800,332)]
    for i, ((x,y),(a,b)) in enumerate(zip(corners,corners[1:])):
        span = hypot(a-x,b-y)/32
        with k.placed(at=((x+a)/64,-(y+b)/64,0),turn=degrees(atan2(y-b,a-x))):
            block('hull',0,.235,-1.23,span+.066,.49,1.39)
            block('edge',0,.195,.093,span+.085,.41,.154)
            block('gasket',0,.245,.182,span,.19,.12)
            block('iron',0,.058,.192,span,.084,.093)
            block('pane',0,.23,.26,span+.02,.034,3.54)
            # Narrow paired marine lights on the *inner* rebate.
            if span > 3:
                for s in (-1,1):
                    block('dark',s*(span/2-.63),.064,.235,.73,.125,.074)
                    block('live',s*(span/2-.63),.062,.288,.55,.079,.04,group='reply')
            for j in range(1,4):
                block('dark',span*(j-2)/4,.205,-.13,.14,.475,.41)
    for x,y,turn in [(568,528,5),(740,496,50)]:
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            block('slate',0,.18,-1.16,.64,.65,1.41,.11)
            block('cold',0,.19,.18,.39,.45,.17,.055)
            block('gasket',0,.19,.32,.2,.26,.055,.05)
    for x,y in (corners[0],corners[3]):
        with k.placed(at=(x/32,-y/32,0)):
            block('hull',0,.34,-1.2,.62,.9,5.04,.08)
            block('edge',0,.04,-.36,.49,.42,4.35,.055)
            block('iron',0,-.045,.24,.31,.32,3.54,.065)
            block('dark',0,.27,3.74,.72,1.02,.36,.065)
            for z in (.35,3.27):
                block('slate',0,.045,z,.68,.74,.27,.09)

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

    # The camera is ship hardware, fixed to the far post rather than the pane.
    with k.placed(at=(800/32,-353/32,2.03)):
        block('iron',0,.42,.27,.18,.95,.18,.04)
        block('rubber',0,0,.24,.34,.34,.11,.1)
        k.pivot('eye',(0,0,0))
        block('slate',0,0,-.035,.52,.58,.34,.065,'eye')
        block('rubber',0,-.24,.006,.42,.245,.208,.047,'eye')
        k.lathe([(0,0),(.116,0),(.116,.17),(.082,.19),(0,.19)],
                sides=16, r=.01, at=(0,-.27,.13), turn=(90,0,0), finish='iron',group='eye')
        k.lathe([(0,0),(.076,0),(.076,.056),(0,.056)],
                sides=16, r=.01, at=(0,-.435,.13), turn=(90,0,0), finish='sodium',group='eye')
