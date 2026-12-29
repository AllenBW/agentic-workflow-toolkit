'use strict';
// Pure logic for wiring readback's two hooks into a Claude Code settings object.
// The file handling lives in install.sh, as it does in shift.

const WIRING = [
  { event: 'UserPromptSubmit', script: 'readback-prompt.cjs' },
  { event: 'PreToolUse', script: 'readback-handoff.cjs', matcher: 'Agent' }
];

// mergeHooks(settings, hooksDir) -> { settings, action: 'added' | 'updated' | 'unchanged' }
// Leaves every other hook alone, including one that shares a group with ours.
function mergeHooks(settings, hooksDir) {
  const next = { ...(settings || {}), hooks: { ...((settings || {}).hooks || {}) } };
  let action = 'unchanged';
  for (const { event, script, matcher } of WIRING) {
    const command = `node "${hooksDir}/${script}"`;
    const groups = Array.isArray(next.hooks[event]) ? next.hooks[event] : [];
    const isOurs = h => !!h && typeof h.command === 'string' && h.command.includes(script);
    const ours = groups.flatMap(g => (g.hooks || []).filter(isOurs));
    if (ours.length === 1 && ours[0].command === command) continue;
    const kept = groups
      .map(g => (g.hooks || []).some(isOurs) ? { ...g, hooks: g.hooks.filter(h => !isOurs(h)) } : g)
      .filter(g => !Array.isArray(g.hooks) || g.hooks.length);
    next.hooks[event] = [...kept, { ...(matcher ? { matcher } : {}), hooks: [{ type: 'command', command }] }];
    action = ours.length || action === 'updated' ? 'updated' : 'added';
  }
  return { settings: next, action };
}

// removeHooks(settings) -> { settings, action: 'removed' | 'unchanged' }
// Takes out readback's hooks and any group or event that only held them.
function removeHooks(settings) {
  const next = { ...(settings || {}) };
  if (!next.hooks) return { settings: next, action: 'unchanged' };
  next.hooks = { ...next.hooks };
  let action = 'unchanged';
  for (const { event, script } of WIRING) {
    if (!Array.isArray(next.hooks[event])) continue;
    const isOurs = h => !!h && typeof h.command === 'string' && h.command.includes(script);
    if (!next.hooks[event].some(g => (g.hooks || []).some(isOurs))) continue;
    action = 'removed';
    const kept = next.hooks[event]
      .map(g => (g.hooks || []).some(isOurs) ? { ...g, hooks: g.hooks.filter(h => !isOurs(h)) } : g)
      .filter(g => !Array.isArray(g.hooks) || g.hooks.length);
    if (kept.length) next.hooks[event] = kept; else delete next.hooks[event];
  }
  if (!Object.keys(next.hooks).length) delete next.hooks;
  return { settings: next, action };
}

module.exports = { mergeHooks, removeHooks };
