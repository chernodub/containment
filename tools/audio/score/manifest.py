"""Refresh the complete inventory, including the retained CC0 ambience tracks."""

import json
import soundfile as sf
from studio import AUDIO

index = {}
for path in sorted(AUDIO.rglob("*.mp3")):
    index[path.relative_to(AUDIO).as_posix()] = {
        "duration": round(sf.info(path).duration, 3),
        "bytes": path.stat().st_size,
    }
(AUDIO / "manifest.json").write_text(json.dumps(index, indent=2) + "\n")
