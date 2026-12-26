"""Conform the suit pickups and directional warnings to the ship's keybed.

The short responses are excited in pairs. A supply locks into a stable
resonance. A threat beats against a second, slightly detuned chamber.
Edit points and decay constants are in milliseconds.
"""
import numpy as np
from scipy import signal


def feedback(spec, take, rate):
    cue = spec['id']
    name = cue.removeprefix('alert-')
    size = int(rate * spec.get('maxDurationSec', spec['durationSeconds']))
    mix = np.zeros(size)
    time = np.arange(size) / rate
    rng = np.random.default_rng(sum(cue.encode('ascii')))

    def frames(ms):
        return round(ms * .001 * rate)

    def cut(level, speed, cutoff, at=0, start=0, length=1000, source=None):
        x = take(source or cue)[frames(start):frames(start + length)]
        if speed != 1:
            x = signal.resample_poly(x, 100, round(100 * speed))
        x = signal.sosfilt(signal.butter(3, [44, cutoff], 'bandpass', fs=rate, output='sos'), x)
        i = frames(at)
        x = x[:size - i]
        fade = min(len(x) // 3, frames(12))
        x[:frames(1)] *= np.linspace(0, 1, frames(1))
        x[-fade:] *= np.linspace(1, 0, fade)
        mix[i:i + len(x)] += level * x / (np.max(np.abs(x)) + 1e-10)

    def ring(at, hz, level, decay, bend=.05, attack=1.6):
        # Integrate the pitch as the stressed material relaxes. Keep the
        # shortest contact in the midrange on small speakers.
        t = np.maximum(0, time - at * .001)
        phase = t + .015 * bend * (1 - np.exp(-t / .015))
        shape = (1 - np.exp(-t * 1000 / attack)) * np.exp(-t * 1000 / decay)
        mix[:] += level * shape * np.sin(2 * np.pi * hz * phase)

    def grit(at, low, high, level, decay):
        t = np.maximum(0, time - at * .001)
        band = signal.butter(2, [low, high], 'bandpass', fs=rate, output='sos')
        texture = signal.sosfilt(band, rng.normal(size=size))
        texture *= (1 - np.exp(-t * 1500)) * np.exp(-t * 1000 / decay)
        mix[:] += level * texture / np.max(np.abs(texture))

    def contact(at, hz, level, decay=25):
        # The pad absorbs the initial strike more quickly than the housing.
        grit(at, hz * .67, hz * 3.8, level * .75, decay * .51)
        ring(at, hz, level * .48, decay * .91, .06, .8)
        ring(at, hz * 2.37, level * .21, decay * .6, .03, .5)
        ring(at + 1, hz * 3.94, level * .11, decay * .28, .04, .3)

    if name == 'pickup':
        cut(.89, 1.1, 4300)
        contact(3, 244, .58)
        contact(71, 183, .93, 36)
        ring(77, 588, .24, 54)
    elif name == 'medical':
        cut(.89, .80, 3100, start=22, length=131)
        cut(.17, .62, 2640, at=48, source='weapon-vent-b')
        contact(3, 314, .61)
        ring(44, 442, .24, 47, -.11, 5)
        ring(103, 660, .25, 73, -.05, 7)
    elif name == 'plate':
        cut(.54, .42, 1910, length=103)
        cut(.49, .6, 2480, at=122, source='alert-exposed')
        contact(7, 233, .97)
        contact(153, 147, 1, 44)
        ring(157, 294, .23, 45)
    elif name == 'credit':
        cut(.72, .72, 3000, length=99)
        contact(3, 244, .76, 17)
        contact(46, 587, .48, 23)
        ring(47, 882, .21, 33)
    elif name == 'shard':
        # A long run of shards can reach 5/3 speed and nine chimes per second.
        cut(.48, .53, 1810, length=21)
        contact(2, 220, .93, 14)
        ring(5, 441, .28, 21, -.05, 2.2)
        ring(9, 661, .1, 21, -.05)
    elif name == 'armor-break':
        cut(.9, 1.08, 6500, start=7)
        cut(.54, .69, 4100, at=22, source='alert-plate', length=99)
        contact(0, 212, .87)
        ring(13, 1040, .24, 40, .49)
        ring(49, 523, .35, 38, .36)
        contact(109, 124, .62, 31)
    elif name == 'critical':
        # Borrow the upper edge of the second alarm for each short pulse.
        for at, level in [(3, 1), (132, .92)]:
            cut(.28 * level, 1.27, 1540, at=at, length=121)
            cut(.12 * level, .72, 1850, at=at + 15, source='alert-critical-b', length=56)
            contact(at, 164, .63 * level)
            grit(at, 264, 564, .62 * level, 75)
            ring(at, 321, .36 * level, 86, .015)
            ring(at + 3, 655, .35 * level, 68, .02)
            ring(at + 7, 950, .21 * level, 61, .015)
        # The held answer sits above the internal heartbeat.
        cut(.21, .89, 1430, at=264, length=149)
        ring(265, 477, .32, 99, .03, 6)
        ring(266, 991, .16, 86, .02, 6)
        grit(271, 296, 717, .26, 73)
    elif name == 'flank':
        cut(.51, .51, 2300, length=91)
        cut(.5, .76, 3170, at=81, source='alert-exposed')
        contact(4, 369, .61)
        contact(84, 491, .55)
        ring(84, 894, .21, 43, -.02)
    elif name == 'ambush':
        cut(.73, .96, 4020)
        for i, at in enumerate((2, 98, 171)):
            contact(at, 274 + i * 58, .69)
            ring(at + 3, 839 + i * 83, .16, 37, -.02)
    elif name == 'resolved':
        cut(.78, .68, 3800)
        contact(1, 439, .58)
        contact(69, 294, .54, 35)
        ring(71, 588, .17, 75)
    elif name == 'exposed':
        cut(.7, .83, 4950)
        cut(.94, .59, 3620, at=74)
        contact(4, 340, .62)
        contact(76, 195, .92)
        ring(77, 1358, .23, 44, .08)
    elif name == 'elite':
        cut(.95, .77, 3560, length=190, source='alert-elite-b')
        cut(.53, .85, 2200, at=105, length=307, source='alert-elite-c')
        cut(.32, .62, 1820, at=134, start=564, length=212, source='alert-elite-b')
        contact(1, 174, .91, 33)
        contact(65, 123, .78, 41)
        grit(78, 127, 300, .63, 94)
        ring(108, 104, .35, 91, .09, 12)
        ring(123, 332, .17, 87, .04, 11)
    elif name == 'charge':
        cut(.93, .78, 2950)
        cut(.69, .93, 3360, at=156, length=141)
        contact(9, 106, 1, 42)
        contact(160, 128, .95, 40)
        grit(173, 180, 810, .89, 106)
        ring(193, 205, .19, 84, -.08, 8)
        ring(204, 439, .12, 83, -.04, 24)
    elif name == 'hazard-steam':
        cut(.83, .56, 1940, length=150)
        cut(.61, .53, 3870, at=18, source='weapon-vent-b')
        contact(1, 191, .93)
        ring(15, 106, .64, 71, .35)
        grit(38, 207, 2400, .48, 117)
        ring(39, 483, .12, 107, .14, 13)
    elif name == 'hazard-arc':
        cut(.84, 1.11, 6200)
        for at, speed in [(101, .84), (217, 1.33)]:
            cut(.63, speed, 5810, at, length=69)
            contact(at, 252, .65)
        ring(3, 121, .43, 123)
        ring(4, 357, .26, 97, .04)
        ring(5, 1201, .13, 84, -.16)
    elif name == 'hazard-coolant':
        cut(.57, .81, 4190, start=43)
        cut(.49, .81, 4120, at=4, source='alert-armor-break', length=170)
        contact(1, 446, .84)
        contact(64, 525, .62)
        ring(20, 1167, .2, 70, -.09)
        ring(103, 1483, .14, 89, -.08)
        ring(172, 1906, .08, 79, -.04)
    elif name == 'hazard-hatch':
        cut(.85, .68, 4970, start=40)
        cut(.45, .8, 2970, at=188, length=273, source='scene-door')
        contact(4, 232, .85)
        contact(93, 159, .68)
        ring(193, 114, .42, 94, .09)
        ring(209, 353, .31, 101, .08)
    elif name == 'system-heartbeat':
        # Two contractions at slightly different intervals. Both boundaries
        # are inside the resting part of the heartbeat, at digital silence.
        cut(.84, 1, 370, length=1180)
        for at, weight in [(104, 1), (747, .89)]:
            ring(at, 61, .71 * weight, 44, .84, 13)
            ring(at + 18, 123, .33 * weight, 33, .24, 7)
            ring(at + 153, 86, .51 * weight, 34, .6, 7)
            ring(at + 163, 159, .18 * weight, 24, .36, 9)
    else:
        raise ValueError(f'No suit edit for {cue}')

    # Keep air under the short transients without trading repeated peaks
    # for excess power. Leave the loop a little below the threat channel.
    mix = np.tanh(mix * (.91 if name != 'system-heartbeat' else 1.4))
    shape = np.ones(size)
    for edge, ms in [(shape, 1), (shape[::-1], 29)]:
        n = frames(ms)
        edge[:n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2
    mix = (mix - np.average(mix, weights=shape)) * shape
    gain = min(spec['targetPeak'] / np.max(np.abs(mix)), spec['rmsCap'] / np.std(mix))
    return mix * gain
