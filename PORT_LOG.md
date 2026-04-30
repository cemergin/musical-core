# PORT_LOG.md

> Initial port from **beatforge@86c1b88c92fdd86ac40ee1e1ee88fa3f08765ca2**
> on 2026-04-30. This log is the authoritative record of what was
> ported, what was skipped, and where parameterization seams sit.
> When BeatForge advances and musical-core re-syncs, update the SHA
> at the top of this file and append a "Sync: <date>" entry below
> with what changed.

## Based on

- BeatForge commit: `86c1b88c92fdd86ac40ee1e1ee88fa3f08765ca2`
- BeatForge HEAD captured: 2026-04-30
- Local path used during port: `~/lab/beatforge/`

## Files ported (source → destination)

All source paths are absolute under `~/lab/beatforge/app/src/`.
Destinations are relative to `~/lab/musical-core/`.

### Audio core — events / router / audio-graph

| Source | Destination |
|---|---|
| `modules/events/types.ts` | `src/audio/events/types.ts` |
| `modules/events/bus.ts` | `src/audio/events/bus.ts` |
| `modules/events/index.ts` | `src/audio/events/index.ts` |
| `modules/router/types.ts` | `src/audio/router/types.ts` |
| `modules/router/router.ts` | `src/audio/router/router.ts` |
| `modules/router/index.ts` | `src/audio/router/index.ts` (extended barrel) |
| `modules/audio-graph/types.ts` | `src/audio/audio-graph/types.ts` |
| `modules/audio-graph/compose.ts` | `src/audio/audio-graph/compose.ts` |
| `modules/audio-graph/primitives.ts` | `src/audio/audio-graph/primitives.ts` |
| `modules/audio-graph/index.ts` | `src/audio/audio-graph/index.ts` |

### Audio runtime — scheduler + low-level helpers + FX

| Source | Destination |
|---|---|
| `audio/scheduler-worker.ts` | `src/audio/scheduler-worker.ts` |
| `audio/machines/_shared/audio.ts` | `src/audio/machines/shared/audio.ts` (rename `_shared` → `shared`) |
| (new barrel) | `src/audio/machines/shared/index.ts` |
| `audio/machines/fx/_shared.ts` | `src/audio/effects/_shared.ts` |
| `audio/machines/fx/reverb.ts` | `src/audio/effects/reverb.ts` |
| `audio/machines/fx/delay.ts` | `src/audio/effects/delay.ts` |
| `audio/machines/fx/filter.ts` | `src/audio/effects/filter.ts` |
| `audio/machines/fx/overdrive.ts` | `src/audio/effects/overdrive.ts` |
| `audio/machines/fx/bitcrush.ts` | `src/audio/effects/bitcrush.ts` |
| `audio/machines/fx/index.ts` (partial) | `src/audio/effects/index.ts` |
| (new barrel for the audio subtree) | `src/audio/index.ts` |

### MIDI

| Source | Destination |
|---|---|
| `modules/midi/types.ts` | `src/midi/types.ts` |
| `modules/midi/midi.ts` | `src/midi/midi.ts` |
| `modules/midi/sink.ts` | `src/midi/sink.ts` |
| `modules/midi/clock.ts` | `src/midi/clock.ts` |
| `modules/midi/index.ts` | `src/midi/index.ts` (extended barrel) |
| `lib/midiMappings.ts` | `src/midi/midi-mappings.ts` (renamed kebab-case) |
| `lib/midiChannelOut.ts` | `src/midi/midi-channel-out.ts` (renamed kebab-case) |
| `lib/useMidiBridge.ts` | `src/midi/use-midi-bridge.ts` (renamed kebab-case + heavily parameterized) |
| `modes/Midi/Midi.tsx` | `src/midi/midi-panel.tsx` (renamed; reference component, marked for forking) |

### Lib utilities

| Source | Destination |
|---|---|
| `lib/log.ts` | `src/lib/log.ts` |
| `lib/urlState.ts` | `src/lib/url-state.ts` (renamed kebab-case + generic-Tab signature) |
| `lib/pwa.tsx` | `src/lib/pwa.tsx` |
| `lib/errors.tsx` | `src/lib/errors.tsx` |
| `lib/db.ts` | `src/lib/db.ts` (re-shaped — see §"Parameterization") |
| `lib/storage.ts` | `src/lib/storage.ts` (re-shaped — see §"Parameterization") |
| (new barrel) | `src/lib/index.ts` |

