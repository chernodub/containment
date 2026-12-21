"""West leaf, screw actuator and field receiver. Horizontal dimensions in plan units."""

from math import atan, cos, degrees, sin, tau

from kit.shapes import outline, round_bar


def pt(x, y, z):
    return x/32, -y/32, z


def build(k):
    def box(x, y, w, d, z, top, finish, r=0):
        a, b = w/64, d/64
        rim = outline([(-a,-b),(a,-b),(a,b),(-a,b)], r=r/32, steps=2)
        k.plate(rim, top-z, at=pt(x,y,z), finish=finish, wear=.81)

    # The two crowns run uninterrupted to the receiver. Rail head at +19 mm.
    for y in (561,585):
        box(577, y, 554, 10, -.11, .008, 'pad')
        box(577, y, 552, 5, -.06, .013, 'iron')
        box(444, y, 285, 4.65, -.05, .019, 'steel')
        # Short polished lengths either side of the wheel scar. The edges
        # stay dark through the gap so that the highlights break with travel.
        for x,w in ((625,34),(684,21),(798,38),(834,12)):
            box(x, y, w, 2.45, -.048, .019, 'steel')
        for x in (610,664,718,772,826):
            box(x,y+6,10,5,-.05,.014,'dark',1)
            box(x,y+6,6,2.4,-.044,.021,'iron')
    for s in (-1,1):
        for x in (612,829):
            box(x,573+s*24,16,6,-.07,.008,'shell')
            for n in (-4,0,4):
                box(x+n,573+s*24,2.2,4,-.037,.018,'uv')
    with k.prototype('feedthrough'):
        field(k,box,0,0)
    drive(k, box)
    # The nut pivots on the trailing axle. Lift the other axle, 221 units away.
    with k.placed(at=pt(342,573,.3315), turn=(0,-degrees(atan(.16*32/221)),0)):
        with k.placed(at=pt(-342,-573,-.3315)):
            leaf(k, box)
    yoke(k)
    receiver(k, box)


def leaf(k, box):
    # Split the skirt around each wheel. The witness gap is open under the front one.
    box(451, 573, 287, 36, .694, 2.388, 'shell', 4)
    for x, w in ((315,15), (452,180), (588,18)):
        box(x, 573, w, 37, .40, .80, 'dark', 2)
        box(x, 591, w-2, 4, .49, .705, 'iron', 1)
    with k.prototype('shield-roller'):
        k.lathe([(0,-.139),(.28,-.139),(.3152,-.102),(.3152,.107),
                 (.298,.148),(.246,.15),(.216,.084),(0,.084)],
                sides=24, r=.006, finish='steel')
        k.drum(.194,.095,n=20,at=(0,0,.115),finish='dark')
        k.drum(.095,.086,n=8,at=(0,0,.171),finish='brass')
    for x in (342,563):
        k.drum(.109, 1.21, at=pt(x,573,.3315), turn=(90,0,0), n=16, finish='iron')
        box(x, 573, 16, 12, .245, .782, 'iron', 1)
        for y in (561,585):
            k.instance('shield-roller',at=pt(x,y,.3315),turn=(90,0,0))
    # A row of pressed violet cheeks held between transverse steel jaws.
    with k.prototype('shield-cheek'):
        x=0
        box(x, 573, 52, 39, .741, 2.478, 'violet', 4)
        box(x, 573, 40, 31, 2.414, 2.536, 'ceramic', 4)
        box(x, 573, 32, 13, 2.493, 2.59, 'edge', 3)
        box(x, 592, 38, 4, .92, 2.23, 'shell', 2)
        box(x, 594, 34, 3, 1.01, 2.14, 'violet', 1)
        relay(k,box,x,596,1.49)
        for y in (556,591):
            box(x-26, y, 7, 9, .665, 2.52, 'iron', 1)
        box(x-26, 573, 7, 42, 2.426, 2.566, 'steel', 1)
        box(x-26, 595, 6, 4, .72, 1.04, 'steel')
    for i in range(5):
        k.instance('shield-cheek',at=pt(336+53*i,0,0))
    # Flexible twin collectors feed the sliding leaf. A boot covers the
    # driving end and the second insulator lies just inboard of the dog.
    for y,finish in ((573,'dark'),(580,'brass')):
        k.drum(.066,6.21,n=10,at=pt(424,y,2.647),turn=(0,90,0),finish=finish)
    for x in (328,401,475,515):
        box(x,576,10,19,2.503,2.76,'iron',1)
        box(x,576,6,16,2.727,2.797,'ceramic',1)
    box(350,576,36,22,2.546,2.814,'shell',3)
    box(350,576,29,16,2.752,2.855,'violet',2)
    for x in (342,351,360):
        box(x,576,3,12,2.746,2.887,'dark')
    # The leading seal meets the face of the receiver after a 240-unit throw.
    box(584, 573, 23, 45, .622, 2.53, 'hull', 3)
    box(596, 573, 8, 41, .32, 2.48, 'rubber', 1)
    box(583, 573, 15, 41, 2.454, 2.602, 'satin', 3)
    box(584, 595, 14, 6, .77, 2.39, 'iron', 1)
    k.instance('feedthrough',at=pt(585,598,0))
    indicator(k,box,583,573,2.602)
    # At rest the dog passes below the crosshead. Its east face now bears on it.
    box(524.4, 589, 20, 17, 2.258, 2.885, 'ochre', 1)
    box(522, 597, 11, 4, 2.375, 2.79, 'brass', 1)
    box(524.4, 586, 35, 18, 2.26, 2.53, 'iron', 2)


