import * as L from './league.js';
import { connect, isDemo, today } from './store.js';
import { breakdownHtml, dailyScoresHtml } from './stats.js';
import { $, render, tileClass, showDemoBanner, showStatus, monthName, longDay } from './ui.js';

const key = new URLSearchParams(location.hash.slice(1)).get('key') ?? '';
let store;
let days = null;
let date = today();
let month = date.slice(0, 7);
let player = L.PLAYERS[0].id; // whose guess breakdown is showing
let wholeYear = false;
let draft = {};
let message = null; // { text, bad }
let busy = false;

const saved = () => days[date] ?? {};
const same = (a, b) => L.PLAYERS.every((p) => a[p.id] === b[p.id]);
const dirty = () => !same(draft, saved());

function draw() {
  if (!days) return;
  drawDay();
  drawCalendar();
  drawStats();
}

function drawDay() {
  const exists = Object.keys(saved()).length > 0;
  const points = L.scoreDay(draft);
  const entered = Object.keys(draft).length;
  const changed = dirty();
  const label = busy ? 'Saving…' : !exists ? 'Submit scores' : !changed ? 'Scores saved' : entered ? 'Update scores' : 'Remove this day';
  const hint = changed ? 'Not saved yet.' : exists ? 'To make a change, tap a different score.' : 'Tap a choice again to clear it. DNP means they didn’t play.';
  render($('#day'), `
    <div class="period">
      <button id="back" class="step" data-date="${L.addDays(date, -1)}" aria-label="Previous day" ${date <= L.SEASON_START ? 'disabled' : ''}>‹</button>
      <div><h2>${longDay(date)}</h2><p class="sub">Wordle #${L.wordleNumber(date).toLocaleString('en-US')}</p></div>
      <button id="next" class="step" data-date="${L.addDays(date, 1)}" aria-label="Next day" ${date >= today() ? 'disabled' : ''}>›</button>
    </div>
    ${L.PLAYERS.map((p) => `<fieldset class="entry"><legend><strong>${p.name}</strong>
      <span class="pts tile ${tileClass(draft, p.id)}">${draft[p.id] ? `+${points[p.id]}` : '–'}</span></legend>
      <div class="keys">${[1, 2, 3, 4, 5, 6, L.FAIL, L.DNP].map((n) =>
        `<button id="k-${p.id}-${n}" data-id="${p.id}" data-score="${n}" aria-pressed="${draft[p.id] === n}" aria-label="${p.name}: ${{ [L.FAIL]: 'Fail', [L.DNP]: 'Did not play' }[n] ?? n}">${{ [L.FAIL]: 'Fail', [L.DNP]: 'DNP' }[n] ?? n}</button>`).join('')}</div></fieldset>`).join('')}
    <div class="savebar ${changed ? 'up' : ''}">
    <button id="save" class="primary" ${busy || !changed ? 'disabled' : ''}>${label}</button>
    <p class="message ${message?.bad ? 'bad' : ''}" role="status">${message?.text ?? hint}</p></div>`);
}

function drawCalendar() {
  const lead = L.fromYmd(month).getDay();
  const count = new Date(+month.slice(0, 4), +month.slice(5), 0).getDate();
  const now = today();
  render($('#calendar'), `
    <div class="period">
      <button id="m-back" class="step" data-month="${L.addMonths(month, -1)}" aria-label="Previous month" ${month <= L.SEASON_START.slice(0, 7) ? 'disabled' : ''}>‹</button>
      <h2>${monthName(month)}</h2>
      <button id="m-next" class="step" data-month="${L.addMonths(month, 1)}" aria-label="Next month" ${month >= now.slice(0, 7) ? 'disabled' : ''}>›</button>
    </div>
    <div class="cal">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d) => `<span class="dow" aria-hidden="true">${d}</span>`).join('')}
    ${Array.from({ length: count }, (_, i) => {
      const d = `${month}-${String(i + 1).padStart(2, '0')}`;
      const n = Object.keys(days[d] ?? {}).length;
      const state = d > now || d < L.SEASON_START ? '' : n === L.PLAYERS.length ? 'full' : 'part';
      return `<button id="d-${d}" class="${state}" data-date="${d}" ${i ? '' : `style="grid-column:${lead + 1}"`} ${d > now || d < L.SEASON_START ? 'disabled' : ''}
        aria-pressed="${d === date}" aria-label="${longDay(d)}, ${n} of ${L.PLAYERS.length} scores in">${i + 1}</button>`;
    }).join('')}</div>
    <p class="legend"><span><i class="tile win"></i>Completed</span><span><i class="tile tie"></i>Incomplete</span><span><i class="tile blank"></i>Future Date</span></p>`);
}

