"""Creature anatomy and field sound design for the Meridian mix.

All cuts are in seconds. The performance supplies the texture and gesture.
The additional oscillators, grains and resonators belong to the creature or
piece of equipment. Position, pitch variation and interruption stay in game.
"""
from zlib import crc32

import numpy as np
from scipy import signal


def _filter(x, rate, lo, hi):
    return signal.sosfilt(signal.butter(3, (lo, hi), 'bandpass', fs=rate, output='sos'), x)


def _wrap(x, rate):
    """Match the motor's phase over a short overlap, then blend its two ends.

    Start inside the recording, away from MP3 priming and any startup hiss.
    Scale the crossfade by correlation so a steady low note doesn't swell.
    """
    trim = round(.085 * rate)
    x = x[trim:-trim]
    overlap = round(.34 * rate)
    first, last = x[:overlap], x[-overlap - round(.065 * rate):]
    corr = signal.correlate(last, first, mode='valid')
    power = np.cumsum(np.r_[0, last * last])
    corr /= np.sqrt((power[overlap:] - power[:-overlap]) * np.sum(first**2)) + 1e-12
    offset = np.argmax(corr)
    second = last[offset:offset + overlap]
    phase = np.linspace(0, np.pi / 2, overlap)
    a, b = np.cos(phase), np.sin(phase)
    seam = (a * second + b * first) / np.sqrt(1 + 2 * a * b * max(0, corr[offset]))
    return np.r_[seam, x[overlap:len(x) - len(last) + offset]]


class _Cue:
    def __init__(self, spec, take, rate):
        self.name = spec['id']
        self.rate = rate
        self.take = take
        self.rng = np.random.default_rng(crc32(self.name.encode()))
        duration = spec.get('maxDurationSec', spec['durationSeconds'])
        if self.name == 'enemy-stalker-death':
            duration = .29
        self.t = np.arange(round(duration * rate)) / rate
        self.mix = np.zeros_like(self.t)

    def put(self, x, gain, at=0, attack=.001, release=.020):
        start = round(at * self.rate)
        size = min(len(x), len(self.mix) - start)
        if size <= 0:
            return
        t = self.t[:size]
        edge = np.minimum(1, t / attack) * np.minimum(1, (t[-1] - t) / release)
        self.mix[start:start+size] += x[:size] * edge * gain

    def layer(self, gain, speed=1, *, suffix='', source=None, at=0, cut=0, length=None,
              lo=58, hi=8200, attack=.002, release=.03, reverse=False, flutter=0):
        """Cut the performance before resampling. Leave a small articulation
        margin for sparse impacts instead of matching full-clip RMS."""
        x = self.take((source or self.name) + suffix)[round(cut * self.rate):]
        if length:
            x = x[:round(speed * length * self.rate)]
        if reverse:
            x = x[::-1]
        if speed != 1:
            if speed > 1:
                x = _filter(x, self.rate, 22, .45 * self.rate / speed)
            x = np.interp(np.arange(0, len(x), speed), np.arange(len(x)), x)
        x = _filter(x[:len(self.t) - round(at * self.rate)], self.rate, lo, hi)
        x /= max(np.max(abs(x)), 5 * x.std(), 1e-8)
        if flutter:
            t = self.t[:len(x)]
            x *= .58 + .42 * np.sin(2 * np.pi * flutter * t + np.sin(43 * t))
        self.put(x, gain, at, attack, release)

    def air(self, at, duration, gain, lo, hi, *, attack=.003, flutter=0, fall=3):
        t = self.t[:round(self.rate * duration)]
        x = _filter(self.rng.standard_normal(len(t)), self.rate, lo, hi)
        x *= np.exp(-fall * t / duration) / (3.4 * x.std())
        if flutter:
            x *= .55 + .45 * np.sin(2 * np.pi * flutter * t + 1.4 * np.sin(32 * t))
        self.put(x, gain, at, attack)

    def bend(self, at, duration, gain, start, end, *, rough=0, fall=4, attack=.002):
        """A struck cavity, or with roughness, two interacting throat folds.
        Initial tension releases quickly, then the lower mode carries the body."""
        t = self.t[:round(self.rate * duration)]
        freq = end + (start - end) * np.exp(-4.5 * t / duration)
        if rough:
            freq *= 1 + .053 * np.sin(t * 93) + .108 * np.sin(t * 47 + .6 * np.sin(t * 130))
        phase = np.cumsum(freq) * (2 * np.pi / self.rate)
        x = np.sin(phase)
        if rough:
            folds = np.sin(phase * 2.93 + 1.8 * np.sin(phase * .49))
            x = np.tanh(rough * (.54 * x + .32 * folds + .23 * np.sin(phase * 5.17)))
            x *= .67 + .33 * np.cos(phase * .37)
        x *= np.exp(-fall * t / duration)
        self.put(x, gain, at, attack, .015)

    def teeth(self, times, strength, pitch, *, fade=.82):
        """An opening ratchet tightens with each successive contact."""
        for n, at in enumerate(times):
            f = pitch * (1 + n * .075)
            self.air(at, .046, strength, f * .6, f * 2.9, attack=.0008, fall=5)
            self.bend(at, .075, strength * .48, f * .74, f * .39, fall=8, attack=.0006)
            strength *= fade

    def wings(self, at, duration, gain, start, end):
        """Several leathery membranes beating against one another. Each
        breath changes their spacing before it changes the noise they make."""
        t = self.t[:round(self.rate * duration)]
        speed = start + (end - start) * t / duration
        phase = np.cumsum(speed * (1 + .21 * np.sin(33 * t))) * (2 * np.pi / self.rate)
        flutter = (.48 + .39 * np.cos(phase) + .13 * np.sin(phase * 2.11))**2
        wing = _filter(self.rng.standard_normal(len(t)), self.rate, 323, 1800)
        hum = np.sin(phase * 4.07 + 2.4 * np.sin(phase * 1.02))
        self.put((wing / (3.4 * wing.std()) + .24 * hum) * flutter, gain, at, .018, .078)

    def finish(self, spec):
        loop = spec.get('loop', False)
        x = _filter(self.mix, self.rate, 39, spec.get('toneCeilingHz', 10100))
        if loop:
            x = _wrap(x, self.rate)
            x -= x.mean()
        else:
            # One soft knee catches needles in the recorded glass, sparks and
            # claws. Preserve the leading crack on the heavier strikes.
            x = np.tanh(x * min(2.2, .23 / max(x.std(), .001)))
            edges = np.minimum(1, self.t / .0008) * np.minimum(1, (self.t[-1] - self.t) / .025)
            x -= np.dot(x, edges) / np.sum(edges)
            x *= edges
        return x * min(spec['targetPeak'] / abs(x).max(), spec['rmsCap'] / x.std())


