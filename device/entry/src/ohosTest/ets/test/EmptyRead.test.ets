import { describe, it, expect } from '@ohos/hypium';
import { defaultWords, ObserveError, ObserveResult, RawScreen } from 'blindfold_core';
import { A11yScreenReader } from '../../../main/ets/agent/A11yScreenReader';
import { ScreenCache } from '../../../main/ets/agent/ScreenCache';
import { FakeContext, FakeElement, asContext, element } from './FakeA11y';

const CHAT = 'org.blindfold.fixture.chat';
const AGENT = 'org.blindfold.agent';

// Demo Chat's window right after open_app, as the extension read it on the emulator (golden 7, 2026-11-28): one
// focused root with no area and no children.
function stillDrawing(): FakeElement {
  return element(1, 'root', {
    'bundleName': CHAT, 'isFocused': true, 'rect': { left: 0, top: 0, width: 0, height: 0 }
  }, []);
}

function drawn(): FakeElement {
  const thread = element(12, 'Text', { 'text': 'Anna (neighbour)' }, []);
  return element(1, 'root', { 'bundleName': CHAT, 'rect': { left: 0, top: 0, width: 720, height: 1280 } }, [thread]);
}

function texts(r: ObserveResult): string {
  return r.kind === 'ok' ? (r as RawScreen).nodes.map((n) => n.text).join('|') : (r as ObserveError).code;
}

export default function emptyReadTest() {
  describe('EmptyRead', () => {
    it('an_app_window_still_drawing_is_read_again_so_the_planner_gets_the_drawn_chat', 0, async () => {
      const ctx = new FakeContext(drawn());
      ctx.next = [stillDrawing(), stillDrawing()];
      const reader = new A11yScreenReader(asContext(ctx), new ScreenCache(), AGENT, defaultWords());
      expect(texts(await reader.observe())).assertEqual('|Anna (neighbour)');
    })

    it('a_window_that_stays_empty_is_no_window_rather_than_an_empty_screen_for_the_planner', 0, async () => {
      const ctx = new FakeContext(stillDrawing());
      const reader = new A11yScreenReader(asContext(ctx), new ScreenCache(), AGENT, defaultWords());
      expect(texts(await reader.observe())).assertEqual('no_window');
    })
  })
}
