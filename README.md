# Bakkal

Bakkal is an online neighborhood market. Customers browse products, fill a cart,
apply coupons and place orders that are paid at the door; they can then follow each
order from "received" to "delivered". The store owner uses a management panel to
maintain products and categories (with barcode lookup through Open Food Facts),
manage coupons, move orders through their statuses and read sales statistics.

CMP309 Web Programming final project.

**GitHub repository:** https://github.com/salimseker/Bakkal-Final-Project

It is one React application with two parts, served by one Express API:

- **The shop** (`/`) for guests and customers: catalog, search, cart, checkout, order tracking, favorites and addresses.
- **The admin panel** (`/admin`) for the store owner: dashboard, products, low stock, categories, orders and coupons.

All prices are calculated on the server, stock is checked in the same database transaction that saves
the order, and the pages are built to work with the keyboard and screen readers.

## Team

| Member | Student ID | Area |
|---|---|---|
| Abdullah Yayla | 230408052 | Back-end and database |
| Abdurrahman Gözen | 230408029 | Customer shop |
| Salim Şeker | 230408006 | UI kit and admin panel |

Who built what:

- **Abdullah Yayla:** the database schema and seed data, authentication (bcrypt, JWT cookie, roles, rate limit),
  every API endpoint with zod validation, the order transaction (prices, coupon, stock), the order life cycle,
  sales statistics, the Open Food Facts barcode lookup, security hardening and the server tests.
- **Abdurrahman Gözen:** the shop: layout and navigation, login and register, home page, product list with
  filters in the URL, search, product detail, the cart store and cart page, checkout, order tracking,
  cancel and order again, favorites, the account page and addresses, with their tests.
- **Salim Şeker:** the repository set-up, the design tokens and the shared UI kit (buttons, form fields,
  modal, toasts, pagination, badges, loading, empty and error states), the whole admin panel and its
  dashboard charts, and the accessibility and responsive pass over the whole application.

Each member worked on their own branch and merged into `main` through pull requests.

## Tech stack

- **Client:** React 19, Vite, React Router, Zustand, Recharts, plain CSS
- **Server:** Node.js 24, Express 5, SQLite (better-sqlite3), JWT in an httpOnly cookie, zod
- **Tests:** Vitest, Supertest, React Testing Library
- **Lint:** oxlint

## Getting started

Requires Node.js 24 or newer (check with `node --version`). Get the code from GitHub, or unzip the
submitted archive and open a terminal in its folder:

```bash
git clone https://github.com/salimseker/Bakkal-Final-Project.git
cd Bakkal-Final-Project
```

Then run these commands in the project folder:

```bash
npm install                              # installs the root, server and client packages
cp server/.env.example server/.env       # creates the settings file
npm run seed                             # creates the SQLite database with demo data
npm run dev                              # client on http://localhost:5173, API on :3000
```

In the Windows Command Prompt use `copy server\.env.example server\.env` for the second step.
The copied settings work as they are for `npm run dev`. Ports 3000 and 5173 must be free.

The Vite dev server forwards `/api` requests to the Express server.

Then open http://localhost:5173 and log in with one of the demo accounts below. The admin
account lands on the admin panel at http://localhost:5173/admin; customers land on the shop.

