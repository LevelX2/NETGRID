import { publicInstallationOf } from "../../../engine/src/game/state/public-installation";
import { hiddenVisibleCardId } from "../../../engine/src/game/view/hidden-card-slot";
import { expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  apply,
  applyChoice,
  onrV1Game,
  toRunnerTurn,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addInstalledRunnerProgramForTest,
  addRezzedCorpRootForTest,
} from "../../../engine/src/test-fixtures/index-test-helpers";
import { nativeInput } from "../../../../tests/maintenance-window/final-support/fixture";
function fixture(override: boolean) {
  let s = toRunnerTurn(onrV1Game("native-cross-fort-program-preservation"));
  s.runner.credits = 20;
  s.corp.credits = 20;
  s.runner.memoryLimit = 8;
  const source = addInstalledRunnerProgramForTest(s, 274, "shredder");
  const dreff = addRezzedCorpRootForTest(s, 570, "hq", "dreff");
  const target = addCorpCardToHqForTest(s, 103, "temporary");
  s = apply(s, "runner", (a) =>
    override
      ? a.type === "activated_card_ability" && a.source === source
      : a.type === "start_run" && a.payload?.serverId === "hq",
  );
  s = applyChoice(
    s,
    "corp",
    s.pendingChoice!.options.find((o) => o.value === target)!.id,
  );
  if (s.activeSide === "corp" && !s.pendingChoice)
    s = apply(s, "corp", (a) => a.type === "continue_run");
  expect(s.run).toMatchObject({
    attackedServerId: override ? "archives" : "hq",
    phase: "encounter_ice",
    position: { kind: "ice", serverId: "hq" },
    encounteredIceId: target,
  });
  return { s, target, dreff };
}
it.each([false, true])(
  "keeps native temporary encounter quote honest across an access override: %s",
  (override) => {
    const f = fixture(override),
      before = hashState(f.s);
    const actions = getLegalActions(f.s, "runner").filter(
      (a) => a.runnerProgramPreservationQuote,
    );
    expect(actions.length).toBeGreaterThan(0);
    for (const a of actions) {
      const q = a.runnerProgramPreservationQuote!;
      if (override)
        expect(q).toMatchObject({
          complete: false,
          reason: "continuation_geometry_unmodeled",
        });
      else expect(q).toMatchObject({ complete: true });
      expect(q.sourceCardInstanceId).toBe(f.target);
    }
    expect(f.s.specialZones?.setAside).toContain(f.target);
    const targetRef = hiddenVisibleCardId(f.s, f.target);
    const dreffRef = publicInstallationOf(f.s, f.dreff);
    const input = nativeInput(f.s, "runner");
    expect(
      input.legalActions
        .filter((a) => a.runnerProgramPreservationQuote)
        .map((a) => a.runnerProgramPreservationQuote),
    ).toEqual(
      actions.map((a) => {
        const q = a.runnerProgramPreservationQuote!;
        if (!q.complete) return { ...q, sourceCardInstanceId: targetRef };
        return {
          ...q,
          sourceCardInstanceId: targetRef,
          outcomes: q.outcomes.map((outcome) => ({
            ...outcome,
            after: {
              ...outcome.after,
              servers: outcome.after.servers.map((server) => ({
                ...server,
                ice: server.ice.map((card) => ({
                  ...card,
                  instanceId:
                    card.instanceId === f.target ? targetRef : card.instanceId,
                })),
                root: server.root.map((card) => ({
                  ...card,
                  instanceId:
                    card.instanceId === f.dreff
                      ? dreffRef
                      : card.instanceId === f.target
                        ? targetRef
                        : card.instanceId,
                })),
              })),
            },
          })),
        };
      }),
    );
    expect(getPlayerView(f.s, "runner").run?.accessServerOverride).toBe(
      override ? "hq" : undefined,
    );
    expect(hashState(f.s)).toBe(before);
    const paid = actions.find(
      (a) => a.runnerProgramPreservationQuote?.payment === 1,
    )!;
    expect(paid).toBeDefined();
    const next = apply(f.s, "runner", (a) => a.actionId === paid.actionId);
    expect(validateGameState(next)).toEqual({ ok: true, errors: [] });
    expect(next.corp.archives).toContain(f.target);
    const replay = replayEvents(f.s, next.eventLog.slice(f.s.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(next));
  },
);