def yoke(k):
    # A transverse picking beam with equalising feet, aligned to the truck.
    # Small pivots let both polished soles sit flat on the raised forks.
    with k.placed(at=pt(490,656,0), turn=36.86989765):
        def casting(x,y,w,d,z,h,color):
            k.plate(outline([(-w,-d),(w,-d),(w,d),(-w,d)],r=.033,steps=2),
                    h,at=(x/32,y/32,z),finish=color,wear=1)
        for y in (-20,20):
            casting(57,y,.258,.25,1.18,.096,'alloy')
            casting(57,y,.245,.224,1.25,.182,'ochre')
            casting(60,y,.159,.178,1.361,.479,'iron')
            # Bright flats on either side of the loaded shoe, ending at
            # the footprint. A split in the orange facing exposes the jaw.
            casting(50,y,.086,.164,1.19,.058,'dark')
            casting(51,y,.054,.148,1.205,.069,'alloy')
            casting(52,y,.086,.211,1.273,.105,'steel')
            casting(53,y,.043,.168,1.337,.103,'alloy')
            for offset in (-4,4):
                casting(55,y+offset,.024,.021,1.392,.067,'dark')
            k.drum(.104,.557,at=(60/32,y/32,1.473),turn=(90,0,0),n=14,finish='steel')
            k.drum(.065,.604,at=(60/32,y/32,1.473),turn=(90,0,0),n=8,finish='brass')
        casting(64,0,.25,.944,1.731,.34,'shell')
        casting(64,0,.19,.903,2.025,.113,'steel')
        for y in (-20,20):
            casting(62,y,.232,.153,2.097,.098,'ochre')
        # The clamp teeth pushed a flake off the top of the picking beam.
        for y in (-10,7):
            casting(61,y,.038,.119,2.091,.058,'dark')
            casting(62,y,.028,.084,2.111,.05,'alloy')
    # A tapered gusset runs from the leaf to the outer end of the beam.
    k.plate([(518/32,-588/32),(563/32,-588/32),(563/32,-631/32),
             (551/32,-641/32),(527/32,-608/32)], .34, r=.08,
            at=(0,0,1.761), finish='violet', wear=.92)


def drive(k, box):
    # All fixed bearings are north of the slide. Shaft axis y=523.
    box(421, 505, 354, 50, -.16, .153, 'hull', 4)
    box(425, 499, 343, 24, .12, .69, 'ash', 3)
    box(431, 490, 336, 13, .57, .724, 'iron', 2)
    for x in (303,596):
        box(x, 523, 8, 43, .14, 1.73, 'iron', 2)
        box(x, 523, 8, 25, 1.624, 1.79, 'steel', 1)
    k.drum(.133,9.37,at=pt(449,523,1.315),turn=(0,90,0),n=16,finish='dark')
    # One continuous raised helical flight. Its 26 turns end inside the bearings.
    thread=[pt(305+289*i/260,523+4.48*cos(tau*i/10),1.315+.14*sin(tau*i/10))
            for i in range(261)]
    k.sweep(round_bar(.049,n=5),thread,up=(1,0,0),finish='steel')
    for x,w,r,c in ((265,61,.472,'hull'),(246,26,.512,'shell'),
                    (273,9,.505,'iron'),(292,14,.317,'brass')):
        k.drum(r,w/32,at=pt(x,523,1.315),turn=(0,90,0),n=16,finish=c)
    box(263,523,52,30,-.24,1.01,'dark',4)
    box(342,523,18,20,.963,1.69,'ochre',2)
    box(342,536,13,22,.243,1.528,'iron',1)
    k.drum(.118,.83,at=pt(342,550,.3315),turn=(90,0,0),n=16,finish='steel')
    box(342,524,11,16,1.657,1.756,'steel',2)
    # The backplate separates the moving nut from the return on the clean side.
    box(424,494,352,25,-.2,.43,'ash',2)

    # Fixed cantilever, rooted to the west of the moving leaf. The back edge
    # stays south of the screw so a body along the north lip remains visible.
    box(279,568,43,47,-.22,3.257,'hull',5)
    box(278,568,37,41,3.172,3.366,'slate',4)
    box(405,563,275,14,2.966,3.204,'iron',2)
    box(408,563,269,10,3.143,3.267,'slate',2)
    box(540,575,20,51,3.153,3.462,'iron',2)
    box(540,574,13,42,3.406,3.541,'slate',2)
    box(542,589,20,21,2.91,3.34,'satin',1)
    box(545,598,13,10,3.184,3.521,'steel',1)
    box(534.8,598.5,5,6,2.93,3.135,'alloy')
    # Dragged keeper and the exposed silver under the displaced dog.
    box(540,575,8,36,3.519,3.565,'dark',1)
    for y in (558,581):
        box(540,y+3,4,12,3.55,3.582,'alloy',1)
        k.drum(.134,.054,at=pt(540,y,3.578),n=10,finish='brass')
    for y in (558,581):
        k.drum(.1,.088,at=pt(540,y,3.616),n=8,finish='steel')


