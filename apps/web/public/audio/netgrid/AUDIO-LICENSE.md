# NETGRID premium audio pack

The original ElevenLabs Sound Effects pack was generated specifically for
NETGRID on 2026-08-22. Local synthesis and the mixes below have separate
source records. See each file's entry in `audio-provenance.json`.

## Menu music

“Beyond the Firewall” (beyond-the-firewall.ogg) is an original NETGRID
synthesis, created without third-party samples or recordings. The loop
is encoded from the 48-second stereo master as 48 kHz Opus.

## Run mix

The 2026-12-29 mix uses edited OpenAI Sound effects, earlier NETGRID cues
and fragments of the menu music. The run opening and ICE activation also
retain material from the original ElevenLabs Free pack. Its restrictions
and attribution below still apply to those two files.

The ten 48 kHz stereo PCM16 masters are `run/run-start.wav`,
`security/ice-rez.wav`, `access/access.wav`, `agenda/agenda-stolen-descent.wav`
and the action files `pump.wav`, `break.wav`, `break2.wav`, `success.wav`,
`exit.wav` and `stop.wav`. The `runMix` record identifies the original source
revision and the OpenAI Sound recording by hash. Each master lists its
individual inputs. Only the finished masters are needed for playback.

## Card and credit mix

The 2026-12-29 card mix combines two new OpenAI Sound recordings of
cards and tokens with cuts from the original OpenAI Sound recording
documented in `runMix`, local NETGRID synthesis and the menu music.
The advancement chord was rendered from NETGRID's Web Audio synthesis
in Firefox. The `cardMix` record identifies source revisions, cuts and
recordings. Each asset lists its inputs and checksum.

The 15 stereo 48 kHz PCM16 masters are `agenda/agenda-corp.wav` and
the following files in `actions/` — `slide0.wav`, `slide1.wav`,
`slide2.wav`, `coin.wav`, `coin2.wav`, `loss.wav`, `play2.wav`,
`slot.wav`, `open.wav`, `advance.wav`, `rez.wav`, `ability.wav`,
`repair.wav` and `trash2.wav`. These files contain no ElevenLabs audio.

## Damage, tags, traces and protection

The 2026-12-29 mix uses two new OpenAI Sound recordings of impacts and
small electronic mechanisms, cuts from the original OpenAI Sound session
in `runMix`, NETGRID synthesis and a fragment of “Beyond the Firewall”.
The `warningMix` record identifies the cuts, local oscillators, noise
envelopes and original revision. The earlier local syntheses used as
sources are identified by their paths at that revision.

The 14 stereo 48 kHz PCM16 masters are the three pairs of hits and the
flatline cue in `damage/`, `security/gain-tag.wav` and the action files
`clean.wav`, `trace.wav`, `lock.wav`, `escape.wav`, `shield.wav` and
`purge.wav`. These files contain no ElevenLabs audio.

## Local turn cues

Both files in `turns/` are original NETGRID syntheses from 2026-12-12.
Layered oscillators, short envelopes and filtered noise produce the
sounds without samples or provider recordings. Each file is mono,
48 kHz, 16-bit PCM. The per-file entries in `audio-provenance.json`
identify these assets.
The ElevenLabs-specific terms below do not apply to them.

## Locally synthesized victory fanfare

`results/game-won-fanfare.wav` is an original, locally synthesized electronic
fanfare created on 2026-09-13. It uses six repeated opening notes followed by
an ascending C-major finish. It contains no samples or provider-generated
audio. The ElevenLabs-specific terms below do not apply to the fanfare.
Regenerate it with `node scripts/generate-victory-fanfare.mjs` from the
repository root. Output is 48 kHz, stereo, 16-bit PCM, 3.79 seconds, normalized
to a sample peak of -3 dBFS. The manifest uses a dedicated filename so browser
caches cannot serve the previous victory sound and a 3.8-second cooldown to
prevent the fanfare from overlapping itself. Per-asset provenance fields
override the pack defaults in `audio-provenance.json`.

## Locally synthesized source for the agenda steal

The last note of the 2026-09-13 descent forms part of the current
`agenda-runner` master. To recreate the original 2.43-second source, run
`node scripts/generate-agenda-steal-sound.mjs <new-source.wav>` at the
repository root. Choose a new file outside the public directory.
The script refuses to overwrite an existing file.

## License basis reviewed for the ElevenLabs pack

- Account tier at generation time: ElevenLabs Free.
- Terms reviewed: [ElevenLabs Terms of Service for the EEA](https://elevenlabs.io/terms-of-use-eu), last updated 2026-03-31.
- Publication guidance reviewed: [Can I publish the content I generate?](https://help.elevenlabs.io/hc/en-us/articles/13313564601361-Can-I-publish-the-content-I-generate-on-the-platform).
- Under the reviewed terms, Free User output is limited to non-commercial use.
- When Free User output is shared or published non-commercially, attribution to
  ElevenLabs is required. This file supplies that attribution: generated with
  ElevenLabs Sound Effects — https://elevenlabs.io.
- ElevenLabs states that, as between the account holder and ElevenLabs, the
  account holder retains rights in generated output. The terms also state that
  output may be non-unique and provide no non-infringement warranty.

## Important release restriction

These files are cleared here only for NETGRID's current private,
non-commercial Version-0 development context. They must not be used in a
commercial NETGRID release unless the license is resolved separately. Moving
the repository or these assets into a public distribution requires preserving
the attribution above and confirming that the distribution remains
non-commercial and complies with the then-current ElevenLabs terms and
Prohibited Use Policy.

No paid plan was purchased and no commercial license is claimed. A later paid
subscription does not automatically change the license of output generated on
the Free tier; replacement generation under an eligible paid plan would be the
cleanest route for commercial publication.

Per-file prompts, generation settings, processing notes, final durations and
SHA-256 checksums are recorded in `audio-provenance.json`.
