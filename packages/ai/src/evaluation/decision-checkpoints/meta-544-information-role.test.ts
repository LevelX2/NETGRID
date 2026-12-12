import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "./runtime-checkpoint";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { evaluateRunnerHandDevelopment } from "../../runner/hand-development/hand-development-evaluation";
import { buildActionSemanticCandidates } from "../../action-semantic-candidate";
import { visibleSourceDefinitionsByInstanceId } from "../../runtime/visible-source-definitions";

it.each([
  [1, 76, "useful_now"],
  [4, 53, "none"],
  [7, 48, "useful_now"],
] as const)(
  "classifies the actual information need from public targets in G%i/D%i",
  (game, index, informationNeed) => {
    const fixture = readCompactReplay(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-544-r1-g${game}-d${index}-information-role.json`,
        import.meta.url,
      ),
    ) as {
      input: AiDecisionInputWithDeckCapabilities;
      runtime: AiRuntimeCheckpointV1;
    };
    const input = fixture.input;
    const unchanged = structuredClone(input);
    const observed = evaluateRunnerHandDevelopment({
      input,
      actionCandidates: buildActionSemanticCandidates({
        legalActions: input.legalActions,
        visibleSourceDefinitionsByInstanceId:
          visibleSourceDefinitionsByInstanceId(input.playerView),
      }),
      deckCapabilities: input.ownDeckCapabilities!,
      strategicIntent: input.ownRunnerStrategicIntent!,
    });
    expect(observed.find((e) => e.definitionId === 36)).toMatchObject({
      developmentRole: "access_payoff",
      currentNeed: informationNeed,
    });
    expect(input).toEqual(unchanged);
    if (game === 1)
      expect(observed.find((e) => e.definitionId === 37)).toMatchObject({
        developmentRole: "access_payoff",
        currentNeed: "none",
      });
    if (game === 7) {
      expect(
        input.playerView.servers.flatMap((s) => s.ice).some((c) => !c.known),
      ).toBe(false);
      expect(
        input.playerView.servers.flatMap((s) => s.root).some((c) => !c.known),
      ).toBe(true);
    }
    if (game === 4) {
      // The no-need control also checks observable rejection. The useful
      // classifications do not prescribe an unrelated global coverage/draw head.
      resetResidentPlanPortfolioMemory();
      restoreAiRuntimeCheckpoint(
        input,
        input.ownDeckSnapshot!.deckSnapshotId,
        fixture.runtime,
      );
      const decision = chooseAiAction(input);
      const action = input.legalActions.find(
        (a) => a.actionId === decision.actionId,
      )!;
      expect(action).toBeDefined();
      expect(
        visibleSourceDefinitionsByInstanceId(input.playerView)[action.source],
      ).not.toBe(36);
      expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
      expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
        actionId: action.actionId,
        stateVersion: input.playerView.stateVersion,
      });
    }
  },
);
