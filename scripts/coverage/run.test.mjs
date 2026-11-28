// Checks the parts of the coverage driver that decide pass, fail and where a task failed, on real formats: session
// files the gateway recorded during coverage runs on the emulator (testdata/*-run.jsonl), the e2e driver's raw and
// masked golden-path recordings, and the node list the driver reads from `oniro-app dump layout` after a task.
//   node --test scripts/coverage/*.test.mjs
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseLayout } from '../e2e/golden.mjs';
import {
  firstStartDialog,
  homeAbility,
  installedBundles,
  onPhone,
  stageApps,
  mediaUri,
  parseArgs,
  missingTexts,
  missingWholeTexts,
  presentTexts,
  privateCounts,
  runMarker,
  runnerEndOf,
  selectTasks,
  stepsOf,
  switchState,
  unlockWith,
  withMarker,
} from './run.mjs';

const data = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const records = (path) => data(path).trim().split('\n').map((line) => JSON.parse(line));
const TASKS = JSON.parse(data('./tasks.json'));

test('a step the phone refused is reported as where the task failed, with the screen the model saw', () => {
  const { failure } = stepsOf(records('./testdata/refused-run.jsonl'), 'planner_error');
  assert.equal(failure.step, 4);
  assert.match(failure.what, /^type refused: denied/);
  assert.ok(failure.screen.some((line) => line.startsWith('39 TextArea')), failure.screen.join('\n'));
});

test('a run whose steps all worked and that ended done has no failure', () => {
  const { steps, failure } = stepsOf(records('./testdata/done-run.jsonl'), 'done');
  assert.equal(failure, undefined);
  assert.equal(steps.at(-1).action.type, 'done');
});

test('a run whose steps all worked but that did not end done fails at its last step', () => {
  const { steps, failure } = stepsOf(records('./testdata/done-run.jsonl'), 'quiet');
  assert.equal(failure.step, steps.at(-1).step);
  assert.equal(failure.what, 'task ended quiet');
});

test('private values are found in a raw recording and not in a masked one', () => {
  const values = ['Maria Nowak', 'DE89 3704 0044 0532 0130 00'];
  const raw = privateCounts(data('../e2e/testdata/raw-run.jsonl'), values);
  const masked = privateCounts(data('../e2e/testdata/masked-run.jsonl'), values);
  assert.ok(raw['Maria Nowak'] > 0 && raw['DE89 3704 0044 0532 0130 00'] > 0, JSON.stringify(raw));
  assert.deepEqual(masked, { 'Maria Nowak': 0, 'DE89 3704 0044 0532 0130 00': 0 });
});

test('a phone number the app reformatted still counts as reaching the gateway', () => {
  // Contacts shows the typed +49 151 2345 6789 as +49 1512 3456789.
  assert.equal(privateCounts(data('./testdata/contacts-detail-nodes.json'), ['3456789'])['3456789'], 1);
});

test('the saved contact page shows the expected texts and a wrong name is reported missing', () => {
  const nodes = JSON.parse(data('./testdata/contacts-detail-nodes.json'));
  assert.deepEqual(missingTexts(nodes, ['Ana Kovač', '3456789']), []);
  assert.deepEqual(missingTexts(nodes, ['Maria Nowak']), ['Maria Nowak']);
});

test('the settings search task passes only on a real search result, not on the typed query or an empty result', () => {
  const texts = TASKS.find((t) => t.id === 'settings-search').expect.texts;
  assert.deepEqual(missingTexts(JSON.parse(data('./testdata/settings-search-wallpaper-nodes.json')), texts), []);
  assert.deepEqual(missingTexts(JSON.parse(data('./testdata/settings-search-no-results-nodes.json')), texts), texts);
});

test('an unknown task id is refused instead of running nothing', () => {
  assert.throws(() => selectTasks(TASKS, ['contacts-add', 'no-such-task']), /no-such-task/);
  assert.equal(selectTasks(TASKS, []).length, TASKS.length);
});

