"""Containment effects edit session. Render complete one-shots to keep live voice counts low."""

from functools import lru_cache
from pathlib import Path
import subprocess
import numpy as np
from samples import ROOT, SESSION
from studio import (
    AUDIO,
    SR,
    TAU,
    active,
    band,
    clock,
    drum,
    encode,
    instrument,
    pitch,
    read,
    room,
    shape,
    stereo,
)

SOURCE = "411fcbdcccb40636a6a9f7e708279eebca5408c9"
TAKES = Path(__file__).parent / "takes"
rng = np.random.default_rng(7742)


@lru_cache(None)
def source(name):
    file = TAKES / (name + ".mp3")
    if not file.exists():
        # Always cut from the dry source, even on a second invocation.
        file = SESSION / SOURCE / file.name
        if not file.exists():
            file.parent.mkdir(exist_ok=True, parents=True)
            data = subprocess.check_output(
                ["git", "show", f"{SOURCE}:public/assets/audio/sfx/{file.name}"], cwd=ROOT
            )
            file.write_bytes(data)
    return read(file)


class Cut:
    def __init__(self, name, seconds):
        self.name = name
        self.seconds = seconds
        self.x = np.zeros((round(seconds * SR), 2))

    def layer(self, x, gain, at=0, pan=0):
        i = round(at * SR)
        count = min(len(x), len(self.x) - i)
        if count > 0:
            self.x[i : i + count] += stereo(x[:count]) * (gain * np.sqrt([1 - pan, 1 + pan]))

    def take(self, name, gain, speed=1, lo=55, hi=5800, at=0, pan=0, length=2, skip=0, reverse=False):
        x = pitch(source(name)[round(skip * SR) :], speed, length)
        y = active(band(x, lo, hi), 0.045)
        self.layer(shape(y[::-1] if reverse else y, 0.0015, min(0.038, length * 0.26)), gain, at, pan)

    def air(self, gain, at, length, lo, hi, pan=0, attack=0.005, decay=4):
        t = clock(length)
        noise = band(rng.normal(size=len(t)), lo, hi)
        y = shape(noise * np.exp(-decay * t / length), attack, length * 0.25)
        self.layer(active(y, 0.032), gain, at, pan)

    def knock(self, gain, end, length=0.2, at=0, pan=0, bend=2.7):
        t = clock(length)
        k = 18 / length
        p = TAU * end * (t + bend * (1 - np.exp(-k * t)) / k)
        x = np.tanh(1.45 * (np.sin(p) + 0.34 * np.sin(1.98 * p) + 0.19 * np.sin(3.12 * p)))
        self.layer(active(shape(x * np.exp(-5 * t / length), 0.002, 0.02), 0.04), gain, at, pan)

    def note(self, key, gain, at=0, pan=0, bank="felt"):
        length = self.seconds - at
        self.layer(
            instrument(bank, key, length, 0.004 if bank == "felt" else 0.042, length * 0.73), gain, at, pan
        )

    def print(self, space=0.09, ceiling=9200, drive=1.2):
        x = room(self.x, 0.68, space, 3850, 31, False) if space else self.x
        x = band(x, 35, ceiling)
        # Catch individual peaks, then leave some codec headroom. The game applies
        # its own final peak and RMS trims for each destination bus.
        x = np.tanh(active(x, 0.04) * (0.39 * drive))
        x = shape(x, 0.0015, min(0.07, self.seconds * 0.28))
        encode(AUDIO / "sfx" / (self.name + ".mp3"), 0.83 * x / np.max(abs(x)), 160)

    def loop(self):
        # Runtime polish owns the equal-power wrap, so keep both edges live.
        encode(AUDIO / "sfx" / (self.name + ".mp3"), 0.78 * self.x / np.max(abs(self.x)), 112)


