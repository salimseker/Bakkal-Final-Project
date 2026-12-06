// The `next` query parameter comes from the URL, so only same-site paths are
// accepted ("/checkout"), never "//evil.example", "/\evil.example" or "https://…".

export function safeNextPath(next, fallback = "/") {
  const isSameSitePath =
    typeof next === "string" &&
    next.startsWith("/") &&
    !next.startsWith("//") &&
    !next.startsWith("/\\");
  return isSameSitePath ? next : fallback;
}
