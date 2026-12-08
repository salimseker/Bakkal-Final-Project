// Builds the Express application. Kept separate from server.js so tests can
// import the app with Supertest without opening a port.

import cookieParser from "cookie-parser";
import express from "express";
import config from "./config.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { notFound } from "./middleware/notFound.js";
import { createAuthRateLimiter } from "./middleware/rateLimit.js";
import { createRequireAuth } from "./middleware/requireAuth.js";
import { requireCustomer } from "./middleware/requireCustomer.js";
import { createAddressesRepo } from "./repositories/addressesRepo.js";
import { createCategoriesRepo } from "./repositories/categoriesRepo.js";
import { createCouponsRepo } from "./repositories/couponsRepo.js";
import { createFavoritesRepo } from "./repositories/favoritesRepo.js";
import { createOrdersRepo } from "./repositories/ordersRepo.js";
import { createProductsRepo } from "./repositories/productsRepo.js";
import { createStatsRepo } from "./repositories/statsRepo.js";
import { createUsersRepo } from "./repositories/usersRepo.js";
import { createAdminRouter } from "./routes/admin/index.js";
import { createAddressesRouter } from "./routes/addresses.js";
import { createAuthRouter } from "./routes/auth.js";
import { createCartRouter } from "./routes/cart.js";
import { createCatalogRouter } from "./routes/catalog.js";
import { createCouponsRouter } from "./routes/coupons.js";
import { createFavoritesRouter } from "./routes/favorites.js";
import { createOrdersRouter } from "./routes/orders.js";
import { createAddressService } from "./services/addressService.js";
import { createAdminOrderService } from "./services/adminOrderService.js";
import { createAuthService } from "./services/authService.js";
import { createBarcodeService } from "./services/barcodeService.js";
import { createCartService } from "./services/cartService.js";
import { createCouponService } from "./services/couponService.js";
import { createOrderService } from "./services/orderService.js";
import { createStatsService } from "./services/statsService.js";
import { createTokenService } from "./services/tokenService.js";

const JSON_BODY_LIMIT = "100kb";

/**
 * @param {object} options
 * @param {import("better-sqlite3").Database} options.db open database (required)
 * @param {object} [options.authRateLimit] { limit, windowMs } for login + register
 * Any other option (jwtSecret, bcryptCost, isProduction) replaces the value from config.js;
 * tests use this for a fast bcrypt cost and their own secret.
 */
export function createApp({ db, authRateLimit, ...overrides } = {}) {
  if (!db) {
    throw new Error("createApp needs an open database: createApp({ db }).");
  }
  const settings = { ...config, ...overrides };

  const usersRepo = createUsersRepo(db);
  const tokens = createTokenService({
    secret: settings.jwtSecret,
    isProduction: settings.isProduction,
  });
  const authService = createAuthService({ usersRepo, bcryptCost: settings.bcryptCost });
  const requireAuth = createRequireAuth({ usersRepo, tokens });

  const app = express();

  app.use(express.json({ limit: JSON_BODY_LIMIT }));
  app.use(cookieParser());

  app.get("/api/health", (req, res) => {
    res.json({ data: { status: "ok" } });
  });

  app.use(
    "/api/auth",
    createAuthRouter({
      authService,
      requireAuth,
      tokens,
      authLimiter: createAuthRateLimiter(authRateLimit),
    }),
  );

  const categoriesRepo = createCategoriesRepo(db);
  const productsRepo = createProductsRepo(db);
  const couponsRepo = createCouponsRepo(db);
  const addressesRepo = createAddressesRepo(db);
  const couponService = createCouponService({ couponsRepo });
  const ordersRepo = createOrdersRepo(db);
  const orderService = createOrderService({
    db,
    ordersRepo,
    productsRepo,
    addressesRepo,
    couponService,
  });

  app.use("/api", createCatalogRouter({ categoriesRepo, productsRepo }));
  app.use("/api/cart", createCartRouter({ cartService: createCartService({ productsRepo }) }));
  app.use(
    "/api/admin",
    createAdminRouter({
      requireAuth,
      productsRepo,
      categoriesRepo,
      barcodeService: createBarcodeService(),
      couponsRepo,
      adminOrderService: createAdminOrderService({ db, ordersRepo, productsRepo }),
      statsService: createStatsService({ statsRepo: createStatsRepo(db) }),
    }),
  );

  // Customer-only routes: logged in, and not an admin.
  app.use(
    "/api/addresses",
    requireAuth,
    requireCustomer,
    createAddressesRouter({
      addressService: createAddressService({ db, addressesRepo }),
    }),
  );
  app.use(
    "/api/coupons",
    requireAuth,
    requireCustomer,
    createCouponsRouter({ couponService }),
  );
  app.use("/api/orders", requireAuth, requireCustomer, createOrdersRouter({ orderService }));
  app.use(
    "/api/favorites",
    requireAuth,
    requireCustomer,
    createFavoritesRouter({ favoritesRepo: createFavoritesRepo(db), productsRepo }),
  );

  app.use("/api", notFound);
  app.use(errorHandler);

  return app;
}
