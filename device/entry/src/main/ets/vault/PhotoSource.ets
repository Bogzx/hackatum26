import { common } from '@kit.AbilityKit';
import { fileIo, picker } from '@kit.CoreFileKit';
import { image } from '@kit.ImageKit';
import { hilog } from '@kit.PerformanceAnalysisKit';
import { DetectorFailed, ImageTextResult } from 'blindfold_core';
import { PhotoText } from './PhotoText';
import { PhotoProgress } from './ScanBoxes';

export interface PhotoPicked {
  kind: 'ok';
  uri: string;
}

export interface PhotoPickCancelled {
  kind: 'cancelled';
}

export interface PhotoPickFailed {
  kind: 'failed';
  message: string;
}

export type PhotoPick = PhotoPicked | PhotoPickCancelled | PhotoPickFailed;

// Where "Add from photo" gets a photo and its text lines.
export interface PhotoSource {
  pick(): Promise<PhotoPick>;
  read(uri: string, progress?: PhotoProgress): Promise<ImageTextResult>;
}

// The system file picker (no storage permission: the owner picks one image file and the app gets read access to
// only that file) and the phone's own OCR. The file is read directly; nothing on the screen is captured. Not the
// Photos picker: on the Oniro emulator its grantPermissionForUris fails (error 201 in com.ohos.photos), so the URI
// it returns cannot be opened (13900001).
export class PickedPhotoSource implements PhotoSource {
  private ctx: common.Context;

  constructor(ctx: common.Context) {
    this.ctx = ctx;
  }

  async pick(): Promise<PhotoPick> {
    try {
      const opts = new picker.DocumentSelectOptions();
      opts.maxSelectNumber = 1;
      opts.fileSuffixFilters = ['.png', '.jpg', '.jpeg'];
      const got = await new picker.DocumentViewPicker(this.ctx).select(opts);
      if (got.length === 0) {
        const c: PhotoPickCancelled = { kind: 'cancelled' };
        return c;
      }
      const r: PhotoPicked = { kind: 'ok', uri: got[0] };
      return r;
    } catch (e) {
      const f: PhotoPickFailed = { kind: 'failed', message: 'picker: ' + JSON.stringify(e) };
      hilog.warn(0xB1F0, 'BFPHOTO', '%{public}s', f.message);
      return f;
    }
  }

  async read(uri: string, progress?: PhotoProgress): Promise<ImageTextResult> {
    let file: fileIo.File | undefined = undefined;
    let source: image.ImageSource | undefined = undefined;
    try {
      file = fileIo.openSync(uri, fileIo.OpenMode.READ_ONLY);
      source = image.createImageSource(file.fd);
      // A reader per photo: its two models (~150 MB) are not kept in the app between imports.
      const r = await new PhotoText(this.ctx).read(source, progress);
      if (r.kind !== 'ok') {
        hilog.warn(0xB1F0, 'BFPHOTO', 'read %{public}s: %{public}s', r.kind, JSON.stringify(r));
      }
      return r;
    } catch (e) {
      const f: DetectorFailed = { kind: 'failed', message: 'open: ' + JSON.stringify(e) };
      hilog.warn(0xB1F0, 'BFPHOTO', '%{public}s', f.message);
      return f;
    } finally {
      if (source !== undefined) {
        await source.release();
      }
      if (file !== undefined) {
        fileIo.closeSync(file);
      }
    }
  }
}
