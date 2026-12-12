import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { assertReplayFacts } from "../../test-fixtures/compact-input.test-support";
import { readFileSync } from "node:fs";
import { canonicalCapabilityId, capabilityKey } from "@netgrid/cards";
import { afterEach, expect, it } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../../input-dto";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

afterEach(resetResidentPlanPortfolioMemory);
it("does not demote a real HQ access route to the physical Archives information tier", () => {
  const fixture = JSON.parse(
    readFileSync(
      new URL(
        "./fixtures/deep662-d270-effective-access-priority.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const cp = fixture.checkpoint;
  assertReplayFacts(cp.validation);
  const input: AiDecisionInputWithDeckCapabilities = {
    ...cp.input,
    ...buildAiDecisionInputDto(cp.input),
  };
  restoreAiRuntimeCheckpoint(
    input,
    input.ownDeckSnapshot!.deckSnapshotId,
    cp.runtime,
  );
  const archivedRun = canonicalCapabilityId(
    274,
    capabilityKey("abilities_activated_runner_main_make_run"),
  );
  const route = input.legalActions.find(
    (a) => a.abilityRef?.sourceAbilityId === archivedRun,
  )!;
  const before = JSON.stringify({
    view: input.playerView,
    legal: input.legalActions,
  });
  const decision = chooseAiAction(input);
  const { plan, portfolio } = expectCurrentPlanBinding(input, decision, {
    root: "runner.pressure_central",
  });
  expect(route).toMatchObject({
    type: "activated_card_ability",
    costs: [{ clicks: 1 }],
    expiresAtStateVersion: input.playerView.stateVersion,
    payload: {
      runServerId: "archives",
      accessServerId: "hq",
      cardId: route.source,
    },
  });
  const head = plan.turnPlanning!.heads.find(
    (h) => h.actionId === route.actionId,
  )!;
  const owner = portfolio.instances.find(
    (p) => p.instanceId === head.rootPlanInstanceId,
  )!;
  expect(owner).toMatchObject({
    moduleId: "runner.pressure_central",
    target: { kind: "server", id: "archives" },
  });
  expect(head.executorPlanInstanceId).toBe(owner.instanceId);
  expect(head).toMatchObject({
    assessment: { effectivePriorityClass: "P4" },
  });
  expect(
    JSON.stringify({ view: input.playerView, legal: input.legalActions }),
  ).toBe(before);
});
