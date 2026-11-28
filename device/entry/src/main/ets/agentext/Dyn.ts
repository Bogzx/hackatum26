// Calls that the public SDK does not declare for this context. Kept in one .ts file so the ArkTS
// checker stays strict everywhere else. Each returns a short result string for the probe log.

export async function tryContextStartAbility(ctx: object, bundleName: string, abilityName: string): Promise<string> {
  const c = ctx as any;
  if (typeof c.startAbility !== 'function') {
    return 'no startAbility on context';
  }
  try {
    await c.startAbility({ bundleName: bundleName, abilityName: abilityName });
    return 'ok';
  } catch (e) {
    return 'err ' + JSON.stringify(e);
  }
}

export function contextMethods(ctx: object): string {
  const names: string[] = [];
  let o: any = ctx;
  while (o) {
    for (const k of Object.getOwnPropertyNames(o)) {
      if (names.indexOf(k) < 0) {
        names.push(k);
      }
    }
    o = Object.getPrototypeOf(o);
  }
  return names.join(',');
}

export async function tryNapi(module: string, fn: string, args: any[]): Promise<string> {
  try {
    const m = (globalThis as any).requireNapi(module);
    if (!m) {
      return 'requireNapi returned nothing';
    }
    if (typeof m[fn] !== 'function') {
      return 'no ' + fn + ' in ' + module + ': ' + Object.keys(m).join(',');
    }
    const r = await m[fn](...args);
    return 'ok ' + JSON.stringify(r).slice(0, 1500);
  } catch (e) {
    return 'err ' + JSON.stringify(e) + ' ' + String(e);
  }
}
