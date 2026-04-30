# References

Long-form reference docs lives in **BeatForge** — they are not
duplicated here. Every link below is an absolute path on the local
machine; if you've cloned BeatForge somewhere else, substitute the
prefix.

## Web Audio + DSP

- `~/lab/beatforge/docs/topics/audio-synthesis/web-audio-dsp.md` —
  the canonical reference (~2.6K lines). AudioContext lifecycle,
  AudioParam scheduling (`setValueAtTime` / `linearRampToValueAtTime`
  / `exponentialRampToValueAtTime` / `setTargetAtTime` /
  `cancelAndHoldAtTime`), AudioWorklet architecture, Karplus-Strong
  recipe.
- `~/lab/beatforge/docs/topics/audio-synthesis/web-audio-libraries.md`
  — Tone.js / WAM 2.0 decision matrix. The "should we use a library?"
  question; answer for both BeatForge and makam_studio: pure Web
  Audio.
- `~/lab/beatforge/docs/topics/audio-synthesis/drum-synthesis.md` —
  drum-specific recipes (kick / snare / hat / clap / cowbell etc.).
  Shared infrastructure NOT relevant to non-percussion apps; cited
  here for completeness only.

## MIDI

- `~/lab/beatforge/docs/topics/midi/reference.md` (~2.3K lines) —
  protocol bytes, GM drum map, CC table, MIDI clock, MIDI 2.0, full
  Web MIDI API code samples, `.mid` file format.
- `~/lab/beatforge/docs/topics/midi/keyboard-mapping.md` (~1.9K
  lines) — QWERTY-to-pad conventions.
- `~/lab/beatforge/app/src/modules/midi/INDEX.yaml` — module-local
  invariants and known gotchas (iOS Safari, hot-unplug,
  branded-address recommendations).

## PWA + offline

- `~/lab/beatforge/docs/topics/pwa-audio/reference.md` (~3.2K lines)
  — single longest doc in BeatForge. Manifest fields (including iOS
  gotchas), service-worker lifecycle, Workbox caching strategies,
  offline audio specifics (autoplay-unlock pattern), IndexedDB,
  Wake Lock, Media Session API, Web Share API.
- `~/lab/beatforge/docs/topics/pwa-audio/README.md` — "Quickest path
  to it works offline" 4-step recipe.

## Audio engine architecture

- `~/lab/beatforge/docs/architecture/audio-engine.md` — engine class
  surface + audio graph diagram + lookahead-scheduler explanation.
  The graph topology (per-voice → master GainNode →
  DynamicsCompressor → destination, with reverb/delay returns
  through HF/LF damping shelves) is the right starting topology for
  any new app.
- `~/lab/beatforge/app/src/audio/runtime/sound-engine.ts` —
  BeatForge's actual engine class (~720 lines). Voice lifecycle and
  master-bus topology reference.

## Interface / interaction design

- `~/lab/beatforge/docs/topics/interface/visual-design.md` (~1.2K
  lines) — design tokens, component library reference, complete CSS
  variable system. The most directly forkable file for a new music
  UI.
- `~/lab/beatforge/docs/topics/interface/hardware-instruments.md` —
  zero-menu / direct-manipulation / muscle-memory framing.
- `~/lab/beatforge/docs/topics/interface/software-music.md` — DAW
  paradigms, typography in music software, onboarding strategies.

## Practice methodology

- `~/lab/beatforge/docs/topics/practice/methodology.md` (~1.3K
  lines) — deliberate-practice theory, spaced repetition, interleaving
  vs. blocked, speed-training protocols, random-mute, konnakol.
  Sections §1, §3, §5 transfer to any instrument-skill domain.

## Project conventions

- `~/lab/beatforge/CONTRIBUTING.md` — pattern contributions / bug
  reports / code PRs. The cultural-sensitivity language in §1.3 is
  the model for any project working with traditional musics.
- `~/lab/beatforge/INDEX.yaml` and per-directory `INDEX.yaml` — the
  machine-readable repo-map convention.
- `~/lab/beatforge/docs/process/manifestos/voice-style-guide.md` —
  forbidden-words list + naming conventions. Adopt the principles,
  let each consuming app pick its own style.
- `~/lab/beatforge/docs/process/manifestos/living-archive.md` — the
  cultural-positioning manifesto. Each consuming app has its own
  brand version (BeatForge's `living-archive.md`; makam_studio's
  `MANIFESTO.md`).

## Why these aren't copied

musical-core is **brand-neutral** by design — each consuming app keeps
its own brand voice and cultural-positioning manifestos. The
reference docs are cross-link-only; mirroring them here would mean
two diverging copies whenever BeatForge updates a recipe.
