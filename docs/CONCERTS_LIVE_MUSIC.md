# Concerts & Live Music

The authenticated web route is `/concerts`; the React Native screen is reachable from Discover.

## Provider configuration

Set `TICKETMASTER_API_KEY` on the iTribe Railway backend service. The key must remain server-side and must not be added to Vite or mobile public environment variables. Without it, `GET /v1/events/concerts` returns HTTP 503; the client displays the provider configuration error and never fabricates listings.

The provider currently is Ticketmaster Discovery API. Listings are filtered to music events and queried for:
- Abuja
- Nearby: Abuja, Suleja, Keffi, Lafia, Minna, Kaduna and Jos
- Nigeria: nearby locations plus Lagos, Port Harcourt, Ibadan, Enugu, Kano and Benin City

The API supports genre and upcoming / next-seven-days filters. Results are deduplicated, ordered by event date and cached for ten minutes. Partial city-provider failures are identified in the response.

## Saved events

Saved events are local to each web browser or native device. Cross-device saved-event sync is not implemented.

## Remaining provider/notification work

Additional event providers and weekly announcement digests with user-opt-in push notifications are not enabled yet. Push delivery also requires the existing VAPID configuration and a user push subscription. No event or notification is generated when the upstream provider or required credentials are unavailable.
