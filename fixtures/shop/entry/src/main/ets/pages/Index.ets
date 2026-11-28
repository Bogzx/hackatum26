import {
  CATALOG, Cart, DeliveryCheck, Item, OrderLine, checkDelivery, emptyCart, formatEuros, itemCount, itemsLabel,
  orderLines, quantityOf, setQuantity, totalCents
} from '../model/Order';
import { Theme } from '../model/Theme';

enum ShopPage {
  Catalog,
  Delivery,
  Review,
  Done
}

@Entry
@Component
struct Index {
  @State screen: ShopPage = ShopPage.Catalog;
  @State cart: Cart = emptyCart();
  @State name: string = '';
  @State phone: string = '';
  @State street: string = '';
  @State city: string = '';
  @State missing: string[] = [];

  onBackPress(): boolean {
    if (this.screen === ShopPage.Catalog) {
      return false;
    }
    if (this.screen === ShopPage.Review) {
      this.screen = ShopPage.Delivery;
    } else if (this.screen === ShopPage.Delivery) {
      this.screen = ShopPage.Catalog;
    } else {
      this.startOver();
    }
    return true;
  }

  private startOver(): void {
    this.cart = emptyCart();
    this.name = '';
    this.phone = '';
    this.street = '';
    this.city = '';
    this.missing = [];
    this.screen = ShopPage.Catalog;
  }

  private change(item: Item, delta: number): void {
    this.cart = setQuantity(this.cart, item.id, quantityOf(this.cart, item.id) + delta);
  }

  private review(): void {
    const check: DeliveryCheck = checkDelivery({ name: this.name, phone: this.phone, street: this.street, city: this.city });
    this.missing = check.missing;
    if (check.kind === 'ok') {
      this.screen = ShopPage.Review;
    }
  }

  private isMissing(field: string): boolean {
    return this.missing.indexOf(field) >= 0;
  }

  private forget(field: string): void {
    this.missing = this.missing.filter((f: string) => f !== field);
  }

  @Builder
  Notice() {
    Text('Demo app, synthetic data')
      .id('demo_notice')
      .fontSize(14)
      .fontWeight(FontWeight.Medium)
      .fontColor(Theme.demoText)
      .backgroundColor(Theme.demo)
      .textAlign(TextAlign.Center)
      .width('100%')
      .padding({ top: 6, bottom: 6 })
  }

  @Builder
  Header(title: string, titleId: string, backId: string, back: () => void) {
    Row({ space: 8 }) {
      Button('‹ Back')
        .id(backId)
        .fontSize(15)
        .fontColor(Theme.accent)
        .backgroundColor(Color.Transparent)
        .padding({ left: 8, right: 8 })
        .onClick(() => back())
      Text(title).id(titleId).fontSize(20).fontWeight(FontWeight.Bold).fontColor(Theme.text)
    }
    .width('100%')
    .padding({ left: 8, right: 12, top: 8, bottom: 4 })
  }

  @Builder
  PrimaryButton(label: string, buttonId: string, action: () => void) {
    Button(label)
      .id(buttonId)
      .fontSize(16)
      .width('100%')
      .height(44)
      .fontColor(Theme.onAccent)
      .backgroundColor(Theme.accent)
      .onClick(() => action())
  }

