"""The survey truck hangs free, with the packing shoes still open below it."""

from math import cos, radians, sin
import numpy as np
from kit import surface
from kit.shapes import box_tube, i_beam, outline, rect, round_bar


def build(k):
    k.finishes.update({
        'liftCopper': ('metal', 0xAC5832, 0xFFD19A),
        'liftCloth': ('soft', 0x88724F, 0xD6BD87),
    })
    # The cradle follows the whole blocker. The jib is at the working end,
    # leaving a low tail to the north where actors run along the lip.
    with k.placed(at=(944/32, -642/32, 0)):
        _cradle(k)
        with k.placed(at=(-.81, -1.35, 0)):
            _hoist(k)
            with k.placed(turn=17):
                _shoes(k)
                _truck(k)
                _slings(k)


def _pads(k):
    def pad(mat, x, y, z, w, d, h, r=0, turn=0):
        if not r:
            return k.sweep(box_tube(d,h,0),[(-w/2,0,h/2),(w/2,0,h/2)],
                           at=(x,y,z),turn=turn,chamfer=0,finish=mat)
        corners = [(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)]
        return k.plate(outline(corners, r, steps=1), h, at=(x, y, z), turn=turn, finish=mat,
                       edge=.016 if r >= .095 else 0, wear=.72)
    return pad


def _cradle(k):
    b = _pads(k)
    b('hull', 0, 0, -.06, 8, 6.625, .18, .16)
    floor = k.plate(rect(7.72,6.32,.14),.078,at=(0,0,.09),finish='cold',group='beds')
    surface.subdivide(floor, .23, above=.16)
    surface.tint(floor,0x443832,lambda p: surface.noise(p,1.3,42),.63)
    def shade(p):
        x, y = p[:, 0]-944/32+.81, p[:, 1]+642/32+1.35
        a = radians(17)
        u, v = x*cos(a)+y*sin(a), y*cos(a)-x*sin(a)
        return np.maximum.reduce([
            np.clip(1-np.hypot(u/3.43, v/1.98)**4, 0, 1)*.93,
            np.clip(1-np.hypot((x-3.63)/1.34,v/2.5)**3,0,1)*.94,
            np.clip(1-np.hypot((x-1.82)/1.04,(y+1.28)/.56)**3,0,1)*.9,
            np.clip(1-np.hypot((abs(u)-1.74)/.93, (abs(v)-1.05)/.75)**2, 0, 1),
            np.clip((np.maximum(abs(x-.81)-3.4, abs(y-1.35)-2.69)+.11)*2, 0, 1)])
    surface.tint(floor, 0x091626, shade, .99)
    for s in (-1, 1):
        b('iron', 0, s*3.13, .079, 7.86, .28, .17)
        b('steel', 0, s*3.16, .225, 7.31, .096, .056)
        b('slate', s*3.795, 0, .055, .27, 5.995, .23)
        for t in (-1, 1):
            b('saffron', s*3.67, t*3.03, .14, .53, .42, .17, .067)
            k.drum(.115, .085, n=8, at=(s*3.67, t*3.03, .311), finish='dark')
            k.drum(.067, .055, n=6, at=(s*3.67, t*3.03, .36), finish='steel')
    # Track behind the truck. Hydraulic rams pulled the tow dogs apart.
    for x in (-2.44, 1.16):
        b('dark', x, 1.91, .142, .61, 2.26, .075)
        for s in (-1, 1):
            b('iron', x+s*.21, 1.92, .192, .096, 2.12, .09)
        b('slate', x, 2.55, .181, .82, .79, .19, .09)
        k.drum(.15, .81, .02, n=12, at=(x, 2.44, .363), turn=(0, 90, 0), finish='iron')
        b('saffron', x, 2.715, .30, .49, .425, .18)
    # A ferrule takes the control cord through the foot casting. The cable
    # is clipped to the tray before turning into the pendant's spring catch.
    b('dark',3.238,-2.137,.144,.492,.546,.273,.08)
    k.drum(.134,.331,n=8,at=(3.294,-2.346,.328),turn=(90,0,0),finish='copper')
    k.hose([(3.294,-2.39,.328),(3.267,-2.62,.242),(2.826,-2.776,.215),
            (2.14,-2.764,.213),(1.537,-2.657,.359)],radius=.062,n=7,ends=False,finish='pad')
    for x in (2.244,2.822):
        b('iron',x,-2.771,.14,.118,.292,.164)
    b('hull',1.03,-2.702,.117,1.487,.81,.149,.115)
    for x in (.419,1.641):
        b('iron',x,-2.883,.179,.168,.529,.233)
        k.drum(.054,.072,n=6,at=(x,-2.984,.429),finish='copper')
    with k.placed(at=(1.03,-2.654,0)):
        b('iron',0,0,.135,1.14,.63,.183,.09)
        b('pad',0,0,.285,1.04,.55,.093,.072)
        b('saffron',.04,0,.33,.85,.39,.16,.12)
        for i in range(3):
            k.drum(.097 if i==0 else .06,.09,n=9,at=(-.2+i*.222,0,.502),
                   finish='red' if i==0 else 'pad')


