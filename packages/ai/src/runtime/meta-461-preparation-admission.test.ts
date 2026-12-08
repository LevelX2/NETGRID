import { currentRunnerMainBoardCompanion } from "../evaluation/decision-checkpoints/search-preparation-quote.test-support";
import { expectCurrentPlanBinding } from "../test-fixtures/current-plan-binding.test-support";
import { referencesDefaultDeckCard } from "../evaluation/decision-checkpoints/compact-card-reference.test-support";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import type { AiDecisionInput } from "@netgrid/shared";
import { buildAiDecisionInputDto } from "../input-dto";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { restoreAiRuntimeCheckpoint } from "../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  buildRunnerEconomyPosture,
  evaluateRunnerRunTargets,
} from "../runner-run-target-evaluation";
import {
  runnerSameTurnAccessPreparationFitsTarget,
  runnerHasExpiringAgendaAccessPayoff,
} from "../run-analysis/runner-run-preparation";

import { buildActionSemanticCandidates } from "../action-semantic-candidate";
import { buildActionCardSemanticProfilesByDefinitionId } from "../actions/action-card-semantic-profiles";
import { visibleSourceDefinitionsByInstanceId } from "./visible-source-definitions";

import { bindExplicitZeroPublicStealQuotes } from "../evaluation/decision-checkpoints/synthetic-public-steal-quotes.test-support";

function preparationCandidates(input: AiDecisionInput) {
  return buildActionSemanticCandidates({
    legalActions: input.legalActions,
    observerSide: "runner",
    stateVersion: input.playerView.stateVersion,
    visibleSourceDefinitionsByInstanceId: visibleSourceDefinitionsByInstanceId(
      input.playerView,
    ),
    cardSemanticProfilesByDefinitionId:
      buildActionCardSemanticProfilesByDefinitionId(),
  });
}

afterEach(resetResidentPlanPortfolioMemory);

