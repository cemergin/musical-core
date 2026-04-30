// PianoRoll — 12 rows (B4 → C4 top-to-bottom) × N steps.
//
// Each cell is on/off; velocity is fixed at 1 in v1. Octave shifter
// transposes the rendered pitch labels (and the underlying pattern's
// pitch values).

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

/** Convert a row index (0 = top, 11 = bottom) into a note name + MIDI
 *  number for octave 4 + `octaveShift`. */
export function rowToNote(row: number, octaveShift: number): { name: string; midi: number } {
  // Top row = B (semitone 11), bottom row = C (semitone 0).
  const semitone = 11 - row;
  const octave = 4 + octaveShift;
  const midi = (octave + 1) * 12 + semitone;
  return { name: `${NOTE_NAMES[semitone]}${octave}`, midi };
}

export function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

interface Props {
  steps: number;
  /** rows × steps boolean grid. rows[0] = top (B). */
  cells: boolean[][];
  currentStep: number;
  octaveShift: number;
  setOctaveShift: (n: number) => void;
  onToggle: (row: number, step: number) => void;
}

export function PianoRoll(props: Props) {
  const { steps, cells, currentStep, octaveShift, setOctaveShift, onToggle } = props;
  return (
    <div>
      <div className="row" style={{ marginBottom: 6 }}>
        <span className="kv">octave</span>
        {[-1, 0, 1].map((o) => (
          <button key={o} type="button" aria-pressed={octaveShift === o}
            onClick={() => setOctaveShift(o)}>
            {o === 0 ? '0' : o > 0 ? `+${o}` : `${o}`}
          </button>
        ))}
      </div>
      <div className="seq-grid">
        {cells.map((row, rowIdx) => {
          const note = rowToNote(rowIdx, octaveShift);
          const isAccidental = note.name.includes('#');
          return (
            <div key={rowIdx} className={'seq-row' + (isAccidental ? ' accidental' : '')}>
              <div className="seq-row-label">
                <span className="seq-row-name">{note.name}</span>
              </div>
              <div className="seq-row-cells" style={{ ['--steps' as string]: steps }}>
                {row.map((on, stepIdx) => {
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
                      onClick={() => onToggle(rowIdx, stepIdx)}
                      aria-label={`${note.name} step ${stepIdx + 1} ${on ? 'on' : 'off'}`}
                      aria-pressed={on}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
