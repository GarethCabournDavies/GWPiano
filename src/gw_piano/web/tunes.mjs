/** Public-domain example tunes. Each note is [MIDI number, start time in seconds]. */
// Example 1 quaver length in seconds: 2/4 at crotchet = 160.
const Q = 60 / 160 / 2;

/** Play every MIDI note in a chord at the same time. */
const chord = (midis, time) => midis.map(midi => [midi, Math.round(time * 100) / 100]);

/** Example 3: [MIDI, length in beats] melody with a two-note bass on beats 1 and 3. */
function example3Notes(beat = 0.22) {
  const A = 69, B = 71, C5 = 72, D5 = 74, D = 62, E = 64, F = 65, G = 67, C = 60;
  const run = n => [[n, 1], [n, 0.5], [n, 0.5], [n, 1], [n, 0.5], [n, 0.5]];
  const bars = [
    run(A), [[A, 1], [D, 1], [F, 1], [A, 1]],        // phrase 1
    run(G), [[G, 1], [C, 1], [E, 1], [G, 1]],        // phrase 1, a tone lower
    run(A), [[A, 1], [B, 1], [C5, 1], [D5, 1]],      // phrase 1, rising ending
    [[C5, 1], [A, 1], [G, 1], [E, 1]], [[D, 2], [D, 2]], // closing phrase
    [[A, 2], [A, 2]], [[A, 1], [D, 1], [F, 1], [A, 1]],  // chorus: two held notes, then the phrase 1 ending
    [[G, 2], [G, 2]], [[G, 1], [C, 1], [E, 1], [G, 1]],  // the same, a tone lower
    [[A, 2], [A, 2]], [[A, 1], [B, 1], [C5, 1], [D5, 1]], // rising ending
    [[C5, 1], [A, 1], [G, 1], [E, 1]], [[D, 2], [D, 2]]  // closing phrase
  ];
  const Dm = [50, 57], Cmaj = [48, 55];
  const verse = [Dm, Dm, Cmaj, Cmaj, Dm, Dm, Cmaj, Dm];
  const bass = [...verse, ...verse];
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

/** One bar of the Example 4 left hand: two quavers of `root`, then `third` on beat 2½ and `last` on beat 3½. */
const bass = (bar, root, third, last) => [[root, bar, 0], [root, bar, 0.5], [third, bar, 2.5], [last, bar, 3.5]];

/** Example 5: a 16-quaver F♯ minor riff, four times over. The second, third and fourth times (bars 3, 5 and 7)
 * open with an F♯ minor chord struck on each of the first two quavers, in place of those riff notes. */
function example5Notes(quaver = 60 / 160 / 2) {
  const Fs = 54, Fs4 = 66, Gs = 56, As = 58, Cs = 61, A = 57;
  const riff = [Fs, Fs, Fs, Fs, Fs, Fs, Fs, Fs, Fs, Fs4, Fs, Cs, Fs, As, Fs, Gs];
  const at = beats => Math.round(beats * quaver * 100) / 100;
  return [0, 1, 2, 3].flatMap(r => riff.flatMap((midi, i) => {
    const start = r * 16 + i;
    if (r > 0 && i === 0) return [...chord([Fs, A, Cs, Fs4], at(start)), ...chord([Fs, A, Cs, Fs4], at(start + 1))];
    if (r > 0 && i === 1) return [];
    return [[midi, at(start)]];
  }));
}

/** A melody of [MIDI, length in beats], each note starting when the previous one ends. */
function melody(beat, list) {
  let t = 0;
  return list.map(([midi, len]) => { const note = [midi, Math.round(t * beat * 100) / 100]; t += len; return note; });
}

/** Example 2 quaver length in beats, and its repeated D D D D C C B phrase, with a short gap before the B. */
const T = 1 / 3;
const DCB = [[74, T], [74, T], [74, T], [74, T], [72, T], [72, 1.5 * T], [71, 4.5 * T]];

// MIDI: C3=48, G3=55, C4=60, G4=67, C5=72. The keyboard covers C3–C6.
export const tunes = [
  {
    id: 'example-1',
    label: 'Example 1',
    // BBC Ten Pieces intermediate piano arrangement (Andrew J Smith), bars 1–26, transposed
    // down a tone to C minor. Times are in quavers from the start of bar 1 (4 quavers a bar);
    // the bass of bars 23–26 is raised an octave to stay on the keyboard, the two
    // held notes last 6 quavers instead of 2 bars plus a silent bar, and bars 11 and 15 repeat E♭ and F three times like the motif.
    notes: [
      [1, [55, 67]], [2, [55, 67]], [3, [55, 67]], [4, [51, 63]],            // G G G E♭
      [11, [53, 65]], [12, [53, 65]], [13, [53, 65]], [14, [50, 62]],        // F F F D
      [19, [67]], [20, [67]], [21, [67]],                                    // bars 9–12
      [22, [60, 63]], [23, [68]], [24, [68]], [25, [68]], [26, [67]],
      [27, [75]], [28, [75]], [29, [75]], [30, [72]],
      [35, [67]], [36, [67]], [37, [67]],                                    // bars 13–16
      [38, [59, 62]], [39, [68]], [40, [68]], [41, [68]], [42, [67]],
      [43, [77]], [44, [77]], [45, [77]], [46, [74]],
      [51, [79]], [52, [79]], [53, [77]],                                    // bars 17–21
      [54, [60, 75]], [58, [59, 74]], [59, [79]], [60, [79]], [61, [77]],
      [62, [60, 75]], [66, [59, 74]], [67, [79]], [68, [79]], [69, [77]],
      [70, [48, 75]], [74, [56, 66, 72]], [78, [55, 67, 71, 74]]             // bars 22–26: closing chords
    ].flatMap(([q, midis]) => chord(midis, q * Q))
  },
  {
    id: 'example-2',
    label: 'Example 2',
    // 12/8 at 123 dotted crotchets per minute. Lengths are in beats (1/3 = one quaver);
    // eight bars, each note following straight on from the last. Bars 1 and 5 end two and one
    // quavers early, since a held note would only leave silence after its short sample.
    notes: melody(60 / 123, [
      [71, T], [71, 2 * T], [76, T], [76, 2 * T], [76, 2 * T], [76, 2 * T],      // bar 1: B B E, then three Es a crotchet apart, the last cut to the sample length
      [71, T], [71, 2 * T], [74, T], [74, 2 * T], [69, 5 * T], [74, T],          // bar 2: B B D D A, D pickup
      ...DCB, [74, T],                                                         // bar 3, D pickup
      ...DCB, [69, T],                                                         // bar 4, A pickup
      [71, 2 * T], [67, T], [76, 2 * T], [76, 2 * T], [76, 2 * T], [79, 2 * T],  // bar 5: B G, three Es a crotchet apart, G cut to the sample length
      [78, T], [74, 2 * T], [74, T], [74, 2 * T], [69, 5 * T], [74, T],          // bar 6: F♯ D D D A, D pickup
      ...DCB, [74, T],                                                         // bar 7, D pickup
      [74, T], [74, T], [74, T], [74, T], [72, T], [72, 1.5 * T], [71, 5.5 * T]   // bar 8: D D D D C C B, a short gap in "gol-den"
    ])
  },
  {
    id: 'example-3',
    label: 'Example 3',
    // D Dorian verse, then the chorus, over a D minor / C bass.
    notes: example3Notes()
  },
  {
    id: 'example-4',
    label: 'Example 4',
    // Piano arrangement in G major, 4/4 at 130 bpm. Bars 1–4: the riff three times and a C B A B
    // turnaround, right hand only. Bars 5–8: the riff over G, G and C, then a riff ending C C B A B,
    // with the left hand an octave higher than written so it stays on the keyboard.
    notes: bars(60 / 130, [
      ...riff(0), ...riff(1), ...riff(2),
      [72, 3, 0], [71, 3, 1], [69, 3, 2], [71, 3, 3],                 // C B A B
      ...riff(4), ...bass(4, 55, 60, 59),                             // G: G G … C B
      ...riff(5), ...bass(5, 55, 60, 59),
      ...riff(6), ...bass(6, 60, 65, 64),                             // C: C C … F E
      [67, 7, 0], [67, 7, 1], [67, 7, 1.5], [72, 7, 1.75],            // G G-G-C (rest) C B A B
      [72, 7, 2.25], [71, 7, 2.5], [69, 7, 3], [71, 7, 3.5], ...bass(7, 60, 60, 60)
    ])
  },
  {
    id: 'example-5',
    label: 'Example 5',
    // F♯ minor quaver riff, played four times: eight repeated F♯3s, then
    // F♯3 F♯4 F♯3 C♯4 F♯3 A♯3 F♯3 G♯3. Bars 3, 5 and 7 open with a double-struck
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
