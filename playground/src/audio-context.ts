// Singleton AudioContext for the playground.
//
// Browsers block AudioContext until a user gesture, so we create the
// context lazily on first call to getAudioContext() and surface a
// `resume()` for the App header button to call.

import { useEffect, useState } from 'react';

let ctx: AudioContext | null = null;
const stateListeners = new Set<() => void>();

export function getAudioContext(): AudioContext {
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) {
      throw new Error('Web Audio API is not available in this browser.');
    }
    ctx = new Ctor();
    ctx.addEventListener('statechange', () => {
      for (const fn of stateListeners) fn();
    });
  }
  return ctx;
}

export async function resumeAudioContext(): Promise<void> {
  const c = getAudioContext();
  if (c.state === 'suspended') {
    await c.resume();
  }
}

/** Hook returning the singleton AudioContext + a state value that
 *  re-renders when the context's state changes (running/suspended).
 *  Ensures the context is created lazily — the hook itself does NOT
 *  instantiate one, since that would crash in non-Web-Audio envs. */
export function useAudioContext(): {
  ctx: AudioContext;
  state: AudioContextState;
} {
  const c = getAudioContext();
  const [state, setState] = useState<AudioContextState>(c.state);
  useEffect(() => {
    const sub = () => setState(c.state);
    stateListeners.add(sub);
    return () => { stateListeners.delete(sub); };
  }, [c]);
  return { ctx: c, state };
}
