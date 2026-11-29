// The decisions of the edit, with no file or process access: how long each beat lasts, how each recording is fitted
// into it, and what keeps a render from being final.

const VOICE_TAIL = 0.4;
const OPENING_MAX = 8;

// Applies the storyboard's variant switches: what was filmed, and which features made the freeze.
// A cut keeps only its own beats, in the storyboard's order.
export function resolveBeats(storyboard, overrides = {}, cut = undefined) {
  const switches = { ...storyboard.variants, ...overrides };
  const keep = cut ? storyboard.cuts[cut] : undefined;
  if (cut && !keep) throw new Error(`storyboard: no cut named ${cut}`);
  return storyboard.beats.filter((beat) => !keep || keep.includes(beat.id)).map((beat) => {
    if (!beat.variantOf) return beat;
    const chosen = beat.variant[String(switches[beat.variantOf])];
    if (!chosen) return beat;
    const { describe, ...fields } = chosen;
    const own = fields.slots ?? beat.slots;
    const slots = describe ? own.map((slot, i) => ({ ...slot, describe: describe[i] })) : own;
    return { ...beat, ...fields, slots };
  });
}

// A beat grows to hold its voice take. The intro follows the owner's clip, whose sound carries the line.
export function beatSeconds(beat, voiceSeconds, clips) {
  const own = beat.slots.findIndex((slot) => slot.sound);
  if (own >= 0 && clips[own]?.kind === 'video') return round(clips[own].seconds);
  if (voiceSeconds) return round(Math.max(beat.seconds, voiceSeconds + VOICE_TAIL));
  return beat.seconds;
}

// Fits the kept parts of a recording into the beat: speed up if too long, hold the last frame if too short.
// A kept part may carry its own speed ([from, to, speed]), e.g. 1 to keep a moment in real time; the other parts share
// the time that is left. Every change to the real timing comes back as a label for the screen.
export function fitClip(clip, seconds, edit = {}) {
  if (clip.kind === 'image') return { kind: 'image', labels: [] };
  const parts = edit.cuts ?? [[0, clip.seconds]];
  for (const [from, to, own] of parts) {
    if (!(from >= 0 && to > from && to <= clip.seconds + 0.05)) {
      return { kind: 'invalid', reason: `cut ${from}-${to} is outside the recording (${clip.seconds}s)` };
    }
    if (own !== undefined && !(own >= 1)) return { kind: 'invalid', reason: `cut ${from}-${to}: speed ${own} is below 1` };
  }
  const fixed = parts.filter((p) => p[2] !== undefined).reduce((sum, [from, to, own]) => sum + (to - from) / own, 0);
  const free = parts.filter((p) => p[2] === undefined).reduce((sum, [from, to]) => sum + (to - from), 0);
  const room = seconds - fixed;
  if (free > 0 && room <= 0) return { kind: 'invalid', reason: `the parts with their own speed fill the whole ${seconds}s beat` };
  const shared = free > room + 0.05 ? Math.ceil((free / room) * 10) / 10 : 1;
  const cuts = parts.map(([from, to]) => [from, to]);
  const speeds = parts.map((p) => p[2] ?? shared);
  const speed = Math.max(...speeds);
  const labels = [];
  if (speed > 1) labels.push(speeds.every((s) => s === speed) ? `${speed}x speed` : `up to ${speed}x speed`);
  if (cuts.some(([from], i) => i > 0 && from > cuts[i - 1][1] + 0.05)) labels.push('parts cut');
  return { kind: 'video', cuts, speeds, speed, labels };
}

// What stands between this edit and a final render.
export function finalProblems(beats, { missingFootage, missingVoice, durations, maxSeconds, silent }) {
  const problems = missingFootage.map((file) => ({ kind: 'missing_footage', file }));
  if (!silent) problems.push(...missingVoice.map((beat) => ({ kind: 'missing_voice', beat })));
  // The opening beat, whichever it is, stays short so the video gets to the point.
  if (beats.length && durations[0] > OPENING_MAX + 0.05) problems.push({ kind: 'opening_too_long', seconds: durations[0] });
  const total = round(durations.reduce((a, b) => a + b, 0));
  if (total > maxSeconds + 0.05) problems.push({ kind: 'too_long', seconds: total });
  return problems;
}

