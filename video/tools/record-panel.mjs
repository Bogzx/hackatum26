// Records the gateway panel in a 1440x900 headless browser. It only loads the page, unless steps say otherwise.
//   node tools/record-panel.mjs <url> <seconds> <out.mp4> [--click <sec> <text>] [--scroll <sec> <text>]
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { recordFrames, sleep } from './frames.mjs';

const usage =
  'usage: node tools/record-panel.mjs <url> <seconds> <out.mp4> [--click <sec> <text>] [--scroll <sec> <text>]';
// Text on the page, or a CSS selector written as css:<selector> (the step dots have no text of their own).
const locate = (page, text) => page.locator(text.startsWith('css:') ? text.slice(4) : `::-p-text(${text})`);
const [url, seconds, out, ...rest] = process.argv.slice(2);
const steps = [];
for (let i = 0; i < rest.length; i += 3) {
  const [kind, at, text] = rest.slice(i, i + 3);
  if (!['--click', '--scroll'].includes(kind) || !(Number(at) >= 0) || !text) fail(usage);
  steps.push({ kind, at: Number(at), text });
}
if (!url || !(Number(seconds) > 0) || !out) fail(usage);

// The headless Chrome that render.sh downloaded.
const cache = process.env.HYPERFRAMES_CACHE_DIR ?? `${homedir()}/.local/share/hackatum26-video/hf`;
const executablePath = execFileSync(
  fileURLToPath(new URL('../node_modules/.bin/hyperframes', import.meta.url)),
  ['browser', 'path'],
  { encoding: 'utf8', env: { ...process.env, HYPERFRAMES_CACHE_DIR: cache, HYPERFRAMES_NO_TELEMETRY: '1' } },
).trim();

const browser = await puppeteer.launch({ executablePath, headless: 'shell', handleSIGINT: false }); // Ctrl+C ends the take
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  const response = await page.goto(url, { waitUntil: 'load' });
  if (!response?.ok()) fail(`${url} answered ${response?.status()}`);
  await sleep(1500); // let the panel load the latest session

  let frame;
  let done = false;
  const capture = (async () => {
    while (!done) frame = await page.screenshot({ type: 'jpeg', quality: 92, optimizeForSpeed: true });
  })();
  const acting = (async () => {
    let at = 0;
    for (const step of steps.sort((a, b) => a.at - b.at)) {
      await sleep((step.at - at) * 1000);
      at = step.at;
      if (step.kind === '--click') await locate(page, step.text).click();
      else {
        const found = await locate(page, step.text).waitHandle();
        await found.evaluate((e) => e.scrollIntoView({ behavior: 'smooth', block: 'center' }));
      }
    }
  })();
  // A step that fails must fail the take, not leave a video of the wrong screen.
  acting.catch((err) => fail(`step failed: ${err.message}`));
  const written = await recordFrames({
    input: ['-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '15'],
    latest: () => frame,
    seconds: Number(seconds),
    out,
  });
  done = true;
  await capture;
  console.log(`${out}: 1440x900, ${written.toFixed(1)} s`);
} finally {
  await browser.close();
}

function fail(message) {
  console.error(`record-panel: ${message}`);
  process.exit(1);
}
