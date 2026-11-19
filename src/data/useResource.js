import { useCallback, useEffect, useState } from 'react';
import { ApiError } from './firebaseRepository';

/**
 * Loads one backend resource and keeps loading, error and data states apart.
 * An expired session is pushed to the window so the shell can show the login
 * screen instead of every view failing at once.
 */
export default function useResource(loader, deps = [], { immediate = true } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [isLoading, setIsLoading] = useState(immediate);
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  useEffect(() => {
    if (!immediate) return undefined;
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    Promise.resolve()
      .then(loader)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.isUnauthorized) {
          window.dispatchEvent(new CustomEvent('amallink:unauthorized'));
          setError(err.message);
        } else {
          setError(err && err.message ? err.message : 'Something went wrong.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, reloadKey, immediate]);

  return { data, error, isLoading, reload, setData };
}
