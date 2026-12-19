"""Interlocking vault casings, the two continuous striker beams and the intake."""

from math import atan2, degrees, hypot, tan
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
    k.plate(rect(57,44,0), .32, at=(19,-14,-2.36), finish='hull')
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
            k.plate(outline,h+2.12,r=0,edge=.028,at=(0,0,-2.12),finish='hull')
            lo,hi = start+max(.04,-left*d),end-max(.04,-right*d)
            with k.placed(at=((lo+hi)/2,0,0)):
                if face:
                    _striker(k,hi-lo)
                elif i==15:
                    _intake(k,hi-lo)
                else:
                    _skin(k,hi-lo,h,high,i)
                _service(k,hi-lo,d,i)


def _striker(k,length):
    """Same rolled section, grommet and anchor keys on both impact walls."""
    b = _pads(k)
    b('dark',0,.473,-.22,length,.843,.965,.078)
    b('gunmetal',0,.412,.145,length-.09,.772,.649,.08)
    b('slate',0,.290,.648,length-.16,.568,.215,.067)
    b('steel',0,.060,.756,length-.28,.12,.143)
    b('dark',0,.807,.545,length-.17,.13,.281)
    for s in (-1,1):
        with k.placed(at=(s*(length/2-.377),0,0)):
            b('gunmetal',0,.598,-.29,.768,1.227,1.184,.073)
            b('pearl',0,.493,.724,.434,1.048,.221,.07)
            for y in (.212,.748):
                k.drum(.123,.071,n=10,at=(0,y,.946),finish='rubber')
                k.drum(.079,.093,n=6,at=(0,y,.981),finish='steel')
            b('steel',0,1.072,.657,.264,.378,.186)


def _skin(k,length,h,high,index):
    b = _pads(k)
    # Backing heat sink, one scarfed armour plate per structural bay and projecting web.
    count = max(1,round(length/3.2))
    w = length/count
    b('dark',0,.174,-.082,length,.32,.318)
    b('slate',0,.408,h-.127,length-.035,.766,.224,.056)
    b('gunmetal',0,.527,h+.04,length-.21,.348,.112,.069)
    for i in range(count):
        x = w*(i+.5)-length/2
        if high:
            b('gunmetal',x,.213,.211,w-.079,.34,h-.38,.094)
            b('slate',x,.064,.386,w-.412,.124,h-.788,.056)
            b('steel',x,.063,h-.369,w-.374,.117,.086)
        if i or not high:
            u=x-w/2+.18
            b('dark',u,.432,-.29,.366,.901,h+.464,.045)
            b('slate',u,.262,h-.022,.295,.615,.235,.054)
            b('steel',u,.225,h+.178,.166,.117,.064)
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


def _service(k,length,d,index):
    """A pair of jacketed pipes socketed in saddles below the outer casing."""
    b = _pads(k)
    b('hull',0,d+.24,-2.09,length,.69,1.246,.065)
    for y,r in ((d+.27,.153),(d+.613,.102)):
        k.sweep(round_bar(r,n=8),[(-length/2+.065,y,-.762),
                (length/2-.065,y,-.762)],finish='dark' if index%2 else 'gunmetal')
    for s in (-1,1):
        b('hull',s*(length/2-.144),d+.302,-2.11,.34,.977,1.601,.038)
        b('slate',s*(length/2-.144),d+.346,-.604,.29,.813,.161)
    # Buttresses over the lower service deck interrupt the outboard silhouette.
    if index in (0,2,3,6,7,8,11,14,15):
        for s in (-1,1):
            x=s*(length/2-.57)
            b('gunmetal',x,d+1.01,-2.14,.62,2.21,.66,.132)
            b('slate',x,d+1.58,-1.59,.32,.96,.238,.066)
            b('dark',x,d+1.79,-1.48,.46,.184,.22)