// Splits a voice line into on-screen captions of at most 7 words, broken after punctuation where it can be, each
// shown for a share of the spoken time that matches its word count.
export function captionChunks(text, seconds) {
  const words = text.split(/\s+/).filter(Boolean);
  const clauses = [];
  let current = [];
  for (const word of words) {
    current.push(word);
    if (/[.;:!?]$/.test(word) || (/,$/.test(word) && current.length >= 4)) {
      clauses.push(current);
      current = [];
    }
  }
  if (current.length) clauses.push(current);
  // A clause longer than 7 words is cut into even parts, so no caption is left with one or two words.
  const chunks = clauses.flatMap((clause) => {
    const parts = Math.ceil(clause.length / 7);
    const size = Math.ceil(clause.length / parts);
    return Array.from({ length: parts }, (_, i) => clause.slice(i * size, (i + 1) * size)).filter((c) => c.length);
  });
  const per = seconds / words.length;
  let at = 0;
  return chunks.map((chunk) => {
    const from = round(at);
    at += chunk.length * per;
    return { text: chunk.join(' '), from, to: round(at) };
  });
}

export function round(x) {
  return Math.round(x * 1000) / 1000;
}

// Where a moment of a recording (seconds into the take) lands in its beat, given the parts kept and their speeds.
// A moment inside a cut-out stretch lands where the next kept part starts.
export function beatTime(fit, seconds) {
  let at = 0;
  for (const [i, [from, to]] of fit.cuts.entries()) {
    const speed = fit.speeds?.[i] ?? fit.speed;
    if (seconds < from) return at;
    if (seconds <= to) return at + (seconds - from) / speed;
    at += (to - from) / speed;
  }
  return at;
}

// Places each sentence of a voice take at the time the picture plans it (planned: seconds into the beat, one per
// sentence), so the words land with what they name. starts: where each sentence begins in the take (seconds, the
// first 0); seconds: the take's length. A sentence that runs past the next one's planned time pushes it later.
export function placeVoice(planned, starts, seconds) {
  if (starts.length !== planned.length) return { kind: 'invalid', reason: `${starts.length} sentence starts for ${planned.length} sentences` };
  if (starts[0] !== 0 || starts.some((s, i) => i > 0 && !(s > starts[i - 1])) || !(starts.at(-1) < seconds)) {
    return { kind: 'invalid', reason: `sentence starts ${JSON.stringify(starts)} do not rise from 0 within the ${seconds}s take` };
  }
  const parts = [];
  starts.forEach((from, i) => {
    const to = i + 1 < starts.length ? starts[i + 1] : seconds;
    const prev = parts.at(-1);
    parts.push({ from, to, at: round(Math.max(planned[i], prev ? prev.at + prev.to - prev.from : 0)) });
  });
  const last = parts.at(-1);
  return { kind: 'ok', parts, end: round(last.at + last.to - last.from) };
}

// The captions of a voice line placed in parts (placeVoice; one part: the whole line), in seconds into the beat: each
// sentence's captions run over its own part, and the last one stays up until the next sentence starts, so a line
// said just before a pause can still be read.
export function captionTimes(text, parts) {
  const texts = parts.length === 1 ? [text] : text.split(/(?<=[.!?])\s+/);
  return parts.flatMap((part, i) => {
    const chunks = captionChunks(texts[i], part.to - part.from).map((c) => ({ ...c, from: round(part.at + c.from), to: round(part.at + c.to) }));
    if (parts[i + 1]) chunks.at(-1).to = parts[i + 1].at;
    return chunks;
  });
}