def arsenal():
    # Keep the close report, action and deck bounce as three separate game events.
    for name, length, speed, weight in [
        ("pistol", 0.315, 1.42, 108),
        ("rifle", 0.222, 1.16, 89),
        ("shotgun", 0.735, 0.97, 66),
    ]:
        for i in range(3):
            suffix = ["", "-b", "-c"][i]
            c = Cut("weapon-" + name + "-blast" + suffix, length)
            rate = speed * [1, 0.949, 1.064][i]
            c.take("weapon-shotgun-blast", 0.79, rate, 165, 8400, length=length * 0.8, skip=i * 0.002)
            c.take(
                "explosion-small", 0.44, rate * 1.04, 145, 3400, at=0.006 + i * 0.002, length=length * 0.65
            )
            c.knock(0.89, weight + i * 3, length * 0.64, 0.003)
            c.air(0.44, 0.001, 0.083, 560, 7800)
            c.air(0.58, 0.011, length * 0.9, 145, 1100, pan=0.06, decay=5.1)
            c.take(
                "reload-bolt-rack", 0.31, rate * 0.84, 160, 4500, at=0.037 + i * 0.004, pan=0.24, length=0.14
            )
            if name == "shotgun":
                c.take("steel", 0.52, 0.88 + i * 0.06, 55, 720, at=0.022, length=0.51)
                c.take("explosion-medium", 0.41, 1.2, 110, 1480, at=0.047, pan=-0.16, length=0.58)
            elif name == "pistol":
                c.take("lock", 0.22, 1.3, 240, 4800, at=0.073, pan=-0.23)
            c.print(0.19 if name == "shotgun" else 0.105, 8700, 1.45)
    c = Cut("weapon-shotgun-pump", 0.39)
    c.take("weapon-shotgun-pump", 0.46, 0.82, 140, 3650, length=0.29)
    c.take("reload-bolt-rack", 0.8, 0.89, 120, 4200, length=0.125)
    c.take("lock", 0.75, 0.84, 145, 3400, at=0.155, pan=0.18)
    c.knock(0.55, 120, 0.12, 0.171)
    c.print()
    for name, length, rate in [("shotgun-shell", 0.47, 0.74), ("brass-casing", 0.23, 0.99)]:
        c = Cut("weapon-" + name, length)
        for t, gain, pan in [(0, 0.75, -0.16), (0.108, 0.37, 0.09), (0.18, 0.22, 0.21), (0.31, 0.09, 0.41)]:
            if t < length:
                c.take("weapon-shotgun-shell", gain, rate + t, 380, 4800, t, pan, 0.068)
                c.knock(0.36 * gain, 315 * rate, 0.064, t, pan, 1.24)
        c.print(0.12, 4600)
    for name, length, source_name, pitch_rate in [
        ("reload-mag-out", 0.26, "reload-mag-out", 0.75),
        ("reload-mag-in", 0.3, "reload-mag-in", 0.83),
        ("reload-bolt-rack", 0.36, "reload-bolt-rack", 0.9),
        ("weapon-switch", 0.24, "weapon-switch", 0.87),
        ("weapon-grenade", 0.31, "weapon-grenade", 0.58),
        ("weapon-dry", 0.124, "lock", 1.24),
    ]:
        c = Cut(name, length)
        c.take(source_name, 0.54, pitch_rate, 175, 5000)
        c.take("lock", 0.53, 0.92, 125, 2800, at=length * 0.37)
        c.knock(0.55, 147, length * 0.47, at=length * 0.45)
        c.air(0.18, 0.01, length * 0.75, 180, 1850, attack=0.03)
        c.print(0.05, 4900)
    c = Cut("weapon-rocket-launch", 0.86)
    c.take("weapon-rocket-launch", 0.78, 1.02, 52, 4250)
    c.take("explosion-small", 0.65, 0.78, 85, 4700)
    c.knock(0.82, 63, 0.37)
    for p in [-0.72, 0.72]:
        c.air(0.37, 0.02, 0.78, 240, 1950, p, 0.079, 2.4)
    c.print(0.24)
    c = Cut("weapon-plasma-discharge", 0.39)
    c.take("weapon-plasma-discharge", 0.67, 1, 86, 3800)
    c.knock(0.82, 89, 0.29)
    c.take("ability-overload-impact", 0.36, 0.71, 290, 4300, length=0.095)
    t = clock(0.33)
    p = TAU * (114 * t + 8.8 * (1 - np.exp(-41 * t)))
    c.layer(shape(np.sin(p + 0.92 * np.sin(p * 1.56)) * np.exp(-11 * t), 0.004, 0.07), 1.1)
    c.print(0.15)


