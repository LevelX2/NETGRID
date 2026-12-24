import { describe, expect, it, vi } from "vitest";
import { createCatalogListResource } from "./catalog-list-resource";

type Data = { cards: { catalogCardId: number }[]; filters?: object };
const cards = [{ catalogCardId: 139 }];
const response = (data: unknown) => new Response(JSON.stringify(data));

function deferred<Value>() {
  let resolve!: (value: Value) => void;
  const promise = new Promise<Value>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("catalog list recovery", () => {
  it("retries a failed initialization explicitly and makes the data available without remounting", async () => {
    const fetchList = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(response({ cards }));
    const resource = createCatalogListResource<Data>(
      "/presentation",
      undefined,
      fetchList,
    );
    resource.start();
    await vi.waitFor(() => expect(resource.getSnapshot().status).toBe("error"));
    expect(fetchList).toHaveBeenCalledTimes(1);
    expect(resource.retry()).toBe(true);
    await vi.waitFor(() =>
      expect(resource.getSnapshot()).toMatchObject({
        status: "ready",
        data: { cards: [{ catalogCardId: 139 }] },
      }),
    );
    expect(fetchList).toHaveBeenCalledTimes(2);
    resource.stop();
  });

  it("aborts an older request and ignores its late success after a retry", async () => {
    const old = deferred<Response>();
    const fetchList = vi
      .fn<typeof fetch>()
      .mockReturnValueOnce(old.promise)
      .mockResolvedValueOnce(response({ cards }));
    const resource = createCatalogListResource<Data>(
      "/presentation",
      undefined,
      fetchList,
    );
    resource.start();
    const signal = fetchList.mock.calls[0]![1]!.signal!;
    resource.retry();
    expect(signal.aborted).toBe(true);
    await vi.waitFor(() => expect(resource.getSnapshot().status).toBe("ready"));
    old.resolve(response({ cards: [{ catalogCardId: 1 }] }));
    await old.promise;
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(resource.getSnapshot()).toMatchObject({
      status: "ready",
      data: { cards: [{ catalogCardId: 139 }] },
    });
    resource.stop();
  });

  it("does not publish an aborted failure over a more recent successful request", async () => {
    const old = deferred<Response>();
    const fetchList = vi
      .fn<typeof fetch>()
      .mockReturnValueOnce(old.promise)
      .mockResolvedValueOnce(response({ cards }));
    const resource = createCatalogListResource<Data>(
      "/presentation",
      undefined,
      fetchList,
    );
    resource.start();
    resource.retry();
    await vi.waitFor(() => expect(resource.getSnapshot().status).toBe("ready"));
    old.resolve(new Response(null, { status: 500 }));
    await old.promise;
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(resource.getSnapshot()).toMatchObject({
      status: "ready",
      data: { cards: [{ catalogCardId: 139 }] },
    });
    resource.stop();
  });

  it("cancels work on close and starts a fresh request on reopening", async () => {
    const old = deferred<Response>();
    const fetchList = vi
      .fn<typeof fetch>()
      .mockReturnValueOnce(old.promise)
      .mockResolvedValueOnce(response({ cards }));
    const resource = createCatalogListResource<Data>(
      "/decks",
      undefined,
      fetchList,
    );
    resource.start();
    resource.stop();
    expect(fetchList.mock.calls[0]![1]!.signal!.aborted).toBe(true);
    expect(resource.retry()).toBe(false);
    old.resolve(response({ cards: [] }));
    await old.promise;
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(resource.getSnapshot().status).toBe("loading");
    resource.start();
    await vi.waitFor(() =>
      expect(resource.getSnapshot()).toMatchObject({
        status: "ready",
        data: { cards: [{ catalogCardId: 139 }] },
      }),
    );
    resource.stop();
    resource.start();
    expect(fetchList).toHaveBeenCalledTimes(2);
    resource.stop();
  });

  it.each([null, {}, { cards: "invalid" }])(
    "rejects malformed data: %j",
    async (data) => {
      const fetchList = vi.fn<typeof fetch>().mockResolvedValue(response(data));
      const resource = createCatalogListResource<Data>(
        "/presentation",
        undefined,
        fetchList,
      );
      resource.start();
      await vi.waitFor(() =>
        expect(resource.getSnapshot().status).toBe("error"),
      );
      resource.stop();
    },
  );

  it("requires consumer-specific fields before declaring a list ready", async () => {
    const fetchList = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(response({ cards }))
      .mockResolvedValueOnce(response({ cards, filters: {} }));
    const resource = createCatalogListResource<Data>(
      "/browse",
      (data) => Boolean(data.filters),
      fetchList,
    );
    resource.start();
    await vi.waitFor(() => expect(resource.getSnapshot().status).toBe("error"));
    resource.retry();
    await vi.waitFor(() => expect(resource.getSnapshot().status).toBe("ready"));
    resource.stop();
  });
});