def stalker_edits(effects):
    """Keep the original seed, attack level and length across all three calls."""
    warning = next(spec for spec in effects if spec['id'] == 'enemy-stalker-warning')
    for breath, rms in (('inhale', .14), ('chuff', .143)):
        yield dict(warning, edit='enemy-stalker-' + breath, rmsCap=rms)


def _enemy(c, caste, phase, edit):
    warning, attack = phase == 'warning', phase == 'attack'
    if caste == 'crawler':
        # Tiny shell and a narrow reed. Two spaced locks, then the ratchet.
        if warning:
            c.layer(.66, .64, cut=.022, hi=4400)
            c.layer(.42, .42, suffix='-b', cut=.36, hi=3600, attack=.05, flutter=27)
            c.teeth([0, .058, .139, .162, .18, .195], .70, 870, fade=.88)
            # A double formant through the middle of the rifle's crack. The
            # second jaw locks before the shortest host windup can end.
            c.bend(.003, .072, .22, 1267, 1520, rough=1.2, fall=3.3)
            c.bend(.062, .069, .25, 1431, 1802, rough=1.2, fall=3)
            c.bend(.053, .22, .16, 128, 370, rough=2.2, fall=2)
        elif attack:
            c.layer(.8, .83, cut=.157, hi=6300)
            c.layer(.65, 1.12, suffix='-b', cut=.145, hi=4100)
            c.teeth([0, .022], .87, 690)
            c.bend(.003, .13, .33, 248, 79)
        else:
            c.layer(.74, .57, cut=.054, hi=5100)
            c.layer(.19, .56, suffix='-b', cut=.454, hi=1920, release=.162)
            c.air(.003, .188, .84, 337, 1854, flutter=54)
            c.bend(.008, .22, .24, 317, 103, rough=2)
            c.teeth([.025, .078, .109, .132, .15], .67, 917, fade=.78)
    elif caste == 'stalker':
        if warning:
            # Keep the two tooth contacts. Vary the air and the release of
            # the throat so a pack doesn't repeat the same high yowl.
            if edit == 'enemy-stalker-chuff':
                c.layer(.49, 1.13, cut=.115, lo=520, hi=4700, attack=.024, length=.304, release=.097)
                c.layer(.70, .83, cut=.081, length=.265, lo=375, hi=2310, reverse=True,
                        attack=.056, release=.092, flutter=29)
                c.air(0, .412, .73, 480, 3100, attack=.11, flutter=45, fall=.86)
            else:
                inhale = edit == 'enemy-stalker-inhale'
                if inhale:
                    c.layer(.63, .665, cut=.040, hi=3800, attack=.023, length=.389, release=.137)
                else:
                    c.layer(.88, .84, cut=.067, hi=5400, attack=.023)
                c.layer(.66, 1.17, cut=.187, length=.128, lo=887, hi=3560,
                        reverse=True, attack=.009, release=.064)
                c.air(0, .39, .81 if inhale else .53, 530, 2200, attack=.14, flutter=33 if inhale else 42, fall=1)
            c.bend(.007, .40, .25, 82, 189, rough=2.6, fall=1.5)
            c.teeth([.007, .063], .70, 1438)
        elif attack:
            c.layer(.94, .76, cut=.012, hi=4200)
            c.air(0, .22, .96, 310, 2600, attack=.017)
            c.air(.036, .17, .37, 2200, 6200, attack=.013)
            c.bend(.01, .28, .34, 254, 67, rough=1.9)
        else:
            c.layer(.64, .75, cut=.216, hi=2140, release=.105)
            c.bend(.009, .245, .33, 165, 71, rough=2.3)
            c.air(.01, .27, .7, 330, 2500, flutter=34)
    elif caste == 'spitter':
        if warning:
            c.layer(.82, 1.06, suffix='-b', lo=93, hi=1900)
            c.layer(.61, .69, cut=.10, hi=3050, attack=.14, flutter=31)
            c.bend(.024, .45, .11, 150, 455, rough=1.2, attack=.14, fall=1.3)
            c.air(0, .39, .50, 395, 1440, flutter=47, fall=1)
            bubbles = [0, .083, .148, .204, .249, .284, .306, .323]
        elif attack:
            c.layer(.91, .95, suffix='-b', hi=5900)
            c.layer(.75, .68, hi=5250)
            c.bend(.004, .149, .42, 433, 66, fall=5)
            bubbles = [.008, .026, .095, .139]
        else:
            c.layer(.73, .7, cut=.113, hi=4450)
            c.layer(.52, .72, source='enemy-spitter-attack-b', at=.048, cut=.17)
            c.air(.045, .48, .6, 480, 2100, flutter=22)
            bubbles = [.017, .052, .20, .31, .46]
        for n, at in enumerate(bubbles):
            f = 280 + 63 * n if warning else 570 - 76 * n
            c.bend(at, .067, .21 * .91**n, f, f * 2.2, fall=6, attack=.0008)
    elif caste == 'brute':
        if warning:
            c.layer(.89, .58, suffix='-b', cut=.02, hi=3450)
            c.layer(.37, .52, cut=.23, attack=.085, hi=1570)
            c.layer(.66, .64, source='enemy-boss-warning-b', cut=.245, lo=270, hi=2940)
            c.air(.044, .7, .85, 201, 1680, attack=.131, flutter=45, fall=1.28)
            c.bend(0, .73, .25, 54, 98, rough=2.7, fall=.8)
            c.teeth([0, .039], .58, 555)
        elif attack:
            c.layer(.83, .67)
            c.layer(.53, .74, source='enemy-brute-warning-b', cut=.037)
            c.air(.008, .45, 1.07, 130, 1200, attack=.039)
            c.bend(.014, .41, .5, 143, 51)
        else:
            c.layer(.54, .58, cut=.08, hi=2200)
            c.layer(.91, .52, source='enemy-brute-warning-b', cut=.49, release=.27)
            c.bend(.053, .85, .4, 105, 46, rough=2.7, fall=2.3)
            c.air(.127, .81, .74, 105, 1760, flutter=26, fall=1.95)
    elif caste == 'carrier':
        if warning:
            c.layer(.42, .85, hi=2360, attack=.037)
            c.layer(.59, .32, suffix='-b', cut=.224, hi=3770, flutter=49)
            c.layer(.48, .58, source='enemy-matron-attack', cut=.111, length=.145, hi=3570)
            c.wings(0, .625, 1.03, 30, 71)
            for at in (0, .178):
                c.bend(at, .25, .31, 191, 83, rough=1.5, fall=2.86)
        elif attack:
            c.layer(.81, .66, hi=3570)
            c.layer(.47, .37, source='enemy-carrier-warning-b', hi=4520, flutter=53)
            c.wings(.002, .38, 1.06, 82, 38)
            c.bend(.005, .32, .33, 169, 70, rough=1.6)
        else:
            c.layer(.68, .55, cut=.051, hi=3850)
            c.layer(.54, .33, source='enemy-carrier-warning-b', at=.048, hi=3560, flutter=63)
            c.wings(.006, .61, .94, 64, 87)
            c.wings(.095, .65, .56, 80, 48)
            c.teeth([0, .041, .072, .105], .53, 1220, fade=.88)
            c.bend(0, .41, .32, 170, 61, rough=2.6)
    elif caste == 'warden':
        if warning:
            c.layer(.99, 1.01, suffix='-b', hi=5200)
            c.layer(.68, .97, suffix='-c', cut=.16, hi=1600)
            for at in (0, .115):
                c.layer(.72, .40, at=at, cut=.074, length=.155, hi=3850)
                c.bend(at, .27, .37, 125, 61)
            c.bend(.086, .73, .15, 96, 158, rough=1.6, attack=.16, fall=.56)
        elif attack:
            c.layer(1, 1.12, suffix='-b', at=.021)
            c.layer(.8, .98, suffix='-c', hi=4900)
            c.teeth([.004, .078, .119], .8, 602)
            c.bend(.013, .47, .44, 131, 47)
        else:
            c.layer(1, 1.09, suffix='-b', release=.32)
            c.layer(.78, .62, suffix='-c', cut=.539, at=.42)
            c.layer(.45, .43, suffix='-c', cut=.535, at=.76)
            c.bend(.003, 1.2, .27, 154, 52, rough=2.4, fall=2.35)
            c.air(.18, .95, .7, 310, 1430, flutter=21, fall=1.9)
    elif caste == 'matron':
        if warning:
            c.layer(.83, .79, suffix='-b', hi=5100)
            c.layer(.55, .4, cut=.2, hi=3750, flutter=66)
            for at, f in ((0, 182), (.147, 217), (.371, 280)):
                c.bend(at, .34, .27, f, f * 1.33, rough=2.4, attack=.014, fall=2)
                c.air(at, .32, .75, f * 3, f * 7, attack=.023, flutter=78)
        elif attack:
            c.layer(.91, .79, cut=.018, hi=5700)
            c.layer(.65, 1.16, source='enemy-matron-warning-b', cut=.206, hi=3850)
            c.bend(.01, .411, .36, 241, 97, rough=2.9)
            c.air(.034, .37, .87, 215, 1490, flutter=95)
        else:
            c.layer(.73, .67, cut=.12, hi=3500, release=.34)
            c.layer(.71, .6, source='enemy-matron-warning-b', cut=.21, hi=2800)
            c.bend(.019, 1.06, .25, 165, 52, rough=2.5, fall=2.1)
            c.air(.047, 1.09, .69, 432, 2100, flutter=61, fall=2.2)
            c.teeth([.29, .41, .63, .82, 1.12], .48, 600, fade=.77)
    else:  # Champion and legacy monarch share the same jaw.
        if warning:
            c.layer(.88, .91, suffix='-b', hi=4300)
            c.layer(.66, .57, cut=.316, hi=4100)
            c.bend(.04, .76, .27, 59, 113, rough=2.5, fall=1.2)
            c.teeth([.006, .036, .156, .19, .228], .8, 435)
        elif attack:
            c.layer(1, .84)
            c.layer(.78, .69, source='enemy-boss-warning-b', cut=.525, release=.22)
            c.bend(.01, .54, .46, 159, 49, rough=1.4)
            c.air(.02, .38, .82, 440, 2350, flutter=24)
        else:
            c.layer(.49, .43, hi=2800, release=.41)
            c.layer(.83, .72, source='enemy-boss-warning-b', cut=.532)
            c.bend(0, 1.08, .31, 166, 53, rough=2.8, fall=2.1)
            c.teeth([.024, .113, .16, .29, .533, .68], .71, 530)


