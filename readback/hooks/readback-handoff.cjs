#!/usr/bin/env node
'use strict';
// PreToolUse hook on Agent: when Claude briefs a subagent without quoting you, send the
// brief back once with your own words attached. The second try always goes through, so a
// lookup that needs no quote costs one extra round at most per message.
const fs = require('node:fs');
const store = require('../lib/store.cjs');
const { quotes, quotable } = require('../lib/quotes.cjs');

const MAX = 1500;
const cut = s => (s.length > MAX ? `${s.slice(0, MAX)} [cut]` : s);

try {
  const input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
  const brief = input.tool_input && input.tool_input.prompt;
  // agent_id is set when a subagent makes the call; only the main session has your words.
  // A fork inherits the whole conversation, so it already has them.
  const fork = !!input.tool_input && input.tool_input.subagent_type === 'fork';
  if (input.session_id && !input.agent_id && !fork && typeof brief === 'string') {
    const s = store.load(input.session_id);
    const long = s.messages.filter(quotable);
    if (long.length && !s.askedOnce && !long.some(m => quotes(brief, m))) {
      store.save(input.session_id, { ...s, askedOnce: true });
      const last = s.messages[s.messages.length - 1];
      const said = quotable(last) ? cut(last) : `${cut(long[long.length - 1])}\n\nAnd after that:\n${last}`;
      process.stdout.write(JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision: 'deny',
          permissionDecisionReason:
            'readback: this brief paraphrases the person and quotes nothing they said. ' +
            'Put their own words for this work in it, mark anything you added as yours, then send it again. ' +
            'If it needs no quote, such as a lookup or a blind review, send it again as it is.\n\n' +
            `What they said last:\n${said}`
        }
      }));
    }
  }
} catch { /* fail open: a broken check must never stop the work */ }
