"""Recessed roller bed, flush feed throats and load-bearing deck sheets."""

import numpy as np
from kit import surface
from kit.shapes import rect

# Structural seams follow the edges of the bays and turn at the loading apron.
SHEETS = [
    [(128,160),(176,112),(176,40),(424,40),(424,230),(356,298),(128,298)],
    [(424,40),(827,40),(827,238),(758,307),(644,307),(566,230),(424,230)],
    [(827,40),(1152,40),(1296,184),(1296,378),(1140,378),(1056,294),
     (884,294),(827,238)],
    [(128,298),(356,298),(424,230),(566,230),(644,307),(644,396),
     (448,396),(386,458),(256,458),(162,364),(128,364)],
    [(32,364),(162,364),(256,458),(256,588),(128,588),(32,588)],
    [(256,458),(386,458),(448,396),(448,556),(395,609),(256,609)],
    [(448,396),(600,396),(600,556),(448,556)],
    [(644,307),(758,307),(827,238),(884,294),(1056,294),(1140,378),
     (1140,484),(1088,536),(816,536),(746,606),(650,606),(600,556),
     (600,396),(644,396)],
    [(1140,378),(1296,378),(1296,812),(1160,948),(1118,948),
     (1118,804),(1088,774),(1088,536),(1140,484)],
    [(128,588),(256,588),(256,609),(395,609),(448,556),(600,556),
     (650,606),(650,735),(594,791),(215,791),(128,704)],
    [(650,606),(746,606),(816,536),(1088,536),(1088,774),(1118,804),
     (1118,948),(982,948),(982,1150),(746,1150),(746,948),(718,920),
     (718,803),(650,735)],
    [(215,791),(594,791),(650,735),(718,803),(718,920),(344,920)],
]
FEEDS = {0:(156,236,90), 1:(716,68,0), 8:(1268,620,90), 11:(496,892,0)}
FEET = [(176,40,198,72),(816,536,256,212),(448,284,152,112),
        (448,556,152,158),(894,214,220,82)]
FINISH = [0x788791,0x697C8B,0x536677,0x718493,0x647987,0x768894,
          0x81959E,0x6E8290,0x637886,0x6F808E,0x768591,0x607382]


def _contact(p):
    x, y = p[:,0]*32, -p[:,1]*32
    d = np.minimum.reduce([np.maximum(abs(x-a-w/2)-w/2,abs(y-b-h/2)-h/2)
                           for a,b,w,h in FEET])
    return np.clip((22-d)/24,0,1)**2


def _edge(p):
    x, y = p[:,0]*32, -p[:,1]*32
    d = np.minimum.reduce([y-40,1296-x,948-y+np.maximum(0,121-abs(x-864)),
                           x-128+np.maximum(0,112-abs(y-476)),
                           (x-y+576)*.71,(2108-x-y)*.71,(1112-x+y)*.71])
    return np.clip(1-d/94,0,1)**1.62


def _turn(p):
    x,y = p[:,0]*32-302, -p[:,1]*32-490
    r = np.hypot(x,y)
    arc = np.maximum(0,1-abs(r-112)/14)*np.clip((-y-35)/46,0,1)
    back = np.maximum(0,1-abs(r-76)/16)*np.clip((y-x-39)/52,0,1)
    return (arc+back)*np.clip(surface.noise(p,.64,22)*1.75-.32,0,1)


def _spill(p):
    # Oblique sodium footprints from the wall heads, sealed case and sill.
    # The reflected light under the south apron falls away before the liner.
    x,y = p[:,0]*32, -p[:,1]*32
    def beam(a,b,u,v,half):
        length = np.hypot(u,v)
        t = ((x-a)*u+(y-b)*v)/length**2
        d = abs((x-a)*v-(y-b)*u)/length
        f = np.clip(.46+t,.36,1.27)
        return np.maximum(0,1-((t-.53)/.62)**2-(d/half/f)**2)**1.5
    return np.maximum.reduce([beam(131,337,241,141,132),beam(910,289,-216,257,156),
                              beam(429,29,79,238,153),beam(1089,40,128,265,154),
                              beam(988,988,-194,-154,116),beam(1291,769,-145,-99,135)])


