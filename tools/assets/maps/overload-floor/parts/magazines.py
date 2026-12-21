"""Two flush inspection bays on the outer ends of the shield ways."""
from importlib import import_module

from kit.shapes import arc, circle, outline, rect
from kit import surface

blank = import_module('overload-floor.parts.stock').blank
PITCH = 14.6  # Same seat, catch centres and spring pitch as the Annulus.
STORES = [(6,420,669,145,5),(4,715,679,-87,4)]


def sector(r, R, a, b):
    n = max(3,round((b-a)/4))
    return outline(arc(0,0,R/32,a,b,n)+arc(0,0,r/32,b,a,n),0)


def sockets():
    for panel,x,y,start,count in STORES:
        track = sector(114,177,start-3,start+count*PITCH+3)
        yield panel,track.moved(x/32,-y/32,0)


def build(k):
    def plate(loop,z,top,tone,group='trim',edge=0):
        with k.placed(at=(0,0,z)):
            if not edge:
                return k.add(blank(loop,top-z),finish=tone,group=group)
            return k.plate(loop,top-z,edge=edge,finish=tone,group=group)

    def bar(x,y,w,d,z,top,finish,group='trim'):
        plate(rect(w/32,d/32,0,x/32,y/32),z,top,finish,group)

    for panel,x,y,start,count in STORES:
        with k.placed(at=(x/32,-y/32,0)):
            end = start+count*PITCH
            # Lower bearing rails pass through a succession of dark webbed
            # pockets. The fingers of the hook reach underneath the enamel.
            for r,R,z,t,finish in ((122,166,-.563,-.412,'ash'),(122,131,-.45,-.29,'iron'),
                                   (158,168,-.46,-.325,'copper'),(165,169,-.36,-.21,'brass')):
                plate(sector(r,R,start-2,end+2),z,t,finish)

            for i in range(count):
                with k.placed(turn=start+(i+.5)*PITCH):
                    port=(i==1 or i==4) if panel==6 else i==2
                    plate(sector(125,165,-7.21,7.21),-.369,-.216,'pad')
                    plate(sector(127,164,-6.84,6.84),-.244,-.187,
                          'liner' if port else ('lilac' if i%2 else 'edge'),'reflect',.013)
                    if port:
                        bar(142,0,23,26,-.231,-.166,'night')
                        for u,f in ((137,'copper'),(147,'cold')):
                            k.pipe([(u/32,-.39,-.188),(u/32,.39,-.188)],.089,
                                   n=10,ends=(None,None),finish=f,group='trim')
                            for sign in (-1,1):
                                bar(u,sign*10,8,4,-.23,-.087,'steel')
                    else:
                        # Stamped rebate, heel and two shallow stiffening folds.
                        cheek=[(132,-10),(143,-12),(152,-8),(152,8),(143,12),(132,10)]
                        land=plate(outline([(u/32,v/32) for u,v in cheek],.042),
                                   -.22,-.159,'violet' if i%2 else 'ceramic','trim',.013)
                        surface.tint(land,0x44355a,lambda p: surface.noise(p,.9,i+4),.49)
                        for s in (-1,1):
                            bar(142,s*7,16,2,-.174,-.116,'satin')
                    for s in (-1,1):
                        bar(128,10*s,6,6,-.262,-.14,'iron')
                    k.pipe([(128/32,-.277,-.136),(128/32,.277,-.136)],
                           .043,n=8,ends=(None,None),finish='steel',group='trim')
                    bar(158.6,0,8,19,-.202,-.151,'night')
                    bar(158.6,-1.5,4,13,-.173,-.121,'steel')
                    bar(158.6,5.5,5,4,-.136,-.092,'conductor')

            for i in (0, count//2, count):
                with k.placed(turn=start+i*PITCH):
                    bar(145,0,60,3.8,-.064,.022,'iron')
                    for r in (116,175):
                        bar(r,0,10,14,-.126,.04,'dark')
                        plate(circle(.094,r/32,0,6),-.018,.054,'steel')

    # The low eastern rack is pulled radially, by a pair of dogs anchored
    # to the lower return. The slot in each heel exposes the hot bearing.
    with k.placed(at=(715/32,-679/32,0)):
        for angle,r in ((-48,32),(-68,47)):
            with k.placed(turn=angle):
                # Each socket cantilevers over the cut on a deep sill,
                # bolted into the steel throat below the brass lip.
                k.add(blank(rect(48/32,17/32,0),1.02),at=((r+20)/32,0,-1.136),finish='shell')
                k.add(blank(rect(31/32,13/32,0),.34),at=((r+13)/32,0,-.441),finish='iron')
                bar(r+8,0,20,20,-.26,-.013,'indigo')
                mid=(r+117)/2
                bar(mid,0,119-r,14,-.138,.037,'pad')
                bar(mid,0,117-r,10,-.04,.048,'grate')
                bar(mid,0,113-r,4,-.052,.059,'brass')
                for u in (r+8,110):
                    bar(u,0,17,19,-.146,.073,'blued')
                    bar(u,0,11,14,-.073,.085,'ceramic','reflect')
                    bar(u,0,5,9,-.096,.097,'iron')
                bar(r+19,0,5,8,-.095,.071,'hot','seam')
