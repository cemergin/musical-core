# Contributing to musical-core

> This repo is a fork from
> **beatforge@86c1b88c92fdd86ac40ee1e1ee88fa3f08765ca2**.
> Changes here should be **backported intentionally**, not allowed to
> drift independently.

## Sync discipline

The point of musical-core is to be a **single canonical source** for
the cross-project audio + MIDI + PWA scaffolding shared by BeatForge,
makam_studio, and any future sibling projects. That only works if the
repos stay in sync.

The rule is simple: **every change to a shared file should land in
exactly one place first, then propagate.** The "canonical" place
depends on where the change is born.

| Change type | Lands first in | Then propagates to |
|---|---|---|
| Bug fix to a shared module while developing BeatForge | BeatForge | musical-core (sync), then makam_studio |
| New helper a consuming app needs | The consuming app | musical-core (after the API stabilizes), other consumers |
| Refactor to the control-plane abstractions | musical-core | All consumers, in lockstep |
| Brand / UI / wording change | The consuming app only — never ports to musical-core |

## Re-syncing musical-core from BeatForge

When BeatForge advances and we want to pull updates into musical-core,
the workflow is **not** `git pull` (no remote) but a manual file
diff + replay:

```bash
# 1. Capture BeatForge's new HEAD.
NEW_SHA=$(git -C ~/lab/beatforge rev-parse HEAD)
echo "Syncing from beatforge@${NEW_SHA}"

# 2. Diff each ported file against its BeatForge source.
#    Example for the events module:
diff -u \
  ~/lab/beatforge/app/src/modules/events/types.ts \
  ~/lab/musical-core/src/audio/events/types.ts

# 3. For files that are pure ports (no parameterization):
#    rsync the contents back over (preserving the attribution header
#    line — most of them are 1-2 lines that survive a content sync).
rsync -av \
  ~/lab/beatforge/app/src/modules/events/ \
  ~/lab/musical-core/src/audio/events/

# 4. Re-apply the attribution headers if rsync clobbered them
#    (search PORT_LOG.md for the file's header line).

# 5. Update PORT_LOG.md's "based on" SHA at the top.
# 6. Commit with message:
#       sync from beatforge@<short-sha> — <one-line summary>
```

For files that have been parameterized away from BeatForge (the
TODO-marked ones), you cannot rsync. Re-read the BeatForge source,
adapt the diff manually.

## Re-applying changes from musical-core to consuming apps

When this repo gains a fix or feature consuming apps need:

```bash
# In e.g. makam_studio:
rsync -av --delete \
  ~/lab/musical-core/src/audio/events/ \
  ./src/modules/events/
# Re-run typecheck — the consuming app may have parameterized the
# files differently.
bun run check
```

Same for BeatForge — but with extra care, since BeatForge is in
production and any drift in events/router/audio-graph affects the
running app.

## Adding a new shared module

1. Land it in **the consuming app first**. Get it shipping and stable.
2. Once the API has stopped churning and a second project would benefit,
   port it here. Port = strip app-specific imports, parameterize types
   that referenced app-specific schemas, add the attribution header,
   document any `// TODO: parameterize for consuming app` markers in
   `PORT_LOG.md`.
3. Vendor-copy from here back into both consuming apps.

## Adding tests

Tests have not been ported yet — they still live in BeatForge. When a
test pattern proves valuable across both consumers, port it here. Use
Vitest (BeatForge's runner) or Bun's built-in test runner; either is
fine.

## What does NOT belong here

- Drum-machine voice machines (kick, snare, hat, etc.). Those are
  BeatForge-specific. If makam_studio needs a plucked-string voice,
  it lives in makam_studio.
- Pattern schemas, sequencer logic, world-rhythm corpus.
- Brand strings, color tokens, voice-style guides, manifestos. Each
  consuming app keeps its own brand.
- React UI components beyond minimal "reference" widgets that
  illustrate how to wire a module into a tree (and are clearly marked
  as forkable starting points).

## Code style

- TypeScript strict mode.
- ESM imports; `verbatimModuleSyntax: true`.
- File comments at the top: `// Forked from beatforge@<sha>` followed
  by `// See ~/lab/musical-core/CONTRIBUTING.md for sync policy.`
- Lowercase + hyphens for filenames, except where mirroring BeatForge
  convention preserves discoverability (e.g. `useMidiBridge.ts` →
  `use-midi-bridge.ts` is preferred but BeatForge's camelCase form is
  acceptable in vendored code).
