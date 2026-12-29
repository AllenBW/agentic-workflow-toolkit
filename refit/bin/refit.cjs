#!/usr/bin/env node
'use strict';
// refit: keeps the records of a refit honest. Run it inside your records folder.
//   refit init                       start a records folder here
//   refit new <name> --model <id>    start one refit, e.g. 2027-03-some-model, from the roster
//   refit list [refit] [--owner X]   open proposals, ranked, as one list to pick from
//   refit check                      every rule the records must keep; exits 1 when one is broken
//   refit compare                    what each refit gave you, and the reference set if you keep one
const fs = require('node:fs');
const path = require('node:path');
const lib = require('../lib/records.cjs');

const MODULE = path.resolve(__dirname, '..');
const cwd = process.cwd();
const refitsDir = path.join(cwd, 'refits');

class UserError extends Error {}
const fail = m => { throw new UserError(m); };

function readJson(file) {
  const rel = path.relative(cwd, file);
  let raw;
  try { raw = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''); } catch { return fail(`${rel} is missing`); }
  try { return JSON.parse(raw); } catch (e) { return fail(`${rel} is not valid JSON: ${e.message}`); }
}
const isDir = p => fs.existsSync(p) && fs.statSync(p).isDirectory();
const names = (dir, ext) => (isDir(dir) ? fs.readdirSync(dir).filter(f => f.endsWith(ext)).map(f => f.slice(0, -ext.length)).sort() : []);

// Reads everything it can. A file it can't read becomes a problem in the list, not a crash.
function load() {
  if (!isDir(refitsDir)) fail('no refits/ folder here. Run this inside your records folder, or start one with: refit init');
  const problems = [];
  const tryJson = file => {
    try { return readJson(file); } catch (e) { if (!(e instanceof UserError)) throw e; problems.push({ where: 'files', problem: e.message }); return undefined; }
  };
  const refits = [];
  for (const name of fs.readdirSync(refitsDir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)) {
    const dir = path.join(refitsDir, name);
    const info = tryJson(path.join(dir, 'refit.json'));
    for (const d of isDir(path.join(dir, 'decisions')) ? fs.readdirSync(path.join(dir, 'decisions')) : []) {
      if (isDir(path.join(dir, 'decisions', d))) problems.push({ where: `${name}/decisions/${d}`, problem: 'is a folder, so nothing in it is checked. Each project gets one file, straight under decisions/' });
    }
    const projects = names(path.join(dir, 'decisions'), '.json')
      .map(project => ({ project, data: tryJson(path.join(dir, 'decisions', `${project}.json`)) })).filter(p => p.data !== undefined);
    if (info === undefined) continue;
    const c = lib.clean({ name, info, projects, reviews: names(path.join(dir, 'reviews'), '.md'), surveys: names(path.join(dir, 'surveys'), '.md') });
    refits.push(c.refit);
    problems.push(...c.problems);
  }
  refits.sort((a, b) => String(a.info.started).localeCompare(String(b.info.started)) || a.name.localeCompare(b.name));
  const reference = names(path.join(cwd, 'reference'), '.json')
    .map(project => ({ ...tryJson(path.join(cwd, 'reference', `${project}.json`)), project }));
  const roster = fs.existsSync(path.join(cwd, 'roster.json')) ? tryJson(path.join(cwd, 'roster.json')) : [];
  if (roster !== undefined && !Array.isArray(roster)) problems.push({ where: 'files', problem: 'roster.json must be a list of projects' });
  return { refits, reference, roster: Array.isArray(roster) ? roster : [], problems: [...problems, ...lib.checkReference(reference)] };
}
const warn = problems => { if (problems.length) console.error(`Some records can't be used (${problems.length}). See: refit check\n`); };

// Never overwrites: a records folder is history.
function put(file, text) {
  if (fs.existsSync(file)) { console.log(`kept    ${path.relative(cwd, file)}`); return; }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  console.log(`created ${path.relative(cwd, file)}`);
}
const json = v => `${JSON.stringify(v, null, 2)}\n`;

const ROSTER = [{ project: 'example-project', where: 'path or address', owner: 'who answers for it', skip: 'why it sits out (leave empty to include it)', notes: '' }];
const LOG = `# Log

Newest first, one section per refit: what this model found that earlier work had not, what was picked, shipped and refused, what it cost, and what we learned about running a refit. Never rewrite an earlier section.
`;

