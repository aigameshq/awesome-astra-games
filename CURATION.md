# How games reach the front page

## Catalogue checks

Each entry in [the catalogue](data/games.json) links to a creator post, a YC Astra Games listing or a game page. The import preserves the original model labels. Public pages and the feed use [reviewed source links and release notes](data/claims.json). A specific model version appears only if the linked post or release page mentions it. Other entries show “Version unverified”. These labels describe source claims. They do not establish how the project was made. The [display rules](scripts/facts.mjs) also match corrections and access notes to the reviewed destination. Recheck those records when updating a link. A blank creator field means that we could not confirm the credit.

The initial December 2026 review found 334 distinct destinations among 335 submitted links after redirects. The catalogue combines the two links to the same game. The `checked` date records when the page responded. Game loading, controls and device support can vary. The [control records](data/play-info.json) include the evidence for each label. Missing records mean support is unknown.

## Featured

The first page has 24 cards. Each of the 12 genres gets a lead and a daily pick. The four opening games come from candidates that reached gameplay during a desktop Chrome spot check. We fill the eight other lead slots in score order, taking one game per genre. We avoid duplicate sources and creators across the page. A new visit after midnight UTC draws the second set of 12 from the next seven eligible games per genre on a 28-day schedule. Already open pages stay in place. Further down the catalogue, the ordering spreads out similar games and creators.

The [selection](data/curation.json) comes from three independent agent reviews of the images and descriptions for the original 334 entries. Each reviewer considered how clearly a small card conveys the game, what the player gets to do and how the game differs from other titles in its genre. Reviewers worked without popularity data. They shortlisted 87 titles. Another 44 images have a loading screen, a distracting overlay or too little visible play area. Those games stay in the directory pending a better image.

The [ranking code](scripts/ranking.mjs) gives 55% weight to the image and description review and 45% to external activity. Within each genre, shortlist scores run from 1.00 to 0.70 in equal steps. Other games start at 0.45, including new entries without a review. Deferred images receive 0 for the review component. These are placement weights. We did not assign untested games a gameplay or performance rating.

The seven opening candidates were Office Printer, Whisker Bay, Ridgeline, REVERB, Paper Snow, Monaco Riviera Time Trial and Solstice. Checks included starting a print shift, moving the cat, snowboarding, entering the boss arena, rolling snow, accelerating on the circuit and steering the boat. Swingverse also reached its playable scene after a longer load. These are brief checks on one machine. The whole catalogue has not been played through.

Cinema opens with Strada and cycles through six featured games every five seconds on All Games. The other five slots advance across genres on the first visit after Monday at 00:00 UTC. A change in rankings can also change the pool of eligible games between Mondays. The pool comes from the highest-ranked shortlisted games outside the fixed racing slot.

On a genre page, the first recommendation favors shortlisted matches. Cinema picks another illustrated game every five seconds from the filtered results. Automatic picks and Shuffle share the same rotation, so each eligible game appears once per cycle. The slideshow stops when fewer than two illustrated games match. **Surprise me** draws independently from all matches, including text-only listings.

Both Cinema slideshows pause on hover and wait five seconds after the pointer leaves. They share a pause button that also works on touchscreens, and start paused when visitors prefer reduced motion.

## Popular

