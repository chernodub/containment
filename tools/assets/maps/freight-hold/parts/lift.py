"""The survey truck hangs free, with the packing shoes still open below it."""

from math import cos, radians, sin
import numpy as np
from kit import surface
from kit.shapes import box_tube, i_beam, rect, round_bar


def build(k):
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
    def pad(mat, x, y, z, w, d, h, r=.025, turn=0):
        return k.plate(rect(w, d, r), h, at=(x, y, z), turn=turn, finish=mat,
                       edge=min(.022, h*.29, w*.19, d*.19), wear=.72)
    return pad


def _cradle(k):
    b = _pads(k)
    b('hull', 0, 0, -.06, 8, 6.625, .18, .16)
    floor = b('cold', 0, 0, .09, 7.72, 6.32, .078, .14)
    surface.subdivide(floor, .23, above=.16)
    def shade(p):
        x, y = p[:, 0]-944/32+.81, p[:, 1]+642/32+1.35
        a = radians(17)
        u, v = x*cos(a)+y*sin(a), y*cos(a)-x*sin(a)
        return np.maximum.reduce([
            np.clip(1-np.hypot(u/3.15, v/1.94)**3, 0, 1)*.84,
            np.clip(1-np.hypot((abs(u)-1.74)/.93, (abs(v)-1.05)/.75)**2, 0, 1),
            np.clip((np.maximum(abs(x-.81)-3.4, abs(y-1.35)-2.69)+.11)*2, 0, 1)])
    surface.tint(floor, 0x112237, shade, .94)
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
    # Plugged in at the pedestal, the control pendant has dropped back
    # into the rack rather than hanging across the playable deck.
    k.hose([(3.12,-1.92,.36),(3.36,-2.36,.213),(2.99,-2.76,.22),
            (2.18,-2.72,.218),(1.54,-2.58,.34)], radius=.052, finish='pad')
    with k.placed(at=(1.03,-2.63,0),turn=9):
        b('iron',0,0,.135,1.14,.63,.183,.09)
        b('pad',0,0,.285,1.04,.55,.093,.072)
        b('saffron',.04,0,.33,.85,.39,.16,.12)
        for i in range(3):
            k.drum(.097 if i==0 else .06,.09,n=9,at=(-.2+i*.222,0,.502),
                   finish='red' if i==0 else 'pad')


def _shoes(k):
    b = _pads(k)
    for x in (-1.74, 1.74):
        b('dark',x,0,.143,.54,2.38,.092)
        for s in (-1, 1):
            # Open chocks put a light crescent around a dark footprint.
            with k.placed(at=(x, s*1.14, 0)):
                b('hull',0,0,.14,1.16,.62,.12,.08)
                b('rubber',0,0,.235,.98,.495,.067)
                for t in (-1,1):
                    b('saffron',t*.479,0,.215,.16,.584,.18,.04)
                    b('steel',t*.402,0,.289,.102,.47,.074)