def contact():
    # Contact materials need different envelopes, even when two arrive in one frame.
    for name, sample, weight, rate, length in [
        ("armor", "ice", 151, 1.18, 0.226),
        ("blocked", "lock", 88, 0.71, 0.18),
        ("kill", "husk", 79, 0.75, 0.35),
        ("flesh", "husk", 115, 0.87, 0.185),
        ("body", "impact-body", 76, 0.87, 0.385),
        ("wall", "steel", 68, 1.11, 0.45),
        ("hurt", "reload-bolt-rack", 94, 0.7, 0.43),
        ("plasma-hit", "ice", 102, 0.64, 0.26),
    ]:
        c = Cut("impact-" + name, length)
        c.take("impact-" + name, 0.47, 0.94, 90, 4800)
        c.take(sample, 0.58, rate, 130, 3800, at=0.004)
        c.knock(0.57, weight, min(0.23, length))
        if name in ("flesh", "body", "kill"):
            c.take("enemy-spitter-death", 0.20, 0.53, 280, 3400, at=0.013)
        if name in ("armor", "wall", "hurt"):
            c.take("reload-mag-in", 0.36, 0.77, 250, 4500, at=0.033, pan=0.28)
        if name in ("kill", "hurt"):
            c.take("ice", 0.46, 0.68, 260, 4400, at=0.056, pan=-0.16)
        c.print(0.10, 3800)
    for name, length, rate in [("small", 0.67, 1.28), ("medium", 1.15, 1), ("large", 1.44, 0.78)]:
        c = Cut("explosion-" + name, length)
        c.take(c.name, 0.88, 1, 44, 5400)
        c.take("weapon-shotgun-blast", 0.72, rate * 0.84, 150, 5600)
        c.knock(0.9, 58 * rate, 0.36)
        c.air(0.54, 0.022, length, 165, 1650, attack=0.038, decay=3.1)
        for i in range(7):
            c.take(
                "ice" if i % 2 else "husk",
                0.21 - i * 0.019,
                0.49 + i * 0.085,
                240,
                4600,
                at=length * (0.19 + i * 0.103),
                pan=(-1) ** i * 0.62,
                length=0.18,
                skip=0.018 * i,
            )
        c.print(0.27, 7000, 1.55)


