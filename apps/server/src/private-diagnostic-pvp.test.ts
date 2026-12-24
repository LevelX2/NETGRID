import { getLegalActions, hashState } from "@netgrid/engine";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AccountMatchStatisticsService } from "./account-statistics";
import { InMemoryMatchStorage, MultiplayerService } from "./multiplayer";
import { configuredPrivateDiagnostics } from "./private-diagnostic-config";
import type { DiagnosticEnvelope } from "./private-diagnostic-consent";

const delivered = vi.hoisted(() => [] as DiagnosticEnvelope[]);
const transport = vi.hoisted(() => ({
  send: undefined as
    | ((envelope: DiagnosticEnvelope) => Promise<"stored" | "queued">)
    | undefined,
}));
vi.mock("./private-diagnostic-sink", () => ({
  createPrivateDiagnosticSink: () => async (envelope: DiagnosticEnvelope) => {
    delivered.push(structuredClone(envelope));
    return transport.send ? await transport.send(envelope) : "stored";
  },
  expireDiagnosticOutbox: async () => {},
}));

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  delivered.splice(0);
  transport.send = undefined;
  vi.restoreAllMocks();
});

async function fixture() {
  const storage = new InMemoryMatchStorage();
  const service = new MultiplayerService(storage, {
    allowHiddenInfoUndo: true,
  });
  const stats = new AccountMatchStatisticsService();
  const diagnostics = configuredPrivateDiagnostics(service, stats, {
    NETGRID_PRIVATE_DIAGNOSTICS: "enabled",
    NETGRID_DIAGNOSTIC_RECIPIENT_ID: "pvp-fixture",
    NETGRID_DIAGNOSTIC_RECIPIENT_LABEL: "PvP Fixture",
    NETGRID_DIAGNOSTIC_OUTBOX: "/not-used-synthetic-pvp-sink",
  })!;
  cleanups.push(
    () => diagnostics.close(),
    () => service.closeStorage(),
  );
  const setup = async () => {
    const pair = {
      runnerDeckSnapshotId: "random_standard",
      corpDeckSnapshotId: "random_standard",
    };
    const created = await service.createMatch({
      hostSide: "runner",
      isPublic: false,
      participantADecks: pair,
      participantBDecks: pair,
    });
    const matchId = created.matchId;
    const token = new URL(created.joinUrl!).searchParams.get("joinToken")!;
    const joined = await service.joinMatch(matchId, { token });
    if ("error" in joined) throw Error(joined.error.code);
    const actor = {
      runner: {
        accountId: "runner-account-fixture",
        seatToken: created.hostSessionToken,
      },
      corp: {
        accountId: "corp-account-fixture",
        seatToken: joined.sessionToken,
      },
    } as const;
    await stats.bindAuthenticatedParticipant({
      accountId: actor.runner.accountId,
      matchId,
      participantSlot: "player_a",
      bindingSource: "authenticated_create",
    });
    await stats.bindAuthenticatedParticipant({
      accountId: actor.corp.accountId,
      matchId,
      participantSlot: "player_b",
      bindingSource: "authenticated_join",
    });
    return { matchId, actor };
  };
  const { matchId, actor } = await setup();
  const loaded = async () => (await storage.load(matchId))!;
  const open = async (side: "runner" | "corp") => {
    const current = await loaded();
    return diagnostics.command(
      {
        action: "open",
        matchId,
        side,
        area: side === "runner" ? "game" : "match",
        stateVersion: current.gameState.stateVersion,
        matchVersion: current.match.matchVersion,
        client:
          side === "runner"
            ? { language: "de", environment: "desktop", online: true }
            : { language: "fr", environment: "mobile", online: false },
      },
      actor[side],
    );
  };
  const submit = (
    side: "runner" | "corp",
    reference: string,
    scopes = ["full"],
  ) =>
    diagnostics.command(
      {
        action: "submit",
        reference,
        scopes,
        recipientId: diagnostics.policy.recipientId,
        policyVersion: diagnostics.policy.policyVersion,
      },
      actor[side],
    );
  const withdraw = (side: "runner" | "corp", reference: string) =>
    diagnostics.command(
      {
        action: "withdraw",
        reference,
        recipientId: diagnostics.policy.recipientId,
        policyVersion: diagnostics.policy.policyVersion,
      },
      actor[side],
    );
  const play = async (kind: "first_choice" | "mandatory_draw") => {
    const record = await loaded();
    const side = record.gameState.activeSide;
    const action = getLegalActions(record.gameState, side).find(
      (candidate) =>
        candidate.type ===
        (kind === "first_choice" ? "resolve_choice" : "mandatory_draw"),
    );
    if (!action) throw Error("missing_fixture_action");
    const result = await service.submitAction({
      matchId,
      side,
      sessionToken: actor[side].seatToken,
      actionId: action.actionId,
      clientKnownMatchVersion: record.match.matchVersion,
      clientKnownStateVersion: record.gameState.stateVersion,
      idempotencyKey: "fixture-pvp:" + record.gameState.stateVersion,
      ...(kind === "first_choice"
        ? {
            selectedChoices: {
              choiceId: record.gameState.pendingChoice!.choiceId,
              selectedOptionIds: ["keep"],
            },
          }
        : {}),
    });
    expect(result.ok).toBe(true);
  };
  return {
    storage,
    service,
    stats,
    diagnostics,
    matchId,
    actor,
    loaded,
    open,
    submit,
    withdraw,
    setup,
    play,
  };
}

