// The demo shop's catalog, cart and delivery checks. Money is in integer cents. Item names are common words, so
// a chat message can name them ("two milk, one bread") and the masker lets them through.

export interface Item {
  id: string;
  name: string;
  cents: number;
}

export const CATALOG: Item[] = [
  { id: 'milk', name: 'Milk', cents: 129 },
  { id: 'bread', name: 'Bread', cents: 249 },
  { id: 'eggs', name: 'Eggs', cents: 299 },
  { id: 'cheese', name: 'Cheese', cents: 389 },
  { id: 'butter', name: 'Butter', cents: 219 },
  { id: 'coffee', name: 'Coffee', cents: 699 }
];

export const MAX_QUANTITY: number = 9;

// Quantities in catalog order.
export class Cart {
  readonly quantities: number[];

  constructor(quantities: number[]) {
    this.quantities = quantities;
  }
}

export interface OrderLine {
  item: Item;
  quantity: number;
}

export interface Delivery {
  name: string;
  phone: string;
  street: string;
  city: string;
}

export type DeliveryField = 'name' | 'phone' | 'street' | 'city';

export interface DeliveryCheck {
  kind: 'ok' | 'invalid';
  missing: DeliveryField[]; // in form order; empty when ok
}

export function emptyCart(): Cart {
  return new Cart(CATALOG.map((): number => 0));
}

export function quantityOf(cart: Cart, id: string): number {
  const index = CATALOG.findIndex((i: Item) => i.id === id);
  return index < 0 ? 0 : cart.quantities[index];
}

export function setQuantity(cart: Cart, id: string, quantity: number): Cart {
  const clamped = Math.max(0, Math.min(MAX_QUANTITY, Math.floor(quantity)));
  return new Cart(cart.quantities.map((q: number, index: number): number => CATALOG[index].id === id ? clamped : q));
}

export function itemCount(cart: Cart): number {
  return cart.quantities.reduce((sum: number, q: number): number => sum + q, 0);
}

// "1 item", "6 items"
export function itemsLabel(count: number): string {
  return `${count} ${count === 1 ? 'item' : 'items'}`;
}

export function totalCents(cart: Cart): number {
  return cart.quantities.reduce((sum: number, q: number, index: number): number => sum + q * CATALOG[index].cents, 0);
}

export function orderLines(cart: Cart): OrderLine[] {
  const lines: OrderLine[] = [];
  cart.quantities.forEach((q: number, index: number) => {
    if (q > 0) {
      lines.push({ item: CATALOG[index], quantity: q });
    }
  });
  return lines;
}

// Every field filled; the phone needs at least 6 digits.
export function checkDelivery(delivery: Delivery): DeliveryCheck {
  const missing: DeliveryField[] = [];
  if (delivery.name.trim().length === 0) {
    missing.push('name');
  }
  if (delivery.phone.replace(/[^0-9]/g, '').length < 6) {
    missing.push('phone');
  }
  if (delivery.street.trim().length === 0) {
    missing.push('street');
  }
  if (delivery.city.trim().length === 0) {
    missing.push('city');
  }
  return { kind: missing.length === 0 ? 'ok' : 'invalid', missing: missing };
}

// 684 -> "6.84 EUR"
export function formatEuros(cents: number): string {
  const whole = Math.floor(cents / 100).toString().replace(/\B(?=([0-9]{3})+(?![0-9]))/g, ',');
  const fraction = (cents % 100).toString();
  return `${whole}.${fraction.length < 2 ? '0' + fraction : fraction} EUR`;
}