def _impact(c, ability):
    # Breacher. The receiver and the rail's near-field crack are independent
    # weapon layers in game. Leave a space for them in the first 30 ms.
    if ability == 'ram':
        c.layer(.81, 1.49, hi=820, lo=47, length=.24)
        c.layer(.67, .72, source='ability-bulwark-impact', cut=.03, length=.27)
        c.bend(.002, .27, .61, 183, 62)
        c.air(.012, .36, 1.18, 240, 1980)
        c.teeth([.061, .104, .144], .55, 832)
    elif ability == 'seismic-slam':
        c.layer(.99, .66, hi=6250)
        c.layer(.65, .71, source='ability-bulwark-impact', at=.061, cut=.033)
        c.bend(.003, .89, .58, 135, 49, fall=5.8)
        c.air(.026, .87, .92, 63, 485, attack=.046)
        c.teeth([.094, .117, .205, .332, .54], .47, 1345)
    elif ability == 'bulwark':
        c.layer(1, .95, cut=.028)
        for t, f in ((0, 745), (.071, 693), (.141, 476)):
            c.teeth([t, t + .017], .77, f, fade=.5)
            c.bend(t, .21, .22, f * .43, f * .17, fall=5)
        c.air(.147, .39, .75, 120, 640)
    elif ability == 'railbreaker':
        c.layer(.94, .94, lo=44)
        c.layer(.62, .68, source='ability-overload-impact', cut=.05, at=.013)
        c.bend(.009, .74, .53, 147, 53, fall=4.8)
        c.air(.012, .54, .83, 660, 4890, fall=5)
        c.air(.133, 1.19, .62, 80, 660, attack=.073)
        c.bend(.037, .55, .136, 1970, 831, fall=5)

    # Ice. Scrape and rupture leave different populations of fine crystals.
    elif ability == 'frost-trail':
        c.layer(.46, .71, cut=.074, hi=3390, release=.126)
        c.layer(.96, 1.14, source='ability-cryo-nova-impact', cut=.065, hi=6650)
        c.teeth([0, .035, .068, .088, .112, .123], .62, 1760, fade=.91)
        c.bend(.009, .31, .29, 86, 270, rough=1.5)
        c.air(.09, .43, .73, 690, 3520, attack=.029)
    elif ability == 'cryo-nova':
        c.layer(1, .86, cut=.018, hi=7800)
        c.bend(.004, .38, .27, 216, 84, fall=4.5)
        c.air(.015, .35, .9, 235, 1130)
        c.air(.073, .93, .66, 904, 3420, attack=.042)
        c.teeth([.069, .091, .201, .303, .429, .533], .55, 1990)
    elif ability == 'glacier':
        c.layer(.86, 1.58, lo=50)
        c.layer(.46, .42, source='ability-seismic-slam-impact', at=.013, lo=116, hi=3100, release=.58)
        c.layer(.47, .63, source='ability-glacier-loop', cut=.18, hi=5400, length=1.05)
        for at, f in ((0, 154), (.111, 130), (.296, 101)):
            c.air(at, .63, .76, 165, 1309, flutter=41)
            c.bend(at, .52, .31, f, f * .48, rough=1.35)
            c.teeth([at + .011, at + .028, at + .084], .36, 1710)
    elif ability == 'whiteout':
        c.layer(1, .85, lo=47)
        c.layer(.54, .56, source='ability-whiteout-loop', cut=.77, hi=2300, attack=.13, release=.52)
        c.bend(0, .71, .5, 194, 52, fall=5)
        c.air(.027, 1.22, .89, 269, 2450, attack=.11)
        c.air(.27, .98, .51, 90, 322, attack=.21)

    # Combustion. Distinct breaths of air and tiny hot pressures in the fuel.
    elif ability == 'afterburn':
        c.layer(.97, 1.19, lo=51)
        for at in (0, .056):
            c.air(at, .46, .83, 309, 2890, flutter=51, fall=4)
            c.bend(at, .23, .36, 189, 71)
    elif ability == 'flashfire':
        c.layer(.9, 1.08, lo=48)
        c.air(0, .58, .77, 148, 2956, attack=.043)
        c.air(.08, .73, .67, 314, 815, attack=.082, flutter=32)
        c.bend(.016, .39, .38, 152, 64)
    elif ability == 'napalm-charge':
        c.layer(.96, 1.18, hi=5600)
        c.layer(.54, .93, source='ability-napalm-charge-loop', cut=.41, at=.096, release=.31)
        c.teeth([.007, .063], .68, 911)
        c.air(.103, .89, .86, 132, 1810, flutter=37, attack=.041)
        c.bend(.116, .42, .34, 178, 59, rough=1.7)
    elif ability == 'meltdown':
        c.layer(.95, 1.08, lo=45)
        c.bend(.009, .81, .49, 143, 49)
        c.air(.012, .97, .98, 131, 2590, attack=.033, flutter=29)
        c.air(.14, 1.13, .57, 663, 3930, attack=.141)
        c.teeth([.271, .349, .503, .557, .797], .39, 1510)

    # Arc. A copper switching knock under each discharge. The last mechanism
    # slows so far that individual teeth and finally the axle can be heard.
    elif ability == 'static-step':
        c.layer(.88, 1.9, lo=47, hi=2210, length=.23)
        c.layer(.72, .81, source='ability-pulse-arc', at=.009, hi=5940)
        c.bend(.002, .27, .35, 213, 68)
        c.air(.003, .24, .93, 810, 4750, flutter=122)
        c.bend(.01, .28, .15, 461, 1024, rough=1.2)
    elif ability == 'overload':
        c.layer(.92, .76, hi=6820)
        c.bend(.004, .54, .54, 206, 61)
        c.air(.015, .65, .88, 133, 845, flutter=47)
        for n, at in enumerate((.17, .241, .386)):
            c.air(at, .12, .74 * .73**n, 840, 4930, flutter=120)
            c.bend(at, .13, .19 * .7**n, 1291, 359, rough=1.2)
    elif ability == 'tesla-pylon':
        c.layer(1, .91, hi=7040)
        c.bend(0, .31, .46, 218, 74)
        c.bend(.048, .78, .135, 152, 591, rough=1.1, fall=2, attack=.14)
        c.air(.036, .74, .56, 363, 2210, flutter=97, attack=.076)
    elif ability == 'overclock':
        c.layer(.97, .97, hi=4680)
        c.bend(.002, .31, .28, 317, 98)
        c.bend(.016, 1.24, .23, 411, 58, rough=1.36, fall=2.8)
        c.air(.011, 1.18, .77, 201, 1110, attack=.025, flutter=53)
        c.teeth([.016, .08, .157, .276, .464, .762], .57, 555, fade=.89)


