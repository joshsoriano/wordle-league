// Small pieces shared by both pages.
import { isDemo, isSample } from './store.js';
import { FAIL, DNP, scoreDay, WIN_POINTS, TIE_POINTS, fromYmd } from './league.js';

export const $ = (sel) => document.querySelector(sel);

const fmt = (opts) => { const f = new Intl.DateTimeFormat('en-US', opts); return (s) => f.format(fromYmd(s)); };
export const monthName = fmt({ month: 'long', year: 'numeric' });
export const dayName = fmt({ weekday: 'short', month: 'short', day: 'numeric' });
export const longDay = fmt({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Wordle colors: green for an outright win, yellow for a tie, gray for no points.
export function tileClass(scores, id) {
  const pts = scoreDay(scores)[id];
  return pts === WIN_POINTS ? 'win' : pts === TIE_POINTS ? 'tie' : scores?.[id] ? 'none' : 'blank';
}
// A red X marks a fail or a DNP. Blank means nothing has been entered.
export function scoreTile(scores, p) {
  const s = scores?.[p.id];
  const tile = (kind, text, said) => `<span class="tile ${kind}" role="img" aria-label="${p.name}: ${said}">${text}</span>`;
  if (s === FAIL) return tile('miss', 'X', 'failed');
  if (s === DNP) return tile('miss', 'X', 'did not play');
  if (!s) return tile('blank', '', 'not entered');
  const kind = tileClass(scores, p.id);
  return tile(kind, s, `${s === 1 ? '1 guess' : `${s} guesses`}${{ win: ', win, 3 points', tie: ', tie, 1 point' }[kind] ?? ''}`);
}

// Rank as a Wordle tile: green for first, yellow for second, gray for third, or all plain.
export const rankBadge = (rank, plain) => `<span class="tile rank ${(!plain && { 1: 'win', 2: 'tie', 3: 'none' }[rank]) || 'blank'}">${rank}</span>`;

// Demo banner with a switch between the empty league and sample scores.
export function showDemoBanner() {
  if (!isDemo) return;
  $('#demo').hidden = false;
  $('#demo-text').textContent = isSample ? 'Sample scores, as if today were February 18.' : 'Demo mode: scores stay in this browser.';
  const toggle = $('#sample');
  toggle.textContent = isSample ? 'Back to empty' : 'Show sample scores';
  toggle.href = isSample ? location.pathname : '?sample';
  if (isSample) for (const a of document.querySelectorAll('a[data-page]')) a.href += '?sample';
}

export function showStatus(state) {
  const el = $('#status');
  el.className = `status ${state}`;
  el.textContent = { live: 'Live', connecting: 'Connecting…', demo: 'Demo' }[state];
}

// Re-render without losing keyboard focus.
export function render(el, html) {
  const id = el.contains(document.activeElement) && document.activeElement.id;
  el.innerHTML = html;
  if (id) document.getElementById(id)?.focus({ preventScroll: true });
}