To try the production build instead, set a real `JWT_SECRET` in `server/.env` (see
[Environment variables](#environment-variables)), run `npm start` and open http://localhost:3000.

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

Product pictures are linked, not stored: photos from Open Food Facts, Open Beauty Facts and Open
Products Facts (CC BY-SA) and from Wikimedia Commons, so they need an internet connection.

## Shop rules

- The minimum order is ₺150.
- Delivery costs ₺29.90 and is free from ₺400 (both checked on the subtotal, before any coupon).
- Payment is at the door, in cash or by card.
- Stock goes down when an order is placed, comes back when it is cancelled, and never goes below 0.
- An order moves `received → preparing → on_the_way → delivered`. The customer can cancel while it is
  `received`, the admin while it is `received` or `preparing`.

## Customer shop

Guests can browse, search and fill a cart. Checkout, favorites, orders and the account page need a
customer account; after logging in, the customer returns to the page they came from.

![Home page with the category tiles and the products on sale](screenshots/shop-home.png)

- **Home:** category tiles, an "On sale" row and a "New products" row.
- **Product list:** filter by category, sale, stock and price range, sort by date, price or name, 12 per
  page. The filters are kept in the URL, so a filtered list can be shared and the Back button works. The
  search box in the top bar is on every page and searches 300 ms after the last key.
- **Product detail:** picture, brand, unit, price and discount, stock status, quantity, favorite button
  and up to 4 related products.
- **Cart:** saved in the browser, so it also works for guests and survives a reload. The cart page checks
  every product with the server and explains each change, such as a new price or less stock. The summary
  shows the subtotal, coupon, delivery fee and total, and what is missing for the minimum order.
- **Checkout:** a saved or a new address, cash or card at the door, and a note of up to 250 characters. Only
  product ids and quantities are sent, never prices. If a product runs out in the meantime, the customer
  goes back to the cart, which lists what is missing.
- **Orders:** active and past orders, and a tracking page with a timeline that refreshes every 30 seconds
  until the order is delivered or cancelled. An order can be cancelled while it is `received`. **Order
  again** puts the products back in the cart at today's prices and names the ones that cannot be bought.
- **Favorites and account:** a heart on every product, profile and password forms, and up to 5 addresses
  with one default.

| | |
|---|---|
| ![Product list with category, stock and price filters](screenshots/shop-products.png) | ![Cart with a coupon applied and the order summary](screenshots/shop-cart.png) |
| ![Checkout with the delivery address and payment method](screenshots/shop-checkout.png) | ![Order tracking page with the status timeline](screenshots/shop-order-tracking.png) |

<img src="screenshots/shop-mobile.png" alt="The product list on a phone, with two products per row" width="300">

## Admin panel

Only the admin account can open `/admin`. A customer who tries gets a "no access" page and a guest is
sent to the login page. On wide screens the menu is a sidebar; on phones and tablets it becomes a
menu button at the top.

![Admin dashboard with stat cards, the revenue chart and the best sellers](screenshots/admin-dashboard.png)

- **Dashboard:** four cards (today's revenue, today's orders, waiting orders, low-stock products), a
  revenue line chart for the last 7 days, the 5 best sellers of the week and the 5 latest orders.
  Cancelled orders are not counted. Each chart also has a text version for screen readers.
- **Products:** search by name or brand, filter by category, stock (low, out) and visibility, 20 per page.
  Low and empty stock is highlighted with text, not only color. Stock can be changed and a product
  hidden or shown straight from the list.
- **Product form:** create and edit with validation (required fields, the discount must be lower than
  the price, a barcode can only be used once). Typing a barcode and pressing **Look up** fills the name,
  brand and image from Open Food Facts; if the lookup fails the form still works by hand. A product
  that was never ordered can be deleted; one that was ordered can only be hidden, so old orders keep it.
- **Low stock:** every product at or below its limit, lowest first, with quick restock.
- **Categories:** create, rename, and delete a category that has no products.
- **Orders:** status tabs with a count each, search by order number, and the order detail with the
  customer, address, products and the full status history. One button moves the order to its next
  status; cancelling asks for confirmation and returns the stock. The sidebar badge shows the waiting
  orders and refreshes every minute.
- **Coupons:** create, edit and deactivate percent or fixed-amount coupons with a minimum subtotal and an
  expiry date.

| | |
|---|---|
| ![Product list with stock filters and quick restock](screenshots/admin-products.png) | ![Product edit form with the barcode lookup at the top](screenshots/admin-product-form.png) |
| ![Order detail with the next status button and the status history](screenshots/admin-order-detail.png) | ![Coupon list](screenshots/admin-coupons.png) |

<img src="screenshots/admin-mobile.png" alt="The admin dashboard on a phone, with the menu button at the top" width="300">

### Design system and accessibility

Both parts share one look, built with plain CSS:

- `client/src/styles/tokens.css` holds every color, spacing step, font size, radius and shadow as a CSS
  custom property. Components use only these variables, so the whole application changes from one file.
- `client/src/components/ui/` is the shared kit used by the shop and the admin panel: `Button`, `Field`,
  `Modal` and `ConfirmDialog`, toasts, `Pagination`, `Card`, `Badge`, `OrderStatusBadge`, `Spinner`,
  `Skeleton`, `EmptyState` and `ErrorMessage` with a Retry button.
- Every data page has a loading, an empty and an error state.
- Every input has a label, errors are linked to their field, dialogs keep the focus inside and give it
  back when they close, menus close with Escape, and the focus ring is always visible.
- Each page sets its own browser tab title, and moving to another page is announced to screen readers.
- Text meets the WCAG AA contrast ratio, and statuses always have a word next to their color.
- Pages are checked from 360 px phones to wide desktops, without sideways scrolling.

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
server/                Express API
  src/routes/          one router per area; admin routes under routes/admin/
  src/services/        business rules (pricing, orders, coupons, statistics, barcode lookup)
  src/repositories/    SQL with bound parameters, snake_case rows mapped to camelCase
  src/validation/      zod schemas for every body, query and parameter
  src/db/              schema, connection and the seed script
  tests/               Vitest + Supertest
client/                React application
  src/styles/          design tokens and base styles
  src/components/ui/   shared UI kit
  src/components/shop/ and src/pages/shop/, src/pages/account/   the shop
  src/components/admin/ and src/pages/admin/                     the admin panel
  src/api/             one module per API area, on top of a small fetch wrapper
  src/store/           the cart (Zustand, saved in localStorage)
screenshots/           the pictures in this README
```
