from math import cos, sin, tau
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from room_kit import RoomKit

kit = RoomKit("containment-annulus", 0x495e62, 0x628c84, extra_colors={"led": 0x74D9EC, "ceramic": 0xAEC2C4},
              role_overrides={"ceramic":"painted"})
kit.cabinet((160, 0, 1120, 140), "containment-annulus-housing-0", "modules")
kit.cabinet((160, 900, 1120, 140), "containment-annulus-housing-1", "modules")
# Inscribed in the sealed core; segments expose withdrawal joints.
for x in (652, 750, 850, 948):
    for y in (365, 675):
        kit.box(x, y, 25, 104, 48, 50, 'shell')
        kit.box(x, y, 52, 88, 35, 6, 'rim')
        kit.box(x, y, 56, 70, 5, 4, 'led')
for y in (435, 505, 575):
    for x in (588, 1012):
        kit.box(x, y, 23, 44, 60, 46, 'shell')
        kit.box(x, y, 47, 34, 51, 5, 'rim')
# Shut iris. The port-side sample cradle ends at x734. The offset
# pressure seal clears its end stop and keys into the existing lid.
for radius, bore, low, high, finish in [
    (79, 58, 30, 47, 'base'), (76, 67, 45, 54, 'steel'),
    (67, 58, 44, 51, 'led'), (60, 43, 46, 59, 'rim'),
    (47, None, 45, 61, 'inset'), (32, 24, 58, 66, 'copper'),
    (25, None, 59, 67, 'base'), (16, 11, 64, 68, 'led'),
]:
    kit.rod((818,520,low), (818,520,high), radius, finish, 48, inner=bore)
for i in range(12):
    a = tau*i/12
    def point(r):
        return 818 + r*cos(a), 520 + r*sin(a)

    kit.sloped_box(*point(44), 62, 33, 16, 10, 28, 12, 'ceramic', angle=a+.48)
    kit.box(*point(71), 54, 18, 12, 8, 'base', angle=a)
    kit.box(*point(71), 58, 10, 4, 3, 'led', angle=a)
    if i % 3 == 0:
        kit.box(*point(45), 67, 16, 5, 3, 'shell', angle=a+.48)
kit.asset("segmented-containment-collar")
kit.cabinet_wall((1,348,37,88),'annulus-pressure-monitors','panel')
kit.cabinet_wall((1,588,27,56),'annulus-valve-locker','locker')
# The near vessel wall is clad in a stepped pressure jacket inside the core.
kit.box(577,520,27,32,277,54,'shell')
for y in range(401,647,28):
    kit.box(566,y,23,11,8,46,'rim')
    kit.box(576,y,48,30,9,5,'rim')
kit.rod((576,390,57),(576,650,57),6,'rim',12)
for y in (435,492,548,605):
    kit.rod((576,y,53),(576,y,62),10,'paper',12,inner=6)
kit.asset('ribbed-pressure-jacket')
# Service regulator occupies the west service-bay collider.
kit.box(20,520,21,37,111,42,'base')
for y in (482,520,558):
    kit.rod((20,y,38),(20,y,46),15,'rim',14)
    kit.rod((20,y,46),(20,y,50),9,'line',14,inner=6)
kit.asset('annulus-regulator')
kit.save()
