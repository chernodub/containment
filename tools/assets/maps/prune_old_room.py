"""Take a rebuilt room out of the tables that dressed the old rooms.

    python3 tools/assets/maps/prune_old_room.py <room-id>

Removes every `'<room-id>': ...` entry and every `case '<room-id>':` from the
files below, then prints what still mentions the room. Finish those by hand, and
run `npx tsc --noEmit`.
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
PLACES = ["src/render/world", "src/render/lighting", "src/game/roguelike/incidentObstacles.ts",
          "src/game/roguelike/shipInteriorFurnishings.ts"]


def end_of_value(s, i, stop):
    """Index just after the value that starts at i. `stop(s, i, depth)` says where it ends."""
    depth, quote = 0, None
    while i < len(s):
        c = s[i]
        if quote:
            if c == "\\":
                i += 1
            elif c == quote:
                quote = None
        elif c in "'\"`":
            quote = c
        elif c in "([{":
            depth += 1
        elif c in ")]}":
            if depth == 0:
                return i
            depth -= 1
        done = stop(s, i, depth) if not quote else None
        if done is not None:
            return done
        i += 1
    return i


def without_entry(s, room):
    m = re.search(r"[ \t]*'%s'\s*:\s*" % room, s)
    if not m:
        return None
    start = m.start()
    end = end_of_value(s, m.end(), lambda s, i, depth: i + 1 if s[i] == "," and depth == 0 else None)
    line = s.rfind("\n", 0, start) + 1
    if not s[line:start].strip():
        if s[end:end + 1] == "\n":
            return s[:line] + s[end + 1:]
        # Another entry follows on the same line: keep its indentation.
        start = line + len(re.match(r"[ \t]*", s[line:]).group(0))
        end += len(re.match(r" *", s[end:]).group(0))
    return s[:start] + s[end:]


def without_case(s, room):
    m = re.search(r"[ \t]*case '%s':\s*" % room, s)
    if not m:
        return None
    if s.startswith("case ", m.end()):  # shares its body with other rooms
        return s[:m.start()] + re.match(r"[ \t]*", m.group(0)).group(0) + s[m.end():]
    block = s[m.end()] == "{"
    end = end_of_value(s, m.end(), lambda s, i, depth: i + 6 if s.startswith("break;", i) and depth == block else None)
    if block:
        end = s.index("}", end) + 1
    return s[:m.start()] + s[end + (s[end:end + 1] == "\n"):]


def main(room):
    for place in PLACES:
        place = ROOT / place
        for file in sorted(place.glob("*.ts")) if place.is_dir() else [place]:
            s, count = file.read_text(), 0
            while (cut := without_case(s, room) or without_entry(s, room)) is not None:
                s, count = cut, count + 1
            if count:
                file.write_text(s)
                print(f"{count} removed  {file.relative_to(ROOT)}")
    print("\nStill mentioned:")
    for file in sorted((ROOT / "src").rglob("*.ts")):
        for n, line in enumerate(file.read_text().split("\n"), 1):
            if f"'{room}'" in line:
                print(f"  {file.relative_to(ROOT)}:{n}  {line.strip()[:120]}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
