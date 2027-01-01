// Serves the hand-coding page to a browser on this computer only. It knows three things: the sample's
// accounts, the author's own answers, and the rules. It never reads a model's answers, and nothing
// it imports does.

import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { stripTypeScriptTypes } from 'node:module';
import type { ScrapedAccount } from '../../derive/input.ts';
import { type HandCodedPage, HandCodes, outcomeOf, type Question, unfinished } from '../../schema/hand-code.ts';
import { Refused, type Store } from './store.ts';
import { type PartView, viewOf } from './view.ts';

export type PageState = 'untouched' | 'started' | 'done' | 'locked';
export interface SessionPayload { sample: string; states: PageState[] }
export interface SavedPayload {
  state: PageState;
  outcomes: ReturnType<typeof outcomeOf>[];
  unfinished: { question: Question; message: string }[];
}
export interface PagePayload { page: number; parts: PartView[]; codes: HandCodes | null; saved: SavedPayload }

const stateOf = (p: HandCodedPage | null): PageState => (!p ? 'untouched' : p.comparedAt ? 'locked' : p.doneAt ? 'done' : 'started');
const savedPayload = (p: HandCodedPage | null): SavedPayload => ({
  state: stateOf(p),
  outcomes: p ? p.codes.experiences.map((e) => outcomeOf(p.codes, e)) : [],
  unfinished: p ? unfinished(p.codes) : [],
});

const file = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const script = (path: string) => stripTypeScriptTypes(file(path));
const STATIC: Readonly<Record<string, [type: string, body: () => string]>> = {
  '/': ['text/html', () => file('page.html')],
  '/style.css': ['text/css', () => file('style.css')],
  '/app.ts': ['text/javascript', () => script('app.ts')],
  '/questions.ts': ['text/javascript', () => script('questions.ts')],
  '/rules/common': ['text/plain', () => file('../../prompts/common.md')],
  '/rules/pass-a': ['text/plain', () => file('../../prompts/pass-a.md')],
  '/rules/pass-b': ['text/plain', () => file('../../prompts/pass-b.md')],
  '/rules/pass-c': ['text/plain', () => file('../../prompts/pass-c.md')],
};

async function bodyOf(req: IncomingMessage): Promise<unknown> {
  let text = '';
  for await (const chunk of req.setEncoding('utf8')) {
    text += chunk;
    if (text.length > 200_000) throw new Refused('That is too long to save.');
  }
  return JSON.parse(text);
}

export function handCodeServer(accounts: readonly ScrapedAccount[], store: Store): Server {
  return createServer((req, res) => {
    const send = (status: number, type: string, body: string) => {
      res.writeHead(status, { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store', 'content-security-policy': "default-src 'self'" });
      res.end(body);
    };
    const json = (status: number, value: unknown) => send(status, 'application/json', JSON.stringify(value));
    const answer = async () => {
      // Another website open in the same browser must never reach the accounts or the answers.
      const host = req.headers.host ?? '';
      if (!/^(127\.0\.0\.1|localhost):\d+$/.test(host) || (req.headers.origin && req.headers.origin !== `http://${host}`)) return json(403, { error: 'Open this page from this computer.' });
      const path = new URL(req.url ?? '/', `http://${host}`).pathname;
      if (req.method === 'GET' && Object.hasOwn(STATIC, path)) return send(200, STATIC[path][0], STATIC[path][1]());
      if (req.method === 'GET' && path === '/api/session') {
        const saved = new Map(store.all().map((p) => [p.page, p]));
        return json(200, { sample: store.o.sample, states: accounts.map((_, i) => stateOf(saved.get(i + 1) ?? null)) } satisfies SessionPayload);
      }
      const page = Number(/^\/api\/page\/(\d{1,4})$/.exec(path)?.[1]);
      if (!(page >= 1 && page <= accounts.length)) return json(404, { error: 'There is no such page.' });
      if (req.method === 'GET') {
        const saved = store.read(page);
        return json(200, { page, parts: viewOf(accounts[page - 1]), codes: saved?.codes ?? null, saved: savedPayload(saved) } satisfies PagePayload);
      }
      if (req.method !== 'PUT') return json(405, { error: 'Not allowed.' });
      const { codes, done } = (await bodyOf(req)) as { codes: unknown; done: unknown };
      return json(200, savedPayload(store.save(page, HandCodes.parse(codes), done === true)));
    };
    answer().catch((e: unknown) => {
      if (e instanceof Refused) return json(409, { error: e.message });
      console.error(e);
      json(500, { error: 'Something went wrong. The terminal has the details.' });
    });
  });
}
