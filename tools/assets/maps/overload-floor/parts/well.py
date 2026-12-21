"""Lift guides, depth collars and the two insulated risers inside the cut."""
from importlib import import_module
from math import atan2, degrees, hypot
from kit.shapes import rect

blank = import_module('overload-floor.parts.stock').blank

deck = import_module('overload-floor.parts.deck')


def build(k):
    def block(x,y,w,d,lo,hi,finish,group='static'):
        k.add(blank(rect(w/32,d/32,0),hi-lo),at=(x/32,-y/32,lo),finish=finish,group=group)

    # Inset wales change section at the thrust bearings. Depth stays visible
    # right through the drive slot where no conductor is in the way.
    for rim in (deck.BORE,deck.SLOT):
        wall = deck.path(rim)
        for depth,width,thick,colour in ((-.43,.086,.16,'race'),(-2.61,.14,.31,'shell'),
                                        (-5.85,.21,.17,'blued'),(-8.98,.14,.49,'hull')):
            k.add(blank(wall.inset(-.12),thick,[wall.inset(width)]),
                  at=(0,0,depth-thick),finish=colour)
        for i in ((1,2,3,4,5,8,10,12,14) if rim is deck.BORE else (0,1,2,4,8,10)):
            a,b = rim[i]
            c,d = rim[(i+1)%len(rim)]
            w = hypot(c-a,d-b)
            with k.placed(at=((a+c)/64,-(b+d)/64,0), turn=degrees(atan2(b-d,c-a))):
                block(0,1,w-5,6,-5.85,-.54,'shell' if i%2 else 'race','reflect')
                block(0,4,w-13,4,-3.94,-1.13,'hull')
                # Pressed cross stays sit forward of a black cavity. The
                # lower spar passes behind the upper one at the knuckle.
                if i < 6:
                    block(1,6,w-16,3,-3.9,-.88,'night')
                    for hand,v in ((-1,9),(1,12)):
                        run = (w-15)/32
                        length = hypot(run,2.77)
                        tilt = hand*degrees(atan2(run,2.77))
                        with k.placed(at=(.043,-v/32,-2.36),turn=(0,tilt,0)):
                            block(0,0,5,3.8,-length/2,length/2,'iron' if hand>0 else 'grate')
                    block(1.38,11,11,9,-2.54,-2.18,'blued')
                    block(1.38,15,6,3,-2.45,-2.27,'brass')
                    for level in (-3.82,-.96):
                        block(1,8,w-12,11,level-.12,level+.12,'shell')
                        block(1,13,w-19,4,level-.07,level+.07,'iron')
                else:
                    block(0,6,w-18,3,-3.63,-1.32,'blued')
                block(0,5,w-14,4,-.92,-.72,'oxide')
                block(-w*.36,4,10,14,-13.93,-.33,'dark')
                block(-w*.36,10,4,6,-9.6,-.41,'iron')
                for level in (-.38,-3.92,-7.21):
                    block(-w*.36,6,14,18,level-.31,level,'violet','reflect')
                if i in (0,2,4,8):
                    block(1,7,w-22,4,-2.14,-1.75,'indigo')
                    block(1,9,w-25,2,-1.99,-1.89,'hot','seam')
                    block(1,8,w-18,6,-3.68,-3.46,'hot','seam')

    # Two hoses return from the northern motor, one with an old amber repair.
    for x, direction in ((614,1),(718,-1)):
        block(x,482,37,22,-1.24,-.32,'indigo')
        block(x,489,35,13,-1.16,-.52,'ceramic','reflect')
        block(x,490,30,15,-.94,-.68,'blued')
        for side,finish in ((-1,'copper'),(1,'linen')):
            a = x+side*7
            b = a+direction*15
            k.pipe([(a/32,-490/32,-.82),(a/32,-511/32,-.82),
                    (a/32,-511/32,-2.91),(b/32,-511/32,-3.61),
                    (b/32,-511/32,-6.46),(b/32,-474/32,-6.46)],
                   radius=.14,n=10,bend=.24,finish=finish,detail='steel',ends=('swage',None))
            block(a,497,12,11,-1.02,-.64,'brass')
            if side==1 and x==614:
                for i in range(4):
                    block(a,511,11,11,-2.28+i*.16,-2.15+i*.16,'oxide' if i else 'brass')
        for u,level in ((x,-2.64),(x+15*direction,-4.7)):
            block(u,495,31,37,level-.19,level,'shell')
            block(u,515,32,7,level-.24,level+.04,'edge','reflect')

    # The lower return of the lift wraps behind the spindle. Look past
    # the yokes into four pockets of light between the iron straps.
    with k.placed(at=(626/32,-598/32,0)):
        for start,end in ((34,72),(82,112),(122,149),(206,237),(250,294),(306,335)):
            with k.placed(turn=start):
                arc=end-start
                for r,R,z,t,finish,group in (
                        (2.26,3.8,-6.84,-5.22,'ash','static'),
                        (2.44,3.54,-5.39,-4.88,'indigo','static'),
                        (2.74,3.36,-5.03,-4.71,'blued','static'),
                        (2.40,2.63,-5.13,-4.80,'hot','seam'),
                        (3.03,3.34,-4.86,-4.63,'copper','static')):
                    k.lathe([(r,z),(R,z),(R,t),(r,t)],arc=arc,sides=7,
                            r=0,finish=finish,group=group)
            for a in (start+3,end-3):
                with k.placed(turn=a):
                    block(97,0,43,9,-5.45,-4.55,'iron')
                    block(105,0,14,11,-4.88,-4.46,'ceramic','reflect')
                    block(105,0,6,6,-4.61,-4.38,'dark')

    # Grab the two deep ways of the parked shield. Steel cheeks wrap
    # around a bronze journal. Two loaded stops bear on the upper rail.
    for x,y,angle in ((490,575,14),(795,499,22),(444,273,32),(539,242,-19)):
        with k.placed(at=(x/32,-y/32,0),turn=angle):
            block(0,0,24,31,-5.4,-1.23,'indigo')
            block(0,0,20,29,-1.61,-.94,'grate')
            for u in (-8,8):
                block(u,0,7,30,-1.33,-.80,'iron')
                block(u,9,7,10,-1.21,-.74,'brass')
            k.pipe([(-.37,-.31,-.92),(.37,-.31,-.92)],.122,n=10,
                   finish='copper',ends=(None,None))

    # The return pipes run past a row of caged heaters on the lower
    # bulkhead. Their full-height webs are tied to the bearing feet.
    for x in (614,718):
        block(x,502,31,9,-3.51,-1.23,'ash')
        block(x,506,26,6,-3.02,-1.36,'hot','seam')
        for s in (-1,1):
            u=x+s*13
            block(u,506,5,10,-3.46,-1.213,'iron')
            block(u,507,4,12,-2.36,-2.12,'copper')
        for z in (-1.5,-2.26,-2.78):
            block(x,513,31,7,z-.085,z+.043,'blued')
            block(x,519,14,7,z-.115,z+.09,'grate')
            block(x,522,5,3,z-.069,z+.04,'brass')

    # Rear of the two opposed saddles, just visible beyond the holding
    # pins. The illuminated bellows sit behind the dark thrust plates.
    for sign,level in ((-1,-.932),(1,-2.265)):
        u=626+sign*114
        block(u,602,28,40,level-2.85,level-.85,'shell')
        block(u,622,26,8,level-2.58,level-1.11,'hot','seam')
        for i in range(4):
            h=level-2.59+i*.431
            block(u,623,30,13,h-.095,h+.087,'iron')
        block(u,628,6,6,level-2.84,level-.928,'indigo')
