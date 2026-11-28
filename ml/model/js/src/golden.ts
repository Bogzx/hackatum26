// Hand-made synthetic screens for the pii-encode-v2 golden file (not from the test set). Every value is made up.

import { RawNode, RawScreen } from '../../../../core/src/result';

function node(id: number, role: string, text: string, parent: number, flags: string[], bounds: number[]): RawNode {
  return { id: id, role: role, text: text, hint: '', bounds: bounds, flags: flags, parent: parent };
}

export function goldenScreens(): RawScreen[] {
  const chat: RawScreen = {
    kind: 'ok',
    app: 'golden.chat',
    nodes: [
      node(0, 'root', '', -1, [], [0, 0, 360, 720]),
      node(1, 'Text', 'Ivy Thorne', 0, [], [0, 40, 360, 80]),
      node(2, 'Text', 'Hi, it is Frank Stone here. The rent is 640 EUR to DE79 1001 0010 1234 5678 91 by 03.12.', 0,
        [], [0, 100, 360, 160]),
      node(3, 'Text', 'Note: Call Art Hill tomorrow!', 0, [], [0, 170, 360, 200]),
      node(4, 'Text', 'one two three four five six seven eight nine ten eleven twelve thirteen Grace and more words after it',
        0, [], [0, 210, 360, 260]),
      node(5, 'TextInput', '', 0, ['clickable', 'editable', 'focused'], [0, 660, 300, 700]),
      node(6, 'Button', 'Send', 0, ['clickable'], [300, 660, 360, 700]),
    ],
  };
  const bank: RawScreen = {
    kind: 'ok',
    app: 'golden.bank',
    nodes: [
      node(0, 'root', '', -1, [], [0, 0, 360, 720]),
      node(1, 'Text', 'Recipient', 0, [], [16, 100, 344, 120]),
      node(2, 'TextInput', 'Frank Bell', 0, ['clickable', 'editable'], [16, 124, 344, 164]),
      node(7, 'Text', 'Reference', 0, [], [16, 300, 344, 320]),
      node(8, 'TextInput', 'Rent December', 0, ['clickable', 'editable'], [16, 324, 344, 364]),
      node(3, 'Text', 'Überweisung an Herr Grün, Verwendungszweck Miete', 0, [], [16, 180, 344, 200]),
      node(4, 'Text', 'Przelew dla Pani Kowalskiej', 0, [], [16, 210, 344, 230]),
      node(5, 'Text', 'Corner Mar­ket, card •••• 4242', 0, [], [16, 240, 344, 260]),
      node(6, 'Text', 'Kaffee mit 李雷 ☕ heute', 0, [], [16, 270, 344, 290]),
    ],
  };
  const settings: RawScreen = {
    kind: 'ok',
    app: 'golden.settings',
    nodes: [
      node(0, 'root', '', -1, [], [0, 0, 360, 720]),
      node(1, 'Row', '', 0, ['clickable'], [0, 100, 360, 150]),
      node(2, 'Text', 'Display & brightness', 1, [], [16, 110, 300, 140]),
      node(3, 'Toggle', 'Dark mode', 0, ['clickable', 'checkable', 'checked'], [0, 160, 360, 200]),
      node(4, 'List', 'Wi-Fi Bluetooth Mobile network Battery Storage', 0, ['scrollable'], [0, 210, 360, 600]),
    ],
  };
  return [chat, bank, settings];
}

// The v3 golden screens: the same screens, with a title node on the settings screen (the screen gist's title).
// goldenScreens() stays as it was, because core's v2 test reads it against pii-encode-v2.json.
export function goldenScreensV3(): RawScreen[] {
  const screens = goldenScreens();
  const settings = screens[2];
  settings.nodes.push(node(settings.nodes.length, 'Text', 'Settings', 0, [], [16, 40, 344, 90]));
  return screens;
}