def _field(c, ability):
    # The lower band is the machine itself. Leave room above it for ticks,
    # hit confirms and enemy warnings, even when several fields coincide.
    if ability == 'bulwark':
        c.layer(.75, .83, hi=1100)
        c.air(0, 3, .41, 111, 465, fall=0)
        c.bend(0, 3, .043, 79, 84, fall=0)
    elif ability == 'frost-trail':
        c.layer(.45, .32, hi=2840)
        c.air(0, 3, .55, 181, 1360, fall=0)
        c.air(.067, 2.46, .39, 650, 2460, attack=.77, fall=1.34)
        c.teeth([.23, .265, .839, 1.21, 1.307, 2.134], .21, 1470, fade=.96)
    elif ability == 'glacier':
        c.layer(.79, .41, hi=4170)
        c.air(0, 3.4, .45, 70, 328, fall=0)
        c.bend(0, 3.4, .086, 83, 122, rough=1.4, fall=0)
    elif ability == 'whiteout':
        c.layer(.73, .58, hi=1560)
        c.air(0, 3.6, .61, 93, 501, fall=0)
        c.air(.21, 2.33, .36, 285, 1703, attack=.64)
    elif ability == 'afterburn':
        c.layer(.86, .86, hi=1530)
        c.air(0, 2.9, .51, 293, 1190, fall=0)
    elif ability == 'napalm-charge':
        c.layer(.79, .86, hi=3560)
        c.air(0, 3.1, .47, 112, 1170, fall=0)
        for at in (.16, .21, .86, 1.33, 1.54, 1.91, 2.26):
            c.bend(at, .093, .12, 340, 107, rough=1.37)
    elif ability == 'meltdown':
        c.layer(.83, .78, hi=1990)
        c.air(0, 3.4, .47, 141, 902, fall=0)
        c.air(0, 3.4, .31, 960, 2170, fall=0)
    elif ability == 'tesla-pylon':
        c.layer(.87, .72, suffix='-b', hi=1150)
        c.layer(.084, .30, hi=3040)
        c.air(0, 3.3, .29, 185, 769, fall=0)
        c.bend(0, 3.3, .035, 143, 157, fall=0)
    elif ability == 'overclock':
        c.layer(.82, .88, lo=51, hi=1200)
        c.air(0, 3.1, .33, 211, 717, fall=0)
        c.teeth([.25, .773, 1.286, 1.799, 2.312], .39, 441, fade=.97)