// Both panels show saved scores for the month picked in the calendar.
function drawStats() {
  const year = month.slice(0, 4);
  render($('#breakdown'), `
    <div class="picker two" role="group" aria-label="Period">
      <button id="s-month" data-scope="month" aria-pressed="${!wholeYear}">${monthName(month)}</button>
      <button id="s-year" data-scope="year" aria-pressed="${wholeYear}">All of ${year}</button>
    </div>
    <div class="picker" role="group" aria-label="Player">${L.PLAYERS.map((p) =>
      `<button id="pick-${p.id}" data-player="${p.id}" aria-pressed="${p.id === player}">${p.name}</button>`).join('')}</div>
    ${breakdownHtml(days, player, wholeYear ? year : month)}`);
  render($('#daily'), `<p class="sub">${monthName(month)}</p>${dailyScoresHtml(days, month)}`);
}

function open(d) {
  if (dirty() && !confirm('Leave this day without saving your changes?')) return;
  date = d;
  month = d.slice(0, 7);
  draft = { ...saved() };
  message = null;
}

async function save() {
  const sent = { ...draft };
  const day = date;
  busy = true;
  message = null;
  draw();
  try {
    await store.save(key, day, sent);
    message = { text: Object.keys(sent).length ? 'Saved. To make a change, tap a different score.' : 'Removed. The leaderboard is up to date.' };
  } catch (err) {
    message = { text: `Not saved. ${err.message}`, bad: true };
  }
  busy = false;
  if (dirty() && !message.bad) message = null; // more edits were made while saving
  draw();
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || !days) return;
  if (busy && (b.id === 'save' || b.dataset.date)) return;
  if (b.id === 'save') return save();
  if (b.dataset.date) open(b.dataset.date);
  if (b.dataset.month) month = b.dataset.month;
  if (b.dataset.player) player = b.dataset.player;
  if (b.dataset.scope) wholeYear = b.dataset.scope === 'year';
  if (b.dataset.score) {
    const n = +b.dataset.score;
    if (draft[b.dataset.id] === n) delete draft[b.dataset.id]; else draft[b.dataset.id] = n;
    message = null;
  }
  draw();
});
window.addEventListener('beforeunload', (e) => { if (days && dirty()) e.preventDefault(); });
window.addEventListener('hashchange', () => location.reload());

function onData(next) {
  // Take changes from elsewhere unless there are unsaved edits on this day.
  const keep = days && dirty();
  days = next;
  if (!keep) draft = { ...saved() };
  if ($('#app').hidden === false) draw();
}

async function start() {
  showDemoBanner();
  const gate = (text) => { $('#status').hidden = true; $('#gate').hidden = false; $('#gate-text').textContent = text; };
  if (!isDemo && !key) return gate('Open this page with the full admin link you were given.');
  try {
    store = await connect({ onData, onStatus: showStatus });
    if (!(await store.checkAdmin(key))) return gate('This admin link no longer works. Ask for the current one.');
  } catch (err) {
    return gate(err.message);
  }
  $('#app').hidden = false;
  draw();
}
start();
