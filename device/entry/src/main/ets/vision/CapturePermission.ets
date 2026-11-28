import { abilityAccessCtrl, bundleManager, common, Permissions } from '@kit.AbilityKit';

// CUSTOM_SCREEN_CAPTURE is user_grant: the phone asks the user once, from a UIAbility (the agent app's window).
// The accessibility extension shares the app's token, so a grant here lets the extension capture.
export const CAPTURE_PERMISSION: Permissions = 'ohos.permission.CUSTOM_SCREEN_CAPTURE';

export type CaptureGrant = 'granted' | 'denied';

export function captureGranted(): boolean {
  const info = bundleManager.getBundleInfoForSelfSync(bundleManager.BundleFlag.GET_BUNDLE_INFO_WITH_APPLICATION);
  const status = abilityAccessCtrl.createAtManager().checkAccessTokenSync(info.appInfo.accessTokenId,
    CAPTURE_PERMISSION);
  return status === abilityAccessCtrl.GrantStatus.PERMISSION_GRANTED;
}

// Shows the system dialog unless the permission is already granted.
export async function requestCapture(ctx: common.UIAbilityContext): Promise<CaptureGrant> {
  if (captureGranted()) {
    return 'granted';
  }
  const r = await abilityAccessCtrl.createAtManager().requestPermissionsFromUser(ctx, [CAPTURE_PERMISSION]);
  return r.authResults.length > 0 && r.authResults[0] === 0 ? 'granted' : 'denied';
}
