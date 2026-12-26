# Two Knocks

Two close sounds, a wait, then a longer answer. Ivo tells you how to work the light in Thirteen. The same timing lives in the hull percussion, the hardware on the bridge and the title piano. Meridian is a place people expected to live. Keep the small domestic sounds audible.

## Listen in context

Run `npm run dev` and open [Audio rehearsal](http://localhost:5173/scripts/nextgen/audio-audition.html). Choose **Meridian → Awakening bay → before** and start the scene. The pod needs two separate strikes. Try the pump in **Passenger vault → after** and the channel drop in **Service shaft landing**. The late rooms contain spoilers. **Headquarters** plays the recovered tapes. In **Expedition** or **Infinite**, try a long rifle burst against an incoming warning, change guns during a reload and move the listener past a machine. Compare with the actual game. The desk drives the real mixer but does not simulate a battle, write a save or call a provider.

In the game, Meridian is opt-in. **J** opens the pause transcript. Each line has a keyboard-operable playback button. **Enter** advances eligible lines, **C** skips an exchange, and player actions still require input. The campaign owns time. The readable interval is the longest of 2.9 seconds, the text estimate and the edited take plus 320 ms. The player follows this clock even if a device or file fails. Review plays on the same single speech channel and preserves the paused scene cursor. The dialogue slider and mute leave subtitles and objectives intact.

## The cut

| Movement | Playing time | Use |
| --- | ---: | --- |
| Two Knocks | 96 s | Felt upright, cello and a small returning hull figure. Title and early conversations. |
| Thirteen | 72 s | Headquarters, memories and passenger belongings. |
| Boarding Order | 72 s | Regular patrols. The filter opens as the room fills. |
| In the Wall | 75 s | Sustained pressure, guardians and hunts. |
| Blue Resin | 80 s | The lower decks, with a lowered reed inside the percussion. |
| The Other Key | 48 s | Reactor combat and severe Infinite hunts. |
| Fourteen Orchard Row | 37.39 s | A single performance after the cut to black. No loop. |

The score follows combat density with different entry and release thresholds. Short bursts leave the movement alone. Travel, the interlock, the loss of contact and the manual choice have space for physical action, breath and silence.

The [trailer edit](trailer.py) keeps the original gameplay frames and replaces the entire audio track. Its event list gives each sound's time and cue ID in [the session inventory](provenance.json). The score uses the last drive of *The Other Key* and the opening piano of *Two Knocks*. At 17.53 and 17.905 seconds, the two knocks come from a single strike in the `in-the-wall` recording at 24.036 seconds.

### Voice direction

All ten parts use stock voices. No voice clones or imitations. PURSER starts close to the glass, practically talking the mercenary through his first breath. The mercenary comes in winded, then has to steady himself. After the connection breaks, the voice in the helmet has a short steel return. The receiving desk at the end is in an ordinary room.

| Role | Session voice |
| --- | --- |
| PURSER | Lily |
| Mercenary | Roger |
| Mara Vale | Jessica |
| Oren Vale | Will |
| Lin Ko | Bill |
| Tala Mori | Alice |
| New Earth receiving desk | Matilda |
| Ivo Sen | George |
| S. Okafor | Sarah |
| Manual station | Daniel |

The [script index](../../../src/game/campaign/dialogue.ts) gives repeated words their own readings, covers both Armory guards and reuses the actual passenger messages in the archive. Ten tapes include five additional readings and a two-part memorial. The takes spell out pod numbers digit by digit. A pronunciation adjustment for the past tense of “read” is in the recorded input only. Display text always comes from the screenplay or tapes. Take selections and deliberate leads are in [voices.py](voices.py).

### Action and mix

- Three reports per weapon share a mechanical identity. Reload actions follow the gun's animation markers. A slide, pump or cell can be interrupted. Already ejected brass lands independently. Short rifle bursts share one audible casing, with five different flights and landing pitches.
- The first kill in a pack has a full tearing sound. For kills within 1.6 seconds of each other, the wet layer shortens to 190 ms with the high end rolled off. Elite and guardian kills retain the full impact. The dry confirmation still climbs in pitch.
- Threats have a windup, attack and death. Interruptions cancel active tells. Suit alerts keep real time during Overclock. Each flank gets a clear first call. Rapid crawler and stalker repeats on that side ease back without reducing elite warnings. A stalker pack cycles through three edits of one intake. All share two tooth clicks and a 435 ms timing window. The two shorter breaths soften the high rasp. Hit confirmation stays dry.
- Each room has a point of interest against one of ten stereo ship beds. Ability fields follow live objects. The interface uses spring contacts and card sleeves with longer rings reserved for commitments.
- Dialogue ducks the surroundings but leaves warnings and confirmations alone. The real-time mixer limits voices to 40 active, 48 including releases and 10 loops. Two slots remain available for speech and its release. The score cache holds up to three decoded movements within 84 MiB. Dialogue keeps ten recently used or upcoming takes.
- Inspect a running game with `?debug=1` and `window.__containmentDebug.inspectAudio()`. The snapshot reports the current take, transport, admitted sources, peak concurrency and decoded sizes. These diagnostics never drive simulation.

## Recut an authorized session

A normal checkout already has the game presentation. Building, playing and rehearsing require no API key or Python. The source recordings, directed request sheets and original receipts are private. Keep them backed up separately. A [default voice](https://elevenlabs.io/docs/help-center/product/voices/my-voices/what-are-default-voices) can change or retire, and reissuing a request does not reproduce an exact performance.

For a recut, restore the original take pairs under `artifacts/sound/takes/<take-id>.mp3` and `<take-id>.json`. Use Python 3.14 and FFmpeg with libmp3lame and AAC on PATH. From the project root after `npm ci`, run the following offline steps.

```sh
python3 -m venv artifacts/sound/venv
source artifacts/sound/venv/bin/activate
python -m pip install -r tools/audio/meridian/requirements.txt
node tools/audio/meridian/session.mjs
python tools/audio/meridian/voices.py
python tools/audio/meridian/score.py
python tools/audio/meridian/conform.py
python tools/audio/meridian/trailer.py
```

[session.mjs](session.mjs) resolves the current script, action briefs and procedural gestures. [conform.py](conform.py) reads the private takes, checks each selected recording against its receipt and writes the game track, inventory, duration table and [provenance](provenance.json). Review these together. The provenance maps each presentation ID to selected take IDs and each take to its UTC recording date, model and SHA-256. It omits credentials, account identifiers and provider request IDs.

The game track is one indexed resource with speech envelopes and timed effects reels. Effects and dialogue use 32 kHz audio, music uses 44.1 kHz stereo. Guard audio on loops and a timing mark before each reel keep codec priming out of play. The browser decodes locally and uses the game's own procedural cues when a recording is unavailable. The dev server excludes the session directory. Do not copy the source sessions into the public tree.

On slow connections the game stops waiting for the track after 45 seconds. The download can continue for up to three minutes in total. A failed transfer or a truncated response triggers a fresh request that bypasses the browser and service worker caches. For a production rehearsal, use `?debug=1&sw=1` to include the deployed cache behavior.

If offline decoding is unavailable, the menu can open silently. A desktop gesture opens a live device and starts loading the track in the background. The first click uses a procedural cue. A disconnect during decoding allows one retry on the replacement device. With no audio device, the story, controls and transcript remain available. Muted or unavailable lines also reach a screen reader through a separate live region.

### Recording new material costs credits

Only [record.py](record.py) contacts ElevenLabs. A single operator uses a restricted key read from a private file via `ELEVENLABS_API_KEY_FILE`. Keep that file outside the repository. The input is a private JSON array of objects with a unique `id`, a `kind` of `speech`, `effect` or `score`, and an API request `body`. Speech also needs a stock `voice` ID.

Keep **8,000 included credits** in reserve. The recorder requires `--reserve 8000` or higher and stops before a take whose estimated cost would cross the reserve. Check music generation and download minutes separately. Never run multiple sessions against the same budget.

The recorder checks for a paid plan with overages disabled, tracks a conservative balance, skips exact cached takes and refuses to overwrite an existing ID. A pending receipt can mean a response was lost. Reconcile it against account history before making another request. A recut of existing takes does not use this tool.

## Rights record · 26 December 2026

The recording account reported an active individual **Starter** subscription. The release uses the published self-serve terms for this individual developer's freely accessible, unmonetized game and its gameplay video. An organization, a separate agreement, monetization or another release channel calls for checking eligibility again. The [distribution notice](../../../THIRD_PARTY/Audio-NOTICE.md) excludes these recordings from the source code license.

- **Speech.** 101 selected performances from 138 readings with ElevenLabs `eleven_v4`. See the [underlying terms](https://elevenlabs.io/terms-of-use) and [publication FAQ](https://elevenlabs.io/docs/help-center/legal/can-i-publish-the-content-i-generate-on-the-platform). The paid production recordings carry no public credit requirement under the standard agreement. The upgrade did not change older material.
- **Sound Effects.** 246 selected takes from 266 recordings with `eleven_text_to_sound_v2` contribute to the 201 action, ambience, interface and story cues. [ElevenCreative Terms, Exhibit 4 §2](https://elevenlabs.io/creative-terms) allow integration with other material in a game or trailer. Do not distribute individual recordings, samples, effects collections or a sound library. Only the combined game presentation and scored footage ship.
- **Music.** Seven original `music_v2_5` recordings, 12 min 53 s total generated, delivered once by API at 128 kbps. Starter permits 17 minutes of generation and 30 minutes of downloads per month for an individual. The [Music Terms, §§4.2 and 4.7–4.8 and Exhibit A](https://elevenlabs.io/music-terms) govern use. The paid tier requires no attribution. This release offers no separate soundtrack, music library, streaming distribution or access to the model.
- **Eligibility.** The current free game has no sales, ads or other monetization. For a monetized release, Starter excludes Studio Games. Indie status requires both under $500,000 lifetime game revenue across versions and add-ons and under $1 million from all games in the developer or publisher's last completed financial year. Include affiliates and all monetization, net of the fees, refunds and chargebacks specified in §4.8. Monitor eligibility. After loss of Indie status, §4.7 allows 60 days to arrange Studio coverage or cease use, subject to its exception for existing distributed copies.
- **API.** The [ElevenAPI Terms, §2 and Exhibit 3](https://elevenlabs.io/elevenapi-terms) cover credentials and music distribution. There is no client credential, service proxy or synthesis endpoint. Keep the AI disclosure with footage and observe host labeling rules.

[retired.json](retired.json) traces the previous 150 renders. Eight known free-plan sources reached 121 renders. Another 140 renders used material without verified paid provenance, with 112 in both sets. The union is 149. All 150 were replaced, including the former synthesized heartbeat. Historical revisions retain their original terms. Joth's two CC0 tracks and the archived [Last Signal](../score/README.md) instruments keep their separate notices.
