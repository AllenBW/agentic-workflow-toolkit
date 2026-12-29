#!/usr/bin/env node
'use strict';
// Reads Claude Code's saved sessions and prints what you said beside what came back, so an
// audit starts from your exact words and a count that no model made up. Read-only and local.
//
//   node pairs.cjs --from YYYY-MM-DD --to YYYY-MM-DD [--project PART_OF_PATH] [--count] [--out FILE]
//
// The session format is Claude Code's own and can change. Prompts that weren't yours are left
// out and counted, so check the count against what you remember.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { isHarness } = require('../lib/words.cjs');

const SAID_MAX = 2000;
const REPLY_MAX = 700;

const cut = (s, n) => (s.length > n ? `${s.slice(0, n)} [cut]` : s);
const two = n => String(n).padStart(2, '0');
const day = ts => { const d = new Date(ts); return isNaN(d) ? '' : `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`; };
const time = ts => { const d = new Date(ts); return `${two(d.getHours())}:${two(d.getMinutes())}`; };

function textOf(content) {
  if (typeof content === 'string') return content.trim();
  if (!Array.isArray(content)) return '';
  return content.filter(b => b && b.type === 'text' && typeof b.text === 'string').map(b => b.text).join('\n').trim();
}

// Some of your words are saved with a tool's result: what you typed when you turned a step down
// or let it through, and your answers to the agent's own questions. Corrections often arrive
// that way. Matched from the start, so a file that merely holds such a sentence isn't you.
function saidInResult(content) {
  for (const b of content) {
    if (!b || b.type !== 'tool_result') continue;
    const t = textOf(b.content);
    const no = t.match(/^The user doesn't want to proceed with this tool use\.[\s\S]*?the user said:\s*([\s\S]+)/);
    if (no) return `(turning a step down) ${no[1].trim()}`;
    const answers = t.match(/^(?:Your questions have been answered|User has answered your questions|The user answered):\s*([\s\S]+)/);
    if (answers) return `(answering a question) ${answers[1].replace(/\s*(?:You can now continue with|Read the answers carefully) [^"]*$/, '').trim()}`;
  }
  const beside = textOf(content.filter(b => b && b.type === 'text' && !isHarness(b.text) && !/^\s*\[Request interrupted/.test(b.text)));
  return beside ? `(beside a step's result) ${beside}` : '';
}

// classify(row) -> { said } for something the person said, { skip: reason } for a prompt that
// wasn't theirs, or {} for everything else. A skip with "during" arrives while the agent is still
// working on what the person said, so the replies after it still belong to them.
function classify(row) {
  const queued = row.type === 'attachment' && row.attachment && row.attachment.type === 'queued_command';
  if (row.type !== 'user' && !queued) return {};
  if (row.isSidechain) return { skip: 'subagent', during: true };
  if (row.isMeta || row.isCompactSummary) return {}; // notes the harness adds to a turn
  const content = queued ? row.attachment.prompt : row.message && row.message.content;
  if (Array.isArray(content) && content.some(b => b && b.type === 'tool_result')) {
    const said = saidInResult(content);
    return said ? { said } : {};
  }
  const origin = queued ? row.attachment.origin : row.origin;
  // A note from the harness can share a row with your words. Only drop the note.
  const own = Array.isArray(content) ? content.filter(b => b && !(b.type === 'text' && /^\s*<system-reminder>/.test(b.text))) : content;
  const text = textOf(own);
  if ((origin && origin.kind === 'task-notification') || text.startsWith('<task-notification')) return { skip: 'reports from background work', during: true };
  if (origin && origin.kind && origin.kind !== 'human') return { skip: 'from another agent' };
  if (row.turnOrigin === 'scheduled') return { skip: 'scheduled' };
  if (!text) return { skip: 'no text' };
  if (text.startsWith('[Request interrupted')) return {};
  const args = text.match(/<command-args>([\s\S]*?)<\/command-args>/);
  if (isHarness(text) && args && args[1].trim()) return { said: `(after ${(text.match(/<command-name>(.*?)<\/command-name>/) || ['', 'a command'])[1]}) ${args[1].trim()}` };
  if (isHarness(text)) return { skip: 'commands and automatic messages' };
  return { said: text };
}

// pairs(rows) -> { pairs, skipped }, for the rows of one session file, in order.
function pairs(rows) {
  const out = [];
  const skipped = [];
  const seen = new Set(); // a resumed session can repeat earlier rows
  let open = null;
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    if (row.uuid) { if (seen.has(row.uuid)) continue; seen.add(row.uuid); }
    const { said, skip, during } = classify(row);
    const id = { uuid: row.uuid, ts: row.timestamp, cwd: String(row.cwd || '') };
    if (said) {
      open = { ...id, session: String(row.sessionId || '').slice(0, 8), said, first: '', last: '', texts: 0, tools: {}, model: '' };
      out.push(open);
    } else if (skip) {
      if (!during) open = null; // what follows answers that prompt, not the person
      skipped.push({ ...id, reason: skip });
    } else if (open && row.type === 'assistant' && !row.isSidechain && row.message) {
      const t = textOf(row.message.content);
      if (t) { if (!open.first) open.first = t; open.last = t; open.texts++; }
      if (!open.model && row.message.model) open.model = String(row.message.model);
      for (const b of Array.isArray(row.message.content) ? row.message.content : []) {
        if (b && b.type === 'tool_use') open.tools[b.name] = (open.tools[b.name] || 0) + 1;
      }
    }
  }
  return { pairs: out, skipped };
}

// A forked session starts with a copy of the one it came from. Keep each row once, in the copy
// where the most came back.
function once(list) {
  const best = new Map();
  for (const p of list) {
    const key = p.uuid || Symbol('no id');
    const other = best.get(key);
    if (!other || (p.texts || 0) > (other.texts || 0)) best.set(key, p);
  }
  return [...best.values()];
}

function render(list) {
  return list.map((p, i) => {
    const tools = Object.entries(p.tools).map(([n, c]) => (c > 1 ? `${n} x${c}` : n)).join(', ');
    const between = p.texts > 2 ? [`(${p.texts - 2} more texts in between)`] : [];
    return [
      `## ${i + 1} | ${day(p.ts)} ${time(p.ts)} | ${path.basename(p.cwd)} | session ${p.session}${p.model ? ` | ${p.model}` : ''}`,
      `SAID: ${cut(p.said, SAID_MAX)}`,
      `CAME BACK: ${cut(p.first, REPLY_MAX) || '(no text)'}`,
      ...between,
      ...(p.texts > 1 ? [`ENDED WITH: ${cut(p.last, REPLY_MAX)}`] : []),
      ...(tools ? [`TOOLS: ${tools}`] : [])
    ].join('\n');
  }).join('\n\n');
}

function sessionFiles(root) {
  const files = [];
  for (const d of fs.readdirSync(root, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    // Only the top level: subagent sessions sit in folders below it.
    for (const f of fs.readdirSync(path.join(root, d.name), { withFileTypes: true })) {
      if (f.isFile() && f.name.endsWith('.jsonl')) files.push(path.join(root, d.name, f.name));
    }
  }
  return files;
}

function main(argv) {
  const opt = { root: path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects') };
  const stop = m => { console.error(m); return 1; };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--count') opt.count = true;
    else if (['--from', '--to', '--project', '--out', '--root'].includes(k) && argv[i + 1] && !argv[i + 1].startsWith('--')) opt[k.slice(2)] = argv[++i];
    else return stop(`Unknown or incomplete option: ${k}`);
  }
  for (const k of ['from', 'to']) if (opt[k] && day(`${opt[k]}T12:00:00`) !== opt[k]) return stop(`--${k} takes a real date, as YYYY-MM-DD`);
  if (opt.from && opt.to && opt.from > opt.to) return stop('--from is after --to');

  let files;
  try { files = sessionFiles(opt.root); } catch { return stop(`No saved sessions at ${opt.root}`); }
  const inWindow = p => (!opt.from || day(p.ts) >= opt.from) && (!opt.to || day(p.ts) <= opt.to) && (!opt.project || p.cwd.includes(opt.project));
  const found = [];
  const left = [];
  let badLines = 0;
  const badFiles = [];
  for (const f of files) {
    try {
      const rows = [];
      for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
        if (!line.trim()) continue;
        try { rows.push(JSON.parse(line)); } catch { badLines++; }
      }
      // Pair the whole file first and cut to the window afterwards, so a late reply keeps its message.
      const r = pairs(rows);
      found.push(...r.pairs.filter(inWindow));
      left.push(...r.skipped.filter(inWindow));
    } catch (e) { badFiles.push(`${path.basename(f)} (${e.message})`); }
  }
  const all = once(found);
  const skipped = {};
  for (const s of once(left)) skipped[s.reason] = (skipped[s.reason] || 0) + 1;
  all.sort((a, b) => String(a.ts).localeCompare(String(b.ts)));
  if (!opt.count) {
    const body = `${render(all)}\n`;
    if (opt.out) {
      fs.writeFileSync(opt.out, body, { mode: 0o600 });
      fs.chmodSync(opt.out, 0o600); // the mode above only applies to a new file
      console.log(`Wrote ${opt.out}, readable only by you`);
    } else process.stdout.write(`${body}\n`);
  }
  console.log(`Messages from you: ${all.length}, on ${new Set(all.map(p => day(p.ts))).size} days, in ${new Set(all.map(p => p.session)).size} of ${files.length} saved sessions`);
  console.log(`Left out, not yours: ${Object.entries(skipped).map(([k, n]) => `${n} ${k}`).join(', ') || 'none'}`);
  if (badLines) console.log(`Lines that couldn't be read: ${badLines}`);
  if (badFiles.length) console.log(`Files that couldn't be read: ${badFiles.join(', ')}`);
  return 0;
}

if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { pairs, classify, render };
