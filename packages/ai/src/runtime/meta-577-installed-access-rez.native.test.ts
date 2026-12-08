import { afterEach, describe, expect, it } from "vitest";
import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "./visible-source-definitions";
import { buildCorpAmbushPlanSignals } from "../corp/ambush/corp-ambush-plan-signals";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import {
  accessRezPosition,
  releaseRunWindowFixtures,
} from "../test-fixtures/morph-access-decoy.native.test-support";

afterEach(releaseRunWindowFixtures);
function triggers(
  f: ReturnType<typeof accessRezPosition>,
  reservedScoreCredits = 0,
  input = f.input("corp"),
) {
  return buildCorpAmbushPlanSignals({
    input,
    previous: undefined,
    reservedScoreCredits,
    candidates: buildActionSemanticCandidates({
      legalActions: input.legalActions,
      observerSide: "corp",
      stateVersion: input.playerView.stateVersion,
      visibleSourceDefinitionsByInstanceId:
        visibleSourceDefinitionsByInstanceId(input.playerView),
      cardSemanticProfilesByDefinitionId:
        buildActionCardSemanticProfilesByDefinitionId(),
    }),
  }).filter((s) => s.phase === "trigger" && s.sourceInstanceId === f.source);
}
describe("installed access effect ownership handoff", () => {
  it("discovers the paid current source without a previous Ambush plan", () => {
    const f = accessRezPosition(),
      input = f.input("corp");
    expect(residentPlanPortfolioSnapshot(input)).toBeUndefined();
    const rez = input.legalActions.find(
      (a) => a.type === "rez_card" && a.source === f.source,
    )!;
    expect(rez).toBeDefined();
    expect(triggers(f).map((s) => s.actionIds)).toEqual([[rez.actionId]]);
    expect(triggers(f)[0]?.assignedDomainPlanIds).toEqual([
      "corp.ambush_bluff",
    ]);
  });
  it.each([false, true])(
    "rezzes the current source and the AI completes lethal punishment after Runner trash=%s",
    (trash) => {
      const f = accessRezPosition(),
        chosen = f.decide("corp");
      expect(chosen.action).toMatchObject({
        type: "rez_card",
        source: f.source,
      });
      expect(
        chosen.decision.decisionDebug?.planFirstDecision?.selectedPlan,
      ).toMatchObject({ moduleId: "corp.ambush_and_bluff", phase: "trigger" });
      expect(
        chosen.decision.decisionDebug?.planFirstDecision?.route,
      ).toMatchObject({
        actionId: chosen.action.actionId,
        stateVersion: f.state.stateVersion,
      });
      const before = f.state.corp.credits;
      f.applyDecision(chosen);
      expect(f.state.corp.credits).toBe(before - 1);
      f.perform("access_card", "runner");
      expect(f.state.runner.grip).toHaveLength(1);
      expect(f.state.runner.tags).toBe(1);
      f.perform(trash ? "trash_accessed_card" : "decline_trash", "runner");
      expect(f.state.corp.archives.includes(f.source)).toBe(trash);
      expect(f.state.runner.clicks).toBe(0);
      f.perform("end_turn", "runner");
      f.perform("mandatory_draw", "corp");
      const lethal = f.decide("corp");
      expect(lethal.action.type).toBe("play_operation");
      expect(f.state.cardInstances[lethal.action.source!]!.definitionId).toBe(
        514,
      );
      f.applyDecision(lethal);
      expect(f.state.winner).toBe("corp");
      f.replay();
    },
  );
  it.each([
    { name: "other fort", options: { otherServer: true } },
    { name: "untagged Runner", options: { tags: 0 } },
    { name: "unfunded rez", options: { corpCredits: 0 } },
    { name: "already active source", options: { alreadyRezzed: true } },
  ])(
    "does not claim additional current access damage for $name",
    ({ options }) => {
      const f = accessRezPosition(options);
      expect(triggers(f)).toEqual([]);
      f.replay();
    },
  );
  it("preserves the provided score reserve at the actual paid-rez boundary", () => {
    const f = accessRezPosition();
    expect(triggers(f, 3)).toHaveLength(1);
    expect(triggers(f, 4)).toEqual([]);
  });
  it.each(["wrong_window", "stale_offer"] as const)(
    "rejects inconsistent current trigger bindings: %s",
    (kind) => {
      const f = accessRezPosition();
      expect(triggers(f)).toHaveLength(1);
      const input = structuredClone(f.input("corp"));
      if (kind === "wrong_window")
        input.playerView.run!.position = {
          kind: "ice",
          serverId: "r1",
          iceIndex: 0,
        };
      if (kind === "stale_offer")
        input.legalActions.find(
          (a) => a.type === "rez_card" && a.source === f.source,
        )!.expiresAtStateVersion--;
      expect(triggers(f, 0, input)).toEqual([]);
    },
  );
});