const commands = {
  init() {
    put(path.join(cwd, 'roster.json'), json(ROSTER));
    put(path.join(cwd, 'LOG.md'), LOG);
    for (const b of names(path.join(MODULE, 'briefs'), '.md')) put(path.join(cwd, 'briefs', `${b}.md`), fs.readFileSync(path.join(MODULE, 'briefs', `${b}.md`), 'utf8'));
    fs.mkdirSync(refitsDir, { recursive: true });
    console.log('\nThese records will hold weak spots of your projects. Keep the folder private.\nNext: fill in roster.json, then: refit new <year>-<month>-<model> --model <id>');
  },
  new(args) {
    const [name, flag, model] = args;
    if (!name || !/^\d{4}-\d{2}-[\w.-]+$/.test(name) || flag !== '--model' || !model) fail('usage: refit new <year>-<month>-<model> --model <id>');
    if (!fs.existsSync(refitsDir)) fail('no refits/ folder here. Start with: refit init');
    const dir = path.join(refitsDir, name);
    if (fs.existsSync(dir)) fail(`${name} already exists`);
    const roster = readJson(path.join(cwd, 'roster.json'));
    if (!Array.isArray(roster) || !roster.length || roster.some(p => !p || !p.project)) fail('roster.json must be a list of projects, each with a "project" name');
    // The name becomes a file name, on any system.
    for (const p of roster) if (typeof p.project !== 'string' || !/^[\w][\w.-]*$/.test(p.project)) fail(`"${p.project}" can't be a project name here. Use letters, digits, dots, dashes and underscores, such as acme-api, and put the address in "where"`);
    if (new Set(roster.map(p => p.project.toLowerCase())).size < roster.length) fail('roster.json has the same project name twice');
    if (roster.some(p => p.project === 'example-project')) fail('roster.json still has its example in it. List your own projects first');
    // A copy, because the roster changes over the years and this refit's owners and scope shouldn't.
    const projects = roster.map(p => {
      const skip = p.skip || (p.owner ? '' : 'nobody answers for it');
      return { project: p.project, owner: p.owner || '', ...(skip ? { skip } : {}) };
    });
    put(path.join(dir, 'refit.json'), json({ model, started: new Date().toLocaleDateString('sv-SE'), status: 'open', budget: '', spent: '', projects }));
    for (const d of ['surveys', 'decisions', 'reviews']) put(path.join(dir, d, '.gitkeep'), '');
  },
  list(args) {
    const at = args.indexOf('--owner');
    const owner = at < 0 ? '' : args.splice(at, 2)[1];
    if (at >= 0 && !owner) fail('--owner needs a name');
    const { refits, problems } = load();
    const refit = args[0] ? refits.find(r => r.name === args[0]) : refits[refits.length - 1];
    if (!refit) fail(args[0] ? `no refit called ${args[0]}` : 'no refit yet. Start one with: refit new');
    warn(problems);
    process.stdout.write(`# ${refit.name}\n\n${lib.renderList(refit, owner)}`);
  },
  check() {
    const { refits, roster, problems: unread } = load();
    const problems = [...unread, ...lib.check(refits, roster)];
    for (const p of problems) console.log(`${p.where}: ${p.problem}`);
    if (problems.length) { console.log(`\n${problems.length} to fix.`); return 1; }
    console.log('Fine.');
    for (const r of refits) console.log(`${r.name}: ${lib.renderProgress(r)}`);
    return 0;
  },
  compare() {
    const { refits, reference, problems } = load();
    warn(problems);
    process.stdout.write(lib.renderCompare(refits));
    const usable = reference.filter(ref => !lib.checkReference([ref]).length);
    if (usable.length) process.stdout.write(`\n## Reference set\n\n${lib.renderReference(usable)}`);
  }
};

const [cmd, ...args] = process.argv.slice(2);
if (!Object.hasOwn(commands, cmd || '')) {
  console.error('usage: refit init | new <name> --model <id> | list [refit] [--owner <name>] | check | compare');
  process.exitCode = 1;
} else {
  try { process.exitCode = commands[cmd](args) || 0; }
  catch (e) { if (!(e instanceof UserError)) throw e; console.error(`Error: ${e.message}`); process.exitCode = 1; }
}
