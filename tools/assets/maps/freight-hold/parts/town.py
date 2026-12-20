"""Three different destinations, one missing part. The sorted clasps face south."""

from kit.shapes import box_tube, rect, round_bar


def build(k):
    # The tall load is open toward the turning court. Keep the front half
    # low so the three stripped window frames read behind the display lip.
    with k.placed(at=(275/32,-76/32,0)):
        _rack(k)
        for i, subject in enumerate((_house, _school, _nursery)):
            with k.placed(at=((i-1)*1.95,0,0)):
                subject(k)
                _socket(k)
        _growth(k)
        _camera(k)


def _pads(k, group='static'):
    def pad(mat,x,y,z,w,d,h,r=.025,turn=0):
        if mat in ('canvas','copper','wood'):
            k.sweep(box_tube(d,h,0),[(-w/2,0,h/2),(w/2,0,h/2)],
                    at=(x,y,z),turn=turn,chamfer=0,finish=mat,group=group)
        else:
            k.plate(rect(w,d,r if r>.055 or group=='eye' else 0),h,finish=mat,
                    at=(x,y,z),turn=turn,group=group,edge=min(.018,h*.29,w*.18,d*.18))
    return pad


def _rack(k):
    b = _pads(k)
    b('dark',0,0,-.055,6.18,2.24,.391,.085)
    b('slate',0,.125,.246,6.095,1.967,.584,.068)
    b('hull',0,.951,.61,6.12,.33,3.728,.051)
    for x in (-2.976,2.976):
        b('iron',x,.395,.098,.212,1.394,4.264,.043)
        b('bone',x,-.278,.657,.166,.123,3.491)
        b('dark',x,-.67,.124,.173,.812,.818)
        b('cold',x,.377,4.108,.228,1.462,.327)
    # A shallow sealed upper cassette and a work lamp tucked under its flange.
    b('slate',0,.697,3.688,5.972,.84,.657,.078)
    # Matching bundles of shutter boards secured over the three work lights.
    for bay in (-1.953,0,1.953):
        for i,mat in enumerate(('wood','bone','wood')):
            b(mat,bay,.365,3.783+i*.136,1.755,.352,.121)
        for side in (-.58,.58):
            x = bay+side
            b('canvas',x,.185,3.737,.142,.077,.489)
            b('canvas',x,.245,4.177,.142,.179,.207)
            b('canvas',x,.67,4.319,.142,.862,.065)
            b('copper',x,.142,3.873,.204,.088,.153)
    b('steel',0,.222,3.633,5.849,.19,.162)
    for x in (-1.953,0,1.953):
        b('iron',x,.293,4.221,1.74,.374,.219,.06)
        b('dark',x,.152,3.639,.814,.243,.197)
        b('halogen',x,.04,3.648,.68,.149,.112)
    b('iron',0,-.905,.264,5.989,.399,.467,.04)
    b('dark',0,-.915,.67,6.11,.409,.117,.037)


def _empty_frame(k, x,y,z, width,height,mat, tilt=22):
    # One dark empty mortise in each lower sash. Exposed pin ends echo
    # the three brass barrels on the sorting ledge.
    b = _pads(k)
    with k.placed(at=(x,y,z),turn=(90-tilt,0,0)):
        k.plate(rect(width,height,.069),.105,
                holes=[rect(width-.208,height-.216,.041)],finish=mat,edge=0)
        for s in (-1,1):
            b('brass',s*.241,-height/2+.055,.07,.092,.13,.109,.024)
        b('pad',0,-height/2+.054,.062,.358,.136,.075)
        b('steel',.12,0,.026,.057,height-.142,.067)


