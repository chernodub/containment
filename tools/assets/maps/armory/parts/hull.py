"""Interlocking vault casings, the two continuous striker beams and the intake."""

from math import atan2, degrees, hypot, tan
from armory.parts.buffers import striker, service
from kit.shapes import rect, round_bar

RIM = [(16,380),(174,380),(174,236),(274,136),(562,136),(650,48),
       (1014,48),(1184,218),(1184,646),(1020,810),(896,810),
       (772,686),(214,686),(174,646),(174,596),(16,596)]


def _pads(k):
    def pad(mat,x,y,z,w,d,h,r=.025):
        k.plate(rect(w,d,r),h,at=(x,y,z),edge=min(.025,h*.23),finish=mat,wear=.57)
    return pad


def build(k):
    # The outboard side falls away to the stowage deck and its feed conduits.
    k.plate(rect(57,44,0), .32, at=(19,-14,-2.36), finish='well')
    # Outboard return lines stay down in the trench. They terminate in the
    # large square ends of the delivery trunks below the impact beams.
    b = _pads(k)
    for x,y,angle,length in ((1252,-415,90,16.0),(447,-753,0,20.0),(74,-284,0,4.7)):
        with k.placed(at=(x/32,y/32,-1.92),turn=angle):
            b('gunmetal',0,0,-.17,length+.65,1.05,.37)
            for s in (-1,1):
                k.sweep(round_bar(.13,n=8),[(-length/2,s*.235,.28),
                        (length/2,s*.235,.28)],finish='slate')
            for n in range(5):
                b('hull',length*(n-2)/4,0,-.21,.38,1.22,.75,.095)
    _trunks(k,b)
    pairs = list(zip(RIM,RIM[1:]+RIM[:1]))
    angles = [atan2(y-v,u-x) for (x,y),(u,v) in pairs]
    for i,((x,y),(u,v)) in enumerate(pairs):
        if i in (1,13):
            continue  # Both west pockets belong to the lock.
        a = angles[i]
        start = (897-650)/32 if i==5 else 43/32 if i==14 else 0
        end = hypot(u-x,v-y)/32-(43/32 if i==0 else 0)
        left = tan((angles[i-1]-a)/2) if i not in (2,5,14) else 0
        right = tan((a-angles[(i+1)%16])/2) if i not in (0,12) else 0
        with k.placed(at=(x/32,-y/32,0),turn=degrees(a)):
            high = i in (0,2,3,4,5,6)
            face = i in (7,11)
            h = (.64 if face else 2.22 if high else .49) + .019*(i%3)
            d = 1.13 if face else .89
            # The plinth of each segment extends into the next at the corners.
            outline = [(start-.04,.086),(end+.04,.086),
                       (end+right*d+.04,d), (start-left*d-.04,d)]
            k.plate(outline,(.13 if high else h)+2.12,r=0,edge=.028,at=(0,0,-2.12),finish='hull')
            lo,hi = start+max(.04,-left*d),end-max(.04,-right*d)
            with k.placed(at=((lo+hi)/2,0,0)):
                if face:
                    striker(k,hi-lo,i)
                elif i==15:
                    _intake(k,hi-lo)
                else:
                    _skin(k,hi-lo,h,high,i)
                service(k,hi-lo,d,i)


def _skin(k,length,h,high,index):
    b = _pads(k)
    if high:
        _magazine(k,length,h,index)
        return
    # The low return saddles sit below the marine's shoulders.
    count = max(1,round(length/3.2))
    w = length/count
    b('dark',0,.174,-.082,length,.32,.318)
    b('slate',0,.408,h-.127,length-.035,.766,.224,.056)
    b('gunmetal',0,.527,h+.04,length-.21,.348,.112,.069)
    for i in range(count):
        x = w*(i+.5)-length/2
        u=x-w/2+.18
        b('dark',u,.432,-.29,.366,.901,h+.464,.045)
        b('slate',u,.262,h-.022,.295,.615,.235,.054)
        b('steel',u,.225,h+.178,.166,.117,.064)
        if index==14:
            b('dark',x,.482,h+.074,w-.645,.478,.172,.074)
            for s in (-1,1):
                b('ochre',x+s*.376,.502,h+.216,.145,.427,.088)
                for n in range(3):
                    k.drum(.092,.285,n=8,at=(x+s*(.602+n*.247),.501,h+.216),
                           turn=(90,0,0),finish='brass')


