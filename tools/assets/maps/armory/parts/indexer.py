"""Last carbine on the moving shoe. The pickup fork is fixed to the plinth."""

from kit.shapes import rect, round_bar, box_tube


def build(kit):
    with kit.placed(at=(452/32, -407/32, 0)):
        _bearing(kit)
        _ratchet(kit)
        _stores(kit)
        _transfer(kit)
        _drive(kit)


def _pads(kit):
    def pad(mat, x, y, z, w, d, h, r=.018, turn=0):
        kit.plate(rect(w, d, r), h, at=(x, y, z), turn=turn, finish=mat,
                  edge=min(.017, h*.24), wear=.72)
    return pad


def _bearing(k):
    b = _pads(k)
    # This foot follows the three rectangles of the collider, including the two steps.
    path = [(x/32, y/32) for x,y in [(-48,-65),(48,-65),(48,-41),(72,-41),
            (72,41),(48,41),(48,65),(-48,65),(-48,41),(-72,41),(-72,-41),(-48,-41)]]
    k.plate(path, .21, r=.083, edge=.04, at=(0,0,-.045), finish='gunmetal')
    k.plate([(x*.978,y*.978) for x,y in path], .093, r=.095, edge=.028,
            at=(0,0,.139), finish='slate', wear=.9)
    for s in (-1,1):
        for t in (-1,1):
            for x,y in ((1.24,1.8),(2.024,1.02)):
                k.drum(.124,.056,n=10,at=(s*x,t*y,.237),finish='rubber')
                k.drum(.078,.06,n=6,at=(s*x,t*y,.269),finish='steel')
    k.lathe([(0,.19),(1.78,.19),(1.78,.35),(1.7,.43),(1.64,.43),
             (1.64,.54),(1.6,.59),(0,.59)], sides=36, finish='hull')
    k.lathe([(1.48,.45),(1.69,.45),(1.69,.53),(1.48,.53)],sides=36,finish='steel')
    k.lathe([(.47,.54),(1.44,.54),(1.44,.653),(.47,.653)],sides=32,finish='dark')
    k.lathe([(0,.49),(.7,.49),(.7,.84),(.55,.95),(.55,1.47),
             (.47,1.58),(0,1.58)],sides=16,finish='slate')
    k.drum(.62,.17,n=16,at=(0,0,1.38),finish='dark')
    k.lathe([(.24,1.55),(.5,1.55),(.5,1.65),(.44,1.73),(.24,1.73)],
            sides=16,finish='pearl')
    k.drum(.275,.16,n=12,at=(0,0,1.601),finish='pad')
    k.drum(.138,.12,n=6,at=(0,0,1.68),finish='steel')
    b('dark',0,0,1.707,.2,.05,.052,turn=23)


def _stores(k):
    b = _pads(k)
    # The longer magazine end and the stepped stock notch are cut into
    # the felt itself. Open clamps show which weapons have been taken.
    socket = [(-.29,-.079),(-.12,-.079),(-.066,-.153),(.108,-.153),
              (.108,-.095),(.364,-.095),(.364,.116),(-.044,.116),
              (-.105,.056),(-.29,.056)]
    for i,angle in enumerate([8,35,62,89,116,143,170]):
        with k.placed(turn=angle):
            h = (1.01,1.08,1.22,1.29,1.21,1.14,1.085)[i]
            b('gunmetal',1.17,0,.552,1.05,.417,h-.55,.037)
            b('steel',1.61,0,.586,.182,.55,h-.353,.035)
            b('armour',1.418,0,h-.178,.901,.584,.27,.078)
            b('rubber',1.42,0,h+.062,.84,.482,.065,.037)
            k.plate(rect(.828,.469,.071),.11,holes=[socket],
                    at=(1.42,0,h+.105),finish='felt',edge=.014,wear=.94)
            for s in (-1,1):
                b('enamel',.956,s*.146,h-.157,.328,.119,.351,.023)
                b('rubber',.948,s*.119,h+.116,.246,.086,.128,.018)
            b('brass',1.803,0,h-.169,.121,.318,.158,.019)
            b('steel',1.874,0,h-.137,.102,.41,.097)
            b('dark',1.605,0,.624,.24,.538,.117,.023)
    # Curved stationary outer race with an open quadrant towards receiving.
    k.lathe([(1.64,.26),(1.86,.26),(1.86,.6),(1.78,.68),(1.69,.68),
             (1.69,.48),(1.64,.48)],sides=25,arc=187,turn=1,finish='slate')
    k.lathe([(1.77,.5),(1.89,.5),(1.89,.57),(1.77,.57)],sides=25,
            arc=181,turn=4,finish='steel')


