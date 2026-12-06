// Loads data from the API when the component mounts and whenever `deps` change.
//   const { data, meta, error, isLoading, reload } = useApi(
//     (signal) => listProducts(params, { signal }),
//     [params],
//   );
// `load` receives an AbortSignal and must resolve to an envelope ({ data, meta })
// or to the data itself. The previous request is aborted when deps change or the
// component unmounts, so a slow old answer never overwrites a newer one.

import { useCallback, useEffect, useRef, useState } from "react";

const INITIAL_STATE = Object.freeze({ data: null, meta: null, error: null, isLoading: true });

function isEnvelope(result) {
  return result !== null && typeof result === "object" && "data" in result;
}

export function useApi(load, deps = []) {
  const [state, setState] = useState(INITIAL_STATE);
  const [reloadCount, setReloadCount] = useState(0);
  const loadRef = useRef(load);

  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    const controller = new AbortController();

    Promise.resolve()
      .then(() => {
        if (!controller.signal.aborted) {
          setState((current) => ({ ...current, error: null, isLoading: true }));
        }
        return loadRef.current(controller.signal);
      })
      .then((result) => {
        if (controller.signal.aborted) return;
        const envelope = isEnvelope(result) ? result : { data: result };
        setState({
          data: envelope.data ?? null,
          meta: envelope.meta ?? null,
          error: null,
          isLoading: false,
        });
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === "AbortError") return;
        setState((current) => ({ ...current, error, isLoading: false }));
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, reloadCount]);

  const reload = useCallback(() => setReloadCount((count) => count + 1), []);

  return { ...state, reload };
}