The [public activity snapshot](data/engagement.json) uses source URLs as keys. X post counters come through the [FxEmbed public API](https://docs.fxembed.com/api/introduction/). Each [YC Astra Games](https://astra-games.ycombinator.com/) listing provides its own like count. The date is the UTC retrieval time, which may differ from when a platform last updated its cache. These signals reflect attention to a post or listing. They cannot establish player counts, retention or game quality.

- Rank X post likes and views separately across unique posts. Weight their percentiles 60% and 40%.
- Rank YC listing likes across unique listings. A YC like count never competes directly with an X like count.
- Equal counts share a midpoint rank. Missing values receive a neutral 0.5. A measured zero participates in ranking. Games sharing a post share its signal. Count the post once in the reference distribution.
- Popular orders by this activity score alone, breaking ties by slug. Featured uses the same signal with the review weights and variety rules above. Favorites are private to the browser.

The [public feed](docs/games.json) includes the source and observation date for each available count. Entries with only a direct game link have no social counters.

## Daily updates

[Refresh game rankings](.github/workflows/refresh-rankings.yml) builds the site and runs `npm test` on the default branch with the same repository name and public contact addresses. This checks the homepage, four themes, static pages and [public feed](docs/games.json). The workflow preserves editorial selections, game records and link check dates. Forks and dry runs stop after verification.

| Trigger | Source of counters | Publication in the original repository |
| --- | --- | --- |
| Push to `main` affecting site files, scripts, data, tests, workflow or dependencies | Saved snapshot | Deploy the tested build without a bot commit |
| Daily at 00:17 UTC (08:17 Beijing time) | Fetch from X and YC | Commit and deploy if files changed |
| Manual, `dry_run` checked by default | Fetch by default, or uncheck `refresh_counters` to use the snapshot | Verify only |
| Manual, `dry_run` unchecked | Fetch and save changes if `refresh_counters` is checked | Deploy even if the snapshot is unchanged |

[GitHub may delay scheduled runs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule). Fetching checks the collector offline first. No X or YC credentials are required.

The collector checks X post IDs and handles and verifies YC listing URLs and paths. It counts duplicate URLs once. A rate limit stops requests to that provider. Each provider must return valid observations for at least 80% of its planned URLs. If it falls short, the whole provider keeps its previous snapshot. If it qualifies, individual failures keep their last counts and dates. Missing observations remain null. If neither provider qualifies, the workflow fails before committing or deploying. The Actions summary shows how many sources were updated, retained or missing for each provider.

### Public contact addresses

The [contact settings](scripts/contacts.mjs) supply the four addresses in the [README](README.md#contact) and the [contact page](docs/contact/index.html). The credits page also displays the rights address. The gallery footer links to the contact page in the current theme.

To override a public address, set its repository variable under **Settings → Secrets and variables → Actions → Variables**. Local builds accept the same names as environment variables.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PUBLIC_HELLO_EMAIL` | hello@awesomeastra.games | General enquiries |
| `PUBLIC_SUBMIT_EMAIL` | submit@awesomeastra.games | Game submissions |
| `PUBLIC_RIGHTS_EMAIL` | rights@awesomeastra.games | Credit corrections and removal requests |
| `PUBLIC_BUSINESS_EMAIL` | business@awesomeastra.games | Partnerships and press |

Blank or missing values use the defaults. Supply one plain email address per variable. Values appear in public files and can persist in Git history. Keep private forwarding destinations and credentials out of these variables. Verify delivery separately with your email provider. Changing a variable takes effect on the next build and does not configure email forwarding.

### Enable on GitHub and Cloudflare Pages

1. Before the first publishing push, create a Cloudflare Pages project with `main` as the production branch. For direct uploads, use `awesome-astra-games` or set the repository variable `CLOUDFLARE_PAGES_PROJECT`. Configure the repository secret `CLOUDFLARE_API_TOKEN` with Pages edit access and set `CLOUDFLARE_ACCOUNT_ID` as a repository variable or secret. Wrangler uploads the tested `docs/` directory.
2. Use `main` as the default branch. Enable Actions and Issues, and leave GitHub Pages disabled. Check the [public contact addresses](#public-contact-addresses). Scheduled updates use the built-in `GITHUB_TOKEN` to commit changes. A required pull request rule can block that commit.
3. Push the site files, catalogue, snapshot, workflow and tests together when ready to publish. Check the Pages deployment, then bind the domain in [docs/CNAME](docs/CNAME) and verify HTTPS. For a subsequent test, select **Actions → Refresh game rankings → Run workflow** and keep `dry_run` checked.

Projects already using Cloudflare Git integration can instead set the repository secret `CLOUDFLARE_DEPLOY_HOOK` for `main`. Configure the Pages build with `npm run build && npm test`, output directory `docs` and matching values for `GITHUB_REPOSITORY` and any public email overrides. Disable automatic builds on push to avoid deploying before the workflow checks finish. A successful hook request only confirms acceptance. Check the actual deployment in Pages. A complete direct-upload configuration takes precedence. A failed direct upload stops the run.

Missing configuration blocks publication before the bot writes anything. After a refresh, the bot commits only `data/engagement.json`, the generated README, public feed, HTML pages, site icons, sitemap, robots file, headers and IndexNow key file. If deployment fails after a commit, fix the issue and rerun from the latest default branch with both `dry_run` and `refresh_counters` unchecked. This also works for an urgent site update during a provider outage.

### IndexNow

Live HTML pages are not edge-cached, so Cloudflare Crawler Hints does not report them. The build publishes the public IndexNow key at `docs/<key>.txt` from [scripts/indexnow.mjs](scripts/indexnow.mjs). The key is a verification value, not a secret.

After a push to `main` or a `catalogue-merged` dispatch deploys, the workflow compares `data/games.json` with the previous commit. If games were added or changed, it waits for production to serve the new feed entries and key file, then sends one request to IndexNow. The request lists the homepage, each added or changed game page and their genre pages, including the old genre of a moved game. Every URL must also appear in the sitemap and have no `noindex` tag. Removed games, scheduled runs and manual runs send nothing. Timeouts, network errors and error responses log a warning without failing the deployment.

Preview the selection locally with `node scripts/indexnow.mjs --base <commit> --dry-run`.

### Local checks

The workflow uses Node.js 24 and Python 3.13. Install the collector dependency with `python3 -m pip install -r requirements.txt` in a virtual environment.

- Run `npm run test:collector` for the offline provider tests. Run `npm run build && npm test` for the offline ranking and gallery checks.
- Run `npm run refresh:stats && npm test` to request fresh counters, rebuild and verify locally. This updates the local snapshot and generated files. Use `python3 scripts/refresh-engagement.py --missing` to retry only missing sources, then rebuild.

Local builds and previews make no external counter or analytics requests. When enabled, Cloudflare Web Analytics measures aggregate visits to the public site without tracking cookies. Visits to `/play/<slug>/` estimate attempts to open an external title. A visitor may leave before reporting finishes, and a redirect cannot confirm that the external game loaded. Favorites, theme choices and search filters stay in the visitor’s browser.

For the [browser tests](tests/library.py), install Python Playwright, Chrome and Playwright’s WebKit browser. Run `npm run build` and `npm run preview`. In another terminal at the repository root, run `python3 -B tests/library.py chrome webkit`. The tests use temporary browser contexts and block external requests.
