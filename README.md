# Wordlers 2027

Daily Wordle scores for a group of friends: a leaderboard for everyone, and a private admin page for the commissioner.

- `index.html`: monthly and yearly standings, and daily scores
- `admin.html`: enter or correct any day's scores, and see guess breakdowns (needs the admin link)

## Scoring

- Fewest guesses wins the day: 3 points. If players tie for the fewest, they get 1 point each. Everyone else gets 0.
- Fails and DNPs (did not play) never earn points. They are recorded separately: a DNP doesn't count as a played day or a fail. Blank means not entered yet.
- Most points in a month wins the month. If players finish level, each is credited with the month.
- Most months won takes the year. Total points for the year break a tie.

Only raw daily scores are stored. Points are always worked out from them (`js/league.js`), so a correction updates every total.

## Run it locally

```bash
npm install
npm test
npm start     # http://localhost:4173
```

There is no build step. While `js/config.js` is blank the site runs in demo mode: it starts empty and keeps scores in your browser only. Add `?sample` to the address to see it with dummy scores.

## Go live

1. Create a free project at [supabase.com](https://supabase.com).
2. In its SQL Editor, paste and run `supabase/setup.sql`. It prints an `admin_key`. Keep it private and out of this repository.
3. Put the project URL and publishable key in `js/config.js`. Both are safe to publish. Never use the secret or service role key.
4. Host the folder on any static host, such as GitHub Pages (Settings > Pages > deploy from `main`, root).

Links to share:

- Players: `https://<your-site>/`
- Admin: `https://<your-site>/admin.html#key=<admin_key>`

Anyone with the admin link can edit scores. To replace it, run this in the SQL Editor:

```sql
select league_private.new_admin_key();
```

## New season

The league starts on `SEASON_START` in `js/league.js`. Earlier dates are not shown or editable. The title is in `index.html` and `admin.html`.

## Changing players

Edit `PLAYERS` in `js/league.js`. Keep an `id` the same once it has scores.

## Third-party files

`vendor/supabase.js` is [supabase-js](https://github.com/supabase/supabase-js) (MIT). The font is Libre Franklin (SIL Open Font License).
