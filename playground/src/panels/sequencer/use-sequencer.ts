// useSequencerNodes — the AudioContext-side mixer chain.
// useSequencer    — owns the sequencer instance + worker tick loop.
//
// Split into two hooks because the panel needs to construct its
// dispatch callback (which closes over the nodes) BEFORE handing it to
// the sequencer hook. Co-locating the two as a single hook would
// require the panel to forward-reference the nodes, which TS rightly
// rejects.

import { useEffect, useMemo, useRef, useState } from 'react';
import { audio } from 'musical-core';
import { useAudioContext } from '../../audio-context';

const { makeSequencer, createReverb } = audio;

type Sequencer = audio.Sequencer;
type SequencerPattern = audio.SequencerPattern;
type StepCallback = audio.StepCallback;

export interface SequencerNodes {
  master: GainNode;
  reverb: audio.ControllableModule;
  /** Drum tracks each have their own gain node (1 per track) so the
   *  panel can do per-track volume. The order matches the master
   *  pattern's `tracks` slice 0..3 (kick/snare/closed/open). */
  drumGains: GainNode[];
  /** Single gain for the piano roll. */
  pianoGain: GainNode;
}

export function useSequencerNodes(drumTrackCount: number): SequencerNodes {
  const { ctx } = useAudioContext();
  return useMemo<SequencerNodes>(() => {
    const master = ctx.createGain();
    master.gain.value = 0.6;
    master.connect(ctx.destination);

    const reverb = createReverb(ctx, { wet: 0.2, size: 1.6, decay: 2.0 });
    if (reverb.input && reverb.output) {
      master.connect(reverb.input);
      reverb.output.connect(ctx.destination);
    }

    const drumGains: GainNode[] = [];
    for (let i = 0; i < drumTrackCount; i++) {
      const g = ctx.createGain();
      g.gain.value = 0.8;
      g.connect(master);
      drumGains.push(g);
    }
    const pianoGain = ctx.createGain();
    pianoGain.gain.value = 0.6;
    pianoGain.connect(master);

    return { master, reverb, drumGains, pianoGain };
    // ctx is the singleton; safe to depend on identity.
  }, [ctx, drumTrackCount]);
}

export interface UseSequencer {
  sequencer: Sequencer;
  /** 0-based current step on the master grid. -1 when stopped. */
  currentStep: number;
  /** True between play() and stop(). */
  running: boolean;
  start: () => void;
  stop: () => void;
}

export function useSequencer(
  onStep: StepCallback,
  pattern: SequencerPattern,
): UseSequencer {
  const { ctx } = useAudioContext();

  // Sequencer: built once. The onStep callback is held in a ref so
  // the consumer can update closures freely without rebuilding the
  // sequencer (and losing its scheduler state).
  const onStepRef = useRef<StepCallback>(onStep);
  useEffect(() => { onStepRef.current = onStep; }, [onStep]);

  const [currentStep, setCurrentStep] = useState(-1);
  const [running, setRunning] = useState(false);

  const sequencer = useMemo<Sequencer>(() => {
    return makeSequencer({
      clock: () => ctx.currentTime,
      onStep: (track, step, info) => onStepRef.current(track, step, info),
      onTransport: (action) => {
        setRunning(action === 'play');
        if (action === 'stop') setCurrentStep(-1);
      },
    });
  }, [ctx]);

  // Apply pattern updates whenever the pattern changes.
  useEffect(() => {
    sequencer.setPattern(pattern);
  }, [sequencer, pattern]);

  // Tick driver — Web Worker so background tabs / GC don't stall it.
  useEffect(() => {
    const worker = new Worker(
      new URL('./tick-worker.ts', import.meta.url),
      { type: 'module' },
    );
    worker.onmessage = () => sequencer.tick();
    worker.postMessage({ type: 'start', intervalMs: 25 });
    return () => {
      worker.postMessage({ type: 'stop' });
      worker.terminate();
    };
  }, [sequencer]);

  // Drive the current-step UI off rAF so we don't bother React on
  // every tick. The audio scheduler runs ahead; the visual cursor
  // walks the audible step.
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const loop = () => {
      const s = sequencer.audibleStep();
      setCurrentStep(s);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, sequencer]);

  return {
    sequencer,
    currentStep,
    running,
    start: () => sequencer.play(),
    stop: () => sequencer.stop(),
  };
}
