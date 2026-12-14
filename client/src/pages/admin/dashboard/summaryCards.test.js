import { describe, expect, test } from "vitest";
import { buildSummaryCards } from "./summaryCards.js";

function cardsFor(summary) {
  return Object.fromEntries(buildSummaryCards(summary).map((card) => [card.key, card]));
}

describe("buildSummaryCards", () => {
  test("turns waiting orders amber and low stock red when there are some", () => {
    const cards = cardsFor({ todayRevenue: 482050, todayOrders: 37, waitingOrders: 3, lowStockProducts: 1 });

    expect(cards.todayRevenue.value).toBe("₺4.820,50");
    expect(cards.todayOrders.note).toBe("37 orders placed today");
    expect(cards.waitingOrders).toMatchObject({ tone: "warning", to: "/admin/orders?status=received" });
    expect(cards.lowStockProducts).toMatchObject({ tone: "danger", note: "Needs restocking", to: "/admin/low-stock" });
  });

  test("stays neutral when nothing needs attention", () => {
    const cards = cardsFor({ todayRevenue: 0, todayOrders: 1, waitingOrders: 0, lowStockProducts: 0 });

    expect(cards.todayOrders.note).toBe("1 order placed today");
    expect(cards.waitingOrders).toMatchObject({ tone: "neutral", note: "Nothing to prepare" });
    expect(cards.lowStockProducts).toMatchObject({ tone: "neutral", note: "Every product is in stock" });
  });
});
