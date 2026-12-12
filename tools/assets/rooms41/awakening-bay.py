"""Remodeled Awakening Bay room kit: sleek recessed cryo-biometrics station clear of
the arrival threshold, machined cryo-manifold thaw header, and clinical recovery bench."""
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from kit41 import RoomKit

k = RoomKit(
    "awakening-bay",
    dict(
        shell=0x3C4C54,    # clinical anodized blue-slate bulkhead steel
        dark=0x1C262D,     # deep charcoal structural chassis & recesses
        edge=0x768991,     # brushed stainless cryo trim & clamps
        ceramic=0x5D6F78,  # matte cryo-ceramic manifold cowlings
        signal=0x77FAFF,   # crisp subtle medical cyan status LED only
        pipe=0xD59555,     # brushed copper heat-exchanger joints
        frost=0x78A0A8,    # frosted coolant jacket glass
        glass=0x162930,    # dark tinted recessed telemetry screen glass
    ),
    role_overrides=dict(
        shell="painted",
        dark="polymer",
        edge="metal",
        ceramic="painted",
        signal="emissive",
        pipe="metal",
        frost="glass",
        glass="glass",
    ),
)

# 1. North cryo-manifold thaw header (x: 440..840, y: 140..240)
# Preserves KitPracticalMounts anchor at (640, 20, 241.5) within ±2 units!
k.box(640, 190, 4, 398, 98, 8, "dark", 0.6, role="polymer")
k.box(640, 190, 16.0, 394, 94, 19, "shell", 1.8, role="painted")
k.box(640, 190, 26.0, 390, 90, 3.0, "edge", 0.5, role="metal")
# 5 precision cryo pressure exchange modules with clamped copper collars & frosted sight jackets
for x in range(484, 816, 78):
    k.box(x, 195, 31, 60, 74, 9, "dark", 1.0, role="polymer")
    k.box(x, 195, 36.2, 54, 68, 2.4, "ceramic", 0.8, role="painted")
    # Cylindrical cryo heat-exchanger drum
    k.rod((x, 168, 39), (x, 222, 39), 11.5, "edge", 16, role="metal")
    k.rod((x, 182, 39), (x, 206, 39), 12.2, "frost", 16, role="glass")
    for cy in (176, 208, 218):
        k.rod((x, cy - 1.5, 39), (x, cy + 1.5, 39), 13.0, "pipe", 16, role="metal")
    # Compact sloped cryo telemetry display along south lip
    k.sloped_box(x, 232, 33, 34, 14, 9, 30, 9, "dark", shift_y=-1.5, bevel=0.6, role="polymer")
    k.box(x, 232, 37.8, 26, 7, 0.8, "glass", 0, role="glass")
    k.box(x, 232, 38.4, 20, 1.8, 0.5, "signal", 0, role="emissive")
# Continuous north frosted cryo supply trunk with copper collector tees
k.pipe_run([(452, 152, 30), (540, 152, 30), (640, 152, 30), (740, 152, 30), (828, 152, 30)], 5.8, "frost", sides=14, collar_color="pipe", role="glass")
k.asset("thaw-header")

# 2. South-west clinical recovery bench (x: 280..450, y: 620..650)
k.box(365, 635, 3, 168, 28, 6, "dark", 0.5, role="polymer")
k.box(365, 635, 11.0, 164, 25, 13, "shell", 1.2, role="painted")
k.box(365, 635, 18.0, 166, 27, 2.8, "edge", 0.5, role="metal")
k.box(365, 635, 19.4, 156, 21, 1.6, "dark", 0.2, role="polymer")
# Left bay: brushed stainless surgical tray & stasis ampoule rack
k.box(316, 635, 20.6, 44, 16, 1.4, "edge", 0.3, role="metal")
for ax in (304, 311, 318):
    k.rod((ax, 631, 21.8), (ax, 639, 21.8), 1.8, "frost", 10, role="glass")
    k.rod((ax, 639, 21.8), (ax, 641, 21.8), 2.1, "pipe", 10, role="metal")