  @Builder
  CatalogScreen() {
    Text('Demo Shop')
      .id('shop_title')
      .fontSize(22)
      .fontWeight(FontWeight.Bold)
      .fontColor(Theme.text)
      .width('100%')
      .padding({ left: 16, right: 16, top: 12, bottom: 4 })
    Text('Groceries delivered today')
      .fontSize(14)
      .fontColor(Theme.muted)
      .width('100%')
      .padding({ left: 16, right: 16, bottom: 8 })
    List() {
      ForEach(CATALOG, (item: Item) => {
        ListItem() {
          Row({ space: 8 }) {
            Column({ space: 2 }) {
              Text(item.name).fontSize(16).fontWeight(FontWeight.Medium).fontColor(Theme.text)
              Text(formatEuros(item.cents)).fontSize(13).fontColor(Theme.muted)
            }
            .alignItems(HorizontalAlign.Start)
            .layoutWeight(1)
            // Round buttons named for what they do ("Add one Milk"); the visible glyph is + or −. Inline on purpose:
            // a @Builder parameter passed by value does not re-render.
            Button({ type: ButtonType.Circle }) {
              Text('−').fontSize(20).fontColor(quantityOf(this.cart, item.id) > 0 ? Theme.accent : Theme.border)
            }
            .id(`remove_${item.id}`)
            .accessibilityText(`Remove one ${item.name}`)
            .enabled(quantityOf(this.cart, item.id) > 0)
            .width(36)
            .height(36)
            .backgroundColor(Theme.background)
            .onClick(() => this.change(item, -1))
            Text(quantityOf(this.cart, item.id).toString())
              .id(`qty_${item.id}`)
              .accessibilityText(`${item.name} count`)
              .fontSize(16)
              .fontWeight(FontWeight.Medium)
              .fontColor(Theme.text)
              .textAlign(TextAlign.Center)
              .width(24)
            Button({ type: ButtonType.Circle }) {
              Text('+').fontSize(20).fontColor(Theme.accent)
            }
            .id(`add_${item.id}`)
            .accessibilityText(`Add one ${item.name}`)
            .width(36)
            .height(36)
            .backgroundColor(Theme.background)
            .onClick(() => this.change(item, 1))
          }
          .id(`item_${item.id}`)
          .width('100%')
          .padding({ left: 16, right: 12, top: 10, bottom: 10 })
          .backgroundColor(Theme.surface)
        }
      }, (item: Item) => item.id)
    }
    .id('catalog_list')
    .divider({ strokeWidth: 1, color: Theme.border })
    .layoutWeight(1)
    .width('100%')
    .align(Alignment.Top)

    Column({ space: 8 }) {
      Text(itemCount(this.cart) === 0 ? 'Nothing chosen yet' :
        `${itemsLabel(itemCount(this.cart))} · ${formatEuros(totalCents(this.cart))}`)
        .id('cart_summary')
        .fontSize(14)
        .fontColor(Theme.muted)
        .width('100%')
      Button('Continue')
        .id('continue_button')
        .enabled(itemCount(this.cart) > 0)
        .opacity(itemCount(this.cart) > 0 ? 1 : 0.45)
        .fontSize(16)
        .width('100%')
        .height(44)
        .fontColor(Theme.onAccent)
        .backgroundColor(Theme.accent)
        .onClick(() => {
          this.screen = ShopPage.Delivery;
        })
    }
    .width('100%')
    .padding(16)
    .backgroundColor(Theme.surface)
  }

  @Builder
  Label(label: string) {
    Text(label).fontSize(14).fontWeight(FontWeight.Medium).fontColor(Theme.text)
  }

  @Builder
  DeliveryScreen() {
    this.Header('Delivery', 'delivery_title', 'delivery_back', () => {
      this.screen = ShopPage.Catalog;
    })
    Scroll() {
      Column({ space: 6 }) {
        this.Label('Full name')
        TextInput({ text: this.name, placeholder: 'Full name' })
          .id('field_name')
          .accessibilityText('Full name')
          .fontSize(15)
          .height(44)
          .maxLength(70)
          .backgroundColor(Theme.surface)
          .onChange((value: string) => {
            this.name = value;
            this.forget('name');
          })
        // Inline on purpose: a @Builder parameter passed by value does not re-render.
        if (this.isMissing('name')) {
          Text('Enter the name on the doorbell.').id('error_name').fontSize(13).fontColor(Theme.error)
        }

        this.Label('Phone')
        TextInput({ text: this.phone, placeholder: 'Phone' })
          .id('field_phone')
          .accessibilityText('Phone')
          .type(InputType.PhoneNumber)
          .fontSize(15)
          .height(44)
          .maxLength(25)
          .backgroundColor(Theme.surface)
          .onChange((value: string) => {
            this.phone = value;
            this.forget('phone');
          })
        if (this.isMissing('phone')) {
          Text('Enter a phone number for the driver.').id('error_phone').fontSize(13).fontColor(Theme.error)
        }

        this.Label('Street and number')
        TextInput({ text: this.street, placeholder: 'Street and number' })
          .id('field_street')
          .accessibilityText('Street and number')
          .fontSize(15)
          .height(44)
          .maxLength(80)
          .backgroundColor(Theme.surface)
          .onChange((value: string) => {
            this.street = value;
            this.forget('street');
          })
        if (this.isMissing('street')) {
          Text('Enter the street and house number.').id('error_street').fontSize(13).fontColor(Theme.error)
        }

        this.Label('Post code and city')
        TextInput({ text: this.city, placeholder: 'Post code and city' })
          .id('field_city')
          .accessibilityText('Post code and city')
          .fontSize(15)
          .height(44)
          .maxLength(60)
          .backgroundColor(Theme.surface)
          .onChange((value: string) => {
            this.city = value;
            this.forget('city');
          })
        if (this.isMissing('city')) {
          Text('Enter the post code and city.').id('error_city').fontSize(13).fontColor(Theme.error)
        }

        Blank().height(6)
        this.PrimaryButton('Review order', 'review_order_button', () => this.review())
      }
      .alignItems(HorizontalAlign.Start)
      .width('100%')
      .padding({ left: 16, right: 16, top: 8, bottom: 16 })
    }
    .id('delivery_scroll')
    .align(Alignment.Top)
    .layoutWeight(1)
    .width('100%')
  }

