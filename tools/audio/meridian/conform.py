"""Conform the game's presentation timeline from the edited sessions."""
from hashlib import sha256
import json
from pathlib import Path
import struct
import numpy as np
from mastering import MIX, SESSION, RATE, PRESENTATION, encode, source, write_json, receipt
from foley import scene, foley
from creatures import creature, stalker_edits
from console import console
from feedback import feedback
from rooms import room


def effects():
    reels, sources = {}, {}
    sequence = []
    position = 0

    def close():
        nonlocal position
        if not sequence:
            return
        stereo = sequence[0][1].ndim == 2
        path = 'action/' + str(len(reels))
        slate = np.zeros(round(.16*RATE))
        slate[round(.04*RATE)] = .8
        parts = [np.column_stack([slate, slate]) if stereo else slate]
        start = len(slate)
        spans = {}
        for key, x in sequence:
            gap = round(.055*RATE)
            # Extend both ends of a loop under the edit so codec overlap
            # never picks up a different sound or a jump to silence.
            pad = ((gap, gap), (0, 0)) if stereo else (gap, gap)
            mode = 'wrap' if key in loops else 'constant'
            parts.append(np.pad(x, pad, mode))
            spans[key] = [(start+gap)/RATE, len(x)/RATE]
            start += len(x)+gap*2
        encode(path, np.concatenate(parts), RATE, 128 if stereo else 96)
        reels[path] = spans
        sequence.clear()
        position = 0

    loops = {item['id'] for item in SESSION['effects'] if item.get('loop')}
    for spec in [*SESSION['effects'], *SESSION['scenes'], *stalker_edits(SESSION['effects'])]:
        key = spec.get('edit', spec['id'])
        used = []
        stereo = key.startswith('ambience-')

        def take(name):
            if name not in used:
                used.append(name)
            return source(name, RATE, stereo)

        if stereo:
            x = room(spec, take, RATE)
        elif key.startswith(('enemy-', 'ability-')):
            x = creature(spec, take, RATE)
        elif key.startswith('ui-'):
            x = console(spec, take, RATE)
        elif key.startswith('scene-'):
            x = scene(spec, take)
        elif key.startswith('alert-') or key == 'system-heartbeat':
            x = feedback(spec, take, RATE)
        else:
            x = foley(spec, take)
        if not used or not np.isfinite(x).all():
            raise ValueError(f'Check original performance for {key}')
        if position + len(x) > RATE*20 or sequence and sequence[-1][1].ndim != x.ndim:
            close()
        sequence.append((key, x))
        position += len(x)
        sources[key] = used
    close()
    write_json(MIX/'actions.json', dict(reels=reels, sources=sources))
    print(len(sources), 'game events on', len(reels), 'reels')


def publish():
    spoken, music, actions = [json.loads((MIX/(k+'.json')).read_text()) for k in ('dialogue', 'score', 'actions')]
    tracks = {}
    body = bytearray()

    def place(name):
        data = (MIX/name).read_bytes()
        tracks[name] = [len(body), len(data)]
        body.extend(data)

    for name in actions['reels']:
        place(name)
    for name in spoken['timing']:
        place('voice/'+name)
    for name in music['titles']:
        place('score/'+name+'.mp3')

    head = json.dumps(dict(tracks=tracks, envelopes=spoken['envelopes'], reels=actions['reels']),
                      separators=(',',':')).encode()
    master = struct.pack('<I', len(head)) + head + body
    selections = {**spoken['sources'], **music['sources'], **actions['sources']}
    takes = {name: receipt(name) for name in sorted({i for group in selections.values() for i in group})}
    digest = sha256(master).hexdigest()
    write_json(Path(__file__).with_name('provenance.json'),
               dict(master=digest, selections=selections, receipts=takes))
    write_json(Path('src/game/campaign/voiceDurations.json'), spoken['timing'])
    (PRESENTATION/'meridian.bin').write_bytes(master)
    summary = dict(bytes=len(master), sha256=digest, dialogue=len(spoken['timing']),
                   effects=len(actions['sources']), score=music['titles'])
    manifest = {'meridian.bin': summary}
    for path in ('ambient.mp3', 'tension.mp3'):
        if (PRESENTATION/path).exists():
            import soundfile as sf
            manifest[path] = dict(bytes=(PRESENTATION/path).stat().st_size,
                                  duration=round(sf.info(PRESENTATION/path).duration, 3))
    write_json(PRESENTATION/'manifest.json', manifest)
    print(len(master), 'bytes from', len(takes), 'paid performances')


if __name__ == '__main__':
    effects()
    publish()