def build(k):
    for i, shape in enumerate(SHEETS):
        if i==6:
            with k.placed(at=(524/32,-476/32,0)):
                _liner(k)
            continue
        holes = []
        if i in FEEDS:
            x,y,a = FEEDS[i]
            w,d = (1.38,1.96) if a else (1.96,1.38)
            holes.append(rect(w,d,.092,x/32,-y/32))
            with k.placed(at=(x/32,-y/32,0),turn=a):
                _throat(k)
        if i==10:
            holes.append(rect(1.97,8.48,.085,924/32,-960/32))
            with k.placed(at=(924/32,-960/32,0)):
                _rollers(k)
        deck = k.plate([(x/32,-y/32) for x,y in shape], .29, holes=holes,
                       at=(0,0,-.29), r=0, edge=.025, wear=.37, finish='deck')
        surface.subdivide(deck, .57, above=-.001)
        surface.tint(deck, FINISH[i], lambda p: np.ones(len(p)), .84)
        surface.tint(deck, 0x1D374C, lambda p: surface.noise(p,.94,3), .28)
        surface.tint(deck, 0xDE9F5D, _spill, .59)
        surface.tint(deck, 0x364554, _turn, .72)
        surface.tint(deck, 0x233349, _edge, .66)
        surface.tint(deck, 0x102034, _contact, .88)
        surface.tint(deck, 0x172636, lambda p: -p[:,2]/.043, .88)

    # Pairs of captive lash points are set down at the deck level.
    for x,y,a in [(415,329,0),(415,672,0),(634,329,0),(634,672,0),
                  (901,323,90),(1108,323,90),(1127,548,0),(1127,733,0),
                  (817,859,90),(782,859,90),(258,143,90),(328,143,90)]:
        with k.placed(at=(x/32,-y/32,0),turn=a):
            k.plate(rect(.26,.465,.083),.088,at=(0,0,-.079),finish='dark')
            k.plate(rect(.103,.302,.042),.06,at=(0,0,-.039),finish='iron')


def _liner(k):
    # Same extrusion spacing as the torn load. The rib channels and cuffs
    # are sunk into a single sheet. Even the polished faces finish below zero.
    k.plate(rect(4.75,5,0),.202,at=(0,0,-.29),finish='dark')
    bed = k.plate(rect(4.72,4.981,.06),.127,at=(0,0,-.154),finish='liner')
    surface.subdivide(bed,.26,above=-.035)
    surface.tint(bed,0x243849,_contact,.94)
    surface.tint(bed,0x91A7AB,lambda p: surface.noise(p,.76,42),.34)
    for s in (-1,1):
        k.plate(rect(.26,5,0),.134,at=(s*1.73,0,-.15),finish='tread')
        k.plate(rect(.094,5,0),.102,at=(s*.88,0,-.118),finish='tread')
        for t in (-1,1):
            k.plate(rect(.19,.62,.034),.096,at=(s*1.73,t*2.19,-.101),finish='iron')
            k.plate(rect(.069,.92,.024),.08,at=(s*.88,t*2.04,-.085),finish='cold')


def _throat(k):
    k.plate(rect(2.07,1.48),.17,at=(0,0,-.42),finish='pad')
    for s in (-1,1):
        k.plate(rect(1.92,.17,.033),.282,at=(0,s*.60,-.312),finish='slate')
        k.plate(rect(.291,1.14,.026),.27,at=(s*.838,0,-.3),finish='iron')
        k.plate(rect(.118,.84,.026),.207,at=(s*.702,0,-.31),finish='ember')
        for x in (-.48,0,.48):
            k.plate(rect(.316,.069),.114,at=(x,s*.519,-.189),finish='ember')
    for x in (-.47,-.155,.155,.47):
        k.drum(.061,1.13,turn=(90,0,0),n=8,at=(x,0,-.135),finish='dark')


def _rollers(k):
    k.plate(rect(2.12,8.59),.221,at=(0,0,-.54),finish='pad')
    for s in (-1,1):
        k.plate(rect(.095,8.49),.387,at=(s*.95,0,-.38),finish='iron')
        k.plate(rect(.154,8.39),.325,at=(s*.827,0,-.39),finish='slate')
        k.plate(rect(1.864,.256,.04),.352,at=(0,s*4.113,-.37),finish='hull')
    for n in range(18):
        y = (n-8.5)*.443
        k.drum(.162,1.63,n=12,turn=(0,90,0),at=(0,y,-.149),finish='steel')
        for s in (-1,1):
            k.drum(.174,.135,n=10,turn=(0,90,0),at=(s*.714,y,-.167),finish='dark')