def _shoes(k):
    b = _pads(k)
    # Jaws slide fore and aft along the two angled carriage rails. The
    # scoured bed between them is where the tyres rested before the lift.
    for s in (-1,1):
        with k.placed(at=(0,s*1.005,0)):
            b('dark',0,0,.112,4.76,.654,.119,.079)
            for t in (-1,1):
                b('iron',0,t*.249,.186,4.617,.107,.089)
                b('steel',0,t*.251,.25,3.124,.049,.043)
            for x in (-1.74,1.74):
                with k.placed(at=(x,0,0)):
                    b('hull',0,0,.204,1.164,.678,.116,.064)
                    b('rubber',0,0,.281,.98,.51,.069)
                    for i in range(-2,3):
                        b('mill',i*.134,0,.324,.082,.409,.041)
                    for t in (-1,1):
                        b('saffron',t*.479,0,.272,.174,.652,.204,.04)
                        b('steel',t*.393,0,.356,.106,.461,.089)
                        k.drum(.068,.086,n=6,at=(t*.48,0,.485),finish='iron')
            for x in (-.72,.72):
                b('slate',x,0,.211,.263,.69,.103,.057)
                k.drum(.079,.067,n=6,at=(x,0,.33),finish='brass')
    for x in (-1.74,1.74):
        b('iron',x,0,.129,.474,1.849,.083)
        b('pad',x,0,.188,.156,1.351,.044)


