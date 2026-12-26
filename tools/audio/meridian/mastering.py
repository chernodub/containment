"""Offline edit room. The original sessions, intermediate audio and receipts stay private."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import numpy as np
from scipy import signal, ndimage
import soundfile as sf
import pyloudnorm as pyln

WORK = Path('artifacts/sound')
TAKES = WORK / 'takes'
MIX = WORK / 'mix'
PRESENTATION = Path('public/assets/audio')
RATE = 32000
SESSION = json.loads((WORK / 'session.json').read_text())


def amp(db):
    return 10 ** (db / 20)


def peak(x):
    return max(1e-10, np.max(abs(x)))


def rms(x):
    return np.sqrt(np.mean(np.square(x)) + 1e-12)


def source(name, rate=RATE, stereo=False):
    x, original = sf.read(TAKES / (name+'.mp3'), always_2d=True)
    if not stereo:
        x = x.mean(axis=1)
    if rate != original:
        x = signal.resample_poly(x, rate, original, axis=0)
    return x


def respeed(x, rate):
    return signal.resample_poly(x, 1000, round(1000 * rate), axis=0)


def filt(x, cutoff, kind='lowpass', order=2, rate=RATE):
    return signal.sosfilt(signal.butter(order, cutoff, kind, output='sos', fs=rate), x, axis=0)


def edges(x, attack=.001, release=.02, rate=RATE):
    for seconds, samples in [(attack, x), (release, x[::-1])]:
        n = min(len(x), round(seconds * rate))
        ramp = np.sin(np.linspace(0, np.pi / 2, n)) ** 2
        samples[:n] *= ramp[:, None] if x.ndim > 1 else ramp
    return x


def loudness(x, target, rate=RATE, ceiling=-2):
    """Match integrated loudness before a transparent, linked peak catch."""
    meter = pyln.Meter(rate, block_size=min(.4, .9 * len(x) / rate))
    x = x * amp(target - meter.integrated_loudness(x))
    level = np.max(abs(x), axis=1) if x.ndim > 1 else abs(x)
    top = ndimage.maximum_filter1d(level, round(.013 * rate))
    gain = ndimage.uniform_filter1d(np.minimum(1, amp(ceiling) / (top + 1e-12)), round(.009 * rate))
    return x * (gain[:, None] if x.ndim > 1 else gain)


def encode(name, x, rate, kbps):
    # File output enables gapless trim metadata. No stand-alone audio is deployed.
    path = MIX / name
    path.parent.mkdir(parents=True, exist_ok=True)
    command = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(rate), '-ac',
               '1' if x.ndim == 1 else str(x.shape[1]), '-i', '-', '-map_metadata', '-1',
               '-codec:a', 'libmp3lame', '-b:a', str(kbps)+'k', '-ar', str(rate),
               '-f', 'mp3', str(path)]
    subprocess.run(command, input=np.asarray(x, dtype='<f4').tobytes(), check=True)


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n')


def receipt(name):
    meta = json.loads((TAKES / (name+'.json')).read_text())
    digest = sha256((TAKES / (name+'.mp3')).read_bytes()).hexdigest()
    if meta.get('digest') != digest or meta.get('tier') not in ('starter','creator','pro','scale','business'):
        raise ValueError(f'Check original take and plan for {name}')
    request = meta['request']
    return [meta['recorded'][:10], request['body']['model_id'], digest]
