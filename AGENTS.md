# Working on Coronabingo

Coronabingo uses Next.js Pages Router, React, Webpack, Firestore, and npm. Preserve these choices unless the task changes them. Runtime versions and commands live in `.nvmrc`, `package.json`, and `package-lock.json`.

The owner decides what the game becomes. Ads fund it, so where practical protect them and give changes the analytics that help the owner decide, reporting any expected effect on either. These inform decisions; work without a revenue or measurement benefit is equally valid.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Read for the task

- Setup, commands, and troubleshooting: [development guide](docs/development.md).
- Source or test navigation: [entry-point map and search recipes](docs/agents/navigation.md).
- Implementation, review, PRs, or cleanup: [workflow](docs/agents/workflow.md).
- Plans, tickets, or evidence: [issue tracker](docs/agents/issue-tracker.md). Use the primary checkout's local, ignored `research/` by absolute path; small tasks need only a short record. Keep skill configuration in versioned `docs/agents/`.
- Product language or behavior: [CONTEXT.md](CONTEXT.md) and [domain guidance](docs/agents/domain.md).
- UI, copy, or assets: [design context](.better-web-ui.md). Preserve approved terminology and interactions.

Keep the root `README.md` concise, in Spanish, and written for public repository visitors. Write all other project documentation outside `research/` in English, including headings, instructions, and explanatory examples. This rule does not change the conversation language or the app's Spanish and English translations.

Update versioned documentation for durable contracts and workflow changes. Make the smallest sufficient edit in the existing section, linking source or configuration instead of copying implementation details or inventories. Keep run logs and task evidence in canonical ignored `research/`; check the documentation diff for redundancy before handoff.

## Scope and authorization

- Investigation and proposal requests authorize findings and a reviewable proposal. Implement when requested or approved; continue routine steps within that scope without asking again. Make technical choices that have a clear recommendation yourself and report them.
- Recheck current code, Git, and existing PRs before acting on older findings. Distinguish confirmed defects, intentional behavior, accepted limitations, and optional improvements. Reopen decisions with new evidence; keep deferred work outside the task. Propose findings outside the request as a separate thread, each with one recommendation.
- An implementation request, or approval of a proposal, authorizes the [default delivery](docs/agents/workflow.md#default-delivery): verification, commits, branch pushes, a reviewed PR, check monitoring, and in-scope corrections. Honor requests to leave changes uncommitted. An `ok` covers what it answers and does not expand the preceding request.
- A request that says to merge if everything passes authorizes that task's merge and Production release once the delivery is complete. Visual or product changes the owner has not approved yet still wait for them to see before/after captures on mobile and desktop.
- Ask before adding features nobody requested, choosing visual or product direction, moving ads or changing AdSense, deleting data, spending money, changing provider settings, or messaging third parties. The standing exception is [registering GA4 parameters](docs/development.md#events-for-controls) for an approved change.
- Use the owner's Chrome without asking whenever it helps to read this project's signed-in services, such as Analytics, AdSense, Sentry, or Search Console. Changes made there follow the previous rule.
- Merge into `main`, Production deployment, and history rewriting require authorization covering those actions. Reuse existing authorization; task-specific exceptions do not become standing permissions. A push may trigger CI and Vercel.

## Workspaces and data

- Inspect checkout, branch, status, and worktrees before editing. Preserve unrelated work. Implement in a separate branch/worktree, reusing the task's existing checkout. Read-only investigation may use the current checkout.
- Follow the workflow's bootstrap before working in a new checkout. Each checkout owns its dependencies and generated state. Verify process ownership before stopping services or removing worktrees.
- Treat `.env*` as secret-bearing except the value-free `.env.template`. Inspect names without printing values. Preserve existing files; use only an owner-approved source for the named environment. Keep credentials, session state, and private URLs out of logs and commits. Browser exports in `next.config.js` must contain no server credentials.
- Verify the Firebase target before browser writes. Localhost and Preview URLs do not establish isolation. Gameplay needs no Firebase Authentication; preserve server-enforced security boundaries.
- Run agent tests only against local/emulator or Preview environments with verified non-Production database, analytics, error reporting and feedback destinations. A Preview URL alone is insufficient; use the [Preview check](docs/development.md#testing-a-preview). The owner revoked earlier shared-Production testing permission on October 16, 2026.
- Production gameplay, synthetic submissions, reproductions and test-data creation, modification or deletion require a specific current owner request. The owner raises it when wanted: finish without requesting or suggesting it. Merge/release approval does not grant testing permission. Existing metrics, retained errors and deployment metadata may be inspected read-only; the owner verifies Production behavior manually by default.
- Other Production data changes, Firebase rules/configuration, billing, and provider settings require explicit target/action authorization, except the GA4 registration above. Clean up only task-owned data within that authorization.

## Validation and delivery

- Code baseline: `npm run lint:check`, `npm run build`, and `git diff --check`. Use focused checks during development and the baseline before handoff. See the development guide for checks triggered by locales, card data, analytics, and gameplay.
- When a change adds, removes or alters a component, variant, state, token or main screen, reflect it in the development-only `/kitchen-sink` page ([specimens and scenes](kitchen-sink/)) as part of the same change. Specimens import the app's own modules, so edits inside an existing component show up by themselves. Production must keep answering 404 there.
- Documentation-only changes require content, link, command, and diff checks. Commit hooks still apply; inspect their changes and repeat affected checks.
- Exercise affected user journeys at the task's verified URL. Use separate host/player contexts for synchronization, both languages for shared UI/copy, and relevant mobile/desktop widths for layout. Prefer realistic flows and meaningful boundaries; add tests only as [the test criteria](docs/development.md#which-tests-to-keep) describe. For phones, use a simulator or the phone profiles and state what they cannot prove, instead of asking the owner to test.
- Reuse results only for unchanged code, environment, and scope. Distinguish local, CI, Preview, and Production evidence. A successful build or ready deployment does not prove gameplay or deployed Firebase rules.
- Deliver a complete list of what changed, branch/worktree, commits, checks, review findings, acceptance gaps, and retained processes/data. Include PR and Preview links when published. Mark work resolved only when its agreed acceptance criteria are met.
