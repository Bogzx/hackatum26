import { CONTACTS, ChatStore, Contact, MAX_TEXT_LENGTH, Message, PHOTO_INVOICE, REVISION_KEY } from '../model/ChatStore';
import { randomDemoIban } from '../model/DemoIban';
import { Theme } from '../model/Theme';

function two(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

// Local wall-clock time; older messages also show the date.
function stamp(time: number): string {
  const d = new Date(time);
  const clock = `${two(d.getHours())}:${two(d.getMinutes())}`;
  return d.toDateString() === new Date().toDateString() ? clock : `${two(d.getDate())}.${two(d.getMonth() + 1)}. ${clock}`;
}

@Entry
@Component
struct Index {
  @StorageProp(REVISION_KEY) @Watch('onMessages') revision: number = 0;
  @State openId: string = ''; // empty = conversation list
  @State draft: string = '';
  @State demoOpen: boolean = false;
  @State demoText: string = '';
  private scroller: Scroller = new Scroller();

  onMessages(): void {
    // Wait for the new bubble to be laid out before scrolling to it.
    setTimeout(() => {
      this.scroller.scrollEdge(Edge.Bottom);
    }, 50);
  }

  onBackPress(): boolean {
    if (this.openId.length === 0) {
      return false;
    }
    this.close();
    return true;
  }

  private close(): void {
    this.openId = '';
    this.draft = '';
    this.demoText = '';
    this.demoOpen = false;
  }

  private contactName(): string {
    const found = CONTACTS.find((c: Contact) => c.id === this.openId);
    return found === undefined ? '' : found.name;
  }

  // The revision argument makes ArkUI re-read the store after a change.
  private thread(contact: string, revision: number): Message[] {
    return ChatStore.thread(contact);
  }

  private last(contact: string, revision: number): string {
    const messages = ChatStore.thread(contact);
    if (messages.length === 0) {
      return '';
    }
    const message = messages[messages.length - 1];
    return message.image !== undefined ? 'Photo' : message.text;
  }

  private lastTime(contact: string, revision: number): string {
    const messages = ChatStore.thread(contact);
    return messages.length === 0 ? '' : stamp(messages[messages.length - 1].time);
  }

  private send(): void {
    if (ChatStore.add(this.openId, false, this.draft)) {
      this.draft = '';
    }
  }

  // Puts a made-up IBAN that passes Demo Bank's check into the demo message, so a judge can invent the rest.
  private insertDemoIban(): void {
    const text = this.demoText.trimEnd();
    this.demoText = (text.length > 0 ? text + ' ' : '') + randomDemoIban(Math.random);
  }

  private receivePhoto(): void {
    if (ChatStore.addPhoto(this.openId, PHOTO_INVOICE)) {
      this.demoOpen = false;
    }
  }

  private receive(): void {
    if (ChatStore.add(this.openId, true, this.demoText)) {
      this.demoText = '';
      this.demoOpen = false;
    }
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
  ListScreen() {
    Text('Chats')
      .id('list_title')
      .fontSize(24)
      .fontWeight(FontWeight.Bold)
      .fontColor(Theme.text)
      .width('100%')
      .padding(16)
    List() {
      ForEach(CONTACTS, (contact: Contact) => {
        ListItem() {
          Row({ space: 12 }) {
            Text(contact.initials)
              .fontSize(15)
              .fontColor(Theme.onAccent)
              .backgroundColor(Theme.accent)
              .textAlign(TextAlign.Center)
              .width(44)
              .height(44)
              .borderRadius(22)
            Column({ space: 4 }) {
              Row() {
                Text(contact.name).fontSize(16).fontWeight(FontWeight.Medium).fontColor(Theme.text).layoutWeight(1)
                Text(this.lastTime(contact.id, this.revision)).fontSize(12).fontColor(Theme.muted)
              }.width('100%')
              Text(this.last(contact.id, this.revision))
                .fontSize(14)
                .fontColor(Theme.muted)
                .maxLines(1)
                .textOverflow({ overflow: TextOverflow.Ellipsis })
                .width('100%')
            }.layoutWeight(1)
          }
          .id(`conversation_${contact.id}`)
          .width('100%')
          .padding({ left: 16, right: 16, top: 14, bottom: 14 })
          .backgroundColor(Theme.surface)
          .onClick(() => {
            this.openId = contact.id;
            this.onMessages();
          })
        }
      }, (contact: Contact) => contact.id)
    }
    .id('conversation_list')
    .divider({ strokeWidth: 1, color: Theme.border })
    .layoutWeight(1)
    .width('100%')
    .align(Alignment.Top)
  }

  @Builder
  ThreadScreen() {
    Row({ space: 8 }) {
      Button('‹ Chats')
        .id('back_button')
        .fontSize(15)
        .fontColor(Theme.accent)
        .backgroundColor(Color.Transparent)
        .padding({ left: 8, right: 8 })
        .onClick(() => this.close())
      Text(this.contactName())
        .id('thread_title')
        .fontSize(18)
        .fontWeight(FontWeight.Bold)
        .fontColor(Theme.text)
        .maxLines(1)
        .layoutWeight(1)
      Button('DEMO')
        .id('demo_toggle')
        .accessibilityText('Demo control: add incoming message')
        .fontSize(13)
        .height(32)
        .fontColor(Theme.demoText)
        .backgroundColor(Theme.demo)
        .onClick(() => {
          this.demoOpen = !this.demoOpen;
        })
    }
    .width('100%')
    .padding({ left: 8, right: 12, top: 8, bottom: 8 })
    .backgroundColor(Theme.surface)

    if (this.demoOpen) {
      Column({ space: 8 }) {
        Text(`DEMO: add an incoming message from ${this.contactName()}`)
          .fontSize(13)
          .fontColor(Theme.demoText)
          .width('100%')
        TextArea({ text: this.demoText, placeholder: 'Incoming message text' })
          .id('demo_input')
          .accessibilityText('Demo incoming message text')
          .fontSize(14)
          .height(88)
          .maxLength(MAX_TEXT_LENGTH)
          .backgroundColor(Theme.surface)
          .onChange((value: string) => {
            this.demoText = value;
          })
        Button('DEMO: valid random IBAN')
          .id('demo_iban')
          .fontSize(14)
          .height(36)
          .width('100%')
          .fontColor(Theme.demoText)
          .backgroundColor(Theme.surface)
          .onClick(() => this.insertDemoIban())
        Button('Add incoming message')
          .id('demo_add')
          .fontSize(14)
          .height(36)
          .width('100%')
          .fontColor(Theme.onAccent)
          .backgroundColor(Theme.demoText)
          .onClick(() => this.receive())
        Button('DEMO: send the invoice photo')
          .id('demo_photo')
          .fontSize(14)
          .height(36)
          .width('100%')
          .fontColor(Theme.demoText)
          .backgroundColor(Theme.surface)
          .onClick(() => this.receivePhoto())
      }
      .width('100%')
      .padding(12)
      .backgroundColor(Theme.demo)
    }

    List({ space: 8, scroller: this.scroller, initialIndex: this.thread(this.openId, this.revision).length - 1 }) {
      ForEach(this.thread(this.openId, this.revision), (message: Message, index: number) => {
        ListItem() {
          Column({ space: 4 }) {
            Column({ space: 4 }) {
              if (message.image === PHOTO_INVOICE) {
                Image($r('app.media.invoice_demo'))
                  .id(`photo_${index}`)
                  .accessibilityText('Photo')
                  .width(300)
                  .aspectRatio(600 / 760)
                  .objectFit(ImageFit.Contain)
                  .borderRadius(8)
              }
              if (message.text.length > 0) {
                Text(message.text).id(`message_${index}`).fontSize(15).fontColor(Theme.text)
              }
              Text(stamp(message.time)).fontSize(11).fontColor(Theme.muted)
            }
            .alignItems(HorizontalAlign.Start)
            .padding({ left: 12, right: 12, top: 8, bottom: 8 })
            .borderRadius(14)
            .backgroundColor(message.incoming ? Theme.surface : Theme.outgoing)
            .constraintSize({ maxWidth: message.image !== undefined ? '100%' : '82%' })
          }
          .width('100%')
          .alignItems(message.incoming ? HorizontalAlign.Start : HorizontalAlign.End)
        }
      }, (message: Message, index: number) => `${this.openId}_${index}_${message.time}`)
    }
    .id('message_list')
    .layoutWeight(1)
    .width('100%')
    .padding({ left: 12, right: 12, top: 8, bottom: 8 })

    Row({ space: 8 }) {
      TextInput({ text: this.draft, placeholder: 'Message' })
        .id('composer_input')
        .accessibilityText('Message')
        .fontSize(15)
        .height(44)
        .maxLength(MAX_TEXT_LENGTH)
        .layoutWeight(1)
        .onChange((value: string) => {
          this.draft = value;
        })
        .onSubmit(() => this.send())
      Button('Send')
        .id('send_button')
        .fontSize(15)
        .height(44)
        .fontColor(Theme.onAccent)
        .backgroundColor(Theme.accent)
        .onClick(() => this.send())
    }
    .width('100%')
    .padding(8)
    .backgroundColor(Theme.surface)
  }

  build() {
    Column() {
      this.Notice()
      if (this.openId.length === 0) {
        this.ListScreen()
      } else {
        this.ThreadScreen()
      }
    }
    .width('100%')
    .height('100%')
    .backgroundColor(Theme.background)
  }
}
