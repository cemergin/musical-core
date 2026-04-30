// EffectsPanel — exercise musical-core's master-bus FX modules.
//
// Topology (matches BeatForge's intended use of these modules):
//
//   source → sourceGain →
//     [insert chain: filter? → overdrive? → bitcrush?] → postChain
//   postChain →
//     ├── direct (always) ───────────────────────────────────→ masterMix
//     ├── reverbSend (when enabled) → reverb.in → reverb.out → masterMix
//     └── delaySend  (when enabled) → delay.in  → delay.out  → masterMix
//   masterMix → analyser → destination
//
// Why split: reverb and delay are *send* effects in BeatForge —
// their `output` is the wet bus only (no internal dry). Putting them
// in a series chain produces only the wet signal, often inaudible at
// default wet levels. Filter / overdrive / bitcrush have proper
// internal dry/wet mixing and work as inserts.
//
// Auto-resumes the AudioContext on first non-silent source selection
// so the user doesn't have to hunt for the header Resume button.

import { useEffect, useMemo, useRef, useState } from 'react';
import { audio } from 'musical-core';

type ControllableModule = audio.ControllableModule;
type ParamSpec = audio.ParamSpec;
const { createBitcrush, createDelayFx, createFilter, createOverdrive, createReverb } = audio;
const { triggerKick, triggerSnare, triggerHatClosed } = audio.voices;
import { resumeAudioContext, useAudioContext } from '../audio-context';
import {
  drawOscilloscope,
  makeSpectrumDrawer,
  useAnalyserCanvas,
} from '../use-analyser';

type InsertKey = 'filter' | 'overdrive' | 'bitcrush';
type SendKey = 'reverb' | 'delay';
type FxKey = InsertKey | SendKey;

const INSERT_ORDER: InsertKey[] = ['filter', 'overdrive', 'bitcrush'];
const SEND_KEYS: SendKey[] = ['reverb', 'delay'];

interface FxEntry {
  key: FxKey;
  label: string;
  module: ControllableModule;
}

type Source = 'silent' | 'noise' | 'sine';

/** A short noise-burst click — the ideal test signal for hearing
 *  delay taps and reverb tails because it's gone before the wet
 *  return, so the wet signal never overlaps the dry. */
function triggerTick(ctx: AudioContext, destination: AudioNode): void {
  const t = ctx.currentTime;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.01), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.001, t);
  env.gain.exponentialRampToValueAtTime(0.6, t + 0.001);
  env.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
  src.connect(env).connect(destination);
  src.start(t);
  src.stop(t + 0.05);
}

function makePinkNoise(ctx: AudioContext): AudioBufferSourceNode {
  // 2-second pink-ish noise via a simple Voss approximation.
  const length = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.0990460;
    b1 = 0.96300 * b1 + white * 0.2965164;
    b2 = 0.57000 * b2 + white * 1.0526913;
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.15;
  }
  const node = ctx.createBufferSource();
  node.buffer = buf;
  node.loop = true;
  return node;
}

