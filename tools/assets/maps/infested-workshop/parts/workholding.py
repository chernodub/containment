"""One living jig. Plan coordinates in ship units, heights in metres."""

import numpy as np
from kit import surface
from kit.shapes import _tube, _Builder, ROUND, rect


def point(x, y, z):
    return x/32, -y/32, z


def cord(k, finish, path, radii, sides=8):
    part = k.add(_tube([point(*p) for p in path], radii, sides), finish=finish,
                 group='tissue' if finish in ('rind', 'marrow', 'skin', 'vein') else 'static')
    if finish in ('rind', 'marrow', 'skin'):
        surface.tint(part, 0x512139, lambda v: surface.noise(v, 2.8, 41), .58)
        # Through-light on the soft side, limited to the four inset lamps.
        def transmission(v):
            x,y,z = v.T
            reach = [np.sqrt((x-u/32)**2+(y+w/32)**2+(z-h)**2)/r
                     for u,w,h,r in ((583,287,2.77,1.3),(513,597,.91,.93),
                                     (962,552,.44,.92),(740,863,.67,1.11))]
            return np.maximum(0,1-np.minimum.reduce(reach))
        surface.tint(part, 0xff9e4c, transmission, .88)
    return part


def web(k, path, roots, color='marrow'):
    """Taut sheet between two tendons. Roll each edge into its supporting fibre."""
    inner = np.array([point(*p) for p in path])
    outer = np.array([point(*p) for p in roots])
    across = outer-inner
    along = np.gradient((inner+outer)/2, axis=0)
    normal = np.cross(across, along)
    normal /= np.linalg.norm(normal, axis=1)[:,None]
    mesh = _Builder()
    rings = []
    for a,d,n in zip(inner,across,normal):
        rings.append(mesh.ring([a, a+.42*d-.071*n, a+d, a+.42*d+.047*n]))
    for a,b in zip(rings,rings[1:]):
        mesh.band(a,b,[(ROUND,0)]*4)
    mesh.cap([rings[0]],True)
    mesh.cap([rings[-1]])
    part = k.add(mesh.shape(),finish=color,group='tissue')
    surface.tint(part,0xf69849,lambda v: surface.noise(v, 1.7, 9),.77)
    cord(k,'marrow',roots,[.057+.025*(i%3) for i in range(len(roots))],7)


def grip(k, path, roots, radii, fingers):
    # A red inner cable in a wrinkled skin, then a short row of hard
    # scutes folded over its tension side. Tips taper into the clamped part.
    cord(k,'rind',path,radii,10)
    web(k,path,roots)
    rng = k.random(str(path[0]))
    ridge = [(x,y,z+r*.74) for (x,y,z),r in zip(path,radii)]
    cord(k,'skin',ridge,[r*.42 for r in radii])
    # Stagger the insertion points. The bleached, narrow crest runs out into
    # softer amber before the tip turns down against the jaw.
    for i in fingers:
        u,v,w = roots[i]
        t = rng.uniform(-.26,.28)
        x,y,z = np.array(path[i])*(1-abs(t))+np.array(path[i+(-1 if t<0 else 1)])*abs(t)
        h = radii[i]
        scale = rng.uniform(.72,1.19)
        hook = [(x+.13*(x-u),y+.13*(y-v),z-h*.27),
                (x+.14*(x-u),y+.14*(y-v),z+h*.89),
                (x+.17*(u-x),y+.17*(v-y),z+h*1.14),
                (x+.58*(u-x),y+.58*(v-y),z*.49+w*.51+.122),
                (u,v,w)]
        cord(k,'amber',hook,[r*scale for r in (.105,.166,.14,.088,.024)],9)
        cord(k,'horn',[(a,b,c+t*scale) for (a,b,c),t in zip(hook[1:],[.132,.106,.062,0])],
             [r*scale for r in (.058,.059,.044,.017)],7)
        # Bulged roots, a fine split tendon and a bead of oil in the crease.
        joint = [(x,y,z-h*.51),(x,y,z+h*.47),(x,y,z+h*.92),(x,y,z+h*1.11)]
        cord(k,'skin',joint,[h*.51,h*1.09,h*.85,h*.21],10)
        toward = np.array(roots[i-1])*.63+np.array(roots[i])*.37
        seam = np.array(hook[2])*.63+toward*.37
        seam[2] += .046
        cord(k,'skin',[hook[2],seam,toward],[.094,.059,.027],7)
        cord(k,'vein',[hook[1],(x,y,z+h*1.15),seam],[.019,.044,.014],6)


