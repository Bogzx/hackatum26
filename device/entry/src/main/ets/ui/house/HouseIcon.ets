import { common } from '@kit.AbilityKit';
import { image } from '@kit.ImageKit';
import { hilog } from '@kit.PerformanceAnalysisKit';

const DOMAIN = 0xB1F0;
const TAG = 'BFUI';

// The House Rules icon as a notification's picture (a notification with none leaves an empty slot at its left). Read
// once from the app's resources; undefined if it cannot be read, and then the notification goes without.
export class HouseIcon {
  private context: common.Context | undefined = undefined;
  private icon: Promise<image.PixelMap | undefined> | undefined = undefined;

  connect(context: common.Context): void {
    this.context = context;
  }

  get(): Promise<image.PixelMap | undefined> {
    if (this.icon === undefined) {
      this.icon = this.read();
    }
    return this.icon;
  }

  private async read(): Promise<image.PixelMap | undefined> {
    const context = this.context;
    if (context === undefined) {
      return undefined;
    }
    try {
      const bytes: Uint8Array = await context.resourceManager.getMediaContent($r('app.media.startIcon').id);
      const source = image.createImageSource(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
      return await source.createPixelMap();
    } catch (e) {
      hilog.error(DOMAIN, TAG, 'the House Rules icon could not be read');
      this.icon = undefined;
      return undefined;
    }
  }
}

export const houseIcon: HouseIcon = new HouseIcon();
