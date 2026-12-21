import { describe, it, expect, vi } from "vitest";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import {
  IssueReporter,
  githubPublisher,
  configuredIssueReporter,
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
    store.close();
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
