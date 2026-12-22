import { currentStoredAiInputs } from "../../evaluation/decision-checkpoints/stored-ai-input.test-support";
import { currentOffer } from "../../test-fixtures/current-offer.test-support";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { aiVariationKey, type AiDecisionInput } from "@netgrid/shared";
import { buildAiDecisionInputDto } from "../../input-dto";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { restoreAiRuntimeCheckpoint } from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { evaluateRunnerRunTargets } from "../../runner-run-target-evaluation";
import { runnerRepeatedFreeStopProbeEvidence } from "./central-probe-outcome";

function fixture(game = 3) {
  return currentStoredAiInputs(JSON.parse(
    readFileSync(
      new URL(
        `../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r7-free-probe-g${game}.json`,
        import.meta.url,
      ),
      "utf8",
    ),
  ));
}
afterEach(resetResidentPlanPortfolioMemory);
describe("central information admission after an observed free stop", () => {
  it.each(["score", "livewire", "decline", "hosted"])(
    "retains the observed stop across the original %s transition",
    (transition) => {
      const cp = currentStoredAiInputs(JSON.parse(
        readFileSync(
          new URL(
            `../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r10-free-probe-${transition}.json`,
            import.meta.url,
          ),
          "utf8",
        ),
      ));
      const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
      const serverId =
        transition === "decline" || transition === "hosted" ? "hq" : "rd";
      const target = evaluateRunnerRunTargets({ input }).find(
        (e) => e.actionId === currentOffer(input, "start_run", serverId).actionId,
      )!;
      expect(runnerRepeatedFreeStopProbeEvidence(input, target)).toContain(
        "free_stop_already_observed",
      );
      restoreAiRuntimeCheckpoint(
        input,
        input.ownDeckSnapshot!.deckSnapshotId,
        cp.runtime,
      );
      const decision = chooseAiAction(input);
      expect(decision.actionId).not.toBe(target.actionId);
      expect(decision.fallbackUsed).toBe(false);
      const owner = residentPlanPortfolioSnapshot(input)!.instances.find(
        (i) =>
          i.moduleId === "runner.pressure_central" && i.target?.id === serverId,
      )!;
      expect(owner.moduleState).toMatchObject({
        signal: {
          reachable: transition === "decline",
          runActionIds: [],
          runActionExclusions: {
            [target.actionId]: [
              expect.stringContaining("free_stop_already_observed"),
            ],
          },
        },
      });
      if (transition === "decline") {
        expect(owner.moduleState).toMatchObject({
          signal: {
            routePreparation: "targeted_ice_trash",
            preparationActionIds: [decision.actionId],
          },
        });
      }
    },
  );
  it.each([3, 16])(
    "declines the repeated basic probe in original G%i through the existing owner",
    (game) => {
      const cp = fixture(game);
      const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
      const serverId = game === 3 ? "hq" : "rd";
      const target = evaluateRunnerRunTargets({ input }).find(
        (e) => e.actionId === currentOffer(input, "start_run", serverId).actionId,
      )!;
      expect(runnerRepeatedFreeStopProbeEvidence(input, target)).toContain(
        "free_stop_already_observed",
      );
      restoreAiRuntimeCheckpoint(
        input,
        input.ownDeckSnapshot!.deckSnapshotId,
        cp.runtime,
      );
      const decision = chooseAiAction(input);
      expect(decision.actionId).not.toBe(target.actionId);
      expect(decision.fallbackUsed).toBe(false);
      const owner = residentPlanPortfolioSnapshot(input)!.instances.find(
        (i) =>
          i.moduleId === "runner.pressure_central" && i.target?.id === serverId,
      )!;
      expect(owner.moduleState).toMatchObject({
        signal: {
          reachable: false,
          runActionExclusions: {
            [target.actionId]: [
              expect.stringContaining("free_stop_already_observed"),
            ],
          },
        },
      });
    },
  );
  it("does not attach an observed HQ stop to the R&D action id", () => {
    const input = buildAiDecisionInputDto(fixture().input);
    const targets = evaluateRunnerRunTargets({ input });
    const hq = targets.find(
      (target) => target.actionId === currentOffer(input, "start_run", "hq").actionId,
    )!;
    const rd = targets.find(
      (target) => target.actionId === currentOffer(input, "start_run", "rd").actionId,
    )!;
    expect(runnerRepeatedFreeStopProbeEvidence(input, hq)).toContain(
      "free_stop_already_observed",
    );
    expect(
      runnerRepeatedFreeStopProbeEvidence(input, {
        ...hq,
        actionId: rd.actionId,
      }),
    ).toBeUndefined();
  });

  it("does not treat a power-counter change as credit banking", () => {
    const cp = currentStoredAiInputs(JSON.parse(
      readFileSync(
        new URL(
          "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r10-free-probe-hosted.json",
          import.meta.url,
        ),
        "utf8",
      ),
    ));
    for (const list of [cp.input.eventTail, cp.input.playerView.publicEvents]) {
      const p = list.find(
        (e: { eventId: number }) => e.eventId === 118,
      ).publicPayload;
      p.resolvedEffects[0].counterType = "power";
    }
    const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
    const target = evaluateRunnerRunTargets({ input }).find(
      (e) => e.actionId === currentOffer(input, "start_run", "hq").actionId,
    )!;
    expect(runnerRepeatedFreeStopProbeEvidence(input, target)).toBeUndefined();
  });
  it.each(["mixed_effect", "unquoted_event"])(
    "requires a pure quoted financing event: %s",
    (condition) => {
      const cp = currentStoredAiInputs(JSON.parse(
        readFileSync(
          new URL(
            "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r10-free-probe-score.json",
            import.meta.url,
          ),
          "utf8",
        ),
      ));
      for (const list of [
        cp.input.eventTail,
        cp.input.playerView.publicEvents,
      ]) {
        const p = list.find(
          (e: { eventId: number }) => e.eventId === 145,
        ).publicPayload;
        if (condition === "unquoted_event") delete p.resolvedEffects;
        else
          p.resolvedEffects.push({
            effectId: p.resolvedEffects.length,
            visibility: "public",
            kind: "draw_cards",
            side: "runner",
            amount: 1,
          });
      }
      const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
      const target = evaluateRunnerRunTargets({ input }).find(
        (e) => e.actionId === currentOffer(input, "start_run", "rd").actionId,
      )!;
      expect(
        runnerRepeatedFreeStopProbeEvidence(input, target),
      ).toBeUndefined();
    },
  );
  it("preserves only the approved typed Engine outcome through both event lists", () => {
    const cp = fixture();
    for (const list of [cp.input.eventTail, cp.input.playerView.publicEvents]) {
      const event = list.find(
        (e: { eventId: number }) => e.eventId === 34,
      );
      event.publicPayload.unapprovedHiddenIceIdentity = "must-not-cross";
    }
    const input = buildAiDecisionInputDto(cp.input);
    for (const list of [input.eventTail, input.playerView.publicEvents]) {
      const event = list.find((e) => e.eventId === 34)!;
      expect(event.publicPayload).toMatchObject({
        result: "ended",
        encounterContinue: true,
        encounterWillEndRun: true,
      });
      expect(event.publicPayload).not.toHaveProperty(
        "unapprovedHiddenIceIdentity",
      );
    }
  });
  it.each([
    "next_turn",
    "paid_defense",
    "new_installation",
    "guaranteed_route",
    "event_run",
    "untyped_outcome",
  ])(
    "does not suppress a different or unsupported experiment: %s",
    (condition) => {
      const input: AiDecisionInput = fixture().input;
      const target = evaluateRunnerRunTargets({ input }).find(
        (e) => e.actionId === currentOffer(input, "start_run", "hq").actionId,
      )!;
      if (condition === "next_turn") input.playerView.turnSerial!++;
      if (condition === "paid_defense" || condition === "untyped_outcome") {
        for (const events of [input.eventTail, input.playerView.publicEvents]) {
          if (condition === "paid_defense")
            events.find(
              (e) => e.eventId === 33,
            )!.publicPayload.rezCostPaid = 1;
          else
            delete events.find((e) => e.eventId === 34)!.publicPayload
              .result;
        }
      }
      if (condition === "new_installation")
        input.eventTail.push({
          ...input.eventTail.at(-1)!,
          eventId: 35,
          stateVersionBefore: 33,
          stateVersionAfter: 34,
          publicPayload: { actor: "runner", actionType: "install_card" },
        });
      if (condition === "guaranteed_route")
        target.routeQuote = {
          ...target.routeQuote!,
          reachability: "guaranteed_access",
        };
      if (condition === "event_run")
        input.legalActions.find((a) => a.actionId === target.actionId)!.source =
          "own-run-event";
      // Evaluation may cache merged history; use a fresh decision input after
      // each actual transition being compared.
      expect(
        runnerRepeatedFreeStopProbeEvidence(structuredClone(input), target),
      ).toBeUndefined();
    },
  );
});

