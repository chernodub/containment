"""Sectioned feeder ducts, boot plates and condensate returns on the crew side."""

from math import atan2, degrees
import numpy as np
from kit import surface

# Plate index, then plan coordinates and full extents of the cover.
WINDOWS = {
    1: [(567,577,91,31), (179,593,80,31)],
    2: [(353,752,31,76)],
    3: [(353,885,31,98), (484,876,88,26)],
    4: [(894,209,71,26)],
}


def build(k):
    k.finishes.update({
        'feed': ('paint', 0xD2974D, 0xFAD69C),
        'rub': ('paint', 0x677076, 0xABACA4),
        'zinc': ('paint', 0x536573, 0x98B2B4),
        'frosted': ('glass', 0x355868, 0xA7CBD1),
        'pick': ('glow', 0x8BB6B3),
    })

    def lid(x,y,w,d,top,finish,cut=.04,base=-.085,edge=.009,group='static'):
        a,b = w/2,d/2
        cut = min(cut,a*.81,b*.81)
        if min(w,d) < .24:
            edge = 0
            profile = [(-a,-b),(a,-b),(a,b),(-a,b)]
        else:
            profile = [(-a,-b+cut),(-a+cut,-b),(a-cut,-b),(a,-b+cut),
                   (a,b-cut),(a-cut,b),(-a+cut,b),(-a,b-cut)]
        return k.plate(profile,top-base,r=0,edge=edge,finish=finish,wear=.37,
                       group=group,at=(x,y,base))

    def latch(x,y):
        lid(x,y,.29,.12,.021,'dark')
        lid(x,y,.19,.059,.034,'steel',.01)

    # Glass hatch with a pair of clamped, insulated waveguides continuing
    # beneath the adjacent removable lids. Width follows the step at the tee.
    def window(x,y,turn,length,width):
        a,b = length/64,width/64
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            lid(0,0,2*a-.04,2*b-.04,-.341,'pad',base=-.465)
            for s in (-1,1):
                u = s*(b-.04)
                lid(0,u,2*a+.13,.15,.009,'iron',base=-.382)
                lid(0,s*(b-.12),2*a-.03,.068,-.035,'rubber',base=-.376)
                lid(s*(a-.04),0,.162,2*b-.17,.018,'zinc',base=-.387)
                k.lathe([(0,0),(.108,0),(.108,2*a+.04),(0,2*a+.04)],sides=10,r=0,
                        at=(-a-.02,s*.142,-.222),turn=(0,90,0),finish='feed' if s==1 else 'enamel')
                for i in (-1,1):
                    k.lathe([(0,0),(.131,0),(.131,.14),(0,.14)],sides=10,r=0,
                            at=(i*(a-.35)-.07,s*.142,-.222),turn=(0,90,0),finish='steel')
                lid(s*(a-.63),0,.071,2*b-.17,-.065,'dark',base=-.377)
            port=lid(0,0,2*a-.11,2*b-.12,.002,'frosted',.068,base=-.059,group='ports')
            surface.subdivide(port,.165,above=.001)
            def glint(v):
                t = (v[:,0]-x/32)+.41*(v[:,1]+y/32)
                return .8*np.exp(-((t-.35)/.117)**2)+.46*np.exp(-((t-.68)/.07)**2)
            surface.tint(port,0xC6EEF6,glint)
            for s in (-1,1):
                lid(0,s*(b-.004),.34,.138,.023,'slate')
                lid(0,s*(b-.004),.22,.056,.037,'brass')

    for windows in WINDOWS.values():
        for x,y,w,d in windows:
            window(x,y,90 if d>w else 0,max(w,d),min(w,d))

    def trunk(x,y,turn,length,face,width=38):
        w,d=length/32,width/32
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            lid(0,0,w+.022,d,-.002,'iron',.05)
            lid(0,0,w-.048,d-.095,.008,face,.112)
            for s in (-1,1):
                latch(s*(w/2-.28),.325*d)
            for i in (-1,0,1):
                lid(0,i*.112,w-.61,.066,.028,'dark',.023)
    for x,y,turn,length,face in [
        (81,593,0,115,'slate'),(241,593,0,44,'tread'),
        (468,577,0,107,'rub'),(644,577,0,63,'slate'),
        (353,677,90,74,'slate'),(353,813,90,46,'rub'),
        (353,984,90,100,'tread'),(406,876,0,68,'slate'),
        (550,876,0,44,'rub'),(554,934,90,78,'slate'),
        (829,209,0,59,'tread'),(953,209,0,47,'slate')]:
        trunk(x,y,turn,length,face,33 if y in (209,876,934) else 38)

    # Threshold drain cassettes on actual wall runs. Brass end retainers
    # get the most wear where the strainer slides out of the side rail.
    def drain(a,b,n,lit=False):
        x,y=a
        u,v=b
        w=((u-x)**2+(v-y)**2)**.5/32
        with k.placed(at=((x+u)/64,-(y+v)/64,0),turn=degrees(atan2(y-v,u-x))):
            lid(0,0,w,.483,.001,'dark',.076)
            lid(0,0,w-.14,.332,.013,'pad',.055)
            pitch = (w-.36)/n
            for i in range(n):
                lid((i-(n-1)/2)*pitch,0,pitch*.45,.314,.025,'iron',.01,edge=0)
            for s in (-1,1):
                lid(s*(w/2-.136),0,.114,.409,.032,'brass')
                if lit:
                    lid(s*(w/2-.47),.186,.47,.091,.029,'pick')
    for args in [
        ((128,360),(282,360),20), ((305,360),(478,360),22,True),
        ((517,420),(547,502),13), ((1103,87),(1103,223),18,True),
        ((815,161),(889,87),14), ((1055,295),(1055,353),9),
        ((226,937),(121,937),15,True), ((105,922),(45,862),11),
        ((268,951),(268,1024),10), ((451,951),(451,1024),10),
        ((496,956),(533,956),5), ((575,956),(629,956),7,True),
        ((796,915),(796,1006),12), ((1036,813),(1036,878),8),
        ((41,512),(41,566),7), ((41,633),(41,764),16)]:
        drain(*args)

    # Metal splices on replaced panels, keyed into adjoining parts at
    # staggered distances. The watch-side mat has compressed corner pads.
    for x,y,turn,w,d,mat in [
        (206,755,0,123,93,'zinc'),(237,887,0,116,76,'rub'),
        (104,682,0,72,61,'slate'),(453,754,0,129,90,'rub'),
        (575,752,0,109,91,'zinc'),(470,411,0,78,86,'zinc'),
        (227,425,0,141,87,'rub'),(367,425,0,119,87,'zinc'),
        (997,146,0,121,69,'zinc'),(1029,214,0,78,59,'rub'),
        (928,298,0,126,66,'zinc'),(856,873,90,126,81,'rub'),
        (884,982,90,78,70,'zinc'),(1081,1020,90,85,51,'zinc')]:
        with k.placed(at=(x/32,-y/32,0),turn=turn):
            a,b=w/64,d/64
            lid(0,0,2*a,2*b,-.002,'dark',.21)
            p=lid(0,0,2*a-.083,2*b-.085,.009,mat,.197,edge=.021,group='satin')
            surface.subdivide(p,.37,above=.006)
            surface.tint(p,0x202B33,lambda v: surface.noise(v,1.3,1),.43)
            for s in (-1,1):
                latch(s*(a-.37),s*(b-.419))
            if x in (237,453,997,367,856):
                # Covers over the filters draw air through a raised lip.
                # A shallow drip pocket runs down the opposite side.
                lid(0,b-.21,w/32-.41,.27,.019,'tread')
                for i in range(3):
                    lid(-.16,b-.29+i*.083,w/32-.91,.042,.032,'iron')
                lid(a-.347,b-.207,.18,.23,.041,'brass')
                for j in range(4):
                    lid(-a+.41+j*.227,-b+.168,.106,.134,.029,'rubber')
            surface.tint(p,0x243141,lambda v: surface.noise(v,.59,12),.37)
            if x in (453,470,1029):
                # Bright splice over a chipped service edge. Countersunk
                # screws and a darker return where the plate was cut.
                lid(a-.146,-.147,.226,1.02,.022,'iron',.05)
                lid(a-.119,-.147,.114,.87,.036,'rub')
                for i in (-1,1):
                    lid(a-.12,-.147+i*.345,.073,.085,.047,'brass')

    # Split drain joint and broad elbow at the aft writing bench.
    for x,y in [(554,889),(373,875),(966,209)]:
        with k.placed(at=(x/32,-y/32,0)):
            lid(0,0,.98,.79,.026,'dark',.15)
            lid(0,0,.87,.7,.038,'zinc',.12)
            k.lathe([(0,0),(.262,0),(.262,.084),(.198,.084),(.198,.063),(0,.063)],
                    sides=12,r=0,at=(0,0,-.021),finish='iron')
            lid(0,0,.28,.085,.078,'brass')

    # The strain coupler at the west plug carries the input behind the
    # coaming. Recessed conductors enter below the sightline.
    with k.placed(at=(24/32,-593/32,0)):
        lid(-1.32,0,2.52,2.18,1.11,'hull',.24,base=-1.24)
        lid(-1.29,0,2.47,1.98,1.17,'slate',.18,base=.99)
        for side in (-1,1):
            lid(-1.34,.76*side,2.13,.205,1.26,'iron')
            for x in (-2.15,-.49):
                lid(x,.76*side,.36,.38,1.32,'brass')
        for i,finish in enumerate(('feed','enamel')):
            y=-.255+i*.51
            for x,r,l,f in [(-2.51,.236,2.27,finish),(-2.24,.272,.24,'steel'),
                            (-1.71,.245,.13,'dark'),(-.74,.277,.28,'steel')]:
                k.lathe([(0,0),(r,0),(r,l),(0,l)],sides=12,r=0,
                        at=(x,y,1.185),turn=(0,90,0),finish=f)
        lid(-.269,0,.49,1.35,1.487,'dark',.1)
        lid(-.26,0,.22,.93,1.52,'live',group='reply')
