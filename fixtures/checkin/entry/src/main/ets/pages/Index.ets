import { BOOKING, GuestCheck, checkGuest } from '../model/Checkin';
import { Theme } from '../model/Theme';

enum CheckinPage {
  Booking,
  Form,
  Review,
  Done
}

@Entry
@Component
struct Index {
  @State screen: CheckinPage = CheckinPage.Booking;
  @State firstName: string = '';
  @State surname: string = '';
  @State birthDate: string = '';
  @State nationality: string = '';
  @State documentNumber: string = '';
  @State address: string = '';
  @State missing: string[] = [];

  onBackPress(): boolean {
    if (this.screen === CheckinPage.Booking) {
      return false;
    }
    if (this.screen === CheckinPage.Review) {
      this.screen = CheckinPage.Form;
    } else if (this.screen === CheckinPage.Form) {
      this.screen = CheckinPage.Booking;
    } else {
      this.startOver();
    }
    return true;
  }

  private startOver(): void {
    this.firstName = '';
    this.surname = '';
    this.birthDate = '';
    this.nationality = '';
    this.documentNumber = '';
    this.address = '';
    this.missing = [];
    this.screen = CheckinPage.Booking;
  }

  private review(): void {
    const check: GuestCheck = checkGuest({
      firstName: this.firstName, surname: this.surname, birthDate: this.birthDate, nationality: this.nationality,
      documentNumber: this.documentNumber, address: this.address
    });
    this.missing = check.missing;
    if (check.kind === 'ok') {
      this.screen = CheckinPage.Review;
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
  Detail(label: string, value: string, valueId: string) {
    Column({ space: 2 }) {
      Text(label).fontSize(12).fontColor(Theme.muted)
      Text(value).id(valueId).fontSize(16).fontColor(Theme.text)
    }
    .alignItems(HorizontalAlign.Start)
    .width('100%')
  }

  @Builder
  BookingScreen() {
    Text('Demo Check-in')
      .id('checkin_title')
      .fontSize(22)
      .fontWeight(FontWeight.Bold)
      .fontColor(Theme.text)
      .width('100%')
      .padding({ left: 16, right: 16, top: 12, bottom: 4 })
    Text('Online check-in for your stay')
      .fontSize(14)
      .fontColor(Theme.muted)
      .width('100%')
      .padding({ left: 16, right: 16, bottom: 8 })
    Column({ space: 14 }) {
      this.Detail('Hotel', BOOKING.hotel, 'booking_hotel')
      this.Detail('Stay', BOOKING.nights, 'booking_nights')
      this.Detail('Room', BOOKING.room, 'booking_room')
      this.Detail('Booking reference', BOOKING.reference, 'booking_reference')
    }
    .width('100%')
    .padding(16)
    .backgroundColor(Theme.surface)
    Blank().layoutWeight(1)
    Column({ space: 8 }) {
      Text('Check in now and skip the front desk queue.')
        .fontSize(14)
        .fontColor(Theme.muted)
        .width('100%')
      this.PrimaryButton('Start check-in', 'start_button', () => {
        this.screen = CheckinPage.Form;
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
  FormScreen() {
    this.Header('Guest details', 'form_title', 'form_back', () => {
      this.screen = CheckinPage.Booking;
    })
    Scroll() {
      Column({ space: 6 }) {
        Text('As printed on your ID card or passport.')
          .fontSize(13)
          .fontColor(Theme.muted)
          .margin({ bottom: 4 })

        this.Label('Given names')
        TextInput({ text: this.firstName, placeholder: 'Given names' })
          .id('field_first')
          .accessibilityText('Given names')
          .fontSize(15)
          .height(44)
          .maxLength(60)
          .backgroundColor(Theme.surface)
          .onChange((value: string) => {
            this.firstName = value;
            this.forget('first');
          })
        // Inline on purpose: a @Builder parameter passed by value does not re-render.
        if (this.isMissing('first')) {
          Text('Enter your given names.').id('error_first').fontSize(13).fontColor(Theme.error)
        }

        this.Label('Surname')
        TextInput({ text: this.surname, placeholder: 'Surname' })
          .id('field_surname')
          .accessibilityText('Surname')
          .fontSize(15)
          .height(44)
          .maxLength(60)
          .backgroundColor(Theme.surface)
          .onChange((value: string) => {
            this.surname = value;
            this.forget('surname');
          })
        if (this.isMissing('surname')) {
          Text('Enter your surname.').id('error_surname').fontSize(13).fontColor(Theme.error)
        }

        this.Label('Date of birth')
        TextInput({ text: this.birthDate, placeholder: 'Date of birth (DD.MM.YYYY)' })
          .id('field_birth')
          .accessibilityText('Date of birth')
          .fontSize(15)
          .height(44)
          .maxLength(10)
          .backgroundColor(Theme.surface)
          .onChange((value: string) => {
            this.birthDate = value;
            this.forget('birth');
          })
        if (this.isMissing('birth')) {
          Text('Enter the date as DD.MM.YYYY.').id('error_birth').fontSize(13).fontColor(Theme.error)
        }

        this.Label('Nationality')
        TextInput({ text: this.nationality, placeholder: 'Nationality' })
          .id('field_nationality')
          .accessibilityText('Nationality')
          .fontSize(15)
          .height(44)
          .maxLength(40)
          .backgroundColor(Theme.surface)
          .onChange((value: string) => {
            this.nationality = value;
            this.forget('nationality');
          })
        if (this.isMissing('nationality')) {
          Text('Enter your nationality.').id('error_nationality').fontSize(13).fontColor(Theme.error)
        }

        this.Label('Document number')
        TextInput({ text: this.documentNumber, placeholder: 'ID card or passport number' })
          .id('field_document')
          .accessibilityText('Document number')
          .fontSize(15)
          .height(44)
          .maxLength(20)
          .backgroundColor(Theme.surface)
          .onChange((value: string) => {
            this.documentNumber = value;
            this.forget('document');
          })
        if (this.isMissing('document')) {
          Text('Enter the number of your ID card or passport.').id('error_document').fontSize(13)
            .fontColor(Theme.error)
        }

        this.Label('Home address')
        TextInput({ text: this.address, placeholder: 'Street, number, post code and city' })
          .id('field_address')
          .accessibilityText('Home address')
          .fontSize(15)
          .height(44)
          .maxLength(100)
          .backgroundColor(Theme.surface)
          .onChange((value: string) => {
            this.address = value;
            this.forget('address');
          })
        if (this.isMissing('address')) {
          Text('Enter your home address.').id('error_address').fontSize(13).fontColor(Theme.error)
        }

        Blank().height(6)
        this.PrimaryButton('Review check-in', 'review_button', () => this.review())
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
  ReviewScreen() {
    this.Header('Review check-in', 'review_title', 'review_back', () => {
      this.screen = CheckinPage.Form;
    })
    Scroll() {
      Column({ space: 16 }) {
        Column({ space: 14 }) {
          this.Detail('Guest', `${this.firstName.trim()} ${this.surname.trim()}`, 'review_name')
          this.Detail('Date of birth', this.birthDate.trim(), 'review_birth')
          this.Detail('Nationality', this.nationality.trim(), 'review_nationality')
          this.Detail('Document number', this.documentNumber.trim(), 'review_document')
          this.Detail('Home address', this.address.trim(), 'review_address')
        }
        .width('100%')
        .padding(16)
        .borderRadius(12)
        .backgroundColor(Theme.surface)

        Text(`${BOOKING.hotel} · ${BOOKING.reference}`)
          .id('review_booking')
          .fontSize(14)
          .fontColor(Theme.muted)
          .width('100%')
        Text('Not sent yet. Only you can confirm this check-in.')
          .id('review_notice')
          .fontSize(14)
          .fontColor(Theme.muted)
          .width('100%')

        this.PrimaryButton('Confirm check-in', 'confirm_button', () => {
          this.screen = CheckinPage.Done;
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
      Text('Checked in')
        .id('done_title')
        .fontSize(24)
        .fontWeight(FontWeight.Bold)
        .fontColor(Theme.text)
      Text(`${BOOKING.hotel}, ${BOOKING.nights}`)
        .id('done_summary')
        .fontSize(16)
        .fontColor(Theme.text)
        .textAlign(TextAlign.Center)
      Text('Demo only. Nothing was sent.').id('done_note').fontSize(14).fontColor(Theme.muted)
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
      if (this.screen === CheckinPage.Booking) {
        this.BookingScreen()
      } else if (this.screen === CheckinPage.Form) {
        this.FormScreen()
      } else if (this.screen === CheckinPage.Review) {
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
