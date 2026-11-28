import { CaptureGrant } from '../../vision/CapturePermission';

// The phone's screen capture permission, which reading text in pictures needs.
export interface CaptureAccess {
  granted(): boolean;
  // Shows the system dialog unless already granted.
  request(): Promise<CaptureGrant>;
}

export type PictureState = 'off' | 'asking' | 'on' | 'denied' | 'failed';

// The state behind the "Read text in pictures" switch. Only the owner's tap asks for the permission, so no dialog
// appears during a task.
@ObservedV2
export class PictureText {
  @Trace state: PictureState = 'off';
  private access: CaptureAccess | undefined = undefined;

  // Called once by the composition, before the screen is shown.
  connect(access: CaptureAccess): void {
    this.access = access;
  }

  // Reads the permission, which the owner can also change in Settings. Never asks.
  refresh(): void {
    const access = this.access;
    if (access === undefined || this.state === 'asking') {
      return;
    }
    try {
      if (access.granted()) {
        this.state = 'on';
      } else if (this.state === 'on') {
        this.state = 'off';
      }
    } catch (e) {
      this.state = 'failed';
    }
  }

  async turnOn(): Promise<void> {
    const access = this.access;
    if (access === undefined || this.state === 'asking' || this.state === 'on') {
      return;
    }
    this.state = 'asking';
    try {
      const grant = await access.request();
      this.state = grant === 'granted' ? 'on' : 'denied';
    } catch (e) {
      this.state = 'failed';
    }
  }
}

export const pictureText: PictureText = new PictureText();
