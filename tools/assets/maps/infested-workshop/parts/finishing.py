"""Spent tools, coiled swarf and the warm return pump below the sorting bed."""

from math import cos, sin, pi
from importlib import import_module

from kit.shapes import rect, _tube

brood = import_module('infested-workshop.parts.workholding')
point = brood.point


def seat(k, finish, x, y, w, d, z, top, radius=.018):
    return k.plate(rect(w/32,d/32,radius),top-z,at=point(x,y,z),finish=finish,wear=.82)


def pump(k):
    # A sunk helical drive in the kink of the south wall. The outside gallery
    # falls away behind the coaming, exposing the return from the shear.
    seat(k,'hull',746,893,151,64,-1.23,.14)
    seat(k,'pad',746,891,141,56,.106,.227)
    seat(k,'iron',746,915,143,6,.17,.48)
    for x in (692,787):
        seat(k,'deep',x,887,17,50,.19,.59,.071)
        seat(k,'jacket',x,888,11,45,.56,.67)
    with k.placed(at=point(743,891,.64),turn=(0,90,0)):
        k.drum(.22,4.27,n=12,finish='iron')
        for z,r,length,color in [(-1.89,.34,.49,'sea'),(-1.43,.284,.39,'steel'),
                                 (.98,.34,.41,'ochre'),(1.37,.42,.29,'steel'),
                                 (1.84,.525,.73,'deep'),(2.14,.493,.16,'slate')]:
            k.drum(r,length,at=(0,0,z),n=14,finish=color)
        path=[(.307*cos(t),.307*sin(t),-1.42+.080*t) for t in (i*.40 for i in range(72))]
        k.sweep(rect(.186,.106,0),path,finish='brass',chamfer=0)
    seat(k,'deep',745,866,118,12,.31,.59)
    seat(k,'rubber',741,865,85,10,.53,.66)
    seat(k,'warm',741,863,68,4,.619,.682)
    for x in (705,778):
        seat(k,'iron',x,865,5,15,.55,.72)
    brood.grip(k,[(814,889,.42),(805,878,.82),(793,872,.95),(778,866,.74),
                  (755,865,.69),(733,867,.508)],
                 [(821,902,.21),(806,906,.74),(789,908,.51),(775,897,.94),
                  (767,882,.66),(740,873,.46)],
                 [.21,.27,.25,.19,.105,.061],[1,2,4])
    # The three ferrules carry the pressure connection under the tool shelf.
    for x in (667,697,724):
        seat(k,'slate',x,60,21,17,.03,1.56)
        seat(k,'deep',x,67,17,6,.09,1.49)
        with k.placed(at=point(x,69,1.05),turn=(90,0,0)):
            k.drum(.243,.13,n=10,finish='dark')
            k.drum(.186,.154,n=10,finish='brass')
            k.drum(.118,.18,n=10,finish='rubber')
    brood.grip(k,[(724,69,1.05),(701,68,1.28),(687,68,1.27),
                  (673,67,1.17),(666,69,.81),(666,68,.08)],
                 [(719,65,2.28),(706,64,2.12),(690,64,1.91),
                  (659,67,1.41),(654,67,.67),(651,69,.09)],
                 [.1,.175,.192,.216,.187,.134],[1,3,4])


def pit(k):
    # The raised silver wear edge stays outside the precise five-sided hole.
    deck = import_module('infested-workshop.parts.deck')
    hole = deck.loop(deck.DROP)
    k.plate(hole.inset(-.194),.109,holes=[hole.inset(-.014)],at=(0,0,-.093),
            edge=.015,finish='dark')
    k.plate(hole.inset(-.093),.10,holes=[hole.inset(-.043)],at=(0,0,-.079),
            edge=.009,finish='steel')
    for x,y in [(399,678),(399,760),(499,681),(499,735),(413,783),(459,783)]:
        k.drum(.063,.097,n=6,at=point(x,y,-.028),finish='brass')
    # A short strip of severed runner has wedged itself behind the comb.
    for i in range(2):
        cord = [(422+i*4,656,.19),(423+i*4,666,.18),
                (423+i*4,673,-.17),(421+i*4,684,-.54)]
        k.add(_tube([point(*p) for p in cord],[.052,.065,.060,.036],7),
              finish='wax' if i else 'resin',group='lining')


def chips(k):
    # Tight, partly crushed spirals only under the jaws and the two ends of
    # the chip shear. The flatter turns have been crushed under boots.
    rng = k.random('filings')
    for x,y,count,metal in [(692,380,14,False),(536,384,9,True),(393,670,11,True),
                            (501,680,12,True),(678,658,13,False),(914,551,9,False),
                            (985,560,5,True),(1262,675,7,False)]:
        for _ in range(count):
            angle = rng.uniform(-pi,pi)
            dist = rng.uniform(4,26)
            u,v = x+dist*cos(angle),y+abs(dist*sin(angle))
            if 396 < u < 501 and 668 < v < 779 or abs(u-646)<21 or u>1277:
                continue
            if (v>536 and 939<u<984) or (u>663 and 602<v<648):
                continue
            r = rng.uniform(.042,.103)
            sweep = rng.uniform(3.1,8.8)
            curl = []
            for j in range(11):
                t = j*sweep/10
                a = angle+t
                curl.append((u/32+(r+.007*t)*cos(a),-v/32+(r+.007*t)*sin(a),
                             -.02+.021*sin(.51*t)+.001*t))
            k.sweep(rect(.035,.056,0),curl,chamfer=0,
                    finish=rng.choice(('steel','iron','brass') if metal else ('amber','wax','horn')))


def retainers(k):
    # Flush pull sockets at accessible corners, outside the lamp channels.
    for x,y in [(309,92),(507,92),(310,268),(509,268),(750,100),(889,99),
                (258,317),(447,317),(256,512),(446,512),(744,512),(949,512),
                (99,558),(315,558),(99,785),(315,785),(360,558),(572,558),
                (360,784),(573,784),(623,784),(806,784),(855,784),(1018,784),
                (1017,562),(1063,562),(1249,562),(881,886),(1063,886),
                (202,961),(373,961),(428,961),(644,961)]:
        seat(k,'grip',x,y,21,6,-.05,.011,.02)
        seat(k,'dark',x,y,13,3,-.03,.019,0)
        for side in (-1,1):
            k.drum(.044,.045,n=6,at=point(x+side*8,y,-.002),finish='iron')
    for x,y in [(62,342),(1060,174),(1158,764),(260,960)]:
        # Keep a generous sightline down the live hatch.
        for s in (-1,1):
            seat(k,'iron',x+24*s,y,3,51,-.04,.013)
            for t in (-1,1):
                seat(k,'jacket',x+24*s,y+22*t,6,6,-.044,.021)


def build(k):
    pump(k)
    pit(k)
    chips(k)
    retainers(k)
