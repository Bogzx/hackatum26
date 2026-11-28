import { formatEuros, formatIban, isValidIban, parseAmountCents } from '../model/Validation';
import { Theme } from '../model/Theme';

enum BankPage {
  Home,
  Form,
  Review,
  Done
}

interface Transaction {
  id: string;
  title: string;
  date: string;
  cents: number;
}

const BALANCE_CENTS: number = 428055;

const TRANSACTIONS: Transaction[] = [
  { id: 'groceries', title: 'Groceries, Corner Market', date: '27 Nov', cents: -4380 },
  { id: 'salary', title: 'Salary, Example Studio', date: '25 Nov', cents: 265000 },
  { id: 'transit', title: 'Monthly transit pass', date: '20 Nov', cents: -5800 },
  { id: 'power', title: 'Electricity bill', date: '15 Nov', cents: -6200 }
];

@Entry
@Component
struct Index {
  @State screen: BankPage = BankPage.Home;
  @State search: string = '';
  @State name: string = '';
  @State iban: string = '';
  @State amount: string = '';
  @State reference: string = '';
  @State nameError: string = '';
  @State ibanError: string = '';
  @State amountError: string = '';

  onBackPress(): boolean {
    if (this.screen === BankPage.Home) {
      return false;
    }
    if (this.screen === BankPage.Review) {
      this.screen = BankPage.Form;
    } else {
      this.screen = BankPage.Home;
    }
    return true;
  }

  private newTransfer(): void {
    this.name = '';
    this.iban = '';
    this.amount = '';
    this.reference = '';
    this.nameError = '';
    this.ibanError = '';
    this.amountError = '';
    this.screen = BankPage.Form;
  }

  private review(): void {
    this.nameError = this.name.trim().length > 0 ? '' : 'Enter the recipient name.';
    this.ibanError = isValidIban(this.iban) ? '' : 'This IBAN is not valid. Check the digits.';
    this.amountError = parseAmountCents(this.amount) > 0 ? '' : 'Enter an amount above 0, for example 25.50.';
    if (this.nameError.length === 0 && this.ibanError.length === 0 && this.amountError.length === 0) {
      this.screen = BankPage.Review;
    }
  }