# Source cut, speed, treble limit, pneumatic weight, upper resonance. Keep
# cast, pulse and release related by material but separate in silhouette.
_ACCENTS = {
    'evade-cast':         (.069, .91, 4050, 122,  814),
    'railbreaker-cast':   (.018,  .55, 5130,  98, 1411),
    'seismic-slam-cast':  (0,    .71, 4410,  88,  641),
    'napalm-charge-cast': (0,    .78, 4580, 140,  962),
    'overclock-cast':     (0,    .72, 3830, 154, 1112),
    'cast-kinetic':       (0,    .74, 5390,  98,  763),
    'cast-cryo':          (.04,  .55, 4180, 167, 1621),
    'cast-pyro':          (.132, .81, 4770, 123,  588),
    'cast-arc':           (0,    .67, 5510, 152, 1230),
    'pulse-kinetic':      (0,   1.05, 3840,  88,  583),
    'pulse-cryo':         (.003, .82, 5120, 188, 1710),
    'pulse-pyro':         (0,    .81, 3890, 142,  626),
    'pulse-arc':          (0,    .77, 5260, 175, 1158),
    'tail-kinetic':       (0,    .89, 4740, 112,  713),
    'tail-cryo':          (.011, .74, 5520, 175, 1840),
    'tail-pyro':          (0,    .68, 4320, 131,  511),
    'tail-arc':           (.031, .68, 4750, 147, 1308),
}


