# Source navigation

Use this map to find entry points, then follow their imports. Commands and setup remain in the [development guide](../development.md).

| Task | Start here |
| --- | --- |
| Create a room | [Homepage](../../pages/index.tsx), [CreateRoom](../../components/CreateRoom.tsx), [room model](../../models/room.tsx) |
| Configure a room | [Room setup page](../../pages/room/[roomId]/admin.tsx) |
| Room and player screens | [Room page](../../pages/room/[roomId].tsx), [player page](../../pages/room/[roomId]/[playerId].tsx) |
| Shared state and writes | [Room](../../contexts/Room.tsx), [Player](../../contexts/Player.tsx), [Players](../../contexts/Players.tsx), [room model](../../models/room.tsx), [player model](../../models/player.tsx), [Firestore](../../utils/firebase.ts) |
| Bingo cage and called numbers | [GameTable](../../components/GameTable.tsx), [reveal and fallback](../../hooks/useBingoCage.ts), [drawing](../../utils/bingoCage/); [contract](../development.md#bingo-cage) |
| Lost connection notice | [useConnectionLost](../../hooks/useConnectionLost.ts), [ConnectionNotice](../../components/ConnectionNotice.tsx), [server check and reconnection](../../utils/firebase.ts); [contract](../development.md#lost-connection) |
| Unexpected crash | [App](../../pages/_app.tsx), [Crash](../../components/Crash.tsx), [errors before the app starts](../../pages/_error.tsx), [regression](../../tests/ui/crash.spec.ts) |
| Number board | [SelectedNumbers](../../components/SelectedNumbers.tsx), [responsive regression](../../tests/ui/number-board-responsive.spec.ts) |
| Cards and marks | [Tickets](../../components/Tickets.tsx), [Cells](../../components/Cells.tsx), [player state](../../contexts/Player.tsx) |
| Line and bingo | [Rules](../../utils/prizes.ts), [buttons](../../components/PrizeClaims.tsx), [notices](../../components/PrizeNotices.tsx), [host's card](../../components/CloseToWinning.tsx), [save](../../models/room.tsx); [contract](../development.md#line-and-bingo) |
| Player search in both lists | [PlayerSearch](../../components/PlayerSearch.tsx), [matching](../../utils/searchPlayers.ts) |
| Player feedback field | [Feedback](../../components/Feedback.tsx), [draft and focus state](../../utils/feedbackStore.ts), [endpoint](../../pages/api/feedback.ts), [delivery](../../utils/deliverFeedback.ts); [contract](../development.md#player-feedback) |
| Global styles and design | [CSS directory](../../public/css/), [design system](../../public/css/design-system.css), [approved design context](../../.better-web-ui.md) |
| Illustrations: meanings, emojis, card backgrounds, bean, favicon | [Guide and sources](../../design/illustrations/README.md), [generator](../../scripts/generate-illustrations.ts) |
| Printable kit | [Page](../../pages/cartones-de-bingo-para-imprimir.tsx), [PDF generator](../../scripts/generate-print-kits.ts); [contract](../development.md#printable-kit) |
| Translations | [Spanish](../../locales/es/), [English](../../locales/en/); use the namespace passed to `t()` to select the file |
| Manual ads | [Ads](../../components/Ads.tsx), [AdScript](../../contexts/AdScript.tsx); [real-ad limits](../development.md#analytics-and-product-references) |
| Analytics | [Event contract](../../interfaces/analytics/Events.ts), [payload construction](../../utils/analyticsEvents.ts), [delivery](../../utils/gtag.ts), [URL context](../../utils/analyticsPageContext.ts) |
| Shared browser-test setup | [Fixtures](../../tests/ui/fixtures.ts), [room setup helpers](../../tests/ui/room-setup.ts) |
| Test runtime and isolation | [Runner](../../scripts/ui-tests.js), [service ownership](../../scripts/ui-test-runtime.js), [config](../../tests/ui/config.js), [environment](../../tests/ui/environment.js), [emulator rules](../../tests/ui/firestore.rules) |
| CI and hooks | [Workflow](../../.github/workflows/push.yml), [package scripts and hooks](../../package.json) |

## Find a file, then read it

Run these examples from the checkout root. For an uncertain path, discover filenames first:

```bash
rg --files models contexts hooks tests/ui .github | rg '(room|Room|player|Player|fixtures|environment|push)'
```

Inspect the returned paths before the next read. Source files use both `.ts` and `.tsx`; runtime configuration includes `.js` files.

For a behavior, identify candidate files before printing their contents:

```bash
rg -l 'createRoom|createPlayer' pages components contexts models hooks utils
```

Search selected files with `rg -n` and limited context. Scope asset or dependency investigations to their own directories so generated catalogs and minified bundles do not fill ordinary source searches.

Find local tasks through the [tracker's discovery procedure](issue-tracker.md#find-and-organize-work). Resolve installed Next.js or skill references using the [development guide](../development.md#installed-references).

## Keep discovery output usable

For tool discovery, return matching names and short descriptions, then inspect the selected tool's full interface. When batching independent reads, budget their combined output as well as each individual result. Recover any truncated required instructions before relying on them, using a separate read for the missing file or section.
