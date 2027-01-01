import * as L from './league.js';
import { connect, isDemo } from './store.js';
import { $, render, avatar, rankBadge, scoreTile, showStatus, monthName, shortMonth, dayName, plural } from './ui.js';

const today = () => L.toYmd(new Date());
let days = null;
let view = 'month';
let month = today().slice(0, 7);
let player = null; // until someone is picked, follow the leader

const names = (list) => new Intl.ListFormat('en').format(list.map((p) => p.name));
const periodLabel = () => (view === 'month' ? monthName(month) : month.slice(0, 4));

function draw() {
  if (!days) return;
  const year = month.slice(0, 4);
  const now = today().slice(0, 7);
  const first = Object.keys(days).sort()[0]?.slice(0, 7) ?? now;
  const step = (n) => (view === 'month' ? L.addMonths(month, n) : `${+year + n}-${n < 0 ? '12' : '01'}`);
  const canBack = view === 'month' ? month > first : year > first.slice(0, 4);
  const canNext = view === 'month' ? month < now : year < now.slice(0, 4);

  for (const v of ['month', 'year']) $(`#tab-${v}`).setAttribute('aria-pressed', v === view);
  render($('#period'), `
    <button id="back" class="step" data-month="${step(-1)}" aria-label="Previous ${view}" ${canBack ? '' : 'disabled'}>‹</button>
    <h2>${periodLabel()}</h2>
    <button id="next" class="step" data-month="${step(1)}" aria-label="Next ${view}" ${canNext ? '' : 'disabled'}>›</button>`);

  const rows = view === 'month' ? L.monthStandings(days, month) : L.yearStandings(days, year, today());
  const selected = player ?? rows[0].id;
  drawBoard(rows, selected);
  drawNote(rows, year);
  drawBreakdown(selected, view === 'month' ? month : year);
  if (view === 'month') drawDays(); else drawMonths(year);
}

function drawBoard(rows, selected) {
  const board = $('#board');
  const before = new Map([...board.children].map((el) => [el.dataset.id, el.getBoundingClientRect().top]));
  const started = rows.some((r) => r.points);
  render(board, rows.map((r) => {
    const detail = view === 'month'
      ? `${plural(r.wins, 'win')} · ${plural(r.ties, 'tie')}`
      : `${plural(r.points, 'point')}`;
    const value = view === 'month' ? r.points : r.months;
    const unit = view === 'month' ? (value === 1 ? 'point' : 'points') : (value === 1 ? 'month won' : 'months won');
    return `<li data-id="${r.id}"><button id="row-${r.id}" class="row ${started && r.rank < 4 ? `r${r.rank}` : ''}" data-player="${r.id}" aria-pressed="${r.id === selected}">
      <span class="badge">${started ? rankBadge(r.rank) : '<span class="rank">–</span>'}</span>${avatar(r)}
      <span class="who"><strong>${r.name}</strong><small>${detail}</small></span>
      <span class="score"><strong>${value}</strong><small>${unit}</small></span></button></li>`;
  }).join(''));
  // Slide rows to their new places when the order changes.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (const el of board.children) {
    const dy = before.get(el.dataset.id) - el.getBoundingClientRect().top;
    if (dy) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 350, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
}

function drawNote(rows, year) {
  let text;
  if (view === 'month') {
    const top = rows.filter((r) => r.rank === 1 && r.points);
    text = L.isOver(month, today()) && top.length
      ? `${names(top)} won ${shortMonth(month)}.`
      : 'An outright win is 3 points. A tie for the win is 1 each.';
  } else {
    const top = rows.filter((r) => r.rank === 1 && r.months);
    text = L.isOver(year, today()) && top.length
      ? `${names(top)} won the ${year} league!`
      : 'Most months won takes the year. Total points break a tie.';
  }
  $('#note').textContent = text;
}

function drawBreakdown(id, prefix) {
  const p = L.PLAYERS.find((x) => x.id === id);
  const b = L.breakdown(days, id, prefix);
  const max = Math.max(1, ...b.counts);
  render($('#breakdown'), `
    <h2>Guess breakdown</h2>
    <div class="picker" role="group" aria-label="Player">${L.PLAYERS.map((x) =>
      `<button id="pick-${x.id}" data-player="${x.id}" aria-pressed="${x.id === id}">${avatar(x)}${x.name}</button>`).join('')}</div>
    <p class="sub">${p.name}, ${periodLabel()}</p>
    <dl class="stats">
      <div><dd>${b.played}</dd><dt>played</dt></div>
      <div><dd>${b.played ? Math.round((b.solved / b.played) * 100) + '%' : '–'}</dd><dt>solved</dt></div>
      <div><dd>${b.average ? b.average.toFixed(2) : '–'}</dd><dt>avg guesses</dt></div>
    </dl>
    <ul class="bars" aria-label="Days by number of guesses">${b.counts.map((n, i) => {
      const label = i === 6 ? 'Fail' : i + 1;
      const pct = b.played ? Math.round((n / b.played) * 100) : 0;
      return `<li title="${plural(n, 'day')}, ${pct}%"><span class="key">${label}</span><span class="track"><span class="bar ${n ? '' : 'zero'}" style="width:${(n / max) * 100}%"></span><span class="n">${n}</span></span></li>`;
    }).join('')}</ul>`);
}

function drawDays() {
  const dates = L.datesIn(days, month).reverse();
  render($('#detail'), `<h2>Daily scores</h2>${dates.length ? `
    <p class="legend"><span><i class="tile win"></i>Win, 3 pts</span><span><i class="tile tie"></i>Tie, 1 pt</span><span><i class="tile none"></i>No points</span></p>
    <table><thead><tr><th scope="col">Day</th>${L.PLAYERS.map((p) => `<th scope="col">${p.name}</th>`).join('')}</tr></thead>
    <tbody>${dates.map((d) => `<tr><th scope="row">${dayName(d)}<small>#${L.wordleNumber(d)}</small></th>${
      L.PLAYERS.map((p) => `<td>${scoreTile(days[d], p)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
    : `<p class="empty">No scores for ${monthName(month)} yet.</p>`}`);
}

function drawMonths(year) {
  render($('#detail'), `<h2>Month by month</h2><ol class="months">${Array.from({ length: 12 }, (_, i) => {
    const ym = `${year}-${String(i + 1).padStart(2, '0')}`;
    const top = L.monthLeaders(days, ym);
    const over = L.isOver(ym, today());
    const label = top.length ? `${names(top)}` : 'No scores';
    return `<li><button id="m-${ym}" data-month="${ym}" data-view="month" ${ym > today().slice(0, 7) ? 'disabled' : ''} class="${over && top.length ? 'won' : ''}">
      <span class="mon">${shortMonth(ym)}</span><span class="faces">${top.map(avatar).join('')}</span><strong>${label}</strong>
      <small>${top.length ? `${plural(top[0].points, 'pt')}${over ? '' : ', leading'}` : '&nbsp;'}</small></button></li>`;
  }).join('')}</ol>`);
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.view) view = b.dataset.view;
  if (b.dataset.month) month = b.dataset.month;
  if (b.dataset.player) player = b.dataset.player;
  draw();
});

$('#demo').hidden = !isDemo;
connect({ onData: (d) => { days = d; draw(); }, onStatus: showStatus })
  .catch?.((err) => { $('#note').textContent = err.message; });
