// Live strain timeseries and log-frequency spectrogram of an audio node, drawn on two canvases.
// Used by the kiosk's stand screen and by the website below the mass histogram.
// Audio worklets record a min/max envelope and FFT columns off the main thread, indexed by sample
// frame, so the strips stay correct however irregularly the page redraws.

const BLOCK = 256;           // samples per timeseries envelope point (about 6 ms)
const F_LOW = 20, F_HIGH = 2000;
const FFT_SIZE = 8192;       // spectrogram window
const HOP = 1024;            // samples between spectrogram columns (about 21 ms)
const SPEC_ROWS = 192;       // log-frequency rows per spectrogram column
const SPEC_SLOTS = 512;      // > 4.5 s of columns at 48 kHz
const ENVELOPE_SLOTS = 2048; // > 4.5 s of envelope blocks at 48 kHz
const TOP_DB = -30, RANGE_DB = 70;

const worklet = `registerProcessor('gw-envelope', class extends AudioWorkletProcessor {
  constructor() { super(); this.lo = 0; this.hi = 0; this.n = 0; }
  process([input]) {
    const data = input[0] || new Float32Array(128);
    for (const v of data) { if (v < this.lo) this.lo = v; if (v > this.hi) this.hi = v; }
    this.n += data.length;
    if (this.n >= ${BLOCK}) { this.port.postMessage([currentFrame, this.lo, this.hi]); this.lo = this.hi = 0; this.n = 0; }
    return true;
  }
});
// Spectrum recorder: Blackman-windowed FFT every HOP samples, sampled onto log-frequency rows in dB
// (20 log10 |X| / N). Rows run from F_HIGH at the top to F_LOW at the bottom. The FFT is skipped
// while the whole window is silent, since that column would draw as empty anyway.
registerProcessor('gw-spectrum', class extends AudioWorkletProcessor {
  constructor() {
    super();
    const N = ${FFT_SIZE};
    this.ring = new Float32Array(N); this.pos = 0; this.since = 0; this.quiet = N;
    this.re = new Float64Array(N); this.im = new Float64Array(N);
    this.win = Float64Array.from({length: N}, (_, i) => 0.42 - 0.5 * Math.cos(2 * Math.PI * i / N) + 0.08 * Math.cos(4 * Math.PI * i / N));
    this.bins = Int32Array.from({length: ${SPEC_ROWS}}, (_, y) =>
      Math.min(N / 2 - 1, Math.round(${F_LOW} * (${F_HIGH} / ${F_LOW}) ** (1 - y / ${SPEC_ROWS}) / (sampleRate / N))));
  }
  fft() {
    const re = this.re, im = this.im, n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
      if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
    }
    for (let len = 2; len <= n; len <<= 1) {
      const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (let i = 0; i < n; i += len) {
        let cr = 1, ci = 0;
        for (let k = 0; k < len / 2; k++) {
          const a = i + k, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
          re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
          const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
        }
      }
    }
  }
  process([input]) {
    const data = input[0] || new Float32Array(128), N = this.ring.length;
    for (const v of data) { this.ring[this.pos] = v; this.pos = (this.pos + 1) % N; this.quiet = v === 0 ? this.quiet + 1 : 0; }
    this.since += data.length;
    if (this.since < ${HOP}) return true;
    this.since = 0;
    if (this.quiet >= N) return true;
    for (let i = 0; i < N; i++) { this.re[i] = this.ring[(this.pos + i) % N] * this.win[i]; this.im[i] = 0; }
    this.fft();
    const column = new Float32Array(${SPEC_ROWS});
    for (let y = 0; y < column.length; y++) {
      const k = this.bins[y];
      column[y] = 20 * Math.log10(Math.hypot(this.re[k], this.im[k]) / N + 1e-12);
    }
    this.port.postMessage([currentFrame + data.length, column], [column.buffer]);
    return true;
  }
});`;

const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function colourMap(t) {
  // Panel → purple → blue → bright blue → white, from the theme colours.
  const stops = [css('--panel'), css('--brand-purple'), css('--accent'), css('--signal'), '#ffffff'].map(hex =>
    [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));
  const x = Math.max(0, Math.min(0.9999, t)) * (stops.length - 1), i = Math.floor(x), f = x - i;
  return stops[i].map((v, k) => Math.round(v + (stops[i + 1][k] - v) * f));
}

function fit(canvas) {
  // Match the backing store to the displayed size; returns true when it changed (which clears it).
  const {width, height} = canvas.getBoundingClientRect();
  const ratio = devicePixelRatio || 1;
  if (canvas.width === Math.round(width * ratio) && canvas.height === Math.round(height * ratio)) return false;
  canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
  return true;
}

/** Record `input` (an AudioNode in `context`) and return {draw(now)}; call draw from
 * requestAnimationFrame. It returns true when it redrew the strips. */
