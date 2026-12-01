# Discover: per-viewer exposure ledger (plan)

Status: plan only. No runtime code, no migration. Decisions below were given by the release owner on PR #320.

## Problem
Discover, Spotlight and Explore rank candidates per viewer and cache the ordered ids in Redis
(`feed:<surface>:ranked:<userId>`, see `backend/src/services/feed.js`, `getSpotlightPage`). The cache is the only memory of what a
viewer has already been shown. When it expires or is invalidated, the same high-ranked posts can come back to the same viewer
first. There is no record of exposures, so the ranker cannot avoid repeats or give fresh posts a fair first showing.

## What exists today
- Ranking inputs: viewer likes and topics (`discoverScores` in `services/ranking.js`), follow graph, blocks and mutes, creator
  follower counts, view and like counts, freshness, and a seed pool for cold-start posts (`SEED_POOL`, `SEED_EVERY`).
- Per-viewer state lives in Redis only: ranked id cache, personalization toggle, topic and preference pipelines.
- No persistent exposure or impression record. `StoryView` records story views, not feed exposures.

## Decisions (release owner, PR #320)
- **Storage:** Redis only. No MySQL table and no migration.
- **Separate ledgers:** one per surface. Discover, Spotlight and Explore each keep their own exposure set, so a post shown on one surface does not block it on another.
- **Caps:** 500 entries per viewer per surface and a 14-day TTL, subject to Redis memory checks before enabling.
- **Failure handling:** a Redis read or write failure must not interrupt the feed. On a read failure, serve the ranked order unfiltered. Writes are fire-and-forget with errors logged.
- **What is recorded:** only the posts actually returned on the page, not the full ranked list.
- **Safety order:** blocks, mutes and privacy restrictions always take priority. The ledger only reorders the list that those filters have already produced, so it can never bring back a removed post.
- **Feature flag:** `feed:exposure-ledger` stays off until staging verification and a separate release decision.

## Design
- **Write path:** after a page is built, push `{postId, shownAt}` for the returned items into `feed:exposed:<surface>:<userId>` (score = shownAt ms), trim to the last 500 entries, and set a 14-day expiry. Write errors are logged and never fail the page.
- **Read path:** before serving the ranked list, read the viewer's exposed set for that surface. Demote posts shown inside the 24-hour repeat window to the end. Nothing is dropped. On any read error, skip the demotion and serve the list as ranked.
- **Freshness boost:** posts the viewer has never been shown get a first showing, one per five slots, capped so it cannot override blocks or mutes. Applied after the safety filters.
- **Flag:** `feed:exposure-ledger`, default off. With the flag off, output is byte-for-byte what it is today.

## Files this would touch (when approved)
- `backend/src/services/exposure.js`: pure demotion and boost rules (already on #321).
- `backend/src/services/feed.js`: record returned posts and apply the demotion in `getSpotlightPage`, behind the flag.
- `backend/test/`: unit tests for the pure rules, plus a test that a Redis failure returns the unfiltered list.

## Test plan
- Unit tests: repeat window demotion, unseen boost without duplicates, blocks and mutes still removed, flag off leaves output unchanged.
- Failure test: Redis read and write errors return the ranked list and do not throw.
- Backend suite must stay green (`node --test --test-force-exit` in `backend`).
- Staging check before the flag is turned on: the same viewer does not see the same top post on two refreshes inside the window. Flag enablement is a separate release decision.

## Out of scope
- Trending-sound affinity (separate item in `docs/blueprint-reference.md`).
- Any change to ranking weights.
- Any MySQL exposure table or migration.
- Any production Redis change.
