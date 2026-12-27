"""Offline edit of the bridge controls and suit feedback.

The ground tone of the console is 147 Hz. Small detents excite short, inharmonic
modes of the porcelain. The response to a committed action travels further
through the desk, with a pair of dry contacts and a long answer in the chassis.
All positions here are milliseconds in the private session takes.
"""
import numpy as np
from scipy import signal


# In point in the take, playback speed, low-pass corner, body mode, body level.
EDITS = {
    'hover':               (185, .91, 2500, 575, .37),
    'select':              (  0, .85, 3600, 260, .51),
    'confirm':             ( 89, .84, 3600, 245, .48),
    'back':                ( 12, .74, 2850, 184, .51),
    'denied':              ( 27, .92, 1780, 125, .58),
    'tab':                 ( 34, 1.08, 3300, 336, .38),
    'toggle':              (  0, .77, 2600, 222, .76),
    'slider':              (252, .97, 2750, 472, .40),
    'card-deal':           (  0, 1.16, 2800, 234, .28),
    'card-pick':           (  5, .76, 3850, 187, .51),
    'slot-click':          ( 72, .68, 3650, 143, .66),
    'slot-empty':          (136, .54, 2750, 331, .46),
    'combo-snap':          ( 12, .61, 4600, 225, .47),
    'draft-reveal':        ( 75, 1.04, 3600, 197, .28),
    'reroll':              (  0, 1.07, 3600, 212, .33),
    'purchase':            (  0, .92, 3500, 175, .38),
    'checkpoint':          ( 22, .58, 2800, 235, .62),
    'rarity-enhanced':     (  0, .68, 2900, 393, .49),
    'rarity-prototype':    (  0, 1.07, 2650, 293, .62),
    'rarity-experimental': (  0, 1.04, 3200, 147, .77),
    'rarity-flourish':     (  0, .52, 2270, 147, .79),
    'slot-capstone':       (  0, 1.00, 5400, 105, .52),
    'capstone-reveal':     (  0, .87, 1900, 178, .68),
    'signal-select':       (  8, .87, 3200, 325, .63),
    'overclock-acquired':  (  0, .69, 2650, 252, .54),
    'boon-acquired':       ( 23, .62, 3400, 255, .63),
    'rig-equip':           ( 93, .76, 4400, 125, .63),
    'ability-ready':       ( 64, 1.32, 4700, 379, .45),
    'overdrive-ready':     (  0, .50, 2920, 186, .74),
    'low-health':          (  0, 1.21, 1000, 128, .37),
    'room-enter':          (  4, .94, 4200, 108, .42),
    'room-clear':          ( 26, .78, 3400, 146, .58),
    'boss-intro':          (118, .78, 4200,  86, .65),
    'death':               (  0, .83, 3700,  68, .47),
    'victory':             ( 11, 1.03, 3600, 110, .53),
}

SECOND_TAKES = {
    'confirm', 'ability-ready', 'overdrive-ready', 'overclock-acquired', 'low-health',
    'rarity-prototype', 'rarity-experimental', 'rarity-flourish', 'victory',
}
BED_LEVELS = {
    'rarity-flourish': .27, 'capstone-reveal': .35, 'overdrive-ready': .40,
    'overclock-acquired': .49,
}


