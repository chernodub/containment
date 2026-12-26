"""Conform the seven movements from the original instrumental recording sessions."""
import numpy as np
from mastering import MIX, source, filt, loudness, encode, edges, amp, respeed, write_json

R = 44100
SUITE = 'meridian-suite'


def cut(x, a, b):
    return x[round(a*R):round(b*R)].copy()


def band(x, lo, hi):
    return filt(x, [lo, hi], 'bandpass', order=2, rate=R)


def ride(x, *keys):
    seconds, levels = zip(*keys)
    x *= np.interp(np.arange(len(x))/R, seconds, amp(np.array(levels)))[:, None]


def place(x, part, at, db, attack=.18, release=.8):
    start = round(at * R)
    n = min(len(x)-start, len(part))
    x[start:start+n] += amp(db)*edges(part[:n].copy(), attack, release, R)


def join(left, right):
    # Both cuts have their downbeat after the join.
    return np.concatenate([edges(left, .004, .022, R), edges(right, .004, .025, R)])


def score():
    names, sources, timing = {}, {}, {}

    def read(name):
        return source(name, R, True)

    def finish(key, title, x, takes, loop=True):
        x = filt(x, 32 if loop else 26, 'highpass', rate=R)
        if loop:
            # Roll across the cut with a quiet, filtered room return. Keep
            # the transient intact and put both codec boundaries outside it.
            early = band(x[-R//5:], 250, 4300)
            place(x, early, 0, -15, .005, .15)
            edges(x, .004, .036, R)
        x = loudness(x, -18.4 if loop else -19, R, -2.35)
        timing[key] = round(len(x)/R, 3)
        if loop:
            x = np.concatenate((x[-R//4:], x, x[:R//4]))
        encode('score/'+key+'.mp3', x, R, 128)
        names[key] = title
        sources[key] = takes
        print(key, timing[key], flush=True)

    suite, light, wall = read(SUITE), read('last-light'), read('in-the-wall')
    # A long exchange between the felt upright and the service-light cello.
    # Take the piano almost completely out for the first answer. A distant
    # flute climbs out of the texture on the return to the title.
    x = join(cut(suite, 0, 90), cut(suite, 288, 294))
    ride(x, (0,0), (12,0), (23,-3), (24,-20), (34,-17), (36,0), (70,-1), (76,-3), (89,-2), (90,0))
    place(x, cut(light, 0, 12), 10.95, -7)
    place(x, cut(light, 12, 24), 23.97, -3.2)
    place(x, cut(light, 24, 36), 35.96, -12.7)
    place(x, cut(light, 48, 73), 71.04, -12.9)
    # A pair of felt, muted knocks, abstracted from the hull percussion.
    knock = band(cut(wall, 24.036, 24.315), 140, 1800)
    for t, gain in [(1.52,-19), (37.52,-22), (73.52,-25)]:
        place(x, knock, t, gain, .003, .18)
        place(x, respeed(knock, .916), t+.375, gain-1.6, .003, .18)
    finish('theme', 'Two Knocks', x, [SUITE, 'last-light', 'in-the-wall'])

    x = cut(suite,108,180)
    x -= .24*filt(x, 97, rate=R)
    ride(x, (0,0), (34,0), (36,-2.5), (68,-2.5), (72,-3.3))
    finish('drive', 'Boarding Order', x, [SUITE])

    # The motor gets twelve seconds at full speed before steel takes back
    # the pulse. Cut the long dance break to leave room for attacks.
    x = join(cut(wall, 6, 60), cut(wall, 72, 93))
    x = .61*x + .39*filt(x, 5350, rate=R)
    # Keep the struck wood audible between pack calls without adding bass
    # under the explosions. Filter both ways to align the parallel attacks.
    wood = band(band(x, 220, 1050)[::-1], 220, 1050)[::-1]
    sub = filt(filt(x, 97, rate=R)[::-1], 97, rate=R)[::-1]
    x += .39*wood - .31*sub
    ride(x, (0,1.8), (17,1.8), (18,0), (39,0), (42,-5), (65,-5.3), (66,0), (75,0))
    finish('breach', 'In the Wall', x, ['in-the-wall'])

    x = cut(suite,216,264)
    rig = band(cut(wall, 36, 84), 90, 4900)
    ride(rig, (0,-3), (12,-3), (23,-9), (24,-2), (36,0), (46,2))
    place(x, rig, 0, -8)
    ride(x, (0,0), (30,-.8), (42,-1.7), (48,-2.4))
    finish('overload', 'The Other Key', x, [SUITE, 'in-the-wall'])
    del suite, light, wall

    # Unsettle the familiar D pedal by dropping a whole tone. The second
    # voice is a band of the reed, shifted down into the wooden percussion.
    x = cut(read('blue-resin'), 0, 80)
    reed = band(respeed(read('lower-decks'), 2**(-2/12)), 155, 1900)
    place(x, cut(reed, 0, 20.25), 5.2, -11.2, 2.4, 3.2)
    place(x, cut(reed, 60.61, 82), 43.82, -14, 1.4, 4)
    place(x, cut(reed, 93.4, 107), 65, -14.6, .9, 2.8)
    finish('undertow', 'Blue Resin', x, ['blue-resin', 'lower-decks'])

    strings = read('thirteen')
    x = cut(strings, 0, 72)
    tail = cut(strings, 72, 80)
    place(x, tail, 0, -2, .003, 5)
    finish('berth', 'Thirteen', x, ['thirteen'])
    coda = cut(read('orchard-coda'), 0, 37)
    finish('orchard', 'Fourteen Orchard Row', np.pad(coda, ((round(.39*R), 0), (0, 0))), ['orchard-coda'], False)
    write_json(MIX/'score.json', dict(titles=names, timing=timing, sources=sources))


if __name__ == '__main__':
    score()
