// Authored for devhard, not extracted from a test set or from the source screen's identities.
import type { GoldType } from '../testset/types';

export const GIVEN = 'April Autumn Charity Clay Dawn Faith Fern Honor Justice Liberty May Mercy Peace Rain Sage Sky Star'.split(' ');
export const SURNAME = 'Banks Beach Bird Bond Branch Bridge Bush Chase Diamond Driver Duke Field Forest Garden Glass Grant Guest Hand Head House Hunt Judge Lake Land Law Lord Love Mill Moon Noble North Power Prince Rivers Rock Root Sharp Shore Short Small Snow South Spring Steel Story Strong Swift Temple Wall Waters Wild'.split(' ');
export const FIRM_FIRST = 'Bright Calm Copper Crystal Golden Honest Open Quiet Silver Spring'.split(' ');
export const FIRM_LAST = 'Books Crafts Design Flowers Foods Garage Goods Market Music Press Repairs Studio Supplies Travel'.split(' ');

export class Values {
  private state: number;

  constructor(seed: number, screen: string, variant: number) {
    this.state = seed >>> 0;
    for (const c of `${screen}:${variant}`) this.state = Math.imul(this.state ^ c.charCodeAt(0), 16777619) >>> 0;
  }

  private int(max: number): number {
    this.state = (this.state + 0x6D2B79F5) >>> 0;
    let x = this.state;
    x = Math.imul(x ^ x >>> 15, x | 1);
    x ^= x + Math.imul(x ^ x >>> 7, x | 61);
    return Math.floor(((x ^ x >>> 14) >>> 0) / 4294967296 * max);
  }

  private pick(xs: string[]): string { return xs[this.int(xs.length)]; }
  private pad(n: number): string { return String(n).padStart(2, '0'); }
  private digits(n: number): string { return Array.from({ length: n }, () => this.int(10)).join(''); }

  next(type: GoldType, original: string): string {
    switch (type) {
      case 'NAME': return `${this.pick(GIVEN)} ${this.pick(SURNAME)}`;
      case 'ORG': return `${this.pick(FIRM_FIRST)} ${this.pick(FIRM_LAST)}`;
      case 'PHONE': return `+49 160 ${this.digits(7)}`;
      case 'EMAIL': return `sample${this.digits(8)}@example.invalid`;
      case 'ADDRESS': return `${this.pick(['Birkenpfad', 'Kupferweg', 'Wiesenring', 'Kieselweg'])} ${10 + this.int(190)}, ${this.int(80000) + 10000} ${this.pick(['Lindenburg', 'Fichtenau', 'Buchenfeld'])}`;
      case 'AMOUNT': return `${101 + this.int(8000)}.${this.pad(this.int(100))} EUR`;
      case 'DATE': {
        const day = this.pad(1 + this.int(28)), month = this.pad(1 + this.int(12));
        const time = `${this.pad(this.int(24))}:${this.pad(this.int(60))}`;
        if (original.includes('年')) return `${2027 + this.int(5)}年${month}月${day}日`;
        return original.includes(' ') ? `${day}.${month}. ${time}` : time;
      }
      case 'IBAN': {
        const bban = '50010517' + this.digits(10);
        let mod = 0;
        for (const n of bban + '131400') mod = (mod * 10 + Number(n)) % 97;
        return (`DE${this.pad(98 - mod)}` + bban).match(/.{1,4}/g)!.join(' ');
      }
      case 'ID': return `DH${this.digits(2)}-${this.digits(6)}`;
      case 'SECRET': return String(100000 + this.int(900000));
      case 'SENSITIVE': return this.pick(['sleep disorder', 'chronic pain', 'panic attacks', 'memory assessment',
        'fertility treatment', 'depression therapy', 'addiction counselling', 'mobility assessment']);
      case 'CARD': throw new Error('No CARD source spans in realdev; add an authored card generator before extending the set');
    }
  }
}
