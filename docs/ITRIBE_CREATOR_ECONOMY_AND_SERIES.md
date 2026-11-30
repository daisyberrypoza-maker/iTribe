# iTribe Creator Economy and Episodic Video — Development Plan

Issue: #278

## Product definition

iTribe is a social platform and creator-led entertainment service. It combines social networking, vertical short videos, episodic movie series, audience gifts, and transparent creator monetization. It is not a separate app or a replacement for existing social features.

The core differentiator is that a creator can publish a professionally produced movie as an ordered series of episodes, build an audience around it, and earn through eligible advertising revenue and gifts.

## Current codebase capabilities

Audited on the current `main` branch:

- Short-video feed pages and recommendation feedback already exist.
- The feed already records watch/completion/skip/rewatch signals in `backend/src/routes/feed.js`.
- Gifts and gift transactions already exist; the web video card has a gift flow.
- Creator Studio, eligibility, payouts, and creator dashboard already exist in `backend/src/routes/creator.js` and `frontend/src/pages/CreatorStudio.jsx`.
- `content_earnings` already supports gift, ad_share, promotion and premium earning sources (migration 021).
- Ad interleaving already exists in `backend/src/lib/adSlots.js`; it currently inserts ads after a configured number of organic feed items.
- Web upload and native upload already exist. These must remain backward compatible for standalone posts.

Do not create duplicate wallets, gifts, creator profiles, post tables, or a second monetization ledger.

## Viewer product

### Short-video queue

1. Start a vertical video from Discover/Following or a series page.
2. Track real playback progress and completion, not merely whether the player mounted.
3. At the end, request the next eligible item and preload it before the current clip ends.
4. Autoplay only when the viewer is in the foreground, the player is visible, no blocking overlay is open, and the viewer has not disabled autoplay.
5. Respect mute, data saver, network failures, deleted/private content, blocks, age/content restrictions and user controls.
6. Avoid duplicate items in the active queue. Provide retry and a clear end-of-queue state.

### Series and seasons

- Series detail: artwork, title, synopsis, creator, genre, seasons, episode count, total duration, follow/save action and Continue Watching.
- Season list with explicitly ordered episodes, episode title, thumbnail, runtime, publication status and watched progress.
- Episode completion offers the next published episode in that season. At the end of a season, offer the next season; at the end of a series, return to recommendations.
- Resume from saved progress with a safe seek threshold; do not mark an episode complete from a brief accidental play.
- Private, draft, scheduled, removed and blocked content must never leak into public series or next-up results.

## Creator publishing

Creator Studio gains a Series workspace:

- Create/edit/archive a series with title, synopsis, cover, genre and visibility.
- Create seasons and manage episode ordering.
- Upload a new episode or attach an existing eligible video post.
- Episode metadata: season, episode number, title, description, thumbnail, release time and publication state.
- Draft, scheduled, unlisted and public publishing states.
- Enforce series ownership, creator permissions, unique episode number per season and valid post ownership.
- Reordering is transactional and cannot leave duplicate order positions.
- Existing standalone post, story, carousel, remix and upload flows remain unchanged.

## Recommendation and playback ranking

Build on existing first-party signals in `backend/src/routes/feed.js` and feed ranking services. Signals may include completion percentage, watch time, skip, rewatch, save, like, share, follow, explicit not-interested, series follows and episode progression.

Ranking should balance:
- followed creators and followed series;
- viewer-selected interests and observed preferences;
- completion and satisfaction signals, not raw autoplay starts alone;
- freshness and content quality;
- creator and topic diversity;
- repetition/fatigue controls;
- safety, visibility, block and moderation filters.

Do not claim to clone TikTok, Instagram, Facebook or YouTube's proprietary algorithm. Do not optimize solely for watch time; include negative feedback and viewer controls.

## Advertising and revenue

Reuse the existing advertiser/ad-slot and creator earnings infrastructure. Adapt ad selection to playback completion boundaries rather than blindly inserting ads into a scene.

