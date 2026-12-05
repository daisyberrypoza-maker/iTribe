# Concerts & Live Music

## Web entry point

Open `/concerts` from the music-note shortcut in Discover. The page is protected by the normal authenticated app route.

## Backend API

`GET /v1/events/concerts?city=Abuja&genre=All%20genres&period=upcoming`

Supported cities: Abuja, Lagos, Port Harcourt, Kano, Ibadan, Enugu, Jos and Benin City.

Supported genres: All genres, Afrobeats, Hip-Hop, R&B, Pop, Rock, Jazz, Gospel, Electronic and World Music.

Supported periods:
- `upcoming`: future listings returned in date order.
- `new`: events taking place within the next seven days (labelled "Next 7 days" in the UI).

The API requires authentication and validates all filter values. It uses Ticketmaster Discovery API and caches successful results in process memory for ten minutes. Provider requests time out after ten seconds.

## Required configuration

Set `TICKETMASTER_API_KEY` on the iTribe backend service. Do not place this key in frontend environment variables or commit it to Git. If it is absent, the endpoint returns HTTP 503 and does not fabricate event listings.

## Saved events

Saved cards currently persist in browser localStorage on the device where they were saved. Cross-device synchronization is not yet implemented.

## Outstanding work

- Add and verify additional event sources that have legitimate Nigeria event coverage and supported API access.
- Implement scheduled weekly announcement collection and user-opt-in push notifications.
- Move saved events to authenticated server-side storage with an additive migration.
- Build the matching native iOS, Android and tablet screens.
- Verify provider coverage and the full feature with a successful preview build before merging.
