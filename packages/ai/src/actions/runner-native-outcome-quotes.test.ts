import { expect, it } from "vitest";
import { getLegalActions, getPlayerView } from "@netgrid/engine";
import type { GameState, LegalAction } from "@netgrid/shared";
import { buildAiDecisionInputDto } from "../input-dto";
import { currentProgramPreservationQuote } from "./runner-program-preservation-quote";
import { selfDamageFundingOutcome } from "../runner/economy/self-damage-funding-outcome";
import { fixture } from "../../../../tests/maintenance-window/paid-stress-test/fixture";
import { encounter } from "../../../../tests/maintenance-window/mongoose/fixture";
function params(state: GameState, actions = getLegalActions(state, "runner")) {
  return {
    side: "runner" as const,
    playerView: getPlayerView(state, "runner"),
    legalActions: actions,
    eventTail: [],
    difficulty: "hard" as const,
    seed: "native-quotes",
    decisionId: "native",
    actionNumber: 0,
    profileId: "native",
  };
}
it.each([
  "valid",
  "state",
  "action",
  "source",
  "capability",
  "damage",
  "extra",
  "missing",
  "cash",
  "response",
  "flatline",
] as const)(
  "shares a closed positive self-damage DTO validator: %s",
  (variant) => {
    const { state, sources } = fixture({ shield: true, handAfterPlay: 3 });
    const action = getLegalActions(state, "runner").find(
      (a) => a.source === sources[0] && a.type === "play_event",
    )!;
    const q = action.runnerSelfDamageEconomyQuote!;
    if (!q.complete) throw Error(q.reason);
    if (variant === "state") q.stateVersion++;
    if (variant === "action") q.actionId += "_foreign";
    if (variant === "source") q.sourceCardInstanceId += "_foreign";
    if (variant === "capability") q.capabilityId++;
    if (variant === "damage") q.damageAmount++;
    if (variant === "extra")
      Object.assign(q, { futureActionId: "not_current" });
    if (variant === "missing") Reflect.deleteProperty(q, "damageAmount");
    if (variant === "cash") q.outcomes[0]!.creditsAfter++;
    if (variant === "response")
      Object.assign(q.outcomes[0]!.responses[0]!, { optionId: "not_current" });
    if (variant === "flatline") q.outcomes[0]!.flatline = true;
    const dto = () => buildAiDecisionInputDto(params(state, [action]));
    if (variant === "valid")
      expect(dto().legalActions[0]!.runnerSelfDamageEconomyQuote).toEqual(q);
    else expect(dto).toThrow(/engine_quote_contract_failed/);
  },
);
it.each([
  "valid",
  "state",
  "action",
  "source",
  "run",
  "payment",
  "extra",
  "missing",
  "program",
] as const)(
  "shares current native program-preservation binding: %s",
  (variant) => {
    const state = encounter([224]);
    const p = params(state),
      input = buildAiDecisionInputDto(p);
    const action = structuredClone(
      input.legalActions.find(
        (a) => a.runnerProgramPreservationQuote?.payment === 0,
      )!,
    );
    const q = action.runnerProgramPreservationQuote!;
    if (!q.complete) throw Error(q.reason);
    if (variant === "state") q.stateVersion++;
    if (variant === "action") q.actionId += "_foreign";
    if (variant === "source") q.sourceCardInstanceId += "_foreign";
    if (variant === "run") q.runId++;
    if (variant === "payment") q.payment++;
    if (variant === "extra")
      Object.assign(q, { futureActionId: "not_current" });
    if (variant === "missing") Reflect.deleteProperty(q, "payment");
    if (variant === "program")
      q.outcomes[0]!.lostProgramInstanceIds = ["foreign-program"];
    const read = () => currentProgramPreservationQuote(input, action);
    if (variant === "valid") expect(read()).toEqual(q);
    else expect(read).toThrow(/engine_quote_contract_failed/);
    if (["state", "action", "payment", "extra", "missing"].includes(variant))
      expect(() =>
        buildAiDecisionInputDto({ ...p, legalActions: [action] }),
      ).toThrow(/engine_quote_contract_failed/);
  },
);
it("rejects a selected funding result that is absent from the source quote", () => {
  const { state, sources } = fixture({ shield: true });
  const action: LegalAction = getLegalActions(state, "runner").find(
    (a) => a.source === sources[0] && a.type === "play_event",
  )!;
  const q = action.runnerSelfDamageEconomyQuote!;
  if (!q.complete) throw Error(q.reason);
  expect(() => selfDamageFundingOutcome(action)).toThrow(
    /engine_quote_contract_failed/,
  );
  const fact = {
    sourceActionId: action.actionId,
    sourceCardInstanceId: q.sourceCardInstanceId,
    sourceDefinitionId: q.sourceDefinitionId,
    sourceStateVersion: q.stateVersion,
    outcome: structuredClone(q.outcomes.find((o) => !o.flatline)!),
  };
  expect(selfDamageFundingOutcome(action, fact)).toEqual(fact);
  fact.outcome.creditCost++;
  expect(() => selfDamageFundingOutcome(action, fact)).toThrow(
    /engine_quote_contract_failed/,
  );
});
