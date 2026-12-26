"""Dialogue conform, perspective and baked timing for Meridian."""
import numpy as np
from scipy.ndimage import uniform_filter1d
from mastering import RATE, SESSION, MIX, source, filt, loudness, encode, edges, write_json

# Alternate readings chosen in context. The first, plain admission on the
# interlock take is the entire line. Discard the model's repeated answers.
B = set("""thaw-0 bay-safe-0 watch-key-0 breach-accord-0 relay-mirror-1 audit-ask-0
audit-answer-0 brake-cold-0 shaft-dark-0 shaft-dark-1 pulse-ready-2 key-decide-0 core-pear-0""".split())
C = {'shaft-dark-2', 'names-0'}
# Hold the breath at the pod, after the last contact, and before the reply.
LEAD = {'sealed-0': .48, 'cracked-0': .35, 'thaw-0': .24, 'vault-mara-0': .23,
        'audit-ask-0': .25, 'audit-cost-1': .39, 'shaft-dark-0': .42,
        'shaft-dark-2': .5, 'core-pear-0': .46, 'names-0': .56, 'orchard-0': .36}


def energy(x, ms):
    return np.sqrt(np.maximum(1e-10, uniform_filter1d(x*x, int(RATE * ms / 1000))))


def reflect(x, ms, level):
    delay = round(ms * RATE / 1000)
    return np.pad(x, (delay, 0))[:len(x)] * level


def edit(line, name):
    key, speaker = line['id'], line['speaker']
    purser, pilot = speaker == 'PURSER', speaker == 'Mercenary'
    desk = key in ('names-0', 'orchard-0')
    x = source(name)
    if key == 'audit-ask-0':
        x = x[:int(.87 * RATE)]
    x = filt(x, 69 if pilot else 78, 'highpass')
    active = np.flatnonzero(energy(x, 8) > .0018)
    start = active[0] - round(LEAD.get(key, .12) * RATE)
    end = active[-1] + round(.105 * RATE)
    x = np.pad(x[max(0,start):end], (max(0,-start), max(0,end-len(x))))
    # Short sibilance detector and a slow level rider retain the breaths.
    hiss = filt(x, 5530, 'highpass')
    drive = energy(hiss, 12) / (.013 + energy(x, 14))
    x -= hiss * np.clip((drive - .28) * .85, 0, .48)
    x *= np.clip((.102 / (energy(x, 230) + .022)) ** .37, .61, 1.55)
    if purser:
        # A nearby service light. Two very short filtered returns in the
        # ear, a trace of moving carrier and a clean, intelligible centre.
        edge = filt(x, [440, 5900], 'bandpass')
        t = np.arange(len(x)) / RATE
        x = .89*x + .17*edge + reflect(edge, 13, .065) - reflect(edge, 27, .042)
        x += .019 * edge * np.sin(2*np.pi*87.3*t)
        x = filt(x, 10500)
    elif pilot:
        chest = filt(x, [95, 490], 'bandpass')
        x = x + chest * .14 + reflect(filt(x, 2400), 7.5, .08)
        # Both halves of the warning go out over the same transmitter.
        # Cut back to the full helmet perspective for the private reply.
        if key.startswith('uplink-warning-'):
            x = np.tanh(filt(x, [330, 4800], 'bandpass') * 1.8) / 1.8
        # Once the uplink is gone his breathing has the steel room to itself.
        if key.startswith(('shaft-dark','mill-','matron-pulse','gate-','pulse-','key-','core-')):
            wall = filt(x, [300, 3600], 'bandpass')
            x += reflect(wall, 54, .077) + reflect(wall, 83, .052) + reflect(wall, 137, .028)
    elif desk:
        # The memorial is spoken in the room, off the radio.
        x = .99*x + reflect(filt(x, 3300), 41, .05)
    else:
        air = key.startswith('uplink-')
        x = filt(x, [235 if air else 135, 4650 if air else 6650], 'bandpass')
        x = np.tanh(x*2.15) / 2.15
        x += reflect(filt(x, 3100), 32 if air else 21, .075)
    target = -16.3 if desk or key in ('core-pear-0', 'shaft-dark-2', 'audit-cost-1') else -15.5
    return loudness(edges(x, .008, .048), target)


def voices():
    timing, envelopes, sources = {}, {}, {}
    for line in SESSION['cast']:
        key = line['id']
        source_id = key + ('-b' if key in B else '-c' if key in C else '')
        pcm = edit(line, source_id)
        timing[key] = round(len(pcm)/RATE, 3)
        envelopes[key] = [round(min(1, (np.mean(frame**2)*13)**.28)*100)
                          for frame in np.array_split(pcm, 64)]
        path = 'voice/' + key
        encode(path, pcm, RATE, 80)
        sources[key] = [source_id]
    write_json(MIX/'dialogue.json', dict(timing=timing, envelopes=envelopes, sources=sources))
    print(len(timing), 'directed readings,', round(sum(timing.values()), 1), 'seconds')


if __name__ == '__main__':
    voices()
