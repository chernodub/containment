"""Close mechanical work, impacts and the 21 physical story gestures."""
import numpy as np
from mastering import WORK, RATE, edges, respeed, filt, peak, rms


class Cut:
    """One bounded gesture. Times in milliseconds for the sync points."""
    def __init__(self, spec, take):
        self.spec = spec
        self.take = take
        self.x = np.zeros(round(spec['maxDurationSec'] * RATE))

    def put(self, x, at, level):
        start = round(at * RATE / 1000)
        n = min(len(x), len(self.x)-start)
        if n <= 0:
            return
        y = x[:n].copy()
        edges(y, .0005, min(.025, len(y) / RATE * .2))
        self.x[start:start+n] += y * (level / peak(y))

    def layer(self, key, level, at=0, speed=1, hi=11500, lo=40, start=None, end=None):
        x = self.take(key)
        x = filt(x, lo, 'highpass')
        if start is None:
            onset = np.flatnonzero(abs(x) > peak(x) * .046)
            offset = max(0, onset[0]-64) if len(onset) else 0
        else:
            offset = round(start * RATE / 1000)
        x = x[offset:None if end is None else round(end * RATE / 1000)]
        if speed != 1:
            x = respeed(x, speed)
        self.put(filt(x, hi), at, level)

    def ring(self, at, freq, level, length, fall=1):
        t = np.arange(round(length * RATE / 1000)) / RATE
        phase = freq * (fall*t + (1-fall) * .014 * (1-np.exp(-t/.014)))
        self.put(np.sin(2*np.pi*phase) * np.exp(-5100*t/length), at, level)

    def master(self, density=1.35, tail=.027):
        x = filt(self.x, 33, 'highpass')
        x = np.tanh(x * (density / peak(x)))
        x = edges(x - x.mean(), .00055, tail)
        return x * min(self.spec['targetPeak']/peak(x), self.spec['rmsCap']/rms(x))


def report(c, family, i):
    # Three cuts of each report. Match impact and pressure, move the action
    # a few milliseconds between takes and preserve the early return.
    add, ring = c.layer, c.ring
    suffix = ['', '-b', '-c'][i]
    if family == 'pistol':
        add('weapon-pistol-blast'+suffix, .93, hi=8800)
        add('weapon-pistol-blast'+['-b', '', '-b'][i], [.24,.35,.62][i], 5, .89, 5000)
        add('reload-pistol-slide', .17, 74+i*6, 1.14, 6300)
        ring(2, 192, .48, 132, .48)
        ring(80+i*6, 1290, .074, 92, .99)
    elif family == 'rifle':
        add('weapon-rifle-blast-'+['d','f','g'][i], 1, hi=8300, lo=60)
        add('weapon-rifle-blast-b', .33, 5+i, .92, 4200)
        add('weapon-rifle-blast-e', .19, 16, 1.2, 4700)
        add('reload-bolt-rack', .17, 55-i*5, 1.42, 5500)
        ring(1, 237-5*i, .4, 97, .44)
        ring(15, 560, .105, 74, .94)
    elif family == 'shotgun':
        add('weapon-shotgun-blast-'+['e','f','d'][i], 1, hi=9400)
        add('weapon-shotgun-blast-'+['c','d','c'][i], .6, i+7, .86, 4400)
        add('weapon-shotgun-blast-b', .31, 4, .94, 5300, end=118)
        add('explosion-medium-b', .23, 28+i*6, 1.45, 4900)
        ring(3, 134, .74, 296, .41)
        ring(28+i*4, 93, .26, 228, .69)
    elif family == 'plasma':
        add('weapon-plasma-discharge'+suffix, 1, hi=9200)
        add('weapon-vent-b', .15, 43+i*7, 1.3, 3400)
        ring(2, 3250, .18, 67, .23)
        ring(3, 525+i*10, .48, 224, .33)
        ring(54, 236, .17, 265, .49)
    elif family == 'rocket':
        add('weapon-rocket-launch'+suffix, 1, hi=6100)
        add('weapon-rocket-launch-d', [.23,.34,.21][i], [38,22,47][i], [.95,1.14,.86][i], 4200, end=520)
        add('weapon-rocket-launch-e', .6, [25,41,12][i], [1.32,1.12,1.59][i], 7400)
        add('reload-rocket-tube', .34, 3, 1.3)
        ring(5, 158, .57, 245, .44)
        ring(105, 95, .16, 520, .75)
    x = c.master(1.48 if family != 'rocket' else 1.22, .04 if family != 'rocket' else .17)
    if family == 'shotgun' and i == 2:
        x *= np.interp(np.arange(len(x))/RATE, [0,.107,.15,.34,.49], [1,1,.75,.81,1])
    return x


