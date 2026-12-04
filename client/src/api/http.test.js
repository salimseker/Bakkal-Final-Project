import { afterEach, describe, expect, test, vi } from "vitest";
import { ApiError, NETWORK_ERROR_CODE, fieldErrorsOf, request } from "./http.js";

function mockFetch(response) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(response);
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("request", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("returns the whole envelope and sends the cookie", async () => {
    const fetchSpy = mockFetch(jsonResponse({ data: [1, 2], meta: { page: 1 } }));

    const envelope = await request("/api/products");

    expect(envelope).toEqual({ data: [1, 2], meta: { page: 1 } });
    const [path, options] = fetchSpy.mock.calls[0];
    expect(path).toBe("/api/products");
    expect(options.method).toBe("GET");
    expect(options.credentials).toBe("include");
    expect(options.body).toBeUndefined();
  });

  test("sends a JSON body", async () => {
    const fetchSpy = mockFetch(jsonResponse({ data: { id: 1 } }, 201));

    await request("/api/auth/login", { method: "POST", body: { email: "a@b.co" } });

    const [, options] = fetchSpy.mock.calls[0];
    expect(options.headers["Content-Type"]).toBe("application/json");
    expect(options.body).toBe(JSON.stringify({ email: "a@b.co" }));
  });

  test("returns null for 204 responses", async () => {
    mockFetch(new Response(null, { status: 204 }));
    await expect(request("/api/auth/logout", { method: "POST" })).resolves.toBeNull();
  });

  test("throws ApiError with the server's error fields", async () => {
    const details = [{ field: "email", message: "Enter a valid email address." }];
    mockFetch(
      jsonResponse(
        { error: { code: "VALIDATION_ERROR", message: "Some fields are invalid.", details } },
        400,
      ),
    );

    const error = await request("/api/auth/register").catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Some fields are invalid.",
      details,
    });
    expect(fieldErrorsOf(error)).toEqual({ email: "Enter a valid email address." });
  });

  test("fieldErrorsOf keeps the first message of each field", () => {
    const error = new ApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Some fields are invalid.",
      details: [
        { field: "password", message: "Password must be at least 8 characters." },
        { field: "password", message: "Password must contain at least one digit." },
      ],
    });

    expect(fieldErrorsOf(error)).toEqual({ password: "Password must be at least 8 characters." });
    expect(fieldErrorsOf(new Error("plain"))).toEqual({});
  });

  test("throws a generic ApiError when the error body is not JSON", async () => {
    mockFetch(new Response("Bad gateway", { status: 502 }));

    const error = await request("/api/products").catch((caught) => caught);

    expect(error).toMatchObject({ status: 502, code: "INTERNAL_ERROR" });
    expect(error.message).toMatch(/something went wrong/i);
  });

  test("turns a network failure into a friendly ApiError", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));

    const error = await request("/api/products").catch((caught) => caught);

    expect(error).toMatchObject({ status: 0, code: NETWORK_ERROR_CODE });
    expect(error.message).toMatch(/could not reach the server/i);
  });

  test("rethrows an abort unchanged", async () => {
    const abortError = new DOMException("Aborted", "AbortError");
    vi.spyOn(globalThis, "fetch").mockRejectedValue(abortError);

    await expect(request("/api/products")).rejects.toBe(abortError);
  });
});
