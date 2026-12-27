# Last Signal archive

The current game and trailer use [Two Knocks](../meridian/README.md). These files preserve the former score and its CC0 instrument credits.

The score is an original 32-bar piece in D minor at 96 BPM. Both stereo MP3s contain the same 80 seconds of music and a 250 ms copy of the other end on each side. The Web Audio transport loops from 0.25 to 80.25 seconds. The guards keep the MP3 transform edges outside the playable region.

The melody uses upright piano, low horns, bowed strings and a synthesized pulse. The combat part adds asymmetrical drum accents, short cellos and bass. The two parts are arranged to play together. The original transport kept both parts on one clock.

## Rebuild

Run from the repository root with Python 3.13, Git and curl. These scripts operate offline after the first sample download and use no API credits. Rendered files stay in `artifacts/audio-score/archive/`.

```sh
python3.13 -m venv artifacts/audio-score/venv
source artifacts/audio-score/venv/bin/activate
python -m pip install -r tools/audio/score/requirements.txt
python tools/audio/score/samples.py
python tools/audio/score/score.py
```

The sample cache and uncompressed score parts live under `artifacts/audio-score/`.

## Credits

The original composition, arrangement, code and synthesized layers use the repository MIT license. Piano, strings, brass and percussion are sampled from [Versilian Studios VSCO 2 Community Edition](https://versilian-studios.com/vsco-community/) including VSCO 1 percussion, [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The [pinned sample tree](https://github.com/sgossner/VSCO-2-CE/tree/440300901dfe9275fd84e0b7763af1f8443ae62e) and mappings are in `samples.py`. The two retained Joth recordings are separate from the score.