def mill(k):
    # Drawn from the wall take-off into the feed bulb. The left arm of the
    # yoke spreads onto the lamp bracket, clear of the two tie-bar pivots.
    grip(k,[(660,223,.03),(660,234,.54),(657,244,1.12),(661,253,1.64),
            (667,262,1.89),(668,273,1.92),(667,280,1.94)],
           [(689,226,.11),(692,235,.41),(694,244,.75),(695,256,1.05),
            (695,267,.91),(690,284,.86),(684,297,.82)],
           [.27,.38,.43,.42,.33,.23,.17],[1,2,3,4,5])
    grip(k,[(660,242,1.12),(639,241,1.39),(616,245,1.77),(597,253,2.24),
            (586,261,2.76),(583,279,2.79),(588,287,2.81)],
           [(655,229,.29),(626,225,.12),(601,228,.16),(580,228,.29),
            (566,240,.21),(560,258,.612),(554,274,1.72)],
           [.26,.29,.26,.23,.21,.17,.12],[1,2,3])
    cord(k,'horn',[(592,287,2.79),(595,280,2.88),(592,269,2.89),
                    (587,261,2.85),(577,261,2.8)],[.066,.118,.10,.079,.06])
    # The work light shines through the thin, stretched folds at the shade.
    for x,z in [(565,2.84),(583,2.89),(591,2.86)]:
        cord(k,'honey',[(x,286,z-.21),(x-1,285,z-.03),(x-2,282,z+.051)],
             [.033,.057,.024],7)
        cord(k,'marrow',[(x-3,282,z+.056),(x-4,288,z),(x-2,292,z-.105),
                         (x,289,z-.19)],[.064,.053,.036,.055])
    # Stretched against the other bearing, beside the original's bright jaw.
    grip(k,[(505,261,.61),(505,273,1.16),(503,286,1.08),(504,299,1.03),
            (507,310,1.11),(508,323,1.19)],
           [(525,255,.41),(532,269,.74),(541,283,.90),(535,296,.81),
            (524,301,.83),(514,314,.95)],
           [.09,.17,.245,.21,.17,.092],[1,2,3])
    cord(k,'marrow',[(505,264,.898),(514,253,.67),(544,246,.48),
                     (561,243,.81),(585,249,1.78),(605,249,1.93)],
         [.106,.175,.21,.19,.109,.13])
    # The return is laced through the bed between the forks. Split the load
    # under the front bolster without entering either keyway or the release.
    grip(k,[(646,379,-.08),(639,378,.37),(624,379,.53),(612,378,.70),
            (600,373,.92),(597,354,1.01),(598,335,1.04),(606,322,1.17)],
           [(669,376,.18),(659,377,.26),(650,377,.62),(637,376,.75),
            (623,374,.91),(612,363,1.10),(607,347,.95),(612,328,1.11)],
           [.15,.18,.204,.183,.194,.162,.126,.086],[2,3,4,5])
    cord(k,'amber',[(610,378,.68),(591,379,.45),(570,378,.48),(550,379,.69),
                     (536,377,.43),(532,374,.12)],[.14,.11,.08,.096,.07,.111])
    cord(k,'rind',[(691,269,1.07),(695,288,.89),(696,309,.77),(695,337,.62),
                   (697,358,.22),(697,368,-.07)],[.17,.23,.13,.087,.14,.12])


def shear(k):
    # As stock is pushed into the blade the outer shell hardens over the
    # bearing rails. The soft web underneath pulls only on the two strips.
    grip(k,[(644,589,-.04),(648,596,.32),(652,604,.80),(656,619,1.10),
            (657,634,1.11),(655,649,1.04),(651,658,.83),(646,660,.48),(641,659,.16)],
           [(610,589,.14),(616,596,.26),(620,606,.69),(627,617,.91),
            (633,632,.97),(629,647,.9),(624,657,.81),(620,657,.56),(615,658,.29)],
           [.19,.32,.40,.36,.33,.3,.26,.18,.093],[2,3,5,6])
    grip(k,[(646,658,.70),(620,657,.87),(596,657,.95),(578,654,.96),
            (561,647,.99),(547,633,1.03),(541,613,.65)],
           [(641,647,1.05),(620,638,.94),(600,635,.92),(586,623,.94),
            (577,614,.91),(569,605,.68),(557,599,.29)],
           [.17,.21,.19,.16,.17,.133,.107],[2,3,4])
    cord(k,'marrow',[(545,611,.81),(539,615,1.04),(526,621,1.04),(510,627,1.01),
                     (488,626,1.0),(469,627,.89)],[.095,.121,.09,.078,.06,.044])
    cord(k,'amber',[(543,612,.81),(538,604,.96),(529,598,.94),(514,593,.93),
                    (495,595,.78)],[.13,.14,.094,.082,.061])
    # Oblique light inside the west lip of the drop.
    k.plate(rect(.106,1.26,0),.146,at=point(408,706,-.25),
            finish='ice',group='lining')


