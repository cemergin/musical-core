// Tick worker — fires a 'tick' message every `intervalMs` ms. The
// main thread schedules audio events from the latest currentTime
// inside its own onmessage handler. Worker insulates the metronome
// from main-thread stalls (React renders, devtools, tab throttling).
//
// Mirrors src/audio/scheduler-worker.ts in musical-core's source
// tree, kept inline so Vite can bundle it via `new URL(./tick-worker.ts, import.meta.url)`
// without cross-package worker resolution gymnastics.

let interval: ReturnType<typeof setInterval> | null = null;

interface StartMsg { type: 'start'; intervalMs: number }
interface StopMsg { type: 'stop' }
type In = StartMsg | StopMsg;

self.onmessage = (e: MessageEvent<In>) => {
  const msg = e.data;
  if (msg.type === 'start') {
    if (interval !== null) clearInterval(interval);
    interval = setInterval(() => {
      (self as unknown as Worker).postMessage('tick');
    }, msg.intervalMs);
  } else if (msg.type === 'stop') {
    if (interval !== null) {
      clearInterval(interval);
      interval = null;
    }
  }
};
