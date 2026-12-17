/** Public-domain example tunes. Each note is [MIDI number, start time in seconds]. */
// Quaver length in seconds, matching the opening motif's tempo.
const Q = 0.14;

/** Play every MIDI note in a chord at the same time. */
const chord = (midis, time) => midis.map(midi => [midi, Math.round(time * 100) / 100]);

/**
 * Quaver rest, three repeated quavers, then a held note, all over one harmony.
 * Each item is [repeated melody note, held melody note, accompaniment]; one cell every 6 quavers.
 */
function cells(start, motifs) {
  return motifs.flatMap(([repeat, last, under], i) => {
    const t = start + i * 6 * Q;
    return [1, 2, 3].flatMap(k => chord([...under, repeat], t + k * Q))
      .concat(chord([...under, last], t + 4 * Q));
  });
}

/** Example 3: [MIDI, length in beats] melody with a two-note bass on beats 1 and 3. */
function example3Notes(beat = 0.22) {
  const A = 69, B = 71, C5 = 72, D5 = 74, D = 62, E = 64, F = 65, G = 67, C = 60;
  const run = n => [[n, 1], [n, 0.5], [n, 0.5], [n, 1], [n, 0.5], [n, 0.5]];
  const bars = [
    run(A), [[A, 1], [D, 1], [F, 1], [A, 1]],        // phrase 1
    run(G), [[G, 1], [C, 1], [E, 1], [G, 1]],        // phrase 1, a tone lower
    run(A), [[A, 1], [B, 1], [C5, 1], [D5, 1]],      // phrase 1, rising ending
    [[C5, 1], [A, 1], [G, 1], [E, 1]], [[D, 2], [D, 2]]  // closing phrase
  ];
  const Dm = [50, 57], Cmaj = [48, 55];
  const bass = [Dm, Dm, Cmaj, Cmaj, Dm, Dm, Cmaj, Dm];
  const out = [];
  bars.forEach((bar, b) => {
    const start = b * 4;
    out.push(...chord(bass[b], start * beat), ...chord(bass[b], (start + 2) * beat));
    let t = start;
    for (const [midi, len] of bar) { out.push([midi, Math.round(t * beat * 100) / 100]); t += len; }
  });
  return out.sort((x, y) => x[1] - y[1]);
}

/** Notes placed in 4/4 bars: [MIDI, bar, beat in bar] with beats in crotchets; time ordered. */
function bars(crotchet, list) {
  return list.map(([midi, bar, beat]) => [midi, Math.round((bar * 4 + beat) * crotchet * 100) / 100])
    .sort((x, y) => x[1] - y[1]);
}

/** One bar of the Example 4 riff: G | G G-G | (rest) G G | A B. */
const riff = bar => [
  [67, bar, 0], [67, bar, 1], [67, bar, 1.5], [67, bar, 1.75],
  [67, bar, 2.25], [67, bar, 2.5], [69, bar, 3], [71, bar, 3.5]
];

/** Example 5: a 16-quaver F♯ minor riff, three times over. The second and third times (bars 3 and 5)
 * open with an F♯ minor chord struck twice in quick succession in place of the first riff note. */
function example5Notes(quaver = 60 / 160 / 2) {
  const Fs = 54, Fs4 = 66, Gs = 56, As = 58, Cs = 61, A = 57;
  const riff = [Fs, Fs, Fs, Fs, Fs, Fs, Fs, Fs, Fs, Fs4, Fs, Cs, Fs, As, Fs, Gs];
  const at = beats => Math.round(beats * quaver * 100) / 100;
  return [0, 1, 2].flatMap(r => riff.flatMap((midi, i) => {
    const start = r * 16 + i;
    if (r > 0 && i === 0) return [...chord([Fs, A, Cs, Fs4], at(start)), ...chord([Fs, A, Cs, Fs4], at(start + 0.5))];
    return [[midi, at(start)]];
  }));
}