### Templates (NOT in src/)

| Source | Destination |
|---|---|
| `app/vite.config.ts` | `templates/vite.config.ts.template` |
| `app/public/manifest.webmanifest` | `templates/manifest.webmanifest.template` |

### Docs

| Source | Destination |
|---|---|
| (new — cross-links only) | `docs/REFERENCES.md` |

### Top-level scaffolding (newly written)

- `README.md`, `LICENSE`, `.gitignore`, `package.json`, `tsconfig.json`,
  `CONTRIBUTING.md`, `src/index.ts`, this `PORT_LOG.md`.

## Files SKIPPED (and why)

### From `modules/`

| File | Reason |
|---|---|
| `modules/midi/*.test.ts` | Tests not ported in this pass; the test runner / framework choice is deferred until musical-core needs its own CI. |
| `modules/events/*.test.ts` | Same. |
| `modules/router/*.test.ts` | Same. |
| `modules/audio-graph/*.test.ts` | Same. |
| `modules/sequencer/` (whole subtree) | BeatForge-specific — depends on the Pattern schema and the polyrhythmic atom system. The sequencer is not shared infrastructure; consuming apps that need scheduling either build their own on top of `events` + `scheduler-worker.ts` or eventually port the sequencer separately when a second consumer needs it. |
| `modules/session/` | BeatForge-specific shape (patternId, kit, channels, bpm, swing, playing). Replaced in musical-core by the much smaller `SessionAdapter` interface in `use-midi-bridge.ts` — consuming apps implement that adapter. |

### From `audio/`

| File | Reason |
|---|---|
| `audio/runtime/sound-engine.ts` | BeatForge engine class — owns kit/sequencer/master-bus topology that's only meaningful with BeatForge's pattern types and channel layout. Consuming apps fork the *structure* per `docs/architecture/audio-engine.md`, they don't import the class. |
| `audio/runtime/ChannelStrip.ts` | Per-channel BeatForge mixer; couples to `Channel` from `patterns/types-sound`. |
| `audio/runtime/kit-presets.ts` | BeatForge's seven hard-coded kits. |
| `audio/runtime/engine-adapters.ts` | Glue between BeatForge's pattern + engine; not generic. |
| `audio/runtime/colorFx.ts` | Per-channel color FX dispatch tied to BeatForge's `ColorFx` discriminated union from `patterns/types-sound`. The individual FX modules are ported (overdrive/bitcrush/filter); the consuming app builds its own dispatch. |
| `audio/machines/voice/` (whole subtree) | Drum-machine voice catalog (kick / snare / hat / clap / cowbell / tom / crackle / phase-distort / chip / wavefolder / fm / formant / modal). Wrong instrument family for any non-drum app; BeatForge-specific recipes. |
| `audio/machines/registry.ts` | BeatForge voice registry — depends on the voice catalog above. |
| `audio/machines/voice-controller.ts` | Voice scheduling tied to BeatForge's pattern sequencer. |
| `audio/machines/types.ts` | `MachineConfig` discriminated union over BeatForge's voice types. Not generic. |
| `audio/audio-context.ts` | One-line wrapper that does `new AudioContext()`; no value to port. Consuming apps create their own context. |
| `audio/tempo.ts` + `useMetronome.ts` + `tempo.test.ts` | Metronome scheduler — BeatForge-specific assumptions (BPM, swing, count-in). Consuming apps build their own on top of `scheduler-worker.ts`. |

### From `lib/`

| File | Reason |
|---|---|
| `lib/storage.ts` (KitId / pattern-recents / kit-overrides logic) | BeatForge-specific value types; only the generic localStorage helpers were ported. The pattern-recents / highlights API is generalised to `makeIdListStore(key, max)` so consuming apps can build their own typed wrappers. |
| `lib/db.ts` (concrete BFDatabase subclass) | BeatForge tables are pattern-specific. Replaced with a generic `makeDatabase(name, versions)` factory that takes the consuming app's table schema. |

### From `modes/`, `components/`, `patterns/`

