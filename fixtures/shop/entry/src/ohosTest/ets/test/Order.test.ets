import { describe, expect, it } from '@ohos/hypium';
import {
  CATALOG, DeliveryCheck, checkDelivery, emptyCart, formatEuros, itemCount, itemsLabel, orderLines, setQuantity,
  totalCents
} from '../../../main/ets/model/Order';

function delivery(name: string, phone: string, street: string, city: string): DeliveryCheck {
  return checkDelivery({ name: name, phone: phone, street: street, city: city });
}

export default function orderTest() {
  describe('DemoShopOrder', () => {
    it('the_review_total_is_the_sum_of_the_chosen_items', 0, () => {
      let cart = emptyCart();
      cart = setQuantity(cart, 'milk', 2);
      cart = setQuantity(cart, 'bread', 1);
      cart = setQuantity(cart, 'eggs', 3);
      expect(itemCount(cart)).assertEqual(6);
      expect(totalCents(cart)).assertEqual(2 * 129 + 249 + 3 * 299);
      expect(formatEuros(totalCents(cart))).assertEqual('14.04 EUR');
    })
    it('the_review_lists_only_items_with_a_quantity_in_catalog_order', 0, () => {
      let cart = setQuantity(emptyCart(), 'eggs', 3);
      cart = setQuantity(cart, 'milk', 2);
      const lines = orderLines(cart);
      expect(lines.length).assertEqual(2);
      expect(lines[0].item.id).assertEqual('milk');
      expect(lines[1].quantity).assertEqual(3);
    })
    it('quantities_stay_between_zero_and_nine', 0, () => {
      let cart = setQuantity(emptyCart(), 'butter', -1);
      expect(itemCount(cart)).assertEqual(0);
      cart = setQuantity(cart, 'butter', 12);
      expect(itemCount(cart)).assertEqual(9);
    })
    it('every_catalog_item_has_a_price_above_zero', 0, () => {
      expect(CATALOG.length > 0).assertTrue();
      expect(CATALOG.every(i => i.cents > 0)).assertTrue();
    })
    it('a_complete_delivery_address_passes', 0, () => {
      const check = delivery('Jonas Weber', '+49 151 2345 6789', 'Lindenstrasse 12', '80331 Munich');
      expect(check.kind).assertEqual('ok');
    })
    it('missing_delivery_fields_are_named', 0, () => {
      const check = delivery(' ', '', 'Lindenstrasse 12', '');
      expect(check.kind).assertEqual('invalid');
      expect(check.missing.join(',')).assertEqual('name,phone,city');
    })
    it('a_phone_with_too_few_digits_is_refused', 0, () => {
      const check = delivery('Jonas Weber', '12-34', 'Lindenstrasse 12', '80331 Munich');
      expect(check.kind).assertEqual('invalid');
      expect(check.missing.join(',')).assertEqual('phone');
    })
    it('one_item_in_the_basket_is_counted_as_one_item_not_items', 0, () => {
      expect(itemsLabel(1)).assertEqual('1 item');
      expect(itemsLabel(6)).assertEqual('6 items');
    })
  })
}
