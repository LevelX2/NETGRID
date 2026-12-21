import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  stateHashRulesContextFingerprint,
} from "@netgrid/engine";
import { describe, expect, it } from "vitest";
import { validatePrivateDiagnostic } from "./private-diagnostic-local-import";

const build = {
  buildNumber: "123",
  commit: "123456789",
  productVersion: "1.0",
};
const stored = <T>(value: T) => ({ source: "stored" as const, value });
const missing = { source: "missing" as const, reason: "not_recorded" };
const envelope = () => ({
  version: 1,
  reference: "3932fdc3-0ef2-4c7f-8db8-83ef90de99da",
  deliveryId: "7e4f3432-406a-469b-845b-5fa4d3e2d404",
  recipient: "synthetic-support",
  generatedAt: "2026-01-01T00:00:00.000Z",
  scopes: ["technical", "full"],
  technical: { occurredAt: "2026-01-01T00:00:00.000Z", area: "game" },
});
function fixture() {
  const initial = createGameAfterSetup({
    seed: "offline-synthetic-diagnostic",
  });
  const action = getLegalActions(initial, "corp").find(
    (offer) => offer.type === "mandatory_draw",
  );
  if (!action) throw Error("synthetic action missing");
  const applied = applyAction(
    initial,
    {
      matchId: initial.matchId,
      side: action.side,
      actionId: action.actionId,
      clientKnownStateVersion: initial.stateVersion,
    },
    { publicEventsMode: "latest" },
  );
  if (!applied.ok) throw Error("synthetic action failed");
  const target = applied.state;
  const game = {
    compatibility: {
      ...build,
      baseline: target.baseline.rulesVersion,
      rulesFormatRevision: target.rulesFormatRevision,
      rulesFormatId: target.rulesFormatId,
      traceRulesProfile: target.traceRulesProfile ?? null,
      rulesFingerprint: stateHashRulesContextFingerprint(target),
    },
    preErrorState: stored({ ...target, eventLog: [] }),
    expectedStateHash: hashState(target),
    initialState: stored(initial),
    replayPrefix: stored(target.eventLog),
    failedAttempt: stored({
      outcome: "failed",
      stateVersion: 1,
      phase: "decision",
      decision: { action },
      syntheticToken: "omit-this-from-output",
    }),
    aiDecision: missing,
    decks: missing,
  };
  return { ...envelope(), game };
}
describe("private offline diagnostic importer", () => {
  it("verifies the committed event boundary without applying failed attempts or mutating input", () => {
    const input = fixture();
    const before = structuredClone(input);
    const result = validatePrivateDiagnostic(input, input.recipient, build);
    expect(result).toMatchObject({
      status: "verified",
      boundary: { fromVersion: 0, toVersion: 1 },
      failedAttemptExecuted: false,
      provenance: { failedAttempt: "stored", aiDecision: "missing" },
    });
    expect(input).toStrictEqual(before);
    expect(JSON.stringify(result)).not.toContain("omit-this-from-output");
  });
  it("separates technical scope and refuses gameplay outside it", () => {
    const input = { ...envelope(), scopes: ["technical"] };
    expect(validatePrivateDiagnostic(input, input.recipient)).toEqual({
      status: "technical-only",
      gameplay: "not-authorized",
    });
    expect(
      validatePrivateDiagnostic(
        { ...fixture(), scopes: ["technical"] },
        input.recipient,
      ),
    ).toMatchObject({
      code: "game_scope_not_authorized",
    });
    expect(validatePrivateDiagnostic(input, "unrelated-slug")).toMatchObject({
      code: "invalid_envelope",
    });
  });
  it("does not claim replay when build or replay input is unavailable", () => {
    const input = fixture();
    expect(
      validatePrivateDiagnostic(input, input.recipient, {
        ...build,
        buildNumber: "124",
      }),
    ).toMatchObject({
      status: "incomplete",
      code: "build_unavailable_or_mismatch",
      snapshotHashVerified: false,
    });
    expect(
      validatePrivateDiagnostic(
        { ...input, game: { ...input.game, initialState: missing } },
        input.recipient,
        build,
      ),
    ).toMatchObject({
      status: "incomplete",
      code: "missing_replay_input",
      snapshotHashVerified: true,
    });
  });
  it("rejects changed rules, incorrect snapshot hash, broken history and truncated boundary", () => {
    const input = fixture();
    const run = (game: unknown) =>
      validatePrivateDiagnostic({ ...input, game }, input.recipient, build);
    const { game } = input;
    expect(
      run({
        ...game,
        compatibility: { ...game.compatibility, rulesFormatRevision: "wrong" },
      }),
    ).toMatchObject({ code: "rules_context_mismatch" });
    expect(
      run({
        ...game,
        failedAttempt: stored({ outcome: "failed", stateVersion: 99 }),
      }),
    ).toMatchObject({ code: "failed_attempt_boundary_mismatch" });
    expect(run({ ...game, expectedStateHash: "fnv1a:ffffffff" })).toMatchObject(
      { code: "pre_error_state_hash_mismatch" },
    );
    expect(
      run({
        ...game,
        replayPrefix: stored(game.replayPrefix.value.slice(0, -1)),
      }),
    ).toMatchObject({ code: "replay_boundary_mismatch" });
    const tampered = game.replayPrefix.value.map((event) => ({
      ...event,
      stateHashAfter: "fnv1a:ffffffff",
    }));
    expect(run({ ...game, replayPrefix: stored(tampered) })).toMatchObject({
      code: "replay_validation_failed",
    });
  });
});