def _truck(k):
    b = _pads(k)
    # Underframe and long-travel wishbones, visible below the raised bed.
    b('dark',0,0,2.015,5.08,1.57,.33,.14)
    for s in (-1, 1):
        b('iron',0,s*.778,2.16,4.92,.14,.18)
        for x in (-1.74,1.74):
            for end in (-1,1):
                k.sweep(box_tube(.116,.135,0),[(x+end*.47,s*.54,2.17),
                        (x,s*.97,1.898)],finish='steel')
            k.drum(.16,1.21,n=12,turn=(90,0,0),at=(x,s*.58,1.915),finish='iron')
            with k.placed(at=(x,s*1.05,1.915),turn=(-90*s,0,0)):
                _tyre(k, s < 0)

    # Dropped steering rack, exposed tie rods and outboard mudguards.
    k.drum(.086, 2.26, n=8, at=(-2.07,0,1.81), turn=(90,0,0), finish='steel')
    for s in (-1,1):
        k.sweep(box_tube(.13,.12,0),[(-2.1,s*1.08,1.81),(-1.74,s*1.12,1.915)],finish='iron')
        for x in (-1.74,1.74):
            k.sweep(box_tube(.51,.105,0),[(x+dx,s*1.175,z) for dx,z in
                    [(-.72,2.025),(-.49,2.436),(-.31,2.535),(.36,2.535),(.64,2.32),(.72,2.08)]],
                    finish='marine')
            k.sweep(box_tube(.064,.082,0),[(x+dx,s*1.416,z) for dx,z in
                    [(-.72,2.025),(-.49,2.436),(-.31,2.535),(.36,2.535),(.64,2.32),(.72,2.08)]],
                    finish='steel')
            k.sweep(box_tube(.17,.18,0),[(x+.39,s*.71,2.24),(x+.15,s*1.02,1.9)],finish='liftCopper')
        b('dark',0,s*.86,1.81,1.52,.46,.39,.09)
        b('iron',0,s*1.1,1.8,1.66,.25,.085)
        for x in (-.43,.43):
            b('brass',x,s*1.096,1.845,.11,.08,.36)
    # A snub, raked pressure cab. One dark wrap of glass is held between
    # a teal gasket, a ceramic roof and two curved corner pillars.
    b('marine',-1.78,0,2.25,1.95,2.16,.38,.26)
    b('pearl',-2.32,0,2.425,1.08,2.17,.23,.23)
    b('hull',-1.765,0,2.606,1.895,2.046,.117,.263)
    k.loft([(rect(1.86,2.01,.26,x=-1.762),2.69),
            (rect(1.742,2.024,.28,x=-1.731),2.938),
            (rect(1.37,1.922,.32,x=-1.614),3.439)],
           n=28,smooth=2,finish='glassblue')
    for s in (-1,1):
        k.sweep(box_tube(.08,.091,0),[(-2.44,s*.973,2.642),(-2.13,s*.935,3.456)],
                finish='pearl')
        k.sweep(box_tube(.12,.148,0),[(-1.04,s*.96,2.634),(-1.146,s*.898,3.458)],
                finish='marine')
        b('dark',-2.814,s*.65,2.422,.144,.51,.19,.04)
        b('halogen',-2.876,s*.65,2.472,.075,.39,.096)
        b('pearl',-1.673,s*1.04,2.29,1.23,.118,.282,.043)
    b('hull',-2.624,0,2.127,.37,1.904,.216,.11)
    b('iron',-2.82,0,2.158,.183,1.79,.105)
    k.casting(rect(1.519,2.116,.28),.162,at=(-1.639,0,3.385),draft=16,
              fillet=.058,finish='pearl')
    b('marine',-1.36,0,3.503,.376,1.01,.072,.088)
    for y in (-.312,0,.312):
        b('dark',-1.36,y,3.555,.194,.076,.044)
    # Windscreen divider, projecting mirrors and guarded driving lamps.
    k.sweep(box_tube(.068,.074,0),[(-2.7,0,2.66),(-2.61,0,2.94),(-2.31,0,3.42)],finish='steel')
    for s in (-1,1):
        k.sweep(box_tube(.064,.067,0),[(-2.3,s*.93,3.02),(-2.34,s*1.29,3.11)],finish='steel')
        b('dark',-2.34,s*1.285,2.966,.14,.23,.33,.045)
        b('brass',-2.351,s*1.285,3.23,.155,.245,.076)
        b('iron',-2.323,s*.61,3.442,.225,.612,.209,.04)
        b('halogen',-2.435,s*.61,3.5,.052,.485,.09)
    # Lash a compressed tent bundle into the roof basket.
    b('dark',-1.866,0,3.526,.635,1.773,.088,.08)
    k.lathe([(0,-.8),(.148,-.8),(.235,-.7),(.215,-.48),(.243,-.27),
             (.226,.09),(.257,.32),(.212,.52),(.233,.68),(.16,.794),(0,.794)],
            sides=10,turn=(90,0,0),at=(-1.873,0,3.756),finish='liftCloth')
    for y in (-.48,.52):
        k.drum(.237,.104,n=10,turn=(90,0,0),at=(-1.873,y,3.756),finish='resin')
        b('brass',-1.873,y,3.966,.135,.141,.064)
    # Recessed step and the driver's grab rail on the visible cheek.
    b('dark',-1.145,-1.036,2.035,.446,.357,.132,.055)
    b('steel',-1.128,-1.205,2.084,.398,.087,.078)
    k.sweep(round_bar(.033,n=7),[(-1.486,-1.052,2.437),(-1.486,-1.171,2.437),
            (-1.133,-1.171,2.437),(-1.133,-1.052,2.437)],bend=.048,finish='iron')
    # Removable sample bed and folded telescoping survey head.
    b('marine',.939,0,2.24,3.58,2.106,.215,.116)
    b('slate',.962,0,2.42,3.21,1.835,.094,.035)
    for s in (-1,1):
        b('pearl',.952,s*.991,2.424,3.533,.189,.29,.042)
        b('dark',1.656,s*.988,2.692,.852,.132,.066)
        b('red',2.716,s*.8,2.308,.094,.278,.104)
    b('cold',2.614,0,2.427,.206,1.877,.319)
    # Field lockers are clamped to the bed. The survey arm sits in a saddle.
    b('iron',.59,.122,2.478,.263,.564,.424)
    b('dark',-.186,.122,2.478,.41,.69,.32)
    for s in (-1,1):
        b('reed',.471,s*.681,2.5,1.14,.42,.358,.055)
        b('bone',.471,s*.681,2.826,1.18,.456,.093,.05)
        for x in (.12,.814):
            b('resin',x,s*.681,2.893,.106,.47,.057)
        for x in (-.37,1.236,2.42):
            b('iron',x,s*1.09,2.36,.146,.114,.395)
            b('brass',x,s*1.111,2.624,.165,.135,.107)
        k.sweep(box_tube(.064,.07,0),[(1.236,s*1.09,2.69),(1.236,s*1.09,2.889),
                (2.42,s*1.09,2.889),(2.42,s*1.09,2.69)],finish='steel')
    # A tripod azimuth bearing, folded arm and paired rangefinder lenses.
    k.drum(.426,.226,n=16,at=(1.96,.122,2.586),finish='dark')
    k.drum(.34,.176,n=16,at=(1.96,.122,2.74),finish='saffron')
    for s in (-1,1):
        b('iron',1.948,.122+s*.24,2.75,.41,.122,.382)
    k.drum(.135,.794,turn=(90,0,0),n=10,at=(1.948,.122,2.979),finish='steel')
    b('bone',1.409,.122,2.845,1.278,.347,.246)
    k.drum(.087,1.2,n=10,turn=(0,90,0),at=(.345,.122,2.971),finish='steel')
    b('marine',-.182,.122,2.782,.424,.799,.372,.088)
    for y in (-.093,.338):
        k.drum(.155,.126,n=14,at=(-.182,y,3.16),finish='rubber')
        k.drum(.105,.068,n=14,at=(-.182,y,3.232),finish='glassblue')


