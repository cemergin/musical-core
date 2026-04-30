// SequencerPanel — exercise musical-core's sequencer + voices.
//
// Layout (top to bottom):
//   - Master strip (BPM, master volume, play/stop, step indicator, reverb)
//   - Drum grid (4 tracks × 16 steps): kick / snare / closed hat / open hat
//   - Piano roll (12 pitches × 16 steps), wired to the sine voice
//
// Audio routing:
//   drum gains → master gain → ctx.destination
//   piano gain → master gain → ctx.destination
//   master gain → reverb input → ctx.destination (parallel send)
//
// Default seed pattern: a simple groove + 4-note phrase plays
// immediately on Play so the panel demos itself.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { audio, naturalToStepBpm } from 'musical-core';
import { useSequencer, useSequencerNodes } from './sequencer/use-sequencer';
import { DrumGrid } from './sequencer/DrumGrid';
import { PianoRoll, rowToNote, midiToHz } from './sequencer/PianoRoll';
import { MasterStrip } from './sequencer/MasterStrip';
import { useAudioContext } from '../audio-context';

const STEPS = 16;
const PIANO_ROWS = 12;

const DRUM_LABELS = ['Kick', 'Snare', 'Closed hat', 'Open hat'];
const DRUM_VOICE_IDS = ['kick', 'snare', 'hat-closed', 'hat-open'] as const;

// ── Seed pattern ─────────────────────────────────────────────────────
// Drum: kick on 1,5,9,13; snare on 5,13; closed hat on every odd 16th;
// open hat off (user can fill it in).
function seedDrums(): boolean[][] {
  const empty = (): boolean[] => new Array(STEPS).fill(false);
  const kick = empty(); [0, 4, 8, 12].forEach((i) => { kick[i] = true; });
  const snare = empty(); [4, 12].forEach((i) => { snare[i] = true; });
  const hatC = empty(); [0, 2, 4, 6, 8, 10, 12, 14].forEach((i) => { hatC[i] = true; });
  const hatO = empty();
  return [kick, snare, hatC, hatO];
}

// Piano roll: a tasteful 4-note arpeggio (C-E-G-E) on beats 1, 5, 9, 13.
// Rows are top=B, bottom=C; positions: C=row 11, E=row 7, G=row 4.
function seedPiano(): boolean[][] {
  const grid: boolean[][] = [];
  for (let r = 0; r < PIANO_ROWS; r++) grid.push(new Array(STEPS).fill(false));
  grid[11][0] = true;  // C4 on step 1
  grid[7][4]  = true;  // E4 on step 5
  grid[4][8]  = true;  // G4 on step 9
  grid[7][12] = true;  // E4 on step 13
  return grid;
}

