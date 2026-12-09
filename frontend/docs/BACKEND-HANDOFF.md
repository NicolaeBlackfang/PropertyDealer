# Backend Handoff (Frontend → Backend)

## 1. Stack used by the frontend
- Templates: EJS (rendered by Express, `app.set('view engine', 'ejs')`)
- Styling: Tailwind CSS v3, compiled to `frontend/public/css/styles.css`
- Interactivity: Alpine.js (`frontend/public/js/vendor/alpine.min.js`)
- Static files: serve `frontend/public` at `/`
- Views folder: `frontend/views`

## 2. Pages and routes the backend must provide
| Method | Path                 | View                          | Notes                              |
|--------|----------------------|-------------------------------|------------------------------------|
| GET    | `/`                  | `pages/index.ejs`             | Featured properties                |
| GET    | `/properties`        | `pages/properties.ejs`        | Filters: type, location, min, max  |
| GET    | `/properties/:slug`  | `pages/property-detail.ejs`   | 404 if not found                   |
| GET    | `/about`             | `pages/about.ejs`             | Company info from settings         |
| GET    | `/services`          | `pages/services.ejs`          |                                    |
| GET    | `/contact`           | `pages/contact.ejs`           |                                    |
| POST   | `/contact`           | (JSON response)               | Save inquiry + send email          |
| GET    | `/sitemap.xml`       | (XML)                         | All public property + page URLs    |
| GET    | `/robots.txt`        | (text)                        |                                    |
| *      | `/${ADMIN_PATH}/*`   | Admin (backend builds)        | Secret path from `.env`            |
| *      | any other unknown    | `pages/404.ejs`               |                                    |

## 3. Data shape for one property
```json
{
  "id": 1,
  "slug": "modern-flat-gulshan",
  "title": "Modern 3 Bedroom Flat",
  "type": "apartment | plot | commercial | house",
  "purpose": "sale | rent",
  "price": 8500000,
  "currency": "BDT",
  "areaSqft": 1450,
  "bedrooms": 3,
  "bathrooms": 2,
  "location": "Gulshan, Dhaka",
  "status": "available | sold | rented",
  "featured": true,
  "images": ["https://.../1.jpg"],
  "description": "Text"
}
```

## 4. Site settings the views read (`res.locals.settings`)
`siteName, phone, whatsappNumber, email, address, logoUrl, googleMapsEmbedUrl, aboutText, services[]`

Every view reads these from `settings`, so the admin can change them without touching the templates.

## 5. Contact form contract
- Request: `POST /contact`, JSON `{ name, phone, email, message, propertySlug }`
- Success: `200 { "ok": true }`
- Validation error: `422 { "ok": false, "errors": { "field": "message" } }`

## 6. Where the backend connects
Search the frontend for the marker `BACKEND:`. Each marker says what data is needed and which file to change. Until the backend is ready, the frontend uses `frontend/src/mock/properties.json`.

## 7. Rules for both developers
- Frontend does not hold secrets. All secrets live in backend `.env`.
- Don't rename view variables without updating this file.
- Don't add inline styles. Use Tailwind classes or `input.css` components.
## 8. Admin frontend contract

The admin templates are in `frontend/views/admin/`. The backend mounts them behind `/${ADMIN_PATH}` and must add login, sessions, CSRF, and file handling. The templates contain no secrets and no auth logic.

### Locals every admin page needs
| Variable | Purpose |
|---|---|
| `adminBase` | `"/" + ADMIN_PATH`. All admin links and form actions use it. |
| `currentPath` | Highlights the active nav item. |
| `csrfToken` | Put in every form as `_csrf`. Required on all POST routes. |
| `flash` (optional) | `{ type: "success" \| "error", text }` shown at the top. |
| `showNav` | Set `false` on the login page only. |

### Routes
| Method | Path | Template | Notes |
|---|---|---|---|
| GET | `${base}/login` | `login.ejs` | Pass `lastEmail` (optional) |
| POST | `${base}/login` | none | Fields: `email`, `password`. On failure, re-render with generic `loginError`. Rate-limit this route |
| POST | `${base}/logout` | none | Destroy session, redirect to login |
| GET | `${base}/listings` | `listings/index.ejs` | `properties[]` |
| GET | `${base}/listings/new` | `listings/form.ejs` | No `property`. `formAction = base + "/listings"` |
| POST | `${base}/listings` | none | Create. On validation error, re-render form with `errors` |
| GET | `${base}/listings/:id/edit` | `listings/form.ejs` | Pass `property`, `formAction = base + "/listings/" + id + "/update"` |
| POST | `${base}/listings/:id/update` | none | Update. The form posts as multipart |
| POST | `${base}/listings/:id/delete` | none | Delete listing, images, and Cloudinary files |
| GET | `${base}/inquiries` | `inquiries/index.ejs` | `inquiries[]` |
| POST | `${base}/inquiries/:id/status` | none | Field: `status` (`new`, `contacted`, `closed`) |
| GET | `${base}/settings` | `settings.ejs` | `settings` (same object as the public site) |
| POST | `${base}/settings` | none | Fields: the names in `settings.ejs`. Services use `services[i][title]` and `services[i][description]` |

### Listing form fields
`title, type, purpose, price, location, areaSqft, bedrooms, bathrooms, description, mapEmbedUrl, status, featured` (checkbox, sent as `"1"` when checked).

Photos:
- `imageOrder`: comma-separated image ids in display order. Save this order, and the first id is the cover.
- `removeImages`: comma-separated ids to delete.
- `alt[<id>]`: alt text per existing image. Empty means use the property title.
- `newImages`: new files (multiple). Process them after removals, and append them after the existing images.

### Error handling
- Field errors go in `errors` keyed by field name (for example `errors.title`). Use the same keys as the form field names.
- Login errors must be generic. Never say whether the email or the password was wrong.
- Show `flash` for success messages, such as "Listing saved".

### Client-side behaviors (admin.js)
- `data-confirm` on a form asks for confirmation before submit (used for delete).
- `data-autosubmit` on a select submits the form on change (used for inquiry status).
- Photo reordering and service rows are Alpine components, so they work without extra backend code.

### Checking the templates
The preview does not serve admin routes. To check that the templates compile, run this from the project root:

node -e "const ejs=require('ejs'),fs=require('fs'),cp=require('child_process');for(const f of cp.execSync('find frontend/views/admin -name \"*.ejs\"').toString().trim().split('\n')){ejs.compile(fs.readFileSync(f,'utf8'),{filename:f});console.log('OK',f)}"

The backend developer should render each page with sample data to check the layout.