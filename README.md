# KikiBytes Labs website

The KikiBytes Labs website uses HTML, CSS, and vanilla JavaScript. Cloudflare serves `site/` directly with no application build step. Cloudflare functions keep the Lucky Hall Bingo project page in sync with the game website and provide an optional private game report.

## Requirements

- Node.js 20 or newer for repository checks
- Any local static-file server for browser review; Python 3 is used in the example below

No package installation is required.

## Local development

Serve the deployment directory from the repository root:

```sh
python3 -m http.server 8000 --directory site
```

Then open <http://localhost:8000/>. This preview uses the static Lucky Hall fallback. To review the live integration with Wrangler installed, run `wrangler dev --local` or `wrangler pages dev site` from the repository root and open the printed URL.

Run the complete validation suite before opening a pull request or deploying:

```sh
npm run check
```

`npm test` runs the same checks. The suite syntax-checks the shared JavaScript and uses Node's built-in test runner to validate page metadata, landmarks, local HTML and CSS references, Cloudflare configuration, and the contact-form integration.

## Repository structure

```text
.
├── AGENTS.md                 # Working conventions for contributors and coding agents
├── README.md                 # Project setup and operations
├── functions/                # Cloudflare handler for the Lucky Hall project route
├── package.json              # Dependency-free quality-check commands
├── site/                     # Cloudflare Pages deployment root; everything here is public
│   ├── _headers              # Production response headers and cache policy
│   ├── _redirects            # Extensionless route redirects
│   ├── 404.html              # Cloudflare Pages not-found document
│   ├── robots.txt            # Crawler policy and sitemap pointer
│   ├── sitemap.xml           # Canonical public-route inventory
│   ├── assets/               # Fonts, brand art, icons, illustrations, and project media
│   ├── scripts/site.js       # Shared progressive-enhancement behavior
│   ├── styles/               # Tokens, base rules, components, and page-specific styles
│   ├── index.html            # Home page
│   └── <route>/index.html    # Directory-based public routes
└── tests/site.test.mjs       # Static-site integrity tests
```

Keep source images, temporary exports, generated output, and private notes out of the repository root and the public `site/` directory. See `AGENTS.md` for placement and implementation conventions.

## Lab games

Browser visits use `https://www.kikibytes.com`. The first visit checks the other hostname for earlier saves through a hidden, same-site storage document. Only the five game records pass between these two origins via browser messages. The `lab-imported-v1` flag skips the check after success. Older standalone installations on the bare hostname stay in their app window and use the helper to keep progress available on www. Save synchronization stays within the browser.

Hamster’s turn counter starts at zero on entry and on each new level. The saved board keeps its full move count for scoring.

Each lab game temporarily replaces the page introduction with its title, controls and progress. Close the game to restore the original links. The Projects antenna starts Kiki’s Lab Dash and the Contact monitor starts Postmark Panic. On About, cycle through the signals and tap once more when Hamster appears to tune in to Channel 7. In Hamster’s Great Escape, rotate the tubes to connect his starting spot to the exit. Expert starts at level 10 with 16 playable tiles and adds one per level until the 7 × 4 board fills at level 22. Later puzzles vary the bends and dead ends. Its board, level and score are stored locally in `kiki-circuit-v1`. If storage is unavailable, the game keeps progress for this visit.

Postmark Panic has six stops per route. Deliver every letter at a stop to earn its stamp. A stop without a miss earns gold. Each miss costs one try and each successful delivery restores one, up to three. Running out of tries clears that route’s stamps and returns the player to its first stop. After the first two stops, each pass gives you one try. Reduced motion keeps the slots fixed and allows repeated attempts within a pass.

The first route teaches timing. Subsequent routes cycle through matching seals to two slots, matching three, and express runs. Completing a route changes the stop order and starts a fresh stamp collection. The browser saves the route number, stop, deliveries, attempts and current gold stamps in `kiki-mail-v1`.

## From Lolo, With Love

Home’s red button and From Lolo, With Love share the palettes and milestones in `site/scripts/heart-collection.js`. Each regular button press has an 8% chance of revealing a rare heart. A rare find is followed by a regular color. The first 14 game levels introduce all the regular hearts. Each win starts the next level after the reveal. The heart splits into 5 to 10 sections as difficulty increases. Rare hearts appear at levels 15, 25, 50, 75, 100 and 150, then cycle every 25 levels.

The browser stores the names of discovered hearts and the highest cleared level in `kiki-hearts-v1` in local storage. Opening From Lolo, With Love resumes at the next unfinished level. If storage is unavailable, progress lasts for the current page visit. The studio report counts newly cleared levels and first-time rare finds separately from the local save.

## Private game report

Open `/studio/stats` over HTTPS and sign in as `studio`. The default view covers seven UTC calendar days including today. Choose Today, 7, 30 or 90 days. The server renders the report without client scripts or a public navigation link. The static Python preview does not run these endpoints.

### Setup