def field(k, box, x, y):
    # Ribbed porcelain feedthrough and one recessed, steady source on each cheek.
    box(x,y,12,6,.83,2.416,'dark',1)
    for z in (.87,2.162):
        k.drum(.126,.345,n=16,at=pt(x,y+2,z+.111),finish='ceramic')
        for i in range(3):
            k.drum(.17,.042,n=16,at=pt(x,y+2,z+.09*i),finish='porcelain')
    box(x,y+3,9,7,1.043,2.145,'uv',2)
    box(x,y+6,4,4,1.108,2.101,'field',1)
    for z in (1.065,2.111):
        k.drum(.153,.074,n=16,at=pt(x,y+2,z),finish='steel')


def receiver(k, box):
    k.plate([pt(x,y,0)[:2] for x,y in [(842,496),(928,453),(1070,452),(1070,620),
             (1028,617),(998,602),(842,602)]],.93,at=(0,0,-.42),finish='hull')
    box(944,523,182,64,.314,.93,'ash',4)
    box(943,529,177,23,.811,1.019,'iron',3)
    box(855,572,26,54,.297,2.66,'shell',3)
    box(847,573,14,44,.273,2.56,'rubber',1)
    box(856,574,17,45,2.54,2.727,'satin',3)
    k.instance('feedthrough',at=pt(853,595,0))
    indicator(k,box,856,574,2.727)
    # The rear bus terminates at the nut guard, clear of the seal.
    for y in (517,531):
        k.drum(.082,4.91,n=10,at=pt(940,y,1.065),turn=(0,90,0),finish='cold')
        for x in (866,931,1014):
            box(x,y,9,11,.88,1.185,'slate',1)
            box(x,y,5,12,1.117,1.24,'steel',1)
    # Receiver cheek sits behind the compressible black landing face.
    for z in (.54,2.24):
        box(842,573,3,33,z,z+.104,'iron',.5)
    for i in range(4):
        x=883+49*i
        h=2.25-i*.17
        box(x,570,46,57,.416,h,'violet',6)
        box(x,572,35,51,.484,h+.09,'ceramic',5)
        box(x,571,27,50,.472,h+.134,'violet',4)
        box(x,573,18,34,h+.073,h+.18,'shell',3)
        if i<3:
            relay(k,box,x,599,h-.64)
        # Compound curves follow the stepped height of the cooling shoes.
        for y,finish in ((570,'cold'),(580,'iron')):
            k.sweep(round_bar(.073,n=9),[pt(x-26,y,h+.451),pt(x-15,y,h+.436),
                    pt(x-9,y,h+.281),pt(x+25,y,h+.281)],bend=.081,
                    up=(0,1,0),finish=finish)
        box(x+3,575,8,19,h+.123,h+.384,'steel',1)
        if i==0 or i==3:
            box(x-11,574,17,26,h+.092,h+.54,'shell',3)
            box(x-11,574,12,21,h+.489,h+.581,'edge',2)
        for end in (-1,1):
            box(x+end*19,571,6,60,.413,h+.192,'iron',1)
            box(x+end*19,572,7,48,h+.163,h+.266,'steel',1)


def relay(k, box, x, y, z):
    # The contact bridge sits beside four ceramic louvres. Each masks
    # a short section of the violet winding in the back of the pocket.
    box(x,y,30,3,z-.43,z+.45,'ash',2)
    box(x-5,y+1,15,3,z-.32,z+.33,'lens',1)
    for dz in (-.216,0,.216):
        box(x-5,y+2.55,11,2.2,z+dz-.076,z+dz+.052,'uv')
        box(x-5,y+3.1,14,2.5,z+dz+.046,z+dz+.123,'iron')
    for h in (-.235,.235):
        box(x+8,y+2,8,5,z+h-.101,z+h+.101,'ceramic',1)
    box(x+8,y+4,4,4,z-.265,z+.265,'brass',1)
    box(x+8,y+5,6,5,z-.089,z+.089,'shell',1)


def indicator(k,box,x,y,z):
    box(x,y,12,33,z-.065,z+.042,'iron',2)
    box(x,y,9,29,z-.026,z+.075,'lens',2)
    for v in (-8,8):
        k.drum(.098,.07,n=12,at=pt(x,y+v,z+.071),finish='uv')
    box(x,y,10,5,z+.02,z+.147,'steel',1)