def _transfer(k):
    b = _pads(k)
    # A deep, empty, open-ended saddle on the west, one stop beyond the live carrier.
    with k.placed(at=(-1.405,-.5,0),turn=-59):
        b('dark',0,0,.19,.91,1.075,.49,.108)
        b('pad',0,0,.626,.78,1.13,.114,.08)
        for s in (-1,1):
            b('enamel',s*.404,0,.51,.221,1.215,.495,.08)
            b('gunmetal',s*.338,-.13,.838,.19,.73,.179,.052)
            b('pad',s*.296,-.18,.97,.193,.609,.133,.05)
            b('steel',s*.407,-.559,.612,.119,.143,.249,.032)
        b('armour',0,.495,.61,.819,.24,.31,.05)
        b('rubber',0,.386,.76,.55,.18,.19)
    for i in range(11):
        with k.placed(turn=189+i*8):
            if i==4:
                # The root is captive, the polished crown has kinked across the pawl.
                b('russet',.75,0,.609,.254,.099,.156)
                b('shoe',.847,-.04,.716,.254,.115,.187,turn=-38)
                b('enamel',.905,-.094,.849,.126,.132,.096,turn=-38)
            else:
                b('steel',.797,0,.602,.311,.076,.155)
    # Torn latch. The captive foot is still pinned and the tongue folds back under a tooth.
    k.sweep(box_tube(.13,.064),[(-.785,-1.59,.48),(-.82,-1.43,1.05),
            (-.66,-1.21,1.31),(-.69,-1.01,1.27),(-.975,-.87,.93),
            (-.725,-.61,.704),(-.568,-.485,.654)], bend=0, finish='ochre')
    k.drum(.132,.237,n=10,at=(-.785,-1.58,.587),turn=(90,0,0),finish='steel')
    k.drum(.076,.093,n=6,at=(-.785,-1.717,.587),turn=(90,0,0),finish='dark')

    # A horizontal trunnion lets the last carrier tip out of its upright slot.
    # Its fork still straddles the barrel end of the lowered shoe.
    with k.placed(at=(.26,-1.305,0),turn=12):
        b('dark',.842,.211,.427,.401,.713,.426,.068)
        for side in (-1,1):
            b('pearl',.844,side*.312,.62,.342,.131,.404,.048)
        k.drum(.134,.847,n=12,at=(.842,0,.871),turn=(90,0,0),finish='steel')
        k.drum(.167,.11,n=12,at=(.842,-.388,.871),turn=(90,0,0),finish='gunmetal')
        k.drum(.087,.087,n=6,at=(.842,-.456,.871),turn=(90,0,0),finish='brass')
        b('slate',0,.077,.41,1.86,.52,.391,.085)
        b('pad',0,.052,.77,1.72,.47,.088,.045)
        for x in (-.644,.506):
            b('pearl',x,.054,.664,.219,.62,.316,.044)
            b('rubber',x,.061,.9,.17,.452,.128,.03)
            for s in (-1,1):
                b('steel',x,.054+s*.235,.869,.118,.089,.224)
        with k.placed(at=(0,0,1.018)):
            _carbine(k)


