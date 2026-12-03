// Temporary page that proves the client, the router and the API proxy work.
// Delete it once the real home and admin pages exist.

import { useEffect, useState } from "react";

const API_STATUS = {
  CHECKING: "checking…",
  OK: "connected",
  DOWN: "not reachable (is the server running?)",
};

export default function PlaceholderPage({ title }) {
  const [apiStatus, setApiStatus] = useState(API_STATUS.CHECKING);

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/health", { signal: controller.signal })
      .then((response) => setApiStatus(response.ok ? API_STATUS.OK : API_STATUS.DOWN))
      .catch((error) => {
        if (error.name !== "AbortError") setApiStatus(API_STATUS.DOWN);
      });

    return () => controller.abort();
  }, []);

  return (
    <main className="container stack" style={{ paddingBlock: "var(--space-7)" }}>
      <h1>{title}</h1>
      <p>The project skeleton is running.</p>
      <p>
        API: <strong>{apiStatus}</strong>
      </p>
    </main>
  );
}