1. Confirm the production target for www.kikibytes.com before deploying. The repository names `kikibytes-pages`. The domain overview listed `kikibytes-site`. Use the existing deployment for the domain and keep the database separate from unrelated projects.
2. Bind a dedicated D1 database as `LAB_STATS`. The Worker configuration supports [Wrangler provisioning](https://developers.cloudflare.com/workers/wrangler/configuration/#automatic-provisioning). For an existing database, specify its database name and ID in the binding. For Pages Functions, configure the binding in the Pages project. The function creates its own table on first use.
3. Add a [runtime secret](https://developers.cloudflare.com/workers/configuration/secrets/) named `STUDIO_PASSWORD` to that deployment. Generate a unique password with 24–128 printable ASCII characters without spaces. Never put it in the repository, URL or client code. Keep the site and report on HTTPS. The report returns 404 and the collector discards batches when either binding or a valid secret is missing.
4. For local review use a throwaway secret in an ignored `.dev.vars` file and `wrangler dev --local`. Sign in at the printed origin followed by `/studio/stats`. The client only reports on the two production origins. To test local writes, run the following in a separate terminal with the matching local port. Never send test results to production.

```sh
curl -i http://localhost:8787/api/lab-events \
  -H 'Origin: http://localhost:8787' -H 'Content-Type: application/json' \
  --data '[["open:dash",1],["dash:score",67]]'
```

### Reading the numbers

- The first game opened in a tab starts a play session. Two boolean flags in session and local storage count whether that browser has played before. Sessions can include repeat visitors, automated play and studio testing. They cannot identify unique people.
- Lab Dash counts runs that reach game over, including zeroes. Milestones are cumulative within a run. From Lolo, With Love counts cleared levels, Hamster’s Great Escape records cumulative scores after each escape and Postmark Panic measures successful letters divided by attempts. Clues and rare hearts count new discoveries in a browser save. Reloading a save does not backfill past results.
- Each activity batch contains only allowlisted counters and integers. The browser sends up to 32 events after 15 seconds, when full or when leaving the page. No polling or retries. Browser Global Privacy Control and Do Not Track signals disable game reporting. Play and saving continue if reporting fails.
- D1 stores the count, total and peak per metric and UTC day. New batches prune days outside the 90-day window. The Worker limits accepted batches per edge location to reduce write spikes. Browser reports are best-effort, unverified and unsuitable for prizes. No names, IPs, visitor identifiers or full save files are stored in the report.

## Lucky Hall Bingo

The [game’s About page](https://luckyhallbingo.com/about/) blocks framing. The handler in `functions/projects/lucky-hall-bingo/[[path]].js` retrieves its main content, styles and game images on the server. It keeps the shared studio header and footer, filters the game markup, and resolves game links against the original site. A declarative shadow root isolates the game styles without client JavaScript.

The same handler runs as a Pages Function or via the Workers static asset binding in `wrangler.jsonc`. A static-only upload serves the fallback. The fallback also covers unavailable or incompatible upstream responses, including an older About page that lacks the `hall-guide` layout.

The interactive demos run from local copies of `hall-play.js` and `collectibles.js` in `site/scripts/`. When updating the game website, review changes to those scripts alongside the handler's allowed elements, asset paths and styles. Keep the fallback in `site/projects/lucky-hall-bingo/` and its local artwork in sync with the game’s About page.

## Production services

### Cloudflare Pages

- Build command: none
- Build output directory: `site`
- Deployment: the configured GitHub branch is published by Cloudflare Pages
- Platform configuration: `site/_headers` and `site/_redirects`

Keep both underscore-prefixed files inside `site/`; Cloudflare only applies them when they are present in the published output.

### Analytics

Cloudflare Web Analytics is enabled with the beacon loaded from `static.cloudflareinsights.com`. Its site token is a public identifier embedded in page markup, not an authentication secret. Changes to the analytics host must also be reflected in the Content Security Policy in `site/_headers`.

### Contact form

The contact page posts to FormSubmit for delivery to `hello@kikibytes.com`. The HTML includes a honeypot and retains its `action` as a no-JavaScript fallback; JavaScript adds AJAX delivery, timeout handling, and a browser-side cooldown. FormSubmit is therefore a production dependency even though it is not an npm dependency.

Do not send test submissions to the production contact address. If the endpoint changes, update the HTML fallback, JavaScript request, privacy copy, Content Security Policy, tests, and this README together.

## Deployment checklist

1. Run `npm run check`.
2. Review all changed routes through a local HTTP server at mobile and desktop widths.
3. Check keyboard navigation, the mobile menu and contact-form validation without sending a production message. Compare the Lucky Hall route with the live About page. Verify that the matching upstream artwork loads through `/projects/lucky-hall-bingo/media/` and that the static fallback also works.
4. Confirm the browser console and network panel show no missing files or Content Security Policy errors.
5. Verify that `site/` contains only intentional public files.

Contribution details and the full definition of done are documented in `AGENTS.md`.
