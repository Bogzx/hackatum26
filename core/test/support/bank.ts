// How the fixture bank prints the form on its review screen, copied from
// fixtures/bank/entry/src/main/ets/model/Validation.ets (an .ets module the host tools can't import).

export function formatIban(input: string): string {
  return input.replace(/\s/g, '').toUpperCase().replace(/(.{4})(?=.)/g, '$1 ');
}

// The amount in cents, or -1 when the text is not an amount above zero.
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

export function formatEuros(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100).toString().replace(/\B(?=([0-9]{3})+(?![0-9]))/g, ',');
  const fraction = (abs % 100).toString();
  return `${sign}${whole}.${fraction.length < 2 ? '0' + fraction : fraction} EUR`;
}
