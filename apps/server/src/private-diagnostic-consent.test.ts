import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import {
  PrivateDiagnosticConsent,
  type DiagnosticEnvelope,
} from "./private-diagnostic-consent";

const originRef = randomUUID();
const corp = {
  accountId: "account-corp-fixture",
  seatToken: "token-corp-fixture",
};
const runner = {
  accountId: "account-runner-fixture",
  seatToken: "token-runner-fixture",
};
const base = {
  matchId: "fixture-match",
  matchVersion: 9,
  stateVersion: 4,
  area: "game",
};
const POLICY = {
  recipientId: "fixture-analysis",
  recipientLabel: "Fixture Analysis",
  retentionDays: 7,
};
function fixture(two = true) {
  let current = true,
    validMembers = true,
    sensitive = false;
  const deliveries: DiagnosticEnvelope[] = [];
  const sink = vi.fn(async (report: DiagnosticEnvelope) => {
    deliveries.push(structuredClone(report));
    return "stored" as const;
  });
  const control = new PrivateDiagnosticConsent({
    ...POLICY,
    sink,
    verifyApprovals: async (_match, accounts) =>
      validMembers &&
      accounts.every(
        ({ accountId, slot }) =>
          accountId ===
          (slot === "player_a" ? corp.accountId : runner.accountId),
      ),
    capture: async (input) => {
      const actor = input.side === "corp" ? corp : runner;
      if (
        !current ||
        actor.accountId !== input.actorAccountId ||
        input.sessionToken !== actor.seatToken
      )
        return;
      return {
        continuity: "exact-frozen-prefix",
        reference: originRef,
        slot: input.side === "corp" ? "player_a" : "player_b",
        required: two ? ["corp", "runner"] : [input.side],
        side: input.side,
        stateVersion: 4,
        matchVersion: 9,
        game: {
          privateMarker: "SYNTHETIC_HIDDEN_101",
          ...(sensitive ? { sessionToken: "FORBIDDEN" } : {}),
        },
        facts: { stateVersion: 4, matchVersion: 9, side: input.side },
      };
    },
  });
  const open = (side: "corp" | "runner") =>
    control.command(
      { action: "open", ...base, side },
      side === "corp" ? corp : runner,
    );
  const submit = (
    actor: typeof corp,
    scopes: string[],
    reference = originRef,
  ) =>
    control.command(
      {
        action: "submit",
        scopes,
        reference,
        recipientId: POLICY.recipientId,
        policyVersion: control.policy.policyVersion,
      },
      actor,
    );
  const withdraw = (actor: typeof corp) =>
    control.command(
      {
        action: "withdraw",
        reference: originRef,
        recipientId: POLICY.recipientId,
        policyVersion: control.policy.policyVersion,
      },
      actor,
    );
  return {
    control,
    open,
    submit,
    withdraw,
    sink,
    deliveries,
    stale: () => (current = false),
    unbound: () => (validMembers = false),
    secret: () => (sensitive = true),
  };
}
it("keeps all diagnostic data private behind two independently authenticated seats", async () => {
  const f = fixture();
  const a = await f.open("corp"),
    b = await f.open("runner");
  expect(a).toMatchObject({
    reference: b.reference,
    available: { technical: true, full: true },
    fullRequiresBoth: true,
    status: "not_requested",
  });
  expect(JSON.stringify(a)).not.toContain("SYNTHETIC_HIDDEN_101");
  await expect(f.submit(corp, ["full"])).resolves.toMatchObject({
    status: "awaiting_consent",
  });
  expect(f.sink).not.toHaveBeenCalled();
  await expect(f.submit(runner, ["full"])).resolves.toMatchObject({
    status: "stored",
  });
  expect(f.deliveries).toMatchObject([
    {
      reference: a.reference,
      scopes: ["full"],
      game: { privateMarker: "SYNTHETIC_HIDDEN_101" },
    },
  ]);
  expect(
    JSON.stringify(f.control.publicContext(a.reference, corp)),
  ).not.toContain("SYNTHETIC_HIDDEN_101");
  expect(
    f.control.publicContext(a.reference, { accountId: "not-a-participant" }),
  ).toBeUndefined();
  await f.submit(corp, ["full"]);
  expect(f.sink).toHaveBeenCalledTimes(1);
});
it("allows a human's consent against AI and keeps technical scope separately bounded", async () => {
  const f = fixture(false);
  await f.control.command(
    {
      action: "open",
      ...base,
      side: "corp",
      client: {
        language: "de-DE",
        online: false,
        environment: "desktop",
        ipAddress: "SYNTHETIC_IP",
        email: "SYNTHETIC_EMAIL",
      },
    },
    corp,
  );
  await f.submit(corp, ["technical", "full"]);
  expect(f.deliveries.map((x) => x.scopes)).toEqual([["technical"], ["full"]]);
  expect(f.deliveries[0]).toMatchObject({
    technical: { language: "de-DE", online: false, area: "game" },
  });
  expect(JSON.stringify(f.deliveries[0])).not.toMatch(
    /SYNTHETIC_|fixture-match|token-corp/,
  );
});
it("can withdraw the unsent full scope after consenting to a separate technical upload", async () => {
  const f = fixture();
  await f.open("corp");
  await f.open("runner");
  await f.submit(corp, ["technical", "full"]);
  await expect(f.withdraw(corp)).resolves.toMatchObject({
    withdrawnScopes: ["full"],
    ownFullPending: false,
  });
  await f.submit(runner, ["full"]);
  expect(f.deliveries.map((x) => x.scopes)).toEqual([["technical"]]);
});
it("rejects foreign seats, changed consent policy, an invalidated state, and revoked membership", async () => {
  const f = fixture();
  await expect(
    f.control.command({ action: "open", ...base, side: "corp" }, runner),
  ).rejects.toThrow("diagnostic_request_rejected");
  await f.open("corp");
  await f.open("runner");
  await expect(
    f.control.command(
      {
        action: "submit",
        reference: originRef,
        scopes: ["full"],
        recipientId: POLICY.recipientId,
        policyVersion: "stale",
      },
      corp,
    ),
  ).rejects.toThrow("diagnostic_request_rejected");
  await f.submit(corp, ["full"]);
  f.unbound();
  await expect(f.submit(runner, ["full"])).rejects.toThrow(
    "diagnostic_request_rejected",
  );
  f.stale();
  await expect(f.submit(corp, ["full"])).rejects.toThrow(
    "diagnostic_request_rejected",
  );
  expect(f.sink).not.toHaveBeenCalled();
});
it("does not export an unsafe capture and retries an interrupted delivery with the same envelope", async () => {
  const f = fixture(false);
  f.secret();
  expect(await f.open("corp")).toMatchObject({
    available: { full: false, technical: true },
  });
  await expect(f.submit(corp, ["full"])).rejects.toThrow(
    "diagnostic_request_rejected",
  );
  f.sink.mockRejectedValueOnce(Error("offline"));
  await expect(f.submit(corp, ["technical"])).resolves.toMatchObject({
    status: "transport_failed",
  });
  await expect(f.submit(corp, ["technical"])).resolves.toMatchObject({
    status: "stored",
  });
  expect(f.sink.mock.calls[0]![0]).toEqual(f.sink.mock.calls[1]![0]);
});