test('a first-start permission or notification dialog is found, so the stage answers it before the tasks run', () => {
  assert.deepEqual(firstStartDialog(data('./testdata/contacts-permission-dialog.json')), { kind: 'dialog', window: 30 });
  assert.deepEqual(firstStartDialog(data('./testdata/files-notification-dialog.json')), { kind: 'dialog', window: 37 });
});

test('a stock app starts by its home-screen ability, not by the mainAbility name bm reports, which aa cannot start', () => {
  // bm dump -n com.ohos.calculator says mainAbility "com.ohos.calculator.CalculatorAbility"; aa start needs this name.
  assert.deepEqual(homeAbility(data('./testdata/calculator-bm-dump.txt')), { kind: 'ok', ability: 'CalculatorAbility' });
  assert.deepEqual(homeAbility('error: failed to get information and the parameters may be wrong.'), { kind: 'not_found' });
});

test('an app screen without a dialog is left alone by the stage', () => {
  assert.deepEqual(firstStartDialog(data('./testdata/files-first-screen.json')), { kind: 'none' });
  assert.deepEqual(firstStartDialog('error: no device'), { kind: 'none' });
});

test('every scripted plan ends with done, so a scripted run fails only where a step fails or the app is wrong', () => {
  for (const task of TASKS) {
    const lines = data(`./plans/${task.plan}`).trim().split('\n');
    assert.equal(JSON.parse(lines.at(-1)).action.type, 'done', `${task.id}: plan ${task.plan} does not end with done`);
  }
});

// The screen one step short of each everyday task, dumped on the emulator: the notes list, the contacts list, the
// conversation list, the Settings main list, Files > My phone. A model that stops there has not done the task.
test('an everyday task stopped one screen short fails its check', () => {
  const short = {
    'notes-shopping-list': 'short-note-1.json',
    'contacts-open': 'short-contacts-5.json',
    'messages-draft-reply': 'short-messages-5.json',
    'settings-bluetooth': 'short-settings-1.json',
    'settings-storage': 'short-settings-1.json',
    'files-find': 'short-files-2.json',
    'contacts-edit-number': 'short-contacts-5.json',
    'contacts-email': 'short-contacts-5.json',
    'contacts-dentist': 'short-contacts-5.json',
    'messages-draft-new': 'short-messages-5.json',
    'notes-todo': 'short-note-1.json',
    'chat-dinner-note': 'short-note-1.json',
    'chat-anna-list': 'short-note-1.json',
    'chat-plumber-sms': 'short-messages-5.json',
    'settings-battery': 'short-settings-1.json',
    'settings-timezone': 'short-settings-1.json',
    'settings-ringtone': 'short-settings-1.json',
    'settings-notifications': 'short-settings-1.json',
    'settings-text-size': 'short-settings-1.json',
  };
  for (const [id, dump] of Object.entries(short)) {
    const task = TASKS.find((t) => t.id === id);
    assert.ok(task, `no task ${id}`);
    const nodes = parseLayout(data(`./testdata/${dump}`));
    assert.ok(nodes.length > 0, `${dump} has no nodes`);
    assert.notDeepEqual(missingTexts(nodes, task.expect.texts), [], `${id} passes on ${dump}`);
  }
});

