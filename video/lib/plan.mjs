// The decisions of the edit, with no file or process access: how long each beat lasts, how each recording is fitted
// into it, and what keeps a render from being final.

const VOICE_TAIL = 0.4;
const INTRO_MAX = 8;

// Applies the storyboard's variant switches: what was filmed, and which features made the freeze.
export function resolveBeats(storyboard, overrides = {}) {
  const switches = { ...storyboard.variants, ...overrides };
  return storyboard.beats.map((beat) => {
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
// Every change to the real timing comes back as a label for the screen.
export function fitClip(clip, seconds, edit = {}) {
  if (clip.kind === 'image') return { kind: 'image', labels: [] };
  const cuts = edit.cuts ?? [[0, clip.seconds]];
  for (const [from, to] of cuts) {
    if (!(from >= 0 && to > from && to <= clip.seconds + 0.05)) {
      return { kind: 'invalid', reason: `cut ${from}-${to} is outside the recording (${clip.seconds}s)` };
    }
  }
  const kept = cuts.reduce((sum, [from, to]) => sum + (to - from), 0);
  const speed = kept > seconds + 0.05 ? Math.ceil((kept / seconds) * 10) / 10 : 1;
  const labels = [];
  if (speed > 1) labels.push(`${speed}x speed`);
  if (cuts.length > 1) labels.push('waiting time cut');
  return { kind: 'video', cuts, speed, labels };
}

// What stands between this edit and a final render.
export function finalProblems(beats, { missingFootage, missingVoice, durations, maxSeconds, silent }) {
  const problems = missingFootage.map((file) => ({ kind: 'missing_footage', file }));
  if (!silent) problems.push(...missingVoice.map((beat) => ({ kind: 'missing_voice', beat })));
  const intro = beats.findIndex((beat) => beat.id === 'intro');
  if (intro >= 0 && durations[intro] > INTRO_MAX + 0.05) {
    problems.push({ kind: 'intro_too_long', seconds: durations[intro] });
  }
  const total = round(durations.reduce((a, b) => a + b, 0));
  if (total > maxSeconds + 0.05) problems.push({ kind: 'too_long', seconds: total });
  return problems;
}

export function round(x) {
  return Math.round(x * 1000) / 1000;
}
