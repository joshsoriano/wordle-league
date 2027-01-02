// Loads scores, saves them, and keeps every open page in step.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { PLAYERS, FAIL, DNP, SEASON_START, addDays, currentDay } from './league.js';

export const isDemo = !SUPABASE_URL || !SUPABASE_KEY;

// Demo mode only: adding ?sample to the address shows dummy scores, as if it were mid-February.
export const isSample = isDemo && new URLSearchParams(location.search).has('sample');
const SAMPLE_DAY = '2027-02-18';
export const today = () => (isSample ? SAMPLE_DAY : currentDay());

// onData(days) runs on load and after every change anywhere.
// onStatus('live' | 'connecting' | 'demo') reports the connection.
export const connect = (handlers) => (isDemo ? demo(handlers) : supabase(handlers));

async function supabase({ onData, onStatus }) {
  onStatus('connecting');
  if (!window.supabase) {
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = new URL('../vendor/supabase.js', import.meta.url);
      s.onload = resolve;
      s.onerror = () => reject(new Error('Could not load the site. Refresh to try again.'));
      document.head.append(s);
    });
  }
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });

  // Give up on a stalled request rather than waiting forever.
  const limit = () => AbortSignal.timeout(10000);

  let current = {};
  let latest = 0;
  let retry;
  async function load() {
    const turn = ++latest;
    clearTimeout(retry);
    const days = {};
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db.from('days').select('date,scores').order('date').range(from, from + 999).abortSignal(limit());
      if (turn !== latest) return; // a newer load has started
      if (error) {
        onStatus('connecting');
        retry = setTimeout(load, 3000);
        return;
      }
      for (const d of data) days[d.date] = d.scores;
      if (data.length < 1000) break;
    }
    current = days;
    onData(days);
  }

  load();
  db.channel('days')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'days' }, load)
    .subscribe((state) => {
      const live = state === 'SUBSCRIBED';
      onStatus(live ? 'live' : 'connecting');
      if (live) load(); // catches anything missed while disconnected
    });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });

  const call = async (fn, args) => {
    const { data, error } = await db.rpc(fn, args).abortSignal(limit());
    // P0001 is a message written in setup.sql; anything else is a connection problem.
    if (error) throw new Error(error.code === 'P0001' ? error.message : 'Could not reach the league. Check your connection and try again.');
    return data;
  };
  return {
    checkAdmin: (key) => call('check_admin', { p_key: key }),
    async save(key, date, scores) {
      await call('save_day', { p_key: key, p_date: date, p_scores: scores });
      // The save went through, so show it now and read back in the background.
      current = { ...current, [date]: scores };
      if (!Object.keys(scores).length) delete current[date];
      onData(current);
      load();
    },
  };
}

// Demo mode: scores kept in this browser, synced between its tabs.
function demo({ onData, onStatus }) {
  const KEY = isSample ? 'wordlers-2027-sample-2' : 'wordlers-2027-demo';
  const read = () => JSON.parse(localStorage.getItem(KEY)) ?? {};
  if (isSample && !localStorage.getItem(KEY)) localStorage.setItem(KEY, JSON.stringify(sampleDays()));
  window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) onData(read()); });
  onStatus('demo');
  onData(read());
  return {
    checkAdmin: async () => true,
    async save(_key, date, scores) {
      const days = read();
      if (Object.keys(scores).length) days[date] = scores; else delete days[date];
      localStorage.setItem(KEY, JSON.stringify(days));
      onData(days);
    },
  };
}

function sampleDays() {
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const odds = [0.01, 0.08, 0.3, 0.64, 0.85, 0.95, 1]; // chance of finishing within 1..6, then fail
  const days = {};
  for (let d = SEASON_START; d < SAMPLE_DAY; d = addDays(d, 1)) {
    days[d] = {};
    for (const p of PLAYERS) {
      const r = random();
      days[d][p.id] = random() > 0.03 ? Math.min(FAIL, odds.findIndex((o) => r <= o) + 1) : DNP;
    }
  }
  return days;
}
