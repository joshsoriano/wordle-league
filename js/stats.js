// Per-player and per-day views. Used on the admin page, and ready for a year-end wrap-up.
// `prefix` is a month ('2026-12') or a year ('2026').
import * as L from './league.js';
import { scoreTile, dayName, plural } from './ui.js';

export function breakdownHtml(days, id, prefix) {
  const b = L.breakdown(days, id, prefix);
  if (!b.played && !b.dnp) return '<p class="empty">No scores to break down yet.</p>';
  const rows = [1, 2, 3, 4, 5, 6, 'Fail', 'DNP'].map((label, i) => ({ label, n: [...b.counts, b.dnp][i] }));
  const max = Math.max(...rows.map((r) => r.n));
  const total = b.played + b.dnp;
  return `<dl class="stats">
      <div><dd>${b.played}</dd><dt>played</dt></div>
      <div><dd>${b.played ? Math.round((b.solved / b.played) * 100) + '%' : '–'}</dd><dt>solved</dt></div>
      <div><dd>${b.average ? b.average.toFixed(2) : '–'}</dd><dt>avg guesses</dt></div>
    </dl>
    <ul class="bars" aria-label="Days by result">${rows.map(({ label, n }) => {
      const pct = Math.round((n / total) * 100);
      return `<li title="${plural(n, 'day')}, ${pct}%"><span>${label}</span><span class="track"><span class="bar ${n ? '' : 'zero'} ${{ Fail: 'fail', DNP: 'dnp' }[label] ?? ''}" style="width:${(n / max) * 100}%"></span><span class="n">${n}</span></span></li>`;
    }).join('')}</ul>`;
}

export function dailyScoresHtml(days, prefix) {
  const dates = L.datesIn(days, prefix).reverse();
  if (!dates.length) return '<p class="empty">No scores yet. Each day appears here once it’s entered.</p>';
  return `<p class="legend"><span><i class="tile win"></i>Win, 3 pts</span><span><i class="tile tie"></i>Tie, 1 pt</span><span><i class="tile none"></i>No points</span><span><i class="tile miss"></i>Fail or DNP</span></p>
    <table><thead><tr><th scope="col">Day</th>${L.PLAYERS.map((p) => `<th scope="col">${p.name}</th>`).join('')}</tr></thead>
    <tbody>${dates.map((d) => `<tr><th scope="row">${dayName(d)}<small>#${L.wordleNumber(d)}</small></th>${
      L.PLAYERS.map((p) => `<td>${scoreTile(days[d], p)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
