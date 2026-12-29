'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const cp = require('node:child_process');
const lib = require('../lib/records.cjs');

const ROOT = path.resolve(__dirname, '..');
const EXAMPLE = path.join(ROOT, 'examples', 'records');
const run = (cwd, ...args) => {
  const r = cp.spawnSync('node', [path.join(ROOT, 'bin', 'refit.cjs'), ...args], { cwd, encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
};

const NAME = '2027-01-m';
const INFO = { model: 'm', started: '2027-01-02', status: 'open', projects: [{ project: 'p', owner: 'dana' }] };
const YES = { choice: 'yes', by: 'dana', on: '2027-01-13', words: 'Yes to A1' };
const BUILD = { by: 'builder', commit: 'aaaaaaa1111' };
const REVIEW = { by: 'reviewer', verdict: 'safe', commit: 'aaaaaaa', faults: 0 };
const MERGED = { by: 'dana', on: '2027-01-14', words: 'Merge it', commit: 'aaaaaaa1111' };
const SHIPPED = { by: 'dana', on: '2027-01-15', words: 'Ship it', seen: 'The live page' };
const WHOLE = { answer: YES, build: BUILD, review: REVIEW, merged: MERGED, shipped: SHIPPED };

const proposal = extra => ({ id: 'A1', notice: 'x', proof: 'y', size: 'small', risk: 'low', evidence: 'ran', origin: 'new', ...extra });
const raw = (proposals, { name = NAME, info, reviews = ['A1', 'B1'], surveys = ['p'] } = {}) => ({ name, info: { ...INFO, ...info }, reviews, surveys, projects: [{ project: 'p', data: { proposals } }] });
const refit = (...args) => lib.clean(raw(...args)).refit;
const problems = (...refits) => lib.check(refits).map(p => p.problem).join('\n');

test('a proposal that went all the way by the rules has no problems', () => {
  assert.equal(problems(refit([proposal(WHOLE)])), '');
});

test('each broken rule is reported', () => {
  const cases = [
    // the proposal itself
    [{ notice: '' }, /"notice"/], [{ proof: '' }, /"proof"/], [{ size: 'huge' }, /"size" must be/], [{ risk: 1 }, /"risk" must be/],
    [{ evidence: 'sure' }, /"evidence" must be/], [{ origin: 'old' }, /"origin" must be/],
    // the answer
    [{ answer: {} }, /"choice" must be/], [{ answer: { ...YES, words: '' } }, /the answer needs its own go-ahead/],
    [{ answer: { ...YES, on: '2027-02-30' } }, /the answer needs its own go-ahead/], [{ answer: { ...YES, by: 'sam' } }, /only dana answers/],
    // the build
    [{ build: BUILD }, /built without a yes/], [{ answer: { ...YES, choice: 'later' }, build: BUILD }, /built without a yes/],
    [{ answer: YES, build: { ...BUILD, commit: 'unknown' } }, /the build needs/], [{ answer: YES, build: { ...BUILD, by: '' } }, /the build needs/],
    [{ answer: YES, build: BUILD, needsOwner: 'Ten photos' }, /still needs something/],
    // the review
    [{ ...WHOLE, review: { ...REVIEW, verdict: 'ok' } }, /the verdict must be/], [{ ...WHOLE, review: { ...REVIEW, by: '' } }, /the review needs who/],
    [{ ...WHOLE, review: { ...REVIEW, by: 'builder' } }, /own builder/], [{ ...WHOLE, review: { ...REVIEW, faults: '3' } }, /"faults"/],
    [{ ...WHOLE, review: { ...REVIEW, faults: -1 } }, /"faults"/],
    [{ ...WHOLE, review: { ...REVIEW, commit: 'latest' } }, /the review needs the id/],
    [{ ...WHOLE, merged: undefined, shipped: undefined, review: { ...REVIEW, commit: 'bbbbbbb' } }, /needs another look/],
    [{ ...WHOLE, build: { ...BUILD, commit: 1234567 }, review: { ...REVIEW, commit: 1234567 }, merged: { ...MERGED, commit: 1234567 } }, /in quotes/],
    // merging
    [{ ...WHOLE, merged: { ...MERGED, commit: 'unknown' }, review: { ...REVIEW, commit: 'unknown' } }, /isn't a real one/],
    [{ ...WHOLE, merged: { ...MERGED, commit: 'aaaaaaa2222' }, review: { ...REVIEW, commit: 'aaaaaaa1111' } }, /another commit than the one reviewed/],
    [{ ...WHOLE, merged: { ...MERGED, on: '2027-01-12' } }, /merged before the yes/],
    [{ ...WHOLE, merged: true }, /merging needs its own go-ahead/], [{ ...WHOLE, merged: { ...MERGED, by: 'sam' } }, /only dana answers/],
    [{ ...WHOLE, build: undefined }, /has no build/], [{ ...WHOLE, review: undefined }, /merged without a review/],
    [{ ...WHOLE, review: { ...REVIEW, verdict: 'fix first' } }, /merged on the verdict "fix first"/],
    [{ ...WHOLE, merged: { ...MERGED, commit: 'bbbbbbb' } }, /another commit than the one reviewed/],
    [{ ...WHOLE, review: { ...REVIEW, commit: 'aaa' } }, /another commit than the one reviewed/],
    // shipping
    [{ ...WHOLE, shipped: { ...SHIPPED, words: '' } }, /shipping needs its own go-ahead/], [{ ...WHOLE, shipped: { ...SHIPPED, by: 'sam' } }, /only dana answers/],
    [{ ...WHOLE, shipped: { ...SHIPPED, seen: '' } }, /live thing/], [{ ...WHOLE, merged: undefined }, /shipped but not merged/],
    [{ ...WHOLE, shipped: { ...SHIPPED, on: '2027-01-13' } }, /shipped before it was merged/]
  ];
  for (const [extra, expected] of cases) assert.match(problems(refit([proposal(extra)])), expected, JSON.stringify(extra));
  assert.match(problems(refit([proposal(), proposal()])), /used twice/);
  assert.match(problems(refit([proposal(WHOLE)], { reviews: [] })), /reviews\/A1\.md/);
  assert.match(problems(refit([proposal()], { surveys: [] })), /no survey/);
  assert.equal(problems(refit([proposal({ ...WHOLE, review: { ...REVIEW, commit: 'AAAAAAA' } })])), '', 'capitals are the same commit');
});

test('the refit itself needs a model, a date, a status, owners, and no forgotten projects', () => {
  const says = (info, expected, ps = []) => assert.match(problems(refit(ps, { info })), expected);
  says({ model: '' }, /name the model/);
  says({ started: 'May' }, /date it started/);
  says({ status: 'trial' }, /open or done/);
  says({ projects: [] }, /not in this refit's list/);
  says({ projects: [{ project: 'p', owner: '' }] }, /no owner/, [proposal({ answer: YES })]);
  const projects = [...INFO.projects, { project: 'q', owner: 'sam' }];
  assert.equal(problems(refit([], { info: { projects } })), '', 'fine while it is open');
  const late = info => lib.check([refit([], { info })], [{ project: 'p' }, { project: 'late' }]).map(p => p.problem).join();
  assert.match(late(), /late is in the roster but not in this open refit/);
  assert.equal(late({ status: 'done' }), '', 'a finished refit is history');
  says({ projects, status: 'done' }, /neither surveyed nor skipped/);
  assert.equal(problems(refit([], { info: { projects: [projects[0], { ...projects[1], skip: 'frozen' }], status: 'done' } })), '');
});

test('something refused comes back only with what changed, even after a detour', () => {
  const r1 = refit([proposal({ answer: { ...YES, choice: 'no' } })], { name: 'r1' });
  const again = (name, earlier, extra) => refit([proposal({ id: 'B1', origin: 'again', earlier, ...extra })], { name });
  assert.match(problems(r1, again('r2', 'r1/A1')), /was refused in r1\/A1/);
  assert.equal(problems(r1, again('r2', 'r1/A1', { changed: 'Two people asked' })), '');
  assert.match(problems(r1, again('r2', 'r1/ZZ')), /must name it/);
  assert.match(problems(r1, again('r2', 'a1', { origin: 'new' })), /must name it/, 'whatever it is called');
  assert.equal(problems(r1, again('r2', 'r1/A1', { changed: 'Two people asked' }), again('r3', 'r2/B1')), '', 'explained once is enough');
  assert.match(problems(r1, again('r2', 'r1/A1', { origin: 'known' }), again('r3', 'r2/B1')), /was refused in r1\/A1[\s\S]*was refused in r1\/A1/);
});

test('files of the wrong shape are reported, not crashed on', () => {
  for (const data of [null, [], {}, { proposals: {} }, { proposals: 'x' }, { proposals: [null, { id: '' }, 3] }]) {
    const c = lib.clean({ name: 'r', info: null, projects: [{ project: 'p', data }] });
    assert.ok(c.problems.length, JSON.stringify(data));
    lib.check([c.refit]); lib.renderList(c.refit); lib.renderCompare([c.refit]);
  }
  for (const bad of [{}, { runs: [null], findings: [] }, { runs: [], findings: {} }, { runs: [{ run: 'a', model: 'm' }], findings: [null] }]) {
    assert.ok(lib.checkReference([{ project: 'p', ...bad }]).length, JSON.stringify(bad));
  }
});

test('the list puts an explicit rank first, then small, safe, checked work, and keeps what was left for later', () => {
  const r = refit([
    proposal({ id: 'big', size: 'large' }), proposal({ id: 'guess', evidence: 'unchecked' }), proposal({ id: 'easy' }),
    proposal({ id: 'first', size: 'large', risk: 'high', rank: 1 }), proposal({ id: 'done', answer: YES }),
    proposal({ id: 'wait', answer: { ...YES, choice: 'later' } })
  ]);
  assert.deepEqual(lib.pick(r, p => !lib.answered(p)).map(p => p.id), ['first', 'easy', 'guess', 'big']);
  assert.match(lib.renderList(r), /Left for later \(1\)[\s\S]*\*\*wait\*\*/);
  assert.match(lib.renderList(r, 'sam'), /No proposals yet/);
  assert.match(lib.renderList(refit([proposal({ answer: YES, needsOwner: 'Ten photos' })])), /\*\*A1:\*\* Ten photos/, 'a yes that still waits stays in sight');
  assert.match(lib.renderList(refit([proposal({ notice: 'a | b\nc' })])), /a \\\| b c/);
  assert.match(lib.renderList(refit([proposal({ answer: YES })])), /Every proposal has an answer/);
});

test('a reference set counts finds, and says when there is too little to compare', () => {
  const runs = ['a1', 'a2', 'a3', 'b1', 'b2', 'b3'].map(r => ({ run: r, model: r[0] }));
  const ref = { project: 'p', commit: 'c', brief: 'b', runs,
    findings: [{ what: '1', real: true, by: ['a1', 'b1'] }, { what: '2', real: true, by: ['b1', 'b2'] }, { what: '3', real: false, by: ['a1'] }] };
  assert.deepEqual(lib.checkReference([ref]), []);
  assert.deepEqual(lib.compareRuns(ref).filter(r => /1/.test(r.run)).map(r => [r.run, r.real, r.of, r.only, r.falseAlarms]), [['a1', 1, 2, 0, 1], ['b1', 2, 2, 1, 0]]);
  assert.ok(!/Not enough|too few/.test(lib.renderReference([ref, ref, ref])));
  assert.match(lib.renderReference([ref]), /One project is too few/);
  const bare = (project, names) => ({ ...ref, project, findings: [], runs: names.map(r => ({ run: r, model: r[0] })) });
  for (const [why, names] of [['uneven', ['a1', 'a2', 'a3', 'b1', 'b2', 'b3', 'b4']], ['two runs each', ['a1', 'a2', 'b1', 'b2']], ['one model', ['a1', 'a2', 'a3']]]) {
    assert.match(lib.renderReference([ref, bare('q', names), ref]), /Not enough to compare on: q\./, why);
  }
  assert.match(lib.renderReference([ref, ref, { ...ref, brief: 'other' }]), /different briefs/);
  assert.match(lib.renderReference([ref, ref, bare('q', ['a1', 'a2', 'a3', 'c1', 'c2', 'c3'])]), /by the same models/);
  const say = extra => lib.checkReference([{ ...ref, ...extra }]).map(p => p.problem).join();
  assert.match(say({ findings: [{ what: '4', by: ['zz'] }] }), /not judged yet.*must name the runs/);
  assert.match(say({ brief: '' }), /frozen/);
  assert.match(say({ runs: [...runs, runs[0]] }), /own name/);
});

test('the command line: from an empty folder to a check that fails when it should', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refit-'));
  const write = (f, v) => fs.writeFileSync(path.join(dir, f), typeof v === 'string' ? v : JSON.stringify(v));
  assert.equal(run(dir, 'check').code, 1);
  assert.equal(run(dir, 'nonsense').code, 1);
  assert.equal(run(dir, 'init').code, 0);
  assert.match(run(dir, 'new', NAME, '--model', 'm').err, /still has its example/);
  for (const project of ['acme/api', '../up', 5]) {
    write('roster.json', [{ project, owner: 'dana' }]);
    assert.match(run(dir, 'new', NAME, '--model', 'm').err, /can't be a project name/);
  }
  write('roster.json', [{ project: 'p' }, { project: 'P' }]);
  assert.match(run(dir, 'new', NAME, '--model', 'm').err, /twice/);
  write('roster.json', [{ project: 'p', owner: 'dana', where: 'x' }, { project: 'lost' }]);
  assert.equal(run(dir, 'new', 'someday', '--model', 'm').code, 1, 'the name must start with a date');
  assert.equal(run(dir, 'new', NAME, '--model', 'm').code, 0);
  assert.equal(run(dir, 'new', NAME, '--model', 'other').code, 1, 'a refit is started once');
  assert.match(run(dir, 'list').out, /0 of 2 projects surveyed, 1 skipped, still to do: p[\s\S]*No proposals yet/);
  write('LOG.md', 'mine');
  run(dir, 'init');
  assert.equal(fs.readFileSync(path.join(dir, 'LOG.md'), 'utf8'), 'mine');

  write(`refits/${NAME}/decisions/p.json`, `\uFEFF${JSON.stringify({ proposals: [proposal()] })}`);
  write(`refits/${NAME}/surveys/p.md`, 'A survey');
  assert.equal(run(dir, 'check').code, 0);
  assert.match(run(dir, 'list', '--owner', 'dana').out, /\| A1 \|/);
  write(`refits/${NAME}/decisions/p.json`, { proposals: [proposal({ build: BUILD })] });
  assert.equal(run(dir, 'check').code, 1);

  // One unreadable file and one stray folder don't hide the rest.
  write(`refits/${NAME}/decisions/q.json`, '{oops');
  fs.mkdirSync(path.join(dir, 'refits', 'stray'));
  const bad = run(dir, 'check');
  assert.match(bad.out, /q\.json is not valid JSON[\s\S]*built without a yes/);
  assert.match(bad.out, /stray.refit\.json is missing/);
  assert.match(run(dir, 'list').err, /can't be used/);
  assert.match(run(dir, 'list', NAME).out, new RegExp(`^# ${NAME}`));
  assert.equal(run(dir, 'list', 'nope').code, 1);

  // Neither do a wrong shape, a folder, or a broken reference file.
  write(`refits/${NAME}/decisions/q.json`, {});
  fs.mkdirSync(path.join(dir, 'refits', NAME, 'decisions', 'acme'));
  fs.mkdirSync(path.join(dir, 'reference'));
  write('reference/r.json', {});
  write('refits/stray/decisions', 'a file where a folder belongs');
  assert.match(run(dir, 'check').out, /decisions\/acme: is a folder[\s\S]*q: needs a "proposals" list[\s\S]*reference\/r: needs a "runs"/);
  assert.equal(run(dir, 'compare').code, 0);
});

test('refits go by the day they started, not by name', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refit-'));
  for (const [name, started] of [['2027-01-zeta', '2027-01-03'], ['2027-01-alpha', '2027-01-20']]) {
    fs.mkdirSync(path.join(dir, 'refits', name), { recursive: true });
    fs.writeFileSync(path.join(dir, 'refits', name, 'refit.json'), JSON.stringify({ ...INFO, started }));
  }
  assert.match(run(dir, 'list').out, /^# 2027-01-alpha/);
});

test('what the docs show is what the tool does', () => {
  assert.equal(run(EXAMPLE, 'check').code, 0);
  const compared = run(EXAMPLE, 'compare').out;
  assert.match(compared, /\| 2027-01-model-a \| model-a \| 2 \| 3 \| 2 of 3 \| 1 of 3 \| 1 of 1 \| 1 \|\n\| 2027-06-model-b \| model-b \| 2 \| 4 \| 3 of 4 \| - \| - \| 0 \|/);
  assert.match(compared, /model-b \| b1 \| 3 of 3 \| 1 \| 0/);
  const between = (file, name) => fs.readFileSync(path.join(ROOT, file), 'utf8').split(`<!-- ${name} -->`)[1].split('<!-- /')[0].trim();
  // The record in SKILL.md is all an agent has to go by, so it has to pass.
  const record = JSON.parse(between('SKILL.md', 'record').replace(/^```json|```$/g, ''));
  assert.equal(problems(refit(record.proposals, { reviews: ['MAIL1'] })), '');
  const list = run(EXAMPLE, 'list').out.replace(/^# .*\n/, '').replace(/^## (.*)$/gm, '**$1**').trim();
  assert.equal(between('README.md', 'example:list'), list);
});
