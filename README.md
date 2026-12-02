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
| `npm start` | Starts the server in production mode |

## Project structure

```
server/   Express API (routes, middleware, services, repositories, database)
client/   React application (shop pages and admin panel)
```
