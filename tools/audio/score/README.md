# Last Signal

The score is an original 32-bar piece in D minor at 96 BPM. Both stereo MP3s contain the same 80 seconds of music and a 250 ms copy of the other end on each side. The Web Audio transport loops from 0.25 to 80.25 seconds. The guards keep the MP3 transform edges outside the playable region.

The melody uses upright piano, low horns, bowed strings and a synthesized pulse. The combat part adds asymmetrical drum accents, short cellos and bass. The two parts are arranged to play together. The game keeps both on one clock across title, combat and cache screens. Pausing, hiding the page and muting the score preserve position. Music begins after a browser audio gesture.

## Rebuild

Run from the repository root with Python 3.13, Git and curl. These scripts operate offline after the first sample download and use no API credits. They replace their own output files under `public/assets/audio/`.

```sh
python3.13 -m venv artifacts/audio-score/venv
source artifacts/audio-score/venv/bin/activate
python -m pip install -r tools/audio/score/requirements.txt
python tools/audio/score/samples.py
python tools/audio/score/score.py
python tools/audio/score/foley.py
python tools/audio/score/manifest.py
```

The sample cache and uncompressed score parts live under `artifacts/audio-score/`. The effects session reads the original MP3s directly from Git at `411fcbdcccb40636a6a9f7e708279eebca5408c9` to avoid repeated lossy conversion. A shallow clone needs that commit and its audio blobs. The eight new source takes in `takes/` supply mechanical, impact, ice, air and creature textures. The offline render folds each edit down to one stereo voice, leaving the room, pan, pitch, priority and event timing to the game. The shotgun uses three separately timed voices.

## Credits

The original composition, arrangement, code and synthesized layers use the repository MIT license. Piano, strings, brass and percussion are sampled from [Versilian Studios VSCO 2 Community Edition](https://versilian-studios.com/vsco-community/) including VSCO 1 percussion, [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The [pinned sample tree](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e) and mappings are in `samples.py`. The two retained Joth recordings are separate from the score.

The original effects and the eight new source takes use [ElevenLabs Sound Effects](https://elevenlabs.io/sound-effects). Their terms remain separate. The new takes were generated on the free plan. Publication of those takes or edits incorporating them requires noncommercial use and title attribution to elevenlabs.io or 11.ai under the [ElevenLabs publication terms](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform). The new music uses no ElevenLabs material.