describe("real preparation admission in meta 461", () => {
  it("preserves the exact funding boundary, access requirement and remaining click", () => {
    const cp = JSON.parse(
      readFileSync(
        new URL(
          "../../../../data/scenarios/ai-decision-checkpoints/cp-meta-461-g9-d244.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const input: AiDecisionInput = {
      ...cp.input,
      ...buildAiDecisionInputDto(cp.input),
    };
    bindExplicitZeroPublicStealQuotes(input, []);
    const preparation = input.legalActions.find(
      (a) =>
        a.type === "play_event" && referencesDefaultDeckCard(a.source, 177),
    )!;
    const targets = evaluateRunnerRunTargets({ input });
    const target = targets.find((r) => r.actionId === "rs.hq")!;
    expect(
      runnerSameTurnAccessPreparationFitsTarget(
        input,
        preparation.actionId,
        target,
        {
          candidates: preparationCandidates(input),
          minimumHandBuffer: 0,
        },
      ),
    ).toBe(false);
    const funded = structuredClone(input);
    funded.playerView.own.credits += 2;
    const fundedProbe = evaluateRunnerRunTargets({ input: funded }).find(
      (r) => r.actionId === target.actionId,
    )!;
    expect(fundedProbe.recommendation).toBe("run_now");
    expect(fundedProbe.routeQuote?.reachability).toBe("conditional_access");
    expect(
      runnerSameTurnAccessPreparationFitsTarget(
        funded,
        preparation.actionId,
        fundedProbe,
        { candidates: preparationCandidates(funded), minimumHandBuffer: 0 },
      ),
    ).toBe(false);
    // A separate control removes the four unrezzed positions. The remaining
    // visible route must be affordable after paying for the preparation.
    const hq = funded.playerView.servers.find((server) => server.id === "hq")!;
    hq.ice = hq.ice.filter((ice) => ice.known && ice.rezzed);
    funded.playerView.opponent.handCount = 1;
    funded.playerView.publicEvents = [];
    funded.eventTail = [
      {
        eventId: funded.playerView.stateVersion + 1,
        type: "access_card",
        stateVersionBefore: funded.playerView.stateVersion - 1,
        stateVersionAfter: funded.playerView.stateVersion,
        stateHashAfter: "synthetic-known-hq-access",
        publicPayload: {
          actor: "runner",
          actionType: "access_card",
          serverId: "hq",
          cardDefinitionId: 408,
          corpHqCountAfter: 1,
        },
      },
    ];
    const fundedTarget = evaluateRunnerRunTargets({ input: funded }).find(
      (r) => r.actionId === target.actionId,
    )!;
    expect(
      runnerSameTurnAccessPreparationFitsTarget(
        funded,
        preparation.actionId,
        fundedTarget,
        {
          candidates: preparationCandidates(funded),
          minimumHandBuffer: 0,
        },
      ),
    ).toBe(true);
    expect(
      runnerSameTurnAccessPreparationFitsTarget(
        funded,
        preparation.actionId,
        { ...fundedTarget, accessPayoff: "unknown" },
        {
          candidates: preparationCandidates(funded),
          minimumHandBuffer: funded.playerView.own.gripOrHq.length - 1,
        },
      ),
    ).toBe(true);
    expect(
      runnerSameTurnAccessPreparationFitsTarget(
        funded,
        preparation.actionId,
        { ...fundedTarget, accessPayoff: "unknown" },
        {
          candidates: preparationCandidates(funded),
          minimumHandBuffer: funded.playerView.own.gripOrHq.length,
        },
      ),
    ).toBe(false);
    funded.playerView.own.clicks = 1;
    expect(
      runnerSameTurnAccessPreparationFitsTarget(
        funded,
        preparation.actionId,
        fundedTarget,
        {
          candidates: preparationCandidates(funded),
          minimumHandBuffer: 0,
        },
      ),
    ).toBe(false);
    const information = targets.find(
      (r) => r.runActionProjection.accessReplacement,
    )!;
    expect(
      runnerSameTurnAccessPreparationFitsTarget(
        input,
        preparation.actionId,
        information,
        {
          candidates: preparationCandidates(input),
          minimumHandBuffer: 0,
        },
      ),
    ).toBe(false);
    funded.playerView.own.clicks = 4;
    funded.playerView.own.credits = 40;
    const replacingEvent = evaluateRunnerRunTargets({ input: funded }).find(
      (r) => r.runActionProjection.sourceCardId === 42,
    )!;
    expect(replacingEvent).toBeDefined();
    expect(
      runnerSameTurnAccessPreparationFitsTarget(
        funded,
        preparation.actionId,
        replacingEvent,
        {
          candidates: preparationCandidates(funded),
          minimumHandBuffer: 0,
        },
      ),
    ).toBe(false);
  });
  it.each([
    [9, 203],
    [9, 244],
    [19, 164],
  ])("rejects the unconvertible preparation in G%i D%i", (game, index) => {
    const checkpoint = JSON.parse(
      readFileSync(
        new URL(
          `../../../../data/scenarios/ai-decision-checkpoints/cp-meta-461-g${game}-d${index}.json`,
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const input: AiDecisionInput = {
      ...checkpoint.input,
      ...buildAiDecisionInputDto(checkpoint.input),
    };
    const rejected = input.legalActions.find((a) =>
      game === 19
        ? a.type === "install_card" && a.source === "c22h"
        : a.type === "play_event" && referencesDefaultDeckCard(a.source, 177),
    );
    expect(rejected).toBeDefined();
    restoreAiRuntimeCheckpoint(
      input,
      checkpoint.input.ownDeckSnapshot.deckSnapshotId,
      checkpoint.runtime,
    );
    const decision = chooseAiAction(input);
    expect(decision.actionId).not.toBe(rejected!.actionId);
    expect(
      input.legalActions.some((a) => a.actionId === decision.actionId),
    ).toBe(true);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.evidence).toContain("plan_first_runtime:true");
    expect(decision.evidence!.some((e) => e.startsWith("plan_step_id:"))).toBe(
      true,
    );
    expect(
      decision.evidence!.some((e) => e.startsWith("plan_scheduler:route:")),
    ).toBe(true);
  });
});

describe("preparation uses the executing owner's actual reserve and hand floor", () => {
  it.each([
    [4, 209, true],
    [4, 246],
    [12, 105],
    [12, 231],
    [22, 279],
    [23, 146],
    [23, 148],
  ])(
    "checks actual convertibility of the expiring bonus at G%i D%i",
    (game, index, convertible = false) => {
      const cp = JSON.parse(
        readFileSync(
          new URL(
            `../../../../data/scenarios/ai-decision-checkpoints/cp-meta-461-r2-g${game}-d${index}.json`,
            import.meta.url,
          ),
          "utf8",
        ),
      );
      const input: AiDecisionInput = {
        ...cp.input,
        ...buildAiDecisionInputDto(cp.input),
      };
      restoreAiRuntimeCheckpoint(
        input,
        cp.input.ownDeckSnapshot.deckSnapshotId,
        cp.runtime,
      );
      const rejected = input.legalActions
        .filter(
          (a) =>
            a.type === "play_event" &&
            (referencesDefaultDeckCard(a.source, 176) ||
              referencesDefaultDeckCard(a.source, 177)),
        )
        .map((a) => a.actionId);
      expect(rejected.length).toBeGreaterThan(0);
      const decision = chooseAiAction(input);
      if (convertible) {
        expect(rejected).toContain(decision.actionId);
        const { root } = expectCurrentPlanBinding(input, decision, {
          root: "runner.pressure_central",
          target: { kind: "server", id: "rd" },
        });
        expect(root.moduleState).toMatchObject({
          signal: {
            preparationActionIds: [decision.actionId],
            routePreparation: "develop_payoff",
          },
        });
        const target = evaluateRunnerRunTargets({ input }).find(
          (t) =>
            t.targetServerId === "rd" &&
            t.runActionProjection.actionType === "start_run" &&
            t.recommendation === "run_now",
        )!;
        expect(target.fundingNeed.reason).toBe("none");
        expect(
          runnerSameTurnAccessPreparationFitsTarget(
            input,
            decision.actionId!,
            target,
            { candidates: preparationCandidates(input), minimumHandBuffer: 0 },
          ),
        ).toBe(true);
      } else expect(rejected).not.toContain(decision.actionId);
      expect(
        input.legalActions.some((a) => a.actionId === decision.actionId),
      ).toBe(true);
      expect(decision.fallbackUsed).toBe(false);
      expect(decision.evidence).toContain("plan_first_runtime:true");
      expect(
        decision.evidence!.some((e) => e.startsWith("plan_step_id:")),
      ).toBe(true);
      expect(
        decision.evidence!.some((e) => e.startsWith("plan_scheduler:route:")),
      ).toBe(true);
    },
  );
});

describe("preparation preserves an admitted parent after its own spend", () => {
  it.each([
    [8, 32],
    [13, 14],
    [25, 97],
    [34, 163],
    [34, 164],
  ])("holds the expiring bonus at G%i D%i", (game, index) => {
    const cp = JSON.parse(
      readFileSync(
        new URL(
          `../../../../data/scenarios/ai-decision-checkpoints/cp-meta-461-r3-g${game}-d${index}.json`,
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const input: AiDecisionInput = {
      ...cp.input,
      ...buildAiDecisionInputDto(cp.input),
    };
    const draws = input.legalActions.filter(
      (a) =>
        a.type === "play_event" &&
        Number(a.payload?.drawCardsAmount) > 0 &&
        !a.runnerDrawTaxQuote,
    );
    if (draws.length) {
      const model = currentRunnerMainBoardCompanion(input);
      for (const old of draws) {
        const native = model.actions.find(
          (a) =>
            a.type === old.type &&
            a.source === old.source &&
            a.abilityRef?.sourceAbilityId === old.abilityRef?.sourceAbilityId,
        );
        expect(native?.costs).toEqual(old.costs);
        expect(native?.runnerDrawTaxQuote).toBeDefined();
        if (!native) throw new Error("Missing current draw-resource offer");
        input.legalActions = input.legalActions.map((a) =>
          a === old ? native : a,
        );
      }
      input.playerView.legalActions = input.legalActions;
    }
    restoreAiRuntimeCheckpoint(
      input,
      cp.input.ownDeckSnapshot.deckSnapshotId,
      cp.runtime,
    );
    const rejected = input.legalActions
      .filter(
        (a) =>
          a.type === "play_event" &&
          (referencesDefaultDeckCard(a.source, 176) ||
            referencesDefaultDeckCard(a.source, 177)),
      )
      .map((a) => a.actionId);
    if (game !== 13) expect(rejected.length).toBeGreaterThan(0);
    const decision = chooseAiAction(input);
    if (game === 13) {
      expect(decision.actionId).toBe("rs.rd");
      expect(decision.evidence).toContain("plan_priority_class:P3");
    } else expect(rejected).not.toContain(decision.actionId);
    expect(
      input.legalActions.some((a) => a.actionId === decision.actionId),
    ).toBe(true);
    expect(decision.fallbackUsed).toBe(false);
    expect(decision.evidence).toContain("plan_first_runtime:true");
    expect(decision.evidence!.some((e) => e.startsWith("plan_step_id:"))).toBe(
      true,
    );
    expect(
      decision.evidence!.some((e) => e.startsWith("plan_scheduler:route:")),
    ).toBe(true);
  });
});

describe("public expiring access payoff facts", () => {
  it("expires at the turn boundary and clears only when the Engine reports consumption", () => {
    const cp = JSON.parse(
      readFileSync(
        new URL(
          "../../../../data/scenarios/ai-decision-checkpoints/cp-meta-461-r3-g13-d14.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const input: AiDecisionInput = {
      ...cp.input,
      ...buildAiDecisionInputDto(cp.input),
    };
    expect(runnerHasExpiringAgendaAccessPayoff(input)).toBe(true);
    const expired = structuredClone(input);
    expired.playerView.turnSerial! += 1;
    expect(runnerHasExpiringAgendaAccessPayoff(expired)).toBe(false);
    const consumed = structuredClone(input);
    const last = consumed.eventTail.at(-1)!;
    consumed.eventTail.push({
      ...last,
      eventId: last.stateVersionAfter + 1 + 1,
      type: "access_card",
      stateVersionBefore: last.stateVersionAfter,
      stateVersionAfter: last.stateVersionAfter + 1,
      publicPayload: {
        actor: "runner",
        actionType: "access_card",
        nextAgendaAccessAgendaPointConsumed: true,
      },
    });
    expect(runnerHasExpiringAgendaAccessPayoff(consumed)).toBe(false);
    const different = structuredClone(input);
    different.eventTail.push({
      ...last,
      eventId: last.stateVersionAfter + 1 + 1,
      type: "access_card",
      stateVersionBefore: last.stateVersionAfter,
      stateVersionAfter: last.stateVersionAfter + 1,
      publicPayload: {
        actor: "runner",
        actionType: "access_card",
        nextAgendaAccessCreditGainResolved: true,
      },
    });
    expect(runnerHasExpiringAgendaAccessPayoff(different)).toBe(true);
  });
});

it("keeps a genuinely convertible bonus and prioritizes its following access", () => {
  const cp = JSON.parse(
    readFileSync(
      new URL(
        "../../../../data/scenarios/ai-decision-checkpoints/cp-meta-461-r3-g13-d13.json",
        import.meta.url,
      ),
      "utf8",
    ),
  );
  const input: AiDecisionInput = {
    ...cp.input,
    ...buildAiDecisionInputDto(cp.input),
  };
  restoreAiRuntimeCheckpoint(
    input,
    cp.input.ownDeckSnapshot.deckSnapshotId,
    cp.runtime,
  );
  const decision = chooseAiAction(input);
  expect(referencesDefaultDeckCard(decision.actionId, 177)).toBe(true);
  expect(decision.evidence).toContain("plan_module:runner.pressure_central");
  expect(decision.fallbackUsed).toBe(false);
});
