import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { argsKey, browserCache, clearBrowserCache } from "@/lib/runtime/browser-cache";
import { beginPending, pendingCount } from "@/lib/runtime/pending";

describe("browser read cache", () => {
  beforeEach(() => {
    vi.stubGlobal("window", {});
  });
  afterEach(() => {
    clearBrowserCache();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("shares one request between callers with the same arguments", async () => {
    const fn = vi.fn(async (slug: string) => ({ slug }));
    const read = browserCache(fn);
    const [a, b] = await Promise.all([read("pmp"), read("pmp")]);
    expect(a).toEqual({ slug: "pmp" });
    expect(b).toBe(a);
    await read("capm");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("reads again after the time limit and after a clear", async () => {
    vi.useFakeTimers();
    const fn = vi.fn(async () => 1);
    const read = browserCache(fn, 1000);
    await read();
    await read();
    expect(fn).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1001);
    await read();
    expect(fn).toHaveBeenCalledTimes(2);
    clearBrowserCache();
    await read();
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("does not keep a failed read", async () => {
    let fail = true;
    const read = browserCache(async () => {
      if (fail) throw new Error("offline");
      return "ok";
    });
    await expect(read()).rejects.toThrow("offline");
    fail = false;
    await expect(read()).resolves.toBe("ok");
  });

  it("runs straight through outside the browser", async () => {
    vi.unstubAllGlobals();
    const fn = vi.fn(async () => 1);
    const read = browserCache(fn);
    await read();
    await read();
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("keys users and rows by id", () => {
    expect(argsKey([{ id: "u1", roles: ["admin"] }, "c1"])).toBe(argsKey([{ id: "u1", roles: [] }, "c1"]));
    expect(argsKey([{ id: "u1" }])).not.toBe(argsKey([{ id: "u2" }]));
    expect(argsKey([null, undefined])).toBe("[null,null]");
  });
});

describe("pending counter", () => {
  it("counts each piece of work once", () => {
    const before = pendingCount();
    const end = beginPending();
    expect(pendingCount()).toBe(before + 1);
    end();
    end();
    expect(pendingCount()).toBe(before);
  });
});