def hardware(c, key):
    add, ring = c.layer, c.ring
    if key == 'weapon-shotgun-pump':
        add(key, .84, speed=1.19)
        add(key+'-b', .62, at=8, speed=1.38)
        ring(8, 345, .36, 90, .76)
        ring(245, 249, .43, 74, .78)
    elif key == 'weapon-vent':
        add(key+'-b', .63, hi=6400)
        add(key, .48, hi=4700)
        ring(0, 1630, .15, 300, .71)
    elif key == 'weapon-brass-casing':
        add(key, .63, hi=8000)
        add(key+'-b', .38, 27, 1.3, start=124)
        for t, gain in [(0,.35), (65,.23), (112,.16)]:
            ring(t, 3710, gain, 100)
            ring(t+1, 2250, gain, 80)
    elif key.startswith('step-'):
        grate = 'grate' in key
        add(key, .73, hi=6100)
        add('step-plate-'+key[-1]+'-b', .45, 12, 1.02, 4800)
        ring(2, 172, .36, 140, .6)
        ring(28, 710 if grate else 348, .12, 158)
    else:
        # Keep the second mag contact and both ends of the breech stroke.
        speed = {'reload-mag-in': 1.27, 'reload-rocket-tube': .86,
                 'reload-pistol-slide': 1.05, 'weapon-switch': .92}.get(key, 1)
        add(key, .86, speed=speed, hi=8300)
        if key == 'reload-rocket-lock':
            add(key+'-b', .72, 10, .87)
        if key == 'weapon-shotgun-shell':
            add('reload-shell-feed', .39, 93, .83)
        mass = {'reload-mag-in': 192, 'reload-mag-out': 288, 'reload-bolt-rack': 392,
                'reload-rocket-tube': 161, 'reload-rocket-lock': 232, 'reload-plasma-cell': 580,
                'weapon-dry': 1210, 'weapon-switch': 210, 'weapon-grenade': 742}.get(key, 416)
        ring(1, mass, .35, 105, .69)
        ring(12, mass*2.7, .14, 132, .95)
        ring(30, mass*1.52, .11, 85)
    return c.master(1.52)


def contact(c, key):
    add, ring = c.layer, c.ring
    if key.startswith('explosion-'):
        size = ['small','medium','large'].index(key.split('-')[1])
        if size == 0:
            add('explosion-small-b', .73, hi=8000)
        else:
            add(key, .73)
        add('explosion-medium-b', [.81,1,.62][size], 4, [1.62,1,.85][size], 7400)
        add('explosion-large-b', [.41,.46,.91][size], 16, [1.46,1.12,.97][size], 5000)
        add('explosion-large-c', .18, [63,131,224][size], [.98,1.22,.91][size], 5400)
        ring(2, 165-size*16, .55, 274+size*127, .35)
        return c.master(1.27, .16)
    if key == 'impact-hurt':
        add(key+'-b', 1)
        add(key+'-c', .55, 7)
        ring(6, 220, .45, 204, .39)
        ring(44, 1780, .075, 326)
    elif key == 'impact-flesh':
        add(key+'-b', .55, speed=1.21, hi=6400, start=112)
        add(key+'-c', .44, 5, 1.3, 5200)
        add('impact-hurt-b', .72, 0, 1.32, 2800)
        ring(3, 268, .45, 138, .42)
    elif key == 'impact-blocked':
        add(key, .77, hi=3200)
        add('impact-armor', .47, 2, 1.21, 7800)
        ring(2, 640, .42, 119, .89)
    elif key.startswith('elemental-'):
        add(key, .84, hi=7750)
        if key == 'elemental-reactor':
            add('explosion-large-b', .81, 7, 1.54)
            ring(5, 337, .46, 387, .24)
        else:
            add('scene-crack-b', .39, 12, .93 if 'freeze' in key else 1.48, 7700)
            ring(4, 2160, .18, 330, .92)
            ring(21, 3160, .07, 220, .85)
    else:
        add(key, .9, hi=8200)
        mass = {'impact-armor':510, 'impact-kill':208, 'impact-plasma-hit':583, 'impact-body':144,
                'impact-wall':331,'impact-acid':970}[key]
        ring(1, mass, .38, 143, .51)
        ring(8, mass*2.81, .14, 193, .73)
        if key == 'impact-kill':
            add('impact-flesh-c', .44, 3, 1.32, 6600)
        if key == 'impact-wall':
            add('explosion-large-c', .29, 13, 1.65, 5500)
    return c.master(1.55)