def _magazine(k,length,h,index):
    # The issue rack is cut all the way back to an insulated rear skin.
    b = _pads(k)
    b('recess',0,.741,.06,length+.04,.334,h-.04,0)
    b('gunmetal',0,.447,.085,length,.86,.292,.034)
    b('dark',0,.366,1.976,length,.738,.239,.04)
    b('slate',0,.66,2.182,length-.028,.47,.154,.03)
    b('steel',0,.148,.306,length,.192,.117,0)
    layout = {0:'LG',2:'GH',3:'GHLG',4:'LH',5:'G',6:'HLG'}[index]
    w=length/len(layout)
    for i,kind in enumerate(layout):
        x=(i+.5)*w-length/2
        with k.placed(at=(x,0,0)):
            if kind=='G':
                _guns(k,b,w,index,i)
            elif kind=='L':
                _lockers(b,w,index)
            else:
                _hydraulics(k,b,w)
            for s in (-1,1):
                u=s*(w/2-.063)
                b('slate',u,.342,-.11,.139,.767,2.356,.025)
                b('pearl',u,.144,1.732,.124,.379,.451,0)
                b('dark',u,.131,.055,.142,.358,.601,0)
            b('gunmetal',0,.507,2.228,w-.37,.609,.159,.039)
            b('dark',0,.495,2.369,w-.62,.32,.068,.025)
            if kind=='G':
                b('ochre',0,.507,2.403,w-.78,.179,.063,.022)
    if index==3:
        # The vault's only surveillance head projects from the header over the feed.
        with k.placed(at=(.36,.1,h-.69)):
            b('dark',0,0,.053,.31,.405,.451)
            b('pearl',0,-.153,.016,.546,.542,.364,.103)
            k.drum(.194,.16,at=(0,-.439,.173),turn=(90,0,0),n=12,finish='pad')
            k.drum(.102,.079,at=(0,-.529,.173),turn=(90,0,0),n=12,finish='amber')


def _intake(k,length):
    # The two shallow leaves of the outer pressure lock behind the marine.
    b = _pads(k)
    for s in (-1,1):
        b('gunmetal',s*1.35,.439,-.12,2.675,.77,1.536,.05)
        b('slate',s*.858,.279,.074,1.53,.506,1.462,.061)
        b('steel',s*.121,.33,.016,.199,.66,1.573)
        b('ochre',s*.331,.291,.63,.156,.616,.941)
        b('dark',s*(length/2-.43),.494,-.21,.86,.898,1.993,.084)
        b('pearl',s*(length/2-.462),.406,1.562,.49,.79,.292,.067)
        b('gunmetal',s*.958,.313,1.495,.725,.311,.097)



def _guns(k,b,w,index,bay):
    # The retention bail stays up at the stations that have already issued.
    slots = max(3,round((w-.24)/.42))
    pitch = (w-.32)/slots
    b('felt',0,.425,1.126,w-.23,.39,.19,0)
    b('hide',0,.248,.356,w-.24,.399,.098,0)
    b('warm',0,.054,1.938,w-.54,.108,.107,0)
    for i in range(slots):
        x=(i+.5-slots/2)*pitch
        b('rubber',x,.25,.393,pitch-.067,.373,.108,0)
        b('steel',x,.203,1.129,pitch-.075,.221,.08,0)
        empty = i in (0,slots-1) if index==0 else (i+index+bay)%4!=1
        if empty:
            b('ochre',x,.185,1.171,.091,.147,.206,0)
            continue
        with k.placed(at=(x,.223,.47),turn=(0,4,0)):
            b('gunmetal',-.031,0,-.021,.18,.216,.479,.03)
            b('ochre',-.052,-.007,.008,.227,.221,.109,.021)
            b('pearl',0,0,.368,.221,.258,.401,.036)
            b('dark',-.117,-.011,.419,.171,.16,.157,0)
            b('gunmetal',0,0,.731,.164,.211,.452,.024)
            b('brass',0,-.047,.823,.21,.24,.084,0)
            k.drum(.057,.274,n=8,at=(0,0,1.277),finish='steel')


def _lockers(b,w,index):
    for s in (-1,1):
        width=w/2-.181
        x=s*(w/4-.014)
        b('slate',x,.375,.327,width,.554,1.658,.05)
        b('gunmetal',x,.105,.651,width-.128,.136,1.07,.037)
        b('russet' if index in (0,4) else 'pearl',x,.104,1.57,width-.106,.168,.364,.028)
        b('dark',x,.056,1.004,width*.38,.116,.308,.038)
        b('steel',x,.005,1.098,width*.231,.109,.111,.022)
        b('dark',x,.114,.346,width-.045,.126,.207,0)


