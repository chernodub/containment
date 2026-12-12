from math import cos, sin, tau
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from room_kit import RoomKit

kit = RoomKit("overload-floor", 0x645546, 0x946640, extra_colors={"led": 0xFF8A28, "enamel": 0xC6B89C},
              role_overrides={"enamel": "painted"})
kit.cabinet((360, 0, 560, 200), "overload-floor-housing-0", "modules")
kit.cabinet((400, 900, 480, 140), "overload-floor-housing-1", "modules")
# Six induction yokes sit astride the installed clamps. Leave the live
# central well and its suspended helix exposed from the game camera.
for radius, bore, low, high, finish in [
    (111, 77, 9, 29, 'base'), (114, 96, 25, 33, 'rim'),
    (98, 68, 27, 38, 'inset'), (90, 81, 35, 40, 'copper'),
    (76, 52, 33, 54, 'steel'), (65, 50, 50, 61, 'led'),
    (71, 48, 59, 66, 'base'), (53, 49, 64, 69, 'led'),
]:
    kit.rod((700,510,low), (700,510,high), radius, finish, 48, inner=bore)

for i in range(6):
    a = tau*i/6
    def at(r, t=0):
        return 700 + r*cos(a) - t*sin(a), 510 + r*sin(a) + t*cos(a)

    kit.sloped_box(*at(92), 43, 61, 58, 42, 44, 44, 'shell', angle=a, bevel=3)
    kit.box(*at(93), 64, 46, 46, 8, 'rim', angle=a)
    kit.box(*at(92), 68, 38, 37, 7, 'inset', angle=a)
    for t in (-13, 13):
        x, y = at(93, t)
        kit.rod((x,y,65), (x,y,85), 7, 'copper', 10)
        for h in (72, 78):
            kit.rod((x,y,h), (x,y,h+3), 9, 'steel', 10)
    kit.sloped_box(*at(80), 87, 60, 42, 14, 53, 33, 'enamel', angle=a, bevel=2)
    kit.box(*at(76), 94, 40, 20, 4, 'base', angle=a)
    for r in (64, 75, 86):
        kit.box(*at(r), 96, 5, 14, 3, 'led', bevel=.4, angle=a)
    # Return bus, with a bright ceramic break between each pair of yokes.
    a += tau/12
    kit.box(*at(84), 44, 29, 23, 16, 'copper', angle=a)
    for r in (74, 83, 92):
        kit.box(*at(r), 52, 5, 26, 12, 'base', angle=a)
    kit.box(*at(83), 58, 25, 6, 4, 'led', angle=a)
kit.asset("reactor-crown")
kit.cabinet_wall((41,396,27,56),'overload-isolator','panel')
kit.cabinet_wall((41,597,21,101),'overload-breakers','locker')
# The outboard return pipes run behind the west hull plane.
for x in (27,34):
    kit.rod((x,334,20),(x,745,20),3,'rim',10)
    for y in range(370,741,54):
        kit.rod((x,y,20),(x,y+7,20),4.8,'paper',10)
kit.asset('wall-feed-return')
# The recessed housings and guard lie inside the west service bay.
kit.box(60,520,12,37,110,24,'base')
for y in (483,518,553):
    kit.box(60,y,26,32,29,6,'rim')
    kit.box(60,y,32,21,18,5,'shell')
    kit.box(60,y,36,15,3,2,'line')
kit.rod((63,470,39),(63,569,39),5,'paper',10)
kit.asset('feed-isolation-bank')
# Half-open feed breakers occupy the two existing buckled-panel footprints.
kit.box(526,346,19,178,81,38,'base')
for x in (463,514,565):
    kit.box(x,346,40,36,72,6,'rim')
    kit.box(x,349,46,25,47,11,'shell')
    kit.box(x,357,53,11,17,4,'line')
    kit.rod((x-10,321,47),(x+10,321,47),4,'paper',9)
kit.box(468,395,11,34,28,22,'rim')
kit.asset('buckled-feed-breakers')
kit.save()
