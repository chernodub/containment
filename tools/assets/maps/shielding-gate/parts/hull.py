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


def field_bay(k, width, lamp):
    # The ceramic cheeks stand proud of a continuous recessed back pan.
    span = 1.24 if lamp else 1.61
    bar(k,'lens',0,-.091,.52,span,.081,1.49)
    for sign in (-1,1):
        bar(k,'ceramic',sign*(width+span)/4,-.115,.51,
            (width-span)/2,.208,1.59)
        bar(k,'steel',sign*(span/2-.038),-.158,.548,.091,.171,1.508)
    bar(k,'violet',0,-.148,.51,span,.161,.209)
    bar(k,'iron',0,-.177,1.89,span,.206,.193)
    if lamp:
        # Tilt the reflector down into the corner below the hood.
        bar(k,'shell',0,-.19,1.06,.76,.207,.89)
        with k.placed(at=(0,-.293,1.47),turn=24):
            bar(k,'porcelain',0,0,-.316,.666,.186,.642)
            bar(k,'pad',0,-.086,-.254,.562,.1,.521)
            bar(k,'field',0,-.137,-.193,.459,.067,.4)
        bar(k,'steel',0,-.339,1.827,.846,.411,.109)
        bar(k,'slate',0,-.158,.693,.28,.118,.446)
    else:
        # Differential head with a ceramic dial, pointer and a narrow
        # inspection glass on the downstream side.
        for x in (-.39,.015):
            bar(k,'cold',x,-.185,.678,.114,.133,.613)
            bar(k,'steel',x,-.197,.803,.184,.161,.113)
        for r,y,d,f in ((.426,-.18,.175,'iron'),(.363,-.26,.092,'rubber'),
                        (.302,-.304,.046,'ivory')):
            k.drum(r,d,n=16,at=(-.19,y,1.387),turn=(90,0,0),finish=f)
        with k.placed(at=(-.19,-.335,1.387),turn=(0,35,0)):
            bar(k,'lens',0,0,.077,.055,.041,.33)
        bar(k,'edge',.452,-.161,.841,.294,.159,.93)
        bar(k,'lens',.452,-.235,.923,.196,.084,.775)
        bar(k,'uv',.452,-.277,.974,.088,.044,.433)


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
                if (i,j) in ((0,0),(1,0),(1,3),(2,0)):
                    with k.placed(at=(u,0,0)):
                        field_bay(k,step-.08,i in (0,2))
                    continue
                bar(k,'ceramic' if clean else 'hull',u,-.065,.51,step-.08,
                    .103,z-.954,.048)
                bar(k,'violet' if clean else 'dark',u,-.119,.61,step-.145,
                    .074,.217,.024)
            bar(k,'ash',0,-.111,z-.499,w-.28,.12,.17)
        if i not in (3,4,17,18,21):
            bar(k,'hull',-w*.5,.356,-1.96,.437,.91,z+1.93,.069)
            bar(k,'slate',-w*.5,.07,-.154,.248,.42,z+.251,.048)
            bar(k,'iron',-w*.5,.235,z+.038,.287,.713,.118,.043)
        if i in (0,1,2,5,26) and gallery:
            # Outboard expansion line, on saddles over the deep trunk.
            # Terminate both ends in the end castings at each wall turn.
            k.sweep(round_bar(.157,n=8),[(-w/2+.18,1.47,-.51),
                    (w/2-.18,1.47,-.51)],finish='slate',group='lining')
            for x in (-w/2+.29,w/2-.29):
                bar(k,'hull',x,1.29,-1.47,.385,1.456,1.241,group='lining')
                bar(k,'iron',x,1.46,-.31,.27,.711,.157,group='lining')
            bar(k,'dark',0,1.34,-.99,.526,1.22,.687,group='lining')
            bar(k,'jacket',0,1.47,-.37,.338,.619,.133,group='lining')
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
            # Buffer piston returns into the freight rail behind its stop.
            k.drum(.173,1.89,n=10,at=(s*2.15,2.614,.747),
                   turn=(90,0,0),finish='steel')
            k.drum(.246,.93,n=10,at=(s*2.15,3.347,.76),
                   turn=(90,0,0),finish='dark')
            bar(k,'ochre',s*2.15,3.764,.64,.676,.353,.474)
            bar(k,'pad',s*2.15,.88,.912,.395,.464,.092)
            bar(k,'warm',s*2.15,.88,.971,.26,.282,.065)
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
    # The circuit on the clean side returns through a toroidal isolator
    # beside the stepped bearing. The paired feeds dive under the flank.
    with k.placed(at=(962/32,-526/32,0)):
        bar(k,'ash',0,0,-3.067,4.75,4.41,1.31,group='lining')
        bar(k,'hull',0,0,-1.882,3.682,3.426,.512,group='lining')
        k.drum(1.553,.684,n=24,at=(0,0,-1.302),finish='ash',
               group='lining')
        for s in (-1,1):
            k.sweep(round_bar(.146,n=8),[(.714,s*.692,-.931),(2.642,s*.692,-.931),
                    (3.219,s*.418,-1.19)],bend=.259,finish='iron',group='lining')
        for radius,wall,z,finish in ((1.447,.323,-1.131,'violet'),
                                     (1.273,.193,-.866,'iron'),(.812,.201,-.905,'shell')):
            k.lathe([(radius-wall,z),(radius,z),(radius,z+.287),(radius-wall,z+.287)],
                    28,finish=finish,group='lining')
        for a in range(0,360,45):
            with k.placed(turn=a):
                bar(k,'shell',1.117,0,-.999,.898,.353,.437,group='lining')
                bar(k,'edge',1.123,0,-.635,.516,.193,.111,group='lining')
        k.drum(.442,.678,n=12,at=(0,0,-.86),finish='slate',group='lining')
        k.drum(.327,.167,n=12,at=(0,0,-.493),finish='brass',group='lining')
    freight(k)
    arrival(k)
    purge(k)


