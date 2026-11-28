import { describe, it, expect } from '@ohos/hypium';
import { defaultWords, RawNode, RawScreen } from 'blindfold_core';
import { A11yScreenReader } from '../../../main/ets/agent/A11yScreenReader';
import { ScreenCache } from '../../../main/ets/agent/ScreenCache';
import { FakeContext, asContext, element } from './FakeA11y';

// A form whose save control is a check-mark glyph with no text: only its developer key says what it does.
const APP = 'org.example.contacts';
const AGENT = 'org.blindfold.agent';

async function readForm(): Promise<RawScreen> {
  const save = element(11, 'Button', { 'clickable': true, 'inspectorKey': 'save_click_btn' }, []);
  const cancel = element(12, 'Button', { 'clickable': true, 'text': 'Cancel', 'inspectorKey': 'discard_btn' }, []);
  const root = element(1, 'root', { 'bundleName': APP }, [save, cancel]);
  const reader = new A11yScreenReader(asContext(new FakeContext(root)), new ScreenCache(), AGENT, defaultWords());
  const r = await reader.observe();
  expect(r.kind).assertEqual('ok');
  return r as RawScreen;
}

function buttonWithText(screen: RawScreen, text: string): RawNode {
  return screen.nodes.find((n: RawNode) => n.role === 'Button' && n.text === text) as RawNode;
}

export default function keyHintTest() {
  describe('KeyHint', () => {
    // Without the key the planner sees an unnamed button and cannot find the save control on a stock form.
    it('an_icon_only_button_reaches_the_planner_named_by_its_developer_key', 0, async () => {
      expect(buttonWithText(await readForm(), '').hint).assertEqual('save');
    })

    // A key must not rename a control whose visible text already names it.
    it('a_button_with_text_keeps_no_key_hint', 0, async () => {
      expect(buttonWithText(await readForm(), 'Cancel').hint).assertEqual('');
    })
  })
}
