"""Pressure jacket, stepped service gallery and two different south locks."""

from math import atan2, degrees, hypot
from pathlib import Path
from runpy import run_path
from kit.shapes import Face, Shape, rect, round_bar, plate

deck = run_path(str(Path(__file__).with_name('deck.py')))
RIM = deck['RIM']


def bar(k, f, x, y, z, w, d, h, r=0, group='static'):
    if group=='lining' or (r==0 and max(w,d,h)>.65):
        # The recessed jacket has no worn bevels. A closed casting needs
        # only twelve triangles regardless of its span.
        verts=[(x+i*w/2,y+j*d/2,v) for v in (z,z+h)
               for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
        faces=[Face([[3,2,1,0]]),Face([[4,5,6,7]])]
        for i in range(4):
            j=(i+1)%4
            faces.append(Face([[i,j,j+4,i+4]]))
        k.add(Shape(verts,faces),finish=f,group=group)
    else:
        k.plate(rect(w,d,r if r>.09 else 0),h,at=(x,y,z),finish=f,wear=.64)


def edge(k, a, b, i, height, clean, gallery=True):
    """The skin faces in. All depth and wall returns extend outwards."""
    x,y = a
    dx,dy = b[0]-x,b[1]-y
    w = hypot(dx,dy)/32
    z = height+(i%4)*.027
    with k.placed(at=((x+dx*.5)/32,-(y+dy*.5)/32,0),turn=degrees(atan2(-dy,dx))):
        bar(k,'ash',0,.39,-2.36,w+.18,.79,z+2.28)
        bar(k,'shell' if clean else 'hull',0,.236,-.14,w-.065,.498,z+.11)
        bar(k,'edge' if clean else 'slate',0,.321,z-.124,w-.10,.66,.17,.052)
        bar(k,'steel' if clean else 'iron',0,.14,z+.013,w-.24,.10,.072)
        if z>1.3:
            bar(k,'shell' if clean else 'slate',0,.01,.19,w-.18,.166,z-.52,.044)
            bar(k,'dark',0,-.061,.33,w-.2,.09,.16)
            count=max(1,round(w/2.95))
            step=(w-.21)/count
            for j in range(count):
                u=(j+.5-count/2)*step
                bar(k,'ceramic' if clean else 'hull',u,-.065,.51,step-.08,
                    .103,z-.954,.048)
                bar(k,'violet' if clean else 'dark',u,-.119,.61,step-.145,
                    .074,.217,.024)
            bar(k,'ash',0,-.111,z-.499,w-.28,.12,.17)
        if i not in (3,4,17,18,21):
            bar(k,'hull',-w*.5,.356,-1.96,.437,.91,z+1.93,.069)
            bar(k,'slate',-w*.5,.07,-.154,.248,.42,z+.251,.048)
            bar(k,'iron',-w*.5,.235,z+.038,.287,.713,.118,.043)
        if gallery:
            # Beyond the low lip a return pipe dives under the next sleeve.
            bar(k,'ash',0,1.96,-2.74,w+.34,2.77,1.07-.035*(i%3),group='lining')
            for off,depth,radius,color in ((1.24,-1.34,.235,'hull'),(2.07,-1.46,.298,'dark')):
                k.sweep(round_bar(radius,n=10),[(-w*.5-.12,off,depth),(w*.5+.12,off,depth)],
                        finish=color,chamfer=.021,group='lining')
            bar(k,'ash',-w*.5,1.7,-1.93,1.33,2.72,.94,.18,'lining')
            bar(k,'hull',-w*.5,1.85,-1.05,1.12,2.16,.19,.09,'lining')
            bar(k,'hull',.12,1.66,-1.85,.29,2.86,.93,.068,'lining')
            bar(k,'iron',.12,1.64,-1.01,.26,2.52,.146,.05,'lining')
            bar(k,'ash',0,3.54,-2.92,w+.45,.88,1.71,group='lining')


def freight(k):
    # The tyre beds lead back to a freight recess on the diagonal bulkhead.
    with k.placed(at=(116/32,-944/32,0),turn=126.86989765):
        bar(k,'hull',0,1.93,-1.26,5.75,4.0,1.15)
        bar(k,'ash',0,2.28,-.85,4.27,4.92,.563)
        bar(k,'dark',0,.385,-.57,5.71,.78,.96)
        for s in (-1,1):
            bar(k,'iron',s*2.15,1.86,-1.47,.72,3.96,2.21,.097)
            bar(k,'slate',s*2.15,.82,.39,.61,1.76,.54,.105)
            bar(k,'ochre',s*2.15,.328,.87,.49,.59,.133,.067)
            bar(k,'steel',s*1.656,1.92,-.4,.15,3.89,.23)
            bar(k,'slate',s*.904,.34,.298,1.762,.584,.376,.055)
            bar(k,'iron',s*.912,.29,.605,1.537,.148,.156)
            bar(k,'hull',s*.932,4.06,-.55,1.838,.56,1.54)
            bar(k,'slate',s*.916,3.95,.919,1.732,.556,.172,.07)
            for x in (.46,.94,1.42):
                bar(k,'grip',s*x,2.32,-.35,.27,2.83,.13,.064)
        bar(k,'steel',0,.33,.31,.095,.664,.391)
        bar(k,'brass',0,.062,.196,3.5,.117,.13)

    # A ribbed cheek and the bank's lower bearing cabinet occupy the space
    # behind the counterweight. The service side of the cab stays open.
    edge(k,(178,614),(252,614),34,1.53,False,False)
    edge(k,(252,614),(374,711),35,1.05,False,False)
    wall=[(235,544),(293,544),(308,595),(468,599),(467,625),(376,706),(239,609)]
    k.plate(deck['loop'](wall),.81,at=(0,0,-.19),finish='ash')
    for x in (318,359,400):
        k.plate(rect(1.16,.78,.12),.44,at=(x/32,-610/32,.566),finish='hull')
        k.plate(rect(.82,.43,.075),.114,at=(x/32,-610/32,.947),finish='slate')

    # Twin return pipes end inside the outer pump and the bearing shoe.
    for y,z in ((627,.678),(637,.691)):
        k.sweep(round_bar(.073,n=10),[(311/32,-y/32,z),(401/32,-y/32,z)],
                finish='iron',chamfer=.01)
    for x in (318,359,400):
        bar(k,'slate',x/32,-628/32,.57,.292,.782,.26,.07)

    # A lever pulled down into its keeper. A single torn tab bridges the keeper
    # and handle. The 55 mm return is creased and sheared at the free edge.
    with k.placed(at=(300/32,-652/32,0),turn=-38.486):
        bar(k,'iron',0,.26,.23,.99,.56,1.019,.063)
        bar(k,'ochre',0,.246,1.165,.93,.54,.183,.053)
        bar(k,'pad',0,.224,1.304,.702,.424,.095,.061)
        for s in (-1,1):
            bar(k,'steel',s*.19,.321,1.352,.075,.158,.18,.027)
        k.drum(.049,.503,n=12,at=(0,.314,1.454),turn=(0,90,0),finish='brass')
        bar(k,'iron',0,.147,1.398,.102,.41,.091,.028)
        bar(k,'oxide',0,-.023,1.373,.236,.146,.131)
        for s in (-1,1):
            bar(k,'ochre',s*.203,-.023,1.276,.14,.181,.228)
        # Bridge the 266 mm throat, press both ends down the outside of
        # the keeper and fold up the last 55 mm on the operator's right.
        tab=plate([(-.279,-.186),(-.263,-.186),(-.263,-.01),(.263,-.01),
                   (.263,-.144),(.277,-.15),(.316,-.111),(.311,-.106),
                   (.279,-.138),(.279,.006),(-.279,.006)],.1,edge=.0007)
        for v in tab.verts:
            if v[0]>.30:
                v[:2]+=(v[2]-.05)*.128,(v[2]-.05)*.096
        k.add(tab,at=(0,.027,1.504),turn=(90,0,0),finish='tape')


def arrival(k):
    # Reverse face of the stepped bank at the Junction. Closing leaves below
    # the cut, with the same 112-unit clear width and polished runners.
    with k.placed(at=(551/32,-948/32,0)):
        bar(k,'hull',0,-2.47,-1.48,5.52,5.05,1.21)
        bar(k,'ash',0,-2.25,-.345,3.75,4.45,.297)
        for s in (-1,1):
            bar(k,'iron',s*1.5,-2.32,-.133,.25,4.52,.15)
            bar(k,'slate',s*.906,-.229,-.26,1.784,.438,.68,.052)
            bar(k,'ceramic',s*.878,-.196,.346,1.65,.258,.139,.058)
            bar(k,'hull',s*2.5,-2.48,-1.71,.93,4.96,1.94)
            for i in range(3):
                y=-(.94+49*i/32)
                bar(k,'violet',s*2.055,y,-.35,17/32,1.39,.74-i*.065,.065)
                bar(k,'ceramic',s*1.925,y,-.118,10/32,1.19,.603-i*.065,.05)
                bar(k,'steel',s*2.055,y+.592,.26-i*.065,.76,.117,.183)
        bar(k,'dark',0,-.209,.361,.094,.36,.15)


def build(k):
    for i,(a,b) in enumerate(zip(RIM,RIM[1:]+RIM[:1])):
        if i in (3,8,9,10,17,20,23,24,25,26):
            continue
        z=2.57 if i in (0,1,2,4,11,12) else .55 if i in (5,13,21,26) else .338
        edge(k,a,b,i,z,i<10,i not in (6,7))
    edge(k,(690,32),(727,32),3,2.46,True,False)
    edge(k,(973,32),(1076,32),4,2.46,True,False)
    edge(k,(162,438),(162,194),26,.69,True)
    edge(k,(380,438),(162,438),28,.372,True)
    edge(k,(450,480),(380,438),29,.362,True,False)
    edge(k,(600,480),(450,480),30,.323,True,False)
    edge(k,(928,452),(840,496),31,.368,True,False)
    # Deeply recessed ribs close the pressure vessel beyond the outer bends.
    bar(k,'night',19,-16,-3.39,68,55,.49,group='lining')
    for x in (-7,-2,3,8,13,18,23,28,33,38,43,48):
        for y in (4.38,-36.64):
            bar(k,'ash',x,y,-3.09,4.88,7.37,.405,.21,'lining')
            bar(k,'hull',x,y,-2.765,.38,6.52,.32,.052,'lining')
    for x in (-3.82,42.84):
        for i in range(9):
            bar(k,'ash',x,-i*4.44,-3.16,7.32,4.31,.43,.235,'lining')
            bar(k,'hull',x,-i*4.44,-2.84,7.18,.25,.506,.063,'lining')
    with k.placed(at=(1091/32,-551/32,-1.44)):
        bar(k,'ash',.93,0,-1.25,4.27,6.45,.83,.21,'lining')
        for u in (-.24,.51,1.26):
            k.sweep(round_bar(.313,n=12),[(u,3.21,0),(u,-3.22,0)],
                    finish='hull',group='lining')
        for v in (-2.77,-.32,2.73):
            bar(k,'ash',.57,v,-.57,3.35,.61,1.04,.12,'lining')
            bar(k,'slate',.57,v,.398,3.18,.35,.146,.11,'lining')
    freight(k)
    arrival(k)
