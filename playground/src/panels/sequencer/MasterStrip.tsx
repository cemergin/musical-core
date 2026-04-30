// Master controls strip — BPM, master volume, play/stop, current step,
// reverb send.

interface Props {
  bpm: number;
  setBpm: (v: number) => void;
  masterVolume: number;
  setMasterVolume: (v: number) => void;
  reverbWet: number;
  setReverbWet: (v: number) => void;
  running: boolean;
  start: () => void;
  stop: () => void;
  currentStep: number;
  steps: number;
}

export function MasterStrip(props: Props) {
  const {
    bpm, setBpm, masterVolume, setMasterVolume, reverbWet, setReverbWet,
    running, start, stop, currentStep, steps,
  } = props;

  return (
    <div className="row" style={{ gap: 16 }}>
      <button type="button" onClick={running ? stop : start}
        aria-pressed={running}
        style={{ minWidth: 64, fontWeight: 600 }}>
        {running ? 'Stop' : 'Play'}
      </button>

      <label>
        BPM
        <input type="range" min={60} max={220} step={1} value={bpm}
          onChange={(e) => setBpm(Number(e.target.value))}
          style={{ width: 120 }} />
        <span className="kv"><strong>{bpm}</strong></span>
      </label>

      <label>
        Master
        <input type="range" min={0} max={1} step={0.01} value={masterVolume}
          onChange={(e) => setMasterVolume(Number(e.target.value))}
          style={{ width: 100 }} />
        <span className="kv"><strong>{masterVolume.toFixed(2)}</strong></span>
      </label>

      <label>
        Reverb
        <input type="range" min={0} max={1} step={0.01} value={reverbWet}
          onChange={(e) => setReverbWet(Number(e.target.value))}
          style={{ width: 100 }} />
        <span className="kv"><strong>{reverbWet.toFixed(2)}</strong></span>
      </label>

      <span className="kv">
        step
        <strong>
          {currentStep < 0 ? '–' : `${currentStep + 1} / ${steps}`}
        </strong>
      </span>
    </div>
  );
}