/** Melody phrases of [MIDI, length in beats]; each phrase starts 6 beats after the previous one. */
function phrases(beat, list) {
  return list.flatMap((phrase, p) => {
    let t = p * 6;
    return phrase.map(([midi, len]) => { const note = [midi, Math.round(t * beat * 100) / 100]; t += len; return note; });
  });
}

// MIDI: C3=48, G3=55, C4=60, G4=67, C5=72. The keyboard covers C3–C6.
export const tunes = [
  {
    id: 'example-1',
    label: 'Example 1',
    // A simplified keyboard reduction in C minor.
    // Bars 1–5: the motif in octaves, G G G E♭ … F F F D.
    // Bars 6–13: G G G E♭ | A♭ A♭ A♭ G | E♭ E♭ E♭ C, then G G G D | A♭ A♭ A♭ G | F F F D.
    notes: [
      ...[1, 2, 3].flatMap(k => chord([55, 67], k * Q)), ...chord([51, 63], 4 * Q),
      ...[13, 14, 15].flatMap(k => chord([53, 65], k * Q)), ...chord([50, 62], 16 * Q),
      ...cells(22 * Q, [[67, 63, [48, 55]], [68, 67, [53, 60]], [75, 72, [56, 63]]]),
      ...cells(40 * Q, [[67, 62, [55, 59]], [68, 67, [53, 60]], [77, 74, [55, 59]]])
    ]
  },
  {
    id: 'example-2',
    label: 'Example 2',
    // Eight 6-beat phrases at 123 bpm; each phrase starts on a fresh 6-beat line.
    notes: phrases(60 / 123, [
      [[71, 1], [71, 1], [76, 1], [76, 0.5], [76, 0.5], [76, 2]],                       // B B E E E E
      [[71, 1], [71, 1], [74, 1], [74, 0.5], [69, 2]],                                  // B B D D A
      [[74, .5], [74, .5], [74, .5], [74, .5], [72, .5], [72, .5], [72, .5], [71, 2]],  // D D D D C C C B
      [[74, .5], [74, .5], [74, .5], [74, .5], [72, .5], [72, .5], [72, .5], [71, 2]],
      [[69, .5], [71, .5], [67, 1], [64, 1], [64, .5], [67, 2]],                        // A B G E E G
      [[66, .5], [64, .5], [62, 1], [62, .5], [69, 2]],                                 // F♯ E D D A
      [[74, .5], [74, .5], [74, .5], [74, .5], [72, .5], [72, .5], [72, .5], [71, 2]],
      [[74, .5], [74, .5], [74, .5], [74, .5], [72, .5], [72, .5], [72, .5], [71, 2]]
    ])
  },
  {
    id: 'example-3',
    label: 'Example 3',
    // D Dorian melody over a D minor / C bass.
    notes: example3Notes()
  },
  {
    id: 'example-4',
    label: 'Example 4',
    // Piano arrangement in G major, 4/4, four bars: the riff three times, then a
    // C B A B turnaround. 0.6 s per crotchet (100 bpm).
    notes: bars(0.6, [
      ...riff(0), ...riff(1), ...riff(2),
      [72, 3, 0], [71, 3, 1], [69, 3, 2], [71, 3, 3]                 // C B A B
    ])
  },
  {
    id: 'example-5',
    label: 'Example 5',
    // F♯ minor quaver riff, played three times: eight repeated F♯3s, then
    // F♯3 F♯4 F♯3 C♯4 F♯3 A♯3 F♯3 G♯3. Bars 3 and 5 open with a double-struck
    // F♯3 A3 C♯4 F♯4 chord. 160 bpm.
    notes: example5Notes()
  }
];

/** Resolve tune MIDI numbers to keyboard notes; null if any note is off the keyboard. */
export function tuneSchedule(tune, notes) {
  const byMidi = new Map(notes.map(note => [note.midi, note]));
  const schedule = tune.notes.map(([midi, time]) => ({note: byMidi.get(midi), time}));
  return schedule.every(step => step.note) ? schedule : null;
}