def console(spec, take, rate):
    """Mix a single response at pack rate. The encoder owns the inter-cue guards."""
    name = spec['id'].removeprefix('ui-')
    trim, speed, cutoff, hz, body = EDITS[name]
    length = int(rate * spec.get('maxDurationSec', spec['durationSeconds']))
    out = np.zeros(length, dtype=np.float64)

    def frames(ms):
        return round(ms * .001 * rate)

    def place(a, at, level):
        start = frames(at)
        part = out[start:start + len(a)]
        part += level * a[:len(part)]

    def cut(source, at, level, start, ratio, corner, span=None):
        data = take('ui-' + source)[frames(start):]
        if span:
            data = data[:frames(span * ratio)]
        data = signal.resample_poly(data, 100, round(ratio * 100))
        data = signal.sosfilt(signal.butter(3, (42, corner), 'bandpass', fs=rate, output='sos'), data)
        data /= max(np.max(np.abs(data)), 1e-8)
        fade = min(len(data) // 3, frames(8 if span else 20))
        data[-fade:] *= np.linspace(1, 0, fade)
        place(data, at, level)

    def ring(at, freq, level, life, attack=2, start=None):
        # Exponentially damped mode with optional linear frequency sweep.
        n = frames(life)
        t = np.arange(n) / rate
        initial = start or freq
        phase = 2 * np.pi * t * (initial + (freq - initial) * .5 * t * rate / n)
        amp = -np.expm1(-t * 2700 / attack) * np.exp(-5.4 * t * rate / n)
        place(np.sin(phase) * amp, at, level)

    def key(at, pitch, strength, life=93):
        ring(at, pitch * .8, strength, life, 1.4, pitch * 1.11)
        ring(at, pitch * 2.67, .46 * strength, life * .53, .8)
        ring(at, pitch * 4.12, .21 * strength, life * .28, .5)

    def answer(at, pitch, strength, life):
        # A soft oxidised contact, a second shorter tooth and the case vibrating.
        key(at, 413, strength * .76, 63)
        key(at + 58, 330, strength * .55, 55)
        ring(at + 114, pitch, strength, life, 19)
        ring(at + 118, pitch * 2.006, strength * .39, life * .83, 23)
        ring(at + 118, pitch * 3.018, strength * .13, life * .75, 31)

    cut(name + ('-b' if name in SECOND_TAKES else ''), 0, BED_LEVELS.get(name, 1), trim, speed, cutoff)
    if name == 'rarity-flourish':
        # The bowed glass is still climbing at the take boundary. Let the
        # resonance in the case answer it instead of truncating the bow.
        end = out[frames(646):]
        end *= np.linspace(1, 0, len(end)) ** 2
    key(1, hz, body, min(141, length * 890 / rate))
    if name == 'confirm':
        cut('slot-click', 53, .45, 93, .83, 3100, 57)
        answer(0, 147, .53, 206)
    elif name == 'back':
        ring(22, 107, .31, 172, 2, 255)
    elif name == 'denied':
        cut('denied', 86, .69, 29, .75, 1450, 133)
        ring(89, 140, .34, 120, 1, 176)
        ring(89, 154, .22, 111, 1, 182)
        cut('capstone-reveal', 86, .32, 190, .8, 1770, 81)
    elif name in ('select', 'toggle', 'tab', 'card-pick', 'slot-click', 'combo-snap'):
        key(58 if name != 'combo-snap' else 117, hz * .76, body * .81)
    elif name == 'slot-empty':
        ring(21, 264, .33, 134, 1, 333)
    elif name == 'draft-reveal':
        key(139, 120, .62, 162)
    elif name == 'reroll':
        cut('card-deal', 282, .51, 2, .95, 2500, 110)
    elif name == 'purchase':
        cut('card-pick', 85, .45, 11, .65, 3100, 75)
        cut('slot-click', 157, .51, 85, .76, 2900, 192)
        ring(201, 220, .36, 233)
    elif name == 'checkpoint':
        ring(132, 294, .36, 272)
    elif name.startswith('rarity-'):
        cut('card-pick', 0, .48, 9, .91, 3600, 107)
        if name == 'rarity-enhanced':
            ring(44, 440, .39, 324, 14)
        elif name == 'rarity-prototype':
            ring(18, 293.7, .45, 532, 21)
            ring(94, 440, .29, 620, 24)
            cut('rarity-prototype', 65, .29, 16, .69, 3250, 175)
            ring(127, 879, .12, 424, 22)
        elif name == 'rarity-experimental':
            answer(0, 220, .53, 995)
            cut('rarity-experimental', 13, .25, 28, .75, 4500, 350)
        else:
            answer(0, 147, .69, 1170)
            cut('slot-capstone', 92, .72, 24, 1.15, 2900, 654)
            cut('rarity-experimental-b', 146, .41, 0, 1.04, 3050, 987)
            ring(206, 440, .36, 1140, 71)
    elif name == 'capstone-reveal':
        cut('signal-select', 3, .64, 13, .87, 3250, 290)
        cut('slot-capstone', 306, .61, 43, 1.28, 4150, 641)
        ring(25, 220, .35, 628, 38, 128)
        ring(287, 146.8, .62, 690, 18)
        ring(358, 293.7, .39, 590, 23)
    elif name == 'slot-capstone':
        cut('combo-snap', 6, .59, 20, .79, 4100, 176)
        answer(15, 110, .38, 930)
    elif name == 'signal-select':
        answer(4, 220, .42, 549)
        ring(137, 414, .17, 404, 38, 221)
    elif name == 'boon-acquired':
        answer(0, 294, .42, 520)
        cut('slot-click', 127, .71, 72, .77, 3400, 180)
    elif name == 'overclock-acquired':
        ring(58, 387, .24, 851, 91, 116)
        cut('rig-equip', 12, .66, 116, .91, 3200, 235)
        cut('slot-click', 412, .73, 91, .81, 3480, 181)
        ring(434, 440, .29, 300, 6)
    elif name == 'rig-equip':
        cut('slot-capstone', 135, .85, 34, 1.21, 3300, 539)
        key(144, 115, .58, 206)
    elif name == 'ability-ready':
        ring(14, 587, .38, 156, 7)
    elif name == 'overdrive-ready':
        ring(12, 588, .29, 815, 90, 173)
        ring(14, 294, .36, 797, 108, 88)
        cut('combo-snap', 312, .74, 20, .83, 3800, 177)
        cut('ability-ready-b', 317, .65, 66, 1.26, 3700, 242)
        ring(329, 440, .43, 477)
        ring(331, 880, .15, 466)
    elif name == 'low-health':
        key(225, 109, .56, 189)
        ring(211, 71, .45, 204, 4, 160)
        cut('low-health', 8, .37, 0, .69, 1850, 101)
        cut('denied', 223, .51, 22, .76, 1820, 136)
    elif name == 'room-enter':
        cut('rig-equip', 23, .42, 100, .64, 2300, 312)
        cut('overclock-acquired-b', 73, .19, 138, .78, 2800, 431)
        ring(70, 67, .24, 536, 29, 104)
    elif name == 'room-clear':
        answer(32, 147, .57, 1100)
        ring(285, 220, .35, 863, 40)
    elif name == 'boss-intro':
        ring(55, 45, .54, 1480, 43, 107)
        cut('slot-capstone', 42, .63, 28, .72, 2400, 735)
    elif name == 'death':
        ring(35, 35, .39, 1300, 40, 154)
        ring(139, 62, .25, 1253, 74, 318)
    elif name == 'victory':
        cut('signal-select', 1, .6, 8, .98, 3500, 345)
        answer(340, 146.8, .52, 1249)
        ring(556, 220, .37, 1004, 84)
        ring(666, 293.7, .25, 900, 91)
        cut('rarity-experimental-b', 790, .21, 0, .78, 2900, 700)

    fade = min(length // 5, frames(72))
    out[:frames(1)] *= np.linspace(0, 1, frames(1))
    out[-fade:] *= np.linspace(1, 0, fade) ** 2
    peak = np.max(np.abs(out))
    rms = np.sqrt(np.mean(out * out))
    return out * min(spec['targetPeak'] / peak, spec['rmsCap'] / rms)
