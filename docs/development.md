# Development guide

Setup, validation, and implementation references for Coronabingo. For a project overview, see the [README](../README.md).

## Local setup

Use the Node version in `.nvmrc` and npm version in `package.json`. Dependencies are locked in `package-lock.json`. Dependency install scripts are reviewed in `allowScripts` in `package.json`: approvals are pinned to the reviewed version, so an upgrade reports the package again. Manage that field with `npm install-scripts`.

[Dependabot](../.github/dependabot.yml) proposes minor and patch npm updates in one pull request a month; vulnerabilities appear as alerts on GitHub. Update major versions, `.nvmrc` and `packageManager` by hand.

Prepare tooling without starting services or creating gameplay data:

```bash
bash scripts/setup-worktree.sh
# With the repository runtime active: npm run setup:worktree
npm run check:development # Confirms a completed setup
```

The command activates `.nvmrc` through nvm when needed, checks the npm version in `package.json`, runs `npm ci`, and installs/verifies Chromium and the Firestore emulator download. Install Java 25+ first and, on Linux, Chromium's system libraries using the [browser prerequisites](#one-time-setup). Reruns reinstall dependencies safely. After each `git pull` or merge, a Git hook runs the same check and repeats the setup when something is out of date. If a server or test run is using the checkout, it only prints the command. It does not run after a rebase; skip it with `HUSKY_SKIP_HOOKS=1`.

Setup keeps the installers' existing download caches and recreates worktree-owned dependencies with `npm ci --no-audit`. The audit downloads large registry metadata again whenever dependencies publish new versions, which made some setups about three times slower; `npm audit` runs it on demand. Measured dependency and browser snapshot copies provided no benefit, so there is no custom snapshot cache. T3's project action runs this command automatically when it creates a worktree and waits for it before starting the agent; that host configuration is outside Git. Setup records its completion in ignored `.local/`; `npm run check:development` verifies that record against the active runtime, the lockfile, installed dependencies, `.env`, Java, Chromium and the emulator download, and reports whether T3 ran it.

Setup preserves existing `.env` files. In a task worktree it copies the primary checkout's owner-approved `.env` only when absent, with owner-only permissions; an initial primary clone uses the value-free template. Obtain hosted Firebase configuration from the environment owner. Browser exports in `next.config.js` must contain no server credentials. Copying `.env` does not isolate Firebase or authorize hosted writes.

For isolated interactive development:

```bash
npm run dev:emulator
```