def _carbine(k):
    """Checkpoint open stock, cheek piece, receiver, optic and ochre shoe."""
    b = _pads(k)
    def rod(x0, x1, y, z, radius, finish):
        k.sweep(round_bar(radius,n=10),[(x0,y,z),(x1,y,z)],finish=finish)
    k.plate([(-.9,-.215),(-.76,-.215),(-.409,.014),(-.27,.014),(-.27,.146),(-.9,.146)],
            .154, holes=[[(-.805,-.103),(-.528,.064),(-.805,.064)]],
            edge=.014, at=(0,0,-.008), finish='pearl',wear=.9)
    b('rubber',-.898,-.036,-.018,.097,.424,.191)
    b('gunmetal',-.073,.02,-.018,.658,.304,.21,.03)
    b('enamel',-.074,.058,.164,.564,.174,.098,.02)
    b('dark',.047,.063,.234,.205,.065,.044)
    b('pad',-.311,-.238,.01,.141,.35,.152,turn=-23)
    k.sweep(round_bar(.022,n=8),[(-.264,-.08,.09),(-.203,-.241,.09),
            (-.053,-.241,.09),(.008,-.08,.09)],bend=.037,finish='steel')
    b('armour',.101,-.154,.025,.253,.164,.173)
    with k.placed(at=(.101,-.186,0),turn=11):
        b('slate',0,-.203,.006,.187,.417,.141)
        for x in (-.047,.047):
            b('dark',x,-.229,.128,.029,.264,.05)
        b('shoe',0,-.409,-.007,.222,.103,.188)
    rod(.16,.967,.055,.092,.057,'steel')
    rod(.82,1.035,.055,.092,.081,'hull')
    b('gunmetal',.439,.049,-.017,.466,.219,.202,.028)
    for x in (.312,.401,.49,.579):
        b('steel',x,.065,.164,.044,.138,.049)
    b('dark',.609,.052,.001,.065,.28,.155)
    b('steel',-.076,.193,.037,.239,.138,.125)
    rod(-.239,.148,.266,.104,.082,'rubber')
    rod(.026,.161,.266,.104,.102,'dark')


def _drive(k):
    b = _pads(k)
    # Power gearbox on the outboard cheek. Cabling enters below the hood.
    b('hull',1.617,-.45,.136,.941,1.28,1.267,.135)
    b('armour',1.711,-.447,.949,.897,1.364,.493,.129)
    b('gunmetal',1.765,-.433,1.414,.648,1.03,.099,.085)
    for y in (-.73,-.42,-.11):
        b('steel',1.762,y,1.486,.446,.09,.078)
    for x in (1.409,1.889):
        b('dark',x,-1.082,.349,.16,.152,.693)
        b('brass',x,-1.125,.822,.127,.106,.157)
    for x,y,z,turn in ((-1.10,.537,1.536,-19),(1.02,-.641,1.873,17)):
        with k.placed(at=(x,y,0),turn=turn):
            b('dark',0,.08,.23,.269,.298,z-.21,.04)
            b('steel',0,.049,z-.529,.34,.309,.293)
            b('gunmetal',0,-.117,z-.126,.827,.584,.222,.08)
            b('pearl',0,-.085,z+.048,.723,.391,.094,.069)
            k.plate(rect(.638,.135,.031),.115,at=(0,-.385,z-.117), finish='warm', group='rack-lenses')


def _ratchet(k):
    b = _pads(k)
    # The body of the slew ring bears on the fixed foot. Teeth are exposed
    # only along the transfer quadrant, inside the outer oil guard.
    k.lathe([(1.552,.217),(1.857,.217),(1.857,.348),(1.764,.385),
             (1.69,.374),(1.69,.333),(1.552,.333)],sides=24,arc=124,
            turn=208,r=.011,finish='steel')
    k.lathe([(1.735,.214),(1.937,.214),(1.937,.311),(1.827,.311),(1.827,.256),
             (1.735,.256)],sides=18,arc=80,turn=230,r=.009,finish='gunmetal')
    for n in range(19):
        with k.placed(turn=215+5.9*n):
            b('brass' if n%6==0 else 'slate',1.711,0,.323,.226,.103,.155,.012)
    for n in range(8):
        with k.placed(turn=22.5+45*n):
            b('gunmetal',.543,0,.793,.15,.167,.552,.026)
            b('brass',.54,0,1.168,.171,.144,.111,.018)
    # Split brake around the crown and two opposed bearing blocks.
    for a in (13,193):
        k.lathe([(.423,1.451),(.625,1.451),(.625,1.578),(.57,1.626),
                 (.492,1.626),(.492,1.54),(.423,1.54)],
                sides=16,arc=152,turn=a,r=.009,finish='ochre')
    for x in (-1.212,1.212):
        b('dark',x,-1.388,.173,.404,.348,.299,.042)
        b('steel',x,-1.399,.404,.26,.249,.096,.03)
        k.drum(.093,.093,n=6,at=(x,-1.398,.523),finish='brass')
    # Armoured capillary follows the outer race to the brake cylinder.
    k.sweep(round_bar(.049,n=8),[(1.952,-.817,.563),(2.087,-.817,.563),
            (2.095,.216,.426),(1.837,.871,.426),(1.497,.997,.386)],
            bend=.124,finish='brass')
