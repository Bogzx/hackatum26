import type { PlanRequest } from '../../core/src/wire';

// A masked bank form, in the shape the device sends (CONTRACT wire format, protocol 1).
export function request(overrides: Partial<PlanRequest> = {}): PlanRequest {
  return {
    protocol: 1,
    sessionId: 'sess-1',
    step: 4,
    task: "pay the landlord's invoice from the chat",
    blindfold: 'on',
    screen: {
      app: 'org.example.bank',
      nodes: [
        { id: 0, role: 'Column', text: '', hint: '', bounds: [0, 0, 720, 1280], flags: [], parent: -1 },
        { id: 1, role: 'Text', text: 'New transfer', hint: '', bounds: [24, 80, 696, 140], flags: [], parent: 0 },
        { id: 2, role: 'Text', text: 'IBAN', hint: '', bounds: [24, 180, 696, 220], flags: [], parent: 0 },
        {
          id: 3, role: 'TextInput', text: '', hint: 'IBAN', bounds: [24, 220, 696, 300],
          flags: ['clickable', 'editable'], parent: 0,
        },
        { id: 4, role: 'Button', text: 'Continue', hint: '', bounds: [24, 1100, 696, 1180], flags: ['clickable'], parent: 0 },
      ],
    },
    apps: [
      { app: 'org.example.chat', label: 'Chat' },
      { app: 'org.example.bank', label: 'Bank' },
    ],
    history: [
      { step: 1, action: { type: 'open_app', app: 'org.example.chat' }, outcome: 'ok', note: '' },
      { step: 2, action: { type: 'tap', target: 7 }, outcome: 'ok', note: '' },
      { step: 3, action: { type: 'open_app', app: 'org.example.bank' }, outcome: 'ok', note: '' },
    ],
    handles: [
      { handle: '<IBAN_1>', type: 'IBAN', originApp: 'org.example.chat' },
      { handle: '<AMOUNT_1>', type: 'AMOUNT', originApp: 'org.example.chat' },
    ],
    ...overrides,
  };
}