def creatures():
    # Keep the warning, attack and fall recognizable as one animal. Start each
    # warning with a short, localized gesture before the resonant body.
    for family, colors, size, seconds in [
        ("crawler", ("husk", "ice", "husk"), 1.16, (0.39, 0.32, 0.38)),
        ("spitter", ("enemy-carrier-warning", "spore", "husk"), 0.92, (0.55, 0.46, 0.54)),
        ("stalker", ("maw", "gust", "enemy-brute-death"), 1.07, (0.59, 0.46, 0.62)),
        ("brute", ("maw", "snap", "maw"), 0.81, (0.91, 0.63, 0.94)),
        ("carrier", ("spore", "husk", "enemy-spitter-death"), 0.73, (0.66, 0.54, 0.69)),
        ("boss", ("maw", "maw", "maw"), 0.56, (0.98, 0.88, 1.17)),
    ]:
        for i, phase in enumerate(["warning", "attack", "death"]):
            c = Cut("enemy-" + family + "-" + phase, seconds[i])
            c.take(c.name, 0.62 if family != "crawler" else 0.4, 0.84, 91, 3990)
            c.take(
                colors[i],
                0.67,
                size * [0.96, 1.09, 0.86][i],
                98,
                3480,
                at=0.013,
                skip=0.27 if colors[i] == "maw" and i == 2 else 0,
            )
            if family in ("brute", "boss", "stalker"):
                c.take(
                    "enemy-brute-warning" if i == 0 else "enemy-brute-death",
                    0.55,
                    size * 0.85,
                    72,
                    1940,
                    at=0.06,
                )
                c.air(0.25, 0.07, c.seconds * 0.88, 190, 1150, attack=0.13, decay=1.6)
                if i == 1:
                    c.take("impact-body", 0.51, 0.78, 90, 2800, at=0.074)
            elif family == "crawler":
                for j, at in enumerate([0.012, 0.077, 0.142]):
                    c.take(
                        "husk",
                        0.54 - j * 0.09,
                        0.67 + j * 0.17,
                        360,
                        3600,
                        at=at,
                        skip=0.043 * j,
                        length=0.064,
                    )
            else:
                c.take("enemy-spitter-attack", 0.53, 0.81 if i == 0 else 1.04, 160, 2300, at=0.012)
                for j in range(5):
                    c.knock(0.25, 142 + 72 * rng.random(), 0.073, 0.04 + 0.06 * j, bend=1.36)
                c.take("enemy-spitter-death", 0.19, 0.51, 230, 3050, at=0.1)
            c.knock(0.33 if i == 0 else 0.57, 108 * size, 0.19, 0.015 if i == 0 else 0.004)
            if i == 2:
                c.take("impact-body", 0.56, size, 80, 2900, at=c.seconds * 0.36)
            c.print(0.11, 3550, 1.04)


def powers():
    for element, moves in [
        ("kinetic", [("ram", 0.48), ("seismic-slam", 1.04), ("bulwark", 0.69), ("railbreaker", 1.37)]),
        ("cryo", [("frost-trail", 0.6), ("cryo-nova", 1.13), ("glacier", 1.08), ("whiteout", 1.29)]),
        ("pyro", [("afterburn", 0.53), ("flashfire", 0.8), ("napalm-charge", 0.91), ("meltdown", 1.31)]),
        ("arc", [("static-step", 0.48), ("overload", 0.84), ("tesla-pylon", 0.77), ("overclock", 1.1)]),
    ]:
        for i, (name, seconds) in enumerate(moves + [("cast", 0.29), ("pulse", 0.23), ("tail", 0.46)]):
            c = Cut("ability-" + (name + "-impact" if i < 4 else name + "-" + element), seconds)
            c.take(c.name, 0.59, 0.94, 66, 5350)
            c.knock(0.69, [101, 71, 86, 57, 125, 133, 91][i], min(seconds, 0.34))
            if element == "kinetic":
                c.take("reload-bolt-rack", 0.54, 0.79, 160, 4200)
                c.take("steel", 0.74, 0.94, 52, 1240, at=0.033)
                c.take("ice", 0.36, 0.71, 310, 3600, at=0.105, pan=0.24)
                if i in (1, 3):
                    c.take("explosion-medium", 0.57, 1.08, 80, 1560, at=0.027)
            elif element == "cryo":
                c.take("ice", 0.76, 0.83, 130, 4800)
                for j in range(9 if seconds > 0.6 else 3):
                    t = seconds * (0.11 + 0.081 * j)
                    c.take(
                        "ice",
                        0.31 - j * 0.024,
                        rng.uniform(0.68, 1.26),
                        420,
                        5300,
                        at=t,
                        pan=(-1) ** j * 0.72,
                        length=0.153,
                        skip=rng.uniform(0, 0.1),
                    )
                c.air(0.29, 0.012, seconds * 0.93, 560, 5500, attack=0.073, decay=2.6)
                c.note(69, 0.19, 0.057, 0.27)
            elif element == "pyro":
                c.take("ability-afterburn-impact", 0.58, 0.78, 80, 2500)
                c.take("gust", 0.41, 1.15, 105, 1620, at=0.056)
                c.air(0.55, 0.009, seconds, 123, 1280, attack=0.067, decay=2.7)
                for j in range(8):
                    c.air(
                        0.19, 0.035 + seconds * rng.random() * 0.84, 0.046, 550, 3560, rng.uniform(-0.7, 0.7)
                    )
            else:
                c.take("lock", 0.54, 0.93, 140, 3200)
                c.take("ability-overload-impact", 0.45, 0.64, 250, 4600, at=0.034)
                t = clock(seconds)
                phase = TAU * (114 * t + 2.6 * (1 - np.exp(-19 * t)))
                coil = np.sin(phase + 1.6 * np.sin(phase * 1.995)) * (0.7 + 0.3 * np.cos(TAU * 26 * t))
                c.layer(shape(coil * np.exp(-4.3 * t / seconds), 0.006, 0.04), 0.85)
                for j in range(6):
                    c.air(0.33 - j * 0.04, 0.013 + seconds * j * 0.11, 0.05, 580, 4800, (-1) ** j * 0.58)
            c.print(0.24 if i == 3 else 0.135, 5450)
    for name, key in [("freeze", 62), ("shatter", 69), ("reactor", 50)]:
        c = Cut("elemental-" + name, 0.47 if name == "freeze" else 0.62)
        c.take(c.name, 0.59, 0.91, 90, 3750)
        c.take("steel" if name == "reactor" else "ice", 0.64, 0.81, 97, 4200)
        c.knock(0.68, 78)
        c.note(key, 0.25, 0.032)
        c.print(0.17, 4950)


