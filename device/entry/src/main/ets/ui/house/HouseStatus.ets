// What the House Rules notification says. Counts only: no value ever goes into a notification.
export interface HouseFacts {
  on: boolean; // the mode of the running task, or the switch between tasks
  next: boolean; // the switch: differs from `on` while a task runs, and then applies from the next task
  hidden: number; // values hidden in the last finished task; -1 when none has finished since the app started
  saved: number; // values the owner saved; -1 when they could not be read
  waiting: boolean; // a question or an approval waits for the owner
}

export interface StatusView {
  on: boolean;
  next: boolean; // where the button sends the switch from here
  title: string;
  body: string;
  switchLabel: string;
}

export function valueCount(n: number): string {
  return n === 1 ? '1 value' : `${n} values`;
}

export function statusView(facts: HouseFacts): StatusView {
  const parts: string[] = [
    facts.on !== facts.next ? `Next task: ${facts.next ? 'on' : 'off'}`
      : facts.waiting ? 'Waiting for you'
      : facts.hidden < 0 ? 'No task yet' : `${facts.hidden} hidden this task`
  ];
  if (facts.saved >= 0) {
    parts.push(`${facts.saved} saved`);
  }
  return {
    on: facts.on,
    next: facts.next,
    title: facts.on ? 'House Rules on' : 'House Rules off',
    body: parts.join(' · '),
    switchLabel: facts.next ? 'Turn off' : 'Turn on'
  };
}

// One refusal, as the shade shows it: the kind of value and the app it was going into, never the value.
export interface RefusalView {
  title: string;
  body: string;
}

// A control only the owner presses (it pays, buys or deletes) is not a blocked value: no value was involved.
export function refusalView(valueKind: string, app: string, control: string = ''): RefusalView {
  if (control.length > 0) {
    return { title: `Only you can press ${control}`, body: `House Rules left it to you in ${app}` };
  }
  return { title: 'House Rules blocked a value', body: `${valueKind} going into ${app}` };
}