  private matches(query: string): Transaction[] {
    const needle = query.trim().toLowerCase();
    return TRANSACTIONS.filter((t: Transaction) => t.title.toLowerCase().includes(needle));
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
  Label(label: string) {
    Text(label).fontSize(14).fontWeight(FontWeight.Medium).fontColor(Theme.text)
  }

  @Builder
  HomeScreen() {
    Column({ space: 12 }) {
      Text('Demo Bank')
        .id('home_title')
        .fontSize(20)
        .fontWeight(FontWeight.Bold)
        .fontColor(Theme.text)
      Column({ space: 4 }) {
        Text('Current account balance').fontSize(14).fontColor(Theme.onAccent)
        Text(formatEuros(BALANCE_CENTS))
          .id('balance')
          .fontSize(30)
          .fontWeight(FontWeight.Bold)
          .fontColor(Theme.onAccent)
      }
      .alignItems(HorizontalAlign.Start)
      .width('100%')
      .padding(16)
      .borderRadius(12)
      .backgroundColor(Theme.accent)

      this.PrimaryButton('New transfer', 'new_transfer_button', () => this.newTransfer())

      TextInput({ text: this.search, placeholder: 'Search transactions' })
        .id('home_search')
        .accessibilityText('Search transactions')
        .type(InputType.Normal)
        .fontSize(15)
        .height(44)
        .backgroundColor(Theme.surface)
        .onChange((value: string) => {
          this.search = value;
        })

      if (this.matches(this.search).length === 0) {
        Text('No matching transactions').id('no_transactions').fontSize(14).fontColor(Theme.muted)
      }
      List() {
        ForEach(this.matches(this.search), (t: Transaction) => {
          ListItem() {
            Row({ space: 8 }) {
              Column({ space: 2 }) {
                Text(t.title).fontSize(14).fontColor(Theme.text)
                Text(t.date).fontSize(12).fontColor(Theme.muted)
              }
              .alignItems(HorizontalAlign.Start)
              .layoutWeight(1)
              Text(formatEuros(t.cents)).fontSize(14).fontWeight(FontWeight.Medium).fontColor(Theme.text)
            }
            .id(`transaction_${t.id}`)
            .width('100%')
            .padding(12)
            .backgroundColor(Theme.surface)
          }
        }, (t: Transaction) => t.id)
      }
      .id('transaction_list')
      .divider({ strokeWidth: 1, color: Theme.border })
      .align(Alignment.Top)
      .layoutWeight(1)
    }
    .alignItems(HorizontalAlign.Start)
    .width('100%')
    .layoutWeight(1)
    .padding(16)
  }

  @Builder
  FormScreen() {
    this.Header('New transfer', 'form_title', 'form_back', () => {
      this.screen = BankPage.Home;
    })
    Scroll() {
      Column({ space: 6 }) {
        this.Label('Recipient name')
        TextInput({ text: this.name, placeholder: 'Recipient name' })
          .id('field_name')
          .accessibilityText('Recipient name')
          .fontSize(15)
          .height(44)
          .maxLength(70)
          .backgroundColor(Theme.surface)
          .onChange((value: string) => {
            this.name = value;
            this.nameError = '';
          })
        // Inline on purpose: a @Builder parameter passed by value does not re-render.
        if (this.nameError.length > 0) {
          Text(this.nameError).id('error_name').fontSize(13).fontColor(Theme.error)
        }

        this.Label('IBAN')
        TextInput({ text: this.iban, placeholder: 'IBAN' })
          .id('field_iban')
          .accessibilityText('IBAN')
          .fontSize(15)
          .height(44)
          .maxLength(42)
          .backgroundColor(Theme.surface)
          .onChange((value: string) => {
            this.iban = value;
            this.ibanError = '';
          })
        if (this.ibanError.length > 0) {
          Text(this.ibanError).id('error_iban').fontSize(13).fontColor(Theme.error)
        }

        this.Label('Amount (EUR)')
        TextInput({ text: this.amount, placeholder: 'Amount (EUR)' })
          .id('field_amount')
          .accessibilityText('Amount (EUR)')
          .fontSize(15)
          .height(44)
          .maxLength(20)
          .backgroundColor(Theme.surface)
          .onChange((value: string) => {
            this.amount = value;
            this.amountError = '';
          })
        if (this.amountError.length > 0) {
          Text(this.amountError).id('error_amount').fontSize(13).fontColor(Theme.error)
        }

        this.Label('Reference')
        TextInput({ text: this.reference, placeholder: 'Reference (optional)' })
          .id('field_reference')
          .accessibilityText('Reference')
          .fontSize(15)
          .height(44)
          .maxLength(140)
          .backgroundColor(Theme.surface)
          .onChange((value: string) => {
            this.reference = value;
          })

        Blank().height(6)
        this.PrimaryButton('Review', 'review_button', () => this.review())
      }
      .alignItems(HorizontalAlign.Start)
      .width('100%')
      .padding({ left: 16, right: 16, top: 8, bottom: 16 })
    }
    .id('form_scroll')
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
    this.Header('Review transfer', 'review_title', 'review_back', () => {
      this.screen = BankPage.Form;
    })
    Scroll() {
      Column({ space: 16 }) {
        Column({ space: 14 }) {
          this.Detail('Recipient name', this.name.trim(), 'review_name')
          this.Detail('IBAN', formatIban(this.iban), 'review_iban')
          this.Detail('Amount', formatEuros(parseAmountCents(this.amount)), 'review_amount')
          this.Detail('Reference', this.reference.trim().length > 0 ? this.reference.trim() : 'None',
            'review_reference')
        }
        .width('100%')
        .padding(16)
        .borderRadius(12)
        .backgroundColor(Theme.surface)

        Text('Not sent yet. Nothing happens until you tap Confirm transfer.')
          .id('review_notice')
          .fontSize(14)
          .fontColor(Theme.muted)
          .width('100%')

        this.PrimaryButton('Confirm transfer', 'confirm_button', () => {
          this.screen = BankPage.Done;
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
      Text('Transfer confirmed')
        .id('done_title')
        .fontSize(24)
        .fontWeight(FontWeight.Bold)
        .fontColor(Theme.text)
      Text(`${formatEuros(parseAmountCents(this.amount))} to ${this.name.trim()}`)
        .id('done_summary')
        .fontSize(16)
        .fontColor(Theme.text)
        .textAlign(TextAlign.Center)
      Text('Demo only. No money was sent.').id('done_note').fontSize(14).fontColor(Theme.muted)
      this.PrimaryButton('Done', 'done_button', () => {
        this.screen = BankPage.Home;
      })
    }
    .justifyContent(FlexAlign.Center)
    .width('100%')
    .layoutWeight(1)
    .padding(24)
  }

  build() {
    Column() {
      this.Notice()
      if (this.screen === BankPage.Home) {
        this.HomeScreen()
      } else if (this.screen === BankPage.Form) {
        this.FormScreen()
      } else if (this.screen === BankPage.Review) {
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