def console():
    # A gloved press, a moving latch, and a short pitched resonance. Navigation
    # stays percussive. The D–A signature is reserved for confirmation and rewards.
    for name, length, rate, body in [
        ("hover", 0.076, 1.31, 230),
        ("slider", 0.07, 1.22, 255),
        ("select", 0.136, 1.06, 180),
        ("tab", 0.127, 0.92, 159),
        ("toggle", 0.168, 1.04, 143),
        ("back", 0.19, 0.84, 134),
        ("confirm", 0.28, 0.97, 138),
        ("denied", 0.16, 0.71, 117),
        ("purchase", 0.41, 0.84, 131),
        ("reroll", 0.36, 1.18, 169),
        ("ability-ready", 0.136, 1.12, 209),
        ("card-deal", 0.134, 0.93, 188),
        ("card-pick", 0.214, 0.86, 141),
        ("slot-click", 0.24, 0.75, 123),
        ("combo-snap", 0.34, 1.03, 148),
    ]:
        c = Cut("ui-" + name, length)
        small = name in ("slider", "hover", "card-deal")
        c.take("ui-select" if small else "lock", 0.44, rate, 130, 3200, length=length * 0.56)
        c.knock(0.6, body, length * 0.77, bend=0.88)
        if not small:
            c.take("ui-confirm", 0.47, rate, 170, 2150, at=length * 0.29, pan=0.1)
        if name in ("card-deal", "card-pick", "reroll", "tab"):
            c.air(0.33, 0.002, length * 0.9, 370, 3100, -0.32, 0.024, 2.4)
        if name in ("confirm", "purchase", "card-pick", "combo-snap", "ability-ready"):
            c.note(57, 0.28, 0.009, -0.15)
            c.note(62, 0.3, length * 0.24, 0.27)
        if name in ("denied", "back", "slot-click"):
            c.knock(0.52, body * 0.77, length * 0.44, length * 0.46, bend=0.76)
        c.print(0.075, 3150, 0.95)
    for name, length, notes, foley in [
        ("draft-reveal", 0.81, [50, 57], "ui-draft-reveal"),
        ("boon-acquired", 0.79, [50, 57, 62], "lock"),
        ("rarity-experimental", 1.14, [50, 57, 62, 69], "ui-rig-equip"),
        ("rarity-flourish", 1.39, [50, 57, 62, 65, 69], "ui-draft-reveal"),
        ("slot-capstone", 1.04, [38, 50, 57, 62], "steel"),
        ("rig-equip", 0.68, [45, 50], "ui-rig-equip"),
        ("checkpoint", 0.53, [57, 50], "ui-checkpoint"),
        ("room-enter", 0.86, [38, 45], "ui-room-enter"),
        ("room-clear", 1.61, [50, 57, 62, 65], "ui-room-clear"),
        ("boss-intro", 1.78, [38, 39, 33], "ui-boss-intro"),
        ("overdrive-ready", 0.89, [45, 50, 57], "ui-overdrive-ready"),
        ("death", 2.05, [50, 49, 45, 38], "ui-death"),
        ("victory", 2.66, [50, 57, 62, 65, 69, 74], "ui-victory"),
    ]:
        c = Cut("ui-" + name, length)
        c.take(foley, 0.48, 0.89, 64, 3400)
        c.take("lock", 0.42, 0.84, 155, 2700, at=0.05)
        c.knock(0.44, 81, 0.26, 0.014)
        big = name in ("boss-intro", "death", "victory", "room-clear", "slot-capstone", "rarity-flourish")
        for j, key in enumerate(notes):
            at = 0.036 + length * 0.43 * j / len(notes)
            c.note(key, 0.48, at, (-1) ** j * 0.32)
            if big and j in (0, 2):
                c.note(key, 0.31, at + 0.013, 0.13, "bow" if name != "boss-intro" else "brass")
        if big:
            c.layer(drum("floor", 1.46, 1.2), 0.38)
            c.layer(drum("air", 0.69, 1.2, 390, 4200), 0.087, 0.13, -0.37)
        c.print(0.41 if big else 0.22, 4200, 1.03)


