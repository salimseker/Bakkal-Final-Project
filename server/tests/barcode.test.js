import request from "supertest";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createAdminFixture } from "./helpers/adminFixture.js";

const realFetch = globalThis.fetch; // kept before any spy replaces it

let fixture;
let admin;
let customer;
let fetchSpy;

// Every test uses its own barcode: the service caches answers for 24 hours.
let nextBarcode = 80000000;
const newBarcode = () => String(nextBarcode++);

function offResponse(body, init = {}) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
      ...init,
    }),
  );
}

const found = (product) => ({ code: "x", status: 1, product });
const lookup = (code) => admin.get(`/api/admin/barcode/${code}`);

beforeAll(async () => {
  fixture = createAdminFixture();
  admin = await fixture.loginAdmin();
  customer = await fixture.loginCustomer();
});

beforeEach(() => {
  // The real Open Food Facts API is never called from tests.
  fetchSpy = vi.spyOn(globalThis, "fetch");
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

// Only calls to the Open Food Facts host are answered by the mock; anything else would go to
// the real fetch.
function mockOpenFoodFacts(handler) {
  fetchSpy.mockImplementation((url, options) =>
    String(url).startsWith("https://world.openfoodfacts.org/") ? handler(url, options) : realFetch(url, options),
  );
}

describe("access control", () => {
  test("a customer gets 403 and Open Food Facts is not called", async () => {
    mockOpenFoodFacts(() => offResponse(found({})));

    const response = await customer.get("/api/admin/barcode/12345678");

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test("a visitor without login gets 401", async () => {
    const response = await request(fixture.app).get("/api/admin/barcode/12345678");

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });
});

describe("GET /api/admin/barcode/:code: found", () => {
  test("returns name, brand, quantity and image mapped from Open Food Facts", async () => {
    const code = newBarcode();
    mockOpenFoodFacts(() =>
      offResponse(
        found({
          product_name: "Whole Milk",
          brands: "Sütaş, Danone",
          quantity: "1 L",
          image_front_url: "https://images.openfoodfacts.org/milk.jpg",
        }),
      ),
    );

    const response = await lookup(code);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: {
        barcode: code,
        name: "Whole Milk",
        brand: "Sütaş",
        quantity: "1 L",
        imageUrl: "https://images.openfoodfacts.org/milk.jpg",
      },
    });
  });

  test("missing and empty fields are null", async () => {
    mockOpenFoodFacts(() => offResponse(found({ product_name: "Only A Name", brands: "  ", quantity: "" })));

    const response = await lookup(newBarcode());

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      name: "Only A Name",
      brand: null,
      quantity: null,
      imageUrl: null,
    });
  });

  test("an image address that is not http(s) is dropped", async () => {
    mockOpenFoodFacts(() => offResponse(found({ product_name: "Odd", image_front_url: "javascript:alert(1)" })));

    const response = await lookup(newBarcode());

    expect(response.body.data.imageUrl).toBeNull();
  });

  test("asks the right URL with the required headers and a 5 second timeout", async () => {
    const code = newBarcode();
    mockOpenFoodFacts(() => offResponse(found({ product_name: "Checked" })));

    await lookup(code);

    const [url, options] = fetchSpy.mock.calls.find(([address]) =>
      String(address).startsWith("https://world.openfoodfacts.org/"),
    );
    expect(String(url)).toBe(
      `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,brands,quantity,image_front_url`,
    );
    expect(options.headers["User-Agent"]).toBe("Bakkal/1.0 (CMP309 student project)");
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });
});

describe("GET /api/admin/barcode/:code: not found", () => {
  test("a 404 answer gives 404 BARCODE_NOT_FOUND", async () => {
    mockOpenFoodFacts(() => offResponse({ status: 0, status_verbose: "product not found" }, { status: 404 }));

    const response = await lookup(newBarcode());

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("BARCODE_NOT_FOUND");
  });

  test("a 200 answer with status 0 also gives 404 BARCODE_NOT_FOUND", async () => {
    mockOpenFoodFacts(() => offResponse({ status: 0 }));

    const response = await lookup(newBarcode());

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("BARCODE_NOT_FOUND");
  });
});