Whole subtrees skipped — these are entirely BeatForge UI surfaces
(Practice, Studio/Sound, Library, the secret MIDI tab UI which IS
ported as a reference component) and BeatForge data (patterns + 536
seed JSONs + region map + step grids).

### Brand / cultural-positioning

| File | Reason |
|---|---|
| `docs/process/manifestos/living-archive.md` | BeatForge brand voice. Consuming apps keep their own version (makam_studio has `MANIFESTO.md`). |
| `docs/process/manifestos/voice-style-guide.md` | BeatForge brand voice. |
| All BeatForge brand assets (icons, colors, name strings) | Per-app, not shared. |

### Reference docs

The big BeatForge reference docs (`docs/topics/...`, ~64K lines) are
NOT copied. They live in BeatForge as canonical reference, and
`docs/REFERENCES.md` cross-links them by absolute path.

## Parameterization seams (BeatForge-specific bits I had to fork)

Every TODO inserted during the port, in priority order:

1. **`src/midi/use-midi-bridge.ts` — `SessionAdapter` interface.**
   The original `useMidiBridge(engine, channelCount)` hard-coded a
   `useSession()` hook with `session.bpm`, `session.playing`,
   `session.start()`, `session.stop()`, `session.setBpm()`, and
   computed step duration from `session.pattern.stepUnit`. To
   decouple from BeatForge's session shape, the port replaces those
   with a `SessionAdapter` interface the consuming app implements.
   `defaultSessionAdapter()` provides a no-op for non-sequenced
   apps. **Consuming apps must wire this.**

2. **`src/midi/use-midi-bridge.ts` — `storageKeyPrefix` parameter.**
   Original used hard-coded `bf_midi_*` localStorage keys. Now
   passed in; default still `'bf_midi_'` to preserve BeatForge
   behaviour after vendor-copy. **makam_studio should set
   `'ms_midi_'`** to avoid collisions if both apps run on the same
   origin.

3. **`src/midi/midi-panel.tsx` — strings + CSS classes.**
   Original used `useT()` i18n hook + BeatForge `bf-*` CSS classes
   + custom `NumberInput` component. Stripped all three. Marked the
   file as **REFERENCE COMPONENT — INTENDED FOR FORKING** so
   consuming apps copy it into their tree and rebrand. Do not
   import directly into a production surface.

4. **`src/lib/log.ts` — `setLogPrefix(prefix)`.**
   Original hard-coded `[BeatForge]` console prefix. Now empty by
   default; consuming app calls `setLogPrefix('makam_studio')` once
   at startup.

5. **`src/lib/url-state.ts` — generic `Tab` type.**
   Original declared a fixed `Tab` union of
   `'practice' | 'library' | 'studio' | '_midi'`. Now generic:
   `readUrlState<TTab>(search, { isTab, tabAliases?, seedExists })`.
   Consuming app passes its own legal-tab predicate and seed-id
   validator.

6. **`src/lib/db.ts` — generic `makeDatabase` + `safeLoadAll`.**
   Original was a concrete `BFDatabase extends Dexie` subclass
   with three pattern-specific tables. Replaced with
   `makeDatabase(name, { 1: { tableA: 'id, …' } })` factory + a
   generic `safeLoadAll<T>(table, validate, sortKey)`. Consuming app
   declares its own table types and validators.

7. **`src/lib/storage.ts` — generalised primitives.**
   Original mixed pattern-specific helpers (kit overrides, recents,
   highlights) with generic localStorage shims. Kept only the
   generic shims + `makeIdListStore(key, max)` factory. Consuming
   app builds its kit/preset/recents store on top.

8. **`src/lib/pwa.tsx` + `src/lib/errors.tsx` — `texts` + `appName`
   props.**
   Original used `useT()` for every string and a hard-coded
   "BeatForge" reference in the boundary. Both now take optional
   `texts` / `appName` props.

9. **`src/audio/effects/index.ts` — dropped `buildColorFxModule`.**
   The original BeatForge `index.ts` exported a `buildColorFxModule(cfg)`
   dispatcher whose `cfg: ColorFx` parameter was a discriminated union
   from `patterns/types-sound`. The dispatcher itself is trivial
   (a switch statement); consuming apps reproduce it in their own
   kit/channel layer if they want the same per-channel color-FX slot
   abstraction. The individual FX factories (createOverdrive, ...)
   are ported and exported.