def alerts():
    for name, length, foley, weight in [
        ("critical", 0.36, "impact-body", 94),
        ("flank", 0.28, "ui-rig-equip", 148),
        ("ambush", 0.33, "lock", 109),
        ("armor-break", 0.28, "ice", 123),
        ("pickup", 0.29, "ui-confirm", 171),
        ("resolved", 0.33, "ui-select", 194),
        ("exposed", 0.28, "lock", 158),
        ("hazard-steam", 0.43, "gust", 119),
        ("hazard-coolant", 0.4, "ice", 121),
        ("hazard-hatch", 0.44, "reload-bolt-rack", 93),
        ("hazard-arc", 0.4, "ability-overload-impact", 144),
    ]:
        c = Cut("alert-" + name, length)
        c.take(foley, 0.54, 0.87, 94, 3500)
        c.knock(0.62, weight, 0.13, bend=1.5)
        c.knock(
            0.49, weight * (1.34 if name in ("critical", "flank", "ambush") else 0.73), 0.16, 0.098, bend=1.07
        )
        if name.startswith("hazard"):
            c.air(0.23, 0.015, length, 370, 2450, attack=0.045)
        elif name == "pickup":
            c.note(62, 0.44, 0.057)
        elif name == "armor-break":
            c.take("husk", 0.54, 0.85, 270, 4100, at=0.045)
        c.print(0.11, 3700)


