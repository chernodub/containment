"""Cut through the drive cooling plant and its return behind the gallery."""


def build(k):
    k.finishes.update({
        'service_cast': ('paint', 0x203441, 0x2C414B),
        'service_jacket': ('paint', 0x194044, 0x295054),
        'service_tube': ('metal', 0x40525B, 0x506169),
        'service_web': ('soft', 0x101C27, 0x182833),
    })

    # Plan coordinates follow RIM. Heights and pipe radii are metres.
    def casting(plan, top, finish='service_cast', bottom=-2.66):
        k.plate([(x/32, -y/32) for x, y in reversed(plan)], top-bottom,
                at=(0, 0, bottom), r=0, edge=.045, finish=finish, wear=.08)

    def trunk(plan, z, radius, finish='service_tube'):
        k.pipe([(x/32, -y/32, z) for x, y in plan], radius=radius,
               bend=radius*1.65, n=12, ends=(None, None), finish=finish, wear=.06)

    # A continuous outer bulkhead folds around two deep wells. The short
    # western leg ends at the shoulder shared with the drive housing.
    casting([(620,-58),(808,-246),(1368,-246),(1368,-173),(836,-173),
             (678,-15),(678,230),(655,230),(620,196)], .36)
    casting([(1286,-210),(1386,-210),(1386,296),(1516,426),(1516,711),
             (1386,841),(1386,1178),(1298,1178),(1298,806),(1440,664),
             (1440,454),(1286,300)], .12)
    casting([(633,145),(734,145),(734,224),(666,224),(633,192)], -.18, 'service_web')
    casting([(646,158),(718,158),(718,211),(646,211)], .08, 'service_jacket', -.31)

    # Removable covers over the elbow and the longer straight run.
    # Each lid sinks into a dark compression seal seated in the casting.
    def cover(north, south):
        def outline(inset):
            w, e = 627 + inset, 671 - inset
            a, b = north + inset, south - inset
            return [(w+7,a),(e,a),(e,b-7),(e-7,b),(w,b),(w,a+7)]

        casting(outline(0), .44, 'service_web', .30)
        casting(outline(3), .54, 'service_cast', .38)

    cover(-27, 38)
    cover(57, 169)

    # Behind the drive cut, a horseshoe return enters the compressor
    # beneath its two shoulders. Leave the centre well below the cut.
    casting([(444,5),(628,5),(628,68),(580,68),(549,42),(444,42)], -.33)
    casting([(448,174),(546,174),(578,194),(578,213),(441,213)], -.66)
    trunk([(468,30),(567,30),(567,130),(526,171),(526,188)], -1.32, .48)
    trunk([(460,31),(507,31),(507,111),(436,111)], -1.57, .33, 'service_jacket')

    # Two bent headers disappear into the diagonal cheek on either side
    # of the drive. The hatch has an uninterrupted dark well behind it.
    casting([(796,-184),(917,-184),(917,-80),(848,-11),(763,-96)], .62)
    casting([(806,-165),(899,-165),(899,-91),(848,-40),(785,-103)],
            .79, 'service_jacket', .49)
    # Deep end cheek closes the rack against the diagonal wall.
    casting([(748,124),(773,124),(801,153),(799,170),(769,170),(748,152)], .38)
    trunk([(753,179),(712,179),(712,23),(835,-100)], -.46, .38)
    # Tie the first straight after the bend back into the bulkhead.
    # The arm ends inside the sleeve, short of the exposed pipe.
    casting([(674,59),(698,59),(698,69),(674,69)], -.28, 'service_cast', -.64)
    trunk([(712,54),(712,74)], -.46, .52, 'service_web')
    trunk([(712,57),(712,71)], -.46, .57, 'service_cast')
    trunk([(805,98),(805,64),(886,-17),(886,-111)], -.75, .28, 'service_jacket')
    casting([(1100,-201),(1250,-201),(1250,95),(1216,129),(1162,129),
             (1162,-41),(1100,-41)], .48)
    casting([(1177,-117),(1234,-117),(1234,79),(1210,103),(1177,103)],
            .69, 'service_jacket', .36)
    trunk([(902,-135),(1132,-135)], -.37, .44, 'service_jacket')
    trunk([(902,-77),(1040,-77),(1040,-10)], -.76, .33)

    # A low transverse saddle separates the drive pumps from the lock.
    # Return lines bend out around the blind end of the diagnostic bay.
    casting([(1114,307),(1320,307),(1320,390),(1201,390),(1114,348)], -.29)
    casting([(1186,320),(1292,320),(1292,374),(1216,374),(1186,359)],
            -.08, 'service_jacket', -.42)
    trunk([(1204,86),(1204,221),(1162,263),(1162,332)], -.83, .46)
    trunk([(1260,329),(1260,423),(1418,423),(1418,713),(1256,713),
           (1256,844)], -.91, .49, 'service_jacket')
    trunk([(1154,400),(1221,400),(1221,344)], -1.32, .27)
    # Back the gallery walls below their skirt without occupying the
    # passage or the travelling leaves at the near end.
    casting([(1188,459),(1406,459),(1406,671),(1188,671)], -.41, 'service_web')
    casting([(1198,448),(1398,448),(1398,481),(1198,481)], .23)
    casting([(1196,647),(1396,647),(1396,681),(1196,681)], -.17)

    # Aft collector and twin elbows returning into the keel wall.
    casting([(1101,808),(1140,769),(1317,769),(1317,902),(1151,902),
             (1101,863)], -.34)
    casting([(1160,788),(1282,788),(1282,876),(1194,876),(1160,842)],
            -.12, 'service_jacket', -.47)
    casting([(1164,1052),(1329,1052),(1329,1178),(1188,1178),(1164,1154)], .04)
    trunk([(1201,873),(1201,966),(1154,966)], -1.04, .36)
    trunk([(1261,877),(1261,1086)], -.68, .51, 'service_jacket')
    trunk([(1156,1017),(1206,1017),(1206,1085)], -.63, .31)

    # Outboard descent beside the thrust bearing and the compressor
    # return. The hose crosses under a pair of clamshell couplings.
    def pad(x,y,w,d,z,finish,bottom):
        casting([(x-w,y-d),(x+w,y-d),(x+w,y+d),(x-w,y+d)],z,finish,bottom)
    for y in (143,213):
        pad(1204,y,31,9,-.643,'service_cast',-2.59)
        trunk([(1204,y-8),(1204,y+8)],-.83,.535,'service_web')
        trunk([(1204,y-5),(1204,y+5)],-.83,.58,'iron')
    trunk([(1176,120),(1176,206),(1145,237),(1145,345)],-1.19,.13,'brass')
    pad(1184,299,46,16,-.21,'service_cast',-2.6)
    pad(1184,296,39,9,-.13,'service_web',-.29)
    for j in range(6):
        pad(1157+11*j,296,3,8,-.052,'service_tube',-.18)
    pad(1239,352,39,20,.022,'service_web',-.23)
    for y in (344,360):
        trunk([(1207,y),(1270,y)],-.016,.115,'service_tube')
    for x in (1212,1247,1265):
        pad(x,352,3,15,.171,'service_cast',-.071)

    # The long aft return steps down towards the lift. The two cartridges
    # are drawn out on split rails, with a clamped flexible tail below.
    for y in (927,1028):
        pad(1261,y,31,11,-.5,'service_cast',-2.56)
        trunk([(1261,y-9),(1261,y+9)],-.68,.566,'service_web')
        trunk([(1261,y-5),(1261,y+5)],-.68,.607,'service_tube')
    for x in (1198,1247):
        pad(x,826,18,30,-.017,'service_web',-.29)
        for side in (-1,1):
            pad(x+14*side,826,2.1,26,.095,'service_tube',-.064)
        pad(x,826,10,25,.07,'service_jacket',-.097)
        for j in range(5):
            pad(x,812+j*7,8,1.8,.128,'service_cast',.026)
