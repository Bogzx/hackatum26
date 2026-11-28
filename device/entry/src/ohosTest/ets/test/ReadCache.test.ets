import { describe, it, expect } from '@ohos/hypium';
import { image } from '@kit.ImageKit';
import { CachedRead, pixelKey, ReadCache } from '../../../main/ets/vision/ReadCache';
import { readRgba } from '../../../main/ets/vision/Rgba';
import { LINES, picture } from './TextDetector.test';

// The invoice picture with one pixel changed.
function touched(): image.PixelMap {
  const canvas = new OffscreenCanvas(320, 240);
  const g = canvas.getContext('2d');
  g.drawImage(picture(LINES), 0, 0);
  g.fillStyle = '#000000';
  g.fillRect(300, 10, 1, 1);
  return g.getPixelMap(0, 0, 320, 240);
}

function entry(text: string): CachedRead {
  return new CachedRead([], [text]);
}

export default function readCacheTest() {
  describe('ReadCache', () => {
    // The same photo on the next step is not read again, but a photo that changed in a single pixel is: a stale
    // read would put the old text on the screen.
    it('the same pixels give the same key and one changed pixel another', 0, async () => {
      const a = pixelKey(await readRgba(picture(LINES)));
      const b = pixelKey(await readRgba(picture(LINES)));
      const c = pixelKey(await readRgba(touched()));
      expect(a).assertEqual(b);
      expect(a === c).assertFalse();
    })

    // The cache holds a bounded number of photos: the least recently used one goes first.
    it('keeps the eight most recently used reads', 0, () => {
      const cache = new ReadCache();
      for (let i = 0; i < 8; i++) {
        cache.put(`k${i}`, entry(`t${i}`));
      }
      expect(cache.get('k0') !== undefined).assertTrue(); // k0 is now the most recent
      cache.put('k8', entry('t8'));
      expect(cache.get('k1') === undefined).assertTrue();
      expect(cache.get('k0') !== undefined && cache.get('k8') !== undefined).assertTrue();
    })
  })
}
