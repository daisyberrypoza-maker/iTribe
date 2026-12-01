# Movie Series — implementation and rollout

The series feature reuses the existing `posts` table for video media and the existing creator account, gifts, and content-earnings systems. It adds no second media store or wallet.

## Included in this release branch

- MySQL models and additive migration 048 for creator series, seasons, episodes, series follows, and episode watch progress.
- Authenticated series discovery and detail APIs.
- Creator-only series creation, season creation, attaching an already-published owned video post, episode ordering metadata, and publish controls.
- Follow/unfollow, continue-watching, playback progress, and next-episode/next-season lookup.
- Web Movie Series discovery and episode viewing.
- Creator Studio Movie Series workspace.
- Episode progress is recorded at 15-second intervals and on completion; next eligible episode is loaded and autoplay is attempted.

## Database rollout

**Do not run this migration automatically in application startup or CI.** Back up the production MySQL database, inspect the deployed schema and migration history, then apply `backend/migrations/048-creator-movie-series.sql` once through the approved migration process. The script only creates five new tables with `CREATE TABLE IF NOT EXISTS`; it does not modify existing user, post, wallet, gift, earnings, or payout records.

Rollback is additive and non-destructive: stop using the series routes and, only after confirming there is no series data to retain, drop the five new tables in reverse dependency order. Do not run rollback automatically.

## Configuration and use

- Discover at `/series`.
- Creator workspace at `/creator/series`.
- Creator must have Creator Studio enabled and have accepted the Terms of Service.
- Episodes attach to existing public video posts owned by the creator; standalone post upload remains unchanged.
- Publish at least one episode before publishing a series.
- Public discovery excludes private series and blocked creators.

## Not included / remaining release gates

This is the first working series foundation, not the entire previously proposed creator-economy roadmap. React Native parity, a complete dedicated long-form player experience, queue preloading, series-aware ranking, ad decisioning/measurement, finalized ad-revenue attribution, and creator series analytics remain separate work. Do not represent those as shipped until implemented and tested.
