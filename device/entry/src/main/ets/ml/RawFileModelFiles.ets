import { resourceManager } from '@kit.LocalizationKit';
import { ModelFileResult, ModelFiles } from './PiiModel';

// Reads model files from a folder of the HAP's resources/rawfile (put there by scripts/fetch-model.sh).
export class RawFileModelFiles implements ModelFiles {
  private res: resourceManager.ResourceManager;
  private dir: string;

  constructor(res: resourceManager.ResourceManager, dir: string) {
    this.res = res;
    this.dir = dir;
  }

  async read(name: string): Promise<ModelFileResult> {
    const path = `${this.dir}/${name}`;
    try {
      const u8 = await this.res.getRawFileContent(path);
      const bytes = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;
      return { kind: 'ok', bytes: bytes };
    } catch (e) {
      return { kind: 'missing', message: `no rawfile ${path}` };
    }
  }
}
