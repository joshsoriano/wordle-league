// League rules. Everything on screen is derived from the daily scores by these functions,
// so correcting an old score automatically corrects every total that depends on it.
//
// `days` is an object: { '2026-12-01': { josh: 3, pat: 7 }, ... }

export const PLAYERS = [
  { id: 'bill', name: 'Bill' },
  { id: 'izzy', name: 'Izzy' },
  { id: 'josh', name: 'Josh' },
  { id: 'michael', name: 'Michael' },
  { id: 'olivia', name: 'Olivia' },
  { id: 'pat', name: 'Pat' },
];
export const FAIL = 7; // stored value for a failed puzzle
export const DNP = 8; // stored value for did not play; no entry at all means not recorded yet
export const WIN_POINTS = 3;
export const TIE_POINTS = 1;

const pad = (n) => String(n).padStart(2, '0');
export const toYmd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
export const addDays = (s, n) => { const d = fromYmd(s); d.setDate(d.getDate() + n); return toYmd(d); };
export const addMonths = (ym, n) => { const d = fromYmd(ym); d.setMonth(d.getMonth() + n); return toYmd(d).slice(0, 7); };

// The league's first day. Nothing earlier is shown or editable.
export const SEASON_START = '2027-01-01';
// Today, or the first day of the season if it hasn't started yet.
export const currentDay = (now = new Date()) => (toYmd(now) < SEASON_START ? SEASON_START : toYmd(now));

export const FIRST_WORDLE = '2021-06-19'; // puzzle #0
export const wordleNumber = (ymd) => Math.round((Date.parse(ymd) - Date.parse(FIRST_WORDLE)) / 864e5);

// Fewest guesses wins outright for 3. If several share the fewest, they get 1 each.
// Fails and DNPs never earn points, even if nobody solves it.
export function scoreDay(scores = {}) {
  const points = {};
  const solved = PLAYERS.filter((p) => scores[p.id] >= 1 && scores[p.id] < FAIL);
  const best = Math.min(...solved.map((p) => scores[p.id]));
  const top = solved.filter((p) => scores[p.id] === best);
  for (const p of PLAYERS) points[p.id] = 0;
  for (const p of top) points[p.id] = top.length === 1 ? WIN_POINTS : TIE_POINTS;
  return points;
}

// prefix is '2026-12' for a month or '2026' for a year.
export const datesIn = (days, prefix) => Object.keys(days).filter((d) => d.startsWith(prefix + '-')).sort();

function tally(days, prefix) {
  const rows = new Map(PLAYERS.map((p) => [p.id, { ...p, points: 0, wins: 0, ties: 0 }]));
  for (const date of datesIn(days, prefix)) {
    const points = scoreDay(days[date]);
    for (const row of rows.values()) {
      row.points += points[row.id];
      if (points[row.id] === WIN_POINTS) row.wins++;
      if (points[row.id] === TIE_POINTS) row.ties++;
    }
  }
  return [...rows.values()];
}

// Sort best first. Players who are level share a rank (1, 1, 3...).
function rank(rows, keys) {
  const cmp = (a, b) => keys.reduce((r, k) => r || b[k] - a[k], 0);
  rows.sort((a, b) => cmp(a, b) || a.name.localeCompare(b.name));
  rows.forEach((r, i) => { r.rank = i && cmp(rows[i - 1], r) === 0 ? rows[i - 1].rank : i + 1; });
  return rows;
}

export const monthStandings = (days, ym) => rank(tally(days, ym), ['points']);

// Everyone level at the top of a month is credited with winning it.
export const monthLeaders = (days, ym) => monthStandings(days, ym).filter((r) => r.rank === 1 && r.points > 0);

export const isOver = (period, today) => period < today.slice(0, period.length);

// Most months won, then total points. Only finished months count as won.
export function yearStandings(days, year, today) {
  const rows = tally(days, year).map((r) => ({ ...r, months: 0 }));
  for (let m = 1; m <= 12; m++) {
    const ym = `${year}-${pad(m)}`;
    if (!isOver(ym, today)) break;
    for (const w of monthLeaders(days, ym)) rows.find((r) => r.id === w.id).months++;
  }
  return rank(rows, ['months', 'points']);
}

export function breakdown(days, id, prefix) {
  const counts = Array(FAIL).fill(0); // index 0 = solved in 1 ... index 6 = fail
  let dnp = 0;
  for (const date of datesIn(days, prefix)) {
    const s = days[date][id];
    if (s === DNP) dnp++;
    else if (s) counts[s - 1]++;
  }
  const played = counts.reduce((a, b) => a + b, 0);
  const solved = played - counts[FAIL - 1];
  const guesses = counts.slice(0, 6).reduce((sum, n, i) => sum + n * (i + 1), 0);
  return { counts, played, solved, dnp, average: solved ? guesses / solved : null };
}
