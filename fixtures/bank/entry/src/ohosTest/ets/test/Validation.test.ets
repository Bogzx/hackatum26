import { describe, expect, it } from '@ohos/hypium';
import { formatEuros, formatIban, isValidIban, parseAmountCents } from '../../../main/ets/model/Validation';

export default function validationTest() {
  describe('TransferValidation', () => {
    it('accepts_real_ibans_with_or_without_spaces', 0, () => {
      expect(isValidIban('DE89 3704 0044 0532 0130 00')).assertTrue();
      expect(isValidIban('pl61109010140000071219812874')).assertTrue();
      expect(isValidIban('GB82 WEST 1234 5698 7654 32')).assertTrue();
    })
    it('rejects_a_mistyped_or_non_iban_value', 0, () => {
      expect(isValidIban('DE89 3704 0044 0532 0130 01')).assertFalse();
      expect(isValidIban('850.00 EUR')).assertFalse();
      expect(isValidIban('')).assertFalse();
    })
    it('reads_amounts_as_people_write_them', 0, () => {
      expect(parseAmountCents('850.00 EUR')).assertEqual(85000);
      expect(parseAmountCents('€850')).assertEqual(85000);
      expect(parseAmountCents('25,5')).assertEqual(2550);
      expect(parseAmountCents('1,200.50')).assertEqual(120050);
      expect(parseAmountCents('1.200,50 €')).assertEqual(120050);
      expect(parseAmountCents('0.29')).assertEqual(29);
      expect(parseAmountCents('1.234')).assertEqual(123400);
    })
    it('rejects_zero_negative_and_garbled_amounts', 0, () => {
      expect(parseAmountCents('0')).assertEqual(-1);
      expect(parseAmountCents('-5')).assertEqual(-1);
      expect(parseAmountCents('1.2.3')).assertEqual(-1);
      expect(parseAmountCents('<AMOUNT_1>')).assertEqual(-1);
      expect(parseAmountCents('')).assertEqual(-1);
    })
    it('shows_the_review_values_in_statement_format', 0, () => {
      expect(formatEuros(428055)).assertEqual('4,280.55 EUR');
      expect(formatEuros(-5800)).assertEqual('-58.00 EUR');
      expect(formatIban('de89370400440532013000')).assertEqual('DE89 3704 0044 0532 0130 00');
    })
  })
}
