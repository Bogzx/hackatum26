// What the House Rules notification says. Counts only: no value ever goes into a notification.
export interface HouseFacts {
  on: boolean;
  hidden: number; // values hidden in the last finished task; -1 when none has finished since the app started
  saved: number; // values the owner saved; -1 when they could not be read
}

export interface StatusView {
  on: boolean;
  title: string;
  body: string;
  switchLabel: string;
}

export function valueCount(n: number): string {
  return n === 1 ? '1 value' : `${n} values`;
}

export function statusView(facts: HouseFacts): StatusView {
  const parts: string[] = [
    facts.hidden < 0 ? 'No task yet' : `${valueCount(facts.hidden)} hidden this task`
  ];
  if (facts.saved >= 0) {
    parts.push(`vault: ${valueCount(facts.saved)}`);
  }
  return {
    on: facts.on,
    title: facts.on ? 'House Rules on' : 'House Rules off',
    body: parts.join(' · '),
    switchLabel: facts.on ? 'Turn off' : 'Turn on'
  };
}
