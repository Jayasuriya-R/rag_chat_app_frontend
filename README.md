# ViralLens PDF Chat UI (Next.js + TypeScript)

The frontend client for **ViralLens**, built with **Next.js and TypeScript**. It provides login/signup flows, strict PDF-only upload, active document scope selection, and grounded RAG chat with source citations.

---

## 1. How to Run It

### Local Development
```bash
cp .env.example .env.local     # set NEXT_PUBLIC_API_URL to your backend
npm install
npm run dev                    # http://localhost:3000
```
Make sure your backend includes `http://localhost:3000` in `CORS_ORIGIN`.

### Docker Build & Run
Because `NEXT_PUBLIC_API_URL` is inlined at build time, pass it as a build argument:
```bash
docker build --build-arg NEXT_PUBLIC_API_URL=[https://api.example.com](https://api.example.com) -t virallens-ui .
docker run -p 3000:3000 virallens-ui
```
Add your UI's public origin (e.g., `https://app.example.com`) to the backend's `CORS_ORIGIN`.

### Scripts
| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Start development server |
| `npm run build` / `npm start` | Build and run production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript type checking |

---

## 2. How It Works

1. **Cookie-Based Session Auth**: Authentication relies on an **`httpOnly` cookie** set by the backend rather than storing tokens in `localStorage` or reading them in JavaScript. Every request includes `credentials: 'include'` and an `X-Requested-With: fetch` header for CSRF protection, and session status is checked via `GET /api/v1/auth/me`. Expired sessions automatically redirect to the login page.
2. **Domain & CORS Alignment**: The backend's `CORS_ORIGIN` must match the UI's exact origin. For `COOKIE_SAMESITE=lax` (the default), the frontend and API should share a registrable domain (such as `app.example.com` and `api.example.com`). Across unrelated domains, `COOKIE_SAMESITE=none` over HTTPS is required, though a shared domain or reverse proxy is more reliable due to browser third-party cookie restrictions.
3. **Strict PDF Upload & RAG Chat**: File selection and uploads enforce strict `.pdf` / PDF validation before sending `multipart/form-data` to the backend. Users can scope questions to a selected document or search across active documents and view returned source citations.

---

## 3. Key Decisions & Trade-offs

* **`httpOnly` Cookies + `X-Requested-With: fetch` vs. `localStorage` Bearer Tokens**: Avoids exposing session tokens to XSS in browser storage, at the cost of requiring `credentials: 'include'`, `X-Requested-With: fetch`, and careful `CORS_ORIGIN` / domain planning.
* **Thin, Focused UI Structure**: Keeps auth pages, strict PDF upload, document scoping, and citation-aware chat straightforward without heavy client state layers, making backend API contracts easy to trace and maintain.

---

## 4. What I Chose Not to Build (and Why)

* **Rich Client Rich-Text / Markdown Editors or Complex Multi-Pane Dashboards**: Kept the interface focused on core auth, strict PDF upload, and Q&A so the workflow stays clean and fast to test.
* **Client-Side Token Decoding or Storage**: Delegated session verification to `GET /api/v1/auth/me` and `httpOnly` cookies so the frontend never manages raw JWTs.

---

## 5. Biggest Risks in This Frontend

1. **Cross-Site Cookie / SameSite Mismatches**: Deploying the UI and API on separate top-level domains without matching `COOKIE_SAMESITE` / HTTPS / `CORS_ORIGIN` settings can cause silent auth failures in browsers.
2. **Build-Time `NEXT_PUBLIC_API_URL` Baking**: Changing the backend URL requires rebuilding the Next.js bundle/image rather than only changing runtime environment variables.
3. **Large Upload & Ingestion Wait Times**: Uploading large PDFs can take noticeable time while the backend parses and embeds chunks, so clear loading/error states are essential to prevent duplicate submissions.

---

## 6. AI Setup & Reflection

* **Setup & Rules**: Built with AI coding assistance using explicit TypeScript types, strict PDF file checks, consistent API request wrappers (`credentials: 'include'` and `X-Requested-With: fetch`), and clean error handling.
* **Where the AI Was Wrong & How I Caught It**:
  * **The Bug**: Early UI scaffolding assumed `localStorage` JWT handling and omitted `postcss.config.mjs` in a generated bundle, causing unstyled output (`Sign Up` / inputs rendered without Tailwind CSS) until PostCSS v4 was configured properly.
  * **How I Caught It**: Opening the running app in the browser immediately showed unstyled elements, and aligning with the backend's cookie session flow highlighted why `localStorage` tokens shouldn't be used. Adding `postcss.config.mjs` and wiring `credentials: 'include'` + `X-Requested-With: fetch` + `GET /api/v1/auth/me` resolved both issues.