def decks():
    # Two distinct floor materials. Pitch and alternate left/right changes happen live.
    for i, ground in enumerate(["plate", "plate", "grate", "grate"]):
        c = Cut("step-" + ground + ("-r" if i % 2 else "-l"), 0.245)
        c.take("impact-body", 0.53, 0.81 + i * 0.06, 116, 1900, length=0.155)
        c.knock(0.71, 99 + i * 6, 0.15, at=0.009, bend=1.3)
        c.layer(drum("skin", 0.65 + i * 0.06, 0.155, 70, 1260), 0.38, 0.017)
        c.take("ui-rig-equip", 0.29, 0.94, 210, 2100, at=0.037, length=0.19)
        if ground == "grate":
            c.take("reload-mag-in", 0.34, 0.76 + i * 0.05, 390, 3000, at=0.014, length=0.18)
        c.air(0.18, 0.046, 0.16, 280, 2400, attack=0.016)
        c.print(0.115, 3680)

    # Hollow structure, lateral air currents and a distant source in each room.
    for i, (name, lo, hi, detail, speed) in enumerate(
        [
            ("cryogenics", 130, 1650, "ice", 0.46),
            ("habitation", 92, 810, "ui-draft-reveal", 0.56),
            ("security", 155, 940, "reload-bolt-rack", 0.46),
            ("cargo", 87, 710, "steel", 0.74),
            ("communications", 235, 1730, "ability-overclock-impact", 0.57),
            ("engineering", 147, 1250, "weapon-rocket-launch", 0.5),
            ("maintenance", 105, 1400, "alert-hazard-steam", 0.55),
            ("infested", 82, 850, "enemy-carrier-warning", 0.49),
            ("containment", 122, 810, "maw", 0.37),
            ("reactor", 110, 1470, "ability-afterburn-impact", 0.53),
        ]
    ):
        duration = 6.25 + 0.12 * i
        c = Cut("ambience-" + name, duration)
        src = source(c.name)
        for j in range(2):
            bed = band(pitch(src, 0.97 + j * 0.06, 4.2), 41, 1900)
            c.layer(shape(active(bed), 0.48, 0.67), 0.39, 0 if not j else duration - len(bed) / SR)
        t = clock(duration)
        for side in [-1, 1]:
            air = active(band(rng.normal(size=len(t)), lo, hi))
            breath = 0.83 + 0.14 * np.sin(t * TAU * (0.17 + 0.015 * i) + side * 1.6) + 0.05 * np.sin(t * 4.2)
            c.layer(air * breath, 0.155, 0, side * 0.88)
        c.take(detail, 0.154, speed, 114, 1350, at=0.87 + i * 0.24, pan=(-1) ** i * 0.69, length=1.66)
        c.take("steel", 0.125, 0.7 + 0.04 * i, 68, 470, at=4.26, pan=(-1) ** (i + 1) * 0.49, length=1.31)
        c.loop()


def mechanisms():
    # Give the four long wind-ups a cadence distinct from their impact.
    for name, length, count, speed in [
        ("railbreaker", 0.63, 2, 0.69),
        ("seismic-slam", 0.46, 1, 0.73),
        ("napalm-charge", 0.39, 2, 0.95),
        ("overclock", 0.48, 3, 1.03),
    ]:
        c = Cut("ability-" + name + "-cast", length)
        c.take(c.name, 0.37, 0.83, 92, 2500)
        for i in range(count):
            at = 0.016 + i * length * 0.69 / count
            c.take("lock", 0.59, speed + i * 0.09, 140, 3200, at=at, length=0.14)
            c.knock(0.64, 106 * speed + i * 18, 0.18, at=at + 0.008, bend=1.42)
        c.air(0.43, 0, length, 110, 1780, attack=length * 0.52, decay=1.32)
        if name in ("railbreaker", "overclock"):
            t = clock(length)
            winding = np.sin(TAU * (70 * t + 39 * t * t / length))
            c.layer(shape(winding, length * 0.81, 0.044), 0.86)
        else:
            c.take("steel", 0.57, speed, 96, 1820, at=0.047, length=length * 0.83, reverse=True)
        c.print(0.09, 4100)

    c = Cut("weapon-vent", 0.655)
    c.take("lock", 0.68, 0.88, 125, 3100)
    c.take("gust", 0.56, 1.27, 117, 2000, at=0.036)
    c.air(0.49, 0.048, 0.57, 310, 2600, attack=0.048, decay=2.1)
    c.knock(0.52, 94, 0.29, 0.053)
    c.print(0.12, 3400)


