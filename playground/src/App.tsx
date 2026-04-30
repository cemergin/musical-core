// App — tabbed shell for the playground panels.

import { useState } from 'react';
import { lib } from 'musical-core';
import { resumeAudioContext, useAudioContext } from './audio-context';
import { AudioPanel } from './panels/AudioPanel';
import { EffectsPanel } from './panels/EffectsPanel';
import { MidiPanel } from './panels/MidiPanel';
import { PitchPanel } from './panels/PitchPanel';
import { SequencerPanel } from './panels/SequencerPanel';
import { StoragePanel } from './panels/StoragePanel';
import { UrlStatePanel } from './panels/UrlStatePanel';

type TabKey = 'sequencer' | 'audio' | 'effects' | 'midi' | 'pitch' | 'storage' | 'urlstate';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'sequencer', label: 'Sequencer' },
  { key: 'audio',     label: 'Audio' },
  { key: 'effects',   label: 'Effects' },
  { key: 'midi',      label: 'MIDI' },
  { key: 'pitch',     label: 'Pitch' },
  { key: 'storage',   label: 'Storage' },
  { key: 'urlstate',  label: 'URL state' },
];

// Set the log prefix once.
lib.setLogPrefix('playground');

export function App() {
  const [tab, setTab] = useState<TabKey>('sequencer');
  const { state } = useAudioContext();

  return (
    <div className="app">
      <div className="app-header">
        <div>
          <h1>musical-core playground</h1>
          <span className="meta">
            dev tool · React 19 + Vite · workspace import via <code>"musical-core"</code>
          </span>
        </div>
        <div className="row" style={{ marginBottom: 0 }}>
          <span className="kv">
            <span className={`led ${state === 'running' ? 'on' : 'warn'}`} />
            audio<strong>{state}</strong>
          </span>
          <button type="button" onClick={() => { void resumeAudioContext(); }}>
            Resume audio
          </button>
        </div>
      </div>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.key} type="button" aria-pressed={tab === t.key}
            onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'sequencer' && <SequencerPanel />}
      {tab === 'audio'     && <AudioPanel />}
      {tab === 'effects'   && <EffectsPanel />}
      {tab === 'midi'      && <MidiPanel />}
      {tab === 'pitch'     && <PitchPanel />}
      {tab === 'storage'   && <StoragePanel />}
      {tab === 'urlstate'  && <UrlStatePanel />}
    </div>
  );
}
