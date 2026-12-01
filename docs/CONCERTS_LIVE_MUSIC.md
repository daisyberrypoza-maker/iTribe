# iTribe Concerts & Live Music

## Scope
Abuja/FCT-first discovery, nearby accessible venues, and major Nigeria-wide events worth travel. Genres: Afrobeats, Hip-Hop, R&B, Pop, Rock, Jazz, Gospel, Electronic and World Music.

The isolated page includes city and genre selection, upcoming/new-this-week/saved tabs, event cards, favourites, ticket/source links and sharing. Events are sourced from provider responses, not invented sample listings.

## Provider adapter (initial)
Ticketmaster Discovery API requires `TICKETMASTER_API_KEY` configured on backend. Provider coverage in Abuja/Nigeria must be checked; Ticketmaster may not include all local concerts. Add additional Nigerian event/organizer sources as independent adapters, with normalization and duplicate matching on artist/title + venue + date.

## API route module
`backend/src/routes/events.js` exports an Express router for:
`GET /concerts?city=Abuja&genre=All%20genres&period=upcoming`

Mount it in server.js at `/v1/events` after middleware. The route module is intentionally not mounted in this isolated change to avoid conflicts with concurrent navigation/server work.

## Integration required
- Add lazy page import and route in web App.jsx (protected route).
- Add Concerts discovery entry point that does not alter current bottom-tab order.
- Add equivalent native route/screen in React Native; reuse API and normalized DTO contract.
- Mount backend router.
- Add event favourites sync/account-based persistence if user wants cross-device saved events.
- Add weekly announcement collection/digest jobs and opt-in notification preference. This isolated slice does not yet implement background announcement monitoring or push scheduling.

## Environment
Set `TICKETMASTER_API_KEY` in backend runtime. No secrets committed.
