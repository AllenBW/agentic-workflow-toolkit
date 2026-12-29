'use strict';
// Pure logic over refit records: what is allowed, how proposals rank, how refits compare.
// Files are read and written by bin/refit.cjs.

const SIZES = ['small', 'medium', 'large'];
const RISKS = ['none', 'low', 'medium', 'high'];
const EVIDENCE = ['ran', 'read', 'unchecked'];      // saw it happen, saw it in the code, neither
const ORIGINS = ['new', 'known', 'again'];          // new to us, already on a list, proposed in a refit before
const CHOICES = ['yes', 'no', 'later'];
const VERDICTS = ['safe', 'fix first', 'do not merge'];

const has = v => typeof v === 'string' && v.trim() !== '';
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !isNaN(new Date(v)) && new Date(v).toISOString().startsWith(v);
// Git shortens commit ids, so 4f1c2ab and 4f1c2ab9e0... are one commit.
const isCommit = v => has(v) && /^[0-9a-f]{7,64}$/i.test(v);
const sameCommit = (a, b) => {
  if (!isCommit(a) || !isCommit(b)) return false;
  const [short, long] = [a.toLowerCase(), b.toLowerCase()].sort((x, y) => x.length - y.length);
  return long.startsWith(short);
};

// clean(refit) -> { refit, problems }: the same refit with anything of the wrong shape taken out
// and reported, so one bad file can't stop the check of everybody else's.
function clean(raw) {
  const problems = [];
  const say = (where, problem) => problems.push({ where: `${raw.name}/${where}`, problem });
  const info = isObj(raw.info) ? raw.info : {};
  const listed = (Array.isArray(info.projects) ? info.projects : []).filter(p => isObj(p) && has(p.project));
  const projects = [];
  for (const p of raw.projects) {
    if (!isObj(p.data) || !Array.isArray(p.data.proposals)) { say(p.project, 'needs a "proposals" list, even an empty one'); continue; }
    const proposals = p.data.proposals.filter(x => isObj(x) && has(x.id));
    if (proposals.length < p.data.proposals.length) say(p.project, 'has a proposal without an id');
    projects.push({ project: p.project, owner: (listed.find(l => l.project === p.project) || {}).owner || '', proposals });
  }
  return { refit: { name: raw.name, info, listed, projects, reviews: raw.reviews || [], surveys: raw.surveys || [] }, problems };
}

const answered = p => isObj(p.answer) && CHOICES.includes(p.answer.choice);

// The refusal a re-proposal has to answer for, however many refits ago it was.
function refusal(p, earlier) {
  const seen = new Set();
  for (let at = p.earlier; has(at) && !seen.has(at); at = earlier.get(at).earlier) {
    seen.add(at);
    const before = earlier.get(at);
    if (!before) return '';
    if (answered(before) && before.answer.choice === 'no') return at;
    if (has(before.changed)) return ''; // already explained, and not refused since
  }
  return '';
}

