// The hand-coding page, in the browser. It talks only to tools/hand-code/server.ts, which has no way to
// reach a model's answers.

import type { HandCodes, HandExperience, MentionRow, MetKind, Question } from '../../schema/hand-code.ts';
import type { PagePayload, SavedPayload, SessionPayload } from './server.ts';
import { ASK, CERTAINTY, CONTEXT, DESCRIBED, INDUCER, JESUS_WORDS, MENTIONS, MET, REASONS, RELIGIONS, TELLER, TIMING } from './questions.ts';

type Child = Node | string | null | false;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { for?: string } = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  const { for: htmlFor, ...rest } = props;
  Object.assign(el, rest);
  if (htmlFor) el.setAttribute('for', htmlFor);
  el.append(...children.filter((c): c is Node | string => c !== null && c !== false));
  return el;
}
const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

let session: SessionPayload;
let current: PagePayload;
let codes: HandCodes;
let saved: SavedPayload;
let showUnfinished = false;
let highlighting = false;

const newExperience = (): HandExperience => ({ label: '', described: null, context: null, inducer: null, timing: null, metNobody: false, met: [], jesus: null, mary: null });
const blank = (): HandCodes => ({
  teller: null, noExperience: false, experiences: [newExperience()],
  religion: { status: null, families: [] },
  mentions: { none: false, narrative: [], questionnaire: [] },
  unsure: { experiences: null, religion: null, met: null, mentions: null },
});
const readOnly = () => saved.state === 'done' || saved.state === 'locked';

// ─── Saving ───────────────────────────────────────────────────────────────────────────────────────

let timer: ReturnType<typeof setTimeout> | undefined;
let pending: Promise<void> = Promise.resolve();
let dirty = false;

function changed(redraw = true) {
  dirty = true;
  status('Saving…');
  clearTimeout(timer);
  timer = setTimeout(() => void save(), 350);
  if (redraw) drawForm();
}

