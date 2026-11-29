import { common } from '@kit.AbilityKit';
import { LengthMetrics } from '@kit.ArkUI';
import { MAX_SECRET_CHARS, SECRET_KINDS, SecretFailure, SecretKind } from '../../vault/OwnerSecrets';
import { PictureTextRow } from '../pictures/PictureTextRow';
import { Strings } from '../strings';
import { Theme } from '../view/Theme';
import { photoImport, PhotoImportModel } from '../../vault/PhotoImportModel';
import { PickedPhotoSource } from '../../vault/PhotoSource';
import { PhotoImportScreen } from '../../vault/PhotoImportScreen';
import { DetailRow, DetailsModel, detailsModel } from './DetailsModel';

function kindName(kind: SecretKind): string {
  switch (kind) {
    case 'name':
      return 'Name';
    case 'iban':
      return 'IBAN';
    case 'address':
      return 'Address';
    case 'phone':
      return 'Phone';
    case 'detail':
      return 'Detail';
    default:
      return 'Email';
  }
}

function inputType(kind: SecretKind): InputType {
  if (kind === 'phone') {
    return InputType.PhoneNumber;
  }
  return kind === 'email' ? InputType.Email : InputType.Normal;
}

function failureText(reason: SecretFailure): string {
  switch (reason) {
    case 'empty':
      return 'The value is empty.';
    case 'too_long':
      return `At most ${MAX_SECRET_CHARS} characters.`;
    case 'unavailable':
      return 'Secure storage is not available.';
    case 'locked':
      return 'Unlock the phone, then try again.';
    case 'denied':
      return 'Secure storage refused this app.';
    default:
      return 'Secure storage failed.';
  }
}

@ComponentV2
export struct DetailsScreen {
  @Local model: DetailsModel = detailsModel;
  @Local photo: PhotoImportModel = photoImport;

  // What an import saved shows in the list when the import closes.
  @Monitor('photo.phase')
  photoChanged(): void {
    if (this.photo.phase === 'closed' && this.model.open) {
      this.model.load();
    }
  }

  private noticeText(): string {
    switch (this.model.notice) {
      case 'saved':
        return Strings.saved;
      case 'not_saved':
        return `${Strings.notSaved} ${failureText(this.model.reason)}`;
      case 'not_removed':
        return `${Strings.notRemoved} ${failureText(this.model.reason)}`;
      default:
        return '';
    }
  }

  @Builder
  Form() {
    Column({ space: 10 }) {
      Flex({ wrap: FlexWrap.Wrap, space: { main: LengthMetrics.vp(6), cross: LengthMetrics.vp(6) } }) {
        ForEach(SECRET_KINDS, (kind: SecretKind) => {
          Button(kindName(kind))
            .id(`detail_kind_${kind}`)
            .fontSize(13)
            .height(32)
            .padding({ left: 8, right: 8 })
            .fontColor(this.model.kind === kind ? Theme.onAccent : Theme.text)
            .backgroundColor(this.model.kind === kind ? Theme.accent : Theme.background)
            .accessibilitySelected(this.model.kind === kind)
            .onClick(() => this.model.select(kind))
        }, (kind: SecretKind) => kind)
      }

      TextInput({ text: this.model.draft, placeholder: kindName(this.model.kind) })
        .id('detail_input')
        .accessibilityText(kindName(this.model.kind))
        .type(inputType(this.model.kind))
        .fontSize(15)
        .fontColor(Theme.text)
        .placeholderColor(Theme.muted)
        .backgroundColor(Theme.background)
        .borderRadius(Theme.radius)
        .height(44)
        .maxLength(MAX_SECRET_CHARS)
        .onChange((value: string) => {
          this.model.edit(value);
        })
        .onSubmit(() => {
          this.model.save();
        })

      Button(this.model.notice === 'saving' ? Strings.saving : Strings.save)
        .id('detail_save')
        .fontSize(16)
        .height(44)
        .width('100%')
        .fontColor(this.model.canSave() ? Theme.onAccent : Theme.muted)
        .backgroundColor(this.model.canSave() ? Theme.accent : Theme.disabled)
        .enabled(this.model.canSave())
        .onClick(() => {
          this.model.save();
        })

      if (this.noticeText().length > 0) {
        Text(this.noticeText())
          .id('detail_notice')
          .fontSize(13)
          .fontColor(this.model.notice === 'saved' ? Theme.accent : Theme.danger)
      }
    }
    .alignItems(HorizontalAlign.Start)
    .width('100%')
    .padding({ left: 16, right: 16, top: 12, bottom: 12 })
    .backgroundColor(Theme.surface)
    .border({ width: { bottom: 1 }, color: Theme.border })
  }

