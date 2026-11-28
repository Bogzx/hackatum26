// A made-up German IBAN with correct check digits (ISO 13616 / ISO 7064 mod-97), so a value a judge invents for
// the demo passes Demo Bank's IBAN check. Random digits, never a real account on purpose.

function mod97(digits: string): number {
  let remainder = 0;
  for (let i = 0; i < digits.length; i++) {
    remainder = (remainder * 10 + (digits.charCodeAt(i) - 48)) % 97;
  }
  return remainder;
}

// random: returns a number in [0, 1), like Math.random.
export function randomDemoIban(random: () => number): string {
  let bban = '';
  for (let i = 0; i < 18; i++) {
    bban += Math.floor(random() * 10).toString();
  }
  // "DE00" moved to the end, letters as numbers (D = 13, E = 14).
  const check = 98 - mod97(bban + '131400');
  const compact = 'DE' + (check < 10 ? '0' : '') + check.toString() + bban;
  return compact.replace(/(.{4})(?=.)/g, '$1 ');
}
