"""Private, sequential recording sessions. No output is published by this tool."""
import argparse
from datetime import datetime, timezone
from hashlib import sha256
import json
from math import ceil
import os
from pathlib import Path
import re
import sys
import time
import requests

ROOT = Path('artifacts/sound')
TAKES = ROOT / 'takes'
SERVICE = 'https://api.elevenlabs.io/v1/'
FORMAT = 'mp3_44100_128'
MINIMUM_RESERVE = 8_000


def call(session, method, endpoint, **options):
    for delay in (8, 24, 60, 0):
        r = session.request(method, SERVICE+endpoint, timeout=(15, 400), allow_redirects=False, **options)
        if r.status_code != 429 or not delay:
            break
        time.sleep(delay)
    if r.status_code != 200:
        # Never echo credential-bearing headers, URLs or server diagnostics.
        try:
            detail = r.json().get('detail', {})
            reason = detail.get('status') or detail.get('code') if isinstance(detail, dict) else 'input'
            if not isinstance(reason, str) or not re.fullmatch('[a-zA-Z0-9_ -]{1,60}', reason):
                reason = 'request failed'
        except ValueError:
            reason = 'request failed'
        raise SystemExit(f'{method} {r.status_code} {reason}. Check the receipt before retrying.')
    return r


def subscription(session):
    info = call(session, 'GET', 'user/subscription').json()
    if info.get('status') != 'active' or info.get('tier') not in ('starter','creator','pro','scale','business'):
        raise SystemExit('An active paid self-serve subscription is required.')
    if info.get('max_credit_limit_extension') != 0:
        raise SystemExit('Disable usage-based billing to use this session.')
    left = int(info['character_limit']) - int(info['character_count'])
    return info['tier'], left


def record(session, item, tier, before, reserve):
    name, kind, body = item['id'], item['kind'], item['body']
    if not re.fullmatch('[a-z0-9-]+', name):
        raise SystemExit('Invalid session name')
    if kind == 'speech':
        route = 'text-to-speech/'+item['voice']
        estimate = max(80, ceil(len(body['text'])*1.25))
    elif kind == 'effect':
        route = 'sound-generation'
        estimate = max(40, ceil(body['duration_seconds']*40))
    elif kind == 'score':
        route = 'music'
        seconds = sum(s['duration_ms'] for s in body['composition_plan']['chunks'])/1000 if 'composition_plan' in body else body['music_length_ms']/1000
        estimate = ceil(seconds*32)
    else:
        raise SystemExit('Unknown source kind')
    path = TAKES / (name+'.mp3')
    receipt = TAKES / (name+'.json')
    if path.exists() or receipt.exists():
        if path.exists() and receipt.exists() and json.loads(receipt.read_text())['request'] == item:
            print('Cached',name, flush=True)
            return 0
        raise SystemExit(f'{name} already recorded or pending. Choose a new take ID.')
    if before - estimate < max(MINIMUM_RESERVE, reserve):
        raise SystemExit(f'Insufficient unreserved credits for {name} ({before} remaining).')
    with receipt.open('x') as out:
        json.dump({'started':datetime.now(timezone.utc).isoformat(),'request':item,'tier':tier}, out)
    response = call(session, 'POST', route, params={'output_format':FORMAT}, json=body)
    audio = response.content
    if len(audio) < 400 or 'audio/' not in response.headers.get('Content-Type',''):
        raise SystemExit(f'Unexpected response for {name}. Inspect dashboard.')
    path.write_bytes(audio)
    usage = response.headers.get('character-cost')
    charge = int(usage) if usage and usage.isnumeric() else estimate
    meta = dict(request=item, recorded=datetime.now(timezone.utc).isoformat(),tier=tier,
                credits=usage, digest=sha256(audio).hexdigest(),
                request_id=response.headers.get('request-id'))
    receipt.write_text(json.dumps(meta,indent=2))
    print(name, len(audio), 'bytes, charged', usage, 'reserved balance',before-charge, flush=True)
    return charge


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('sheet', type=Path, help='Private JSON array of explicitly directed takes')
    parser.add_argument('--reserve', type=int, required=True,
                        help=f'Keep at least N included credits available (minimum {MINIMUM_RESERVE})')
    args = parser.parse_args()
    if args.reserve < MINIMUM_RESERVE:
        raise SystemExit(f'Reserve at least {MINIMUM_RESERVE:,} included credits.')
    os.umask(0o077)
    TAKES.mkdir(parents=True,exist_ok=True)
    sheet = json.loads(args.sheet.read_text())
    with requests.Session() as session:
        session.headers['xi-api-key'] = Path(os.environ['ELEVENLABS_API_KEY_FILE']).read_text().strip()
        tier, balance = subscription(session)
        # Dashboard usage can lag for a minute. Subtract the receipt cost
        # immediately. Never increase the balance mid-session.
        for i, item in enumerate(sheet):
            if i and i % 12 == 0:
                tier, available = subscription(session)
                balance = min(balance, available)
            balance -= record(session, item, tier, balance, args.reserve)


if __name__ == '__main__':
    try:
        main()
    except requests.RequestException as exc:
        sys.exit(f'{type(exc).__name__}. Check recording history before retrying.')
