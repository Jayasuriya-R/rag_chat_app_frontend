# ViralLens PDF Chat UI (Next.js + TypeScript)

## Local development
```bash
cp .env.example .env.local     # set NEXT_PUBLIC_API_URL to your backend
npm install
npm run dev                    # http://localhost:3000
```
The backend must list this origin in its `CORS_ORIGIN` (e.g. `http://localhost:3000`).

## Scripts
| Command | Purpose |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |

## Docker
`NEXT_PUBLIC_API_URL` is inlined at build time, so pass it as a build argument:
```bash
docker build --build-arg NEXT_PUBLIC_API_URL=https://api.example.com -t virallens-ui .
docker run -p 3000:3000 virallens-ui
```
Remember to add the UI's public origin (e.g. `https://app.example.com`) to the backend's `CORS_ORIGIN`.

## Authentication
The session is an **httpOnly cookie** set by the backend. The token is never stored in `localStorage` and cannot be
read by JavaScript. Every request is sent with `credentials: 'include'` plus an `X-Requested-With: fetch` header (the
backend's CSRF protection requires it). Whether you are signed in is decided by calling `GET /api/v1/auth/me`.

Requirements:
- The backend's `CORS_ORIGIN` must contain this app's exact origin.
- The UI and the API should share a registrable domain (e.g. `app.example.com` + `api.example.com`) with the default
  `COOKIE_SAMESITE=lax`. If they are on unrelated domains, set `COOKIE_SAMESITE=none` on the backend (HTTPS required);
  note that some browsers block such third-party cookies, so a shared domain or a reverse proxy is more reliable.
- Expired sessions are detected automatically and redirect to the login page.