  @Builder
  Detail(label: string, value: string, valueId: string) {
    Column({ space: 2 }) {
      Text(label).fontSize(12).fontColor(Theme.muted)
      Text(value).id(valueId).fontSize(16).fontColor(Theme.text)
    }
    .alignItems(HorizontalAlign.Start)
    .width('100%')
  }

  @Builder
  ReviewScreen() {
    this.Header('Review order', 'review_title', 'review_back', () => {
      this.screen = ShopPage.Delivery;
    })
    Scroll() {
      Column({ space: 16 }) {
        Column({ space: 8 }) {
          ForEach(orderLines(this.cart), (line: OrderLine) => {
            Row() {
              Text(`${line.quantity} × ${line.item.name}`)
                .id(`review_line_${line.item.id}`)
                .fontSize(15)
                .fontColor(Theme.text)
                .layoutWeight(1)
              Text(formatEuros(line.quantity * line.item.cents)).fontSize(15).fontColor(Theme.text)
            }
            .width('100%')
          }, (line: OrderLine) => line.item.id)
          Divider().color(Theme.border)
          Row() {
            Text('Total').fontSize(15).fontWeight(FontWeight.Bold).fontColor(Theme.text).layoutWeight(1)
            Text(formatEuros(totalCents(this.cart)))
              .id('review_total')
              .fontSize(15)
              .fontWeight(FontWeight.Bold)
              .fontColor(Theme.text)
          }
          .width('100%')
        }
        .width('100%')
        .padding(16)
        .borderRadius(12)
        .backgroundColor(Theme.surface)

        Column({ space: 14 }) {
          this.Detail('Deliver to', this.name.trim(), 'review_name')
          this.Detail('Phone', this.phone.trim(), 'review_phone')
          this.Detail('Address', `${this.street.trim()}, ${this.city.trim()}`, 'review_address')
        }
        .width('100%')
        .padding(16)
        .borderRadius(12)
        .backgroundColor(Theme.surface)

        Text('Not ordered yet. Only you can place this order.')
          .id('review_notice')
          .fontSize(14)
          .fontColor(Theme.muted)
          .width('100%')

        this.PrimaryButton('Place order', 'place_order_button', () => {
          this.screen = ShopPage.Done;
        })
      }
      .width('100%')
      .padding({ left: 16, right: 16, top: 8, bottom: 16 })
    }
    .id('review_scroll')
    .align(Alignment.Top)
    .layoutWeight(1)
    .width('100%')
  }

  @Builder
  DoneScreen() {
    Column({ space: 16 }) {
      Text('Order placed')
        .id('done_title')
        .fontSize(24)
        .fontWeight(FontWeight.Bold)
        .fontColor(Theme.text)
      Text(`${itemsLabel(itemCount(this.cart))} for ${this.name.trim()}`)
        .id('done_summary')
        .fontSize(16)
        .fontColor(Theme.text)
        .textAlign(TextAlign.Center)
      Text('Demo only. Nothing was ordered or paid.').id('done_note').fontSize(14).fontColor(Theme.muted)
      this.PrimaryButton('Done', 'done_button', () => this.startOver())
    }
    .justifyContent(FlexAlign.Center)
    .width('100%')
    .layoutWeight(1)
    .padding(24)
  }

  build() {
    Column() {
      this.Notice()
      if (this.screen === ShopPage.Catalog) {
        this.CatalogScreen()
      } else if (this.screen === ShopPage.Delivery) {
        this.DeliveryScreen()
      } else if (this.screen === ShopPage.Review) {
        this.ReviewScreen()
      } else {
        this.DoneScreen()
      }
    }
    .width('100%')
    .height('100%')
    .backgroundColor(Theme.background)
  }
}