def _truck(k):
    b = _pads(k)
    # Underframe and long-travel wishbones, visible below the raised bed.
    b('dark',0,0,2.015,5.08,1.57,.33,.14)
    for s in (-1, 1):
        b('iron',0,s*.778,2.16,4.92,.14,.18)
        for x in (-1.74,1.74):
            for end in (-1,1):
                k.sweep(box_tube(.116,.135),[(x+end*.47,s*.54,2.17),
                        (x,s*.97,1.898)],finish='steel')
            k.drum(.16,1.21,n=12,turn=(90,0,0),at=(x,s*.58,1.915),finish='iron')
            with k.placed(at=(x,s*1.05,1.915),turn=(-90*s,0,0)):
                _tyre(k)

    # A snub, raked pressure cab. One dark wrap of glass is held between
    # a teal gasket, a ceramic roof and two curved corner pillars.
    b('marine',-1.78,0,2.25,1.95,2.16,.38,.26)
    b('pearl',-2.32,0,2.425,1.08,2.17,.23,.23)
    b('hull',-1.765,0,2.606,1.895,2.046,.117,.263)
    k.loft([(rect(1.86,2.01,.26,x=-1.762),2.69),
            (rect(1.742,2.024,.28,x=-1.731),2.938),
            (rect(1.37,1.922,.32,x=-1.614),3.439)],
           n=32,smooth=2,finish='glassblue')
    for s in (-1,1):
        k.sweep(box_tube(.08,.091),[(-2.44,s*.973,2.642),(-2.13,s*.935,3.456)],
                finish='pearl')
        k.sweep(box_tube(.12,.148),[(-1.04,s*.96,2.634),(-1.146,s*.898,3.458)],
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
    # Recessed step and the driver's grab rail on the visible cheek.
    b('dark',-1.145,-1.036,2.035,.446,.357,.132,.055)
    b('steel',-1.128,-1.205,2.084,.398,.087,.078)
    k.sweep(round_bar(.033),[(-1.486,-1.052,2.437),(-1.486,-1.171,2.437),
            (-1.133,-1.171,2.437),(-1.133,-1.052,2.437)],bend=.048,finish='iron')
    # Removable sample bed and folded telescoping survey head.
    b('marine',.939,0,2.24,3.58,2.106,.215,.116)
    b('slate',.962,0,2.42,3.21,1.835,.094,.035)
    for s in (-1,1):
        b('pearl',.952,s*.991,2.424,3.533,.189,.29,.042)
        b('dark',1.656,s*.988,2.692,.852,.132,.066)
        b('red',2.716,s*.8,2.308,.094,.278,.104)
    b('cold',2.614,0,2.427,.206,1.877,.319)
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


def _tyre(k):
    k.lathe([(.265,-.19),(.438,-.224),(.502,-.17),(.502,.17),(.43,.23),(.25,.215)],
            sides=24,finish='pad')
    for i in range(14):
        with k.placed(turn=i*360/14):
            k.plate(rect(.082,.154,.014),.37,at=(.51,0,-.183),turn=(12,0,0),finish='rubber')
    k.lathe([(0,-.187),(.286,-.187),(.298,.237),(.222,.237),(.172,.168),(0,.168)],
            sides=16,finish='steel')
    k.drum(.156,.109,at=(0,0,.202),n=10,finish='dark')
    k.drum(.098,.088,at=(0,0,.263),n=6,finish='saffron')


def _hoist(k):
    b = _pads(k)
    # A short knuckle folds the boom back in over the bed. The outboard
    # pedestal can take the cantilever load without a leg across the street.
    b('dark',3.607,-.048,.124,1.235,1.58,.244,.16)
    k.casting(rect(.92,1.305,.098),.74,at=(3.595,.092,.331),
              draft=10,fillet=.046,finish='slate')
    b('hull',3.597,0,.753,.558,.68,1.363,.061)
    b('iron',3.594,-.331,.95,.324,.126,.946)
    k.sweep(box_tube(.51,.43,.042),[(3.597,0,1.945),(3.48,.57,2.871),
            (1.408,0,4.333)],bend=.12,finish='slate')
    for s in (-1,1):
        k.sweep(round_bar(.084),[(3.59,s*.201,1.636),(3.08,.38+s*.21,3.151)],
                finish='steel')
    k.drum(.286,.679,n=12,at=(3.48,.57,2.868),turn=(90,0,0),finish='saffron')
    k.drum(.157,.724,n=10,at=(3.48,.57,2.868),turn=(90,0,0),finish='dark')
    b('saffron',1.375,0,4.047,.606,.645,.477,.067)
    k.sweep(i_beam(.345,.34,.074,.09),[(-.769,0,4.347),(1.429,0,4.347)],
            finish='slate')
    b('steel',.274,0,4.495,2.127,.196,.061)
    b('saffron',-.704,0,4.133,.203,.438,.453)
    b('hull',0,0,4.04,.762,.74,.455,.072)
    b('saffron',0,-.33,4.09,.608,.19,.35,.052)
    k.drum(.151,.42,n=12,at=(0,0,3.947),finish='steel')
    for s in (-1,1):
        k.drum(.119,.127,n=10,at=(s*.192,-.441,4.246),turn=(90,0,0),finish='dark')
    b('hull',-.629,-.124,4.029,.543,.472,.193,.054)
    b('halogen',-.725,-.299,3.995,.408,.185,.134)
    k.hose([(.27,.277,4.28),(1.12,.233,3.975),(1.401,.173,4.313)],
           radius=.037,finish='rubber')


def _slings(k):
    b = _pads(k)
    b('iron',.051,0,3.62,1.925,.227,.211,.036)
    k.drum(.211,.202,n=12,at=(0,0,3.804),finish='dark')
    for x in (-.669,.87):
        b('saffron',x,0,3.59,.189,1.98,.184)
        for s in (-1,1):
            b('dark',x,s*.91,3.523,.232,.235,.266,.036)
            k.drum(.087,.267,n=10,at=(x,s*.951,3.642),turn=(0,90,0),finish='steel')
            # Flat woven slings terminate in forked jaws under both side rails.
            k.sweep(box_tube(.119,.061),[(x,s*.957,3.616),(x,s*1.256,2.045)],
                    finish='sling')
            k.sweep(box_tube(.207,.146),[(x,s*1.253,2.195),(x,s*1.259,1.962),
                    (x,s*.698,1.962),(x,s*.698,2.17)],bend=.069,finish='iron')
            b('saffron',x,s*1.253,2.052,.216,.127,.237)
