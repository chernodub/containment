import sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from kit41 import RoomKit

k = RoomKit("crew-checkpoint", dict(shell=0x626f75, dark=0x303e45, edge=0x8b938c,
    amber=0x9d8052, signal=0x80a19b, panel=0x49646b))

# Original portal used by the title and ending in scripts/nextgen/studio/books/key.mjs.
x = 208
for y, direction in ((358.5,1),(521.45,-1)):
    k.base(x,y,38,19,height=63)
    k.box(x,y,66,35,18,8,"edge",2)
    k.box(x,y+direction*7,42,28,3,24,"amber",1)
    k.box(x,y+direction*8,49,17,4,11,"dark",1)
    k.box(x,y+direction*10,50,12,1,5,"signal",0)
    k.box(x-11,y,64,4,16,6,"signal",1)
# The crosspiece clears the lane while the readers face the queue.
k.box(x,440,77,24,176,10,"dark",2)
k.box(x,440,83,19,173,3,"edge",1)
for y in (383,497):
    k.box(x-12,y,77,2,26,4,"signal",0)
k.asset("scanner-portal-0")
k.save()
