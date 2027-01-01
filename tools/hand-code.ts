// Opens a page for coding accounts by hand, on this computer only:
//
//   npm run hand-code -- <path to nderf-raw-data> [--sample practice|holdout|reserve] [--coder author]
//                        [--first <n>] [--registration <link>] [--port 4173]
//
// It shows accounts one by one, the way the models see them, beside the holdout's main questions.
// Answers are saved as they are given, in <data>/hand-codes/<coder>/<sample>/. No model's answers are
// ever read or shown; tools/score-hand-codes.ts compares them afterward, and locks what it compares.
//
// The holdout opens only once the codebook and prompts are frozen and the registration is filed, and the
// reserve only once the holdout has been compared. Another name for --coder keeps a second person's codes
// apart, or the author's own second try at the first pages (--coder author-again --first 20).

import { readAccounts } from '../derive/load.ts';
import { checkMayOpen, idsOf, isSample } from './hand-code/samples.ts';
import { handCodeServer } from './hand-code/server.ts';
import { Refused, Store } from './hand-code/store.ts';

const argv = process.argv.slice(2);
const value = (name: string) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : undefined);
const [dataDir] = argv;
const sample = value('sample') ?? 'practice';
const coder = value('coder') ?? 'author';
const port = Number(value('port') ?? 4173);
if (!dataDir || dataDir.startsWith('--') || !isSample(sample)) {
  console.error('usage: npm run hand-code -- <data> [--sample practice|holdout|reserve] [--coder <name>] [--first <n>] [--registration <link>] [--port <n>]');
  process.exit(1);
}
try {
  checkMayOpen(sample, { dataDir, coder, registration: value('registration') });
  const ids = idsOf(sample).slice(0, value('first') ? Number(value('first')) : undefined);
  const byId = new Map(readAccounts(dataDir).map((a) => [a.id, a]));
  const accounts = ids.map((id) => byId.get(id) ?? (() => { throw new Error(`the ${sample} has an account that isn't in the data`); })());
  handCodeServer(accounts, new Store({ dataDir, coder, sample, ids }))
    .on('error', (e: NodeJS.ErrnoException) => { console.error(e.code === 'EADDRINUSE' ? `Port ${port} is in use. Add --port ${port + 1}.` : e); process.exit(1); })
    .listen(port, '127.0.0.1', () => console.log(`Open http://localhost:${port} to code the ${ids.length} ${sample} pages.\nAnswers are saved as you go. Press Control-C here to stop.`));
} catch (e) {
  if (!(e instanceof Refused)) throw e;
  console.error(e.message);
  process.exit(1);
}
