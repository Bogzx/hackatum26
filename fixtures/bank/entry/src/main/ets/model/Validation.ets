// Input checks for the transfer form. Money is in integer cents.

// Upper case without spaces.
export function normalizeIban(input: string): string {
  return input.replace(/\s/g, '').toUpperCase();
}

// ISO 13616 shape plus the ISO 7064 mod-97 checksum.
export function isValidIban(input: string): boolean {
  const iban = normalizeIban(input);
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/.test(iban)) {
    return false;
  }
  const rotated = iban.substring(4) + iban.substring(0, 4);
  let remainder = 0;
  for (let i = 0; i < rotated.length; i++) {
    const value = parseInt(rotated.charAt(i), 36);
    remainder = (remainder * (value > 9 ? 100 : 10) + value) % 97;
  }
  return remainder === 1;
}

// Groups of four, as printed on statements.
export function formatIban(input: string): string {
  return normalizeIban(input).replace(/(.{4})(?=.)/g, '$1 ');
}

// Accepts "850", "850,00", "1,200.50", "1.200,50", with an optional EUR or € around it.
// Returns the amount in cents, or -1 when the text is not an amount above zero.
export function parseAmountCents(input: string): number {
  const text = input.trim().replace(/^(EUR|€)\s*/i, '').replace(/\s*(EUR|€)$/i, '');
  let decimalMark = '';
  if (/^[0-9]{1,9}([.,][0-9]{1,2})?$/.test(text)) {
    decimalMark = text.indexOf(',') >= 0 ? ',' : '.';
  } else if (/^[0-9]{1,3}(,[0-9]{3}){1,2}(\.[0-9]{1,2})?$/.test(text)) {
    decimalMark = '.';
  } else if (/^[0-9]{1,3}(\.[0-9]{3}){1,2}(,[0-9]{1,2})?$/.test(text)) {
    decimalMark = ',';
  } else {
    return -1;
  }
  const mark = text.lastIndexOf(decimalMark);
  const whole = (mark < 0 ? text : text.substring(0, mark)).replace(/[.,]/g, '');
  const fraction = mark < 0 ? '' : text.substring(mark + 1);
  const cents = parseInt(whole, 10) * 100 + parseInt((fraction + '00').substring(0, 2), 10);
  return cents > 0 ? cents : -1;
}

// 428055 -> "4,280.55 EUR"
export function formatEuros(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100).toString().replace(/\B(?=([0-9]{3})+(?![0-9]))/g, ',');
  const fraction = (abs % 100).toString();
  return `${sign}${whole}.${fraction.length < 2 ? '0' + fraction : fraction} EUR`;
}