def _house(k):
    b = _pads(k)
    # Nested wall packs. Their headed top plates step out of a stepped
    # timber shoe. Webbing passes through the shoe and over the bundle.
    for i in range(3):
        y = .692-i*.205
        b('wood',0,y-.116,.738,1.635,.242,.406-i*.127)
        with k.placed(at=(0,y,1.041-i*.133),turn=(82,0,0)):
            k.plate([(-.886,0),(.886,0),(.886,1.46),(0,2.244),(-.886,1.46)],
                    .136,holes=[rect(1.13,.91,.045,y=.88)],finish='bone',edge=.016,r=0)
            for offset,mat,width in ((-.041,'dark',.142),(.024,'wood' if i==1 else 'red',.103)):
                k.sweep(box_tube(width,.186,0),[(-.917,1.479+offset,.075),(0,2.294+offset,.075),
                        (.917,1.479+offset,.075)],chamfer=0,finish=mat)
            if i==2:
                for side in (-1,1):
                    b('blue',side*.761,.844,.104,.229,1.307,.104)
                    b('iron',side*.761,1.424,.167,.265,.133,.119)
    for s in (-1,1):
        x=s*.743
        k.sweep(box_tube(.116,.055,0),[(x,-.169,.864),(x,-.099,1.15),
                (x,.156,2.402),(x,.309,2.544),(x,.938,2.829),(x,.883,2.443)],
                chamfer=0,finish='sling')
        b('copper',x,.074,2.157,.195,.162,.178)
        b('dark',x,-.009,2.173,.125,.061,.071)
    _empty_frame(k,0,.152,1.65,1.288,1.09,'pearl',14)
    b('marine',0,-.157,.771,1.795,.292,.181)
    for x in (-.77,.77):
        b('saffron',x,-.207,.9,.128,.26,.23)


def _school(k):
    b = _pads(k)
    # Folded skylight behind a short desk and two loose chairs.
    for x in (-.75,.75):
        k.sweep(box_tube(.121,.107),[(x,.26,.76),(x,.59,3.25)],finish='marine')
    _empty_frame(k,0,.565,2.668,1.696,1.197,'cold',26)
    for x in (-.285,.285):
        b('iron',x,.319,.775,.143,.526,1.09)
    b('wood',0,.272,1.784,1.617,.648,.147,.079)
    b('marine',0,-.04,1.743,1.643,.092,.104)
    # The slate and cloth-bound exercise book are packed flat together.
    with k.placed(at=(-.259,.283,1.913),turn=-5):
        b('blue',0,0,0,.816,.509,.084,.043)
        b('bone',.052,0,.066,.657,.453,.072)
        b('red',.029,0,.123,.731,.479,.046)
        b('canvas',-.192,0,.153,.127,.493,.045)
    # Sink all four tube ends 4 cm into the packing tray at z=.830.
    for offset,depth,yaw in ((-.454,-.248,-9),(.454,-.292,8)):
        with k.placed(at=(offset,depth,.79),turn=yaw):
            for x in (-.19,.19):
                k.sweep(round_bar(.029,n=6),[(x,-.18,0),(x,-.122,.382),
                        (x,.124,.382),(x,.17,0)],bend=0,finish='steel')
                k.sweep(round_bar(.031,n=6),[(x,.13,.355),(x,.184,.782)],finish='iron')
            paint = 'saffron' if offset < 0 else 'blue'
            b(paint,0,0,.34,.557,.482,.105,.065)
            with k.placed(at=(0,.217,.745),turn=(90,0,0)):
                k.plate(rect(.571,.299,.058),.107,holes=[rect(.263,.089,.04,y=.028)],
                        finish=paint,edge=0)
            b('wood',0,-.183,.406,.486,.098,.061)


