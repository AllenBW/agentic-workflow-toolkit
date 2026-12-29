'use strict';
// Remembers the last few messages of each session so the handoff check has something to
// compare against. Lives outside the repo, readable only by you, and old sessions are cleared.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { quotable } = require('./quotes.cjs');

const KEEP = 5;                          // messages per session
const MAX_CHARS = 20000;                 // per message; a pasted log needn't be kept whole
const MAX_AGE_MS = 7 * 24 * 3600 * 1000; // clear sessions idle for a week
const OURS = /^[0-9a-f]{16}\.json$/;     // the folder can be set by the user, so touch only our names

function dir() {
  const base = process.env.READBACK_STATE_DIR ||
    path.join(process.env.XDG_STATE_HOME || path.join(os.homedir(), '.local', 'state'), 'readback');
  return path.join(base, 'sessions');
}
function file(sessionId) {
  const h = crypto.createHash('sha256').update(String(sessionId)).digest('hex').slice(0, 16);
  return path.join(dir(), `${h}.json`);
}
function load(sessionId) {
  try {
    const s = JSON.parse(fs.readFileSync(file(sessionId), 'utf8'));
    if (Array.isArray(s.messages)) return s;
  } catch { /* first message, or unreadable: start clean */ }
  return { messages: [], askedOnce: false };
}
function save(sessionId, state) {
  fs.mkdirSync(dir(), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file(sessionId), JSON.stringify(state), { mode: 0o600 });
}
function remember(sessionId, message) {
  const all = [...load(sessionId).messages, message.slice(0, MAX_CHARS)];
  const messages = all.slice(-KEEP);
  // A run of short replies ("yes", "go") mustn't push out the request they belong to.
  if (!messages.some(quotable) && all.some(quotable)) messages[0] = all.filter(quotable).pop();
  save(sessionId, { messages, askedOnce: false });
}
function prune(now = Date.now()) {
  for (const f of fs.readdirSync(dir())) {
    const p = path.join(dir(), f);
    if (OURS.test(f) && now - fs.statSync(p).mtimeMs > MAX_AGE_MS) fs.unlinkSync(p);
  }
}

module.exports = { load, save, remember, prune, file, KEEP };
