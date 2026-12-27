import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { restoreAiRuntimeCheckpoint } from "../evaluation/decision-checkpoints/runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInputDto } from "../input-dto";
import { cheaperSafeCurrentTracePayment } from "./runner-encounter-trace-payment";
import { currentEncounteredIceCard } from "./current-encounter";
import type { AiDecisionInput } from "@netgrid/shared";

afterEach(resetResidentPlanPortfolioMemory);
describe("encounter trace payment preserves the quoted access route", () => {
  it("requires exact remaining IDs only for a viable cheaper trace route", () => {
    const cp = JSON.parse(
      readFileSync(
        new URL(
          "../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r11-trace-pump.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const input: AiDecisionInput = cp.input;
    delete input.legalActions.find((a) => a.type === "continue_run")!.encounterSubroutineIds;
    const breaker = input.playerView.own.rig!.find(
      (c) => c.definitionId === 251,
    )!;
    const assess = () =>
      cheaperSafeCurrentTracePayment(
        input,
        breaker,
        currentEncounteredIceCard(input)!,
        18,
      );
    expect(assess).toThrow("missing_action_semantics");
    input.playerView.opponent.credits = 40;
    expect(assess()).toBeUndefined();
  });
  it.each([
    "full_break",
    "corp_can_outbid",
    "restricted_breaker_funds",
    "missing_trace_quote",
  ])("does not replace the break route for %s", (condition) => {
    const cp = JSON.parse(
      readFileSync(
        new URL(
          "../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r11-trace-pump.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const input: AiDecisionInput = cp.input;
    if (condition === "full_break")
      input.legalActions.find(
        (a) => a.type === "continue_run",
      )!.payload!.encounterFullBreakDamage = 2;
    if (condition === "corp_can_outbid") input.playerView.opponent.credits = 40;
    if (condition === "missing_trace_quote")
      delete input.playerView.own.runnerTraceSupportQuote;
    const breaker = input.playerView.own.rig!.find(
      (c) => c.definitionId === 251,
    )!;
    expect(
      cheaperSafeCurrentTracePayment(
        input,
        breaker,
        currentEncounteredIceCard(input)!,
        condition === "restricted_breaker_funds" ? 2 : 18,
      ),
    ).toBeUndefined();
  });
  it("takes the safe six-credit trace route before spending ten credits on pumps", () => {
    const cp = JSON.parse(
      readFileSync(
        new URL(
          "../../../../data/scenarios/ai-decision-checkpoints/cp-meta-434-r11-trace-pump.json",
          import.meta.url,
        ),
        "utf8",
      ),
    );
    const input = { ...cp.input, ...buildAiDecisionInputDto(cp.input) };
    restoreAiRuntimeCheckpoint(
      input,
      input.ownDeckSnapshot.deckSnapshotId,
      cp.runtime,
    );
    const decision = chooseAiAction(input);
    const continuationOffers = (input.legalActions as AiDecisionInput["legalActions"]).filter(
      (action) => action.type === "continue_run" && action.source === "game_rule" && action.payload?.encounterContinue === true,
    );
    expect(continuationOffers).toHaveLength(1);
    expect(decision.actionId).toBe(continuationOffers[0]!.actionId);
    expect(decision.fallbackUsed).toBe(false);
    expect(
      decision.decisionDebug?.planFirstDecision?.portfolio.find(
        (instance) => instance.instanceId === decision.decisionDebug?.planFirstDecision?.rootPlanInstanceId,
      )?.moduleId,
    ).toBe("runner.pressure_central");
    expect(
      decision.decisionDebug?.planFirstDecision?.portfolio.find(
        (instance) => instance.instanceId === decision.decisionDebug?.planFirstDecision?.leafExecutorInstanceId,
      )?.moduleId,
    ).toBe("runner.convert_run_window");
  });
});