describe("free-stop observation across neutral movement in P926", () => {
  function stoppedRunWithMovement() {
    const capture = currentStoredAiInputs(JSON.parse(
      readFileSync(
        new URL(
          "../../../../../data/scenarios/ai-decision-checkpoints/cp-meta926-g18-free-stop-movement.json",
          import.meta.url,
        ),
        "utf8",
      ),
    ));
    expect(capture.stateHash).toBe("fnv1a:66eaf9ce");
    const input: AiDecisionInput = {
      ...capture.input,
      // This recording was stored without its match seed.
      ...buildAiDecisionInputDto({
        ...capture.input,
        variationKey: aiVariationKey(capture.input.matchId),
      }),
    };
    const target = evaluateRunnerRunTargets({ input }).find(
      (route) => route.actionId === currentOffer(input, "start_run", "rd").actionId,
    )!;
    expect(target).toMatchObject({
      runCommitment: "probe_only",
      accessPayoff: "access_bonus",
      knownAccessState: "unknown",
      routeQuote: { reachability: "conditional_access" },
    });
    return { input, target };
  }

  it("keeps the start and matching free stop across both public movement actions", () => {
    const { input, target } = stoppedRunWithMovement();
    expect(runnerRepeatedFreeStopProbeEvidence(input, target)).toBe(
      "runner_central_information_probe_free_stop_already_observed:rd:140",
    );
  });

  it("discards the observation if the movement has a resolved effect", () => {
    const { input, target } = stoppedRunWithMovement();
    for (const events of [input.eventTail, input.playerView.publicEvents]) {
      const movement = events.find((event) => event.eventId === 136)!;
      movement.publicPayload.resolvedEffects = [
        {
          effectId: 0,
          kind: "draw_cards",
          visibility: "public",
          side: "runner",
          amount: 1,
        },
      ];
    }
    expect(runnerRepeatedFreeStopProbeEvidence(input, target)).toBeUndefined();
  });
});
