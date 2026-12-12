"""Last Signal, original Containment score. 32 bars of 4/4 at 96 BPM in D minor."""

import numpy as np
from scipy import ndimage
import soundfile as sf
from studio import (
    AUDIO,
    SESSION,
    SR,
    TAU,
    active,
    band,
    clock,
    drum,
    encode,
    hz,
    instrument,
    place,
    room,
    shape,
    stereo,
)

BEAT = 0.625
LENGTH = 128 * BEAT
rng = np.random.default_rng(4307)


def track():
    return np.zeros((round(LENGTH * SR), 2))


# Bass, tenor, inner voices and top line. The seconds stay open for the piano.
chords = {
    "d": (38, 45, 50, 53, 64),
    "b": (34, 41, 50, 57, 65),
    "g": (31, 43, 50, 58, 65),
    "c": (36, 43, 52, 55, 62),
    "a": (33, 45, 52, 58, 61),
    "s": (33, 40, 50, 57, 64),
    "f": (29, 41, 48, 57, 64),
    "e": (39, 46, 51, 55, 62),
}
form = "ddbbggsa" + "dbfcgebs" + "bbfcggds" + "dbgcbeds"
# Beat, key, held beats. The exposed fifth and the half-step answer recur in the coda.
lines = [
    [
        (0, 62, 1.45),
        (1.5, 69, 0.9),
        (2.5, 70, 0.46),
        (3, 65, 2.4),
        (5.5, 64, 0.9),
        (6.5, 62, 2.9),
        (10, 57, 1.4),
        (11.5, 60, 0.85),
        (12.5, 62, 2.75),
    ],
    [
        (0.5, 55, 1),
        (1.5, 62, 1),
        (2.5, 65, 0.5),
        (3, 69, 2),
        (5, 67, 1.25),
        (6.5, 65, 1.4),
        (8, 64, 2.5),
        (10.5, 62, 1.15),
        (12, 61, 2.7),
        (15, 57, 0.8),
    ],
    [
        (0, 62, 1.45),
        (1.5, 69, 0.85),
        (2.5, 70, 0.48),
        (3, 65, 2.5),
        (5.5, 62, 1.4),
        (7, 60, 2.4),
        (9.5, 65, 0.9),
        (10.5, 69, 1.15),
        (12, 67, 2.6),
        (14.75, 64, 0.9),
    ],
    [
        (0, 62, 2.3),
        (2.5, 58, 0.8),
        (3.5, 55, 2),
        (5.5, 58, 0.95),
        (6.5, 63, 1.3),
        (8, 65, 1.7),
        (10, 60, 1.25),
        (11.5, 62, 2),
        (13.5, 64, 1.2),
    ],
    [
        (0, 65, 1.35),
        (1.5, 72, 0.9),
        (2.5, 74, 1.4),
        (4, 69, 2.8),
        (7, 65, 1.45),
        (8.5, 60, 1.28),
        (10, 65, 1.35),
        (11.5, 67, 2.6),
        (14.5, 64, 1.2),
    ],
    [
        (0, 67, 1.3),
        (1.5, 70, 1.4),
        (3, 74, 2.7),
        (6, 72, 1.6),
        (8, 69, 2.4),
        (10.5, 65, 0.95),
        (11.5, 64, 2.15),
        (14, 62, 1.5),
    ],
    [
        (0, 62, 1.45),
        (1.5, 69, 0.92),
        (2.5, 70, 0.46),
        (3, 65, 2.25),
        (5.5, 62, 2.4),
        (8, 58, 1.4),
        (9.5, 62, 0.94),
        (10.5, 65, 1.4),
        (12, 64, 2.55),
        (15, 60, 0.85),
    ],
    [
        (0, 58, 1.4),
        (1.5, 65, 1),
        (2.5, 69, 0.45),
        (3, 67, 2.35),
        (5.5, 63, 1.35),
        (7, 62, 3.8),
        (12.5, 57, 2.6),
    ],
]


def cloud(key, duration):
    """Slowly beating, asymmetric stereo oscillators behind the live players."""
    t = clock(duration)
    y = np.zeros((len(t), 2))
    for detune, pan in [(-8, -0.81), (-2, 0.33), (3, -0.25), (9, 0.85)]:
        phase = TAU * hz(key) * 2 ** (detune / 1200) * t + rng.uniform(0, TAU)
        phase += 0.20 * np.sin(TAU * rng.uniform(0.28, 0.65) * t)
        voice = (
            np.sin(phase) + 0.27 * np.sin(phase * 2) + 0.16 * np.sin(phase * 3) + 0.075 * np.sin(phase * 5)
        )
        y += voice[:, None] * np.sqrt([1 - pan, 1 + pan])
    return shape(active(y), 0.65, 0.95)


def pluck(key):
    t = clock(1.25)
    p = TAU * hz(key) * t
    y = np.sin(p + 0.9 * np.exp(-16 * t) * np.sin(2.007 * p)) + 0.34 * np.sin(2.003 * p) * np.exp(-5 * t)
    return shape(y * np.exp(-5.4 * t), 0.008, 0.22)


