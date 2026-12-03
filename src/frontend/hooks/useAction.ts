import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, isAbortError } from "../api/client";

export interface UseActionResult<A, T> {
  /** Sends the request. Resolves to the answer, or null if it failed (see `error`) or was cancelled. */
  run: (argument: A) => Promise<T | null>;
  loading: boolean;
  error: ApiError | null;
}

/** A request the user starts (a button press), as opposed to data a screen loads. Cancelled on unmount. */
export function useAction<A, T>(action: (argument: A, signal: AbortSignal) => Promise<T>): UseActionResult<A, T> {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const actionRef = useRef(action);
  actionRef.current = action;

  useEffect(() => () => controllerRef.current?.abort(), []);

  const run = useCallback(async (argument: A): Promise<T | null> => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const result = await actionRef.current(argument, controller.signal);
      return controller.signal.aborted ? null : result;
    } catch (err) {
      if (controller.signal.aborted || isAbortError(err)) return null;
      setError(err instanceof ApiError ? err : new ApiError("http", "Something went wrong. Please try again."));
      return null;
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  return { run, loading, error };
}
