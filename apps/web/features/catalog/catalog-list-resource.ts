import type { CatalogCardList } from "./catalog-types";

export type CatalogListResult<Data> =
  | { status: "loading" }
  | { status: "ready"; data: Data }
  | { status: "error" };

/** Owns one URL, including cancellation and an explicit reload after failure. */
export function createCatalogListResource<
  Data extends CatalogCardList<unknown>,
>(
  url: string,
  validate?: (data: Data) => boolean,
  fetchList: typeof fetch = fetch,
) {
  const initial: CatalogListResult<Data> = { status: "loading" };
  let result: CatalogListResult<Data> = initial;
  let active = false;
  let request: AbortController | null = null;
  const listeners = new Set<() => void>();
  const publish = (next: CatalogListResult<Data>) => {
    result = next;
    for (const listener of listeners) listener();
  };
  const stop = () => {
    active = false;
    request?.abort();
    request = null;
  };
  const load = () => {
    if (!active) return false;
    request?.abort();
    const current = new AbortController();
    request = current;
    publish(initial);
    void (async () => {
      let next: CatalogListResult<Data>;
      try {
        const response = await fetchList(url, {
          cache: "no-cache",
          signal: current.signal,
        });
        if (!response.ok) throw new Error("catalog_list_http_error");
        const data = (await response.json()) as Data | null;
        if (
          !data ||
          !Array.isArray(data.cards) ||
          (validate && !validate(data))
        )
          throw new Error("catalog_list_invalid");
        next = { status: "ready", data };
      } catch {
        next = { status: "error" };
      }
      if (request !== current || current.signal.aborted || !active) return;
      request = null;
      publish(next);
    })();
    return true;
  };
  return {
    getSnapshot: () => result,
    getInitialSnapshot: () => initial,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start() {
      active = true;
      if (result.status !== "ready" && !request) load();
    },
    stop,
    retry: load,
  };
}
