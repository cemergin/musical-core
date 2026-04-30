// AudioPanel — exercise the AudioContext with a test oscillator.
//
// Confirms the singleton context resumes on user gesture and that
// oscilloscope + spectrum visualizers render at ~60fps. Nothing in
// here imports musical-core directly; it tests the substrate.

import { useEffect, useMemo, useRef, useState } from 'react';
import { useAudioContext } from '../audio-context';
import {
  drawOscilloscope,
  makeSpectrumDrawer,
  useAnalyserCanvas,
} from '../use-analyser';

type Wave = 'sine' | 'triangle' | 'sawtooth' | 'square';

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}
function hzToMidi(hz: number): number {
  return 69 + 12 * Math.log2(hz / 440);
}
function centsFromA4ToHz(cents: number): number {
  return 440 * Math.pow(2, cents / 1200);
}
function hzToCentsFromA4(hz: number): number {
  return 1200 * Math.log2(hz / 440);
}

export function AudioPanel() {
  const { ctx, state } = useAudioContext();
  const [hz, setHz] = useState(440);
  const [waveform, setWaveform] = useState<Wave>('sine');
  const [gain, setGain] = useState(0.1);
  const [playing, setPlaying] = useState(false);

  // Build the analyser once per ctx.
  const analyser = useMemo(() => {
    const a = ctx.createAnalyser();
    a.fftSize = 2048;
    a.smoothingTimeConstant = 0.6;
    return a;
  }, [ctx]);

  // Persistent gain stage between osc and analyser→destination.
  const masterGain = useMemo(() => {
    const g = ctx.createGain();
    g.gain.value = gain;
    g.connect(analyser).connect(ctx.destination);
    return g;
  }, [ctx, analyser]);

  useEffect(() => {
    masterGain.gain.setTargetAtTime(gain, ctx.currentTime, 0.01);
  }, [ctx, gain, masterGain]);

  const oscRef = useRef<OscillatorNode | null>(null);

  useEffect(() => {
    if (!playing) {
      if (oscRef.current) {
        try { oscRef.current.stop(); } catch { /* already stopped */ }
        try { oscRef.current.disconnect(); } catch { /* idempotent */ }
        oscRef.current = null;
      }
      return;
    }
    const osc = ctx.createOscillator();
    osc.type = waveform;
    osc.frequency.value = hz;
    osc.connect(masterGain);
    osc.start();
    oscRef.current = osc;
    return () => {
      try { osc.stop(); } catch { /* already stopped */ }
      try { osc.disconnect(); } catch { /* idempotent */ }
      oscRef.current = null;
    };
    // We intentionally do NOT include hz/waveform in deps — those are
    // updated on the live osc via the next effects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, ctx, masterGain]);

  useEffect(() => {
    if (oscRef.current) oscRef.current.frequency.setTargetAtTime(hz, ctx.currentTime, 0.01);
  }, [hz, ctx]);

  useEffect(() => {
    if (oscRef.current) oscRef.current.type = waveform;
  }, [waveform]);

  const oscCanvasRef = useAnalyserCanvas(analyser, drawOscilloscope);
  const specDrawer = useMemo(() => makeSpectrumDrawer(ctx.sampleRate), [ctx.sampleRate]);
  const specCanvasRef = useAnalyserCanvas(analyser, specDrawer);

  const midi = hzToMidi(hz);
  const cents = hzToCentsFromA4(hz);

  return (
    <div className="panel">
      <h2>AudioPanel — context state &amp; test tone</h2>

      <div className="row">
        <span className="kv"><span className={`led ${state === 'running' ? 'on' : 'warn'}`} />state<strong>{state}</strong></span>
        <span className="kv">sampleRate<strong>{ctx.sampleRate}</strong></span>
        <span className="kv">baseLatency<strong>{(ctx.baseLatency ?? 0).toFixed(4)}s</strong></span>
        <span className="kv">outputLatency<strong>{(ctx.outputLatency ?? 0).toFixed(4)}s</strong></span>
      </div>

      <h3>Test tone</h3>
      <div className="row">
        <label>Hz<input type="number" min={20} max={20000} step={1} value={hz.toFixed(2)}
          onChange={(e) => setHz(Math.max(20, Number(e.target.value) || 0))} /></label>
        <label>cents from A4<input type="number" step={1} value={cents.toFixed(2)}
          onChange={(e) => setHz(centsFromA4ToHz(Number(e.target.value) || 0))} /></label>
        <label>MIDI<input type="number" min={0} max={127} step={1} value={Math.round(midi)}
          onChange={(e) => setHz(midiToHz(Number(e.target.value) || 0))} /></label>
        <label>wave
          <select value={waveform} onChange={(e) => setWaveform(e.target.value as Wave)}>
            <option value="sine">sine</option>
            <option value="triangle">triangle</option>
            <option value="sawtooth">sawtooth</option>
            <option value="square">square</option>
          </select>
        </label>
        <label>gain
          <input type="range" min={0} max={0.5} step={0.005} value={gain}
            onChange={(e) => setGain(Number(e.target.value))} style={{ width: 120 }} />
          <span className="kv"><strong>{gain.toFixed(3)}</strong></span>
        </label>
        <button type="button" onClick={() => setPlaying((p) => !p)}>
          {playing ? 'Stop' : 'Play'}
        </button>
      </div>

      <h3>Oscilloscope (fftSize=2048)</h3>
      <canvas ref={oscCanvasRef} style={{ height: 140 }} />

      <h3>Spectrum (log axis)</h3>
      <canvas ref={specCanvasRef} style={{ height: 160 }} />
    </div>
  );
}
