# Domain guidance

Before changing product language or behavior, read [CONTEXT.md](../../CONTEXT.md) and any applicable decisions in `docs/adr/`. This is a single-context project; an absent ADR directory needs no setup.

Use the glossary in proposals, tickets, tests, and new code. If a concept is missing, check existing terms before proposing an addition. Keep definitions separate from implementation details.

Identify any conflict with an approved decision and explain the new evidence before proposing a change. Create ADRs only for decisions that warrant a durable rationale.

Only the host is asked for the room code, never other players. A browser tab that entered it keeps access to that room through every later game, whether replayed or restarted; another device, or the same one after a reload, enters it again. The code remains a client-side UX gate, not server authorization.

Room setup is saved as it is edited and closes while a game is in progress; changing the room requires a restart. The host can also replay: the same players and options, without opening setup. Changes still being saved stay visible while unrelated remote fields refresh, and the browser asks before leaving the page. A rejected change is undone and reported, naming whoever could not be added even after leaving the form, and must preserve a retryable roster. Keep pending removals visible until their own write settles. Async setup completions may update only their originating room. Called-number changes use a transaction on the current game, and sound completion may clear only its own command. Clearing it leaves other devices' copies playing; each device discards a copy it has not heard for three seconds.
