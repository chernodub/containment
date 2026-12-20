"""Lift guides, depth collars and the two insulated risers inside the cut."""
from importlib import import_module
from math import atan2, degrees, hypot
from kit.shapes import rect

deck = import_module('overload-floor.parts.deck')


def build(k):
    def block(x,y,w,d,lo,hi,finish,group='static'):
        k.plate(rect(w/32,d/32,0),hi-lo,at=(x/32,-y/32,lo),finish=finish,
                group=group,edge=.017,wear=.67)

    # Inset wales change section at the thrust bearings. Depth stays visible
    # right through the drive slot where no conductor is in the way.
    for rim in (deck.BORE,deck.SLOT):
        wall = deck.path(rim)
        for depth,width,thick,colour in ((-.43,.086,.16,'race'),(-2.61,.14,.31,'shell'),
                                        (-5.85,.21,.17,'blued'),(-8.98,.14,.49,'hull')):
            k.plate(wall.inset(-.12),thick,holes=[wall.inset(width)],
                    at=(0,0,depth-thick),finish=colour,edge=0)
        for i in ((1,2,3,4,5,8,10,12,14) if rim is deck.BORE else (0,1,2,4,8,10)):
            a,b = rim[i]
            c,d = rim[(i+1)%len(rim)]
            w = hypot(c-a,d-b)
            with k.placed(at=((a+c)/64,-(b+d)/64,0), turn=degrees(atan2(b-d,c-a))):
                block(0,1,w-5,6,-5.85,-.54,'shell' if i%2 else 'race','reflect')
                block(0,4,w-13,4,-3.94,-1.13,'hull')
                block(0,6,w-18,3,-3.63,-1.32,'blued')
                block(0,5,w-14,4,-.92,-.72,'oxide')
                block(-w*.36,4,10,14,-13.93,-.33,'dark')
                block(-w*.36,10,4,6,-9.6,-.41,'iron')
                for level in (-.38,-3.92,-7.21):
                    block(-w*.36,6,14,18,level-.31,level,'violet','reflect')
                if i in (0,2,4,8):
                    block(1,7,w-22,4,-2.14,-1.75,'indigo')
                    block(1,9,w-25,2,-1.99,-1.89,'hot','seam')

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
