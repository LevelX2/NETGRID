import { describe, it, expect, vi } from "vitest";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import {
  IssueReporter,
  githubPublisher,
  configuredIssueReporter,
  createIssueReference,
  isIssueReference,
  type IssueContext,
} from "./issue-reporter";

const example = {
  area: "game",
  confirmed: true,
  text: "Credits werden doppelt angezeigt",
  webBuild: "12214",
  matchVersion: 42,
  stateVersion: 41,
};
describe("GitHub issue delivery", () => {
  it("reports an uncaught crash only after restart and never forwards exception data", async () => {
    const file = join(tmpdir(), randomUUID() + ".sqlite");
    const post = vi.fn(async () => 17);
    const oldListeners = new Set(process.listeners("uncaughtExceptionMonitor"));
    const first = new IssueReporter(file, "12214", post);
    first.monitor();
    const handler = process
      .listeners("uncaughtExceptionMonitor")
      .find((fn) => !oldListeners.has(fn));
    try {
      expect(handler).toBeDefined();
      handler!(
        new Error("secret stack and private game state"),
        "uncaughtException",
      );
      expect(post).not.toHaveBeenCalled();
    } finally {
      first.close();
    }
    for (const build of ["12215", "12216"]) {
      const restarted = new IssueReporter(file, build, post);
      restarted.monitor();
      await new Promise((resolve) => setImmediate(resolve));
      restarted.close();
    }
    expect(post).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(post.mock.calls)).toContain(
      "process_exception · Build 12214",
    );
    expect(JSON.stringify(post.mock.calls)).not.toContain("secret");
  });
  it("keeps claims through concurrent submissions, restarts and ambiguous timeouts", async () => {
    const file = join(tmpdir(), randomUUID() + ".sqlite");
    const post = vi.fn(async () => 23);
    let store = new IssueReporter(file, "12214", post);
    const first = store.manual(example, "privateAccount");
    expect((await store.manual(example, "other")).status).toBe("unconfirmed");
    expect(await first).toEqual({ status: "published", number: 23 });
    store.close();
    store = new IssueReporter(file, "12214", post);
    expect(
      await store.manual(
        {
          ...example,
          text: " credits    werden DOPPELT angezeigt ",
          matchVersion: 44,
        },
        "other",
      ),
    ).toEqual({ status: "duplicate", number: 23 });
    expect(post).toHaveBeenCalledTimes(1);
    store.close();
  });
  it("does not feed reporting failures back into the queue or expose diagnostic text", async () => {
    let time = 900000000;
    const post = vi.fn(async () => {
      throw Error("private diagnostic");
    });
    const store = new IssueReporter(":memory:", "10", post, () => time);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      for (const code of [
        "wrong_session",
        "stale_action",
        "cancelled",
        "disconnect",
        "issue_unconfirmed",
        "invalid_move",
      ])
        store.automatic(code);
      expect(post).not.toHaveBeenCalled();
      for (let i = 0; i < 100; i++) store.automatic("ai_decision_failed");
      await new Promise((resolve) => setImmediate(resolve));
      time += 86400000 * 9;
      store.automatic("ai_decision_failed");
      expect(post).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(error.mock.calls)).not.toContain("private");
    } finally {
      error.mockRestore();
      store.close();
    }
  });
  it("separates automatic reports by failure site and joins a running delivery", async () => {
    let time = 900000000;
    let release!: (number: number) => void;
    const post = vi
      .fn(async (_draft: { title: string; body: string }) => 24)
      .mockImplementationOnce(
        () => new Promise<number>((resolve) => (release = resolve)),
      );
    const store = new IssueReporter(":memory:", "10", post, () => time);
    const report = (failureSite: string) =>
      store.automatic("ai_decision_failed", { failureSite });
    try {
      const running = report("0123abcd");
      const retry = report("0123abcd");
      release(23);
      expect(await running).toEqual({ status: "published", number: 23 });
      expect(await retry).toEqual({ status: "published", number: 23 });
      time += 61000;
      expect(await report("4567abcd")).toEqual({
        status: "published",
        number: 24,
      });
      expect(await report("0123abcd")).toEqual({
        status: "duplicate",
        number: 23,
      });
      expect(post).toHaveBeenCalledTimes(2);
      expect(post.mock.calls[1]![0].body).toContain("Fehlerstelle: 4567abcd");
      await store.automatic("action_exception", { failureSite: "PRIVATE" });
      expect(JSON.stringify(post.mock.calls)).not.toContain("PRIVATE");
      expect(store.automatic("wrong_session")).toBeUndefined();
    } finally {
      store.close();
    }
  });
  it("enforces global and per-account budgets, also across different errors", async () => {
    let time = 1000000000;
    const post = vi.fn(async () => 12);
    const store = new IssueReporter(":memory:", "1", post, () => time);
    const send = (num: number, user = "one") =>
      store.manual({ ...example, text: example.text + num }, user);
    expect((await send(1)).status).toBe("published");
    expect((await send(2, "two")).status).toBe("limit");
    time += 61000;
    expect((await send(2)).status).toBe("limit");
    for (let i = 2; i <= 6; i++) {
      time += 610000;
      expect((await send(i)).status).toBe("published");
    }
    time += 610000;
    expect((await send(7, "other")).status).toBe("limit");
    time += 86400000;
    expect((await send(7)).status).toBe("published");
    store.close();
  });
  it("accepts only explicitly confirmed feedback and classifies it without additional data", async () => {
    const post = vi.fn(async (_draft: { title: string; body: string }) => 23);
    const store = new IssueReporter(":memory:", "12", post);
    const feedback = { ...example, kind: "feedback" };
    try {
      for (const payload of [
        { ...feedback, confirmed: false },
        { ...feedback, kind: ["feedback"] },
        { ...feedback, kind: "feedback\nsecret" },
        { ...feedback, text: "This contains @personal_data" },
      ]) {
        expect(await store.manual(payload, "private")).toEqual({
          status: "invalid",
        });
      }
      expect(post).not.toHaveBeenCalled();
      expect(
        await store.manual({ ...feedback, privateNote: "private" }, "private"),
      ).toEqual({ status: "published", number: 23 });
      const draft = post.mock.calls[0]![0];
      expect(draft.title).toContain("Beta-Feedback · Build 12");
      expect(draft.body).toContain(feedback.text);
      expect(JSON.stringify(draft)).not.toContain("private");
      expect(await store.manual(example, "private")).toEqual({
        status: "duplicate",
        number: 23,
      });
      expect(post).toHaveBeenCalledTimes(1);
    } finally {
      store.close();
    }
  });
  it("rejects links, tokens and unconfirmed submissions, and projects known fields only", async () => {
    const published: unknown[] = [];
    const store = new IssueReporter(":memory:", "12", async (draft) => {
      published.push(draft);
      return 1;
    });
    for (const input of [
      { confirmed: false },
      { area: undefined },
      { area: "constructor" },
      { area: "options\nprivate" },
      { area: ["play"] },
      { text: "short" },
      { stateVersion: -1 },
      { webBuild: "secret" },
      ...[
        "https://example.org",
        "#123 @someone",
        "a".repeat(43),
        "token=secret",
      ].map((text) => ({ text })),
    ]) {
      expect(
        (await store.manual({ ...example, ...input }, "private")).status,
      ).toBe("invalid");
    }
    expect(published).toHaveLength(0);
    await store.manual(
      {
        ...example,
        seed: "private",
        matchId: "private",
        gameState: "private",
        title: "private",
      },
      "private",
    );
    expect(JSON.stringify(published)).not.toContain("private");
    expect(JSON.stringify(published)).toContain("Bereich · Aktives Spiel");
    expect(JSON.stringify(published)).toContain("state version 41");
    expect(JSON.stringify(published)).toContain(
      "Web build 12214 (vom Client gemeldet)",
    );
    store.close();
  });
  it("publishes only allowlisted facts and links automatic and consented reports without exposing dedupe material", async () => {
    let now = Date.parse("2026-01-02T03:04:05.000Z");
    const reference = createIssueReference();
    expect(isIssueReference(reference)).toBe(true);
    expect(createIssueReference()).not.toBe(reference);
    const post = vi.fn(async (_draft: { title: string; body: string }) => 23);
    const store = new IssueReporter(":memory:", "12", post, () => now);
    const facts = {
      occurredAt: "2026-01-02T03:04:00.000Z",
      area: "game",
      webBuild: "13",
      engineBuild: "14",
      catalogBuild: "15",
      mode: "human_runner_vs_corp_ai",
      side: "runner",
      turn: 8,
      phase: "runner_action_phase",
      stateVersion: 71,
      matchVersion: 81,
      lastPublicAction: "gain_credit",
      errorClass: "ai_decision_failed",
      matchId: "private-match",
      seatId: "private-seat",
      accountId: "private-account",
      eventId: "private-event",
      pid: 98765,
      hiddenCard: "private-card",
      rawStack: "private-stack",
    } as const;

    try {
      store.automatic("ai_decision_failed", {
        reference,
        facts,
        privateReportStatus: "awaiting_consent",
      });
      await new Promise((resolve) => setImmediate(resolve));
      now += 61000;
      expect(
        (
          await store.manual(
            {
              ...example,
              reference: createIssueReference(),
              privateReportStatus: "transport_failed",
            },
            "private-account",
            { reference, facts, privateReportStatus: "stored" },
          )
        ).status,
      ).toBe("published");
      expect(post).toHaveBeenCalledTimes(2);
      const automatic = post.mock.calls[0]![0];
      const manual = post.mock.calls[1]![0];
      for (const draft of [automatic, manual]) {
        for (const value of [
          reference,
          "2026-01-02T03:04:00.000Z",
          "Bereich · Aktives Spiel",
          "Web build 13",
          "Server build 12",
          "Engine build 14",
          "Katalogstand (Server): fnv1a:",
          "human_runner_vs_corp_ai",
          "Seite: runner",
          "Zug: 8",
          "runner_action_phase",
          "state version 71",
          "match version 81",
          "gain_credit",
          "ai_decision_failed",
        ])
          expect(draft.body).toContain(value);
        expect(JSON.stringify(draft)).not.toMatch(
          /private-|98765|<!--|https?:|state version 41/,
        );
      }
      expect(automatic.body).toContain("awaiting_consent");
      expect(automatic.body).not.toContain(example.text);
      expect(manual.body).toContain("stored");
      expect(manual.body).toContain(example.text);
      expect(manual.body).not.toContain("transport_failed");
    } finally {
      store.close();
    }
  });

  it("fails closed on forged references, status, public facts and unapproved text", async () => {
    const post = vi.fn(async (_draft: { title: string; body: string }) => 23);
    const store = new IssueReporter(":memory:", "12", post, () => 900000000);
    const forged = {
      reference: "PRIVATE_MATCH_ID",
      privateReportStatus: "stored",
      facts: {
        occurredAt: "PRIVATE_UTC",
        area: "PRIVATE_AREA",
        webBuild: "PRIVATE_BUILD",
        mode: "PRIVATE_MODE",
        side: "PRIVATE_SIDE",
        turn: "PRIVATE_TURN",
        phase: "PRIVATE_PHASE",
        stateVersion: -1,
        matchVersion: Infinity,
        lastPublicAction: "PRIVATE_ACTION",
        errorClass: "PRIVATE_ERROR",
      },
    } as unknown as IssueContext;
    try {
      expect(
        (
          await store.manual(
            { ...example, confirmed: false },
            "account",
            forged,
          )
        ).status,
      ).toBe("invalid");
      expect(post).not.toHaveBeenCalled();
      expect((await store.manual(example, "account", forged)).status).toBe(
        "published",
      );
      const body = post.mock.calls[0]![0].body;
      expect(body).not.toMatch(/PRIVATE_|stored/);
      const reference = body.match(/Öffentliche Referenz: (.+)$/)?.[1];
      expect(isIssueReference(reference)).toBe(true);
    } finally {
      store.close();
    }
  });

  it("scopes the GitHub App to the NETGRID repository and never follows redirects", async () => {
    const calls: RequestInit[] = [];
    const urls: string[] = [];
    const post = githubPublisher(
      "812",
      () => "app-test",
      async (url, init) => {
        urls.push(String(url));
        calls.push(init!);
        return Response.json(
          calls.length === 1 ? { token: "install-test" } : { number: 91 },
          { status: 201 },
        );
      },
    );
    expect(await post({ title: "demo", body: "demo" })).toBe(91);
    expect(urls).toEqual([
      "https://api.github.com/app/installations/812/access_tokens",
      "https://api.github.com/repos/LevelX2/NETGRID/issues",
    ]);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      repository_ids: [1233333296],
      permissions: { issues: "write" },
    });
    expect(calls.every((r) => r.redirect === "error")).toBe(true);
    expect(new Headers(calls[1]?.headers).get("authorization")).toBe(
      "Bearer install-test",
    );
    expect(
      configuredIssueReporter("local", {} as NodeJS.ProcessEnv),
    ).toBeUndefined();
    expect(() =>
      configuredIssueReporter("local", {
        NETGRID_GITHUB_APP_ID: "123",
      } as NodeJS.ProcessEnv),
    ).toThrow("invalid_issue_config");
  });
});
