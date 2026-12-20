"""Cold storage, the open cable return and its live distribution bank."""

from kit.shapes import outline, rect


def build(kit):
    # Plan bounds in deck units, elevations and edge cuts in metres.
    def slab(finish, left, right, north, south, bottom, top, cut=0):
        a, b = (right - left) / 64, (south - north) / 64
        shape = rect(2*a, 2*b, 0)
        if cut:
            shape = outline([(-a+cut, -b), (a-cut, -b), (a, -b+cut),
                             (a, b-cut), (a-cut, b), (-a+cut, b),
                             (-a, b-cut), (-a, -b+cut)], 0)
        kit.plate(shape, top-bottom, edge=min(.025, a*.32, b*.32, (top-bottom)*.24) if cut else 0,
                  at=((left+right)/64, -(north+south)/64, bottom), finish=finish)

    def line(finish, radius, *points):
        kit.pipe([(x/32, -y/32, z) for x, y, z in points], radius,
                 ends=(None, None), n=8, finish=finish)

    # The deck reveals the upper 48 cm. Return the liner into its underside.
    slab('night', 220, 334, 518, 656, -2.52, -2.35)
    for left, right in ((222, 228), (326, 332)):
        slab('pad', left, right, 522, 652, -2.42, -.39)
    for north, south in ((520, 526), (648, 654)):
        slab('rubber', 225, 329, north, south, -2.39, -.31)
        slab('dark', 231, 323, north+1, south-1, -.37, .055)
    # Inset trim on the walking side. The two deep webs are visible all
    # the way down to the cable cradles, clear of the actual line of fire.
    kit.finishes['sleeve'] = ('paint', 0xD17B3F, 0xEFAD72)
    kit.finishes['recess'] = ('paint', 0x587787, 0x86A2AE)
    kit.finishes['slotLight'] = ('glow', 0x97C8DE)
    for x, side in ((228,-1),(326,1)):
        c = x+side*6
        slab('iron', c-6, c+6, 525, 649, -.22, .042, .09)
        slab('cold', c-2, c+2, 528, 646, -.45, .061)
        for y in (542,632):
            slab('dark', c-5, c+5, y-6, y+6, -.09, .083, .05)
        for y in (539, 581, 623):
            slab('slate', x-3, x+3, y-3, y+3, -2.38, -.43)
        slab('slotLight', x-1, x+1, 562, 600, -.61, -.49)

    # Two looms fan out from compression glands. Leave a dark shaft
    # between them, with a second tier of returns far below the saddles.
    for x in (267, 281, 295):
        line('dark', .167, (x,522,-2.05), (x,652,-2.05))
    for x in (236,313):
        slab('rubber',x,x+5,526,648,-2.43,-1.56)
        for y in (532,578,628):
            slab('hull',x-3,x+8,y,y+8,-2.42,-1.49)
    for y in (529,636):
        slab('dark',226,329,y,y+9,-1.80,-1.51)
    for centre, sign, jacket in ((249,-1,'sleeve'), (305,1,'bus')):
        for y in (524,650):
            slab('iron', centre-16, centre+16, y-5, y+5, -1.32, -.54, .09)
            slab('pad', centre-14, centre+14, y-6, y+6, -1.23, -.62)
        for i, finish in enumerate(('rubber',jacket,'recess')):
            x = centre + (i-1)*9
            line(finish, .135, (x,527,-.88), (x,542,-.85),
                 (x-sign*4,561,-.96), (x-sign*4,583,-1.18),
                 (x+sign*2,612,-.94), (x,633,-.82), (x,647,-.88))
        for y, dx, z in ((561,-4*sign,-.96),(612,2*sign,-.94)):
            x = centre+dx
            slab('iron', min(x-14,centre+sign*23), max(x+14,centre+sign*23),
                 y-4,y+4,z-.24,z-.09)
            slab('steel', x-14,x+14,y-2,y+2,z+.07,z+.16)
            for u in (x-14,x+11):
                slab('dark',u,u+3,y-2.5,y+2.5,z-.15,z+.12)

    def rack(x, y, right, end, heights, pulls, live=False):
        stop = 500 if live else end
        slab('pad',x,right,y,end,-.15,.035,.09)
        slab('hull',x+1,right-1,y+21,stop-2,-.08,.29,.12)
        slab('night',x+5,right-5,y+23,stop-5,.24,.315)
        # North intake sinks into the kick plate under the blade guides.
        slab('dark',x+3,right-3,y+2,y+26,-.04,.135,.06)
        slab('pad',x+7,right-7,y+5,y+22,.10,.15)
        for j in range(12):
            u = x+8+j*(right-x-18)/12
            slab('iron',u,u+3,y+4,y+23,.12,.19)
        for u in (x,right-7):
            slab('iron',u,u+7,y+22,stop-1,.12,.61,.07)
            slab('cold',u+1,u+6,y+29,stop-14,.56,.65)
        # Paired feeds dive through boots at both ends of the side tray.
        for u, finish in ((x+11,'sleeve'),(x+18,'bus' if live else 'rubber')):
            line(finish,.094,(u,y+20,.09),(u,y+25,.43),(u,y+34,.52),
                 (u,stop-19,.52),(u,stop-11,.41),(u,stop-8,.19))
        for v in (y+25,stop-16):
            slab('dark',x+5,x+23,v-4,v+4,.22,.57,.055)
        slab('steel',x+5,x+24,y+43,y+47,.46,.64)
        pitch = (stop-y-35)/len(heights)
        for i, (h, pull) in enumerate(zip(heights,pulls)):
            n = y+25+i*pitch
            s = n+pitch-1.5
            a, b = x+23, right-8
            if h < 0:
                # The lowest bank has lost power. Two black mesh covers
                # seal its slots, one raised just clear of the return.
                slab('dark',a,b,n,s,.28,.66,.095)
                slab('pad',a+3,b-3,n+2,s-2,.6,.683)
                for u in range(a+7,b-4,9):
                    slab('dark',u-1,u+1,n+1,s-1,.64,.706)
                for v in range(int(n)+6,int(s)-2,7):
                    slab('hull',a+1,b-1,v,v+2,.65,.716)
                for u in (a+1,b-6):
                    slab('iron',u,u+5,n+6,s-6,.61,.739)
                slab('sleeve',a+20,b-20,s-7,s-3,.65,.76)
                continue
            if not h:
                for u in (a+2,b-6):
                    slab('steel',u,u+4,n,s,.29,.41)
                for u in range(a+14,b-10,10):
                    slab('brass',u,u+5,n,n+6,.28,.39)
                continue
            # A raised blade exposes its black slide and brass contacts.
            slab('dark',a,b,n,s,.27,h-.055)
            slab('recess' if i%2 else 'slate',a+1,b-1,n+.6,s-.6,h-.10,h)
            slab('pad',a+13,b-14,n+2,s-2,h-.04,h+.018)
            for u in range(a+16,b-16,7):
                slab('iron',u,u+3.5,n+1,s-1,h-.02,h+.043)
            slab('live' if live and i!=2 else 'rubber',a+3,a+10,n+3,s-3,h-.03,h+.032)
            v = (n+s)/2
            slab('brass',b-11,b-4,v-3,v+3,h-.04,h+.06)
            tip = b-24 if pull else b-17
            line('sleeve' if pull else 'cold',.062,(b-7,v,h+.02),
                 (b-9,v,h+.09),(tip,v,h+(.135 if pull else .085)))
        slab('iron',x+5,right-5,stop-10,stop-2,.21,.56,.07)
        slab('pad',x+10,right-10,stop-4,stop-1,.065,.36)
        for z in (.12,.23):
            slab('slate',x+12,right-12,stop-2,stop,z,z+.055)
        if live:
            # One blade has been run out on its guides. The service tray
            # carries recessed spools and the keyed sockets above the well.
            for u in (249,305):
                slab('dark',u-14,u+14,496,524,-.67,.24,.09)
                slab('steel',u-12,u-7,475,525,.18,.7)
                slab('iron',u+7,u+12,475,525,.18,.62)
            slab('slate',235,319,475,524,.52,.73,.11)
            slab('pad',239,315,478,519,.67,.769)
            for u,mat in ((252,'sleeve'),(277,'brass'),(302,'bus')):
                for radius,z,top,m in ((.33,.725,.849,'iron'),(.273,.81,.903,mat),
                                       (.211,.87,.926,'pad'),(.115,.895,.959,'steel')):
                    kit.lathe([(0,z),(radius,z),(radius,top),(0,top)],sides=10,r=0,
                              at=(u/32,-498/32,0),finish=m)
                slab('dark',u-6,u+6,511,516,.73,.83)
            line('cold',.064,(260,521,.65),(260,521,.86),(293,521,.86),(293,521,.65))
            for u in (239,311):
                slab('sleeve',u-2,u+3,486,511,.67,.857)
        elif x==228:
            # The isolated feeder returns to the socket beside the mesh.
            for j,mat in enumerate(('sleeve','recess','rubber')):
                a=247+j*6
                line(mat,.078,(a,656,.1),(a,662,.44),(a,675,.81),
                     (258+j*6,684,.93),(273+j*6,684,.92),(274+j*6,672,.16))
            slab('iron',267,295,668,677,.19,.52,.073)
            slab('dark',270,292,669,675,.48,.56)

    rack(228,392,326,526,(.69,.99,.69),(0,1,0),True)
    rack(228,648,326,800,(-1,0,-1),(0,0,0))
    rack(758,730,862,878,(.45,.56,0,.61,.48),(0,1,0,0,1))

    # Set the backplane well behind the rails. Cold light escapes between
    # the fins and under the front lip of each powered cartridge.
    kit.finishes['iceCore'] = ('glow', 0x4BD4B7)
    slab('dark',842,1140,40,90,-.16,.29,.16)
    slab('pad',845,1137,42,69,.21,3.58)
    for left,right,depths in ((842,931,(84,94,88)),(957,1046,(81,0,95)),
                              (1049,1140,(94,89,80))):
        slab('slate',left,right,40,94,3.49,3.9,.18)
        slab('pad',left+10,right-10,47,85,3.83,3.94)
        for j in range(5):
            slab('iron',left+13,right-13,49+7*j,53+7*j,3.91,3.99)
        for post in (left,right-9):
            slab('hull',post,post+9,46,98,.18,3.69,.105)
        a,b = left+10,right-17
        slab('dark',a,b,65,91,.25,1.12,.08)
        slab('rubber',a+3,b-3,87,93,.36,1.01)
        for z in (.42,.61,.8):
            slab('recess',a+2,b-2,90,96,z,z+.085)
        for i,d in enumerate(depths):
            z = 1.14+i*.77
            slab('dark',a-2,b+2,66,95,z,z+.09)
            if not d:
                for u in (a+6,b-11):
                    slab('steel',u,u+4,65,91,z+.06,z+.146)
                for u in range(a+16,b-10,7):
                    slab('bond',u,u+3,66,73,z+.09,z+.28)
                for u in (a+4,b-8):
                    slab('brass',u,u+4,67,76,z+.05,z+.36)
                continue
            powered = d>=88
            slab('slate',a,b,67,d,z+.06,z+.66,.065)
            slab('iceCore' if powered else 'pad',a+3,b-3,d-3,d+1,z+.16,z+.56)
            if powered:
                slab('lead',a+1,b-1,d-1,d+2,z+.54,z+.62)
                slab('dark',a+1,b-1,d-2,d+1.5,z+.091,z+.18)
            for u in range(a+7,b-13,9):
                slab('dark',u,u+3,d-1,d+3,z+.13,z+.59)
            if powered:
                slab('live',a+4,b-15,d,d+2,z+.19,z+.27)
            slab('rubber',b-12,b-3,d-1,d+2.5,z+.11,z+.59)
            line('steel',.055,(b-9,d-2,z+.23),(b-9,d+4,z+.23),
                 (b-9,d+4,z+.52),(b-9,d-2,z+.52))
        # Jumper pair through the cable comb on the return side.
        for j,mat in enumerate(('bus','sleeve')):
            u=left+9+j*5
            line(mat,.061,(u,77,1.19),(u,94,1.22),(u,95,1.64),
                 (u+10,96,1.98),(u+10,95,2.38),(u+10,78,2.43))
        for u,finish in ((right-15,'bus'),(right-11,'rubber')):
            line(finish,.061,(u,66,.46),(u,85,.64),(u,92,1.23),
                 (u,92,3.18),(u,83,3.56))
        for z in (1.14,2.68):
            slab('steel',b-1,right-7,88,95,z-.03,z+.11)

    # Feed socket faces south. The supply rises in the gap between cabinets.
    slab('enamel', 934, 954, 78, 91, .16, 3.38, .1)
    line('bus', .135, (944, 92, .38), (944, 92, 3.71), (972, 92, 3.71))
    for radius, start, depth, finish in ((.35, 81, 12, 'iron'),
                                          (.27, 90, 4, 'pad'),
                                          (.19, 92, 3, 'live')):
        kit.lathe([(0, 0), (radius, 0), (radius, depth/32), (0, depth/32)],
                  sides=12, at=(944/32, -start/32, .38),
                  turn=(90, 0, 0), finish=finish)
