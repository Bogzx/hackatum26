// From eval/: npx tsx src/keys/main.ts > /tmp/b4-keys.json
import { join } from 'node:path';
import { analyze, loadStudy } from './analyze';

console.log(JSON.stringify(analyze(loadStudy(join(import.meta.dirname, '..', '..'))), null, 2));
