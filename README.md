# Catholic Daily Hub

A free website that gathers each day's Catholic content in one place: **[catholicdailyhub.vercel.app](https://catholicdailyhub.vercel.app)**

- **Today:** the liturgical day, the Mass readings by citation, the saint, a prayer, sacred art, history and news.
- **Pray:** the Rosary bead by bead, a guide to Confession, Advent and Lent plans, and Sunday preparation for families.
- **Read and learn:** the whole Douay–Rheims Bible, Latin prayers and hymns, a Daily Quiz, and quizzes by topic or by book of the Bible.
- **Parishes:** a church finder, and tables of Mass and confession times, one for each state, for Cincinnati, Columbus, Cleveland, Akron, Canton, Youngstown, Steubenville, Toledo, most of Iowa, western New York, and all of Delaware, Illinois, Indiana, Kentucky, Maryland, Michigan, Minnesota, Missouri, Pennsylvania, Washington, DC, West Virginia and Wisconsin.
- **Tools for parishes:** a widget for a parish website and a printable bulletin insert.
- **Optional accounts:** quiz stats, a question board, and a page for sending in Mass times and corrections. Everything else works without one.

It is built with Next.js 16 (App Router), React 19, TypeScript and Tailwind CSS, runs on Vercel, and can be installed on a phone.

## Getting started

You need [Node.js](https://nodejs.org) 22 and npm.

```bash
git clone https://github.com/JosephHeffron/catholic_daily_hub.git
cd catholic_daily_hub
npm ci
cp .env.example .env.local
npm run dev
```

Then open http://localhost:3000. Every setting is optional in development, so `.env.local` works as it is.

## Commands

| Command                                  | What it does                                                                |
| ---------------------------------------- | --------------------------------------------------------------------------- |
| `npm run dev`                            | Starts the site for development                                             |
| `npm run build`, then `npm start`        | Builds the site as it runs in production, then starts it on port 3000       |
| `npm run lint`                           | Checks the code with ESLint                                                 |
| `npm run typecheck`                      | Checks the types                                                            |
| `npm run format`, `npm run format:check` | Formats every file with Prettier, or only checks                            |
| `npm test`                               | Runs the unit tests, and fails if they cover less than 80% of `lib/`        |
| `npm run test:unit`                      | Runs the unit tests without measuring coverage, which is faster             |
| `npm run test:e2e`                       | Runs the browser and accessibility tests, starting the site itself          |
| `bash scripts/local-smoke.sh`            | Opens the main pages of a running development site, and lists any that fail |

Run `npx playwright install chromium` once before the first browser tests.

Production uses Redis, and some errors appear only with it. [CLAUDE.md](CLAUDE.md#commands) explains how to run the browser tests with a stand-in for it, as GitHub does.

## Settings

Set these in `.env.local` on your computer, or in Vercel under **Settings → Environment Variables**. The site checks them when it starts: one that isn't valid stops it with a message that names the setting. Never commit a real value.

| Setting                                              | Live site                                 | What it does                                                                                        |
| ---------------------------------------------------- | ----------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `CRON_SECRET`                                        | Required                                  | Protects the daily refresh (see below)                                                              |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Required for accounts                     | The Redis database for accounts, posts and the shared cache                                         |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN`               | Instead of the two above                  | The names Vercel's own Upstash integration uses                                                     |
| `OWNER_USERNAME`                                     | Needed to approve posts and sent-in times | The account that can open `/owner` and `/owner/analytics`. Create the account on the site first     |
| `SITE_TIMEZONE`                                      | Optional                                  | The time zone that decides what "today" is, such as `America/Chicago`. Default: `America/New_York`  |
| `SITE_URL`                                           | Only if the address changes               | The address used in links, the sitemap and the feed. Default: `https://catholicdailyhub.vercel.app` |
| `RATE_LIMIT`                                         | Optional                                  | Limits how often one visitor can call `/api/*`, such as `100/m`                                     |
| `SENTRY_DSN`                                         | Optional                                  | Reports server errors to Sentry, with nothing about visitors                                        |
| `SOURCE_READINGS_BASE_URL`, `SOURCE_HOURS_BASE_URL`  | Optional                                  | Where the readings and the Liturgy of the Hours links point. The defaults are USCCB and Universalis |
| `ANTHROPIC_API_KEY`                                  | Leave empty                               | Not used. The features that would call the paid Claude API are off in `lib/config/features.ts`      |

Without Redis, each server keeps its own cache, and accounts work only in development, where they are lost on a restart.

## Running it on Vercel

Import the repository into Vercel, add the settings above, and deploy. Vercel then puts every change to `master` live, and gives each pull request its own preview.

**The daily refresh.** `vercel.json` calls `/api/cron/prewarm` every day at 05:10 UTC, just after midnight in New York (01:10 in summer). It prepares the next 7 days and rebuilds the pages that show today, so a new day needs no deployment. To set it up:

1. Make a secret with `openssl rand -hex 32`.
2. Add it in Vercel as `CRON_SECRET`, for Production, and redeploy. Vercel sends it with each daily call, and any call without it is refused.
3. If you change `SITE_TIMEZONE`, change the hour in `vercel.json` to match. It is in UTC.

**Accounts.** They need the Redis database, with eviction turned off so that nothing is cleared to make room. To handle forgotten passwords and approve what members send in, create your own account on the site, set `OWNER_USERNAME` to its username, and redeploy.

If a build fails for no clear reason, clear the build cache in Vercel and redeploy.

## What the site may publish

- **No copyrighted text.** The site gives citations, links and its own words. It never copies the USCCB's reading text, a modern Bible translation, the Catechism, or news articles. Scripture is the Douay–Rheims, which is in the public domain.
- **Free of charge.** No paid services, no advertising, and nothing for sale. Some news feeds may be used only while that holds.
- **Little personal data.** Settings and progress stay in the visitor's own browser. Accounts are the one exception, and the [Privacy page](https://catholicdailyhub.vercel.app/privacy) lists what they keep.

If a source can't be reached, its card falls back to a link or to the site's own content, and the page still works.

## Contributing

Work on a branch and open a pull request against `master`. Before each push, a Git hook (set up by `npm ci`) checks the lint, formatting, types and unit tests. GitHub then runs those again, along with a security audit, a build and the browser tests.

- [CLAUDE.md](CLAUDE.md): how the code fits together, and the rules every change follows. Each area has its own guide in [`.claude/rules/`](.claude/rules).
- [docs/ROADMAP.md](docs/ROADMAP.md): what has been done, and what hasn't been decided yet.
- [docs/redesign/PLAN.md](docs/redesign/PLAN.md): the design.
- [SECURITY.md](SECURITY.md): how to report a security problem privately.

**Line endings.** `.gitattributes` keeps LF for text files and CRLF for Windows scripts (`.bat`, `.cmd`, `.ps1`), and `.editorconfig` tells editors the same. If Git reports line-ending changes you didn't make, run `npm run eol:normalize` and commit the result. On Windows, WSL is the easiest way to work.

## License

[MIT](LICENSE)