export async function createLiveScope(context, input, wave, spec, windowSeconds = 4.5) {
  await context.audioWorklet.addModule(URL.createObjectURL(new Blob([worklet], {type: 'text/javascript'})));
  const envelopeBlock = new Float64Array(ENVELOPE_SLOTS).fill(-1), envelopeLo = new Float32Array(ENVELOPE_SLOTS), envelopeHi = new Float32Array(ENVELOPE_SLOTS);
  const specHop = new Float64Array(SPEC_SLOTS).fill(-1), specColumns = new Float32Array(SPEC_SLOTS * SPEC_ROWS);
  let lastSound = -Infinity;   // context time of the newest non-silent envelope block
  const envelope = new AudioWorkletNode(context, 'gw-envelope');
  envelope.port.onmessage = ({data: [frameIndex, lo, hi]}) => {
    const block = Math.floor(frameIndex / BLOCK), slot = block % ENVELOPE_SLOTS;
    envelopeBlock[slot] = block; envelopeLo[slot] = lo; envelopeHi[slot] = hi;
    if (lo || hi) lastSound = frameIndex / context.sampleRate;
  };
  const spectrum = new AudioWorkletNode(context, 'gw-spectrum');
  spectrum.port.onmessage = ({data: [frameIndex, column]}) => {
    const hop = Math.floor(frameIndex / HOP), slot = hop % SPEC_SLOTS;
    specHop[slot] = hop; specColumns.set(column, slot * SPEC_ROWS);
  };
  input.connect(envelope); input.connect(spectrum);

  const wctx = wave.getContext('2d'), sctx = spec.getContext('2d');
  const specImage = document.createElement('canvas'), specImageCtx = specImage.getContext('2d');
  let palette = null, lastFrame = null, carry = 0, idleDrawn = false;

  function drawTimeseries() {
    // Redraw the whole strip from the recorded envelope; newest audio at the right edge.
    const rate = context.sampleRate, newest = Math.floor(context.currentTime * rate / BLOCK);
    const span = Math.round(windowSeconds * rate / BLOCK);
    let peak = 0.02;   // auto-scale to the loudest block on screen
    for (let b = newest - span; b <= newest; b++) {
      const slot = ((b % ENVELOPE_SLOTS) + ENVELOPE_SLOTS) % ENVELOPE_SLOTS;
      if (envelopeBlock[slot] === b) peak = Math.max(peak, -envelopeLo[slot], envelopeHi[slot]);
    }
    const mid = wave.height / 2, scale = wave.height * 0.45 / peak;
    wctx.clearRect(0, 0, wave.width, wave.height);
    wctx.fillStyle = css('--signal');
    for (let x = 0; x < wave.width; x++) {
      const first = newest - span + Math.floor(x * span / wave.width), last = newest - span + Math.floor((x + 1) * span / wave.width);
      let lo = 0, hi = 0;
      for (let b = first; b <= Math.max(first, last - 1); b++) {
        const slot = ((b % ENVELOPE_SLOTS) + ENVELOPE_SLOTS) % ENVELOPE_SLOTS;
        if (envelopeBlock[slot] === b) { lo = Math.min(lo, envelopeLo[slot]); hi = Math.max(hi, envelopeHi[slot]); }
      }
      wctx.fillRect(x, mid - hi * scale, 1, Math.max(1, (hi - lo) * scale));
    }
  }

  function drawSpectrogram() {
    // Redraw the whole spectrogram from the recorded columns, newest at the right edge.
    const newest = Math.floor(context.currentTime * context.sampleRate / HOP);
    const span = Math.round(windowSeconds * context.sampleRate / HOP);
    if (specImage.width !== span) { specImage.width = span; specImage.height = SPEC_ROWS; }
    const image = specImageCtx.createImageData(span, SPEC_ROWS);
    const floor = TOP_DB - RANGE_DB;
    for (let x = 0; x < span; x++) {
      const hop = newest - span + 1 + x, slot = ((hop % SPEC_SLOTS) + SPEC_SLOTS) % SPEC_SLOTS, have = specHop[slot] === hop;
      for (let y = 0; y < SPEC_ROWS; y++) {
        const db = have ? specColumns[slot * SPEC_ROWS + y] : -Infinity;
        const [r, g, b] = palette[Math.max(0, Math.min(255, Math.round((db - floor) / RANGE_DB * 255)))];
        image.data.set([r, g, b, 255], (y * span + x) * 4);
      }
    }
    specImageCtx.putImageData(image, 0, 0);
    sctx.imageSmoothingEnabled = true;
    sctx.drawImage(specImage, 0, 0, spec.width, spec.height);
  }

  function draw(now) {
    if (fit(wave) | fit(spec)) idleDrawn = false;
    if (!wave.width || !wave.height || !spec.width || !spec.height) return false;   // hidden or not laid out
    palette ??= Array.from({length: 256}, (_, i) => colourMap(i / 255));
    const dt = lastFrame === null ? 0 : Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    carry += dt * wave.width / windowSeconds;
    const shift = Math.floor(carry); carry -= shift;
    // Once the last sound has scrolled off, draw one empty frame and then stop redrawing.
    const idle = context.currentTime - lastSound > windowSeconds + 0.2;
    if (idle && idleDrawn) return false;
    if (!shift && !idle) return false;
    idleDrawn = idle;
    drawTimeseries(); drawSpectrogram();
    return true;
  }
  return {draw};
}
