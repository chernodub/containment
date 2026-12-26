"""Private room takes performed against a second, mechanical acoustic model.

A recording supplies the surface detail and drives the pressure, rubbing and
ring-down of the surrounding structure. All delays are circular, including the
stereo wall returns. A late event can keep ringing over the loop boundary.
"""
import numpy as np
from scipy import ndimage, signal


# Take in point, tape speed, passband, contribution relative to the shell.
# The same chain sounds very different behind two layers of pod glass and
# suspended in the open hold. Keep high friction out of the speech band.
SURFACE = {
    'cryogenics':     (4.7, .47,  450, 3800, .14),
    'habitation':     (0.0, .99,   64, 1300, .22),
    'security':       (1.6, .59,  190, 1320, .10),
    'cargo':          (3.6, .29,  310, 1650, .13),
    'communications': (1.1, .79, 1470, 2710, .12),
    'engineering':    (0.0, .88,   66, 2400, .65),
    'maintenance':    (0.0, .98,   70, 3700, .68),
    'infested':       (0.0, 1.0,   37,  330, .75),
    'containment':    (0.0, .97,   45,  980, .74),
    'reactor':        (0.0, 1.0,   36,  600, .92),
}

# Fundamental, bandwidth, secondary resonance, air centre, first wall (ms).
SHELL = {
    'cryogenics':     ( 96,  3, 192,  660, 18),  # compressor through double glazing
    'habitation':     (146, 40, 268,  570,  7),  # soft vents through cloth partitions
    'security':       ( 72, 10, 161,  430, 11),  # oil in the shutter rams
    'cargo':          ( 59, 14, 127,  395, 73),  # suspended span above the freight deck
    'communications': (133,  6, 247,  735,  5),  # offset cabinet motors
    'engineering':    ( 82,  9, 123,  630, 21),  # paired flywheels
    'maintenance':    (108, 19, 219,  490, 39),  # narrow copper pipe
    'infested':       ( 91, 24, 152,  370, 26),  # the hollow inside the membrane
    'containment':    (148,  5, 294,  625, 14),  # shield laminations
    'reactor':        ( 68, 11, 177, 1080, 59),  # turbine behind the bulkhead
}

# Structure response to the strongest surface movements. Centre, decay in
# seconds, pitch travel, relative strength and delay from excitation (ms).
RESPONSE = {
    'cryogenics':     (612, .068, -.08, .25,  11),  # stress fractures
    'habitation':     (221, .095, -.24, .38,  74),  # wood settling
    'security':       (143, .143, -.08, .62,  31),  # piston stop
    'cargo':          (118, .416,  .13, .57, 136),  # cable flex
    'communications': (451, .023, -.13, .32,   8),  # sealed relay contacts
    'engineering':    (105, .086, -.09, .43,  58),  # belt splice
    'maintenance':    (384, .044,  .72, .29,  23),  # trapped air
    'infested':       (375, .077, -.16, .15,  98),  # stretched filament
    'containment':    (297, .073,  .04, .37,  35),  # pressure on a loose lamination
    'reactor':        (113, .231, -.13, .58, 181),  # pressure release below the deck
}


def _unit(x):
    return x / max(1e-12, np.sqrt(np.mean(x*x)))


