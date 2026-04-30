// MidiPanel — exercise musical-core's useMidiBridge.
//
// On Safari (no Web MIDI) renders an unsupported notice and stops.
// Otherwise: input/output device selection, live event log decoding
// pitch-bend to cents, and a test-output panel that sends note-on +
// pitch-bend so a downstream synth can be visually verified.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audio, midi } from 'musical-core';
import { useAudioContext } from '../audio-context';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
function noteName(n: number): string {
  if (n < 0 || n > 127) return '';
  return `${NOTE_NAMES[n % 12]}${Math.floor(n / 12) - 1}`;
}

interface LogRow {
  id: number;
  ts: number;
  dir: 'in' | 'out';
  source: string;
  decoded: string;
  detail: string;
}

function decodeRow(data: number[]): { decoded: string; detail: string } {
  const status = data[0];
  const high = status & 0xf0;
  const ch = (status & 0x0f) + 1;
  const b1 = data[1] ?? 0;
  const b2 = data[2] ?? 0;
  if (high === 0x80) return { decoded: 'note off', detail: `ch${ch} ${noteName(b1)}(${b1}) v${b2}` };
  if (high === 0x90) {
    if (b2 === 0) return { decoded: 'note off', detail: `ch${ch} ${noteName(b1)}(${b1})` };
    return { decoded: 'note on', detail: `ch${ch} ${noteName(b1)}(${b1}) v${b2}` };
  }
  if (high === 0xb0) return { decoded: 'cc', detail: `ch${ch} cc${b1}=${b2}` };
  if (high === 0xe0) {
    // pitch-bend: lsb=b1, msb=b2, 14-bit unsigned, center 8192.
    const value = (b2 << 7) | b1;
    const cents = ((value - 8192) / 8192) * 200;
    return { decoded: 'pitch-bend', detail: `ch${ch} ${value} (${cents.toFixed(1)}c)` };
  }
  if (status === 0xf8) return { decoded: 'clock', detail: '' };
  if (status === 0xfa) return { decoded: 'start', detail: '' };
  if (status === 0xfc) return { decoded: 'stop', detail: '' };
  return { decoded: `0x${status.toString(16)}`, detail: data.slice(1).join(' ') };
}

export function MidiPanel() {
  const { ctx } = useAudioContext();

  // Detect Web MIDI support BEFORE we try to call useMidiBridge — no,
  // the hook MUST be called unconditionally. Branch on the result.
  const supported = typeof navigator !== 'undefined' &&
    typeof (navigator as Navigator & { requestMIDIAccess?: unknown }).requestMIDIAccess === 'function';

  // Fake engine + session adapter for the bridge.
  const engine = useMemo(() => {
    const bus = audio.makeEventBus();
    return { getEventBus: () => bus };
  }, []);
  const session = useMemo(() => midi.defaultSessionAdapter(), []);

  const bridge = midi.useMidiBridge({
    engine,
    channelCount: 4,
    session,
    storageKeyPrefix: 'playground_',
  });

  if (!supported) {
    return (
      <div className="panel">
        <h2>MidiPanel</h2>
        <div className="notice warn">
          Web MIDI is not supported on this browser. Try Chrome or Edge desktop.
        </div>
      </div>
    );
  }

  return <MidiPanelInner bridge={bridge} ctxTime={() => ctx.currentTime} />;
}

interface InnerProps {
  bridge: ReturnType<typeof midi.useMidiBridge>;
  ctxTime: () => number;
}

