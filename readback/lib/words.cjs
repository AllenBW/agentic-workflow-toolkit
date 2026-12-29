'use strict';
// Not every prompt is something the person typed: reports from other agents and the output of
// commands arrive as prompts too, wrapped in Claude Code's own tags. A pasted <div> is theirs.
const HARNESS_TAG = new RegExp(`^<(${[
  'task-notification', 'system-reminder', 'teammate-message', 'agent-message', 'cross-session-message', 'fork-boilerplate', 'channel source=',
  'command-name', 'command-message', 'command-args', 'local-command-stdout', 'local-command-stderr', 'local-command-caveat',
  'bash-input', 'bash-stdout', 'bash-stderr'
].join('|')})[\\s>"]`);

const isHarness = text => HARNESS_TAG.test(String(text).trim());

module.exports = { isHarness };