# Center bay: recessed diagnostic biometric console
k.sloped_box(368, 635, 22.5, 42, 18, 6, 38, 12, "dark", shift_y=-1, bevel=0.5, role="polymer")
k.box(368, 635, 25.8, 32, 9, 0.7, "glass", 0, role="glass")
k.box(368, 634, 26.3, 24, 1.6, 0.4, "signal", 0, role="emissive")
# Right bay: ventilated cryo-pack charger bay
k.grate(418, 635, 21.2, 42, 17, 2.2, 5, "edge", "dark", along_x=False)
k.asset("west-recovery-tray")

# 3. Sleek recessed cryo-biometrics station tucked clear of arrival door threshold!
# Kept strictly west of x=162 (18 units clear of the x=180 release doorway) inside y: 382..498.
k.box(126, 440, 4.0, 64, 114, 7.0, "dark", 0.5, role="polymer")
k.box(124, 440, 14.5, 60, 110, 16, "shell", 1.6, role="painted")
k.box(124, 440, 23.0, 58, 108, 2.8, "edge", 0.5, role="metal")
# Back recessed vertical cryo-server rack & cooling louver spine along west wall (x=104)
k.box(106, 440, 34, 20, 102, 20, "dark", 1.0, role="polymer")
k.grate(106, 440, 44.8, 14, 88, 1.8, 10, "edge", "dark", along_x=True)
# Two compact sloped recessed cryo-biometrics display bays (clean architectural form, NO cartoon ECG cubes!)
for by in (412, 468):
    k.sloped_box(136, by, 28, 32, 42, 10, 26, 38, "ceramic", shift_x=-2, bevel=1.0, role="painted")
    k.box(138, by, 33.4, 20, 30, 1.0, "dark", 0.3, role="polymer")
    k.box(139, by, 34.1, 16, 24, 0.6, "glass", 0, role="glass")
    # Crisp fine biometric telemetry hairline strip
    k.box(144, by, 34.6, 1.8, 18, 0.4, "signal", 0, role="emissive")
# Central brushed-steel cable bridge & vertical cryo conduit manifold with copper joints
k.box(135, 440, 26, 26, 10, 4, "edge", 0.5, role="metal")
for py in (392, 488):
    k.rod((118, py, 24), (118, py, 44), 2.8, "frost", 10, role="glass")
    k.rod((118, py, 33), (118, py, 36), 3.6, "pipe", 10, role="metal")
k.asset("release-monitor-column")

# Split cryogenic delivery rails. Each arch bolts into just one saddle.
# The transfer slip between x536 and x680 stays open to the lower gallery.
for cx, cy in [(x,295) for x in (490,590,690,790)]+[(x,585) for x in (488,728,824)]:
    for side in (-1,1):
        sx=cx+side*41
        k.box(sx,cy,14,9,99,15,"dark",1.5)
        k.box(sx,cy,22,7,84,5,"edge",1)
        for oy in (-34,34):
            k.rod((sx,cy+oy,20),(sx,cy+oy,39),4,"pipe",10)
            k.rod((sx,cy+oy,35),(sx,cy+oy,42),5.5,"dark",10)
        k.rod((sx,cy-38,41),(sx,cy+38,41),3.4,"frost",10)
        k.rod((sx,cy-26,42.5),(sx,cy+26,42.5),2.8,"signal",10)
    # A chamfered head yoke with a recessed vitals window.
    y=cy-35
    for side in (-1,1):
        k.rod((cx+42*side,y,39),(cx+29*side,y,54),4.6,"edge",10)
    k.box(cx,y,54,64,15,9,"ceramic",2.3)
    k.box(cx,y,58,50,12,4,"glass",1)
    for i,depth in enumerate((2,2,4,8,3,5,2,2)):
        k.box(cx-17+i*4,y,60,2,depth,2.2,"signal",.25)
    k.box(cx+18,y,60,6,6,2.4,"pipe",.6)
    k.asset(f"thaw-arch-{cx}-{cy}")

# Life support collar at the end of the release gantry.
for y in (393,487):
    k.box(166,y,28,21,17,56,"dark",2)
    k.box(166,y,56,19,15,6,"ceramic",1)
    k.box(173,y,39,8,12,28,"signal",1)
    k.rod((163,y,55),(163,y,63),6,"pipe",10)
    k.rod((163,y,61),(163,y,65),4,"signal",10)
k.asset("release-collar")
k.save()
