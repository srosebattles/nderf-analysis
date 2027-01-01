// Where hand codes are kept: <data>/hand-codes/<coder>/<sample>/<page>.json, in the private data
// repository. Files are named by page number, so an account's ID isn't on show.

import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HAND_CODE_VERSION, HandCodedPage, HandCodes, unfinished } from '../../schema/hand-code.ts';

export class Refused extends Error {}

export interface StoreOptions { dataDir: string; coder: string; sample: string; ids: readonly string[]; now?: () => Date }

export class Store {
  readonly dir: string;
  readonly o: StoreOptions;
  constructor(o: StoreOptions) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(o.coder)) throw new Refused('a coder\'s name is lowercase letters, digits, and hyphens');
    this.o = o;
    this.dir = join(o.dataDir, 'hand-codes', o.coder, o.sample);
  }

  private path(page: number) { return join(this.dir, `${String(page).padStart(3, '0')}.json`); }
  private now() { return (this.o.now?.() ?? new Date()).toISOString(); }

  read(page: number): HandCodedPage | null {
    const path = this.path(page);
    if (!existsSync(path)) return null;
    const saved = HandCodedPage.parse(JSON.parse(readFileSync(path, 'utf8')));
    if (saved.accountId !== this.o.ids[page - 1]) throw new Error(`page ${page} was saved for a different account than the sample has there`);
    return saved;
  }

  all(): HandCodedPage[] {
    if (!existsSync(this.dir)) return [];
    return readdirSync(this.dir).filter((f) => /^\d+\.json$/.test(f)).map((f) => this.read(Number(f.slice(0, -5)))!).sort((a, b) => a.page - b.page);
  }

  save(page: number, codes: HandCodes, done: boolean): HandCodedPage {
    const before = this.read(page);
    if (before?.comparedAt) throw new Refused('This page has been compared, so its answers are locked.');
    if (done && unfinished(codes).length > 0) throw new Refused('Some questions still need an answer.');
    const at = this.now();
    return this.write({
      version: HAND_CODE_VERSION, coder: this.o.coder, sample: this.o.sample, page, accountId: this.o.ids[page - 1], codes,
      startedAt: before?.startedAt ?? at, savedAt: at, doneAt: done ? (before?.doneAt ?? at) : null, comparedAt: null,
    });
  }

  /** Locks a finished page. Called just before its answers are shown beside another coder's. */
  lock(saved: HandCodedPage): HandCodedPage {
    return saved.comparedAt ? saved : this.write({ ...saved, comparedAt: this.now() });
  }

  /** Through a temporary file, so a crash can't leave half a page. */
  private write(saved: HandCodedPage): HandCodedPage {
    mkdirSync(this.dir, { recursive: true });
    const path = this.path(saved.page);
    writeFileSync(`${path}.part`, `${JSON.stringify(HandCodedPage.parse(saved), null, 2)}\n`);
    renameSync(`${path}.part`, path);
    return saved;
  }
}