// check(refits, roster) -> [{ where, problem }]; refits come from clean(), oldest first. roster is
// optional: with it, a project added since an open refit started is reported, not forgotten.
function check(refits, roster = []) {
  const problems = [];
  const earlier = new Map(); // "refit/id" -> proposal
  for (const refit of refits) {
    const say = (where, problem) => problems.push({ where: `${refit.name}/${where}`, problem });
    const { info, listed } = refit;
    if (!has(info.model)) say('refit.json', 'name the model this refit ran on');
    if (!isDate(info.started)) say('refit.json', 'needs the date it started');
    if (!['open', 'done'].includes(info.status)) say('refit.json', '"status" must be open or done');
    if (info.status === 'open') {
      for (const r of roster) {
        if (isObj(r) && has(r.project) && !listed.some(l => l.project === r.project)) say('refit.json', `${r.project} is in the roster but not in this open refit: add it to "projects", or give it a "skip" reason there`);
      }
    }
    if (info.status === 'done') for (const name of progress(refit).missing) say(name, 'was neither surveyed nor skipped with a reason, so this refit isn\'t done');

    const ids = new Set();
    // A go-ahead is somebody's: who, when, and the words they used.
    const goAhead = (at, what, g, project, owner) => {
      if (!isObj(g) || !has(g.by) || !isDate(g.on) || !has(g.words)) say(at, `${what} needs its own go-ahead: "by", "on" and the exact "words"`);
      else if (has(owner) && g.by !== owner) say(at, `only ${owner} answers for ${project}, not ${g.by}`);
    };
    for (const { project, owner, proposals } of refit.projects) {
      if (!listed.some(l => l.project === project)) say(project, 'is not in this refit\'s list of projects (refit.json)');
      if (!refit.surveys.includes(project)) say(project, `has decisions but no survey (surveys/${project}.md)`);
      if (!has(owner) && proposals.some(p => p.answer)) say(project, 'has answers but no owner in refit.json, so nobody could have given them');
      for (const p of proposals) {
        const at = `${project}/${p.id}`;
        if (ids.has(p.id)) say(at, 'this id is used twice in the refit');
        ids.add(p.id);
        if (!has(p.notice)) say(at, 'say what a user or the owner would notice ("notice")');
        if (!has(p.proof)) say(at, 'say how it would be proven done ("proof")');
        for (const [k, allowed] of [['size', SIZES], ['risk', RISKS], ['evidence', EVIDENCE], ['origin', ORIGINS]]) {
          if (!allowed.includes(p[k])) say(at, `"${k}" must be one of: ${allowed.join(', ')}`);
        }
        if ((p.origin === 'again' || p.earlier !== undefined) && !earlier.has(p.earlier)) say(at, 'was proposed before, so "earlier" must name it as <refit>/<id>');
        const refused = refusal(p, earlier);
        if (refused && !has(p.changed)) say(at, `was refused in ${refused}: say what "changed", or drop it`);

        const { answer, build, review, merged, shipped } = p;
        if (answer) {
          if (!answered(p)) say(at, `the answer's "choice" must be one of: ${CHOICES.join(', ')}`);
          goAhead(at, 'the answer', answer, project, owner);
        }
        if (build) {
          if (!answered(p) || answer.choice !== 'yes') say(at, 'was built without a yes');
          if (has(p.needsOwner)) say(at, 'was built while it still needs something from the owner ("needsOwner")');
          if (!has(build.by) || !isCommit(build.commit)) say(at, 'the build needs who made it ("by") and the id of its last "commit", 7 characters or more, in quotes');
        }
        if (review) {
          if (!VERDICTS.includes(review.verdict)) say(at, `the verdict must be one of: ${VERDICTS.join(', ')}`);
          if (!Number.isInteger(review.faults) || review.faults < 0) say(at, 'the review needs how many "faults" the first look found, as a number');
          if (!has(review.by)) say(at, 'the review needs who did it ("by")');
          else if (build && review.by === build.by) say(at, 'was reviewed by its own builder');
          if (!isCommit(review.commit)) say(at, 'the review needs the id of the "commit" it looked at, 7 characters or more, in quotes');
          else if (!merged && review.verdict === 'safe' && build && isCommit(build.commit) && !sameCommit(review.commit, build.commit)) say(at, 'was called safe at another commit than the build\'s last one, so it needs another look');
          if (!refit.reviews.includes(p.id)) say(at, `the review itself is missing (reviews/${p.id}.md)`);
        }
        if (merged) {
          goAhead(at, 'merging', merged, project, owner);
          if (!build) say(at, 'is marked merged but has no build');
          if (!review) say(at, 'was merged without a review');
          else if (review.verdict !== 'safe') say(at, `was merged on the verdict "${review.verdict}"`);
          else if (!sameCommit(review.commit, merged.commit)) say(at, 'was merged at another commit than the one reviewed (or one of the two "commit" ids isn\'t a real one of 7 characters or more)');
          if (answered(p) && isDate(answer.on) && isDate(merged.on) && merged.on < answer.on) say(at, 'was merged before the yes to build it');
        }
        if (shipped) {
          goAhead(at, 'shipping', shipped, project, owner);
          if (!merged) say(at, 'is marked shipped but not merged');
          else if (isDate(merged.on) && isDate(shipped.on) && shipped.on < merged.on) say(at, 'was shipped before it was merged');
          if (!has(shipped.seen)) say(at, 'say what somebody saw in the live thing after it shipped ("seen")');
        }
      }
    }
    for (const { proposals } of refit.projects) for (const p of proposals) earlier.set(`${refit.name}/${p.id}`, p);
  }
  return problems;
}

