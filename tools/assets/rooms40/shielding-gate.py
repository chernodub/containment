import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from kit import Kit

kit = Kit("shielding-gate", dict(shell=0x5e657b, edge=0x8b8a98, recess=0x34384e,
    steel=0x707c8c, safety=0x9a8054, readout=0x806c93, scar=0x9c9ba0, lens=0xA099FF, porcelain=0xACB4C7, copper=0xB37A51))

def carriage(x,y,w,d):
    kit.box(x,y,12,w-4,d-4,24,"shell",4)
    for offset in (-.30,.30):
        kit.box(x+w*offset,y,30,w*.18,d-12,18,"recess",2)
        kit.box(x+w*offset,y,40,w*.09,d-14,5,"edge",1)
    kit.box(x,y+2,38,w*.38,d*.76,15,"steel",5)
    for i in range(5):
        kit.box(x,y+(i-2)*d*.14,46,w*.42,4,2,"edge")
    kit.box(x,y+d*.41,38,w*.36,12,4,"recess")
    kit.box(x,y+d*.41,40,w*.27,7,1,"readout",0)

for index,(x,y,w,d) in enumerate([(460,210,200,260),(704,80,288,160),(978,750,140,260)]):
    carriage(x,y,w,d)
    if index != 1:
        # Field winding and alternating dielectric shutters facing the two
        # ends of the crossing. The torn shutter lies on the floor below.
        face = 1 if index==0 else -1
        cy = y+face*61
        for low,high,r,bore,color in [(24,51,60,37,"recess"),(46,57,56,35,"steel"),
                                      (54,64,48,29,"copper"),(60,68,42,27,"recess")]:
            kit.rod((x,cy,low),(x,cy,high),r,color,32,inner=bore)
        kit.rod((x,cy,40),(x,cy,61),31,"recess",32)
        kit.rod((x,cy,60),(x,cy,66),24,"lens",32,inner=18,role="emissive")
        for offset in (-19,0,19):
            kit.rod((x+offset,cy-45,64),(x+offset,cy+45,64),4,"steel",10)
        for hand in (-1,1):
            for n in range(5):
                tx,ty=x+hand*47,cy+(n-2)*17
                kit.sloped_box(tx,ty,64,29,14,31,16,11,"porcelain",
                               shift_x=-hand*4,angle=hand*(n-2)*.12)
                kit.box(tx-hand*4,ty,80,10,5,4,"lens",.5,role="emissive")
            # Bus bars return to the aft expansion pack.
            tx=x+hand*26
            kit.rod((tx,y-face*101,48),(tx,cy-face*37,48),6,"copper")
            for n in range(5):
                ty=y-face*(19+n*17)
                kit.rod((tx,ty,48),(tx,ty+6,48),9,"edge")
            kit.box(tx,y-face*98,37,35,28,38,"shell",3)
            kit.box(tx,y-face*98,56,23,13,5,"recess")
    kit.asset(f"shield-machinery-{index}")
# The two disconnected raised pieces fill the L-shaped incident blockers.
kit.box(478,328,10,151,26,20,"recess",2)
for y in (320,335):
    kit.box(478,y,21,149,4,6,"edge",1)
kit.box(407.5,418,10,59,176,20,"shell",2)
kit.box(405,379,31,46,94,32,"steel",3)
kit.box(411,449,42,42,99,26,"edge",4,angle=.08)
for y in (411,428,445,462,479):
    kit.box(410,y,56,36,4,2,"recess",0,angle=.08)
kit.plate([(388,393,49),(429,402,49),(421,415,54),(412,419,56),(399,414,55),(387,408,54)],"scar")
for x in (389,429):
    kit.rod((x-3,380,25),(x+3,380,25),9,"recess")
    kit.rod((x-3,398,25),(x+3,398,25),9,"steel")
kit.box(413,487,55,23,8,2,"safety",0)
# Cutaway of the failed linear motor, above the exposed slide.
kit.box(477,328,21,109,14,6,"shell")
for i in range(7):
    kit.box(441+i*12,328,25,7,17,7,"copper")
kit.box(536,328,23,23,23,18,"steel",2)
kit.box(536,328,32,13,12,4,"recess")
kit.box(536,328,34,10,5,3,"lens",.3,role="emissive")
kit.asset("jammed-shield-leaf")
kit.save()
