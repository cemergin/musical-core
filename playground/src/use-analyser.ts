// Shared analyser-driven canvas drawer.
//
// Used by AudioPanel + EffectsPanel + PitchPanel for the oscilloscope
// + spectrum canvases. Keeps the rAF + canvas plumbing in one place.

import { useEffect, useRef } from 'react';

export type AnalyserDrawer = (
  ctx2d: CanvasRenderingContext2D,
  analyser: AnalyserNode,
  width: number,
  height: number,
) => void;

export function useAnalyserCanvas(
  analyser: AnalyserNode | null,
  draw: AnalyserDrawer,
): React.RefObject<HTMLCanvasElement | null> {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawRef = useRef(draw);
  useEffect(() => { drawRef.current = draw; }, [draw]);

  useEffect(() => {
    if (!analyser) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;

    let running = true;
    const tick = () => {
      if (!running) return;
      // Match canvas backing store to its CSS size for crispness.
      const dpr = window.devicePixelRatio || 1;
      const cssW = canvas.clientWidth || 600;
      const cssH = canvas.clientHeight || 120;
      const w = Math.floor(cssW * dpr);
      const h = Math.floor(cssH * dpr);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      drawRef.current(ctx2d, analyser, w, h);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    return () => { running = false; };
  }, [analyser]);

  return canvasRef;
}

/** Draws getByteTimeDomainData as a centered waveform. */
export const drawOscilloscope: AnalyserDrawer = (ctx2d, analyser, w, h) => {
  const buf = new Uint8Array(analyser.fftSize);
  analyser.getByteTimeDomainData(buf);
  ctx2d.fillStyle = '#111';
  ctx2d.fillRect(0, 0, w, h);
  ctx2d.strokeStyle = '#6cf';
  ctx2d.lineWidth = Math.max(1, Math.floor(window.devicePixelRatio || 1));
  ctx2d.beginPath();
  for (let i = 0; i < buf.length; i++) {
    const v = buf[i] / 128 - 1;
    const x = (i / (buf.length - 1)) * w;
    const y = (1 - (v + 1) / 2) * h;
    if (i === 0) ctx2d.moveTo(x, y);
    else ctx2d.lineTo(x, y);
  }
  ctx2d.stroke();
  // Center line.
  ctx2d.strokeStyle = '#333';
  ctx2d.lineWidth = 1;
  ctx2d.beginPath();
  ctx2d.moveTo(0, h / 2);
  ctx2d.lineTo(w, h / 2);
  ctx2d.stroke();
};

/** Draws getByteFrequencyData as a log-axis bar plot with A2-A5 markers. */
export function makeSpectrumDrawer(sampleRate: number): AnalyserDrawer {
  return (ctx2d, analyser, w, h) => {
    const buf = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(buf);
    ctx2d.fillStyle = '#111';
    ctx2d.fillRect(0, 0, w, h);

    const minHz = 30;
    const maxHz = sampleRate / 2;
    const logMin = Math.log10(minHz);
    const logMax = Math.log10(maxHz);
    const binHzWidth = sampleRate / (analyser.fftSize);

    ctx2d.fillStyle = '#6cf';
    for (let i = 1; i < buf.length; i++) {
      const hz = i * binHzWidth;
      if (hz < minHz || hz > maxHz) continue;
      const x = ((Math.log10(hz) - logMin) / (logMax - logMin)) * w;
      const v = buf[i] / 255;
      const barH = v * h;
      ctx2d.fillRect(x, h - barH, 2, barH);
    }

    // A2-A5 markers.
    ctx2d.strokeStyle = '#444';
    ctx2d.fillStyle = '#666';
    ctx2d.font = '10px ui-monospace, monospace';
    const markers = [
      { hz: 110, label: 'A2' },
      { hz: 220, label: 'A3' },
      { hz: 440, label: 'A4' },
      { hz: 880, label: 'A5' },
    ];
    for (const m of markers) {
      const x = ((Math.log10(m.hz) - logMin) / (logMax - logMin)) * w;
      ctx2d.beginPath();
      ctx2d.moveTo(x, 0);
      ctx2d.lineTo(x, h);
      ctx2d.stroke();
      ctx2d.fillText(m.label, x + 3, 12);
    }
  };
}