Use the Chromium window opened by this command. It shares the [UI runner](#run-and-inspect)'s demo project, five reserved loopback ports, process supervision and worktree-local output. Its browser context blocks traffic outside the owned app and emulator, including external navigation and WebSockets; service workers are disabled. Analytics events remain local and Sentry is disabled. Closing the browser's last tab or pressing Ctrl-C stops only this run's services and discards emulator data. The printed URL opened in an ordinary browser does not provide that network isolation. One runner or interactive session may run per checkout.

For hosted development, verify the Firebase, analytics, error-reporting and feedback targets and data authorization before interaction. Gameplay requires Firestore, but no Firebase Authentication. Google Analytics and Sentry are optional. Sentry uses the [URL minimization boundary](../utils/sentryPrivacy.ts) before delivery: public page and bundle paths remain, private routes become templates, unknown URLs become opaque, and referrers and free-form breadcrumb payloads are omitted.

Choose an available port:

```bash
npm run dev -- --port 3124
```

Open [localhost:3124](http://localhost:3124). Routes live in `pages/`; translations are in `locales/es` and `locales/en`. Spanish is the default. Existing `/es/…` and `/en/…` links remain accepted; generated Spanish navigation URLs are unprefixed.

[`_app`](../pages/_app.tsx) carries the common and room texts in both languages. A page that uses another locale file declares it with `export const getStaticProps = loadPageTranslations('index')`; without it, the page shows raw keys such as `index:title`.

Room screens have no `getServerSideProps` or `getInitialProps`, so one static file per screen and language serves every room and no function runs. Their texts stay in `_app` so that moving between screens downloads no more code: Next.js reloads the page when that code takes over 3.8 seconds. A room tab opened before a release can keep running the older code, so a release that changes the stored data must stay compatible with it.

### Installed references

After setup, discover the relevant Pages Router guide in this checkout's installed Next.js package. For example:

```bash
rg --files node_modules/next/dist/docs | rg '/pages/.*(lazy-loading|webpack|custom-document)'
```

Read the returned path in the next operation; directory numbering and file extensions can change between versions. A missing package requires completing setup. For a skill reference, resolve its exact link relative to the installed `SKILL.md`; if the target is missing, inspect that skill's file listing before choosing a replacement.

## Checks and builds

| Change | Required checks |
| --- | --- |
| State transitions and isolated React behavior | `npm run test:unit`; add emulator journeys for database concurrency |
| Application code | `npm run lint:check`, `npm run build`, `git diff --check` |
| Translations | `npm run validate-locales` for focused checks; also runs during `prebuild` |
| Card data or generator | `npm run validate-tickets`; see [card catalogs](#card-catalogs) |
| Analytics | `npm run validate-analytics` and the affected browser journey |
| Room setup, card assignment, host/player synchronization, marking, reload, or restart | `npm run ui-tests`; use `npm run ui-tests:production` for a compiled build |
| Documentation only | Content, links, command accuracy, and `git diff --check`; commit hooks still run |

`lint:check` performs type generation, TypeScript checking, and ESLint without source autofixes. `lint` and pre-commit hooks can autofix source files; review those edits. The scripts in `package.json` are authoritative. `npm test` is not defined.

Run installation, development, type generation, and builds sequentially within a checkout. Stop its development server before building. To serve a successful production build on an available port:

```bash
npm run build
npm run start -- --port 3124
```

Production CSS keeps only the classes named in the `content` of [postcss.config.js](../postcss.config.js); add any other file that names one. Cached builds follow the same list, which `npm run test:ui-runner` checks.

For bundle reports, use `ANALYZE_BUNDLE=1 npm run build` and inspect `.next/analyze/`. Compare equivalent builds and report byte savings separately from measured loading performance.

## Public agent discovery

The homepage, the printable kit and the About, Contact and Privacy pages negotiate `text/html` and
`text/markdown` through [Proxy](../proxy.ts), in both locales. HTML remains the
default. Negotiated responses use `Vary: Accept` and `private, no-store` to avoid
mixing formats in shared caches. Unsupported formats return 406. The
[missing-page fallback](../pages/[...notFound].tsx) preserves HTTP 404 with either
the [translated page](../pages/404.tsx) or a Markdown error containing an
instruction link. Its language comes from the address. Existing room routes
and static assets keep their own responses.

The Markdown homepage uses the same translation source and
[question list](../utils/homeFaq.ts) as the UI. Public
identity metadata lives in [public content](../utils/publicContent.ts), with
SoftwareApplication JSON-LD on the homepage. Keep its identity and claims
consistent with visible content. The project identifies its creator as a Person
with the owner-approved public email and contactPoint. Contact details live in
`publicContact` in that module. Keep telephone and postal address unpublished;
do not invent an Organization identity to satisfy an audit.

The printable kit is the only page whose address changes with the language:
`/cartones-de-bingo-para-imprimir` and `/en/printable-bingo-cards`.
[localizedPaths](../utils/localizedPaths.ts) holds the English address, and
`publicPath`, the language selector and analytics read it from there. The
rewrite and redirects in `next.config.js` and the Proxy matcher repeat it. The
language selector loads the other address in full: Vercel answers client
navigations to a rewritten address with HTML instead of its data.

Use `publicPath` for internal navigation in HTML and Markdown so links retain
the current origin and language on localhost, Preview and Production. Reserve
`publicUrl` for canonical identity metadata; sitemap and llms.txt discovery URLs
remain absolute. The shared footer groups play,
project and participation links, two groups per row on narrow screens. On public
pages it also links to the same page in the other language, because search engines
cannot follow the language selector.

[llms.txt](../public/llms.txt) follows the [published format](https://llmstxt.org/)
with use-case and interaction guidance before its H2 link lists. Update the
[sitemap](../public/sitemap.xml) when adding canonical public pages. Run
`npm run ui-tests:production -- tests/ui/agent-readiness.spec.ts tests/ui/seo.spec.ts tests/ui/public-navigation.spec.ts`
for compiled HTTP, discovery-file, metadata and layout checks against isolated
local destinations. After publishing, repeat GET requests with both Accept
values against the hosted URL and verify status, Content-Type, Vary and body;
local evidence does not prove CDN behavior or search ranking.

### Rules for AI agents

AI agents may read the public pages, so assistants can recommend the game, but not create or join rooms or play. The privacy page states the rule for people and for agents that drive an ordinary browser; [robots.txt](../public/robots.txt) and [llms.txt](../public/llms.txt) repeat it. Change the three together, in both languages.

- These files ask; they do not block. Several vendors say that agents acting for a person may ignore robots.txt.
- Keep search engines, AI search crawlers such as `OAI-SearchBot`, link previews and AdSense out of the named group. Search needs to reach a room to read its `noindex`.
- Do not forbid copying the code: this repository is public under MIT.
- Agents working on this repository for the owner follow the testing limits in [AGENTS.md](../AGENTS.md#workspaces-and-data).

## Static graphics

Import long-lived graphics from `assets/` instead of serving them from `public/`.
The webpack rule in [next.config.js](../next.config.js) publishes imported files
as separate `/_next/static/media/<name>.<hash>.<ext>` URLs, which Next serves
`immutable`, so changed bytes get a new URL. `public/` files are revalidated on
every visit unless a header rule marks a content-versioned name `immutable` or
covers `background-cells/` or `cursor/`. Browsers keep those two for up to
7 days, so their URLs end in `?v=` and the `PICTURES_VERSION` of
[backgroundCell](../utils/backgroundCell.ts): raise it when a file changes.

The meanings of the numbers, the emojis of the room code, the card backgrounds,
the bean and the favicon are generated from text with
`npm run generate-illustrations`. Their
[guide](../design/illustrations/README.md) has the style, the notation and the
steps to change one.

Players choose the picture of the empty cells from the [catalog](../utils/backgroundCatalog.ts), and their browser keeps its `type` and `value`. Changing either one sends whoever had it back to yellow, like any choice the catalog does not know. A cell shows its picture at about 35px on a phone. A background with several pictures needs a number of them that does not divide the nine columns, or each column repeats one.

The coronavirus is a still picture that [CSS](../public/css/background-cell.css) moves: a picture that moves by itself took three times more processor for the same smoothness.

[Emoji](../components/Emoji.tsx) renders `assets/emojis/<name>.svg` for each
key in [emojiLabels.json](../utils/emojiLabels.json), imported in
[emojiGraphics](../utils/emojiGraphics.ts); typecheck fails when a key has no
import. Saved rooms keep those keys in their code, so redrawing one is safe and
renaming or removing one is not.

## Firestore loading

PERF-10 is implemented in [PR #217](https://github.com/durancristhian/coronabingo/pull/217). Firestore no longer ships in the homepage's initial JavaScript. Equivalent builds before and after this change measured 233,957 and 146,119 gzip-9 bytes, a reduction of 87,838 bytes or 37.5%. This measures initial script bytes, not overall page speed; game routes still load the SDK.

The homepage loads the room model and Firestore when the room-name field receives focus. Submitting shares that load, prevents duplicate submissions, and allows retry after a failed download. A home page opened before a release cannot load that code, because Vercel stops serving the previous files. [staleRelease](../utils/staleRelease.ts) recognizes it by the 404 of the build's own manifest: the page then reloads once and resumes creating the room with the same name. Retrying the tutorial makes the same check and reloads only in that case. The shared contexts stay mounted to preserve room state across navigation; their data subscriptions load Firestore only when room/player IDs are needed. Game pages also import their data operations, so direct room links load the SDK with the route.

Firestore's browser build also imports a regular-expression engine and a `Buffer` polyfill that only pipeline queries and the server use. A webpack rule in [next.config.js](../next.config.js) replaces both, only for Firestore, with [firestoreUnusedModules](../utils/firestoreUnusedModules.js). Firestore catches errors from that engine and returns fewer results, so a mistake here would be silent: lint rejects importing pipelines, a unit test checks the installed Firebase still uses both only there, and the loading browser test checks the engine is not downloaded. Remove the rule before adopting pipelines.

The [subscription lifetime helper](../utils/firestoreSubscription.ts) owns lazy loading, callback cancellation, and listener cleanup; providers own their snapshot reconciliation. Run `npm run test:unit` to check listener scope, cleanup, navigation during a pending import, stale callbacks, and import failures with real React and controlled database boundaries. CI also runs the ES/EN browser tests for cold-home loading, delayed downloads, failure recovery, and room creation.

## Loading the next screen

[PrefetchPage](../components/PrefetchPage.tsx) downloads the code of the screen that comes next: room setup once the room name has focus and the room model has loaded, the list from setup, and the cards from the list of a room that can be played. Render it only where the current screen is already usable, so it never delays it.

It asks for each screen once per page load. Asking again after a failed download makes Next.js remember the failure and reload the page when someone opens that screen. Next.js skips prefetches in development, with data saver and on 2G.

Safari has no link prefetch, and there Next.js would remember even the first failure. `PrefetchPage` adds the route's script tags itself, taking them from `window.__BUILD_MANIFEST`, and removes the ones that fail. This relies on two internals of Next.js's `route-loader.js`: that list, and that it skips a script already in the page. Without the list nothing is downloaded early. The `iphone` run of [prefetch.spec.ts](../tests/ui/prefetch.spec.ts) checks both after an upgrade. Do not use `<link rel="preload">`: WebKit keeps a failed one in memory, even across a reload, and the screen never opens. `fetch()` downloads twice in private tabs and delays an early tap.

## Game transitions

The [room model](../models/room.tsx) owns atomic game start and shared per-game reset fields. Starting deals new cards and clears prior card marks; restarting preserves room setup and advances the game number.

A replay does both in one transaction, without closing the game: it reads the list of people from the server first, which fails at once when Firestore knows that it is offline. A connection that says nothing gives up after ten seconds, or when the dialog closes, and then writes nothing if it comes back. Only a save already on its way can still start the game. Every screen must therefore accept that the game number changes while it is open. The [player page](../pages/room/[roomId]/[playerId].tsx) mounts the game again, which closes any dialog of the previous one, and [NewGame](../components/NewGame.tsx) says that the cards are new. [Replay](../components/Replay.tsx) ignores taps for its first half second, because the second tap of a double tap would land on its buttons.

In a physical draw the host's [number board](../components/PhysicalDrawBoard.tsx) shows each new number at once and saves them one by one, in order. Removing a called number asks for confirmation first. The room model still decides the list, and each tap says how its number must end, so a repeated save changes nothing. A failed save removes every unsaved tap and shows the error. After ten seconds without a save the board does the same but keeps trying, because a lost connection can say nothing for a minute. A saved number that the room does not bring within ten seconds also stops showing, because another host may have undone it before this device received it.

Firestore runs a transaction again when the answer to its save is lost. An online draw keeps its first number across those attempts, so one tap never calls two, and a restart or replay reports whether this device made it, so an ignored one is not counted.

Room setup saves each person and choice as it is made. The [setup model](../models/setup.tsx) runs every change, including the start, in a transaction that fails while a game is in progress, so setup never alters a running game and only one device can start it. During a game the page offers only to go back or restart. A player without cards is not in the current game: the room list and spreadsheet leave them out until the next start. The [room](../contexts/Room.tsx) and [players](../contexts/Players.tsx) contexts show changes before Firestore confirms them, undo the rejected ones, and keep the confirmed ones when an older snapshot arrives late. Screens own pending feedback, analytics after acknowledgement, and navigation. A confirmed start can reach the device that made it a moment later, so room setup waits for it, up to three seconds, before opening the room page, which would still say that the room is being prepared.

Card marks also show before Firestore confirms them. [useCardMarks](../hooks/useCardMarks.ts) keeps each unconfirmed one in local storage, tied to the room, player, game number and dealt cards, and sends it again after a reload, so a visible mark is always saved or kept in that browser. If storage refuses the copy, the mark shows only once it is saved. After a confirmation the next confirmed snapshot decides, so another device's change wins.

## Line and bingo

A room with `prizeClaims` lets each player claim line and bingo, and the host announce them. New rooms start with it; earlier ones keep it off until someone ticks it. [prizes.ts](../utils/prizes.ts) holds the rules and [claimPrize](../models/room.tsx) saves the winners in the room, in one transaction.

Each prize carries its game number, because a tab with an earlier release can restart without clearing them, and its winning numbers, so correcting a called number hides the prize and calling it again restores it, unless someone else won meanwhile. The host is warned before removing such a number, and the room is told when a prize stops counting and when it comes back. `newest` and `turn` are the newest number, and how many there were, on the screen that claimed: others can share the prize only until another one is called. The count decides once that number is corrected. This covers the usual corrections, but one in the same turn can still close the prize early or leave it open for one more number. A claim counts for the numbers its screen showed, since the next ball may be drawn while it travels.

Screens judge with the numbers that the [cage](#bingo-cage) has revealed, never with the called ones, or a claim would give the next ball away. Firestore rules do not check cards: like the rest of the game, this trusts the people in the room.

Winning drops confetti for a few seconds. With a physical draw, where people may claim out loud, the host also has [a button for it](../components/ConfettiButton.tsx), which lasts until they stop it. [hostConfetti.ts](../utils/hostConfetti.ts) ignores what a tab with an earlier release can still save.

Only the host sees [who is close to winning](../components/CloseToWinning.tsx), which leaves the host out. It counts people who marked at least one number in this game, because the list can include someone who never came. [usePlayersInPlay](../hooks/usePlayersInPlay.ts) reads the list once and then each person until their first mark, instead of reading again with every mark. Someone who never marks can still claim.

## Browser translators

Chrome's translator replaces each text with `<font>` elements, and a late answer still writes the text it was asked for. React then updates a text that is no longer in the page, or loses its update. Give a text that changes during a game a parent element of its own, with a `key` that changes with it. If it shares a paragraph, put the key on the paragraph: translating half of it again can empty the rest. Do not turn translation off, because people who do not read Spanish or English need it. [browser-translation.spec.ts](../tests/ui/browser-translation.spec.ts) imitates this translator; those of Safari, Edge and Firefox were not tested.

## Lost connection

[ConnectionNotice](../components/ConnectionNotice.tsx) tells the host and players, in a toast, that called numbers may be missing. Only Firestore decides: the toast shows while the room's snapshots come from the local copy, after five seconds with the page visible, and leaves when the server confirms the room again. Someone can close it, which lasts until the next cut or until they come back from another app still disconnected.

Firestore notices a closed connection at once, but one that stays open without carrying data took it over three minutes in a local measurement. So while the game screen is visible it sends a `HEAD` to the root of Firestore's server every 20 seconds, which names no document and costs no reads. When the answer disagrees with what Firestore believes, the app makes it connect again, once per cut and once per recovery, so an outage of Firestore alone keeps its own growing waits. A wrong check shows nothing unless reconnecting takes over five seconds. The toast takes up to about 35 seconds in that case. It cannot detect a server that answers the check while it withholds the room's changes; that waits for Firestore's own timeout. Starting a game is the exception: room setup knows that the start was saved, so if it does not arrive in three seconds the app connects again once, instead of leaving the host about 45 seconds in a room that looks unprepared.

## Card catalogs

Two catalogs coexist while games dealt with the earlier cards finish. `ticketsVersion` in the room says which one its current game uses: without it, [tickets.json](../public/tickets.json); with `2`, our own [tickets-v2.json](../public/tickets-v2.json). [getTickets](../utils/getTickets.ts) chooses the catalog and the player screen offers to reload when it does not know the version, instead of showing other numbers. Starting a game sets the version in the same write that deals the cards, so a room moves to our own cards with its next game. To go back, make the start delete the field instead of leaving the `2` of the previous game; games already using our own cards keep working.

Our own cards must never change: games in progress and printed cards depend on them. `npm run generate-tickets` recreates them from a fixed seed in about a minute. `npm run validate-tickets` checks both catalogs, the stricter rules of our own cards and their SHA-256.

## Printable kit

[The page](../pages/cartones-de-bingo-para-imprimir.tsx) offers one PDF per number of cards, in the language of its address. Every file starts with the instructions and the numbers to draw, followed by the first cards of our own catalog, so a larger kit contains the smaller ones.

The files are generated on demand and committed; builds do not create them. After changing the printed text, the number meanings or the design:

```bash
npm run generate-print-kits # Needs the Liberation Sans font
npm run validate-print-kits # Compares the 12 PDFs with the catalog, meanings and QR address
```

The generator writes `public/print-kits/` and the list in [printKits.json](../utils/printKits.json). The same content gives the same bytes; changed content gets a new digest name, because these files are served `immutable`. Keep the previous files for pages already open. The PDFs are served with `X-Robots-Tag: noindex` so searches lead to the page, and with the name that the download should have. The printed QR must stay without parameters and its addresses must keep working.

The same command writes the picture of the first sheet of cards to `public/kit-previews/`, one per language. It stays outside `print-kits/` so image searches can index it. The [Markdown version](../utils/publicMarkdown.ts) of the page repeats its texts and picture.

`print_kit_downloaded` counts each click on a download with its `card_count`. GA4 needs that parameter registered as an event-scoped custom dimension to report it.

## Bingo cage

[GameTable](../components/GameTable.tsx) shows a drawn number only when its ball leaves the cage, so everything on the screen that names called numbers reads `revealed` from [useBingoCage](../hooks/useBingoCage.ts) instead of the room. The exception is the host's board in a physical draw, which confirms each mark at once. Corrections, reloads, hidden tabs, reduced motion and all but the newest of several simultaneous numbers skip the animation. One draw is accepted at a time, from the tap until its number is visible. The host's screen shows a draw as soon as it is saved, even if the room's updates are late; [useCalledNumbers](../hooks/useCalledNumbers.ts) decides when the room is only behind and when it wins.

The [physics](../utils/bingoCage/physics.ts) and the [Canvas 2D renderer](../utils/bingoCage/renderer.ts) are our own to avoid shipping a 3D library to every player. The loop stops when nothing moves.

When the cage cannot work, the screen switches to the plain [LastNumbers](../components/LastNumbers.tsx) without losing a number. `bingo_cage_result` measures it: once per opened screen with its first new number, and again if the cage fails later. `result: fallback` carries a `reason`: `no_canvas`, `draw_error` (also sent to Sentry), `stalled` when the ball does not arrive, or `too_slow` after two consecutive slow draws at the lowest resolution. GA4 needs `result` and `reason` registered as event-scoped custom dimensions to report them.

## Player feedback

[Layout](../components/Layout.tsx) renders one text field on every room screen except the room-code prompt. It sits outside the page content so it stays mounted when the game starts. While a screen loads, only someone already writing in it sees it; screens that wait for the game to start keep it. Someone who was writing during the wait is returned to it once, with focus, even across a page change. The draft lives in local storage and is cleared only after a confirmed delivery. Keep the question open: suggesting missing features biases the answers.

The [endpoint](../pages/api/feedback.ts) forwards only the text to the owner's Google Form, whose linked spreadsheet stores it. Google has no official submission API, so [delivery](../utils/deliverFeedback.ts) depends on the form staying published without sign-in, with the comment as its only required question and the same field ID. File-upload questions force sign-in. Any answer other than 200 counts as a failure and keeps the draft. Watch `feedback_submitted` with `result: failed` to notice a break; the event never includes the comment.

Submissions from any host other than Production reach the same form with a `[prueba]` prefix. Isolated runs never contact it. Keep the [privacy copy](../locales/es/trust.json) consistent with what is stored, measured and used to limit spam. It promises deletion within one year; the owner does this by hand in both the form responses and the spreadsheet.

## Which tests to keep

A test earns its place by protecting behavior someone relies on: it fails when that behavior breaks, and only then. This applies to unit and browser tests.

- Look for a test of the same behavior first and extend it. Cover each behavior at one level: unit tests for logic and component states, browser tests for what needs a real browser, several devices, or Firestore.
- Write expected values by hand; repeating the code's own calculation lets a wrong result pass.
- Assert what a player, a caller, or the stored data shows, rather than private state, call order, or mocks. Libraries, the browser, and types are already tested.
- Removing behavior removes its tests, and the code that existed only for them, without adding a test that it is gone.

The independent reviewer applies these criteria to the diff and reports the tests that fail them; the author removes those. The PR reports how many tests were added and removed.

## Unit and isolated component tests

Run `npm run test:unit` for a single Vitest run or `npm run test:unit:watch` during development. Configuration lives in [vitest.config.mts](../vitest.config.mts); tests live in [tests/unit/](../tests/unit/). CI runs the suite in its `checks` job.

React Testing Library exercises real components, hooks and providers in jsdom. Database, media, time and router boundaries are controlled; the default database adapter fails unless a test explicitly supplies one. No hosted Firebase configuration is needed.

For a regression, first demonstrate the failing expectation, then correct the application and retain that expectation. Adapt fixtures when interfaces change; do not weaken the expected behavior to accommodate the defect. Isolated database doubles do not prove Firestore concurrency: retain the emulator journeys in [state-transitions.spec.ts](../tests/ui/state-transitions.spec.ts) and [room-code.spec.ts](../tests/ui/room-code.spec.ts).

## Browser regression tests

The Playwright suite runs desktop Chromium against a dedicated Next.js server and disposable Firestore emulator, and repeats the journeys tagged `@mobile` with [phone profiles](#phone-profiles).

See `tests/ui/*.spec.ts` for exact assertions and locale/viewport combinations. Coverage varies by journey; this is not an all-browser or all-device guarantee. Emulator rules are test rules, not verified copies of deployed Firebase rules. External playback, hosted analytics delivery, and hosted Firebase behavior need separate checks.

Use [fixtures.ts](../tests/ui/fixtures.ts) for host/player contexts and network isolation, and [room-setup.ts](../tests/ui/room-setup.ts) for shared room preparation. The [navigation map](agents/navigation.md) also locates runtime configuration and test-service ownership.

### Phone profiles

The `android` (Chromium) and `iphone` (WebKit) projects in [playwright.config.ts](../playwright.config.ts) run only tests with `@mobile` in their title. Tag another journey only when a phone can break it differently; each tag adds two runs to CI.

CI always runs both. Local runs skip `iphone` until WebKit is installed once per machine:

```bash
PLAYWRIGHT_SKIP_BROWSER_GC=1 npx playwright install webkit
npm run ui-tests -- --project=android --project=iphone
```

`PLAYWRIGHT_SKIP_BROWSER_GC` keeps the browsers that other projects have in the shared cache. If the installer reports missing libraries on Linux, run the second command anyway: WebKit bundles some that the check does not find.

A profile imitates the screen, touch and browser engine. It is not iOS Safari: the on-screen keyboard, browser bars, the download prompt and real device speed need a simulator or a phone. Use the simulator where available and report what is left unproven.

### One-time setup

Setup requires Java 25+ and installs the lockfile-selected Chromium and Firestore emulator. On macOS:

```bash
# The runner detects Homebrew's keg-only JDK.
brew install openjdk@25
bash scripts/setup-worktree.sh
```

On Linux and WSL, install a Java 25+ runtime on `PATH` once; setup installs the browser itself. Its Chromium launch also needs system libraries: if it reports them missing, install them once from the checkout, which then has the lockfile's Playwright, and rerun setup. On Ubuntu:

```bash
# A headless JRE is enough; Java on PATH needs no JAVA_HOME.
sudo apt install --no-install-recommends openjdk-25-jre-headless
bash scripts/setup-worktree.sh
npx playwright install-deps --dry-run chromium # Lists missing libraries
npx playwright install-deps chromium           # Asks for sudo; rerun setup after
```

Native Windows is unsupported by the process-group runner. Browser and npm tool versions follow the lockfile; rerun the browser installer after a Playwright update. The Firestore emulator installer deletes other versions from its shared cache. When checkouts need different versions at once, export `FIREBASE_EMULATORS_PATH` as the absolute path of a folder in the checkout's `.local/` before every command there, including setup, `check:development` and the UI runner. Without it, `check:development` reports the emulator as missing, and rerunning setup deletes the version that the other checkouts use.

### Run and inspect

```bash
npm run ui-tests                         # Development server
npm run ui-tests:production              # Build, serve, and test
npm run ui-tests -- --headed             # Visible browser
npm run ui-tests -- tests/ui/room.spec.ts # Focused journey
npx playwright show-report
```

Each run uses a unique `demo-coronabingo-ui-<id>` project on a local Firestore emulator, overriding hosted settings without requiring `.env`, Firebase login, or repository secrets. External analytics delivery is disabled; application events are captured locally. Browser traffic outside the app and emulator is blocked. Ads collapse their wrapper when the loader is blocked; focused tests can intercept it with a local SDK stub. `tests/ui/ads.spec.ts` exercises reservation, script failure, zero width, and navigation without real advertising. Initial installations and downloads require internet.

The runner automatically reserves five available loopback ports for Next.js, Firestore, its websocket, the emulator hub, and logging. Separate worktrees can run suites concurrently. Each checkout still runs one suite at a time to protect its build output and reports. The command prints its URL and ports and records its configuration and process groups in `.ui-tests-lock/owner.json`.

Startup waits for the owned emulator to announce readiness and checks a unique response header from the app. An unexpected service exit aborts the suite, including during Playwright. A port taken during service startup fails safely; rerun the command to select new ports. Existing services are never reused or stopped.

Run `npm run test:ui-runner` for fast setup and runner regression checks. For UI changes, use the canonical [responsive verification reference](../.better-web-ui.md#responsive-verification). CI runs these in its `checks` job, except the interactive browser tests, which run in the first `ui` shard because they need its browser.

On a lock error, inspect `.ui-tests-lock/owner.json` and verify its process and services have exited before removing the lock directory. If Java is missing, put Java 25+ on `PATH`, or set `JAVA_HOME` to an installation outside `PATH`, such as a JDK the runner does not detect.

The runner stops its services on completion, failure, or Ctrl-C. Data is not exported. Tests use zero retries and one worker, or two in CI, so a test must only change its own rooms: reject writes with [denied-writes.ts](../tests/ui/denied-writes.ts) instead of replacing the emulator rules. Failures retain screenshots, traces, and reports in `test-results/` and `playwright-report/`; emulator logs are in `tests/ui/*-debug.log`.

### Testing a Preview

Previews are meant to use the `coronabingo-dev` Firebase project, without Google Analytics or Sentry. Their feedback form does reach the owner's real form. Confirm the database on every run by driving the Preview with Playwright and this guard on each context, before the first navigation:

```js
const own = new URL(previewUrl).origin
await context.route('**/*', (route) => {
  const url = new URL(route.request().url())
  const project = decodeURIComponent(url.href).match(/projects\/([^/]+)/)?.[1]
  const allowed =
    url.hostname === 'firestore.googleapis.com'
      ? project === 'coronabingo-dev' || url.pathname === '/' // Reachability check
      : url.origin === own && url.pathname !== '/api/feedback'
  return allowed ? route.continue() : route.abort()
})
```

Create the context with `serviceWorkers: 'block'`, which would otherwise bypass the guard. Any other database, analytics, error reporting, ads, and feedback stay blocked, so a room that saves and synchronizes proves the isolation. If it cannot save, the Preview points elsewhere: stop and report it. Name test rooms after the PR.

### CI jobs and build reuse

[.github/workflows/push.yml](../.github/workflows/push.yml) runs `checks` and the browser suite in parallel. The suite is split into shards, plus one job for `iphone`; each builds the app and owns its services. `PWTEST_SHARD_WEIGHTS` evens out their duration: when one shard becomes clearly slower, move tests from its weight to a neighbor's. A new Playwright project needs its own entry there. `main` requires only the `build` job, which fails unless every other job succeeds.

To reproduce the sequence locally:

```bash
npm run lint:check
ANALYZE_BUNDLE=1 npm run ui-tests:build
npm run ui-tests:ci
```

`ui-tests:ci` requires an unchanged build from `ui-tests:build` in the same checkout. The build marker retains the selected ports, demo project, and server identity because Next.js embeds them during compilation. The runner reserves those ports again before serving. If any are occupied, it fails without touching their owner; use `npm run ui-tests:production` to select new ports and rebuild. Test output and TypeScript caches use `.next-ui-tests/`, separate from normal builds. CI uploads available test evidence for each shard even on failure and bundle reports from `.next-ui-tests/analyze/`, retained for 14 days.

## Search metadata

[PageMetadata.tsx](../components/PageMetadata.tsx) owns localized titles, descriptions, and social metadata. The homepages, the printable kit and the About, Contact and Privacy pages are indexable in both languages. Their canonical and reciprocal `es`, `en`, and `x-default` links use the Production domain, independently of query parameters or fragments. Legacy `/es` links remain supported.

Every page except errors shares the image of the language in its address, from [`assets/social/`](../assets/social/): 1200×630 px, and under 600 KB as WhatsApp asks. They are screenshots of a [kitchen sink scene](../kitchen-sink/ShareImage.tsx) made with the app's own components: when the card, the cage, the tag or the brand change, run `node scripts/share-image.js <development server URL>`. Import it as a [static graphic](#static-graphics), because Facebook only updates an image under a new URL. Room and player pages omit `og:url`: they are static files that do not know their room, and the homepage address could take a guest there instead.

The [homepage](../pages/index.tsx) also renders localized instructions and FAQs in its initial HTML, independently of opening the video tutorial. Keep this public copy consistent with the actual room setup and player flow.

Room, setup, player, and error pages return `noindex` in their initial HTML and omit homepage canonical/alternate links. Game metadata uses generic translated text, never room names or player identifiers. `noindex` controls search indexing, not access to room data.

[robots.txt](../public/robots.txt) lets search engines crawl everything so they can read `noindex`, and keeps [AI agents](#rules-for-ai-agents) out of the game; it advertises [sitemap.xml](../public/sitemap.xml), which lists only the canonical public pages. Keep this allowlist and the metadata rules consistent if adding public pages. SEO regression checks are in [seo.spec.ts](../tests/ui/seo.spec.ts), run with `npm run ui-tests -- tests/ui/seo.spec.ts` or the production UI suite.

## Analytics and product references

The manual ad reserves 90 px of height plus its existing 16 px bottom gap from server rendering onward. Its width follows the available space up to 728 px. A single loader in `contexts/AdScript.tsx` signals readiness. It runs after hydration because Auto ads inserts nodes into the server HTML; when the SDK loaded earlier, React reported errors 418/423 and rebuilt the page. `components/Ads.tsx` requests once per connected node with positive width.

Empty inventory (`unfilled`), SDK load/initialization failure, or an unresolved loading deadline removes the entire wrapper and its 16 px gap. The SDK has 5 seconds from client initialization to become ready; each mounted slot then has 5 seconds from SDK readiness to report an outcome. `filled` and `unfill-optimized` cancel the slot deadline. Collapse is terminal for that slot, and a timed-out SDK stays unavailable for manual ads until a document reload. This deliberately moves content upward once and can discard an unusually slow ad. It does not identify a particular ad blocker.

Auto ads are placed by Google from the account and keep their height when no ad arrives. [styles.css](../public/css/styles.css) hides an automatic unit only when Google reports `unfilled`; filled, optimized and pending units stay visible, and a new outcome shows the unit again. After a visitor rejects the consent message, [hideUnrequestedAutoAds.ts](../utils/hideUnrequestedAutoAds.ts) marks the units Google never requested on that page, including the fixed ad it leaves below the footer. Do not hide units before their request or exclude placements to avoid gaps: both can lose ads.

The fit guard hides the complete manual unit while its served dimensions exceed the reservation, then restores the same iframe when it fits; it never crops, scales, or refreshes ads on resize or game updates. This reduces ad visibility during a size mismatch. A flexible wrapper alone is not enough: in Production, a served 728 px ad kept its width when the window shrank to 390 px and overflowed the page. Google's [ad-code rules](https://support.google.com/adsense/answer/1354736) forbid hiding ads but exempt responsive units, and its [responsive examples](https://support.google.com/adsense/answer/9183363?hl=en) hide them by screen size; keep the manual unit responsive for that reason. Independent Auto ads can still overflow after a viewport reduction. The approved responsive unit is `9427584752`; the old fixed unit `1185318534` is retained in AdSense for rollback.

`replay_path` says how each game after the first began: `same_players` in one step, or `room_setup`. `room_started` carries it only when `play_kind` is `replay`, and that is the event to compare them with. `room_restarted` carries it too, and also counts the restarts that never led to another game; a replay sends both events. GA4 needs the parameter registered as an event-scoped custom dimension to report it, and never fills in earlier events.

`prize_claimed` counts each answer to a claim, with `claimed_by`, `prize` and `result`, and `room_started` says in `prize_claims` whether the room has the buttons. They are registered in GA4.

`room_shared` counts each use of the share dialog, with its `share_method`. `donation_opened` counts the donation links, with `donation_place`. `room_code_submitted` says in `result` whether the host's code was right. GA4 needs `share_method` and `donation_place` registered as event-scoped custom dimensions. Enhanced measurement does not count outbound clicks here.

See [Homepage tutorial](../docs/tutorial.md) for localized video assets, caching and playback analytics.

The event contract is in [Events.ts](../interfaces/analytics/Events.ts), payload construction in [analyticsEvents.ts](../utils/analyticsEvents.ts), delivery in [gtag.ts](../utils/gtag.ts), and shared URL sanitization/initialization in [analyticsPageContext.ts](../utils/analyticsPageContext.ts). The document configures sanitized stream defaults before loading Google scripts, and the app updates them before SPA history changes. Keep the serialized initialization function self-contained. Preserve normalized private routes and exclude room/player names and identifiers from outgoing payloads. The bootstrap first queues a consent default that denies storage only for visitors located in the EEA, the UK and Switzerland; Google's consent message (AdSense Privacy & messaging, with both consent mode options enabled) sends their answer. Keep it the first command, add no default without `region`, and do not leave it deployed without a published message, because European visits would stop being measured.

The isolated UI suite uses a fake measurement ID and blocks external traffic to check the compiled bootstrap and routing configuration. It does not prove how Google's automatic advertising events use that configuration. After an authorized Production release, verify `ad_impression` and AdSense continuity read-only in their existing processed reports. Agent Production tests require a specific owner request. This protection concerns GA4 page context; it does not rewrite AdSense's own advertising requests or historical reports.

The primary branch is `main`. The standalone `/admin` and `/eventos/…` flows are retired; room setup at `/room/[roomId]/admin` remains active. Historical records are retained, and gameplay uses neither Firebase Authentication nor Storage. Do not add regression journeys for retired routes as part of ordinary gameplay work.

ESLint 9 remains pinned pending compatibility work on the React and accessibility plugins. Dependency upgrades are separate work. See the [IMP-02 dependency report](../docs/reports/imp-02-dependencies.md) for security updates, the approved Firebase compat migration, bundle costs, unused-package removals, and remaining audit findings.

### Events for controls

Measure the controls that help the owner decide what to keep, change, or promote.

- A new main control gets an event in the contract, covered by `scripts/validate-analytics.ts`; that script checks only the events it lists.
- A moved or restyled control keeps its event name and parameter values, so its history stays comparable.
- When a control is removed, also remove its event, types, validation, and documentation, unless something else still uses them.

Google Analytics exists only in Production, so Preview and local runs never show whether an event reaches it. Prepare everything before the release:

1. Check the event and its parameters with `npm run validate-analytics` and a browser journey, which captures events locally.
2. Once the change is final, as the last step before merging, register its new parameters in GA4 as event-scoped custom dimensions, in the owner's Chrome. Not earlier, because a feature can change a lot until then, and not later, because GA4 never fills in earlier events. Write their documentation with the change and confirm the registration in the PR, so no commit follows the final checks.
3. After the release, confirm read-only in GA4 that real visits send the event with its parameters. If nobody has used the control yet, report it as pending.
