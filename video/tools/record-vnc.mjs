// Records an emulator's screen from its VNC port. Read-only: it joins as a shared client and sends no key or pointer
// events.
//   node tools/record-vnc.mjs <instance> <seconds> <out.mp4>
import { connect } from 'node:net';
import { recordFrames } from './frames.mjs';

const [instance, seconds, out] = process.argv.slice(2);
if (!(Number(instance) >= 1 && Number(seconds) > 0 && out)) {
  console.error('usage: node tools/record-vnc.mjs <instance 1-99> <seconds> <out.mp4>');
  process.exit(2);
}

const socket = connect(5900 + Number(instance), '127.0.0.1');
const chunks = socket[Symbol.asyncIterator]();
let buffered = Buffer.alloc(0);

async function read(length) {
  const parts = [buffered];
  let have = buffered.length;
  while (have < length) {
    const { value, done } = await chunks.next();
    if (done) throw new Error('the VNC server closed the connection');
    parts.push(value);
    have += value.length;
  }
  const all = parts.length === 1 ? parts[0] : Buffer.concat(parts);
  buffered = all.subarray(length);
  return all.subarray(0, length);
}

function message(bytes, fill) {
  const buffer = Buffer.alloc(bytes);
  fill(buffer);
  socket.write(buffer);
}

// Handshake (RFB 3.8, no authentication).
const version = (await read(12)).toString();
if (!version.startsWith('RFB 003.')) throw new Error(`not a VNC server: ${version}`);
socket.write('RFB 003.008\n');
const types = await read((await read(1))[0]);
if (!types.includes(1)) throw new Error('the VNC server asks for a password');
socket.write(Buffer.from([1]));
if ((await read(4)).readUInt32BE() !== 0) throw new Error('the VNC server refused the connection');
socket.write(Buffer.from([1])); // shared: other viewers stay connected
const init = await read(24);
const width = init.readUInt16BE(0);
const height = init.readUInt16BE(2);
await read(init.readUInt32BE(20));

// 32-bit little-endian pixels in B, G, R, unused order; raw rectangles only.
message(20, (b) => {
  b.set([0, 0, 0, 0, 32, 24, 0, 1]);
  b.writeUInt16BE(255, 8);
  b.writeUInt16BE(255, 10);
  b.writeUInt16BE(255, 12);
  b.set([16, 8, 0], 14);
});
message(8, (b) => {
  b[0] = 2;
  b.writeUInt16BE(1, 2);
});
const request = (incremental) =>
  message(10, (b) => {
    b.set([3, incremental]);
    b.writeUInt16BE(width, 6);
    b.writeUInt16BE(height, 8);
  });

const screen = Buffer.alloc(width * height * 4);
let frame;
async function receive() {
  request(0);
  for (;;) {
    const type = (await read(1))[0];
    if (type === 0) {
      const count = (await read(3)).readUInt16BE(1);
      for (let i = 0; i < count; i++) {
        const head = await read(12);
        const [x, y, w, h] = [0, 2, 4, 6].map((at) => head.readUInt16BE(at));
        if (head.readInt32BE(8) !== 0 || x + w > width || y + h > height) {
          throw new Error('the screen changed size or encoding; start the take again');
        }
        const pixels = await read(w * h * 4);
        for (let row = 0; row < h; row++) pixels.copy(screen, ((y + row) * width + x) * 4, row * w * 4, (row + 1) * w * 4);
      }
      frame = Buffer.from(screen);
      request(1);
    } else if (type === 2) {
      continue; // bell
    } else if (type === 3) {
      await read((await read(7)).readUInt32BE(3)); // clipboard
    } else {
      throw new Error(`unexpected VNC message ${type}`);
    }
  }
}

let ended = false;
receive().catch((err) => {
  if (ended) return;
  console.error(`record-vnc: ${err.message}`);
  process.exit(1);
});
// QEMU pads a 360-pixel-wide screen to 368 with a black strip.
const written = await recordFrames({
  filter: width === 368 ? 'crop=360:ih:0:0,' : '',
  input: ['-f', 'rawvideo', '-pixel_format', 'bgr0', '-video_size', `${width}x${height}`, '-framerate', '15'],
  latest: () => frame,
  seconds: Number(seconds),
  out,
});
ended = true;
socket.destroy();
console.log(`${out}: ${width === 368 ? 360 : width}x${height}, ${written.toFixed(1)} s`);
