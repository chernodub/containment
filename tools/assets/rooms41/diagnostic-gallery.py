from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from room_kit import RoomKit

kit = RoomKit("diagnostic-gallery", 0x555d58, 0x589284,
              extra_colors={"porcelain":0xC0C7BD, "led":0x53E0DC, "label":0xD29146},
              role_overrides={"porcelain":"painted", "label":"painted"})
kit.cabinet((260, 0, 260, 130), "chart-recorder", "recorder")
kit.cabinet((40, 40, 160, 180), "diagnostic-gallery-housing-1", "modules")
kit.cabinet((1080, 40, 160, 180), "diagnostic-gallery-housing-2", "modules")
kit.cabinet((40, 740, 160, 180), "diagnostic-gallery-housing-3", "modules")
kit.cabinet((1080, 740, 160, 180), "diagnostic-gallery-housing-4", "modules")
kit.cabinet((600, 830, 220, 90), "diagnostic-gallery-housing-5", "modules")
kit.cabinet((726, 319, 128, 42), "diagnostic-gallery-housing-6", "modules")
# Reader and examination trolley use the two west clinical cabinet blockers.
kit.box(218,260,13,34,78,26,'base')
kit.box(218,260,29,34,76,7,'rim')
kit.box(219,269,34,25,43,5,'line')
kit.rod((202,240,34),(234,240,34),7,'shell',16)
kit.box(218,229,39,25,15,14,'shell')
kit.box(218,235,44,17,5,3,'line')
kit.asset('scanner-bed')
kit.box(18,400,18,34,78,36,'base')
for y in (374,400,426):
    kit.box(18,y,36,34,23,5,'rim')
    kit.box(18,y,41,22,15,6,'line')
kit.asset('diagnostic-trolley')
# The solid partition supports mullions, shallow frosted panels and their strip housings.
kit.box(188,270,23,23,99,46,'base')
for y in (234,254,274,294,313):
    kit.box(188,y,51,7,15,20,'line')
    kit.box(188,y+8,52,13,3,24,'rim')
kit.box(188,270,64,22,99,5,'rim')
kit.box(188,270,67,10,95,2,'line')
kit.asset('observation-partition')
# Diagnostic recorder on the independent supply. A pair of wide open
# tape reels is visible through the carriage, even from the arrival camera.
kit.sloped_box(389,413.5,12,93,68,24,85,62,'shell',bevel=3)
kit.box(389,413,25,84,59,6,'porcelain',bevel=2)
kit.box(389,407,28,77,41,4,'inset')
for x in (371,407):
    kit.rod((x,407,28),(x,407,36),16,'copper',24)
    kit.rod((x,407,33),(x,407,38),17,'steel',24,inner=13)
    kit.rod((x,407,34),(x,407,40),5,'base',12)
    for angle in (0,1.047,2.094):
        kit.box(x,407,37,29,3.8,4,'rim',angle=angle+x*.3)
    kit.rod((x,407,38),(x,407,41),3,'porcelain',12)
kit.box(389,434,29,71,11,5,'base')
kit.box(400,434,32,36,6,3,'led')
for x in (359,369,379):
    kit.box(x,434,32,6,6,4,'label')
kit.rod((350,386,20),(350,386,46),3,'rim')
kit.rod((350,386,44),(378,386,44),3,'steel')
kit.box(374,386,46,16,6,10,'shell')
kit.box(374,386,51,12,4,3,'led')
kit.asset('black-box-recorder')
kit.save()
