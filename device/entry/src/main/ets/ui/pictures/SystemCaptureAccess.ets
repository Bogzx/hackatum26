import { common } from '@kit.AbilityKit';
import { CaptureGrant, captureGranted, requestCapture } from '../../vision/CapturePermission';
import { CaptureAccess } from './PictureText';

export class SystemCaptureAccess implements CaptureAccess {
  private context: common.UIAbilityContext;

  constructor(context: common.UIAbilityContext) {
    this.context = context;
  }

  granted(): boolean {
    return captureGranted();
  }

  request(): Promise<CaptureGrant> {
    return requestCapture(this.context);
  }
}