// progress(refit) -> which of its projects were surveyed, skipped (with a reason) or are missing
function progress(refit) {
  const surveyed = [], skipped = [], missing = [];
  for (const l of refit.listed) {
    if (refit.projects.some(p => p.project === l.project)) surveyed.push(l.project);
    else if (has(l.skip)) skipped.push(l.project);
    else missing.push(l.project);
  }
  return { surveyed, skipped, missing };
}
function renderProgress(refit) {
  const { surveyed, skipped, missing } = progress(refit);
  return `${surveyed.length} of ${refit.listed.length} projects surveyed, ${skipped.length} skipped${missing.length ? `, still to do: ${missing.join(', ')}` : ''}.`;
}

const place = (list, v) => { const i = list.indexOf(v); return i < 0 ? list.length : i; };

// pick(refit, keep) -> matching proposals, best first. "rank" (1 is best) wins over the default
// order, which only puts small, safe, checked work on top. Worth is for a person to judge.
function pick(refit, keep) {
  return refit.projects
    .flatMap(({ project, owner, proposals }) => proposals.map(p => ({ project, owner, ...p })))
    .filter(keep)
    .sort((a, b) => (a.rank || Infinity) - (b.rank || Infinity) || // Infinity - Infinity is NaN, so ties fall through
      place(SIZES, a.size) - place(SIZES, b.size) ||
      place(RISKS, a.risk) - place(RISKS, b.risk) ||
      place(EVIDENCE, a.evidence) - place(EVIDENCE, b.evidence));
}

const cell = v => String(v === undefined || v === null ? '' : v).replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
const row = cells => `| ${cells.map(cell).join(' | ')} |`;
const table = list => [row(['#', 'Project', 'What you would notice', 'Size', 'Risk', 'Evidence', 'Origin']), '|---|---|---|---|---|---|---|',
  ...list.map(p => row([p.id, p.project, p.notice, p.size, p.risk, p.evidence, p.origin === 'again' ? `again: ${p.changed || p.earlier || ''}` : p.origin]))].join('\n');

function renderList(refit, owner) {
  const mine = p => !owner || p.owner === owner;
  const waiting = pick(refit, p => mine(p) && !answered(p));
  const later = pick(refit, p => mine(p) && answered(p) && p.answer.choice === 'later');
  const ready = waiting.filter(p => !has(p.needsOwner));
  const stuck = pick(refit, p => mine(p) && has(p.needsOwner) && !p.build && (!answered(p) || p.answer.choice === 'yes'));
  const parts = [renderProgress(refit)];
  if (!pick(refit, mine).length) parts.push('No proposals yet.');
  else if (!waiting.length) parts.push('Every proposal has an answer.');
  if (ready.length) parts.push(`## Ready to build on a yes (${ready.length})\n\n${table(ready)}`);
  if (stuck.length) parts.push(`## Needs something from the owner first (${stuck.length})\n\n${table(stuck)}\n\n${stuck.map(p => `- **${p.id}:** ${cell(p.needsOwner)}`).join('\n')}`);
  if (later.length) parts.push(`## Left for later (${later.length})\n\n${later.map(p => `- **${p.id}**, ${p.project}: ${cell(p.notice)}`).join('\n')}`);
  return `${parts.join('\n\n')}\n`;
}

// summary(refit) -> the counts behind one row of the comparison
function summary(refit) {
  const all = refit.projects.flatMap(p => p.proposals);
  const n = f => all.filter(f).length;
  return {
    surveyed: progress(refit).surveyed.length, proposed: all.length, fresh: n(p => p.origin === 'new'),
    answered: n(answered), yes: n(p => answered(p) && p.answer.choice === 'yes'),
    reviewed: n(p => p.review && Number.isInteger(p.review.faults)), faulty: n(p => p.review && p.review.faults > 0),
    shipped: n(p => p.shipped)
  };
}

const share = (part, whole) => (whole ? `${part} of ${whole}` : '-');

