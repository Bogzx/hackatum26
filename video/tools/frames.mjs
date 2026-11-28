// Writes the latest picture to an MP4 at a fixed rate, so the file plays in real time however often the screen changes.
import { spawn } from 'node:child_process';
import { once } from 'node:events';

export const FPS = 15;

// input: ffmpeg arguments describing the frames on stdin. latest: returns the current frame, or undefined before the
// first one. Resolves after `seconds` of video are written.
export async function recordFrames({ input, latest, seconds, out, filter = '' }) {
  const ffmpeg = spawn(
    'ffmpeg',
    ['-v', 'error', '-y', ...input, '-i', '-', '-vf', `${filter}scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p`, '-r', `${FPS}`,
      '-c:v', 'libx264', '-crf', '18', '-movflags', '+faststart', out],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const closed = once(ffmpeg, 'close');
  while (!latest()) await sleep(50);
  const total = Math.round(seconds * FPS);
  const start = Date.now();
  let written = 0;
  let stop = false;
  // Ctrl+C ends the take early and still leaves a playable file.
  process.once('SIGINT', () => (stop = true));
  while (written < total && !stop) {
    const due = Math.min(total, Math.floor(((Date.now() - start) * FPS) / 1000) + 1);
    for (; written < due; written++) {
      if (!ffmpeg.stdin.write(latest())) await Promise.race([once(ffmpeg.stdin, 'drain'), closed]);
    }
    if (ffmpeg.exitCode !== null) break;
    await sleep(1000 / FPS / 2);
  }
  ffmpeg.stdin.end();
  const [code] = await closed;
  if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
  return written / FPS;
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
