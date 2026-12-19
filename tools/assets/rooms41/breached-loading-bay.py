import sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from kit41 import RoomKit

k = RoomKit("breached-loading-bay", dict(shell=0x596873, dark=0x2e3e49,
    edge=0x859193, brace=0x8f7757, signal=0x759c9d, pressure=0x687c85))

# Studio key art still uses this hull fragment.
# The peeled faces are rooted at the void edge and curl inward.
for index,(a,b,inward) in enumerate((
    ((446,304),(608,228),(24,58)),
    ((609,227),(776,343),(-24,63)),
    ((775,343),(926,453),(-38,55)),
    ((918,464),(824,562),(-48,-32)),
    ((817,562),(567,465),(31,-46)),
)):
    ax,ay=a
    bx,by=b
    dx,dy=inward
    for n in range(3):
        t=n/3
        u=(n+.93)/3
        x0,y0=ax+(bx-ax)*t,ay+(by-ay)*t
        x1,y1=ax+(bx-ax)*u,ay+(by-ay)*u
        h=34+12*((index+n)%3)
        root0,root1=(x0,y0,3),(x1,y1,3)
        bend0,bend1=(x0+dx*.48,y0+dy*.48,h),(x1+dx*.38,y1+dy*.38,h*.77)
        tip=(x0*.35+x1*.65+dx,y0*.35+y1*.65+dy,h*.70)
        k.plate([root0,root1,bend1,bend0],"pressure")
        k.plate([bend0,bend1,tip],"edge")
        k.rod(root0,bend0,3,"dark",8)
        k.rod(bend0,tip,2,"shell",8)
k.asset("peeled-hull")
k.save()
