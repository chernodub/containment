import sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from kit41 import RoomKit

k = RoomKit("freight-hold", dict(shell=0x6f6660, dark=0x373f43, edge=0x898277,
    restraint=0x746044, tire=0x192329, enamel=0xEE9332, glass=0x21435A,
    marker=0xF5D391, signal=0xFFD578, paint=0x6e7d83))
for i,(x,y,w,d) in enumerate([(560,160,320,160),(470,848,300,64),(1140,360,120,240)]):
    k.base(x,y,w,d,height=18)
    along_x=w>d
    for n in (-1,0,1):
        cx=x+(n*w*.30 if along_x else 0)
        cy=y+(0 if along_x else n*d*.30)
        width=w*(.272 if along_x else .82)
        depth=d*(.83 if along_x else .271)
        k.box(cx,cy,31,width,depth,27,"paint" if n else "shell",3)
        for offset in (-.36,.36): k.box(cx+width*offset,cy,45,4,depth-2,4,"edge")
        k.box(cx,cy,45,width*.54,depth*.46,2,"restraint",1)
        k.panel(cx,cy+depth*.32,47,min(width*.48,27),min(depth*.22,13))
    k.asset(f"tow-locked-container-{i}")
# Dock tractor at a dead stop, boom foot on the south bed. Pulled back
# from the booth to leave the long western tow lane wide enough to turn.
k.box(807,483,15,196,86,24,"tire",5)
k.box(807,483,25,192,92,16,"enamel",4)
for y in (437,529):
    for x in (736,808,872):
        k.rod((x,y-9,17),(x,y+9,17),17,"tire",16)
        k.rod((x,y-10,17),(x,y+10,17),10,"edge",12)
        k.rod((x,y-11,17),(x,y+11,17),6,"enamel",10)
        for off in (-10,0,10):
            k.box(x+off,y,32-abs(off)*.31,5,19,6,"dark",1)
    k.box(807,y,34,182,14,6,"paint",2)
    for x in (729,886):
        k.box(x,y,37,22,10,4,"marker",.8)
# Raked cab. The windshield is recessed behind an exposed roll cage.
k.sloped_box(748,483,46,66,80,30,50,68,"glass",shift_x=6,bevel=3,role="glass")
k.box(754,483,61,53,71,7,"enamel",2)
k.box(756,483,65,41,50,4,"paint",1)
for y in (449,517):
    k.rod((716,y,32),(731,y,63),3,"edge")
    k.rod((731,y,63),(779,y,63),3,"edge")
    k.rod((779,y,63),(785,y,30),3,"edge")
    k.box(714,y,30,8,19,10,"tire",1.5)
    k.box(712,y,32,7,12,6,"signal",1,role="emissive")
for y in range(469,502,7):
    k.box(756,y,67,29,3,3,"dark",.6)
# Powered cable capstan, twin ratchet housings and rising amber beacon.
k.box(842,483,33,116,79,6,"dark",2)
for y in (453,513):
    k.box(854,y,45,55,12,25,"enamel",2.5)
k.rod((854,451,49),(854,515,49),16,"tire",16)
for y in range(460,508,5):
    k.rod((854,y,49),(854,y+3,49),17.8,"restraint",16)
for y in (461,505):
    k.rod((854,y-2,49),(854,y+2,49),22,"edge",16)
for y in (454,507):
    k.rod((805,y,31),(805,y,43),13,"edge",12)
    k.rod((805,y,41),(805,y,46),10,"tire",12)
k.rod((770,460,63),(770,460,69),6,"dark",10)
k.rod((770,460,67),(770,460,75),4.6,"signal",10,role="emissive")
k.asset("tow-tractor")
k.base(366,458,97,39,height=21)
k.rod((329,459,29),(402,459,29),14,"restraint")
for x in (331,397): k.rod((x,459,29),(x+4,459,29),17,"edge")
# Load receipt clipped to the foot of the restraint drum.
k.box(372,472,23,19,11,1,"edge",0,-.09)
for x in (365,370,376): k.box(x,472,23.8,1,7,.3,"dark",0)
k.box(381,476,25,6,4,2,"restraint",0)
k.asset("port-tow-restraint")
k.base(474,447.5,110,69,height=15)
k.box(460,445,26,73,49,24,"paint",4,.07)
for y in (431,459):
    k.box(457,y,39,69,4,3,"edge",1,.07)
k.rod((489,447,29),(516,447,29),17,"restraint")
for x in (490,512): k.rod((x,447,29),(x+3,447,29),19,"edge")
k.plate([(493,430,38),(517,439,42),(522,463,34),(506,449,37)],"restraint")
k.panel(463,440,40,22,15)
k.asset("sprung-restraint-carriage")
k.save()
