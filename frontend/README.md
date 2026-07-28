# Cal Clone frontend

React + TypeScript + Vite + Mantine interface for the TypeSpec contract in the repository root.

Run commands from the repository root:

- `npm run dev:frontend`
- `npm run lint:frontend`
- `npm run test:frontend`
- `npm run build:frontend`

The API client uses relative `/api/v1` URLs. Vite proxies them to Prism by default; set `API_PROXY_TARGET=http://localhost:3000` to use Rails.

`src/api/schema.d.ts` is generated from OpenAPI. Do not edit it manually.