function renderCompare(refits) {
  const lines = [row(['Refit', 'Model', 'Surveyed', 'Proposed', 'New to us', 'Picked, of those answered', 'Builds with a fault at first review', 'Shipped']), '|---|---|---|---|---|---|---|---|'];
  for (const r of refits) {
    const s = summary(r);
    lines.push(row([r.name, r.info.model, s.surveyed, s.proposed, share(s.fresh, s.proposed), share(s.yes, s.answered), share(s.faulty, s.reviewed), s.shipped]));
  }
  return `${lines.join('\n')}\n\nThis shows what each refit gave you, not which model is better: the projects, the brief and the easy finds were different each time. For that, use a reference set.\n`;
}

// Reference set: the same projects, frozen at one commit, read by each model on the same brief.
// ref: { project, commit, brief, runs: [{ run, model }], findings: [{ what, real, by: [run] }] }
function checkReference(refs) {
  const problems = [];
  for (const ref of refs) {
    const say = problem => problems.push({ where: `reference/${ref.project}`, problem });
    const listOf = v => Array.isArray(v) && v.every(isObj);
    if (!listOf(ref.runs) || !ref.runs.length || !listOf(ref.findings)) { say('needs a "runs" list and a "findings" list'); continue; }
    if (!has(ref.commit) || !has(ref.brief)) say('needs the frozen "commit" and the "brief" version, the same for every run');
    const names = new Set(ref.runs.map(r => r.run));
    if (names.size !== ref.runs.length || ref.runs.some(r => !has(r.run) || !has(r.model))) say('every run needs its own name and a model');
    for (const f of ref.findings) {
      if (typeof f.real !== 'boolean') say(`"${f.what}" is not judged yet: "real" must be true or false`);
      if (!Array.isArray(f.by) || !f.by.length || f.by.some(b => !names.has(b))) say(`"${f.what}" must name the runs that found it`);
    }
  }
  return problems;
}

// compareRuns(ref) -> per run: real finds, finds no other model made, false alarms
function compareRuns(ref) {
  const model = Object.fromEntries(ref.runs.map(r => [r.run, r.model]));
  return ref.runs.map(({ run, model: m }) => {
    const mine = ref.findings.filter(f => f.by.includes(run));
    const real = mine.filter(f => f.real);
    return { run, model: m, real: real.length, of: ref.findings.filter(f => f.real).length,
      only: real.filter(f => f.by.every(b => model[b] === m)).length, falseAlarms: mine.length - real.length };
  });
}

function renderReference(refs) {
  const lines = [row(['Project', 'Model', 'Run', 'Real problems found', 'Found by no other model', 'False alarms']), '|---|---|---|---|---|---|'];
  const uneven = [];
  for (const ref of refs) {
    for (const r of compareRuns(ref)) lines.push(row([ref.project, r.model, r.run, share(r.real, r.of), r.only, r.falseAlarms]));
    const counts = new Map();
    for (const r of ref.runs) counts.set(r.model, (counts.get(r.model) || 0) + 1);
    const n = [...counts.values()];
    if (counts.size < 2 || Math.min(...n) < 3 || new Set(n).size > 1) uneven.push(ref.project);
  }
  const notes = [];
  if (uneven.length) notes.push(`Not enough to compare on: ${uneven.join(', ')}. Every model needs the same number of runs on a project, and at least three, or a lucky run looks like a better model.`);
  const alike = f => new Set(refs.map(f)).size === 1;
  if (!alike(ref => ref.brief)) notes.push('The projects used different briefs, so don\'t add them up.');
  if (!alike(ref => [...new Set(ref.runs.map(r => r.model))].sort().join())) notes.push('Not every project was read by the same models, so don\'t add them up.');
  if (refs.length < 3) notes.push(`${refs.length === 1 ? 'One project is' : 'Two projects are'} too few to say anything general. Use at least three.`);
  notes.push('Runs of one model differ too. Call one model better at finding problems only when its runs beat the other\'s clearly, and in the same direction on every project.');
  return `${lines.join('\n')}\n\n${notes.join('\n\n')}\n`;
}

module.exports = { clean, check, progress, pick, answered, renderList, renderProgress, summary, renderCompare, checkReference, compareRuns, renderReference };