10. **`src/midi/midi-mappings.ts` + `midi-channel-out.ts` —
    `storageKey` parameter.** Same pattern as the bridge — keys
    parameterized, default `bf_*` value preserved.

## Known issues / decisions consuming apps will need to make

1. **Test framework not chosen yet.** No tests are ported. When
   musical-core grows beyond pure vendor-copy, decide between
   Vitest (BeatForge's runner) or `bun test`. Until then, tests stay
   in BeatForge.

2. **Subpath imports require bundler config.** `import {…} from
   'musical-core/audio/events'` requires the consuming app's bundler
   to resolve subpaths into musical-core. For raw vendor-copy
   (rsync into the consuming app's `src/` tree) this is moot —
   consuming files import via relative paths. If/when musical-core
   becomes a real linked package, set up `exports` in
   `package.json`.

3. **No `react`/`react-dom` peer-dep declaration.** The `package.json`
   currently declares them as full deps for convenience. If
   musical-core is ever published, downgrade to `peerDependencies`
   so consumers control React versions.

4. **`Float32Array<ArrayBuffer>` typing.** The strict TS5+
   distinction between `ArrayBuffer` and `SharedArrayBuffer` is
   preserved in `effects/_shared.ts` curve builders. Consuming apps
   on older TS versions will see this as a type error; either
   upgrade TS or strip the type parameter.

5. **The `ChannelOutConfig` defaults to MIDI note 36 (typical kick).**
   For a melodic instrument app (makam_studio) this is wrong-ish but
   harmless — the user reconfigures per channel in the panel. If
   consuming apps want a different default, override the
   `DEFAULT_CHANNEL_OUT` constant in their own copy of `sink.ts` or
   pass a different starting config to `loadChannelOuts`.

6. **CSS variables.** `pwa.tsx` and `errors.tsx` reference
   `var(--bg-2)`, `var(--fg)`, `var(--line)`, `var(--accent)`,
   `var(--muted)`, `var(--sans)`, `var(--bg-sunk)`. Consuming apps
   define these in their stylesheet, or fork those two files and
   inline the colors.

7. **iOS Safari does not ship Web MIDI.** The MIDI module's `enable()`
   throws a clear error in unsupported environments; consuming apps
   should hide the MIDI surface entirely on iOS Safari rather than
   render a permanently-broken "Enable MIDI" button.

## How to re-sync from BeatForge

When BeatForge advances and we want to pull the new commits:

```bash
# 1. Capture the new SHA.
NEW_SHA=$(git -C ~/lab/beatforge rev-parse HEAD)

# 2. For pure-port files (no parameterization), rsync the source dir
#    over the destination. Then re-apply the attribution header
#    (line 1-2 of each file) — sed replaces the old SHA with NEW_SHA
#    in one pass.
rsync -av ~/lab/beatforge/app/src/modules/events/ \
          ~/lab/musical-core/src/audio/events/
rsync -av ~/lab/beatforge/app/src/modules/router/ \
          ~/lab/musical-core/src/audio/router/
# (repeat per pure-port subtree)

find ~/lab/musical-core/src \
  -name '*.ts' -o -name '*.tsx' | \
  xargs sed -i '' "s/beatforge@86c1b88c92fdd86ac40ee1e1ee88fa3f08765ca2/beatforge@${NEW_SHA}/g"

# 3. For PARAMETERIZED files (use-midi-bridge, midi-panel, log,
#    url-state, db, storage, pwa, errors, effects/index): re-read the
#    BeatForge source, hand-merge any algorithmic changes. Don't rsync
#    these — the sed pass above won't catch the structural diffs.

# 4. Update PORT_LOG.md's "Based on" SHA to NEW_SHA.

# 5. Commit:
git -C ~/lab/musical-core add .
git -C ~/lab/musical-core commit -m "sync from beatforge@${NEW_SHA:0:8}"
```

(For the very first port — this commit — the script above wasn't
used; files were written by hand with the SHA inlined.)

## Sync history

- **2026-04-30 — initial port** from
  `beatforge@86c1b88c92fdd86ac40ee1e1ee88fa3f08765ca2`. This commit.
