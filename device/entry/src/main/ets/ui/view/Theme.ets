// The app's colours; light and dark values are in resources/{base,dark}/element/color.json.
export class Theme {
  static readonly background: Resource = $r('app.color.hr_background');
  static readonly surface: Resource = $r('app.color.hr_surface');
  static readonly text: Resource = $r('app.color.hr_text');
  static readonly muted: Resource = $r('app.color.hr_muted');
  static readonly border: Resource = $r('app.color.hr_border');
  static readonly accent: Resource = $r('app.color.hr_accent');
  static readonly onAccent: Resource = $r('app.color.hr_on_accent');
  static readonly warning: Resource = $r('app.color.hr_warning');
  static readonly warningSurface: Resource = $r('app.color.hr_warning_surface');
  static readonly danger: Resource = $r('app.color.hr_danger');
  static readonly dangerSurface: Resource = $r('app.color.hr_danger_surface');
  static readonly onDanger: Resource = $r('app.color.hr_on_danger');
  static readonly successSurface: Resource = $r('app.color.hr_success_surface');
  static readonly scrim: Resource = $r('app.color.hr_scrim');
  static readonly online: Resource = $r('app.color.hr_online');
  static readonly offline: Resource = $r('app.color.hr_offline');
  static readonly disabled: Resource = $r('app.color.hr_disabled');
  static readonly radius: number = 12;
}
