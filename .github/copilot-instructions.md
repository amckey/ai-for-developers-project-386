# Cal Clone project instructions

- Treat `api/main.tsp` as the source of truth for HTTP routes, payloads, and statuses.
- Treat `docs/domain.md` as the source of truth for domain invariants and time semantics.
- Change the TypeSpec contract before changing the Rails API or frontend and run `npm run check`.
- Use Ruby on Rails with PostgreSQL for the JSON API.
- Use React, TypeScript, Vite, and Mantine for the frontend; use Prism to mock the generated OpenAPI during frontend development.
- Keep frontend code in `frontend/` and the future Rails API in `backend/`.
- Generate `frontend/src/api/schema.d.ts` from OpenAPI with `npm run generate:api-types`; never edit or duplicate generated API models.
- Use relative `/api/v1` requests in the browser and the Vite proxy to switch between Prism and Rails.
- Keep one fixed owner and no authentication in the first version.
- Compute slots instead of persisting them; store timestamps in UTC and calculate calendar boundaries in the owner's time zone.
- Enforce non-overlapping bookings in PostgreSQL and recheck availability transactionally.
- Do not add background jobs, notifications, or external calendars without a requirement.
- Follow the team's tech radar when it is available.