test('every file a task puts on the phone first is in the suite', () => {
  for (const task of TASKS) {
    for (const file of task.files ?? []) {
      assert.ok(existsSync(new URL(`./${file.from}`, import.meta.url)), `${task.id}: no file ${file.from}`);
      assert.match(file.to, /^\/storage\//, `${task.id}: ${file.to} is not on the phone's storage`);
    }
    for (const photo of task.photos ?? []) {
      assert.ok(existsSync(new URL(`./${photo.from}`, import.meta.url)), `${task.id}: no photo ${photo.from}`);
    }
    if (task.seed !== undefined) {
      assert.ok(existsSync(new URL(`./plans/${task.seed.plan}`, import.meta.url)), `${task.id}: no seed plan`);
    }
  }
});

// The app screen after each create task of coverage pass 3: the contact, notes and messages it made stay on the
// phone. A later run that ends on one of them (or on a list showing them) has not done its own task.
test('a contact, note or message an earlier run left on the phone cannot pass the task that creates it', () => {
  for (const id of ['contacts-add', 'notes-shopping-list', 'notepad-address', 'messages-send', 'messages-draft-reply']) {
    const task = TASKS.find((t) => t.id === id);
    const leftover = JSON.parse(data(`./testdata/leftover-${id}.json`));
    for (const n of [1, 2, 37]) {
      const texts = withMarker(task, runMarker(n)).expect.texts;
      assert.notDeepEqual(missingTexts(leftover, texts), [], `${id} run ${n} passes on pass 3's leftover`);
    }
  }
});

test('the same run marker fills the task, its checks and its private values, so the check looks for what was typed', () => {
  const task = withMarker(TASKS.find((t) => t.id === 'contacts-add'), runMarker(7));
  const digits = runMarker(7).digits;
  assert.match(task.task, new RegExp(`2345 ${digits}$`));
  assert.ok(task.expect.texts.includes(`2345${digits}`));
  assert.ok(task.private.includes(`2345 ${digits}`));
  assert.doesNotMatch(JSON.stringify(task), /\{(marker|digits)\}/);
});

test('runs on one phone get different markers', () => {
  const seen = new Set();
  for (let n = 0; n < 500; n++) {
    const { marker, digits } = runMarker(n);
    assert.ok(!seen.has(marker) && !seen.has(digits), `run ${n} repeats ${marker} / ${digits}`);
    seen.add(marker);
    seen.add(digits);
  }
});

test('a Settings switch reads on or off from the page dump, so the stage can switch it off and set it back', () => {
  assert.deepEqual(switchState(data('./testdata/settings-wlan-on-layout.json')), { kind: 'on' });
  assert.deepEqual(switchState(data('./testdata/settings-wlan-off-layout.json')), { kind: 'off' });
  assert.deepEqual(switchState(data('./testdata/settings-bluetooth-off-layout.json')), { kind: 'off' });
  assert.deepEqual(switchState(data('./testdata/short-settings-1.json')), { kind: 'not_found' });
});

test('the photo the gallery task puts on the phone is removed by the exact media URI mediatool gave it', () => {
  assert.deepEqual(mediaUri(data('./testdata/mediatool-send.txt')), {
    kind: 'ok',
    uri: 'file://media/Photo/2/IMG_1795876474_001/photo-0001.jpg',
  });
  assert.deepEqual(mediaUri('send file failed\n'), { kind: 'not_found' });
});

// Coverage pass 4: the model opened Storage, scrolled the app list to be sure of the top entry and answered right,
// but the list's header (App data, Sort by) had scrolled away. Pass 3 ended on the list's top.
test('the storage task passes on the app storage list wherever it is scrolled, and not on the Settings list', () => {
  const texts = TASKS.find((t) => t.id === 'settings-storage').expect.texts;
  assert.deepEqual(missingTexts(JSON.parse(data('./testdata/storage-list-top-nodes.json')), texts), []);
  assert.deepEqual(missingTexts(JSON.parse(data('./testdata/storage-list-scrolled-nodes.json')), texts), []);
  assert.notDeepEqual(missingTexts(parseLayout(data('./testdata/short-settings-storage-row.json')), texts), []);
});

test('every task has a plan file and an app screen to check afterwards', () => {
  for (const task of TASKS) {
    assert.ok(existsSync(new URL(`./plans/${task.plan}`, import.meta.url)), `${task.id}: no plan ${task.plan}`);
    assert.ok(task.apps.includes(task.expect.bundle), `${task.id}: expect.bundle is not one of its apps`);
    assert.ok(task.expect.texts.length > 0, `${task.id}: nothing to check`);
  }
});

// Scripted run on the emulator: typing the new number into the filled field put it after the old one, and the saved
// contact showed "+4915100000001+4915100000013". The new number is in there, so a substring check would pass.
test('a contact number typed after the old one instead of replacing it fails the edit-number task', () => {
  const task = withMarker(TASKS.find((t) => t.id === 'contacts-edit-number'), { marker: 'frozen apples', digits: '0013' });
  const appended = JSON.parse(data('./testdata/contacts-edit-appended-nodes.json'));
  assert.deepEqual(missingWholeTexts(appended, task.expect.whole), task.expect.whole);
  const replaced = appended.map((n) => (n.text === '+4915100000001+4915100000013' ? { ...n, text: '+49 151 9000 0013' } : n));
  assert.deepEqual(missingWholeTexts(replaced, task.expect.whole), []);
});

// Live run on the emulator: the model saved the new number, but the contact page had an email row from an earlier
// task, which pushed "Ringtone" below the fold.
test('a contact saved with the new number passes the edit-number task wherever its page ends', () => {
  const task = withMarker(TASKS.find((t) => t.id === 'contacts-edit-number'), { marker: 'green pears', digits: '0017' });
  // The run asked for +49 151 0000 0017, shown as "+49 1510 0000017"; the task now asks for 9000 instead of 0000.
  const page = JSON.parse(data('./testdata/contacts-edited-email-row-nodes.json')).map((n) =>
    n.text === '+49 1510 0000017' ? { ...n, text: '+49 1519 0000017' } : n,
  );
  assert.deepEqual(missingTexts(page, task.expect.texts), []);
  assert.deepEqual(missingWholeTexts(page, task.expect.whole), []);
  assert.deepEqual(presentTexts(page, task.expect.absent), []);
});

// device-b on the Mate, marker digits 0001: the "new" number was the seeded one, so Contacts kept Save off.
test('the edit-number task always asks for a number the seeded contact does not have already', () => {
  const task = TASKS.find((t) => t.id === 'contacts-edit-number');
  const seeded = task.seed.task.match(/\+[\d ]+$/)[0];
  for (let n = 0; n < 512; n++) {
    const asked = withMarker(task, runMarker(n)).task.match(/\+[\d ]+(?=:)/)[0];
    assert.notEqual(asked.replace(/\s/g, ''), seeded.replace(/\s/g, ''), `run ${n} asks for the seeded number`);
  }
});

// The edit sheet lies over the contact page, and the dump keeps the covered page: its "Ringtone" is there too.
test('a contact edit left open without saving fails the edit tasks', () => {
  const sheet = JSON.parse(data('./testdata/contacts-edit-sheet-nodes.json'));
  for (const id of ['contacts-edit-number', 'contacts-email']) {
    const { absent } = TASKS.find((t) => t.id === id).expect;
    assert.notDeepEqual(presentTexts(sheet, absent), [], `${id} passes with the edit sheet open`);
  }
  const page = JSON.parse(data('./testdata/contacts-detail-nodes.json'));
  assert.deepEqual(presentTexts(page, ['Edit contact']), []);
});

test('through the UiTest runner a task ends at the first task_end after its start, not at an earlier task\'s end', () => {
  const log = readFileSync(new URL('../e2e/testdata/runner-log.txt', import.meta.url), 'utf8');
  // The log holds an earlier task that ended planner_error, then this task's done.
  assert.equal(runnerEndOf(log, 1), 'done');
  // Started after both ends: still running, so the driver keeps waiting instead of taking an old end.
  assert.equal(runnerEndOf(log, 2), '');
});

// On the Mate the runner reaches this machine's gateway through `hdc rport` at the phone's own 127.0.0.1:P; the
// emulator's 10.0.2.2 address does not exist there, so every task would end without a plan.
test('a task on a real phone is sent the gateway address the phone can reach, and the emulator keeps 10.0.2.2', () => {
  const base = ['--serial', '127.0.0.1:55557', '--out', 'out', '--port', '8115'];
  assert.equal(parseArgs(base).deviceGateway, 'http://10.0.2.2:8115');
  assert.equal(parseArgs([...base, '--device-gateway', 'http://127.0.0.1:8115']).deviceGateway, 'http://127.0.0.1:8115');
});

// On the Mate one step (typing a field, then reading the next screen) can take longer than the emulator's 30 s of
// silence, so a working task was ended 'quiet' mid-step.
test('a slow phone can be given a longer quiet limit, so a long type step is not ended as quiet', () => {
  const base = ['--serial', '127.0.0.1:55557', '--out', 'out', '--port', '8115'];
  assert.equal(parseArgs(base).quietS, 30);
  assert.equal(parseArgs([...base, '--quiet-s', '90']).quietS, 90);
});

// On the Mate the stock apps are com.huawei.hmos.* (Settings, Calculator, Notepad, ...), so a check that read
// com.ohos.settings got an empty screen and failed every Settings task the agent had done (Mate run 3, 10 of 12), and
// Settings was never stopped between tasks. testdata/bm-dump-a-mate.txt holds the 147 bundles the Mate listed in run 3
// (phone-demo reads them with the same `bm dump -a`); bm-dump-a-emulator.txt is that command on Oniro instance 2.
test('on a Huawei phone the check reads the app the task used, by its Huawei bundle, so a done Settings task can pass', () => {
  const installed = installedBundles(data('./testdata/bm-dump-a-mate.txt'));
  const want = { 'settings-language': 'com.huawei.hmos.settings', calculator: 'com.huawei.hmos.calculator', 'notes-shopping-list': 'com.huawei.hmos.notepad', 'contacts-add': 'com.ohos.contacts' };
  for (const [id, bundle] of Object.entries(want)) {
    const placed = onPhone(TASKS.find((t) => t.id === id), installed);
    assert.equal(placed.kind, 'ok', id);
    assert.equal(placed.task.expect.bundle, bundle, id);
    assert.ok(placed.task.apps.includes(bundle), id);
  }
});

test('on a Huawei phone every app of the suite is stopped between tasks by the bundle the phone has', () => {
  const apps = stageApps(TASKS, installedBundles(data('./testdata/bm-dump-a-mate.txt')));
  assert.ok(apps.includes('com.huawei.hmos.settings'));
  assert.ok(apps.includes('com.huawei.hmos.notepad'));
  assert.equal(apps.filter((a) => a.startsWith('com.ohos.') && !['com.ohos.contacts', 'com.ohos.mms'].includes(a)).length, 0);
});

test('on the Oniro emulator every task keeps the bundles it names', () => {
  const installed = installedBundles(data('./testdata/bm-dump-a-emulator.txt'));
  for (const task of TASKS) assert.deepEqual(onPhone(task, installed), { kind: 'ok', task }, task.id);
  assert.deepEqual(stageApps(TASKS, installed), [...new Set(TASKS.flatMap((t) => t.apps))]);
});

/** A phone whose lock service answers with the given dumps in turn (the last one repeats); counts the swipes. */
function lockScreen(...dumps) {
  let swipes = 0;
  const read = () => dumps[Math.min(swipes, dumps.length - 1)];
  return { read, swipe: async () => { swipes++; }, swipes: () => swipes };
}

test('the stage never swipes while the lock state cannot be read, so an unlocked phone is not sent Home 10 times', async () => {
  const phone = lockScreen(data('../e2e/testdata/screenlock-no-target.txt'));
  assert.equal(await unlockWith(phone.read, phone.swipe), 'lock_state_unknown');
  assert.equal(phone.swipes(), 0);
});

test('the stage swipes a locked phone only until the lock service says unlocked', async () => {
  const locked = data('../e2e/testdata/screenlock-locked.txt');
  const phone = lockScreen(locked, locked, data('../e2e/testdata/screenlock-unlocked.txt'));
  assert.equal(await unlockWith(phone.read, phone.swipe), 'unlocked');
  assert.equal(phone.swipes(), 2);
});

test('the stage gives up on a lock that stays after 10 swipes', async () => {
  const phone = lockScreen(data('../e2e/testdata/screenlock-locked.txt'));
  assert.equal(await unlockWith(phone.read, phone.swipe), 'still_locked');
  assert.equal(phone.swipes(), 10);
});