def _surface(name, raw, rate, size, frequencies):
    start, speed, low, high, gain = SURFACE[name]
    x = raw[round(start * rate):]
    if name == 'containment':
        # The transformers were recorded in opposing polarity. Make the
        # pressure wave common to both channels before building reflections.
        x = x * np.array([1., -1.])
    if name == 'infested':
        # Translate the subsonic contractions into audible tissue movement
        # without accelerating the breathing or repeating the performance.
        phase = np.exp(2j * np.pi * 53 * np.arange(len(x)) / rate)
        x = np.real(signal.hilbert(x, axis=0) * phase[:, None])
    if speed != 1:
        x = signal.resample_poly(x, 100, round(speed * 100), axis=0)
    width = min(len(x) // 6, round(rate * .28))
    x = x[:size + width]
    theta = np.linspace(0, np.pi / 2, width)[:, None]
    splice = x[-width:] * np.cos(theta) + x[:width] * np.sin(theta)
    x = np.concatenate((x[width:-width], splice))
    if len(x) != size:
        x = signal.resample(x, size, axis=0)
    # Zero-phase periodic bandpass. Preserve contact timing through the splice.
    f = frequencies / low
    curve = f**4 / (1 + f**4) / np.sqrt(1 + (frequencies / high)**8)
    x = np.fft.irfft(np.fft.rfft(x, axis=0) * curve[:, None], n=size, axis=0)
    x = _unit(x) * gain
    phase = 2 * np.pi * np.arange(size) / size
    if name == 'cryogenics':
        # A canopy only contracts on the falling edge of each cooling cycle.
        open_glass = (.5 + .5 * np.cos(2 * phase + .6 * np.sin(phase)))**4
        x *= (.19 + .81 * open_glass)[:, None]
    elif name == 'communications':
        travel = 3 * phase + .54 * np.sin(phase * 2)
        x *= (.08 + (.5 + .5 * np.sin(travel))**12)[:, None]
    elif name == 'cargo':
        # Pull the ring of the chain down toward the hollow cable sheath.
        shift = np.exp(-2j * np.pi * 2040 * np.arange(size) / rate)
        x = np.real(signal.hilbert(x, axis=0) * shift[:, None])
        curve = 1 / np.sqrt(1 + (frequencies / 420)**8)
        x = np.fft.irfft(np.fft.rfft(x, axis=0) * curve[:, None], n=size, axis=0)
    # Tame just the bright close-mic snaps before they reach the walls.
    limit = .86 if name in ('security', 'cargo', 'habitation') else 2.4
    return limit * np.tanh(x / limit)


def _structure(name, rate, size, frequencies, rng, motion):
    fundamental, width, overtone, vent, _ = SHELL[name]
    turn = np.arange(size) * (2 * np.pi / size)

    def air(hz, spread):
        spectrum = rng.standard_normal(len(frequencies)) + 1j * rng.standard_normal(len(frequencies))
        spectrum *= np.exp(-.5 * ((frequencies - hz) / spread)**2) * np.minimum(1, frequencies / 48)**3
        return _unit(np.fft.irfft(spectrum, n=size))

    # One motor carried by the structure. Air arriving through different
    # openings reaches the ears independently, with mono-safe bass below it.
    body = air(fundamental, width)
    upper = air(overtone, width * 1.7)
    breath = np.column_stack([air(vent, vent * .44) for _ in range(2)])
    pressure = ndimage.uniform_filter1d(motion, round(.43 * rate), mode='wrap')
    pressure = np.roll(pressure, round(.16 * rate))
    if name == 'engineering':
        # Two asynchronous shafts turn past their belt splices.
        body *= 1 + .17 * np.sin(turn * 28) + .09 * np.sin(turn * 35)
        breath *= (1 + .28 * np.cos(turn * 35 + .7))[:, None]
    elif name == 'communications':
        upper *= .9 + .36 * np.sin(turn * 7 + .4 * np.sin(turn * 2))
    elif name == 'maintenance':
        body *= 1 + .28 * np.sin(turn * 9) + .18 * np.sin(turn * 18 + .4)
    elif name == 'infested':
        breath *= (.34 + pressure * 1.8)[:, None]
        breath += (.16 + .31 * pressure[:, None]) * np.column_stack([air(987, 360) for _ in range(2)])
    elif name == 'containment':
        upper += .36 * np.sin(turn * round(147 * size / rate)) * np.sin(turn * 3)
    elif name == 'reactor':
        upper += .55 * air(531, 9) * (1 - pressure)
    motor = (.59 + .38 * pressure) * body + (.24 + .18 * motion) * upper
    return motor[:, None] + (.24 + .26 * pressure)[:, None] * breath


def _returns(name, rate, motion, rng):
    hz, decay, sweep, strength, delay = RESPONSE[name]
    points = signal.find_peaks(motion, distance=round(rate * .74))[0]
    points = points[np.argsort(-motion[points])[:5]]
    out = np.zeros((len(motion), 2))
    t = np.arange(round(rate * decay * 6)) / rate
    onset = np.minimum(1, t / min(.023, decay * .13))**2
    onset *= np.minimum(1, (t[-1] - t) / decay)
    for point in points:
        f = hz * rng.uniform(.86, 1.11)
        phase = 2 * np.pi * f * (t + sweep * (t - decay * (1 - np.exp(-t / decay))))
        ring = np.sin(phase) + .33 * np.sin(phase * 2.18) + .14 * np.sin(phase * 3.74)
        ring *= onset * np.exp(-t / decay) * strength * motion[point]
        pan = rng.uniform(-.54, .54)
        samples = (point + round(rate * delay / 1000) + np.arange(len(t))) % len(out)
        out[samples] += ring[:, None] * np.sqrt([1 - pan, 1 + pan])
    return out


def room(spec, take, rate):
    """Render a stereo room loop with the duration and headroom of the game cue."""
    name = spec['id'].removeprefix('ambience-')
    size = round(spec['durationSeconds'] * rate)
    rng = np.random.default_rng(int.from_bytes(name.encode(), 'little'))
    frequencies = np.fft.rfftfreq(size, 1 / rate)
    skin = _surface(name, take(spec['id']), rate, size, frequencies)
    power = ndimage.uniform_filter1d(np.mean(skin * skin, axis=1), round(.051 * rate), mode='wrap')
    energy = np.sqrt(np.maximum(0, power))
    floor, top = np.percentile(energy, [6, 97])
    motion = np.clip((energy - floor) / max(1e-10, top - floor), 0, 1)
    movement = ndimage.uniform_filter1d(motion, round(.075 * rate), mode='wrap')
    walls = _structure(name, rate, size, frequencies, rng, movement)
    x = walls + skin + _returns(name, rate, movement, rng)
    delay = SHELL[name][-1] * rate / 1000
    for scale, level in [(1, .18), (1.73, .12), (3.87, .08)]:
        echo = np.roll(skin[:, ::-1], round(delay * scale), axis=0)
        x += level * echo
    x -= np.mean(x, axis=0)
    x = _unit(x)
    # Leave about 15 dB between the bed and its mechanical peaks. A linked
    # envelope keeps the stereo image stable through a pressure change.
    peak = np.max(abs(x))
    crest = max(spec['targetPeak'] / spec['rmsCap'] * 1.19, 5.85)
    if peak < crest:
        envelope = ndimage.maximum_filter1d(np.max(abs(x), axis=1), round(rate * .022), mode='wrap')
        emphasis = ndimage.uniform_filter1d((envelope / peak)**6, round(rate * .012), mode='wrap')
        x *= 1 + (crest / peak - 1) * emphasis[:, None]
    else:
        excess = np.maximum(0, abs(x) - 2)
        x += np.sign(x) * ((crest - 2) * np.tanh(excess / (crest - 2)) - excess)
    x -= np.mean(x, axis=0)
    # Put the codec boundary in a quiet 80 ms pocket, away from moving
    # glass and pins. Rotate the finished ring without losing any material.
    quiet = ndimage.uniform_filter1d(np.mean(x*x, axis=1), round(rate * .08), mode='wrap')
    slope = np.max(abs(x - np.roll(x, 1, axis=0)), axis=1)
    splice = np.argmin(quiet + .3 * np.max(abs(x), axis=1) + 2 * slope)
    peak = np.max(abs(x))
    level = min(spec['targetPeak'] / peak, spec['rmsCap'] / np.sqrt(np.mean(x*x)))
    return np.roll(x, -int(splice), axis=0) * level