def purge(k):
    # The ring ends against the angled liner. Twin vertical siphons tie
    # into the cylinder heads, then turn the corner to the intake plenum.
    with k.placed(at=(1142/32,-98/32,0),turn=-45):
        bar(k,'shell',.32,-.13,.14,4.52,.23,2.13)
        bar(k,'lens',.64,-.24,.27,3.39,.17,1.87)
        for z in (.40,1.97):
            bar(k,'iron',.28,-.346,z,4.37,.174,.14)
        for x in (-.52,.22,.96):
            for z,h,r,f in ((.42,1.49,.282,'iron'),(.58,1.13,.29,'cold'),
                            (.75,.79,.312,'porcelain'),(1.835,.32,.107,'steel')):
                k.drum(r,h,at=(x,-.32,z+h/2),n=14,finish=f)
            for z in (.632,1.67):
                k.drum(.321,.115,at=(x,-.32,z),n=14,finish='shell')
            bar(k,'shellac',x,-.612,.842,.127,.069,.616)
            bar(k,'ice',x,-.642,.91,.048,.039,.398)
        for x in (1.42,2.03):
            bar(k,'iron',x,-.352,.04,.48,.56,.45)
            bar(k,'satin',x,-.379,.35,.404,.521,.182)
            k.pipe([(x,-.416,.22),(x,-.416,1.65),(x,-.21,1.94),(x,.117,1.94)],
                   radius=.128,bend=.16,n=10,ends=(None,None),finish='cold')
            for z in (.618,1.36):
                k.drum(.168,.158,n=12,at=(x,-.416,z),finish='steel')
        for z in (.547,1.812):
            k.sweep(round_bar(.069,n=8),[(-2.884,-.312,z),(-1.765,-.312,z),
                    (-1.573,-.468,z),(-.52,-.468,z)],bend=.094,finish='cold')
        bar(k,'iron',-1.42,-.299,.668,.79,.38,1.02)
        bar(k,'shellac',-1.42,-.51,.746,.65,.14,.86)
        for x in (-1.59,-1.25):
            bar(k,'ivory',x,-.597,.846,.193,.087,.658)
    with k.placed(at=(1024/32,-32/32,0)):
        # Empty service window, a dark pane held by a pair of white jambs.
        bar(k,'shell',0,-.116,.41,2.925,.224,1.69)
        bar(k,'lens',0,-.198,.61,2.597,.173,1.342)
        bar(k,'shellac',-.39,-.276,.817,1.42,.093,.891)
        bar(k,'ash',-.39,-.32,.916,1.24,.092,.693)
        for x in (-1.219,.44,1.22):
            bar(k,'satin',x,-.277,.525,.136,.207,1.493)
        bar(k,'steel',-.386,-.313,.69,1.726,.27,.15)
        bar(k,'porcelain',-.386,-.34,1.719,1.729,.326,.208)
        bar(k,'ice',-.385,-.452,1.648,1.465,.104,.115)
        for z in (.548,1.805):
            k.sweep(round_bar(.07,n=8),[(1.87,-.135,z),(1.386,-.336,z),
                    (.869,-.336,z),(.869,-.349,z+.23)],bend=.1,finish='cold')
        k.drum(.139,1.26,n=10,at=(.869,-.351,1.06),finish='steel')
        for z in (.34,.837,1.582):
            k.drum(.18,.212,at=(.869,-.351,z),n=12,finish='ceramic')
        bar(k,'iron',.869,-.19,.015,.51,.575,.406)
    # Cooling bank behind the west grille. No pipe crosses its open area.
    with k.placed(at=(537/32,-86/32,0)):
        for x in (-.85,.86):
            bar(k,'shell',x,-.165,.046,.428,.431,1.81)
            k.drum(.129,1.654,at=(x,-.396,.972),n=12,finish='cold')
            for z in (.281,1.405):
                k.drum(.174,.157,at=(x,-.396,z),n=10,finish='steel')
        for z in (.55,.771,.992,1.213):
            k.drum(.069,1.764,at=(0,-.32,z),turn=(0,90,0),n=10,finish='iron')
        bar(k,'satin',0,-.173,1.65,2.157,.531,.31)
        bar(k,'shell',0,-.42,1.686,1.41,.138,.14)