def _accent(c, gesture):
    cut, speed, hi, f, ring = _ACCENTS[gesture]
    c.layer(.94 if gesture != 'evade-cast' else .67, speed, cut=cut, hi=hi, lo=64)
    c.bend(.003, .18, .32, f * 2.4, f, fall=5)
    if gesture.startswith('tail-'):
        c.air(.021, .37, .71, f, ring * 2, flutter=31)
        c.bend(.037, .32, .12, ring, f * 1.17, rough=1.25)
    elif gesture.startswith('pulse-'):
        c.teeth([.003, .035], .43, ring, fade=.35)
        c.air(0, .125, .52, ring * .3, ring * 1.9, flutter=61)
    else:
        c.air(.004, .165, .82, f, ring * 2.3, attack=.023, fall=2)
        if gesture in ('cast-arc', 'cast-cryo', 'railbreaker-cast'):
            c.bend(.004, .21, .14, ring * .32, ring, rough=1.17, fall=2)
        elif gesture != 'evade-cast':
            c.teeth([.009, .065], .52, ring)


def creature(spec, take, rate):
    """Render one mono cue for the offline presentation reels."""
    c = _Cue(spec, take, rate)
    if c.name.startswith('enemy-'):
        _enemy(c, *c.name.split('-')[1:], spec.get('edit'))
    else:
        gesture = c.name.removeprefix('ability-')
        if gesture.endswith('-impact'):
            _impact(c, gesture.removesuffix('-impact'))
        elif spec.get('loop'):
            _field(c, gesture.removesuffix('-loop'))
        else:
            _accent(c, gesture)
    return c.finish(spec)