export function EffectsPanel() {
  const { ctx } = useAudioContext();
  const [source, setSource] = useState<Source>('silent');

  const analyser = useMemo(() => {
    const a = ctx.createAnalyser();
    a.fftSize = 2048;
    a.smoothingTimeConstant = 0.6;
    return a;
  }, [ctx]);

  const sourceGain = useMemo(() => {
    const g = ctx.createGain();
    g.gain.value = 0.5;
    return g;
  }, [ctx]);

  const masterMix = useMemo(() => {
    const g = ctx.createGain();
    g.gain.value = 1.0;
    return g;
  }, [ctx]);

  // FX modules built once per ctx.
  const fx = useMemo<Record<FxKey, FxEntry>>(() => ({
    filter:    { key: 'filter',    label: 'Filter',    module: createFilter(ctx) },
    overdrive: { key: 'overdrive', label: 'Overdrive', module: createOverdrive(ctx) },
    bitcrush:  { key: 'bitcrush',  label: 'Bitcrush',  module: createBitcrush(ctx) },
    reverb:    { key: 'reverb',    label: 'Reverb (send)', module: createReverb(ctx) },
    delay:     { key: 'delay',     label: 'Delay (send)',  module: createDelayFx(ctx) },
  }), [ctx]);

  const [bypass, setBypass] = useState<Record<FxKey, boolean>>(() => ({
    filter: true, overdrive: true, bitcrush: true, reverb: true, delay: true,
  }));

  // Re-wire on bypass change. Disconnect only the EXTERNAL edges we
  // wired ourselves; never call `disconnect()` on each module's input
  // node — that would also sever the module's internal wiring (e.g.
  // reverb's `inG.connect(conv)` is set up in the constructor and is
  // an outgoing edge of `inG`). Likewise we disconnect each module's
  // output to drop our wires into masterMix without touching its
  // internal incoming edges.
  useEffect(() => {
    const disconnectAll = () => {
      try { sourceGain.disconnect(); } catch { /* idempotent */ }
      try { masterMix.disconnect(); } catch { /* idempotent */ }
      for (const key of [...INSERT_ORDER, ...SEND_KEYS] as FxKey[]) {
        try { fx[key].module.output?.disconnect(); } catch { /* idempotent */ }
      }
    };

    disconnectAll();

    // Build the insert chain. `postChain` is the node downstream of
    // every enabled insert; sends and the dry path tap from here.
    let postChain: AudioNode = sourceGain;
    for (const key of INSERT_ORDER) {
      if (bypass[key]) continue;
      const m = fx[key].module;
      if (m.input && m.output) {
        postChain.connect(m.input);
        postChain = m.output;
      }
    }

    // Always: direct (dry) tap from postChain to masterMix.
    postChain.connect(masterMix);

    // Sends: parallel taps that contribute additively when enabled.
    for (const key of SEND_KEYS) {
      if (bypass[key]) continue;
      const m = fx[key].module;
      if (m.input && m.output) {
        postChain.connect(m.input);
        m.output.connect(masterMix);
      }
    }

    masterMix.connect(analyser).connect(ctx.destination);

    return disconnectAll;
  }, [bypass, fx, sourceGain, masterMix, analyser, ctx]);

  // Source plumbing: keep a ref so we can stop/disconnect cleanly.
  const sourceRef = useRef<{ stop?: () => void; node: AudioNode } | null>(null);
  useEffect(() => {
    if (sourceRef.current) {
      try { sourceRef.current.stop?.(); } catch { /* already stopped */ }
      try { sourceRef.current.node.disconnect(); } catch { /* idempotent */ }
      sourceRef.current = null;
    }
    if (source === 'silent') return;

    // User gesture proxy — clicking a source button counts as one,
    // so resume the AudioContext if it was suspended.
    void resumeAudioContext();

    if (source === 'noise') {
      const n = makePinkNoise(ctx);
      n.connect(sourceGain);
      n.start();
      sourceRef.current = { stop: () => n.stop(), node: n };
    } else {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = 220;
      o.connect(sourceGain);
      o.start();
      sourceRef.current = { stop: () => o.stop(), node: o };
    }
  }, [source, ctx, sourceGain]);

  const oscCanvasRef = useAnalyserCanvas(analyser, drawOscilloscope);
  const specDrawer = useMemo(() => makeSpectrumDrawer(ctx.sampleRate), [ctx.sampleRate]);
  const specCanvasRef = useAnalyserCanvas(analyser, specDrawer);

  return (
    <div className="panel">
      <h2>EffectsPanel — chain musical-core's master FX</h2>
      <p className="kv">
        <strong>Inserts</strong> (filter → overdrive → bitcrush) chain in series; each has its own dry/wet mix.{' '}
        <strong>Sends</strong> (reverb, delay) tap in parallel and sum back into master, so you always hear the dry signal plus their tail.
        Picking a source auto-resumes the AudioContext.
      </p>

      <h3>Source</h3>
      <div className="row">
        {(['silent', 'noise', 'sine'] as const).map((s) => (
          <button key={s} type="button" aria-pressed={source === s}
            onClick={() => setSource(s)}>
            {s === 'silent' ? 'silent' : s === 'noise' ? 'pink noise' : 'sine 220'}
          </button>
        ))}
      </div>

      <h3>Impulses</h3>
      <p className="kv">
        One-shot triggers — best for hearing delay taps and reverb tails.
        Set continuous source to <em>silent</em>, enable a send, and fire.
      </p>
      <div className="row">
        <button type="button" onClick={() => {
          void resumeAudioContext();
          triggerTick(ctx, sourceGain);
        }}>tick</button>
        <button type="button" onClick={() => {
          void resumeAudioContext();
          triggerKick({ audioContext: ctx, destination: sourceGain, velocity: 1 });
        }}>kick</button>
        <button type="button" onClick={() => {
          void resumeAudioContext();
          triggerSnare({ audioContext: ctx, destination: sourceGain, velocity: 1 });
        }}>snare</button>
        <button type="button" onClick={() => {
          void resumeAudioContext();
          triggerHatClosed({ audioContext: ctx, destination: sourceGain, velocity: 1 });
        }}>hat</button>
      </div>

      <h3>Insert chain</h3>
      {INSERT_ORDER.map((key) => (
        <FxCard
          key={key}
          label={fx[key].label}
          module={fx[key].module}
          bypassed={bypass[key]}
          onBypass={(b) => setBypass((prev) => ({ ...prev, [key]: b }))}
        />
      ))}

      <h3>Sends</h3>
      {SEND_KEYS.map((key) => (
        <FxCard
          key={key}
          label={fx[key].label}
          module={fx[key].module}
          bypassed={bypass[key]}
          onBypass={(b) => setBypass((prev) => ({ ...prev, [key]: b }))}
        />
      ))}

      <h3>Oscilloscope</h3>
      <canvas ref={oscCanvasRef} style={{ height: 120 }} />

      <h3>Spectrum</h3>
      <canvas ref={specCanvasRef} style={{ height: 160 }} />
    </div>
  );
}

