# Bakkal

Bakkal is an online neighborhood market. Customers browse products, fill a cart,
apply coupons and place orders that are paid at the door; they can then follow each
order from "received" to "delivered". The store owner uses a management panel to
maintain products and categories (with barcode lookup through Open Food Facts),
manage coupons, move orders through their statuses and read sales statistics.

CMP309 Web Programming final project.

| Member | Student ID | Area |
|---|---|---|
| Abdullah Yayla | 230408052 | Back-end and database |
| Abdurrahman Gözen | 230408029 | Customer shop |
| Salim Şeker | 230408006 | UI kit and admin panel |

## Tech stack

- **Client:** React 19, Vite, React Router, Zustand, Recharts, plain CSS
- **Server:** Node.js 24, Express 5, SQLite (better-sqlite3), JWT in an httpOnly cookie, zod
- **Tests:** Vitest, Supertest, React Testing Library
- **Lint:** oxlint

## Getting started

Requires Node.js 24 or newer.

```bash
npm install                              # installs the root, server and client packages
cp server/.env.example server/.env       # then set JWT_SECRET in server/.env
npm run seed                             # creates the SQLite database with demo data
npm run dev                              # client on http://localhost:5173, API on :3000
```

The Vite dev server forwards `/api` requests to the Express server.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Starts the server and the client together |
| `npm run seed` | Recreates `server/data/bakkal.db` with demo data |
| `npm test` | Runs the server and client tests |
| `npm run lint` | Lints the server and client code |
| `npm run build` | Builds the client for production |
| `npm start` | Builds the client, then serves the site and the API in production mode on http://localhost:3000 |
| `npm run coverage --prefix server` | Runs the server tests with a coverage report |

## Environment variables

The server reads `server/.env` (copy it from `server/.env.example`; it is never committed).

| Variable | Default | Meaning |
|---|---|---|
| `JWT_SECRET` | none, **required** | Signs the login cookie. Use a long random string: `node -e "console.log(crypto.randomBytes(48).toString('hex'))"` |
| `PORT` | `3000` | Port of the server |
| `NODE_ENV` | `development` | `npm start` always runs as `production` (see `server/.env.production`): the built client is served and the cookie is `Secure` |
| `DB_FILE` | `data/bakkal.db` | SQLite file, relative to `server/` |
| `CLIENT_ORIGIN` | `http://localhost:5173` | The only other origin allowed to call the API from a browser |

The server refuses to start without `JWT_SECRET`, and in production also with the placeholder value.

## Demo data

`npm run seed` **deletes the database** and fills it again.

| Account | Email | Password |
|---|---|---|
| Store admin | `admin@bakkal.test` | `Admin1234` |
| Customer | `ayse@bakkal.test` | `Customer1234` |
| Customer | `mehmet@bakkal.test` | `Customer1234` |

These are demo values only. The seed also creates 8 categories, 62 products (2 of them hidden),
40 orders over the last 14 days in every status (numbered from 1001) and three coupons:

| Coupon | Discount | Minimum subtotal |
|---|---|---|
| `WELCOME10` | 10 % | ₺150 |
| `SAVE50` | ₺50 | ₺400 |
| `OLD5` | 5 % (already expired, to show the error) | none |

## Shop rules

- The minimum order is ₺150.
- Delivery costs ₺29.90 and is free from ₺400 (both checked on the subtotal, before any coupon).
- Payment is at the door, in cash or by card.
- Stock goes down when an order is placed, comes back when it is cancelled, and never goes below 0.
- An order moves `received → preparing → on_the_way → delivered`. The customer can cancel while it is
  `received`, the admin while it is `received` or `preparing`.

## API overview

All paths start with `/api` and speak JSON. Money is always an integer number of kuruş
(₺1 = 100). Logging in sets an httpOnly cookie that lasts 7 days.

