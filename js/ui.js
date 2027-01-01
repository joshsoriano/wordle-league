// Small pieces shared by both pages.
import { scoreLabel, scoreDay, WIN_POINTS, TIE_POINTS, fromYmd } from './league.js';

export const $ = (sel) => document.querySelector(sel);

const fmt = (opts) => { const f = new Intl.DateTimeFormat('en-US', opts); return (s) => f.format(fromYmd(s)); };
export const monthName = fmt({ month: 'long', year: 'numeric' });
export const shortMonth = fmt({ month: 'short' });
export const dayName = fmt({ weekday: 'short', month: 'short', day: 'numeric' });
export const longDay = fmt({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const avatar = (p) => `<span class="avatar" style="--c:${p.color}" aria-hidden="true"><b>${p.name[0]}</b></span>`;

// Wordle colors: green for an outright win, yellow for a tie, gray for no points.
export function tileClass(scores, id) {
  const pts = scoreDay(scores)[id];
  return pts === WIN_POINTS ? 'win' : pts === TIE_POINTS ? 'tie' : scores?.[id] ? 'none' : 'blank';
}
export function scoreTile(scores, p) {
  const s = scores?.[p.id];
  const kind = tileClass(scores, p.id);
  const said = !s ? 'no score' : `${s === 7 ? 'failed' : (s === 1 ? '1 guess' : `${s} guesses`)}${{ win: ', win, 3 points', tie: ', tie, 1 point' }[kind] ?? ''}`;
  return `<span class="tile ${kind}" role="img" aria-label="${p.name}: ${said}">${s ? scoreLabel(s) : ''}</span>`;
}

const METALS = {
  1: ['#ffd24a', '#e39a1b', '#b86f0c', '#e2504d'],
  2: ['#eef3fb', '#b3c0d6', '#7d8ba8', '#3f8fe0'],
  3: ['#f2a266', '#cc6a30', '#93431a', '#45b35c'],
};
// A medal for the top three, a plain number below that.
export function rankBadge(rank) {
  const m = METALS[rank];
  if (!m) return `<span class="rank">${rank}</span>`;
  const [light, mid, dark, ribbon] = m;
  const wing = `<path d="M17 45C5 42 1 31 3 17c4 3 7 5 9 9 0-4 0-8 2-12 4 6 7 12 7 20z" fill="${mid}" stroke="${dark}" stroke-width="2" stroke-linejoin="round"/>`;
  return `<svg class="medal" viewBox="0 0 72 72" role="img" aria-label="Rank ${rank}">
    <path d="M23 46 16 68l9-3 6 6 5-20zM49 46l7 22-9-3-6 6-5-20z" fill="${ribbon}" stroke="#0003" stroke-width="2" stroke-linejoin="round"/>
    ${rank < 3 ? `${wing}<g transform="matrix(-1 0 0 1 72 0)">${wing}</g>` : ''}
    <circle cx="36" cy="32" r="23" fill="${mid}" stroke="${dark}" stroke-width="2.5"/>
    <circle cx="36" cy="31" r="18" fill="${light}"/>
    <rect x="25" y="20" width="22" height="22" rx="4" fill="${dark}"/>
    <text x="36" y="37.5" text-anchor="middle" font-size="18" fill="#fff" font-family="Lilita One">${rank}</text></svg>`;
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
