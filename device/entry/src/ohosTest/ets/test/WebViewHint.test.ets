import { describe, beforeAll, it, expect } from '@ohos/hypium';
import { abilityDelegatorRegistry } from '@kit.TestKit';
import { DeviceAction, RawNode, RawScreen } from 'blindfold_core';
import { enableExtension, observeApp, perform, shows } from './BusDebug';

// The stock Notepad (com.ohos.note): its note editor is a Web view, read as an editable container with no hint.
const NOTE = 'com.ohos.note';
const TYPED = 'Meet Rose at the old mill';

function sleep(ms: number): Promise<void> {
  return new Promise<void>((resolve: () => void) => setTimeout(resolve, ms));
}

function editables(screen: RawScreen): RawNode[] {
  return screen.nodes.filter((n: RawNode) => n.flags.indexOf('editable') >= 0 && n.hint !== 'Search notes');
}

// The unlabelled "+" at the top right of the note list: the clickable Image furthest right in the top bar.
function newNoteButton(screen: RawScreen): RawNode | undefined {
  const images = screen.nodes.filter((n: RawNode) => n.role === 'Image' && n.flags.indexOf('clickable') >= 0 &&
    n.bounds[3] < 120);
  images.sort((a: RawNode, b: RawNode) => b.bounds[0] - a.bounds[0]);
  return images.length > 0 ? images[0] : undefined;
}

export default function webViewHintTest() {
  describe('WebViewHint', () => {
    beforeAll(async () => {
      await enableExtension();
    })

    // The sink policy reads a field's hint as its label: typed content must not become the label.
    it('typing_into_the_notepad_editor_does_not_turn_the_typed_text_into_the_fields_label', 0, async () => {
      const delegator = abilityDelegatorRegistry.getAbilityDelegator();
      await delegator.executeShellCommand('aa force-stop ' + NOTE);
      await delegator.executeShellCommand(`aa start -b ${NOTE} -a MainAbility`);
      await sleep(1500);
      const list = await observeApp(NOTE, shows('All notes'));
      expect(list !== undefined).assertTrue();
      const add = newNoteButton(list as RawScreen) as RawNode;
      expect(add !== undefined).assertTrue();
      await perform({ type: 'tap', target: add.id } as DeviceAction);
      const editor = await observeApp(NOTE, (s: RawScreen) => editables(s).length > 0);
      expect(editor !== undefined).assertTrue();
      const field = editables(editor as RawScreen)[0];
      expect((await perform({ type: 'set_text', target: field.id, value: TYPED } as DeviceAction))?.kind)
        .assertEqual('ok');
      const filled = await observeApp(NOTE, (s: RawScreen) =>
        s.nodes.some((n: RawNode) => n.text.indexOf(TYPED) >= 0 || n.hint.indexOf(TYPED) >= 0));
      expect(filled !== undefined).assertTrue();
      for (const n of editables(filled as RawScreen)) {
        expect(n.hint.indexOf(TYPED) >= 0 ? `hint of node ${n.id} is the typed text` : 'ok').assertEqual('ok');
      }
      await delegator.executeShellCommand('aa force-stop ' + NOTE);
    })
  })
}