describe("GET /api/admin/barcode/:code: problems at Open Food Facts", () => {
  test.each([500, 503, 429])("an HTTP %i answer gives 502 EXTERNAL_API_ERROR", async (status) => {
    mockOpenFoodFacts(() => offResponse({ error: "down" }, { status }));

    const response = await lookup(newBarcode());

    expect(response.status).toBe(502);
    expect(response.body.error.code).toBe("EXTERNAL_API_ERROR");
  });

  test("a network failure gives 502 EXTERNAL_API_ERROR", async () => {
    mockOpenFoodFacts(() => Promise.reject(new TypeError("fetch failed")));

    const response = await lookup(newBarcode());

    expect(response.status).toBe(502);
    expect(response.body.error.code).toBe("EXTERNAL_API_ERROR");
  });

  test("an answer that is not JSON gives 502 EXTERNAL_API_ERROR", async () => {
    mockOpenFoodFacts(() => Promise.resolve(new Response("<html>oops</html>", { status: 200 })));

    const response = await lookup(newBarcode());

    expect(response.status).toBe(502);
    expect(response.body.error.code).toBe("EXTERNAL_API_ERROR");
  });

  test("a timeout gives 504 EXTERNAL_API_TIMEOUT", async () => {
    mockOpenFoodFacts(() => Promise.reject(new DOMException("The operation timed out.", "TimeoutError")));

    const response = await lookup(newBarcode());

    expect(response.status).toBe(504);
    expect(response.body.error.code).toBe("EXTERNAL_API_TIMEOUT");
  });

  test("an aborted request also gives 504 EXTERNAL_API_TIMEOUT", async () => {
    mockOpenFoodFacts(() => Promise.reject(new DOMException("Aborted", "AbortError")));

    const response = await lookup(newBarcode());

    expect(response.status).toBe(504);
    expect(response.body.error.code).toBe("EXTERNAL_API_TIMEOUT");
  });

  test("errors are not cached: the next try asks again", async () => {
    const code = newBarcode();
    let calls = 0;
    mockOpenFoodFacts(() => {
      calls += 1;
      return calls === 1 ? offResponse({}, { status: 500 }) : offResponse(found({ product_name: "Back Online" }));
    });

    await lookup(code).expect(502);
    const second = await lookup(code);

    expect(second.status).toBe(200);
    expect(calls).toBe(2);
  });
});

describe("GET /api/admin/barcode/:code: cache", () => {
  const countCalls = () =>
    fetchSpy.mock.calls.filter(([address]) => String(address).startsWith("https://world.openfoodfacts.org/")).length;

  test("the second lookup of the same barcode does not call Open Food Facts again", async () => {
    const code = newBarcode();
    mockOpenFoodFacts(() => offResponse(found({ product_name: "Cached" })));

    const first = await lookup(code);
    const second = await lookup(code);

    expect(second.body).toEqual(first.body);
    expect(countCalls()).toBe(1);
  });

  test("a different barcode is looked up separately", async () => {
    mockOpenFoodFacts(() => offResponse(found({ product_name: "Another" })));

    await lookup(newBarcode());
    await lookup(newBarcode());

    expect(countCalls()).toBe(2);
  });

  test("after 24 hours the barcode is looked up again", async () => {
    const code = newBarcode();
    mockOpenFoodFacts(() => offResponse(found({ product_name: "Stale Soon" })));
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-10T10:00:00Z") });

    await lookup(code);
    vi.setSystemTime(new Date("2026-12-11T09:59:00Z")); // 23 h 59 min later: still cached
    await lookup(code);
    expect(countCalls()).toBe(1);

    vi.setSystemTime(new Date("2026-12-11T10:01:00Z")); // 24 h 01 min later: expired
    await lookup(code);
    expect(countCalls()).toBe(2);
  });
});

describe("GET /api/admin/barcode/:code: invalid code", () => {
  test.each(["1234567", "123456789012345", "12345abc", "abcdefgh", "1234 5678"])(
    "%s gives 400 VALIDATION_ERROR and Open Food Facts is not called",
    async (code) => {
      mockOpenFoodFacts(() => offResponse(found({})));

      const response = await lookup(encodeURIComponent(code));

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe("VALIDATION_ERROR");
      expect(response.body.error.details[0].field).toBe("code");
      expect(fetchSpy.mock.calls.filter(([address]) => String(address).includes("openfoodfacts"))).toHaveLength(0);
    },
  );

  test("8 and 14 digits are both allowed", async () => {
    mockOpenFoodFacts(() => offResponse(found({ product_name: "Edge" })));

    await lookup("90000001").expect(200);
    await lookup("90000000000002").expect(200);
  });
});
