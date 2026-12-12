"""Small stereo sampler for the offline music and Foley sessions. Time is in seconds."""

from functools import lru_cache
import subprocess

import imageio_ffmpeg
import numpy as np
from scipy import signal, ndimage
import soundfile as sf

from samples import BANKS, SAMPLES, SESSION, ROOT

SR = 44100
TAU = np.pi * 2
AUDIO = ROOT / "public/assets/audio"


def hz(key):
    return 440 * 2 ** ((key - 69) / 12)


def clock(seconds):
    return np.arange(round(seconds * SR)) / SR


def stereo(x):
    return np.column_stack((x, x)) if x.ndim == 1 else x


def band(x, lo, hi, order=2):
    return signal.sosfilt(signal.butter(order, (lo, hi), btype="bandpass", fs=SR, output="sos"), x, axis=0)


def shape(x, attack, release):
    y = x.copy()
    for seconds, view in [(attack, y), (release, y[::-1])]:
        n = min(len(x), round(seconds * SR))
        if n:
            view[:n] *= (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, n))).reshape((n,) + (1,) * (x.ndim - 1))
    return y


def active(x, seconds=0.075):
    """Match the loudest short window without normalizing the silence between notes."""
    power = np.mean(x * x, axis=1) if x.ndim > 1 else x * x
    energy = ndimage.uniform_filter1d(power, min(len(x), round(SR * seconds)), mode="constant")
    return x / max(1e-8, np.sqrt(np.max(energy)))


@lru_cache(None)
def read(file):
    x, rate = sf.read(file, always_2d=True)
    if rate != SR:
        x = signal.resample_poly(x, SR, rate, axis=0)
    x = x[:, :2] if x.shape[1] > 1 else stereo(x[:, 0])
    level = np.max(abs(x), axis=1)
    onset = int((level > 0.045 * level.max()).argmax())
    return x[max(0, onset - int(0.006 * SR)) :]


def pitch(x, speed, seconds):
    # All samples are band-limited before resampling.
    times = np.arange(min(round(seconds * SR), int((len(x) - 1) / speed))) * speed
    i = times.astype(int)
    return x[i] + (x[i + 1] - x[i]) * (times - i)[:, None]


def place(track, clip, at, gain=1, pan=0):
    src = stereo(clip) * (gain * np.sqrt([1 - pan, 1 + pan]))
    start = round(at * SR) % len(track)
    n = min(len(src), len(track) - start)
    track[start : start + n] += src[:n]
    if len(src) > n:
        track[: len(src) - n] += src[n:]


def room(x, seconds, wet, bandwidth, seed, wrap=True):
    """Decorrelated, damped reflections. Fold the tail across bar one on a loop."""
    rng = np.random.default_rng(seed)
    t = clock(seconds)
    out = stereo(x).copy()
    send = band(out.mean(axis=1), 140, bandwidth)
    for i in range(2):
        ir = rng.normal(size=len(t)) * np.exp(-6.8 * t / seconds) * np.clip((t - 0.023) * 25, 0, 1)
        ir /= np.linalg.norm(ir)
        for dt, level in [(0.016, 0.34), (0.047, -0.24), (0.087, 0.13)]:
            ir[round(SR * (dt + i * 0.005))] += level
        y = signal.oaconvolve(send, ir) * wet
        out[:, i] += y[: len(x)]
        if wrap:
            out[: len(y) - len(x), i] += y[len(x) :]
    return out


def key_number(bank, note):
    octave = (1 if bank == "felt" else 2) + int(note[-1])
    return octave * 12 + "C D EF G A B".index(note[0]) + int("#" in note)


@lru_cache(120)
def sample(bank, note):
    x = read(SAMPLES / (bank + note + ".wav"))
    lo, hi = {
        "felt": (72, 3900),
        "brass": (55, 1750),
        "horn": (68, 2350),
        "high": (180, 4000),
        "viola": (135, 3200),
    }.get(bank, (62, 4200))
    return active(band(x[: SR * 6], lo, hi), 0.16)


def instrument(bank, key, seconds, attack, release, cents=0):
    note = min(BANKS[bank][1].split(), key=lambda n: abs(key - key_number(bank, n)))
    speed = 2 ** ((key - key_number(bank, note) + cents / 100) / 12)
    return shape(pitch(sample(bank, note), speed, seconds), attack, release)


def drum(name, speed, seconds, lo=40, hi=6000):
    src = read(SAMPLES / (name + ".wav"))
    return shape(active(band(pitch(src, speed, seconds), lo, hi)), 0.002, seconds * 0.42)


def encode(path, x, kbps=160):
    path.parent.mkdir(exist_ok=True, parents=True)
    subprocess.run(
        [
            imageio_ffmpeg.get_ffmpeg_exe(),
            "-loglevel",
            "error",
            "-y",
            "-f",
            "f32le",
            "-ar",
            str(SR),
            "-ac",
            "2",
            "-i",
            "-",
            "-codec:a",
            "libmp3lame",
            "-b:a",
            f"{kbps}k",
            "-write_xing",
            "1",
            str(path),
        ],
        input=stereo(x).astype("<f").tobytes(),
        check=True,
    )