/** Saves in order, one at a time, so an older answer can never land on top of a newer one. */
function save(done = false): Promise<void> {
  clearTimeout(timer);
  const page = current.page;
  const body = JSON.stringify({ codes, done });
  dirty = false;
  pending = pending.catch(() => {}).then(async () => {
    const res = await fetch(`/api/page/${page}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body }).catch(() => null);
    if (!res?.ok) {
      dirty = true;
      const why = res ? ((await res.json()) as { error: string }).error : 'The program isn\'t running. Start it again, then change any answer to save.';
      status(`Not saved. ${why}`, true);
      throw new Error(why);
    }
    const answer = (await res.json()) as SavedPayload;
    session.states[page - 1] = answer.state;
    if (page !== current.page) return;
    saved = answer;
    if (!dirty) status('Saved');
    drawOutcomes();
    drawUnfinished();
    drawPicker();
  });
  return pending;
}

function status(text: string, problem = false) {
  const el = byId('status');
  el.textContent = text;
  el.classList.toggle('problem', problem);
}

// ─── The form ─────────────────────────────────────────────────────────────────────────────────────

function radios<T extends string>(name: string, legend: string, options: Readonly<Record<T, string>>, value: T | null, set: (v: T) => void, inline = false): HTMLElement {
  return h('fieldset', { className: inline ? 'choices inline' : 'choices', disabled: readOnly() },
    h('legend', {}, legend),
    ...(Object.entries(options) as [T, string][]).map(([v, label]) => h('label', {},
      h('input', { type: 'radio', id: `${name}-${v}`, name, checked: value === v, onchange: () => { set(v); changed(); } }), h('span', {}, label))));
}
function check(id: string, label: string, checked: boolean, set: (on: boolean) => void): HTMLElement {
  return h('label', {}, h('input', { type: 'checkbox', id, checked, disabled: readOnly(), onchange: (e) => { set((e.target as HTMLInputElement).checked); changed(); } }), h('span', {}, label));
}
const toggled = <T>(list: readonly T[], v: T, on: boolean): T[] => (on ? [...list.filter((x) => x !== v), v] : list.filter((x) => x !== v));
const nameOf = (e: HandExperience, i: number) => e.label.trim() || `Experience ${i + 1}`;

function section(q: Question, ...body: Child[]): HTMLElement {
  const note = codes.unsure[q];
  return h('section', { id: `q-${q}` },
    h('h2', {}, ASK[q].title),
    h('details', { open: openRules.has(q), ontoggle: (e) => { (e.target as HTMLDetailsElement).open ? openRules.add(q) : openRules.delete(q); } },
      h('summary', {}, 'Rules'), h('ul', {}, ...ASK[q].rules.map((r) => h('li', {}, r)))),
    ...body,
    h('div', { className: 'unsure' },
      check(`unsure-${q}`, 'I\'m not sure about this one', note !== null, (on) => { codes.unsure[q] = on ? '' : null; }),
      note !== null && h('textarea', {
        id: `note-${q}`, value: note, rows: 2, maxLength: 1000, disabled: readOnly(), ariaLabel: 'Why you\'re not sure', placeholder: 'Why? A few words will do.',
        oninput: (e) => { codes.unsure[q] = (e.target as HTMLTextAreaElement).value; changed(false); },
      })),
    h('div', { className: 'unfinished', id: `unfinished-${q}` }));
}
const openRules = new Set<Question>();

function experienceCard(e: HandExperience, i: number): HTMLElement {
  const id = `e${i}`;
  return h('div', { className: 'card' },
    h('div', { className: 'row' },
      h('input', {
        type: 'text', id: `${id}-label`, value: e.label, maxLength: 80, disabled: readOnly(), ariaLabel: `Short name for experience ${i + 1}`, placeholder: 'Short name, like "the fall at nine"',
        oninput: (ev) => { e.label = (ev.target as HTMLInputElement).value; changed(false); }, onchange: () => drawForm(),
      }),
      !readOnly() && h('button', { type: 'button', className: 'quiet', id: `${id}-remove`, onclick: () => {
        if (JSON.stringify(e) !== JSON.stringify(newExperience()) && !confirm(`Remove "${nameOf(e, i)}" and its answers?`)) return;
        codes.experiences.splice(i, 1); changed();
      } }, 'Remove')),
    radios(`${id}-described`, 'Does the account describe it?', DESCRIBED, e.described, (v) => { e.described = v; }),
    ...(e.described === null || e.described === 'no' ? [] : [
      radios(`${id}-context`, 'What was happening to them?', CONTEXT, e.context, (v) => { e.context = v; }),
      radios(`${id}-inducer`, 'Did something else bring it on?', INDUCER, e.inducer, (v) => { e.inducer = v; }),
      radios(`${id}-timing`, 'When did it come?', TIMING, e.timing, (v) => { e.timing = v; }),
    ]),
    h('p', { className: 'outcome', id: `${id}-outcome` }));
}

function metCard(e: HandExperience, i: number): HTMLElement {
  const id = `m${i}`;
  return h('fieldset', { className: 'card choices', disabled: readOnly() },
    h('legend', {}, nameOf(e, i)),
    check(`${id}-nobody`, 'Nobody', e.metNobody, (on) => { e.metNobody = on; if (on) { e.met = []; e.jesus = null; e.mary = null; } }),
    ...(Object.entries(MET) as [MetKind, string][]).flatMap(([kind, label]) => [
      check(`${id}-${kind}`, label, e.met.includes(kind), (on) => {
        e.met = toggled(e.met, kind, on);
        if (on) e.metNobody = false;
        else if (kind === 'jesus' || kind === 'mary') e[kind] = null;
      }),
      (kind === 'jesus' || kind === 'mary') && e.met.includes(kind)
        ? radios(`${id}-${kind}-sure`, `How sure are they that it was ${label}?`, CERTAINTY, e[kind], (v) => { e[kind] = v; })
        : null,
    ]));
}

function mentionsGrid(): HTMLElement {
  const m = codes.mentions;
  const box = (place: 'narrative' | 'questionnaire', row: MentionRow) => h('td', {}, h('input', {
    type: 'checkbox', id: `n-${place}-${row}`, checked: m[place].includes(row), disabled: readOnly(),
    ariaLabel: `${MENTIONS[row]}, in the ${place === 'narrative' ? 'story' : 'answers'}`,
    onchange: (e) => { const on = (e.target as HTMLInputElement).checked; m[place] = toggled(m[place], row, on); if (on) m.none = false; changed(); },
  }));
  return h('table', {},
    h('thead', {}, h('tr', {}, h('th', {}, ''), h('th', { scope: 'col' }, 'Story'), h('th', { scope: 'col' }, 'Answers'))),
    h('tbody', {}, ...(Object.keys(MENTIONS) as MentionRow[]).map((row) => h('tr', {}, h('th', { scope: 'row' }, MENTIONS[row]), box('narrative', row), box('questionnaire', row)))));
}

function drawForm() {
  const focused = document.activeElement?.id;
  const r = codes.religion;
  byId('form').replaceChildren(
    section('experiences',
      radios('teller', 'Who is telling it?', TELLER, codes.teller, (v) => { codes.teller = v; }),
      ...codes.experiences.map(experienceCard),
      !readOnly() && h('button', { type: 'button', id: 'add', onclick: () => { codes.experiences.push(newExperience()); codes.noExperience = false; changed(); byId(`e${codes.experiences.length - 1}-label`).focus(); } },
        codes.experiences.length ? 'Add another experience' : 'Add an experience'),
      codes.experiences.length === 0 && check('no-experience', 'There is no experience on this page', codes.noExperience, (on) => { codes.noExperience = on; })),
    section('religion',
      h('fieldset', { className: 'choices', disabled: readOnly() },
        h('legend', { className: 'hidden' }, 'Religion'),
        check('religion-none', 'Not stated', r.status === 'not_stated', (on) => { codes.religion = { status: on ? 'not_stated' : null, families: [] }; }),
        ...RELIGIONS.map(([group, options]) => h('div', { className: 'group' }, h('h3', {}, group),
          ...(Object.entries(options) as [HandCodes['religion']['families'][number], string][]).map(([f, label]) => check(`religion-${f}`, label, r.families.includes(f), (on) => {
            const families = toggled(r.families, f, on);
            codes.religion = { status: families.length ? 'stated' : null, families };
          })))))),
    section('met', ...(codes.experiences.length ? codes.experiences.map(metCard) : [h('p', { className: 'note' }, 'Nothing to answer here without an experience.')])),
    section('mentions',
      h('div', { className: 'row' },
        h('button', { type: 'button', id: 'find', ariaPressed: String(highlighting), onclick: () => { highlighting = !highlighting; drawText(); drawForm(); if (highlighting) nextMark(); } }, highlighting ? 'Hide the words' : 'Find words that can mean Jesus'),
        highlighting && h('button', { type: 'button', id: 'next-word', onclick: nextMark }, `Next of ${document.querySelectorAll('mark').length}`)),
      check('no-mentions', 'He\'s never mentioned', codes.mentions.none, (on) => { codes.mentions = on ? { none: true, narrative: [], questionnaire: [] } : { ...codes.mentions, none: false }; }),
      mentionsGrid()),
    h('div', { className: 'finish' },
      saved.state === 'locked' ? h('p', { className: 'note' }, 'You\'ve compared this page, so its answers are locked.')
      : saved.state === 'done' ? h('button', { type: 'button', id: 'reopen', onclick: () => void reopen() }, 'Change my answers')
      : h('button', { type: 'button', id: 'done', className: 'primary', onclick: () => void finish() }, 'Finish this page')),
  );
  if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
  drawOutcomes();
  drawUnfinished();
}

function drawOutcomes() {
  codes.experiences.forEach((_, i) => {
    const el = document.getElementById(`e${i}-outcome`);
    const o = saved.outcomes[i];
    if (!el) return;
    el.className = `outcome ${o?.analysisSet ?? ''}`;
    el.textContent = !o ? '' : o.analysisSet === 'primary' ? 'Qualifies'
      : o.analysisSet === 'comparison' ? 'Comparison group: something else brought it on'
      : `Doesn't qualify: ${o.exclusionReasons.map((r) => REASONS[r]).join(', ')}`;
  });
}

function drawUnfinished() {
  for (const q of Object.keys(ASK) as Question[]) {
    document.getElementById(`unfinished-${q}`)?.replaceChildren(...(showUnfinished ? saved.unfinished.filter((u) => u.question === q).map((u) => h('p', {}, u.message)) : []));
  }
}

async function finish() {
  await save();
  showUnfinished = true;
  drawUnfinished();
  if (saved.unfinished.length > 0) { byId(`unfinished-${saved.unfinished[0].question}`).scrollIntoView({ block: 'center' }); return; }
  await save(true);
  const next = session.states.findIndex((s, i) => i >= current.page && (s === 'untouched' || s === 'started'));
  if (next >= 0) await open(next + 1); else drawForm();
}
async function reopen() { await save(false); drawForm(); }

// ─── The account ──────────────────────────────────────────────────────────────────────────────────

/** The text, with words that can mean Jesus marked when asked. */
function marked(text: string): Child[] {
  if (!highlighting) return [text];
  const out: Child[] = [];
  let at = 0;
  for (const m of text.matchAll(JESUS_WORDS)) { out.push(text.slice(at, m.index), h('mark', {}, m[0])); at = m.index + m[0].length; }
  return [...out, text.slice(at)];
}
const paragraphs = (text: string) => text.split(/\n+/).filter((p) => p.trim() !== '').map((p) => h('p', {}, ...marked(p)));

function drawText() {
  const many = current.parts.length > 1;
  byId('account').replaceChildren(...current.parts.flatMap((part, i) => {
    const answered = part.qa.filter((q) => q.response !== '');
    const left = part.qa.length - answered.length;
    const pieces: (HTMLElement | false)[] = [
      many && h('h2', { className: 'part' }, `Part ${i + 1} of ${current.parts.length}`),
      part.dates.length > 0 && h('p', { className: 'dates' }, part.dates.map((d) => `${d.label}: ${d.value}`).join('. ')),
      h('div', { className: 'story' }, ...(part.narrative ? paragraphs(part.narrative) : [h('p', { className: 'note' }, 'This part has no story, only answers.')])),
      answered.length > 0 && h('h2', {}, 'Their answers to NDERF\'s questions'),
      h('dl', {}, ...answered.flatMap((q) => [h('dt', {}, q.question), h('dd', {}, ...paragraphs(q.response))])),
      left > 0 && h('p', { className: 'note' }, left === 1 ? '1 question was left blank.' : `${left} questions were left blank.`),
    ];
    return pieces.filter((x) => x !== false);
  }));
}

let mark = -1;
function nextMark() {
  const all = [...document.querySelectorAll('mark')];
  all[mark]?.classList.remove('here');
  if (all.length === 0) return;
  mark = (mark + 1) % all.length;
  all[mark].classList.add('here');
  all[mark].scrollIntoView({ block: 'center' });
}

// ─── Moving between pages ─────────────────────────────────────────────────────────────────────────

const MARK = { untouched: '', started: ' (started)', done: ' (finished)', locked: ' (compared)' } as const;
function drawPicker() {
  const picker = byId<HTMLSelectElement>('picker');
  picker.replaceChildren(...session.states.map((s, i) => h('option', { value: String(i + 1), selected: i + 1 === current.page }, `Page ${i + 1}${MARK[s]}`)));
  const finished = session.states.filter((s) => s === 'done' || s === 'locked').length;
  byId('progress').textContent = `${finished} of ${session.states.length} finished`;
  byId<HTMLButtonElement>('previous').disabled = current.page === 1;
  byId<HTMLButtonElement>('next').disabled = current.page === session.states.length;
}

async function open(page: number) {
  if (dirty) await save();
  const res = await fetch(`/api/page/${page}`);
  if (!res.ok) { status(`Couldn't open page ${page}. ${((await res.json()) as { error: string }).error}`, true); return; }
  current = (await res.json()) as PagePayload;
  codes = current.codes ?? blank();
  saved = current.saved;
  showUnfinished = false;
  highlighting = false;
  mark = -1;
  document.title = `Page ${page}, hand-coding`;
  history.replaceState(null, '', `#${page}`);
  status(saved.state === 'untouched' ? '' : 'Saved');
  drawText(); drawForm(); drawPicker();
  byId('account').scrollTop = 0;
  byId('form').scrollTop = 0;
  if (!matchMedia('(min-width: 900px)').matches) scrollTo(0, 0);
}

async function start() {
  session = (await (await fetch('/api/session')).json()) as SessionPayload;
  byId('sample').textContent = { practice: 'Practice pages', holdout: 'Holdout', reserve: 'Reserve' }[session.sample] ?? session.sample;
  byId('form').onsubmit = () => false;
  const go = (by: number) => void open(current.page + by).catch(() => {});
  byId('previous').onclick = () => go(-1);
  byId('next').onclick = () => go(1);
  byId('picker').onchange = (e) => void open(Number((e.target as HTMLSelectElement).value)).catch(() => {});
  addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });
  const first = session.states.findIndex((s) => s === 'started' || s === 'untouched');
  const asked = Number(location.hash.slice(1));
  await open(asked >= 1 && asked <= session.states.length ? asked : Math.max(first, 0) + 1);
}
void start();
