import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { beginJoinCardPoolPolling, fetchJoinCardPool } from "./join-card-pool";

const pools = [
  "proteus",
  "classic_maintenance-window",
  "originalset",
  "originalset_classic",
  "originalset_proteus",
  "originalset_classic_proteus",
  "originalset_maintenance-window",
  "originalset_classic_maintenance-window",
  "originalset_maintenance-window_proteus",
  "originalset_classic_maintenance-window_proteus",
] as const;
const signal = () => new AbortController().signal;
function responder(payload: unknown, status = 200) {
  return vi.fn(
    async () => new Response(JSON.stringify(payload), { status }),
  ) as unknown as typeof fetch;
}

describe("invitation-owned deck pool", () => {
  it("reads only validated lobby information for the selected match", async () => {
    const lobbyOptions = { access: "pin", tags: ["fast", "rules"] };
    const info = {
      matchId: "example",
      cardPool: "originalset",
      rulesFormatId: "revised_constructed",
      rulesFormatRevision: "classic-2026-12-06",
      lobbyOptions,
    };
    await expect(
      fetchJoinCardPool("example", "", signal(), responder(info)),
    ).resolves.toMatchObject({ lobbyOptions });
    await expect(
      fetchJoinCardPool(
        "example",
        "",
        signal(),
        responder({ ...info, lobbyOptions: { ...lobbyOptions, pin: "0001" } }),
      ),
    ).rejects.toThrow("invalid_lobby_options");
  });
  it.each(pools)("loads the validated invitation pool %s", async (cardPool) => {
    const fetcher = responder({
      matchId: "match/one",
      status: "pending",
      cardPool,
      rulesFormatId: "revised_constructed",
      rulesFormatRevision: "classic-2026-12-06",
    });
    const abort = signal();
    await expect(
      fetchJoinCardPool("match/one", "join-token", abort, fetcher),
    ).resolves.toEqual({ cardPool, rulesFormatId: "revised_constructed" });
    const [url, init] = vi.mocked(fetcher).mock.calls[0]!;
    const requested = new URL(String(url));
    expect(requested.pathname).toBe("/api/matches/match%2Fone/join-info");
    expect(requested.searchParams.get("token")).toBe("join-token");
    expect(init).toMatchObject({
      cache: "no-store",
      credentials: "include",
      signal: abort,
    });
  });

  it.each([
    [{ matchId: "other", cardPool: "originalset" }, "join_info_match_mismatch"],
    [{ matchId: "one" }, "join_info_card_pool_missing"],
    [{ matchId: "one", cardPool: "all_cards" }, "join_info_card_pool_invalid"],
    [{ code: "invalid_token" }, "invalid_token"],
    [
      {
        code: "server_operation_failed",
        diagnosticCode: "join_info_card_pool_missing",
      },
      "join_info_card_pool_missing",
    ],
    [null, "join_info_response_invalid"],
  ])(
    "rejects unusable metadata without borrowing a local pool: %j",
    async (body, code) => {
      await expect(
        fetchJoinCardPool("one", "token", signal(), responder(body)),
      ).rejects.toMatchObject({ code, owner: "match_join_info" });
    },
  );

  it("rejects an unsuccessful HTTP response even with a plausible body", async () => {
    await expect(
      fetchJoinCardPool(
        "one",
        "token",
        signal(),
        responder({ matchId: "one", cardPool: "originalset" }, 503),
      ),
    ).rejects.toMatchObject({ code: "join_info_request_failed" });
  });

  it("supports tokenless open-LAN metadata and rejects malformed JSON", async () => {
    const fetcher = responder({
      matchId: "one",
      cardPool: "originalset_proteus",
      rulesFormatId: "unlimited",
      rulesFormatRevision: "classic-2026-12-06",
    });
    await expect(
      fetchJoinCardPool("one", "", signal(), fetcher),
    ).resolves.toEqual({
      cardPool: "originalset_proteus",
      rulesFormatId: "unlimited",
    });
    expect(
      new URL(String(vi.mocked(fetcher).mock.calls[0]![0])).searchParams.has(
        "token",
      ),
    ).toBe(false);
    const malformed = vi.fn(
      async () => new Response("{"),
    ) as unknown as typeof fetch;
    await expect(
      fetchJoinCardPool("one", "", signal(), malformed),
    ).rejects.toMatchObject({ code: "join_info_response_invalid" });
  });
});

