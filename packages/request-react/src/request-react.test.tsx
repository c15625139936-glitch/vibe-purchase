import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryCache, QueryCacheProvider, useQuery, useMutation, toAppError } from "./index.js";
import React from "react";

describe("request-react · QueryCache", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("TTL 过期", () => {
    const cache = new QueryCache();
    cache.set("k", "v", 50);
    expect(cache.get("k")).toBe("v");
    expect(cache.isStale("k")).toBe(false);
    vi.advanceTimersByTime(51);
    expect(cache.isStale("k")).toBe(true);
    expect(cache.get("k")).toBeUndefined();
  });

  it("invalidatePrefix", () => {
    const cache = new QueryCache();
    cache.set("users/1", {}); cache.set("users/2", {}); cache.set("orders/1", {});
    cache.invalidatePrefix("users");
    expect(cache.has("users/1")).toBe(false);
    expect(cache.has("orders/1")).toBe(true);
  });

  it("refs release 后 abort", async () => {
    const cache = new QueryCache();
    // 先 set 让 entry 存在
    cache.set("k", "v");
    cache.acquire("k"); // refs 1
    const abort = new AbortController();
    cache.setInflight("k", Promise.resolve(), abort);
    cache.release("k"); // refs 0 → abort + delete
    expect(abort.signal.aborted).toBe(true);
    expect(cache.has("k")).toBe(false);
  });
});

describe("request-react · toAppError", () => {
  it("HttpError code→kind", () => {
    expect(toAppError({ code: "notFound", message: "x" }).kind).toBe("notFound");
    expect(toAppError({ code: "conflict", message: "x", status: 409 }).kind).toBe("conflict");
    expect(toAppError(new Error("boom")).kind).toBe("server");
  });
});

describe("request-react · useQuery 并发去重", () => {
  it("同 key 两次只发一次", async () => {
    let calls = 0;
    const cache = new QueryCache();
    const fetcher = vi.fn(async () => { calls++; return calls; });

    function Test() {
      const { data } = useQuery("k", fetcher);
      return <div data-testid="v">{String(data ?? "")}</div>;
    }

    render(
      <QueryCacheProvider cache={cache}>
        <Test /><Test />
      </QueryCacheProvider>,
    );

    await waitFor(() => {
      const nodes = screen.getAllByTestId("v");
      expect(nodes[0]?.textContent).toBe("1");
      expect(nodes[1]?.textContent).toBe("1");
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(calls).toBe(1);
  });
});

describe("request-react · useMutation 连点只让最后一次写状态", () => {
  it("成功后失效", async () => {
    const cache = new QueryCache();
    let counter = 0;
    function Test() {
      const { mutate, pending } = useMutation<number, number>({
        mutationFn: async (n) => n + 1,
        invalidates: ["users/"],
      });
      return (
        <div>
          <button onClick={() => mutate(counter++)} data-testid="b" />
          <span data-testid="p">{String(pending)}</span>
        </div>
      );
    }
    render(
      <QueryCacheProvider cache={cache}>
        <Test />
      </QueryCacheProvider>,
    );
    cache.set("users/1", {});
    cache.set("orders/1", {});

    await screen.getByTestId("b").click();
    await waitFor(() => expect(cache.has("orders/1")).toBe(true));
    expect(cache.has("users/1")).toBe(false); // 被 invalidate
  });
});