- Success: `{ "data": ... }`, lists add `"meta": { page, limit, total, totalPages }`
- Error: `{ "error": { "code", "message", "details" } }`, for example `VALIDATION_ERROR` (400),
  `UNAUTHORIZED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `OUT_OF_STOCK` (409),
  `PAYLOAD_TOO_LARGE` (413) and `RATE_LIMITED` (429)

### Public

| Method and path | What it does |
|---|---|
| `GET /api/health` | Server check |
| `POST /api/auth/register` | Creates a customer account and logs in |
| `POST /api/auth/login` | Logs in (register and login share a limit of 10 tries per 15 minutes) |
| `GET /api/categories` | Categories with their product count |
| `GET /api/products` | Products; `category`, `q`, `sort`, `onSale`, `inStock`, `minPrice`, `maxPrice`, `page`, `limit` |
| `GET /api/products/:id` | One product with up to 4 related ones |
| `POST /api/cart/validate` | Checks a cart against current prices and stock |

### Any logged-in user

| Method and path | What it does |
|---|---|
| `POST /api/auth/logout` | Logs out |
| `GET /api/auth/me` | The logged-in user |
| `PATCH /api/auth/me` | Changes name and phone |
| `PUT /api/auth/me/password` | Changes the password |

### Customer

| Method and path | What it does |
|---|---|
| `GET /api/addresses` | Own addresses, default first |
| `POST /api/addresses` | Adds an address (at most 5) |
| `PUT /api/addresses/:id` | Changes an address |
| `DELETE /api/addresses/:id` | Deletes an address |
| `GET /api/favorites` | Favorite products |
| `PUT /api/favorites/:productId` | Adds a favorite |
| `DELETE /api/favorites/:productId` | Removes a favorite |
| `POST /api/coupons/validate` | Discount of a coupon for a subtotal |
| `POST /api/orders` | Places an order; prices and totals are calculated by the server |
| `GET /api/orders` | Own orders; `status=active` or `past`, `page`, `limit` |
| `GET /api/orders/:id` | One order with its status history |
| `POST /api/orders/:id/cancel` | Cancels a `received` order and returns the stock |

### Admin

| Method and path | What it does |
|---|---|
| `GET /api/admin/stats/summary` | Today's revenue and orders, waiting orders, low-stock products |
| `GET /api/admin/stats/revenue` | Revenue per day (Turkey time), `days` 1–30 |
| `GET /api/admin/stats/top-products` | Best sellers, `days` and `limit` |
| `GET /api/admin/products` | All products; `q`, `category`, `stock`, `active`, `page`, `limit` |
| `GET /api/admin/products/:id` | One product, hidden ones included |
| `POST /api/admin/products` | Creates a product |
| `PUT /api/admin/products/:id` | Replaces a product |
| `PATCH /api/admin/products/:id` | Quick change of stock or visibility |
| `DELETE /api/admin/products/:id` | Deletes a product that was never ordered |
| `GET /api/admin/barcode/:code` | Looks a barcode up on Open Food Facts |
| `POST /api/admin/categories` | Creates a category |
| `PUT /api/admin/categories/:id` | Renames a category |
| `DELETE /api/admin/categories/:id` | Deletes an empty category |
| `GET /api/admin/orders` | All orders with a count per status; `status`, `q` (order number), `page`, `limit` |
| `GET /api/admin/orders/:id` | One order with the customer and who changed each status |
| `PATCH /api/admin/orders/:id/status` | Moves an order to its next status or cancels it |
| `GET /api/admin/coupons` | All coupons |
| `POST /api/admin/coupons` | Creates a coupon |
| `PUT /api/admin/coupons/:id` | Changes or deactivates a coupon |

## Security

Passwords are hashed with bcrypt (cost 12). The login token is an httpOnly, SameSite=Lax cookie,
so page scripts cannot read it. Every request body, query and parameter is validated, SQL only uses
bound parameters, admin and customer routes are separated by role, other users' data answers
404, and helmet adds the security headers. These rules are covered by the server tests.

## Project structure

```
server/   Express API (routes, middleware, services, repositories, database)
client/   React application (shop pages and admin panel)
```