describe("invitation pool polling", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function validResponse() {
    return Response.json({
      matchId: "one",
      cardPool: "originalset",
      rulesFormatId: "unlimited",
      rulesFormatRevision: "classic-2026-12-06",
    });
  }

  it("skips ticks during a slow request and polls again after it completes", async () => {
    let finish!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => {
      finish = resolve;
    });
    const fetcher = vi
      .fn<typeof fetch>()
      .mockReturnValueOnce(pending)
      .mockResolvedValueOnce(validResponse());
    const publish = vi.fn();
    const stop = beginJoinCardPoolPolling("one", "", publish, fetcher);
    await vi.advanceTimersByTimeAsync(199);
    expect(fetcher).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(fetcher).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(14800);
    expect(fetcher).toHaveBeenCalledOnce();
    finish(validResponse());
    await vi.advanceTimersByTimeAsync(5000);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(publish).toHaveBeenCalledTimes(2);
    stop();
  });

  it("keeps the failure code and recovers at the next tick", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ code: "invalid_token" }))
      .mockResolvedValueOnce(validResponse());
    const publish = vi.fn();
    const stop = beginJoinCardPoolPolling("one", "token", publish, fetcher);
    await vi.advanceTimersByTimeAsync(200);
    expect(publish).toHaveBeenCalledWith({
      matchId: "one",
      token: "token",
      error: { owner: "match_join_info", code: "invalid_token" },
    });
    await vi.advanceTimersByTimeAsync(4800);
    expect(publish).toHaveBeenLastCalledWith({
      matchId: "one",
      token: "token",
      cardPool: "originalset",
      rulesFormatId: "unlimited",
    });
    stop();
  });

  it("cancels the initial and recurring timers before any request", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const stop = beginJoinCardPoolPolling("one", "", vi.fn(), fetcher);
    stop();
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(5000);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each(["success", "failure"])(
    "ignores a late %s after the invitation token changes",
    async (outcome) => {
      let finish!: (response: Response) => void;
      const pending = new Promise<Response>((resolve) => {
        finish = resolve;
      });
      const fetcher = vi
        .fn<typeof fetch>()
        .mockReturnValueOnce(pending)
        .mockResolvedValueOnce(Response.json({
          matchId: "one", cardPool: "proteus",
          rulesFormatId: "revised_constructed", rulesFormatRevision: "classic-2026-12-06",
        }));
      const publish = vi.fn();
      const stop = beginJoinCardPoolPolling("one", "old", publish, fetcher);
      await vi.advanceTimersByTimeAsync(200);
      stop();
      expect(fetcher.mock.calls[0]![1]?.signal?.aborted).toBe(true);
      const stopNew = beginJoinCardPoolPolling("one", "new", publish, fetcher);
      await vi.advanceTimersByTimeAsync(200);
      expect(publish).toHaveBeenCalledWith(
        expect.objectContaining({
          matchId: "one", token: "new", cardPool: "proteus", rulesFormatId: "revised_constructed",
        }),
      );
      finish(outcome === "success" ? validResponse() : Response.json(null));
      await vi.advanceTimersByTimeAsync(0);
      expect(publish).toHaveBeenCalledOnce();
      expect(publish).toHaveBeenLastCalledWith({
        matchId: "one", token: "new", cardPool: "proteus", rulesFormatId: "revised_constructed",
      });
      stopNew();
    },
  );
});