def store(k):
    # The upper row was stripped for patterns. The partly cast pinion
    # is still on the spindle. The mandrels below are bound by length.
    grip(k,[(916,371,-.04),(920,364,.35),(927,357,.63),(941,355,.85),
            (956,353,.96),(975,354,.83),(991,354,.78),(1006,358,.65)],
           [(915,398,.22),(917,389,.52),(919,379,.75),(931,372,.72),
            (951,369,.73),(969,372,.72),(982,379,.79),(1005,375,.74)],
           [.145,.185,.236,.234,.18,.185,.146,.094],[2,3,5,6])
    grip(k,[(1094,363,.16),(1085,358,.58),(1067,355,.74),(1049,355,.78),
            (1030,358,.73),(1015,357,.68),(999,357,.71)],
           [(1091,398,.55),(1089,381,.77),(1078,375,.83),(1060,373,.78),
            (1039,372,.74),(1022,369,.69),(1008,371,.69)],
           [.17,.26,.235,.21,.186,.17,.12],[1,2,3])
    grip(k,[(919,378,.68),(916,405,.72),(917,428,.68),(921,452,.71),
            (918,472,.77),(920,492,.84),(923,520,.76),(935,539,.53),(959,546,-.09)],
           [(929,373,.76),(934,409,.64),(950,425,.73),(943,446,.77),
            (942,469,.87),(937,489,.83),(937,509,.76),(954,530,.77),(976,541,.27)],
           [.179,.133,.15,.23,.31,.24,.21,.18,.165],[2,3,5,6])
    grip(k,[(960,544,.06),(972,545,.57),(983,538,.79),(990,522,.81),
            (992,502,.84),(991,487,.79),(994,463,.65),(993,431,.55)],
           [(938,541,.55),(950,534,.77),(968,526,.85),(973,513,.79),
            (964,500,.87),(973,483,.86),(980,459,.71),(985,438,.69)],
           [.14,.18,.239,.21,.18,.17,.13,.092],[2,3,4])
    cord(k,'horn',[(923,457,.77),(946,465,.93),(965,473,1.01),(983,484,.91),
                   (988,495,.79)],[.09,.088,.09,.078,.08])
    # A loop drawn down over the top of the poured gear. The remaining
    # teeth are exposed on the tram side of the pin.
    cord(k,'skin',[(988,356,.74),(984,371,.81),(978,381,.84),(972,389,.76)],
         [.107,.094,.072,.052])
    cord(k,'vein',[(987,359,.79),(985,370,.867),(978,381,.899),(972,389,.77)],
         [.032,.038,.03,.021])
    # A narrow lipped inspection light under the return.
    k.plate(rect(1.34,.14,.02),.185,at=point(962,550,.34),finish='dark')
    k.plate(rect(1.14,.088,.02),.103,at=point(962,552,.398),finish='warm')


def latch(k):
    # The lock takes the copy by its outside shoulders. Pins, tongue and
    # brass key remain entirely exposed, as does the moving leaf pocket.
    grip(k,[(1282,645,-.04),(1284,642,.72),(1285,639,1.72),(1287,640,2.46),
            (1292,636,2.85),(1306,630,2.96),(1324,628,2.92),(1341,630,2.85)],
           [(1283,668,.57),(1288,671,1.03),(1291,661,1.58),(1291,654,2.37),
            (1297,649,2.86),(1312,641,2.95),(1325,635,2.94),(1343,637,2.89)],
           [.183,.27,.25,.25,.205,.191,.144,.125],[2,3,4,5])
    grip(k,[(1333,630,2.84),(1351,629,2.93),(1364,635,2.99),(1367,650,2.91),
            (1368,667,2.88),(1365,681,2.79),(1362,699,2.76),(1354,700,2.25)],
           [(1345,630,2.84),(1359,632,2.43),(1366,645,1.95),(1368,663,1.78),
            (1367,678,1.99),(1365,692,2.37),(1351,701,2.36),(1342,699,1.67)],
           [.127,.224,.269,.255,.233,.21,.18,.136],[2,3,4,5])
    for y in (643,656,670):
        cord(k,'horn',[(1367,y+6,2.74),(1366,y,3.02),(1360,y-3,3.10),
                       (1355,y-7,2.93)],[.115,.137,.077,.034])


def build(k):
    mill(k)
    shear(k)
    store(k)
    latch(k)
