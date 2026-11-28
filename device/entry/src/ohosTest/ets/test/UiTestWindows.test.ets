import { describe, beforeAll, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry, Driver, ON } from '@kit.TestKit';
import { common } from '@kit.AbilityKit';
import { ImageTextResult } from 'blindfold_core';
import { OcrImageText } from '../../../main/ets/vision/OcrImageText';
import { UiTestWindows } from '../uitest/UiTestWindows';

// The UiTest runner (the Mate) reads pictures through the same OcrImageText as the extension. Stock Contacts'
// new-contact form on the emulator (360x720) with the soft keyboard up: the contact list's picture behind the form,
// at [120,407,240,527], lies under the keyboard, whose window starts at y 411.
const CONTACTS = 'com.ohos.contacts';
const UNDER_KEYBOARD: number[] = [120, 407, 240, 527];

function sleep(ms: number): Promise<void> {
  return new Promise<void>((r) => {
    setTimeout(r, ms);
  });
}

async function shell(cmd: string): Promise<void> {
  await abilityDelegatorRegistry.getAbilityDelegator().executeShellCommand(cmd, 5);
}

export default function uiTestWindowsTest() {
  describe('UiTestWindows', () => {
    let entry: common.Context;

    beforeAll(() => {
      entry = abilityDelegatorRegistry.getAbilityDelegator().getAppContext().createModuleContext('entry');
    })

    // Through the runner the keyboard's keys must not come back as text in the picture under it; with the keyboard
    // gone the same picture is read again.
    it('a_picture_under_the_soft_keyboard_is_not_read_through_uitest', 0, async () => {
      const driver = Driver.create();
      await shell('aa force-stop ' + CONTACTS);
      await shell(`aa start -b ${CONTACTS} -a com.ohos.contacts.MainAbility`);
      await sleep(2500);
      await (await driver.findComponent(ON.type('Text').text('Contacts'))).click();
      await sleep(1500);
      await (await driver.findComponent(ON.id('contactList_contacts_titleGuideClick_btn'))).click();
      await sleep(1500);
      await (await driver.findComponent(ON.id('phoneItemInitially'))).click();
      await sleep(1500);
      const reader = new OcrImageText(entry, new UiTestWindows(driver));
      const covered: ImageTextResult = await reader.read({ id: 1, bounds: UNDER_KEYBOARD });
      expect(covered.kind).assertEqual('unavailable');
      await driver.pressBack();
      await sleep(3500);
      const open: ImageTextResult = await reader.read({ id: 1, bounds: UNDER_KEYBOARD });
      expect(open.kind).assertEqual('ok');
      await shell('aa force-stop ' + CONTACTS);
    })
  })
}
