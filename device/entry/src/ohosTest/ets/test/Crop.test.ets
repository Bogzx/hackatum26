import { describe, it, expect } from '@ohos/hypium';
import { cropRegion, CropRegion } from '../../../main/ets/vision/Crop';

const SCREEN = [0, 0, 360, 720];

function region(r: Object): string {
  const c = r as CropRegion;
  return `${c.kind} ${c.x},${c.y} ${c.width}x${c.height}`;
}

export default function cropTest() {
  describe('Crop', () => {
    // OCR must read the picture itself, not its neighbours: the crop is the node's rectangle in capture pixels.
    it('an_image_node_is_cropped_to_its_bounds', 0, () => {
      expect(region(cropRegion([20, 100, 340, 300], SCREEN, 360, 720))).assertEqual('ok 20,100 320x200');
    })

    // A capture at twice the tree's resolution (a 720x1440 display) still crops the same picture.
    it('the_crop_follows_a_capture_larger_than_the_tree_coordinates', 0, () => {
      expect(region(cropRegion([20, 100, 340, 300], SCREEN, 720, 1440))).assertEqual('ok 40,200 640x400');
    })

    // A photo scrolled half off the screen is read for the part that is visible, without a crop error.
    it('a_node_partly_off_the_screen_is_clamped_to_the_capture', 0, () => {
      expect(region(cropRegion([-40, 650, 200, 900], SCREEN, 360, 720))).assertEqual('ok 0,650 200x70');
    })

    // A node with no pixels (off the screen, no area, no bounds) is reported, never cropped to an empty bitmap.
    it('a_node_with_no_visible_pixels_is_empty', 0, () => {
      expect(cropRegion([0, 800, 360, 900], SCREEN, 360, 720).kind).assertEqual('empty');
      expect(cropRegion([10, 10, 10, 50], SCREEN, 360, 720).kind).assertEqual('empty');
      expect(cropRegion([], SCREEN, 360, 720).kind).assertEqual('empty');
    })
  })
}
