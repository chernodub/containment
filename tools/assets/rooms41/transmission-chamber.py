from pathlib import Path
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from room_kit import RoomKit

# Studio title and ending share these drawers. Preserve the full atlas and UV slots.
kit = RoomKit("transmission-chamber", 0x4a555c, 0x688c85, extra_colors={"led":0x7FCCFF, "radome":0xbfc6bf},
              role_overrides={"radome":"painted"})
for x in (442,472,503,534,562):
    kit.box(x,332,39,24,23,78,'shell')
    kit.box(x,332,78,21,20,4,'rim')
    kit.box(x,339,80,13,5,2,'line')
kit.asset('transmitter-drawers')
kit.save()
