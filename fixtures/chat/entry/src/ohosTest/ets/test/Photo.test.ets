import { describe, expect, it } from '@ohos/hypium';
import { ChatStore, Message, PHOTO_INVOICE } from '../../../main/ets/model/ChatStore';

export default function photoTest() {
  describe('ChatPhoto', () => {
    it('the_invoice_photo_the_landlord_sends_is_the_newest_message_in_their_thread', 0, () => {
      expect(ChatStore.addPhoto('landlord', PHOTO_INVOICE)).assertTrue();
      const thread: Message[] = ChatStore.thread('landlord');
      const last: Message = thread[thread.length - 1];
      expect(last.image).assertEqual(PHOTO_INVOICE);
      expect(last.incoming).assertTrue();
      expect(last.text).assertEqual('');
    })
    it('a_photo_the_app_does_not_have_is_not_added', 0, () => {
      const before = ChatStore.thread('jonas').length;
      expect(ChatStore.addPhoto('jonas', 'holiday')).assertFalse();
      expect(ChatStore.thread('jonas').length).assertEqual(before);
    })
  })
}