function fullReports() {
  return delivered.filter((payload) => payload.scopes.includes("full"));
}

describe("private PvP diagnostics with real match and account services", () => {
  it.each(["runner", "corp"] as const)(
    "shares one private position when %s opens and approves first",
    async (first) => {
      const second = first === "runner" ? "corp" : "runner";
      const f = await fixture();
      const before = await f.loaded();
      const fromFirst = await f.open(first);
      const fromSecond = await f.open(second);
      expect(fromFirst).toMatchObject({
        available: { full: true },
        fullRequiresBoth: true,
      });
      expect(fromSecond.reference).toBe(fromFirst.reference);
      expect(JSON.stringify(fromFirst)).not.toContain(before.gameState.seed);
      expect(JSON.stringify(fromSecond)).not.toContain(
        f.actor[first].seatToken,
      );
      expect(
        f.diagnostics.publicContext(fromFirst.reference, f.actor[first])?.facts,
      ).toMatchObject({ side: first, turn: 1 });
      expect(
        f.diagnostics.publicContext(fromSecond.reference, f.actor[second])
          ?.facts,
      ).toMatchObject({ side: second, turn: 1 });
      expect(
        f.diagnostics.publicContext(fromFirst.reference, {
          accountId: "outsider",
        }),
      ).toBeUndefined();
      await expect(
        f.diagnostics.command(
          {
            action: "submit",
            reference: fromFirst.reference,
            scopes: ["full"],
            recipientId: f.diagnostics.policy.recipientId,
            policyVersion: f.diagnostics.policy.policyVersion,
          },
          { accountId: "outsider", seatToken: f.actor[first].seatToken },
        ),
      ).rejects.toThrow("diagnostic_request_rejected");
      expect(
        await f.submit(first, fromFirst.reference, ["full", "technical"]),
      ).toMatchObject({ status: "awaiting_consent" });
      expect(fullReports()).toHaveLength(0);
      expect(
        await f.submit(second, fromSecond.reference, ["technical", "full"]),
      ).toMatchObject({ status: "stored" });
      await Promise.all([
        f.submit(first, fromFirst.reference, ["full", "technical"]),
        f.submit(second, fromSecond.reference, ["full", "technical"]),
      ]);
      expect(fullReports()).toHaveLength(1);
      expect(fullReports()[0]?.game).toMatchObject({
        expectedStateHash: hashState(before.gameState),
        failedAttempt: { source: "missing" },
      });
      const technical = delivered.filter((payload) =>
        payload.scopes.includes("technical"),
      );
      expect(technical).toHaveLength(2);
      expect(technical.map((x) => x.deliveryId)[0]).not.toBe(
        technical.map((x) => x.deliveryId)[1],
      );
      expect(technical.map((x) => x.technical)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            side: "runner",
            language: "de",
            environment: "desktop",
            online: true,
          }),
          expect.objectContaining({
            side: "corp",
            language: "fr",
            environment: "mobile",
            online: false,
          }),
        ]),
      );
      expect(
        technical.every((x) => x.reference === fromFirst.reference && !x.game),
      ).toBe(true);
      expect(JSON.stringify(technical)).not.toContain(before.gameState.seed);
      expect(await f.loaded()).toEqual(before);
    },
  );

  it("allows concurrent opens and approvals with one shared full delivery", async () => {
    const f = await fixture();
    const [a, b] = await Promise.all([f.open("runner"), f.open("corp")]);
    expect(a.reference).toBe(b.reference);
    await Promise.all([
      f.submit("runner", a.reference),
      f.submit("corp", b.reference),
    ]);
    expect(fullReports()).toHaveLength(1);
  });

  it("honours withdrawal during final live validation, before egress begins", async () => {
    const f = await fixture();
    const [a, b] = await Promise.all([f.open("runner"), f.open("corp")]);
    await f.submit("runner", a.reference);
    const read = f.stats.bindingsForMatch.bind(f.stats);
    let entered!: () => void, resume!: () => void;
    const waiting = new Promise<void>((resolve) => {
      entered = resolve;
    });
    const continueRead = new Promise<void>((resolve) => {
      resume = resolve;
    });
    let reads = 0;
    vi.spyOn(f.stats, "bindingsForMatch").mockImplementation(async (id) => {
      if (++reads === 2) {
        entered();
        await continueRead;
      }
      return read(id);
    });
    const pending = f.submit("corp", b.reference);
    const rejected = expect(pending).rejects.toThrow(
      "diagnostic_request_rejected",
    );
    await waiting;
    await f.withdraw("runner", a.reference);
    resume();
    await rejected;
    expect(fullReports()).toHaveLength(0);
    await f.submit("runner", a.reference);
    expect(fullReports()).toHaveLength(1);
  });

  it("rejects prior approval after the second account's actual binding changes", async () => {
    const f = await fixture();
    const [a, b] = await Promise.all([f.open("runner"), f.open("corp")]);
    await f.submit("corp", b.reference);
    await f.stats.releaseLobbyJoiner(f.matchId);
    await f.stats.bindAuthenticatedParticipant({
      accountId: "replacement-account",
      matchId: f.matchId,
      participantSlot: "player_b",
      bindingSource: "authenticated_join",
    });
    await expect(f.submit("runner", a.reference)).rejects.toThrow(
      "diagnostic_request_rejected",
    );
    expect(fullReports()).toHaveLength(0);
  });

  it("a different match cannot inherit a reference and an actual undo invalidates the old read", async () => {
    const f = await fixture();
    await f.play("first_choice");
    await f.play("first_choice");
    await f.play("mandatory_draw");
    const [a, b] = await Promise.all([f.open("runner"), f.open("corp")]);
    await f.submit("corp", b.reference);
    const otherMatch = await f.setup();
    const otherRecord = (await f.storage.load(otherMatch.matchId))!;
    const other = await f.diagnostics.command(
      {
        action: "open",
        matchId: otherMatch.matchId,
        side: "runner",
        area: "game",
        stateVersion: otherRecord.gameState.stateVersion,
        matchVersion: otherRecord.match.matchVersion,
        reference: a.reference,
      },
      otherMatch.actor.runner,
    );
    expect(other.reference).not.toBe(a.reference);
    await expect(
      f.diagnostics.command(
        {
          action: "submit",
          reference: a.reference,
          scopes: ["full"],
          recipientId: f.diagnostics.policy.recipientId,
          policyVersion: f.diagnostics.policy.policyVersion,
        },
        otherMatch.actor.runner,
      ),
    ).rejects.toThrow("diagnostic_request_rejected");
    expect(fullReports()).toHaveLength(0);
    const old = await f.loaded();
    const undoRequest = await f.service.requestUndo({
      matchId: f.matchId,
      side: "corp",
      sessionToken: f.actor.corp.seatToken,
      targetEventId: old.eventLog.at(-1)!.eventId,
      clientKnownMatchVersion: old.match.matchVersion,
    });
    if (!undoRequest.ok || !("undoRequest" in undoRequest))
      throw Error(JSON.stringify(undoRequest));
    const undone = await f.service.acceptUndo({
      matchId: f.matchId,
      side: "runner",
      sessionToken: f.actor.runner.seatToken,
      undoRequestId: undoRequest.undoRequest.undoRequestId,
    });
    expect(undone.ok).toBe(true);
    await expect(f.submit("runner", a.reference)).rejects.toThrow(
      "diagnostic_request_rejected",
    );
    const next = await f.open("runner");
    expect(next.reference).not.toBe(a.reference);
    expect(fullReports()).toHaveLength(0);
  });
});

