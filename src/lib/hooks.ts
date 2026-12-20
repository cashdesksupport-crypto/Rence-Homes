import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from './api';

interface FetchState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  setData: React.Dispatch<React.SetStateAction<T | null>>;
}

const errorMessage = (err: unknown) =>
  err instanceof ApiError ? err.message : 'Something went wrong while loading.';

export function useFetch<T>(path: string | null, deps: unknown[] = []): FetchState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [error, setError] = useState<string | null>(null);
  const depsKey = JSON.stringify(deps);
  const requestKey = `${path ?? ''}|${depsKey}`;
  const [prevKey, setPrevKey] = useState(requestKey);

  // Reset the loading state during render when the request changes (instead of inside the effect).
  if (prevKey !== requestKey) {
    setPrevKey(requestKey);
    setLoading(Boolean(path));
    setError(null);
  }

  const reload = useCallback(async () => {
    if (!path) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setData(await api<T>(path));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    api<T>(path)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [path, depsKey]);

  return { data, loading, error, reload, setData };
}

/**
 * Returns true during the render in which any value in `values` changed (compared by identity)
 * since the previous render. Lets a component reset derived state during render, which React
 * recommends over resetting it in an effect. The first render counts as a change.
 */
export function useChanged(values: unknown[]): boolean {
  const [prev, setPrev] = useState<unknown[] | null>(null);
  const changed = prev === null || prev.length !== values.length || values.some((v, i) => !Object.is(v, prev[i]));
  if (changed) setPrev(values);
  return changed;
}
