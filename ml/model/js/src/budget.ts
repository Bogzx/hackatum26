// A harmless-words budget argument: a count, "floor" (the floor's own count: matched over-masking) or "floor+N".
export type Budget = { kind: 'ok'; budget: number } | { kind: 'invalid'; arg: string };

export function parseBudget(arg: string, floorHidden: number): Budget {
  const m = /^(?:floor(?:\+(\d+))?|(\d+))$/.exec(arg);
  if (m === null) {
    return { kind: 'invalid', arg: arg };
  }
  return { kind: 'ok', budget: m[2] !== undefined ? Number(m[2]) : floorHidden + Number(m[1] ?? '0') };
}