def foley(spec, take):
    c = Cut(spec, take)
    key = spec['id']
    if key.endswith(('blast','discharge','launch','-blast-b','-blast-c','-discharge-b','-discharge-c','-launch-b','-launch-c')):
        parts = key.split('-')
        return report(c, parts[1], 0 if len(parts) == 3 else 1 if parts[-1] == 'b' else 2)
    if key.startswith(('reload-', 'weapon-', 'step-')):
        return hardware(c, key)
    return contact(c, key)


# Each source is cut against an original synchronized layer generated by
# campaignCues.ts. In particular keep the two key contacts, the hand crank,
# the mill spokes and the pulse from the glass aligned with the picture.
SCENES = {
    'wake': [('wake-d', .61, 44, 1.27, 1340), ('wake-c', .23, 88, .79, 1830),
             ('wake', .12, 230, .79, 730), ('crack-d', .24, 225, .96)],
    'crack': [('crack-d', .97), ('crack-b', .51, 22, 1.18, 6600), ('crack-c', .29, 16, .88, 8200)],
    'release': [('release', .83, 39, .87), ('door', .78, 71, .76), ('crack-c', .34, 229, .81, 7200)],
    'weapon': [('weapon', .73, 33, .85), ('reload-mag-out', .39, 253), ('reload-bolt-rack', .68, 583, .9)],
    'breach': [('breach-b', .49, 0, 1.45, 4800), ('breach', .71, 269, 1.72), ('door', .68, 602, 1.1)],
    'pump': [('pump-b', .61, 299, 1.32, 1730), ('pump', .33, 325, .89, 1470), ('door', .27, 102, 1.61)],
    'pulse': [('pulse', .73, 10, 1.15, 450), ('wake', .085, 99, .75, 1200)],
    'door': [('door-b', .75, 18, 1.57, 3450), ('door', .9, 487, .93, 4100)],
    'key': [('key', .62, 16, 1.18, 7400), ('relay', .47, 5, .58)],
    'scan': [('scan-b', .6, 80, .81, 4400), ('scan', .13, 42, .62, 1500)],
    'relay': [('relay', .82, 16, .9), ('relay', .45, 140, .7), ('door', .28, 196, .97)],
    'send': [('send-b', .34, 125, 1.26, 3080), ('relay', .64, 13, .9), ('ack', .14, 751)],
    'ack': [('ack', .64, 30, .98, 5100), ('disconnect-b', .34, 8, 1.49)],
    'simulation': [('simulation', .97, 80, .84, 7500), ('door', .51, 2952, .77)],
    'print': [('print-b', .82, 21, 1.39, 5600), ('print', .35, 110, 1.35, 6500)],
    'disconnect': [('disconnect-b', .79, 52, 1.12, 4700), ('disconnect', .31, 174, 1.35), ('relay', .37, 782)],
    'crank': [('crank', .49, 62, 1.16, 4880), ('door', .52, 1621, .95)],
    'mill': [('mill-c', .82, 28, .9), ('mill-b', .24, 8, 1.3, 2150), ('door', .37, 2340, 1.6)],
    'authorize': [('key', .41, 5, .91), ('authorize', .95, 308, .91), ('wake-d', .82, 1004, .95)],
    'core': [('core', .85, 24, 1, 670, 17, 0), ('pump-b', .19, 4330, 1.38, 690)],
    'detonate': [('detonate', 1), ('explosion-medium-b', .56, 8, 1.25, 6900), ('explosion-large-b', .45, 67, .92)],
}


def scene(spec, take):
    c = Cut(spec, take)
    key = spec['id'][6:]
    for name, *params in SCENES[key]:
        c.layer(name if name.startswith(('reload-', 'explosion-')) else 'scene-'+name, *params)
    dry = np.fromfile(WORK / 'gestures' / spec['id'], dtype='<f4').astype(float)
    if key == 'pulse':
        # The paired pressure change must survive small desktop speakers.
        for pair in (0, 1000, 2000):
            c.ring(pair + 65, 165, .36, 216, .72)
            c.ring(pair + 232, 183, .21, 148, .81)
    c.put(dry, 0, .92 if key in ('pulse','core','disconnect','mill') else .68)
    return c.master(1.35, .038 if key == 'detonate' else .062)