function gate() {
  let signal!: () => void;
  const wait = new Promise<void>((resolve) => {
    signal = resolve;
  });
  return { wait, signal };
}

describe("PvP private diagnostic consent lifecycle", () => {
  it.each(["runner", "corp"] as const)(
    "restores only %s's pending approval and replaces it on technical-only submit",
    async (a) => {
      const b = a === "runner" ? "corp" : "runner";
      const f = await fixture();
      const first = await f.open(a);
      await f.submit(a, first.reference);
      const reopened = await f.open(a);
      const peer = await f.open(b);
      expect(reopened).toMatchObject({
        reference: first.reference,
        status: "awaiting_consent",
        ownFullPending: true,
        scopeStatuses: { full: "awaiting_consent", technical: "not_requested" },
      });
      expect(peer).toMatchObject({
        reference: first.reference,
        status: "awaiting_consent",
        ownFullPending: false,
      });
      expect(await f.submit(a, first.reference, ["technical"])).toMatchObject({
        withdrawnScopes: ["full"],
        ownFullPending: false,
        scopeStatuses: { technical: "stored", full: "not_requested" },
      });
      expect(await f.submit(b, first.reference)).toMatchObject({
        ownFullPending: true,
      });
      expect(fullReports()).toHaveLength(0);
      expect((await f.open(a)).ownFullPending).toBe(false);
      expect((await f.open(b)).ownFullPending).toBe(true);
      expect(await f.submit(a, first.reference)).toMatchObject({
        ownFullPending: false,
        withdrawnScopes: [],
        scopeStatuses: { full: "stored" },
      });
      expect(fullReports()).toHaveLength(1);
    },
  );

  it("withdraws only the waiting full scope when technical is already passed, and never claims it twice", async () => {
    const f = await fixture();
    const a = await f.open("runner");
    await f.submit("runner", a.reference, ["technical", "full"]);
    expect(await f.withdraw("runner", a.reference)).toMatchObject({
      withdrawnScopes: ["full"],
      ownFullPending: false,
      scopeStatuses: { technical: "stored", full: "not_requested" },
    });
    expect(await f.withdraw("runner", a.reference)).toMatchObject({
      withdrawnScopes: [],
      scopeStatuses: { technical: "stored", full: "not_requested" },
    });
    await f.open("corp");
    await f.submit("corp", a.reference);
    expect(fullReports()).toHaveLength(0);
  });

  it.each(["stored", "queued"] as const)(
    "cannot withdraw during transport or after it reports %s",
    async (ack) => {
      const f = await fixture();
      const a = await f.open("runner");
      await f.open("corp");
      await f.submit("runner", a.reference);
      const entered = gate(),
        resume = gate();
      transport.send = async (env) => {
        if (env.scopes.includes("full")) {
          entered.signal();
          await resume.wait;
        }
        return ack;
      };
      const pending = f.submit("corp", a.reference);
      try {
        await entered.wait;
        expect(await f.withdraw("runner", a.reference)).toMatchObject({
          withdrawnScopes: [],
          ownFullPending: false,
          scopeStatuses: { full: "sending" },
        });
      } finally {
        resume.signal();
      }
      await pending;
      expect(await f.withdraw("runner", a.reference)).toMatchObject({
        withdrawnScopes: [],
        ownFullPending: false,
        scopeStatuses: { full: ack },
      });
      expect(await f.withdraw("runner", a.reference)).toMatchObject({
        withdrawnScopes: [],
      });
      expect(await f.submit("runner", a.reference)).toMatchObject({
        scopeStatuses: { full: ack },
      });
      expect(fullReports()).toHaveLength(1);
    },
  );

  it("revokes a full retry without claiming an uncertain old receipt was undone", async () => {
    const f = await fixture();
    const a = await f.open("runner");
    await f.open("corp");
    await f.submit("runner", a.reference);
    transport.send = async () => {
      throw Error("synthetic acknowledgement drop");
    };
    expect(await f.submit("corp", a.reference)).toMatchObject({
      scopeStatuses: { full: "transport_failed" },
    });
    expect(await f.withdraw("runner", a.reference)).toMatchObject({
      withdrawnScopes: ["full"],
      ownFullPending: false,
      scopeStatuses: { full: "transport_failed" },
    });
    expect(await f.withdraw("runner", a.reference)).toMatchObject({
      withdrawnScopes: [],
    });
    await f.submit("corp", a.reference);
    expect(fullReports()).toHaveLength(1);
    transport.send = undefined;
    expect(await f.submit("runner", a.reference)).toMatchObject({
      scopeStatuses: { full: "stored" },
    });
    expect(fullReports()).toHaveLength(2);
    expect(fullReports()[0]).toEqual(fullReports()[1]);
  });

  it("technical-only cancels the full scope before either wait on transport or the peer's final check resolves", async () => {
    const f = await fixture();
    const a = await f.open("runner");
    await f.open("corp");
    await f.submit("runner", a.reference);
    const read = f.stats.bindingsForMatch.bind(f.stats);
    const check = gate(),
      releaseCheck = gate(),
      send = gate(),
      releaseSend = gate();
    let reads = 0;
    vi.spyOn(f.stats, "bindingsForMatch").mockImplementation(async (id) => {
      if (++reads === 2) {
        check.signal();
        await releaseCheck.wait;
      }
      return read(id);
    });
    transport.send = async (env) => {
      if (env.scopes.includes("technical")) {
        send.signal();
        await releaseSend.wait;
      }
      return "stored";
    };
    const peer = f.submit("corp", a.reference);
    const stopped = expect(peer).rejects.toThrow("diagnostic_request_rejected");
    let own: ReturnType<typeof f.submit> | undefined;
    try {
      await check.wait;
      own = f.submit("runner", a.reference, ["technical"]);
      await send.wait;
      releaseCheck.signal();
      await stopped;
      expect(fullReports()).toHaveLength(0);
    } finally {
      releaseCheck.signal();
      releaseSend.signal();
    }
    expect(await own).toMatchObject({
      withdrawnScopes: ["full"],
      ownFullPending: false,
    });
  });

  it("cancels the newer asynchronous full approval before its initial seat validation returns", async () => {
    const f = await fixture();
    const a = await f.open("runner");
    await f.open("corp");
    const find = f.stats.bindingsForMatch.bind(f.stats);
    const check = gate(),
      release = gate();
    vi.spyOn(f.stats, "bindingsForMatch").mockImplementationOnce(async (id) => {
      check.signal();
      await release.wait;
      return find(id);
    });
    const first = f.submit("runner", a.reference, ["technical", "full"]);
    const prevented = expect(first).rejects.toThrow(
      "diagnostic_request_rejected",
    );
    try {
      await check.wait;
      expect(await f.withdraw("runner", a.reference)).toMatchObject({
        withdrawnScopes: ["technical", "full"],
        ownFullPending: false,
        scopeStatuses: { technical: "not_requested", full: "not_requested" },
      });
    } finally {
      release.signal();
    }
    await prevented;
    await f.submit("corp", a.reference);
    expect(delivered).toHaveLength(0);
  });
});
