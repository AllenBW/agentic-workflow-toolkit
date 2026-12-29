#!/usr/bin/env node
'use strict';
// UserPromptSubmit hook: puts the rule next to every message, and remembers the message
// for the handoff check. Never blocks a prompt: any failure stays silent.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const store = require('../lib/store.cjs');
const { isHarness } = require('../lib/words.cjs');

function firstReadable(files) {
  for (const f of files) {
    try { const t = fs.readFileSync(f, 'utf8').trim(); if (t) return t; } catch { /* next */ }
  }
  return '';
}

// A shift run is usually unattended: nobody can answer, so "ask me" has to become "log it".
function inShiftRun(root) {
  const s = path.join(root, '.shift');
  return fs.existsSync(path.join(s, 'config.json')) && !fs.existsSync(path.join(s, 'summary.md'));
}

try {
  const input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
  // cwd follows Claude into subfolders; the project folder doesn't move.
  const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const config = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
  const prompt = typeof input.prompt === 'string' ? input.prompt.trim() : '';

  if (input.session_id && prompt && !isHarness(prompt)) {
    try { store.remember(input.session_id, prompt); store.prune(); } catch { /* the rule still goes out */ }
  }

  let rule = firstReadable([
    path.join(root, '.claude', 'readback.md'), // your wording for this project
    path.join(config, 'readback.md'),          // your wording everywhere
    path.join(__dirname, '..', 'rule.md')
  ]);
  if (rule && inShiftRun(root)) {
    rule += '\nThis is a shift run, so there may be nobody here to answer. Where the rule says to ask, don\'t wait: pick the reading that is easiest to undo and append both readings to .shift/log.md.';
  }
  if (rule) {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: rule }
    }));
  }
} catch { /* fail open */ }
