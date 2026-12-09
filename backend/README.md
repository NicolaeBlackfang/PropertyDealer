# Backend

Express backend that renders the frontend EJS views and serves the public site.

## What it does now
- Serves static assets from `frontend/public`
- Renders EJS views from `frontend/views`
- Implements the public routes from `frontend/docs/BACKEND-HANDOFF.md`
- Loads site settings from `backend/src/data/settings.json` (with env overrides)
- Loads properties from `backend/src/data/properties.json`
- Accepts `POST /contact` inquiries, validates them, and stores them in `backend/src/data/inquiries.json`
- Serves `/sitemap.xml` and `/robots.txt`

## Run
From the repo root:

```bash
npm install
npm run server
```

The server reads `.env` from the repo root.

## Data / next steps
- Replace JSON files with a real database (use `DATABASE_URL`).
- Add admin panel routes under `/${ADMIN_PATH}` for managing properties/settings/inquiries.
- Wire email delivery for inquiries using `SMTP_*` env vars.
- Add auth/session handling using `SESSION_SECRET`.
- Add image upload/storage (e.g. Cloudinary via `CLOUDINARY_URL`).

## API contract (contact)
- Request: `POST /contact` JSON `{ name, phone, email?, message, propertySlug? }`
- Success: `200 { "ok": true }`
- Validation error: `422 { "ok": false, "errors": { ... } }`
