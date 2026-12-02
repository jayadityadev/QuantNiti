import { describe, it, expect } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useApi } from "../../../../src/frontend/hooks/useApi";
import { ApiError, apiRequest } from "../../../../src/frontend/api/client";
import { apiError, mockApi, mockApiOffline } from "../../support/mockApi";

const getThing = (id: string) => (signal: AbortSignal) => apiRequest<{ id: string }>(`/things/${id}`, { signal });

describe("useApi", () => {
  it("loads data, then reports it", async () => {
    mockApi({ "GET /api/things/a": { id: "a" } });
    const { result } = renderHook(() => useApi(getThing("a"), ["a"]));
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toEqual({ id: "a" });
    expect(result.current.error).toBeNull();
  });

  it("reports an unreachable server as an error with no data", async () => {
    mockApiOffline();
    const { result } = renderHook(() => useApi(getThing("a"), ["a"]));
    await waitFor(() => expect(result.current.error).toBeInstanceOf(ApiError));
    expect(result.current.error?.kind).toBe("unreachable");
    expect(result.current.data).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it("reports an API error with its message", async () => {
    mockApi({ "GET /api/things/a": apiError(404, "No such thing.") });
    const { result } = renderHook(() => useApi(getThing("a"), ["a"]));
    await waitFor(() => expect(result.current.error?.message).toBe("No such thing."));
    expect(result.current.error?.kind).toBe("http");
  });

  it("refetch asks again and recovers from an error", async () => {
    mockApiOffline();
    const { result } = renderHook(() => useApi(getThing("a"), ["a"]));
    await waitFor(() => expect(result.current.error).not.toBeNull());
    mockApi({ "GET /api/things/a": { id: "a" } });
    act(() => result.current.refetch());
    await waitFor(() => expect(result.current.data).toEqual({ id: "a" }));
    expect(result.current.error).toBeNull();
  });

  it("a late answer for an old input never overwrites the answer for the new input", async () => {
    let releaseA: () => void = () => {};
    mockApi({
      "GET /api/things/a": () => new Promise((resolve) => (releaseA = () => resolve({ id: "a" }))),
      "GET /api/things/b": { id: "b" },
    });
    const { result, rerender } = renderHook(({ id }) => useApi(getThing(id), [id]), { initialProps: { id: "a" } });
    rerender({ id: "b" });
    await waitFor(() => expect(result.current.data).toEqual({ id: "b" }));
    releaseA();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(result.current.data).toEqual({ id: "b" });
  });

  it("cancels the request on unmount", async () => {
    const fetchMock = mockApi({ "GET /api/things/a": () => new Promise(() => {}) });
    const { unmount } = renderHook(() => useApi(getThing("a"), ["a"]));
    const signal = (fetchMock.mock.calls[0][1] as RequestInit).signal as AbortSignal;
    expect(signal.aborted).toBe(false);
    unmount();
    expect(signal.aborted).toBe(true);
  });

  it("does not send the request while disabled", () => {
    const fetchMock = mockApi({});
    const { result } = renderHook(() => useApi(getThing("a"), ["a"], { enabled: false }));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.current.loading).toBe(false);
  });
});
