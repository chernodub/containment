"""Re-dub the 20-second gameplay cut, retaining the original video bitstream."""
from functools import lru_cache
import json
from pathlib import Path
import subprocess
import numpy as np
from scipy import signal
import soundfile as sf
from mastering import MIX, RATE, amp, edges, filt, loudness, peak, respeed, source
from score import R, cut, place, ride


@lru_cache(maxsize=3)
def read(name):
    return sf.read(MIX/name)[0]


def trailer():
    reels = json.loads((MIX/'actions.json').read_text())['reels']
    index = {name: (reel, *span) for reel, spans in reels.items() for name, span in spans.items()}
    stereo = np.zeros((20*R, 2))

    def event(time, name, db, pan=0, rate=1, length=None):
        reel, start, duration = index[name]
        samples = read(reel)[round(start*RATE):round((start+duration)*RATE)]
        x = signal.resample_poly(samples, R, RATE)
        if rate != 1:
            x = respeed(x, rate)
        if length:
            x = x[:round(R*length)]
        # Keep distant returns out of the way of the next edit.
        panned = x[:, None] * np.sqrt([1-pan, 1+pan]) / peak(x)
        place(stereo, panned, time, db, .0005, .04 if length else .014)

    # Let the percussion disappear behind the cards. Leave the last two
    # seconds for the pair of taps and one exposed piano answer.
    key = cut(read('score/overload.mp3'), 30.25, 47.75)
    under = filt(key, 520, rate=R)
    ride(under, (2.43,-70), (2.51,-3), (4.72,-3), (4.99,-70))
    ride(key, (0,0), (2.35,0), (2.52,-22), (4.60,-18), (5,0), (9,-1),
         (12.50,0), (14.84,1), (17.19,1), (17.49,-18))
    place(stereo, key+under, 0, -.5, .003, .11)

    event(.04, 'ability-pulse-arc', -8, .13)
    event(.36, 'ability-tesla-pylon-impact', -5, .34)
    for i, t in enumerate((.17, .27, .94)):
        event(t, 'weapon-rifle-blast'+['', '-b', '-c'][i], -7-i, -.13)
    event(.91, 'enemy-crawler-death', -10, .45)
    event(1.32, 'weapon-shotgun-blast-b', -5)
    event(1.49, 'enemy-brute-attack', -8, .24)
    event(1.86, 'ability-evade-cast', -7, -.21)
    event(2.07, 'ability-ram-impact', -8, -.3, 1.03, .4)
    event(2.47, 'ui-draft-reveal', -6)
    for i, t in enumerate((2.64, 3.28, 3.91)):
        event(t, 'ui-card-deal', -8, (i-1)*.52, .9+i*.1)
        event(t+.043, 'ui-rarity-enhanced', -9, (i-1)*.44, .84+i*.13)
    event(4.62, 'ui-combo-snap', -6)
    event(4.81, 'ability-cast-cryo', -8, -.2)
    event(4.99, 'ability-whiteout-impact', -4)
    event(5.18, 'ability-whiteout-loop', -12, .12, 1, 2.29)
    event(5.57, 'elemental-freeze', -9, -.42)
    event(6.39, 'elemental-shatter', -8, .48, .88)
    event(7.24, 'ability-cast-kinetic', -9, .09)
    event(7.48, 'ability-cryo-nova-impact', -4, -.1)
    event(7.81, 'elemental-freeze', -9, .52, .89)
    event(8.43, 'enemy-brute-warning', -9, -.26)
    event(9.18, 'elemental-shatter', -8, -.36, 1.13)
    event(9.88, 'ability-napalm-charge-cast', -9)
    event(10.02, 'ability-napalm-charge-impact', -5, .28)
    event(10.35, 'ability-glacier-impact', -6, -.15)
    event(10.49, 'explosion-medium', -6, .32)
    event(10.88, 'alert-hazard-steam', -10, -.25)
    event(11.92, 'elemental-reactor', -7, .18)
    event(12.52, 'weapon-pistol-blast', -4, -.11)
    event(12.85, 'enemy-spitter-warning', -13, .31)
    event(13.46, 'weapon-pistol-blast-c', -6, -.23)
    event(13.71, 'weapon-brass-casing', -11, .45)
    event(14.20, 'weapon-pistol-blast-b', -6, -.2)
    event(14.34, 'impact-acid', -6, .52)
    event(14.49, 'impact-hurt', -8)
    event(14.83, 'ability-cast-pyro', -9, -.19)
    event(15, 'ability-meltdown-impact', -4)
    event(15.27, 'ability-meltdown-loop', -10, -.13, 1, 2.21)
    event(15.99, 'enemy-brute-death', -8, -.4)
    event(16.34, 'weapon-shotgun-blast-c', -6, .12)
    event(16.84, 'explosion-large', -4, -.18, .95, .65)
    knock = cut(source('in-the-wall', R, True), 24.036, 24.297)
    knock = filt(knock, 3100, rate=R)
    knock /= peak(knock)
    place(stereo, knock, 17.53, -5, .002, .108)
    place(stereo, respeed(knock, .916), 17.905, -6.5, .002, .13)
    place(stereo, cut(read('score/theme.mp3'), .25, 2.2), 18.06, 2.75, .005, .55)
    return loudness(edges(stereo, .003, .14, R), -15.5, R, -2.1)


if __name__ == '__main__':
    target = Path('public/containment.mp4')
    tmp = MIX/'trailer.mp4'
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(target), '-f', 'f32le',
                    '-ar', str(R), '-ac', '2', '-i', '-', '-map', '0:v:0', '-map', '1:a',
                    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-map_metadata', '-1',
                    '-metadata', 'title=Containment / Depth — Gameplay', '-metadata',
                    'comment=Two Knocks · Original AI-assisted score and sound design for Containment',
                    '-movflags', '+faststart', str(tmp)],
                   input=trailer().astype('<f4').tobytes(), check=True)
    tmp.replace(target)
