// The demo hotel's booking and the online check-in form's checks. The booking and the guest are made up.

export interface Booking {
  hotel: string;
  reference: string;
  nights: string;
  room: string;
}

export const BOOKING: Booking = {
  hotel: 'Hotel Alpenblick (demo)',
  reference: 'DEMO-7Q4K',
  nights: '4 Dec 2026 - 6 Dec 2026, 2 nights',
  room: 'Double room, breakfast'
};

export interface Guest {
  firstName: string;
  surname: string;
  birthDate: string;
  nationality: string;
  documentNumber: string;
  address: string;
}

export type GuestField = 'first' | 'surname' | 'birth' | 'nationality' | 'document' | 'address';

export interface GuestCheck {
  kind: 'ok' | 'invalid';
  missing: GuestField[]; // in form order; empty when ok
}

export function emptyGuest(): Guest {
  return { firstName: '', surname: '', birthDate: '', nationality: '', documentNumber: '', address: '' };
}

// Every field filled; the date of birth needs a day, a month and a four-digit year; the document number at least
// 5 letters or digits.
export function checkGuest(guest: Guest): GuestCheck {
  const missing: GuestField[] = [];
  if (guest.firstName.trim().length === 0) {
    missing.push('first');
  }
  if (guest.surname.trim().length === 0) {
    missing.push('surname');
  }
  if (!isDate(guest.birthDate)) {
    missing.push('birth');
  }
  if (guest.nationality.trim().length === 0) {
    missing.push('nationality');
  }
  if (guest.documentNumber.replace(/[^0-9A-Za-z]/g, '').length < 5) {
    missing.push('document');
  }
  if (guest.address.trim().length === 0) {
    missing.push('address');
  }
  return { kind: missing.length === 0 ? 'ok' : 'invalid', missing: missing };
}

// 12.03.1994, 12/03/1994, 1994-03-12
function isDate(value: string): boolean {
  const t = value.trim();
  return /^[0-3]?[0-9][./][01]?[0-9][./][12][0-9]{3}$/.test(t) || /^[12][0-9]{3}-[01]?[0-9]-[0-3]?[0-9]$/.test(t);
}
