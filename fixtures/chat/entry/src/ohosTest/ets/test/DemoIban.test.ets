import { describe, expect, it } from '@ohos/hypium';
import { randomDemoIban } from '../../../main/ets/model/DemoIban';

// ISO 7064 mod-97, the check Demo Bank's transfer form runs on the IBAN field.
function passesBankChecksum(iban: string): boolean {
  const compact = iban.replace(/\s/g, '');
  if (!/^DE[0-9]{20}$/.test(compact)) {
    return false;
  }
  const rotated = compact.substring(4) + compact.substring(0, 4);
  let remainder = 0;
  for (let i = 0; i < rotated.length; i++) {
    const value = parseInt(rotated.charAt(i), 36);
    remainder = (remainder * (value > 9 ? 100 : 10) + value) % 97;
  }
  return remainder === 1;
}

// A deterministic stand-in for Math.random.
function sequence(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

export default function demoIbanTest() {
  describe('DemoIban', () => {
    it('a_judges_generated_iban_passes_demo_banks_checksum', 0, () => {
      const random = sequence(7);
      for (let i = 0; i < 200; i++) {
        const iban = randomDemoIban(random);
        expect(passesBankChecksum(iban)).assertTrue();
      }
    })
    it('generated_ibans_are_printed_in_groups_of_four', 0, () => {
      const iban = randomDemoIban(sequence(1));
      expect(/^DE[0-9]{2}( [0-9]{4}){4} [0-9]{2}$/.test(iban)).assertTrue();
    })
    it('two_presses_give_different_ibans', 0, () => {
      const random = sequence(3);
      expect(randomDemoIban(random) === randomDemoIban(random)).assertFalse();
    })
  })
}
