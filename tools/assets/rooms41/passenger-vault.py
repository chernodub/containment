import sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from kit41 import RoomKit

k = RoomKit("passenger-vault", dict(shell=0x526575, dark=0x2a3e4c, edge=0x7c9ca2,
    ceramic=0x79919c, signal=0x63aab0, badge=0xb4894c, vitals=0x6CE7DB, standby=0xFFAB54))
def coffins(x,y,w,d):
    k.base(x,y,w,d,height=16)
    for side in (-1,1):
        cx=x+side*w*.25
        k.box(cx,y,25,w*.43,d*.84,23,"ceramic",5)
        k.box(cx,y-d*.10,37,w*.32,d*.41,4,"dark",3)
        k.box(cx,y-d*.10,39.4,w*.29,d*.37,1.6,"edge",2)
        k.panel(cx,y+d*.22,38,19,min(16,d*.20))
        k.box(cx,y+d*.34,37,w*.25,3,3,"badge",0)
        # Recessed pressure window and four retaining dogs.
        k.box(cx,y-d*.1,40,w*.24,d*.32,4,"dark",2)
        for hand in (-1,1):
            k.box(cx+hand*w*.105,y-d*.1,42,3,d*.25,3,"vitals",.3,role="emissive")
            for end in (-1,1):
                k.box(cx+hand*w*.176,y+end*d*.24,37,7,10,7,"edge",1)
        k.rod((cx,y-d*.10,40),(cx,y-d*.10,45),10,"edge",16,inner=7)
        k.rod((cx,y-d*.1,40),(cx,y-d*.1,44),7.8,"shell",16)
for index,(x,y,w,d) in enumerate([(420,190,200,140),(780,190,200,140),(600,570,160,100)]):
    coffins(x,y,w,d); k.asset(f"passenger-block-{index}")
k.base(1154,499,90,38,height=23)
for x in (1125,1154,1183):
    k.panel(x,500,26,20,17)
k.asset("transfer-hub")
k.base(600,500,70,31,height=22)
k.panel(600,500,24,56,16)
# Personal cup with a dark recess beside the shift reader.
k.rod((622,495,25),(622,495,32),4,"ceramic",8)
k.rod((622,495,32),(622,495,33),3,"dark",8)
k.rod((625,495,30),(630,495,29),.9,"edge",6)
k.rod((630,495,29),(626,495,26),.9,"edge",6)
k.asset("medical-log")
# A single transfer rack buckled at its hinge, confined to the two blocked patches.
for y in (532,601):
    k.rod((315,y,5),(327,y,29),2.7,"dark",8)
    k.rod((327,y,29),(381,y+7,22),2.7,"edge",8)
for x in (334,353,372):
    k.box(x,569,20,16,66,14,"shell",3,.10)
    k.box(x,569,27,12,60,2,"dark",1,.10)
for y in (596,628):
    k.rod((381,y,20),(425,y,13),2.7,"edge",8)
    k.rod((425,y,13),(478,y,6),2.7,"dark",8)
for x,z in ((400,17),(428,12),(455,8)):
    k.box(x,611,z,24,29,8,"shell",3)
k.asset("burst-luggage-rack")

# Upright status strips and separators carry the capsule rhythm into the lane.
for i,(x,y) in enumerate(((420,353),(780,353),(420,527),(780,527))):
    for xx in (x-68,x-23,x+23,x+68):
        k.box(xx,y,23,43,12,43,"shell",2)
        k.box(xx,y,44,36,10,4,"edge",1)
        k.box(xx+13,y,33,4,13,13,"signal",0)
        k.box(xx-3,y,25,16,13,15,"dark",2)
        # Top-readable life signs and a heat shield folded back at the
        # foot of each berth. Amber marks the failed transfer rack.
        direction = -1 if i < 2 else 1
        k.box(xx,y+direction*2,47,38,10,6,"ceramic",1)
        k.box(xx,y+direction*2,50,31,8,4,"dark",.7)
        for v in range(4):
            k.box(xx+v*6-9,y+direction*2,52,3.5,5,3,
                  "standby" if i==2 and xx<x else "vitals",.3,role="emissive")
        for hand in (-1,1):
            tx=xx+hand*17
            k.rod((tx,y,46),(tx,y+direction*18,53),2.2,"edge",8)
            k.rod((tx,y+direction*18,53),(tx,y+direction*36,40),2.2,"edge",8)
        k.rod((xx-18,y+direction*18,53),(xx+18,y+direction*18,53),2.5,"edge",8)
    k.asset(f"vault-pod-collars-{i}")
k.save()