def _tyre(k, visible_hub):
    k.lathe([(.265,-.19),(.438,-.224),(.502,-.17),(.502,.17),(.43,.23),(.25,.215)],
            sides=16,finish='pad')
    for i in range(14):
        with k.placed(turn=i*360/14):
            k.plate(rect(.106,.146,0),.434,edge=0,at=(.51,0,-.217),turn=(9*(-1)**i,0,0),finish='rubber')
    k.lathe([(0,-.187),(.286,-.187),(.298,.237),(.222,.237),(.172,.168),(0,.168)],
            sides=12,finish='steel')
    for i in range(8 if visible_hub else 0):
        with k.placed(turn=i*45):
            k.plate(rect(.165,.102,0),.056,edge=0,at=(.382,0,.203),finish='rubber')
            k.drum(.033,.073,n=6,at=(.207,0,.237),finish='dark')
    k.drum(.156,.109,at=(0,0,.202),n=10,finish='dark')
    k.drum(.098,.088,at=(0,0,.263),n=6,finish='saffron')


def _hoist(k):
    b = _pads(k)
    # A short knuckle folds the boom back in over the bed. The outboard
    # pedestal can take the cantilever load without a leg across the street.
    b('dark',3.607,-.048,.124,1.235,1.58,.244,.16)
    k.casting(rect(.92,1.305,.098),.74,at=(3.595,.092,.331),
              draft=10,fillet=.046,finish='slate')
    # Slew ring, bolted outriggers and a pair of crowd cylinders.
    k.drum(.685,.248,.055,.062,n=16,at=(3.595,0,1.102),finish='iron')
    k.drum(.699,.104,n=16,at=(3.595,0,1.116),finish='liftCopper')
    for s in (-1,1):
        k.sweep(box_tube(.31,.28,0),[(3.59,s*.34,.842),(3.59,s*1.013,.301)],finish='slate')
        b('dark',3.59,s*1.011,.149,.86,.453,.21,.066)
        for x in (3.32,3.86):
            k.drum(.102,.12,n=6,at=(x,s*1.011,.392),finish='steel')
    b('hull',3.597,0,.753,.558,.68,1.575,.061)
    b('iron',3.594,-.331,.95,.324,.126,.946)
    k.sweep(box_tube(.51,.43,.042),[(3.597,0,1.945),(3.48,.57,2.871),
            (1.408,0,4.333)],bend=.12,finish='slate')
    for s in (-1,1):
        k.sweep(round_bar(.084,n=7),[(3.59,s*.201,1.636),(3.08,.38+s*.21,3.151)],
                finish='steel')
        barrel = k.sweep(round_bar(.145,n=7),[(3.59,s*.201,1.636),(3.29,.223+s*.206,2.528)],
                         finish='liftCopper')
        surface.edge_wear(barrel,1.)
    k.drum(.303,.679,n=12,at=(3.48,.57,2.868),turn=(90,0,0),finish='saffron')
    k.drum(.157,.724,n=10,at=(3.48,.57,2.868),turn=(90,0,0),finish='dark')
    b('saffron',1.375,0,4.047,.606,.645,.477,.067)
    k.sweep(i_beam(.345,.34,.074,.09),[(-.769,0,4.347),(1.429,0,4.347)],
            finish='slate')
    # Cable drum on the elbow, running falls over the head sheave.
    k.drum(.247,.865,.085,.076,n=14,at=(1.385,0,4.51),turn=(90,0,0),finish='liftCopper')
    k.drum(.125,.953,n=10,at=(1.385,0,4.51),turn=(90,0,0),finish='steel')
    k.drum(.19,.727,.047,.049,n=12,at=(0,0,4.56),turn=(90,0,0),finish='iron')
    for s in (-1,1):
        k.sweep(round_bar(.043,n=7),[(1.431,s*.249,4.74),(0,s*.249,4.731),
                (-.173,s*.249,4.605),(-.173,s*.249,3.877)],finish='pad')
        k.sweep(round_bar(.039,n=7),[(1.45,s*.315,4.615),(3.474,.57+s*.264,3.106)],finish='steel')
    b('steel',.274,0,4.495,2.127,.196,.061)
    b('saffron',-.704,0,4.133,.203,.438,.453)
    b('hull',0,0,4.04,.762,.74,.455,.072)
    b('saffron',0,-.33,4.09,.608,.19,.35,.052)
    k.drum(.151,.42,n=12,at=(0,0,3.947),finish='steel')
    for s in (-1,1):
        k.drum(.119,.127,n=10,at=(s*.192,-.441,4.246),turn=(90,0,0),finish='dark')
    b('hull',-.629,-.124,4.029,.543,.472,.193,.054)
    b('liftCopper',-.659,-.365,4.008,.598,.286,.255,.045)
    b('sodium',-.659,-.519,4.034,.487,.101,.161,.032)
    b('iron',-.659,-.426,4.223,.657,.383,.072)
    k.hose([(.27,.277,4.28),(1.12,.233,3.975),(1.401,.173,4.313)],
           radius=.037,finish='rubber')