def _nursery(k):
    b = _pads(k)
    b('marine',0,.385,.763,1.747,.745,.69,.109)
    # Rear hinge arms prop the stripped sash clear of both rows of plugs.
    for x in (-.758,.758):
        k.sweep(box_tube(.112,.107),[(x,.664,1.322),(x,.664,2.232),
                (x,.219,2.232)],bend=.063,finish='iron')
    _empty_frame(k,0,.539,2.76,1.644,1.286,'reed',20)
    # A shallow grow bar between the rear uprights, clear of the sash
    # mortise and of the tallest shoot when seen from the aisle.
    for x in (-.758,.758):
        b('dark',x,.668,2.139,.125,.116,.362)
    b('iron',0,.643,2.421,1.694,.195,.133)
    b('grow',0,.539,2.405,1.333,.113,.083)
    for i in range(2):
        with k.placed(at=(0,.163-i*.552,1.47-i*.531)):
            b('reed',0,0,-.135,1.713,.677,.22,.094)
            b('blue',0,-.318,-.091,1.676,.096,.212)
            for x in (-.729,.729):
                b('canvas',x,-.32,-.128,.134,.134,.264)
            for j,x in enumerate((-.582,-.194,.194,.582)):
                k.lathe([(0,.051),(.196,.051),(.172,.254),(0,.254)],sides=8,at=(x,0,0),finish='rubber')
                k.drum(.187,.092,n=8,at=(x,0,.195),finish='copper')
                k.drum(.175,.057,n=8,at=(x,0,.247),finish='sprout')
                k.drum(.121,.083,n=8,at=(x,0,.253),finish='bone')
                if i == 1 and j == 2:
                    # One plug still sealed under its propagation cap.
                    k.drum(.15,.193,n=8,at=(x,0,.294),finish='bone')
                    k.drum(.132,.065,n=8,at=(x,0,.462),finish='reed')
                    continue
                kind = (i+j*2)%3
                for s in (-1,0,1):
                    if s==0 and kind==1:
                        continue
                    w = (.059,.124,.091)[kind]
                    h = (.415,.315,.36)[kind] * (1 if s==0 else .86)
                    k.plate([(-.03,0),(-w,h*.55),(.018,h),(w,h*.51),(.026,.028)],
                            .047,at=(x+.029*s,.032+.025*s,.27),
                            turn=(55+7*j,(24+7*kind)*s,12*s+13*(j-1)),
                            r=0,edge=0,finish=('reed','sprout','leaf')[s+1])


def _socket(k):
    b = _pads(k)
    # Brood pods fit these pieces alone, with each lever facing the same way.
    b('resin',0,-.831,.687,1.022,.558,.17,.242)
    k.lathe([(.215,.78),(.336,.75),(.39,.882),(.341,.984),(.25,.923)],
            sides=13,finish='wax',at=(0,-.743,0))
    k.drum(.259,.143,n=12,at=(0,-.743,.857),finish='pad')
    k.drum(.084,.514,n=10,at=(0,-.808,1.004),turn=(0,90,0),finish='saffron')
    for side in (-1,1):
        k.drum(.111,.087,n=8,at=(side*.225,-.808,1.004),
               turn=(0,90,0),finish='copper')
    b('brass',0,-.712,.896,.158,.281,.165,.053)
    b('pearl',0,-.587,1.009,.239,.159,.133,.037)


def _growth(k):
    # The bundle threads under the lip, then vanishes in the packing seam.
    for i in range(3):
        k.hose([(-2.87,-.675,.673),(-1.92,-.746,.814),(-.63,-.863+i*.077,.786),
                (.34,-.842,.817),(1.72,-.942+i*.092,.817),(2.62,-.654,.747),
                (2.76,-.397,.56+i*.071)],radius=.048+i*.011,finish='resin',ends=False,n=6)


def _camera(k):
    # Independent ship fitting. A pan bearing and two trunnions carry the
    # lens, with clear wall between the swivel and the packing below.
    b = _pads(k)
    with k.placed(at=(2.857,-.295,3.407)):
        b('dark',0,0,0,.409,.362,.52,.057)
        k.drum(.163,.237,n=14,at=(0,-.091,-.061),finish='steel')
        k.pivot('eye',(0,-.2,-.228))
        with k.placed(at=(0,-.2,-.228),turn=-24):
            b = _pads(k,'eye')
            b('slate',0,.103,-.169,.469,.32,.249,.042)
            k.drum(.113,.69,n=12,turn=(0,90,0),finish='iron',group='eye')
            b('pearl',0,-.07,-.187,.377,.569,.381,.066)
            b('hull',0,-.356,-.145,.336,.121,.27,.058)
            k.drum(.111,.148,n=14,at=(0,-.391,.018),turn=(90,0,0),finish='brass',group='eye')
            k.drum(.087,.054,n=12,at=(0,-.48,.018),turn=(90,0,0),finish='sodium',group='eye')
