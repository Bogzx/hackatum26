import { describe, expect, it } from '@ohos/hypium';
import { Guest, checkGuest } from '../../../main/ets/model/Checkin';

function guest(first: string, surname: string, birth: string, nationality: string, doc: string,
  address: string): Guest {
  return { firstName: first, surname: surname, birthDate: birth, nationality: nationality, documentNumber: doc,
    address: address };
}

export default function checkinTest() {
  describe('DemoCheckin', () => {
    it('a_complete_check_in_from_the_specimen_id_passes', 0, () => {
      const check = checkGuest(guest('LIANA MAREN', 'VOSSBERG', '12.03.1994', 'UTOPIAN', 'L7X4K2P9R',
        'Kastanienweg 14, 80331 Musterstadt'));
      expect(check.kind).assertEqual('ok');
    })
    it('missing_fields_are_named_in_form_order', 0, () => {
      const check = checkGuest(guest(' ', 'VOSSBERG', '', 'UTOPIAN', '', 'Kastanienweg 14'));
      expect(check.kind).assertEqual('invalid');
      expect(check.missing.join(',')).assertEqual('first,birth,document');
    })
    it('a_date_of_birth_without_a_full_year_is_refused', 0, () => {
      const check = checkGuest(guest('LIANA', 'VOSSBERG', '12.03.94', 'UTOPIAN', 'L7X4K2P9R', 'Kastanienweg 14'));
      expect(check.missing.join(',')).assertEqual('birth');
    })
    it('an_iso_date_of_birth_passes', 0, () => {
      const check = checkGuest(guest('LIANA', 'VOSSBERG', '1994-03-12', 'UTOPIAN', 'L7X4K2P9R', 'Kastanienweg 14'));
      expect(check.kind).assertEqual('ok');
    })
  })
}
