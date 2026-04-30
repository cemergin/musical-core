# musical-core playground

A browser dev tool for exercising and visualizing musical-core's
exports. Not a product, not shipping anywhere. The goal: a developer
runs `bun run dev`, opens the page, and can hear + see the things
musical-core promises actually working.

## Run

From the repo root (one-time install):

```bash
cd ~/lab/musical-core
bun install
```

Then start the dev server (port 5174):

```bash
cd ~/lab/musical-core/playground
bun run dev
```

Open <http://localhost:5174> and click **Resume audio** in the header
once — browsers block AudioContext until a user gesture.

## Build

```bash
cd ~/lab/musical-core/playground
bun run build
```

Compiles `tsc` then `vite build`. Output is `dist/`. Don't ship it
anywhere — this is a dev tool.

## Panels

### Audio
Surfaces the singleton `AudioContext` (state, sample rate, latency).
Plays a test oscillator with sine/triangle/saw/square at any
frequency (input as Hz, cents-from-A4, or MIDI note — three fields
auto-sync). Live oscilloscope (fftSize 2048, time-domain) and
log-axis spectrum analyzer with A2-A5 markers.

### Effects
Wires a source (silence / pink noise / 220 Hz sine) through every
effect from `musical-core/src/audio/effects/` — reverb, delay,
filter, overdrive, bitcrush. Each FX gets a card with bypass toggle
and sliders auto-derived from its `params` schema. Confirms the FX
factories construct, connect, accept params via `set()`, and dispose
cleanly.

### MIDI
Wires `useMidiBridge` from musical-core with a `defaultSessionAdapter`
and `storageKeyPrefix: "playground_"` so playground MIDI prefs don't
collide with BeatForge or makam_studio on the same origin. On
unsupported browsers (iOS Safari) only an unsupported-notice
renders; otherwise the user can enable Web MIDI, toggle inputs, send
a test note + pitch-bend, and watch the live event log decode all
incoming/outgoing messages — pitch-bend is shown in cents (±200c
range).

### Pitch
The most important panel for verifying microtonal precision: the
user sets `A4` reference and a cents offset; the panel plays a 500ms
sine, captures it via a high-resolution AnalyserNode (`fftSize 32768`),
quadratic-interpolates the FFT peak bin, and reports the cents
error. A scan mode runs A2 → A5 in 100c steps and lists the per-step
error so you can confirm sub-cent precision across the working range.

### Storage
Builds a Dexie database via `lib.makeDatabase` with a single
`notes` table (`id, body, createdAt`), supports add/clear, and polls
the table every 1.5s to refresh the list. Below it, a
`localStorage.setItem/getItem/removeItem` round-trip panel.

### URL state
Exercises `lib.readUrlState`'s generic Tab parameter. Defines
`TabUnion = 'a' | 'b' | 'c'`, supplies a predicate + an alias map
(`home → 'a'`), pushes URL changes via `history.pushState`, and
re-parses on every change so you can see the parsed state update
live. Confirms the parameterization seam from PORT_LOG.md issue #5.

## Known limitations

- **AudioContext suspend.** Browsers force the context into the
  `suspended` state on load; click **Resume audio** in the header
  before expecting any tab to play. The header LED reflects state.
- **Web MIDI on Safari.** iOS Safari (and desktop Safari without
  flags) doesn't ship `navigator.requestMIDIAccess`; the MIDI panel
  detects this and renders a notice instead of a broken UI.
- **Hot reload.** Vite HMR works on the panels; module-state lives
  in the singleton `audio-context.ts` so the AudioContext survives
  reloads. Effects/oscillators created by panels DO leak across HMR
  reloads occasionally — refresh manually if you hear duplicate
  voices.
- **localStorage in private browsing.** Quota / unavailable storage
  is logged via musical-core's own `logWarn` (visible in the
  console).

## Verifying makam_studio Phase 2 readiness

If you're checking that musical-core is healthy enough for
makam_studio to start its Phase 2, run through these in order:

1. **Pitch** — proves the microtonal math and the playback path
   reproduce arbitrary cents-offsets to ≤1c (the 24-tone Turkish
   makam system requires ~7c precision on commas).
2. **MIDI** — proves `useMidiBridge` + the SessionAdapter param
   stay decoupled from sequenced apps, and that pitch-bend math
   round-trips correctly for microtonal MIDI out.
3. **Effects** — proves every `ControllableModule` from
   `audio/effects/` constructs, connects, and accepts param sets
   through the same `.set()` interface MIDI/UI/automation will hit.

If those three are green, the engine spine is healthy.
