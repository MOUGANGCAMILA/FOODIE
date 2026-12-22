import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useApiResource } from "./useApiResource";

describe("useApiResource", () => {
  it("returns data after a successful load", async () => {
    const load = vi.fn().mockResolvedValue([{ id: "meal-1" }]);
    const { result } = renderHook(() => useApiResource("meals", load));

    await waitFor(() => expect(result.current.resource.status).toBe("data"));
    expect(result.current.resource).toMatchObject({
      status: "data",
      data: [{ id: "meal-1" }],
      error: null,
    });
  });

  it("marks empty arrays and null as empty resources", async () => {
    const emptyArray = renderHook(() => useApiResource("empty-array", async () => []));
    await waitFor(() => expect(emptyArray.result.current.resource.status).toBe("empty"));
    expect(emptyArray.result.current.resource.data).toEqual([]);

    const emptyValue = renderHook(() => useApiResource("empty-value", async () => null));
    await waitFor(() => expect(emptyValue.result.current.resource.status).toBe("empty"));
    expect(emptyValue.result.current.resource.data).toBeNull();
  });

  it("surfaces errors and uses a safe message for non-Error rejections", async () => {
    const failure = renderHook(() => useApiResource("failure", async () => {
      throw new Error("Network unavailable");
    }));
    await waitFor(() => expect(failure.result.current.resource.status).toBe("error"));
    expect(failure.result.current.resource).toMatchObject({
      status: "error",
      error: "Network unavailable",
    });

    const unknownFailure = renderHook(() => useApiResource("unknown-failure", async () => {
      throw "not-an-error";
    }));
    await waitFor(() => expect(unknownFailure.result.current.resource.status).toBe("error"));
    expect(unknownFailure.result.current.resource.error).toBe("The request could not be completed.");
  });

  it("retries the current resource and reloads when its key changes", async () => {
    const load = vi.fn().mockResolvedValue("loaded");
    const { result, rerender } = renderHook(
      ({ key }) => useApiResource(key, load),
      { initialProps: { key: "first" } },
    );
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));

    act(() => result.current.retry());
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));

    rerender({ key: "second" });
    await waitFor(() => expect(load).toHaveBeenCalledTimes(3));
  });

  it("ignores a pending request after unmount", async () => {
    let resolveLoad: (value: string) => void = () => undefined;
    const load = vi.fn(() => new Promise<string>((resolve) => {
      resolveLoad = resolve;
    }));
    const { result, unmount } = renderHook(() => useApiResource("pending", load));
    unmount();
    await act(async () => resolveLoad("late"));
    expect(result.current.resource.status).toBe("loading");
  });
});
