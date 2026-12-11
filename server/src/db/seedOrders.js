// Sample orders for `npm run seed`, so the admin dashboard has something to show: about 40
// orders over the last 14 days, in every status, each with its status history.
//
// The orders are inserted directly (not through the order service), but every amount is worked
// out with the same pricing helpers, so subtotal, discount, delivery fee and total agree. The
// seeded product stock is NOT reduced by them: it is already the "current" demo stock.
// A fixed random seed makes every run produce the same orders (only the dates move with "now").

import { FIRST_ORDER_ID, MIN_ORDER_AMOUNT } from "../config/businessRules.js";
import { calculateDiscount, calculateSubtotal, calculateTotals } from "../services/pricing.js";
import { buildCoupons } from "./seedData.js";

const ORDER_COUNT = 40;
const DAYS_SPREAD = 14;
const TODAY_ORDER_COUNT = 4; // a busy "today", so the dashboard shows orders still waiting
const CANCEL_EVERY = 9; // among the older orders
const RANDOM_SEED = 2026;
const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const NOTES = [
  "Please ring the bell twice.",
  "Leave it with the doorman.",
  "Call me when you arrive.",
  "No plastic bags, please.",
  "Gate code is 1453.",
];

// The steps an order went through before it reached its status.
const PATH_BY_STATUS = {
  received: ["received"],
  preparing: ["received", "preparing"],
  on_the_way: ["received", "preparing", "on_the_way"],
  delivered: ["received", "preparing", "on_the_way", "delivered"],
};

function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Today's orders are still moving through the shop; older ones are finished, a few cancelled.
// Fixed patterns (not random), so every status is always present.
const TODAY_STATUSES = ["received", "preparing", "on_the_way", "received"];

function pickStatus(index) {
  const olderCount = ORDER_COUNT - TODAY_ORDER_COUNT;
  if (index >= olderCount) {
    return TODAY_STATUSES[index - olderCount];
  }
  return index % CANCEL_EVERY === CANCEL_EVERY - 1 ? "cancelled" : "delivered";
}

/**
 * Pure: builds the orders (nothing is written to the database here).
 * @param {{ products: {id, name, price, discount_price}[], customers: {id, address}[],
 *           adminId: number, now: Date }} input
 */
export function buildSampleOrders({ products, customers, adminId, now }) {
  const random = createRandom(RANDOM_SEED);
  const int = (min, max) => min + Math.floor(random() * (max - min + 1));
  const pick = (list) => list[int(0, list.length - 1)];
  const coupons = buildCoupons(now).filter((coupon) => coupon.code !== "OLD5");

  const olderCount = ORDER_COUNT - TODAY_ORDER_COUNT;
  const drafts = Array.from({ length: ORDER_COUNT }, (_, index) => {
    // The older orders are spread over the 13 days before today.
    const daysAgo = index < olderCount ? DAYS_SPREAD - 1 - Math.floor((index * (DAYS_SPREAD - 1)) / olderCount) : 0;
    const ageMs = daysAgo === 0 ? int(150, 420) * MINUTE_MS : daysAgo * DAY_MS + int(0, 8) * HOUR_MS;
    return { daysAgo, createdAt: new Date(now.getTime() - ageMs) };
  });
  drafts.sort((a, b) => a.createdAt - b.createdAt);

  return drafts.map(({ createdAt }, index) => {
    const customer = pick(customers);

    const lines = [];
    const wanted = int(2, 6);
    while (lines.length < Math.min(wanted, products.length) || calculateSubtotal(lines) < MIN_ORDER_AMOUNT) {
      const product = pick(products);
      if (lines.some((line) => line.productId === product.id)) continue;
      lines.push({
        productId: product.id,
        productName: product.name,
        unitPrice: product.discount_price ?? product.price,
        quantity: int(1, 4),
      });
    }
    const subtotal = calculateSubtotal(lines);

    const couponRoll = random();
    const coupon =
      couponRoll < 0.25
        ? coupons.find((c) => c.code === "WELCOME10")
        : couponRoll < 0.35 && subtotal >= 40000
          ? coupons.find((c) => c.code === "SAVE50")
          : undefined;
    const discount = coupon && subtotal >= coupon.minOrder ? calculateDiscount(coupon, subtotal) : 0;

    const status = pickStatus(index);
    const cancelledByCustomer = random() < 0.5;
    const path =
      status === "cancelled"
        ? cancelledByCustomer
          ? ["received", "cancelled"]
          : ["received", "preparing", "cancelled"]
        : PATH_BY_STATUS[status];

    let changedAt = createdAt;
    const history = path.map((step, stepIndex) => {
      if (stepIndex > 0) {
        changedAt = new Date(Math.min(changedAt.getTime() + int(10, 45) * MINUTE_MS, now.getTime()));
      }
      const isCustomerStep = step === "received" || (step === "cancelled" && cancelledByCustomer);
      return {
        status: step,
        changedAt: changedAt.toISOString(),
        changedBy: isCustomerStep ? customer.id : adminId,
      };
    });

    return {
      id: FIRST_ORDER_ID + index,
      userId: customer.id,
      status,
      paymentMethod: random() < 0.6 ? "cash" : "card",
      address: customer.address,
      items: lines,
      totals: calculateTotals({ subtotal, discount }),
      couponCode: discount > 0 ? coupon.code : null,
      note: random() < 0.2 ? pick(NOTES) : null,
      history,
      createdAt: createdAt.toISOString(),
      updatedAt: history.at(-1).changedAt,
    };
  });
}

/** Writes the sample orders. Call inside the seed transaction, after users, addresses and products. */
export function insertSampleOrders(db, { adminId, now }) {
  const customers = db
    .prepare(
      `SELECT u.id, a.title, a.city, a.district, a.full_address
       FROM users u JOIN addresses a ON a.user_id = u.id AND a.is_default = 1
       WHERE u.role = 'customer' ORDER BY u.id`,
    )
    .all()
    .map((row) => ({
      id: row.id,
      address: { title: row.title, city: row.city, district: row.district, fullAddress: row.full_address },
    }));
  const products = db
    .prepare("SELECT id, name, price, discount_price FROM products WHERE is_active = 1 ORDER BY id")
    .all();

  const insertOrder = db.prepare(
    `INSERT INTO orders (id, user_id, status, payment_method, address_snapshot, subtotal, discount,
                         delivery_fee, total, coupon_code, note, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertItem = db.prepare(
    `INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const insertHistory = db.prepare(
    "INSERT INTO order_status_history (order_id, status, changed_by, changed_at) VALUES (?, ?, ?, ?)",
  );

  const orders = buildSampleOrders({ products, customers, adminId, now });
  for (const order of orders) {
    const { totals } = order;
    insertOrder.run(
      order.id,
      order.userId,
      order.status,
      order.paymentMethod,
      JSON.stringify(order.address),
      totals.subtotal,
      totals.discount,
      totals.deliveryFee,
      totals.total,
      order.couponCode,
      order.note,
      order.createdAt,
      order.updatedAt,
    );
    for (const item of order.items) {
      insertItem.run(order.id, item.productId, item.productName, item.unitPrice, item.quantity, item.unitPrice * item.quantity);
    }
    for (const entry of order.history) {
      insertHistory.run(order.id, entry.status, entry.changedBy, entry.changedAt);
    }
  }
  return orders.length;
}