function MidiPanelInner({ bridge }: InnerProps) {
  const {
    access, enable, enableError,
    inputs, outputs,
    activeInputIds, setActiveInputIds,
    subscribeSent,
  } = bridge;

  const [log, setLog] = useState<LogRow[]>([]);
  const idRef = useRef(0);
  const pushLog = useCallback((row: Omit<LogRow, 'id'>) => {
    setLog((prev) => {
      const next = { ...row, id: ++idRef.current };
      const out = prev.length >= 100 ? prev.slice(prev.length - 99) : prev;
      return [...out, next];
    });
  }, []);

  // Raw monitor on every active input.
  useEffect(() => {
    if (!access) return;
    const offs: Array<() => void> = [];
    for (const input of inputs) {
      if (!activeInputIds.has(input.id)) continue;
      const fn = (event: { data: Uint8Array }) => {
        const data = Array.from(event.data);
        const { decoded, detail } = decodeRow(data);
        pushLog({ ts: performance.now(), dir: 'in', source: input.name ?? input.id, decoded, detail });
      };
      input.addEventListener('midimessage', fn);
      offs.push(() => input.removeEventListener('midimessage', fn));
    }
    return () => { for (const off of offs) off(); };
  }, [access, inputs, activeInputIds, pushLog]);

  // Out monitor.
  useEffect(() => {
    return subscribeSent((entry) => {
      const out = outputs.find((o) => o.id === entry.outputId);
      const { decoded, detail } = decodeRow(entry.data);
      pushLog({ ts: performance.now(), dir: 'out', source: out?.name ?? entry.outputId, decoded, detail });
    });
  }, [subscribeSent, outputs, pushLog]);

  const toggleInput = (id: string) => {
    const next = new Set(activeInputIds);
    if (next.has(id)) next.delete(id); else next.add(id);
    setActiveInputIds(next);
  };

  // Test-output state.
  const [testOutId, setTestOutId] = useState('');
  const [testCh, setTestCh] = useState(0);
  const [testNote, setTestNote] = useState(60);
  const [testVel, setTestVel] = useState(99);
  const [pitchBendCents, setPitchBendCents] = useState(0);

  const sendTest = () => {
    const out = outputs.find((o) => o.id === testOutId);
    if (!out) return;
    if (pitchBendCents !== 0) {
      // Map ±200 cents to 0..16383 (center 8192).
      const value = Math.round(8192 + (pitchBendCents / 200) * 8192);
      const clamped = Math.max(0, Math.min(16383, value));
      const lsb = clamped & 0x7f;
      const msb = (clamped >> 7) & 0x7f;
      out.send([0xe0 | (testCh & 0x0f), lsb, msb]);
    }
    out.send([0x90 | (testCh & 0x0f), testNote & 0x7f, testVel & 0x7f]);
    setTimeout(() => out.send([0x80 | (testCh & 0x0f), testNote & 0x7f, 0]), 250);
  };

  const fmt = (ts: number) => {
    const t = ts / 1000;
    const m = Math.floor(t / 60);
    const s = (t % 60).toFixed(3);
    return `${m}:${s.padStart(6, '0')}`;
  };

  return (
    <div className="panel">
      <h2>MidiPanel — useMidiBridge with defaultSessionAdapter</h2>

      <div className="row">
        {!access ? (
          <button type="button" onClick={() => { void enable(); }}>Enable Web MIDI</button>
        ) : (
          <span className="kv">
            <span className="led on" />MIDI access<strong>{inputs.length} in / {outputs.length} out</strong>
          </span>
        )}
      </div>
      {enableError && <div className="notice warn">{enableError}</div>}

      {access && (
        <>
          <h3>Inputs (toggle to activate)</h3>
          <div className="row">
            {inputs.length === 0 ? (
              <span className="kv">No MIDI inputs detected.</span>
            ) : inputs.map((i) => (
              <button key={i.id} type="button" aria-pressed={activeInputIds.has(i.id)}
                onClick={() => toggleInput(i.id)}>
                {i.name ?? i.id}
              </button>
            ))}
          </div>

          <h3>Test output (note + pitch-bend)</h3>
          <div className="row">
            <label>device
              <select value={testOutId} onChange={(e) => setTestOutId(e.target.value)}>
                <option value="">(select)</option>
                {outputs.map((o) => (
                  <option key={o.id} value={o.id}>{o.name ?? o.id}</option>
                ))}
              </select>
            </label>
            <label>ch<input type="number" min={0} max={15} value={testCh}
              onChange={(e) => setTestCh(Number(e.target.value) || 0)} /></label>
            <label>note<input type="number" min={0} max={127} value={testNote}
              onChange={(e) => setTestNote(Number(e.target.value) || 0)} /></label>
            <span className="kv"><strong>{noteName(testNote)}</strong></span>
            <label>vel<input type="number" min={0} max={127} value={testVel}
              onChange={(e) => setTestVel(Number(e.target.value) || 0)} /></label>
            <label>bend
              <input type="range" min={-200} max={200} step={1}
                value={pitchBendCents}
                onChange={(e) => setPitchBendCents(Number(e.target.value))}
                style={{ width: 160 }} />
              <span className="kv"><strong>{pitchBendCents}c</strong></span>
            </label>
            <button type="button" onClick={sendTest} disabled={!testOutId}>Send</button>
          </div>

          <h3>Event log (last 100)</h3>
          <div className="midi-log">
            {log.length === 0 ? (
              <div className="row-entry"><span /><span>(no events)</span></div>
            ) : log.slice().reverse().map((r) => (
              <div key={r.id} className={`row-entry ${r.dir}`}>
                <span>{fmt(r.ts)}</span>
                <span>{r.dir === 'in' ? '↓' : '↑'}{r.source.slice(0, 8)}</span>
                <span>{r.decoded}</span>
                <span></span>
                <span>{r.detail}</span>
                <span></span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
