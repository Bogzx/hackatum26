// Entry point: `npm start`. Prints where it listens and what it uses, never the key.
import { compose } from './composition';
import { createServer } from './http/server';
import { loadSettings } from './settings';

const loaded = loadSettings();
if (loaded.kind === 'invalid') {
  console.error(`gateway: ${loaded.message}`);
  process.exit(2);
}
const { settings } = loaded;
const log = (line: string): void => console.log(`${new Date().toISOString()} ${line}`);
const composed = compose(settings, log);
if (composed.kind === 'invalid') {
  console.error(`gateway: ${composed.message}`);
  process.exit(2);
}
const { app } = composed;
createServer(app).listen(settings.port, settings.host, () => {
  log(
    `gateway on http://${settings.host}:${settings.port} planner=${settings.planner} model=${app.info.model} ` +
      `data=${settings.dataDir} spent=${app.ledger.spentMicroUsd()}/${settings.spendCapMicroUsd} micro-USD`,
  );
});