export function SequencerPanel() {
  const { ctx } = useAudioContext();
  const nodes = useSequencerNodes(DRUM_VOICE_IDS.length);

  // ── UI state ─────────────────────────────────────────────────────
  const [bpm, setBpm] = useState(120);
  const [masterVolume, setMasterVolume] = useState(0.6);
  const [reverbWet, setReverbWet] = useState(0.2);
  const [drumCells, setDrumCells] = useState<boolean[][]>(seedDrums);
  const [drumVolumes, setDrumVolumes] = useState<number[]>(() => [0.85, 0.8, 0.55, 0.55]);
  const [pianoCells, setPianoCells] = useState<boolean[][]>(seedPiano);
  const [octaveShift, setOctaveShift] = useState(0);

  // ── Pattern construction ─────────────────────────────────────────
  // The pattern is rebuilt from UI state so the sequencer always sees
  // the current grid. natural BPM 120 with stepUnit 16 = step BPM 480.
  const pattern = useMemo<audio.SequencerPattern>(() => {
    const tracks: audio.SequencerTrack[] = [];
    for (let i = 0; i < DRUM_VOICE_IDS.length; i++) {
      tracks.push({
        voiceId: DRUM_VOICE_IDS[i],
        steps: drumCells[i].map((on) => ({ on, velocity: 1 })),
      });
    }
    // One piano-roll track. Each cell carries a pitch chosen by row.
    // We pack row+step → pitch when building each step.
    const pianoSteps: audio.SequencerStep[] = [];
    for (let s = 0; s < STEPS; s++) {
      // The piano track plays at most one note per step in v1 — the
      // first row that's `on` wins. (Polyphony can be added later by
      // promoting the piano to N tracks.)
      let on = false;
      let pitch: number | undefined;
      for (let r = 0; r < PIANO_ROWS; r++) {
        if (pianoCells[r][s]) {
          on = true;
          pitch = midiToHz(rowToNote(r, octaveShift).midi);
          break;
        }
      }
      pianoSteps.push({ on, velocity: 1, pitch });
    }
    tracks.push({ voiceId: 'sine', steps: pianoSteps });

    return {
      steps: STEPS,
      bpm: naturalToStepBpm(bpm, 16, 4),
      stepUnit: 16,
      swing: 0.5,
      tracks,
    };
  }, [bpm, drumCells, pianoCells, octaveShift]);

  // ── Voice dispatch ──────────────────────────────────────────────
  // The sequencer doesn't know about voices — we route by voiceId.
  // useSequencerNodes already gave us the gain nodes; here we just
  // dispatch to the matching one for each step.
  const { currentStep, running, start, stop } = useSequencer(
    useCallback((track, step, info) => {
      switch (track.voiceId) {
        case 'kick':
          audio.voices.triggerKick({
            audioContext: ctx,
            destination: nodes.drumGains[0],
            time: info.time,
            velocity: step.velocity ?? 1,
          });
          break;
        case 'snare':
          audio.voices.triggerSnare({
            audioContext: ctx,
            destination: nodes.drumGains[1],
            time: info.time,
            velocity: step.velocity ?? 1,
          });
          break;
        case 'hat-closed':
          audio.voices.triggerHatClosed({
            audioContext: ctx,
            destination: nodes.drumGains[2],
            time: info.time,
            velocity: step.velocity ?? 1,
          });
          break;
        case 'hat-open':
          audio.voices.triggerHatOpen({
            audioContext: ctx,
            destination: nodes.drumGains[3],
            time: info.time,
            velocity: step.velocity ?? 1,
          });
          break;
        case 'sine':
          if (step.pitch !== undefined) {
            audio.voices.triggerSine({
              audioContext: ctx,
              destination: nodes.pianoGain,
              time: info.time,
              velocity: step.velocity ?? 1,
              pitch: step.pitch,
            });
          }
          break;
        default:
          // Unknown voice — ignore.
      }
    }, [ctx, nodes]),
    pattern,
  );

  // ── Mixer side-effects ──────────────────────────────────────────
  // Master gain.
  useApplyGain(nodes.master, masterVolume);
  // Reverb wet param.
  useApplyParam(nodes.reverb, 'wet', reverbWet);
  // Per-track drum gains.
  useApplyGain(nodes.drumGains[0], drumVolumes[0]);
  useApplyGain(nodes.drumGains[1], drumVolumes[1]);
  useApplyGain(nodes.drumGains[2], drumVolumes[2]);
  useApplyGain(nodes.drumGains[3], drumVolumes[3]);

  // ── Cell toggles ─────────────────────────────────────────────────
  const toggleDrum = useCallback((trackIdx: number, stepIdx: number) => {
    setDrumCells((prev) => prev.map((row, t) => (
      t === trackIdx
        ? row.map((on, s) => (s === stepIdx ? !on : on))
        : row
    )));
  }, []);
  const togglePiano = useCallback((row: number, step: number) => {
    setPianoCells((prev) => prev.map((r, ri) => (
      ri === row
        ? r.map((on, s) => (s === step ? !on : on))
        : r
    )));
  }, []);

  const drumTrackUI = drumCells.map((cells, i) => ({
    label: DRUM_LABELS[i],
    cells,
    volume: drumVolumes[i],
  }));

  return (
    <div className="panel">
      <h2>SequencerPanel — generic sequencer + drum + piano roll</h2>
      <p className="kv">
        16-step grid wired through the generic <code>makeSequencer</code> from{' '}
        <code>musical-core/audio</code>. Drum tracks fan out to{' '}
        <code>triggerKick / Snare / HatClosed / HatOpen</code>; the piano roll
        uses <code>triggerSine</code>. Master FX → reverb send.
      </p>

      <h3>Master</h3>
      <MasterStrip
        bpm={bpm} setBpm={setBpm}
        masterVolume={masterVolume} setMasterVolume={setMasterVolume}
        reverbWet={reverbWet} setReverbWet={setReverbWet}
        running={running} start={start} stop={stop}
        currentStep={currentStep} steps={STEPS}
      />

      <h3>Drums</h3>
      <DrumGrid
        steps={STEPS}
        tracks={drumTrackUI}
        currentStep={currentStep}
        onToggle={toggleDrum}
        onVolumeChange={(t, v) => setDrumVolumes((prev) => prev.map((x, i) => i === t ? v : x))}
      />

      <h3>Piano roll</h3>
      <PianoRoll
        steps={STEPS}
        cells={pianoCells}
        currentStep={currentStep}
        octaveShift={octaveShift}
        setOctaveShift={setOctaveShift}
        onToggle={togglePiano}
      />
    </div>
  );
}

// ── Tiny effect helpers ─────────────────────────────────────────────
// Applying a single gain or param. Pulled out so the main render reads
// cleanly without 6 inline useEffects.
function useApplyGain(node: GainNode, value: number): void {
  // setTargetAtTime smooths the slider so the audible gain doesn't
  // step-click. 10ms is short enough to feel immediate.
  const ctx = node.context as AudioContext;
  useEffect(() => {
    node.gain.setTargetAtTime(value, ctx.currentTime, 0.01);
  }, [node, ctx, value]);
}

function useApplyParam(module: audio.ControllableModule, name: string, value: number): void {
  useEffect(() => {
    module.set(name, value);
  }, [module, name, value]);
}