def _hydraulics(k,b,w):
    # Jacketed accumulators feed the locks through the lintel.
    for s in (-1,1):
        x=s*w*.167
        k.drum(.216,1.47,n=10,at=(x,.317,1.016),finish='russet' if s>0 else 'slate')
        for z in (.61,1.416):
            k.drum(.244,.133,n=10,at=(x,.317,z),finish='steel')
        k.drum(.119,.324,n=10,at=(x,.317,1.872),finish='brass')
    b('dark',0,.125,.872,w-.26,.18,.19)
    b('steel',0,.029,.907,w-.53,.107,.079,0)


def _trunks(k,b):
    # The buried return circuit turns into the west winch. A double cradle
    # carries the two hydraulic accumulators just below the exposed pinion.
    with k.placed(at=(78/32,-260/32,-2.08)):
        b('well',0,0,-.12,6.91,5.63,1.08,.12)
        for x in (-1.47,.042):
            b('gunmetal',x,0,.81,1.456,5.18,.74,.145)
            k.drum(.61,4.52,n=12,at=(x,0,1.634),turn=(90,0,0),finish='hull')
            for y in (-1.97,-.644,1.47):
                k.drum(.659,.327,n=12,at=(x,y,1.634),turn=(90,0,0),finish='slate')
                b('dark',x,y,1.892,.368,.401,.431)
            k.sweep(round_bar(.102,n=8),[(x,-2.19,1.64),(x,-2.69,1.64),
                    (1.468,-2.69,1.64)],bend=.22,finish='dark')
            k.sweep(round_bar(.138,n=8),[(x,2.067,1.64),(x,2.717,1.64),
                    (1.99,2.717,1.64)],bend=.275,finish='gunmetal')
        for y in (-2.47,2.47):
            b('hull',-.466,y,.726,5.213,.511,1.25)
            b('slate',-.776,y,1.922,3.795,.137,.14)
    # The stowed half of the sliding slab sits between two long guides.
    # This runs back past the angled rack into the machinery deck.
    with k.placed(at=(146/32,-130/32,-2.07),turn=39):
        b('well',0,0,-.146,8.85,3.8,2.52)
        b('hull',0,.085,2.218,8.38,3.286,.653,.139)
        for s in (-1,1):
            b('gunmetal',0,1.241*s,2.653,8.61,.511,.688,.073)
            b('dark',0,1.241*s,3.265,8.43,.234,.195,.02)
            k.drum(.149,7.88,n=10,at=(0,s*.784,2.876),
                   turn=(0,90,0),finish='steel')
        for x in (-3.765,-1.935,.874,3.693):
            b('slate',x,.067,2.735,.41,2.377,.398)
            b('dark',x,.062,3.072,.207,1.086,.143,0)
        b('gunmetal',-.52,0,2.775,2.491,1.252,.304,.106)
        for x in (-1.24,-.968,-.696,-.424,-.152,.12):
            b('hull',x,0,3.011,.124,.924,.117,0)
        for x in (-3.71,3.633):
            b('hull',x,0,1.882,.901,3.543,1.536,.162)
            b('slate',x,.038,3.281,.69,2.52,.23,.104)
    # Ring main along the back of the angled issue lockers. Closed end
    # castings socket into the rear wall and into each other at the corners.
    for i in (2,3,4,6,8,10):
        (x,y),(u,v)=RIM[i:i+2]
        with k.placed(at=((x+u)/64,-(y+v)/64,0),turn=degrees(atan2(y-v,u-x))):
            length=hypot(u-x,v-y)/32
            b('well',0,1.416,-2.11,length+.5,1.68,1.978)
            for j in range(2):
                k.drum(.168,length+.098,n=8,at=(0,1.132+.424*j,-.083),
                       turn=(0,90,0),finish='slate' if j==0 else 'dark')
            count=max(2,round(length/1.94))
            for j in range(count):
                x=(j-(count-1)/2)*length/count
                b('hull',x,1.413,-1.62,.415,1.555,2.114)
                b('gunmetal',x,1.206,.362,.27,1.028,.187)
                if i in (2,3,4,6):
                    b('gunmetal',x,.848,.221,.302,.42,1.674)
                    b('slate',x,.955,1.618,.419,.477,.183)