def sustained_powers():
    # One bar after the runtime 25 ms edge trims and 220 ms overlap.
    bar = 2.5
    for name, lo, hi, flutter, texture in [
        ("bulwark", 62, 370, 2, "steel"),
        ("frost-trail", 280, 1800, 5, "ice"),
        ("glacier", 82, 610, 1, "ice"),
        ("whiteout", 127, 1250, 3, "ice"),
        ("afterburn", 146, 960, 27, "gust"),
        ("napalm-charge", 121, 1120, 8, "gust"),
        ("meltdown", 74, 675, 14, "gust"),
        ("tesla-pylon", 107, 720, 19, "snap"),
        ("overclock", 92, 490, 8, "lock"),
    ]:
        c = Cut("ability-" + name + "-loop", bar + 0.27)
        t = clock(c.seconds)
        c.take(c.name, 0.35, 0.86, 62, 1900, length=c.seconds)
        for pan in (-0.75, 0.75):
            hiss = active(band(rng.normal(size=len(t)), lo, hi))
            envelope = 0.86 + 0.14 * np.sin(TAU * flutter * t / bar + pan)
            c.layer(hiss * envelope, 0.24, pan=pan)
        if texture == "gust":
            for _ in range(25):
                c.air(
                    rng.uniform(0.055, 0.15),
                    rng.uniform(0.26, bar),
                    0.065,
                    550,
                    2900,
                    rng.uniform(-0.74, 0.74),
                )
        elif texture == "ice":
            for _ in range(6):
                c.take(
                    "ice",
                    0.23,
                    rng.uniform(0.52, 1.08),
                    170,
                    2600,
                    at=rng.uniform(0.26, bar - 0.18),
                    length=0.18,
                    skip=rng.uniform(0.01, 0.44),
                    pan=rng.uniform(-0.64, 0.64),
                )
        else:
            # Tuck motor harmonics under the D pedal in the score.
            phase = TAU * 184 * t / bar + 0.31 * np.sin(TAU * flutter * t / bar)
            c.layer(np.sin(phase) + 0.26 * np.sin(phase * 3), 0.30)
            for i in range(4):
                c.take(
                    texture,
                    0.27 if i % 2 == 0 else 0.16,
                    0.7 + i * 0.06,
                    170,
                    2400,
                    at=0.31 + i * bar / 4,
                    length=0.125,
                    pan=0.36 * (-1) ** i,
                )
        c.loop()


def suit():
    c = Cut("alert-elite", 0.48)
    c.take("maw", 0.61, 0.87, 68, 2410)
    for i, weight in enumerate([148, 129, 99]):
        c.take("alert-elite", 0.49, weight / 144, 110, 2200, at=i * 0.122, length=0.154)
        c.knock(0.61, weight, 0.17, at=i * 0.122, bend=1.18)
    c.print(0.16, 2900)

    # Two double beats. The runtime shortens heartbeat loops by 150 ms.
    for name, seconds, beats in [("system-heartbeat", 1.4, [0.17, 0.795]), ("ui-low-health", 0.415, [0.012])]:
        c = Cut(name, seconds)
        for at in beats:
            for delay, level, weight in [(0, 0.89, 73), (0.157, 0.51, 96)]:
                c.knock(level, weight, 0.221, at + delay, bend=0.66)
                c.layer(drum("skin", weight / 147, 0.17, 62, 510), level * 0.64, at + delay)
        if name == "system-heartbeat":
            c.loop()
        else:
            c.take("ui-rig-equip", 0.20, 0.61, 120, 1050)
            c.print(0.03, 1400)


if __name__ == "__main__":
    arsenal()
    contact()
    creatures()
    powers()
    console()
    alerts()
    decks()
    mechanisms()
    sustained_powers()
    suit()
