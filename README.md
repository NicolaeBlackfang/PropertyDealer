# Property Dealer Website

Monorepo with two independent parts:

| Folder     | Owner            | Contents                                          |
|------------|------------------|---------------------------------------------------|
| `frontend/`| UI developer     | EJS views, Tailwind CSS, Alpine.js, static assets |
| `backend/` | Backend developer| Express server, database, admin panel, APIs       |

## Quick start (frontend)

```bash
npm install
npm run setup     # copies Alpine.js and builds Tailwind CSS
npm run css:watch # in one terminal while editing styles
```

## Handoff

Read `frontend/docs/BACKEND-HANDOFF.md` for the data contract, route list, and
where the backend must plug in. Every place that needs backend data is marked
with a `BACKEND:` comment in the code.
