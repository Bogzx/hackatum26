import { describe, it, expect } from '@ohos/hypium';
import { CaptureAccess, PictureText } from '../../../main/ets/ui/pictures/PictureText';
import { CaptureGrant } from '../../../main/ets/vision/CapturePermission';

// The system's permission: `answer` is what the owner taps in the dialog.
class FakeAccess implements CaptureAccess {
  allowed: boolean = false;
  asked: number = 0;
  answer: CaptureGrant = 'granted';
  broken: boolean = false;

  granted(): boolean {
    return this.allowed;
  }

  request(): Promise<CaptureGrant> {
    this.asked += 1;
    if (this.broken) {
      return Promise.reject(new Error('no dialog'));
    }
    this.allowed = this.answer === 'granted';
    return Promise.resolve(this.answer);
  }
}

function switchOver(access: FakeAccess): PictureText {
  const pictures = new PictureText();
  pictures.connect(access);
  return pictures;
}

export default function pictureTextTest() {
  describe('PictureTextSwitch', () => {
    // A permission dialog nobody asked for would interrupt the owner, or a running task.
    it('asks_for_nothing_until_the_owner_turns_it_on', 0, () => {
      const access = new FakeAccess();
      const pictures = switchOver(access);
      pictures.refresh();
      expect(pictures.state).assertEqual('off');
      expect(access.asked).assertEqual(0);
    });

    it('is_on_after_the_owner_allows_it', 0, async () => {
      const pictures = switchOver(new FakeAccess());
      await pictures.turnOn();
      expect(pictures.state).assertEqual('on');
    });

    // A switch that looks on after "Don't allow" would make the owner believe pictures are covered.
    it('says_it_was_not_allowed_after_a_refusal_even_after_rereading_the_permission', 0, async () => {
      const access = new FakeAccess();
      access.answer = 'denied';
      const pictures = switchOver(access);
      await pictures.turnOn();
      pictures.refresh();
      expect(pictures.state).assertEqual('denied');
    });

    it('is_not_on_when_the_permission_cannot_be_asked_for', 0, async () => {
      const access = new FakeAccess();
      access.broken = true;
      const pictures = switchOver(access);
      await pictures.turnOn();
      expect(pictures.state).assertEqual('failed');
    });

    // The owner can grant or revoke in Settings; the switch must show what is true now.
    it('follows_a_change_made_in_settings', 0, () => {
      const access = new FakeAccess();
      const pictures = switchOver(access);
      access.allowed = true;
      pictures.refresh();
      expect(pictures.state).assertEqual('on');
      access.allowed = false;
      pictures.refresh();
      expect(pictures.state).assertEqual('off');
    });
  });
}