  @Builder
  Saved(row: DetailRow) {
    Row({ space: 4 }) {
      Column({ space: 2 }) {
        Text(row.kind === 'detail' && row.label.length > 0 ? row.label : kindName(row.kind)).fontSize(12).fontColor(Theme.muted)
        Text(row.text()).id(`${row.key}_value`).fontSize(15).fontColor(Theme.text)
      }
      .alignItems(HorizontalAlign.Start)
      .layoutWeight(1)

      Button(row.shown ? Strings.hide : Strings.show)
        .id(`${row.key}_show`)
        .accessibilityText(`${row.shown ? Strings.hide : Strings.show} ${kindName(row.kind)}`)
        .fontSize(13)
        .height(40)
        .padding({ left: 8, right: 8 })
        .fontColor(Theme.accent)
        .backgroundColor(Color.Transparent)
        .onClick(() => this.model.toggle(row.key))
      Button(row.removing ? Strings.confirmRemove : Strings.remove)
        .id(`${row.key}_remove`)
        .accessibilityText(`${row.removing ? Strings.confirmRemove : Strings.remove} ${kindName(row.kind)}`)
        .fontSize(13)
        .height(40)
        .padding({ left: 8, right: 8 })
        .fontColor(row.removing ? Theme.onDanger : Theme.danger)
        .backgroundColor(row.removing ? Theme.danger : Color.Transparent)
        .onClick(() => {
          this.model.remove(row.key);
        })
    }
    .width('100%')
    .padding({ left: 12, right: 4, top: 8, bottom: 8 })
    .backgroundColor(Theme.surface)
    .borderRadius(Theme.radius)
  }

  @Builder
  SavedList() {
    if (this.model.list === 'loading') {
      LoadingProgress().id('detail_loading').width(32).height(32).color(Theme.accent).margin({ top: 24 })
    } else if (this.model.list === 'failed') {
      Column({ space: 12 }) {
        Text(Strings.detailsUnreadable).id('detail_load_failed').fontSize(14).fontColor(Theme.danger)
        Button(Strings.retry)
          .id('detail_retry')
          .fontSize(14)
          .height(40)
          .fontColor(Theme.text)
          .backgroundColor(Theme.surface)
          .border({ width: 1, color: Theme.border })
          .onClick(() => {
            this.model.show();
          })
      }.padding({ top: 24 })
    } else if (this.model.rows.length === 0) {
      Text(Strings.nothingSaved).id('detail_empty').fontSize(14).fontColor(Theme.muted).padding({ top: 24 })
    } else {
      List({ space: 8 }) {
        ForEach(this.model.rows, (row: DetailRow) => {
          ListItem() {
            this.Saved(row)
          }
        }, (row: DetailRow) => `${row.key}:${row.shown}:${row.removing}`)
      }
      .id('detail_list')
      .width('100%')
      .height('100%')
      .padding({ left: 12, right: 12, top: 8, bottom: 8 })
    }
  }

  build() {
    if (this.photo.isOpen()) {
      PhotoImportScreen()
    } else {
      this.Details()
    }
  }

  @Builder
  Details() {
    Column() {
      Column({ space: 4 }) {
        Row({ space: 4 }) {
          Button(Strings.back)
            .id('detail_back')
            .fontSize(14)
            .height(40)
            .padding({ left: 0, right: 8 })
            .fontColor(Theme.accent)
            .backgroundColor(Color.Transparent)
            .onClick(() => this.model.close())
          Text(Strings.myDetails).id('detail_title').fontSize(20).fontWeight(FontWeight.Bold).fontColor(Theme.text)
        }
        Text(Strings.detailsHint).id('detail_hint').fontSize(13).fontColor(Theme.muted)
        Button('Add from photo')
          .id('detail_from_photo')
          .fontSize(14)
          .height(36)
          .padding({ left: 0, right: 8 })
          .fontColor(Theme.accent)
          .backgroundColor(Color.Transparent)
          .onClick(() => {
            photoImport.start(new PickedPhotoSource(this.getUIContext().getHostContext() as common.Context));
          })
      }
      .alignItems(HorizontalAlign.Start)
      .width('100%')
      .padding({ left: 16, right: 16, top: 10, bottom: 4 })
      .backgroundColor(Theme.surface)

      this.Form()

      Column() {
        this.SavedList()
      }
      .width('100%')
      .layoutWeight(1)

      PictureTextRow()
    }
    .width('100%')
    .height('100%')
    .backgroundColor(Theme.background)
  }
}