- Eligible ad opportunities can occur between completed shorts or episodes.
- Frequency caps, cooldowns, ad suitability, sponsorship disclosure, campaign budget, geography and viewer controls apply.
- Never interrupt a movie scene solely to hit a fixed ad count.
- Log eligible impressions, quartiles/completions and clicks with idempotency keys and fraud/invalid-traffic checks.
- Distinguish estimated earnings from finalized/approved earnings.
- Attribute net eligible ad revenue to the correct creator/content through auditable `content_earnings` ledger entries.
- Gifts remain a separate revenue stream.
- Do not pay on raw view counts; define eligible-view and invalid-traffic rules before revenue is credited.

Creator Studio should report eligible views, watch time, completion rate, series/episode performance, ad impressions, estimated and finalized ad revenue, gifts, holds, adjustments, payout eligibility and payout history.

## Data model direction (MySQL)

Use additive migrations and existing UUID conventions. Proposed logical entities:

- `creator_series`: owner, title, synopsis, cover, genre, visibility/status, timestamps.
- `creator_series_seasons`: series, season number, title, ordering/status.
- `creator_series_episodes`: season, post, episode number, display order, title, synopsis, release/publication state; unique season+episode and season+order constraints.
- `series_follows`: viewer/series relation.
- `episode_watch_progress`: viewer/post, position, duration, completion state and timestamps; unique viewer+post.
- `video_ad_events` (or a compatible extension to existing ad reporting): event ID, campaign/creative, viewer/content/creator attribution, event type, validity/fraud state and timestamp.
- Reuse `content_earnings` for final accounting; add source/reference constraints only after auditing current ledger and payout code.

Before writing migrations, inspect all current table definitions and deployed migration history. Do not assume migrations 001–018 or 021–047 are applied just because files exist. Migration scripts must be safe for the actual MySQL schema, with preflight checks for existing columns/indexes, backup guidance and a documented rollback strategy. Never auto-run a production migration from CI.

## API direction

Authenticated, ownership-checked endpoints for:
- create/update/archive series;
- create/update seasons and reorder;
- attach/detach/reorder/publish episodes;
- public series detail and season episode list;
- follow/unfollow series;
- continue watching and viewer progress;
- next eligible episode / next queue item;
- playback progress and completion events;
- creator series/episode analytics.

All writes must validate terms acceptance, media/post ownership, creator permission, visibility, block relationships and valid state transitions. Progress and ad events must be idempotent and rate limited.

## Rollout phases

### Phase 1 — Data and API foundation
- Audit deployed MySQL schema and migration runner.
- Add series/season/episode and watch-progress schema.
- Add validated CRUD, public detail, follow, progress and next-episode APIs.
- Add unit/integration tests and API documentation.

### Phase 2 — Creator Studio
- Add Series workspace to web and React Native Creator Studio.
- Add upload-to-series/episode metadata and episode ordering.
- Preserve existing upload routes and standalone publishing.

### Phase 3 — Viewer experience
- Add series detail/season/episode screens on web and React Native.
- Add Continue Watching, next episode, queue preload and reliable completion.
- Add autoplay settings, data saver and overlay/background pause behavior.

### Phase 4 — Recommendations and advertising
- Add series-aware ranking and queue assembly.
- Add completion-boundary ad decisioning, frequency caps and valid event measurement.
- Add auditable creator revenue attribution using existing earnings infrastructure.

### Phase 5 — Creator analytics and release
- Add series analytics and finalized/estimated earnings breakdown.
- Test fraud, privacy, rights reporting, moderation and payout controls.
- Feature-flag rollout; run frontend/backend builds, Android/iOS CI and physical-device QA.

## Release gates

- No breaking changes to existing users, posts, follows, feed, gifts, wallets or payouts.
- No production DB migration until schema preflight, backup and explicit migration verification.
- No estimated ad revenue posted as spendable balance.
- No merge/deployment claim without actual CI and production deployment confirmation.
- Web and Pure React Native 0.75.4 parity; do not introduce Expo.
- Test network interruption, app backgrounding, overlay pause, media deletion, blocked creators, queue duplication, end-of-video race conditions, duplicate ad events and duplicate earnings.
