# Discover: per-viewer exposure ledger (plan)

Status: plan only. No runtime code, no migration. Decisions on migrations and rollout belong to ChatGPT (release owner).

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

## Goal
1. Record each post shown in a Discover, Spotlight or Explore page to the viewer who was shown it.
2. Before serving a page, demote or skip posts the viewer was shown recently (repeat window), unless the page would be empty.
3. Give fresh posts (no exposures yet) a bounded boost so new creators get a first showing.
4. Keep the read path fast: no per-post database query on a page request.

## Proposed design
- **Write path:** when a page is served, push `{postId, shownAt}` for the returned items into a per-viewer Redis sorted set
  `feed:exposed:<userId>` (score = shownAt ms), trimmed to the last N entries (N = 500) and expired after 14 days.
  Write in one pipeline per page. Failures are logged and never fail the page.
- **Read path:** when building the ranked list, drop candidates in the exposed set whose shownAt is inside the repeat window
  (default 24 hours). If the result would be shorter than one page, keep the dropped items at the end instead of returning less.
- **Freshness boost:** candidates with zero exposures get the same boost the seed pool uses, capped so it cannot override blocks
  or mutes.
- **Feature flag:** `feed:exposure-ledger` (env-controlled, default off) so the change can ship dark and be enabled per
  environment after ChatGPT verifies it.

## Why Redis first, not MySQL
A MySQL ledger would need a migration and a high-write table. Redis sorted sets already hold per-viewer feed state, need no
migration, and expire on their own. A MySQL ledger is a later option only if analytics needs durable exposure history.
That choice is for ChatGPT to make.

## Files this would touch (when approved)
- `backend/src/services/feed.js`: write exposures in `getSpotlightPage` and filter the ranked list.
- `backend/src/services/ranking.js`: freshness boost helper, if kept separate.
- `backend/src/lib/` or `backend/src/services/`: a small `exposure.js` module with pure functions for the filter and the
  boost, so they can be unit tested without Redis.
- `backend/test/`: unit tests for the pure filter and boost (repeat window, fallback to a full page, zero-exposure boost,
  blocks and mutes still removed).

## Test plan
- Unit tests: repeat window filter, short-page fallback, freshness boost cap, flag off leaves output unchanged.
- Backend suite must stay green (`node --test --test-force-exit` in `backend`).
- Manual check after ChatGPT enables the flag on staging: the same viewer does not see the same top post on two refreshes
  inside the window.

## Open questions for ChatGPT
1. Is Redis memory acceptable for 500 entries per active viewer with a 14-day TTL?
2. Should Spotlight and Explore share one ledger or keep separate keys?
3. Is a MySQL exposure table wanted for analytics? If so it needs a migration, which is outside Claude's role.

## Out of scope
- Trending-sound affinity (separate item in `docs/blueprint-reference.md`).
- Any change to ranking weights.
