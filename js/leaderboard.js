import * as L from './league.js';
import { connect, today } from './store.js';
import { dailyScoresHtml } from './stats.js';
import { $, render, rankBadge, showDemoBanner, showStatus, monthName, plural } from './ui.js';

let days = null;
let view = 'month';
let month = today().slice(0, 7);

const periodLabel = () => (view === 'month' ? monthName(month) : month.slice(0, 4));

function draw() {
  if (!days) return;
  const year = month.slice(0, 4);
  const now = today().slice(0, 7);
  const first = L.SEASON_START.slice(0, 7);
  const step = (n) => (view === 'month' ? L.addMonths(month, n) : `${+year + n}-${n < 0 ? '12' : '01'}`);
  const canBack = view === 'month' ? month > first : year > first.slice(0, 4);
  const canNext = view === 'month' ? month < now : year < now.slice(0, 4);

  for (const v of ['month', 'year']) $(`#tab-${v}`).setAttribute('aria-pressed', v === view);
  render($('#period'), `
    <button id="back" class="step" data-month="${step(-1)}" aria-label="Previous ${view}" ${canBack ? '' : 'disabled'}>‹</button>
    <h2>${periodLabel()}</h2>
    <button id="next" class="step" data-month="${step(1)}" aria-label="Next ${view}" ${canNext ? '' : 'disabled'}>›</button>`);

  const rows = view === 'month' ? L.monthStandings(days, month) : L.yearStandings(days, year, today());
  drawBoard(rows);
  drawNote();
  $('#daily-panel').hidden = view !== 'month';
  render($('#daily'), `<p class="sub">${monthName(month)}</p>${dailyScoresHtml(days, month)}`);
}

function drawBoard(rows) {
  const board = $('#board');
  const before = new Map([...board.children].map((el) => [el.dataset.id, el.getBoundingClientRect().top]));
  const started = rows.some((r) => r.points);
  // Once a month or year is finished only the winner stands out.
  const over = L.isOver(view === 'month' ? month : month.slice(0, 4), today());
  const won = (r) => over && r.rank === 1 && (view === 'month' ? r.points : r.months) > 0;
  render(board, rows.map((r) => {
    const detail = view === 'month'
      ? `${plural(r.wins, 'win')} · ${plural(r.ties, 'tie')}`
      : `${plural(r.points, 'point')}`;
    const value = view === 'month' ? r.points : r.months;
    const unit = view === 'month' ? (value === 1 ? 'point' : 'points') : (value === 1 ? 'month won' : 'months won');
    return `<li data-id="${r.id}" class="row ${won(r) ? 'winner' : ''} ${started ? '' : 'waiting'}">
      ${rankBadge(started ? r.rank : '', over)}
      <span class="who"><strong>${r.name}</strong>${started ? `<small>${detail}</small>` : ''}</span>
      <span class="score"><strong>${value}</strong><small>${unit}</small></span></li>`;
  }).join(''));
  // Slide rows to their new places when the order changes.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const el of board.children) {
    const dy = before.get(el.dataset.id) - el.getBoundingClientRect().top;
    if (dy) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 350, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
}

// Rules for the period in play. Finished ones speak for themselves.
function drawNote() {
  const note = $('#note');
  note.hidden = L.isOver(view === 'month' ? month : month.slice(0, 4), today());
  note.textContent = view === 'month'
    ? `Win: ${L.WIN_POINTS} Points\u2003\u2003Tie: ${L.TIE_POINTS} Point`
    : 'Most months won takes the year\nTotal points breaks a tie (if necessary)';
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.view) view = b.dataset.view;
  if (b.dataset.month) month = b.dataset.month;
  draw();
});

showDemoBanner();
connect({ onData: (d) => { days = d; draw(); }, onStatus: showStatus })
  .catch?.((err) => { $('#note').textContent = err.message; });