def _slings(k):
    b = _pads(k)
    k.drum(.115,.523,n=10,at=(-.173,0,3.876),turn=(90,0,0),finish='brass')
    b('iron',.051,0,3.62,1.925,.227,.211,.036)
    k.drum(.211,.305,n=12,at=(0,0,3.804),finish='dark')
    for x in (-.669,.87):
        b('saffron',x,0,3.59,.189,1.98,.184)
        for s in (-1,1):
            b('dark',x,s*.91,3.523,.232,.235,.266,.036)
            k.drum(.087,.267,n=10,at=(x,s*.951,3.642),turn=(0,90,0),finish='steel')
            k.sweep(box_tube(.094,.082,0),[(x,0,3.823),(x,s*.865,3.657)],finish='steel')
            # Flat woven slings terminate in forked jaws under both side rails.
            k.sweep(box_tube(.171,.066,0),[(x,s*.957,3.616),(x,s*1.256,2.045)],
                    finish='sling')
            k.sweep(box_tube(.207,.146,0),[(x,s*1.253,2.195),(x,s*1.259,1.962),
                    (x,s*.698,1.962),(x,s*.698,2.17)],bend=.069,finish='iron')
            b('liftCopper',x,s*1.178,2.42,.235,.131,.218)
            k.drum(.069,.265,n=8,at=(x,s*1.212,2.521),turn=(0,90,0),finish='steel')
            b('saffron',x,s*1.253,2.052,.216,.127,.237)
