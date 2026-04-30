// PitchPanel — verify cents-from-A4 → Hz precision.
//
// Plays a 500ms oscillator at the requested target frequency, captures
// the live output through a high-resolution AnalyserNode, and reports
// the measured frequency + cents error. Quadratic interpolation of the
// peak FFT bin gives sub-bin frequency resolution.
//
// Goal: ≤ 1 cent error across the working musical range (A2..A5),
// with < 0.05c possible at higher fftSize.

import { useMemo, useRef, useState } from 'react';
import { useAudioContext } from '../audio-context';

const FFT_SIZE = 32768;

function centsToHz(a4: number, cents: number): number {
  return a4 * Math.pow(2, cents / 1200);
}

/** Quadratic-interpolated peak frequency from float-magnitude FFT data. */
function quadraticPeak(magsDb: Float32Array, sampleRate: number, fftSize: number): number {
  let maxIdx = 1;
  let maxVal = magsDb[1];
  for (let i = 2; i < magsDb.length - 1; i++) {
    if (magsDb[i] > maxVal) {
      maxVal = magsDb[i];
      maxIdx = i;
    }
  }
  // Convert dB → linear for the parabola fit (interpolation in linear
  // domain matches the underlying magnitude shape better than dB).
  const ym1 = Math.pow(10, magsDb[maxIdx - 1] / 20);
  const y0  = Math.pow(10, magsDb[maxIdx]     / 20);
  const yp1 = Math.pow(10, magsDb[maxIdx + 1] / 20);
  const denom = ym1 - 2 * y0 + yp1;
  const offset = denom === 0 ? 0 : 0.5 * (ym1 - yp1) / denom;
  const interpolatedBin = maxIdx + offset;
  return (interpolatedBin * sampleRate) / fftSize;
}

interface PitchResult {
  targetHz: number;
  measuredHz: number;
  centsError: number;
}

export function PitchPanel() {
  const { ctx } = useAudioContext();
  const [a4, setA4] = useState(440);
  const [cents, setCents] = useState(0);
  const [result, setResult] = useState<PitchResult | null>(null);
  const [scanRows, setScanRows] = useState<PitchResult[]>([]);
  const [busy, setBusy] = useState(false);
  const cancelRef = useRef(false);

  const targetHz = useMemo(() => centsToHz(a4, cents), [a4, cents]);

  const measure = async (target: number): Promise<PitchResult> => {
    return new Promise((resolve) => {
      const analyser = ctx.createAnalyser();
      analyser.fftSize = FFT_SIZE;
      analyser.smoothingTimeConstant = 0;

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = target;

      const gain = ctx.createGain();
      gain.gain.value = 0.001;
      gain.connect(analyser);
      // Note: NOT connecting to ctx.destination — we don't need to
      // play it audibly for measurement, and inaudible avoids loud
      // bursts during a scan. (We DO play short audible beeps for the
      // single-shot Play below — separate path.)

      osc.connect(gain);
      const now = ctx.currentTime;
      // Quick fade-in to avoid an analysis transient at the start.
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.5, now + 0.02);
      osc.start(now);
      // Wait ~150ms then sample, then stop.
      setTimeout(() => {
        const buf = new Float32Array(analyser.frequencyBinCount);
        analyser.getFloatFrequencyData(buf);
        const measured = quadraticPeak(buf, ctx.sampleRate, FFT_SIZE);
        try { osc.stop(); } catch { /* already stopped */ }
        try { osc.disconnect(); } catch { /* idempotent */ }
        try { gain.disconnect(); } catch { /* idempotent */ }
        try { analyser.disconnect(); } catch { /* idempotent */ }
        const centsError = 1200 * Math.log2(measured / target);
        resolve({ targetHz: target, measuredHz: measured, centsError });
      }, 180);
    });
  };

  const onPlayAndMeasure = async () => {
    setBusy(true);
    // Audible beep, separate from the analyser path.
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    g.gain.value = 0.05;
    osc.frequency.value = targetHz;
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
    const r = await measure(targetHz);
    setResult(r);
    setBusy(false);
  };

  const onScan = async () => {
    setBusy(true);
    setScanRows([]);
    cancelRef.current = false;
    // A2 to A5 in 100-cent (semitone) increments.
    const a2 = 110;  // A2
    const a5 = 880;  // A5
    const minCents = 1200 * Math.log2(a2 / a4);
    const maxCents = 1200 * Math.log2(a5 / a4);
    const rows: PitchResult[] = [];
    for (let c = Math.round(minCents); c <= Math.round(maxCents); c += 100) {
      if (cancelRef.current) break;
      const t = centsToHz(a4, c);
      // eslint-disable-next-line no-await-in-loop
      const r = await measure(t);
      rows.push(r);
      setScanRows([...rows]);
    }
    setBusy(false);
  };

  return (
    <div className="panel">
      <h2>PitchPanel — microtonal precision check</h2>
      <p className="kv">
        Plays a 500ms tone at 440·2^(cents/1200), captures via 32k-bin
        AnalyserNode, quadratic-interpolates the FFT peak. Reports
        cents error vs. the target.
      </p>

      <h3>Single point</h3>
      <div className="row">
        <label>A4 (Hz)<input type="number" min={400} max={500} step={0.1}
          value={a4} onChange={(e) => setA4(Number(e.target.value) || 440)} /></label>
        <label>cents from A4<input type="number" step={1}
          value={cents} onChange={(e) => setCents(Number(e.target.value) || 0)} /></label>
        <span className="kv">target<strong>{targetHz.toFixed(4)} Hz</strong></span>
        <button type="button" onClick={onPlayAndMeasure} disabled={busy}>
          {busy ? 'busy…' : 'Play + Measure'}
        </button>
      </div>

      {result && (
        <div className="row">
          <span className="kv">measured<strong>{result.measuredHz.toFixed(4)} Hz</strong></span>
          <span className="kv">error<strong>{result.centsError.toFixed(4)}c</strong></span>
          <span className="kv">|error|<strong>{Math.abs(result.centsError).toFixed(4)}c</strong></span>
        </div>
      )}

      <h3>Scan A2 → A5 (100c steps)</h3>
      <div className="row">
        <button type="button" onClick={onScan} disabled={busy}>
          {busy ? 'scanning…' : 'Run scan'}
        </button>
        {busy && (
          <button type="button" onClick={() => { cancelRef.current = true; }}>cancel</button>
        )}
      </div>

      {scanRows.length > 0 && (
        <table className="scan">
          <thead>
            <tr><th>target Hz</th><th>measured Hz</th><th>cents error</th></tr>
          </thead>
          <tbody>
            {scanRows.map((r, i) => (
              <tr key={i}>
                <td>{r.targetHz.toFixed(3)}</td>
                <td>{r.measuredHz.toFixed(3)}</td>
                <td>{r.centsError.toFixed(4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
