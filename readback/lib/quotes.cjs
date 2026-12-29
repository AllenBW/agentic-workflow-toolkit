'use strict';
// Pure text logic: does a handoff carry the person's own words?

const RUN = 4; // consecutive words that count as a quote

function words(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .match(/[\p{L}\p{N}']+/gu) || [];
}

// "Go", "yes" and a thumbs-up turn up in any brief by accident, so they can't prove a quote.
const quotable = message => words(message).length >= RUN;

// True when `handoff` contains at least RUN consecutive words from `message`.
function quotes(handoff, message) {
  const m = words(message);
  const hay = ` ${words(handoff).join(' ')} `;
  for (let i = 0; i + RUN <= m.length; i++) {
    if (hay.includes(` ${m.slice(i, i + RUN).join(' ')} `)) return true;
  }
  return false;
}

module.exports = { quotes, quotable, words, RUN };
