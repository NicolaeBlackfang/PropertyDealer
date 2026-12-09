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