def melody():
    piano, cantus, strings, pad, pulse = [track() for _ in range(5)]
    for phrase, line in enumerate(lines):
        for j, (beat, key, hold) in enumerate(line):
            at = BEAT * (beat + 16 * phrase) + rng.uniform(-0.011, 0.018)
            voice = instrument("felt", key, hold * BEAT + 1.12, 0.003, 0.89, 3)
            gain = (0.61 if j in (0, 3, 6) else 0.46) * rng.uniform(0.9, 1.1)
            place(piano, voice, at, gain, -0.16)
            place(piano, voice[:, ::-1], at + BEAT * 0.75, gain * 0.19, 0.56)
            place(piano, voice, at + BEAT * 1.5, gain * 0.085, -0.58)
            place(piano, pluck(key - 12), at + 0.018, gain * 0.48, 0.09)
            if phrase in (2, 3, 4, 5, 6) or hold >= 2.2:
                player = ["bow", "bow", "horn", "bow", "high", "high", "horn", "bow"][phrase]
                note = key if player == "high" else key - 12
                y = instrument(player, note, hold * BEAT + 0.28, 0.12, 0.28)
                place(cantus, y, at - 0.09, 0.44 if phrase in (4, 5) else 0.34, 0.18)
                if phrase in (4, 5):
                    place(
                        cantus,
                        instrument("horn", key - 12, hold * BEAT + 0.29, 0.13, 0.32),
                        at - 0.05,
                        0.28,
                        -0.23,
                    )

    for bar, symbol in enumerate(form):
        at = bar * 4 * BEAT
        root, low, mid, third, top = chords[symbol]
        lift = [0.6, 0.76, 0.93, 0.8, 1.03, 1.13, 0.8, 0.54][bar // 4]
        for voice, key, gain, pan in [
            ("bow", low, 0.26, 0.26),
            ("viola", mid, 0.18, -0.34),
            ("high", top, 0.115, -0.49),
        ]:
            if bar < 3 and voice == "high":
                continue
            y = instrument(voice, key, BEAT * 4 + 0.76, 0.38, 0.52)
            place(strings, y, at - 0.28 + rng.uniform(-0.06, 0.08), gain * lift, pan)
        for key, gain in [(root, 0.305), (mid, 0.135), (third, 0.175), (top, 0.073)]:
            place(pad, cloud(key, BEAT * 4 + 1.14), at - 0.44, gain * lift)
        place(piano, instrument("felt", root + 12, 3.45, 0.012, 1), at + 0.012, 0.34, 0.07)
        if bar % 4 == 0:
            place(pulse, drum("gong", 0.51, 5, 55, 1400), at - 0.04, 0.20, -0.1)
            place(pulse, drum("floor", 1.20, 2.3), at, 0.47)
        if bar % 8 == 7:
            place(pulse, drum("air", 0.71, 2.25, 340, 5400)[::-1], at + 4 * BEAT - 2.25, 0.085, 0.34)
        for i, key in enumerate([root + 12, low + 12, mid + 12, third, mid + 12, low + 12, top, third]):
            if bar < 4 and i not in (0, 3, 6) or bar > 29:
                continue
            power = [0.18, 0.07, 0.065, 0.132, 0.055, 0.075, 0.119, 0.052][i]
            place(pulse, pluck(key), at + i * BEAT / 2, power * lift, (-1) ** i * 0.46)
            place(pulse, pluck(key), at + i * BEAT / 2 + BEAT * 0.75, power * 0.42, (-1) ** (i + 1) * 0.7)
            if i in (0, 3, 6) and bar >= 4:
                place(pulse, drum("rim", 0.62, 0.12, 450, 4600), at + i * BEAT / 2, 0.024 * lift, 0.4)
    return (
        room(piano, 3.45, 0.52, 5400, 23)
        + room(cantus + strings, 2.9, 0.45, 4400, 29)
        + pad
        + room(pulse, 1.75, 0.31, 4100, 15)
    )


def drive_note(key, duration):
    t = clock(duration)
    p = TAU * hz(key) * t
    wave = (
        np.sin(p)
        + 0.49 * np.sin(p * 2.008)
        + 0.25 * np.sin(p * 2.99)
        + 0.18 * np.sin(p * 5.01)
        + 0.09 * np.sin(p * 7)
    )
    return shape(np.tanh(2.3 * wave) * np.exp(-2.6 * t), 0.008, 0.065)


def rhythm():
    beat, bass, chug, horns = [track() for _ in range(4)]
    for bar, symbol in enumerate(form):
        root, low, mid, third, top = chords[symbol]
        at = bar * 4 * BEAT
        # The three accents hand off between the bass drums and the spiccato section.
        pattern = [
            [0, 3, 6, 8, 11, 14],
            [0, 3, 6, 10, 12, 14],
            [0, 2, 3, 6, 9, 11, 14],
            [0, 3, 5, 6, 8, 11, 13, 15],
        ][bar % 4]
        for j, i in enumerate(pattern):
            t = at + i * BEAT / 4
            k = root if i in (0, 3, 6, 8, 11) else low if j % 2 else root + 12
            gain = 1 if i == 0 else 0.8 if i in (3, 6, 11) else 0.54
            place(bass, drive_note(k, 0.32 if i in (0, 3, 8) else 0.19), t, gain * 0.69)
            key = root + 12 if i in (0, 3, 8) else mid if j % 2 else low
            voice = instrument("short2" if (bar + j) % 2 else "short", key, 0.44, 0.005, 0.17)
            place(chug, voice, t - 0.018 + rng.uniform(-0.008, 0.008), gain * 0.43, -0.22)
            if i in (0, 6, 11) or bar % 8 == 7 and i >= 12:
                place(chug, instrument("short", key + 12, 0.4, 0.005, 0.18), t - 0.026, gain * 0.22, 0.43)
        for i in [0, 6, 11] + ([14] if bar % 4 in (1, 3) else []):
            t = at + i * BEAT / 4
            power = 1.0 if i == 0 else 0.69 if i == 6 else 0.51
            place(beat, drum("boom", 1.48, 0.8, 40, 3300), t, power * 0.85)
            place(beat, drum("hide", 0.64, 0.37, 70, 2900), t + 0.009, power * 0.67, -0.12)
            u = clock(0.36)
            kick = np.sin(TAU * (51 * u + 2.35 * (1 - np.exp(-58 * u)))) * np.exp(-11 * u)
            place(beat, shape(kick, 0.002, 0.075), t, power * 1.26)
        for n in [4, 12] if bar // 4 % 3 == 1 else [8]:
            t = at + n * BEAT / 4
            place(beat, drum("tom", 0.76, 0.64), t - 0.007, 0.66, 0.32)
            place(beat, drum("snare", 0.7, 0.51, 150, 6500), t + 0.007, 0.55, -0.17)
            place(beat, drum("skin", 0.98, 0.38), t + 0.028, 0.31, -0.38)
        for i in range(8):
            t = at + i * BEAT / 2 + (0.009 if i % 2 else 0)
            place(
                beat,
                drum("rim", rng.uniform(0.8, 1.1), 0.115, 380, 8500),
                t,
                0.071 if i % 2 else 0.043,
                (-1) ** (i + bar) * 0.45,
            )
            noise = band(rng.normal(size=round(0.17 * SR)), 4400, 10800)
            place(
                beat,
                shape(noise * np.exp(-clock(0.17) * 29), 0.003, 0.05),
                t + 0.004,
                0.14 if i % 2 else 0.065,
                0.4,
            )
        if bar % 4 == 3:
            for j, i in enumerate([10, 12, 13, 14, 15]):
                place(
                    beat,
                    drum("tom", 0.95 - 0.079 * j, 0.48),
                    at + i * BEAT / 4,
                    0.36 + j * 0.05,
                    -0.6 + j * 0.29,
                )
            place(beat, drum("scrape", 0.53, 1.52, 650, 5100)[::-1], at + 4 * BEAT - 1.52, 0.11, -0.4)
        if bar % 4 in (0, 2):
            for voice, key, pan in [("horn", low, -0.25), ("brass", root, 0.17)]:
                y = instrument(voice, key, 1.53 if bar % 4 == 0 else 0.85, 0.09, 0.48)
                place(horns, y, at - 0.06, 0.38 if bar % 4 == 0 else 0.22, pan)
        if bar % 4 == 0:
            place(beat, drum("air", 0.78, 2.34, 350, 7700), at, 0.11, 0.38)
    return (
        room(beat, 1.44, 0.28, 4900, 14)
        + stereo(bass)
        + room(chug, 1.6, 0.33, 3400, 65)
        + room(horns, 2.37, 0.46, 3300, 51)
    )


def master(name, x, target):
    # Linked stereo compression and circular filtering keep the loop seam continuous.
    x = band(np.vstack((x[-SR:], x)), 33, 15800)[SR:]
    level = ndimage.uniform_filter1d(np.mean(x * x, axis=1), int(0.35 * SR), mode="wrap")
    x /= np.maximum(0.36, np.sqrt(np.maximum(level, 0)))[:, None] ** 0.45
    x = 0.91 * np.tanh(x * (target / 0.91) / np.mean(x * x) ** 0.5)
    sf.write(SESSION / (name + ".wav"), x, SR, subtype="PCM_24")
    # Leave real music on both sides of the splice for the MP3 transform windows.
    guard = SR // 4
    encode(AUDIO / (name + ".mp3"), np.vstack((x[-guard:], x, x[:guard])))
    print(name, "peak", abs(x).max(), "RMS", np.mean(x * x) ** 0.5)


if __name__ == "__main__":
    master("last-signal", melody(), 0.175)
    master("last-signal-drive", rhythm(), 0.187)
