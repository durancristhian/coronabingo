# Task workflow

[AGENTS.md](../../AGENTS.md) defines authorization and data boundaries; [development guide](../development.md) owns setup and test commands.

## Default delivery

Unless the owner asks for something else, an implementation request ends with a PR that meets all of these:

1. [Everything else the change touches](#check-what-else-the-change-touches) is updated.
2. An [independent Fable review](#independent-review) has run, and its justified findings are fixed.
3. CI is green on the final revision.
4. The affected journey passed on the PR's Preview, using the [Preview check](../development.md#testing-a-preview).
5. The owner has the complete list of changes, with before/after captures on mobile and desktop for visible ones.

Then merge if the request authorized it under AGENTS.md; otherwise ask one question: whether to merge. If [GA4 parameters](../development.md#events-for-controls) are still to be registered, say so in that question and register them before the merge, whoever does it.

## Prepare

1. Inspect `pwd`, branch, `git status --short`, and `git worktree list`. Check the task record, code, and PRs; reuse completed work and task worktrees.
2. Record acceptance criteria, exclusions, dependencies, and a fixed base SHA. Briefly report the plan and risks before editing.
3. For independent work, fetch `origin`, verify `origin/main`, and create a sibling worktree:

   ```bash
   git fetch origin
   git rev-parse origin/main
   git worktree add -b <type>/<slug> ../coronabingo-worktrees/<slug> origin/main
   ```

   Replace placeholders; `<type>` is the work's commit type: `fix`, `feat`, `perf`, or `docs`. Dependent work uses its agreed base. If fetching fails, report the local base's freshness before relying on it.
4. Each new worktree needs `bash scripts/setup-worktree.sh`, following the [development guide](../development.md#local-setup); T3 runs it automatically on worktree creation. It prepares tooling and preserves environment files without starting services or creating gameplay data. Copying `.env` does not isolate hosted destinations.
5. Start every worktree session with `npm run check:development` and repeat it after changing revisions. It confirms that setup completed for the current dependencies and tooling, reports whether T3 ran it and the base it started from, and prints the fix when it fails. Keep dependencies and generated state local to each checkout.
6. Resolve the canonical local research directory using the [tracker](issue-tracker.md). Pass absolute ticket/spec paths to skills and agents. Worktrees do not receive ignored research files from Git; use the shared records instead of creating competing copies.

## Implement and verify

- For an exploration of design or asset quality, prepare a local comparison with originals, alternatives, and relevant measurements. Apply the chosen alternative after approval. Remove temporary demos when their review purpose is complete.
- Before starting a server, check port availability. Use `npm run dev -- --port <port>` and record checkout, branch, URL, and process ownership. Use that URL for checks and manual review.
- Run installation, development, type generation, and builds sequentially within a checkout. Stop its development server before building; run `npm run start -- --port <port>` only after a successful build. The UI runner allocates its own ports and supports concurrent suites in separate worktrees. Use the URL and ownership record it prints; keep one suite per checkout. For compiled-build reuse and port conflicts, follow the development guide.

### Check what else the change touches

Go through the whole list before opening the PR. Update what applies in the same PR and mention only those items in its description.

| Surface | Applies when the change |
| --- | --- |
| [Analytics](../development.md#events-for-controls) | Adds, moves, or removes a control or a step of the game |
| [Ads](../development.md#analytics-and-product-references) | Affects layout, navigation, or loading on a page with ads |
| Privacy page (`locales/*/trust.json`) | Alters what is stored, sent, or measured |
| Home instructions and FAQ (`locales/*/index.json`), [agent texts](../development.md#public-agent-discovery) | Makes what they say about the game inaccurate or incomplete |
| [Metadata, sitemap, and share image](../development.md#search-metadata) | Adds or renames a public page, or redraws something the image shows |
| [Printable kit](../development.md#printable-kit) | Alters cards, number meanings, or its texts |
| [Tutorial video](../tutorial.md) | Makes it show something that no longer exists. Report it; the owner decides when to record again |
| [Kitchen sink](../../kitchen-sink/) | Alters UI, as AGENTS.md defines |
| Spanish and English | Alters any text |
| Leftovers | Removes something: also remove the code, styles, assets, texts, tests, and docs that only it used |

## Commit and review

1. Update the local tracker, then stage only task-owned versioned changes. Keep `research/` ignored; never force-add it. Review `git diff --cached` and `git diff --cached --check`; exclude secrets, generated output, and browser state.
2. Commit coherent, verified chunks using `fix:`, `feat:`, `perf:`, or `docs:`. Let hooks run, investigate failures, inspect autofixes, and verify the resulting commit and worktree status.
3. Get the [independent review](#independent-review) against the fixed base and originating requirements, covering both repository standards and requested behavior. When using `/code-review`, supply the base SHA and canonical specification; commit first so its comparison against `HEAD` includes the implementation.
4. Correct justified in-scope findings, repeat affected checks, and record the reviewed HEAD. Keep optional suggestions separate. Renew affected reviews when code or base changes.

### Independent review

The reviewer is a new agent running Fable. Set the model explicitly when starting it, because agents otherwise inherit the author's. Give it the owner's original request, the base and HEAD, and the repository rules, without your conclusions. Ask it to look for defects, unrequested changes, missed surfaces from the list above, and tests that fail the [test criteria](../development.md#which-tests-to-keep).

Name the model that reviewed in the PR. If Fable is unavailable, tell the owner and leave the merge to them. Use Fable as well for second opinions and to judge between competing proposals.

## Publish

Push the task branch, open a PR against its verified base, and link it to the active thread when supported. Describe the problem, acceptance criteria, resulting behavior, validation, reviewer model, tests added and removed, and remaining gaps. Include a Preview link for user review. Local ticket paths are not available to remote reviewers; include the necessary non-sensitive specification and evidence summary in the PR.

Monitor GitHub and Vercel checks to a terminal result and read available review comments. Fix in-scope failures and repeat affected checks after pushing. Distinguish a ready deployment from tested functionality and report any acceptance gap.

## Multiple tickets

Use this section when the user selects the principal-PR workflow:

- Create `<type>/<work>/main` from verified `origin/main`, with a draft principal PR targeting `main`. Ticket branches use `<type>/<work>/<ticket>` and target the integration branch. A branch named `<type>/<work>` cannot coexist with branches beneath that prefix.
- Start each successive ticket from the accepted integration HEAD. Merge ticket PRs into that branch only under authorization for that workflow, after their criteria, reviews, and checks pass. Record the new base and verify the combined result.
- Keep the principal PR current with incorporated tickets, evidence, and gaps. It leaves draft when technical work is complete. Its merge to `main` remains a separate authorized action. This workflow is not a native stack.
- Apart from the Fable reviewer, models, delegation, budgets, and retry limits belong to the execution. Report missing required capabilities without silent substitutions. Preserve blocked work; continue independent tasks from valid bases.
- At phase changes, record ticket, dependencies, phase, worktree, branch, base/HEAD, PR, evidence, and next action. Keep private state unversioned. On resumption, reconcile with Git/GitHub, reuse work, and preserve consumed budgets.

## Merge, verify, and clean up when authorized

1. Fetch the target branch, check the PR's current base/HEAD, and resolve in-scope conflicts. Preserve concurrent work. Renew affected checks and reviews; absence of conflicts alone does not establish merge readiness. History rewriting requires its own authorization and protection against the expected remote SHA.
2. Merge only after applicable checks, reviews, and repository rules pass, and after [registering new GA4 parameters](../development.md#events-for-controls). When Production release is authorized, verify the deployment corresponds to the integrated revision and exercise the affected flow within the authorized data scope. Report deployment and functional results separately.
3. Update a clean local `main` with a fast-forward and verify it matches fetched `origin/main`. Preserve local changes or divergence and report anything preventing the update.
4. T3 removes the worktrees and branches it creates, so leave them in place without asking. When cleanup is requested, identify only this task's resources. Confirm integration using PR/merge evidence, including for squash merges, and ensure all changes are committed. Stop owned processes, preserve required evidence and local files, and remove worktrees with `git worktree remove <path>`. Delete only integrated or explicitly authorized task branches, local and remote. Never force removal to discard unfinished work.
5. Report revision, checks, environment, cleanup, and gaps. Retain work awaiting review or integration.
