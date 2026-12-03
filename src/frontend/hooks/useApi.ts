import { DependencyList, useCallback, useEffect, useRef, useState } from "react";
import { ApiError, isAbortError } from "../api/client";

export interface UseApiResult<T> {
  data: T | null;
  error: ApiError | null;
  loading: boolean;
  /** Runs the request again; the previous data stays visible until the new answer arrives. */
  refetch: () => void;
}

export interface UseApiOptions {
  /** When false the request is not sent and the hook stays idle. Default true. */
  enabled?: boolean;
}

/**
 * Runs `fetcher` on mount and whenever `deps` change. The request is cancelled on unmount
 * and when it is superseded, so a late answer can never overwrite a newer one.
 */
export function useApi<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
  deps: DependencyList,
  { enabled = true }: UseApiOptions = {}
): UseApiResult<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [attempt, setAttempt] = useState(0);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const keepDataRef = useRef(false);

  const refetch = useCallback(() => {
    keepDataRef.current = true;
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    if (!keepDataRef.current) setData(null);
    keepDataRef.current = false;
    setError(null);
    setLoading(true);

    fetcherRef.current(controller.signal).then(
      (result) => {
        if (controller.signal.aborted) return;
        setData(result);
        setLoading(false);
      },
      (err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return;
        setError(err instanceof ApiError ? err : new ApiError("http", "Something went wrong. Please try again."));
        setLoading(false);
      }
    );

    return () => controller.abort();
  }, [enabled, attempt, ...deps]);

  return { data, error, loading, refetch };
}