interface FxCardProps {
  label: string;
  module: ControllableModule;
  bypassed: boolean;
  onBypass: (b: boolean) => void;
}

function FxCard({ label, module, bypassed, onBypass }: FxCardProps) {
  const initial = useMemo(() => {
    const out: Record<string, number | string> = {};
    for (const p of module.params) out[p.name] = p.default;
    return out;
  }, [module.params]);
  const [values, setValues] = useState<Record<string, number | string>>(initial);

  const setParam = (p: ParamSpec, raw: string) => {
    const value = p.kind === 'discrete' ? raw : Number(raw);
    setValues((prev) => ({ ...prev, [p.name]: value }));
    module.set(p.name, value);
  };

  return (
    <div className="fx-card">
      <header>
        <h4>{label} {bypassed && <span className="kv">(bypassed)</span>}</h4>
        <label>
          <input type="checkbox" checked={!bypassed}
            onChange={(e) => onBypass(!e.target.checked)} />
          enabled
        </label>
      </header>
      <div className="row">
        {module.params.map((p) => (
          <ParamControl key={p.name} param={p} value={values[p.name]}
            onChange={(raw) => setParam(p, raw)} />
        ))}
      </div>
    </div>
  );
}

interface ParamControlProps {
  param: ParamSpec;
  value: number | string;
  onChange: (raw: string) => void;
}

function ParamControl({ param, value, onChange }: ParamControlProps) {
  if (param.kind === 'discrete' && param.options) {
    return (
      <label>
        {param.name}
        <select value={String(value)} onChange={(e) => onChange(e.target.value)}>
          {param.options.map((opt) => (
            <option key={opt} value={opt}>{opt}</option>
          ))}
        </select>
      </label>
    );
  }
  const min = param.min ?? 0;
  const max = param.max ?? 1;
  const step = param.kind === 'structural' ? 1 : (max - min) / 200;
  return (
    <label>
      {param.name}
      <input type="range" min={min} max={max} step={step}
        value={Number(value)} onChange={(e) => onChange(e.target.value)}
        style={{ width: 120 }} />
      <span className="kv"><strong>{Number(value).toFixed(2)}{param.unit ?? ''}</strong></span>
    </label>
  );
}
