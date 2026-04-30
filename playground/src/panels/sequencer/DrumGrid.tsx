// DrumGrid — 4 tracks × N steps of clickable on/off cells.
//
// Tracks are displayed top-to-bottom in the order passed in. The
// current playhead column is highlighted. Per-track volume slider
// lives on the left of each row.

interface DrumTrackUI {
  label: string;
  /** Boolean array, length = `steps`. */
  cells: boolean[];
  volume: number; // 0..1
}

interface Props {
  steps: number;
  tracks: DrumTrackUI[];
  currentStep: number;
  onToggle: (trackIdx: number, stepIdx: number) => void;
  onVolumeChange: (trackIdx: number, volume: number) => void;
}

export function DrumGrid(props: Props) {
  const { steps, tracks, currentStep, onToggle, onVolumeChange } = props;
  return (
    <div className="seq-grid">
      {tracks.map((track, trackIdx) => (
        <div key={trackIdx} className="seq-row">
          <div className="seq-row-label">
            <span className="seq-row-name">{track.label}</span>
            <input type="range" min={0} max={1} step={0.01} value={track.volume}
              onChange={(e) => onVolumeChange(trackIdx, Number(e.target.value))}
              style={{ width: 70 }}
              aria-label={`${track.label} volume`} />
          </div>
          <div className="seq-row-cells" style={{ ['--steps' as string]: steps }}>
            {track.cells.map((on, stepIdx) => {
              const isPlayhead = stepIdx === currentStep;
              const isBeat = stepIdx % 4 === 0;
              return (
                <button
                  key={stepIdx}
                  type="button"
                  className={
                    'seq-cell'
                    + (on ? ' on' : '')
                    + (isPlayhead ? ' playhead' : '')
                    + (isBeat ? ' beat' : '')
                  }
                  onClick={() => onToggle(trackIdx, stepIdx)}
                  aria-label={`${track.label} step ${stepIdx + 1} ${on ? 'on' : 'off'}`}
                  aria-pressed={on}
                />
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
