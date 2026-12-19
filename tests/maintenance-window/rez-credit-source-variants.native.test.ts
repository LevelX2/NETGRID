import { afterEach, expect, it, vi } from "vitest";
import { reserveFixture } from "../cards/rez-reserves/fixture";
import * as registry from "../../packages/engine/src/card-implementations/registry";
import {
  applyAction,
  hashState,
  replayEvents,
} from "../../packages/engine/src/index";
import { nativeInput } from "./final-support/fixture";
import { chooseAiAction } from "../../packages/ai/src/index";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../packages/ai/src/plans/resident-plan-portfolio-memory";
import { currentDefenseIceRezPayment } from "../../packages/ai/src/corp/defense/ice-rez-payment-current";
import { validateCorpIceRezPaymentFacts } from "../../packages/ai/src/actions/corp-ice-rez-payment-facts";
import { buildAiDecisionInputDto } from "../../packages/ai/src/input-dto";

afterEach(() => {
  vi.restoreAllMocks();
  resetResidentPlanPortfolioMemory();
});

it.each([
  ["corp_rezzed_root", "retain"],
  ["corp_rezzed_root", "trash_source"],
  ["corp_scored", "retain"],
  ["corp_scored", "trash_source"],
] as const)(
  "keeps source availability %s independent of %s through native payment and depletion",
  (availability, onEmpty) => {
    const scored = availability === "corp_scored";
    const f = reserveFixture({
      agendas: scored ? 1 : 0,
      station: !scored,
      cash: 0,
    });
    const sourceId = scored ? f.agendas[0]! : f.station!;
    const definitionId = f.state.cardInstances[sourceId]!.definitionId;
    f.state.cardInstances[sourceId]!.counters = { bit: 3 };
    const original = registry.cardImplementationForDefinitionId;
    const profile = original(definitionId)!;
    const source = profile.restrictedHostedCreditSource;
    if (
      !source ||
      (source.availability !== "corp_scored" &&
        source.availability !== "corp_rezzed_root")
    )
      throw Error("Expected a Corp reserve profile");
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) =>
        id === definitionId
          ? {
              ...profile,
              restrictedHostedCreditSource: {
                ...source,
                availability,
                onEmpty,
              },
            }
          : original(id),
    );
    const before = structuredClone(f.state);
    let state = f.state;
    const input = nativeInput(state, "corp");
    const action = input.legalActions.find((a) => a.type === "rez_ice")!;
    expect(action.corpIceRezPaymentQuote?.sources[0]).toMatchObject({
      availability,
      onEmpty,
    });
    expect(currentDefenseIceRezPayment(input, action)).toBeDefined();
    expect(
      buildAiDecisionInputDto(input).legalActions.find(
        (a) => a.actionId === action.actionId,
      )!.corpIceRezPaymentQuote!.sources[0]!.availability,
    ).toBe(availability);
    const wrongZone = structuredClone(action);
    wrongZone.corpIceRezPaymentQuote!.sources[0]!.availability = scored
      ? "corp_rezzed_root"
      : "corp_scored";
    expect(currentDefenseIceRezPayment(input, wrongZone)).toBeUndefined();
    const wrongController = structuredClone(input);
    const visibleSource = [
      ...wrongController.playerView.own.scoreArea,
      ...wrongController.playerView.servers.flatMap((s) => s.root),
    ].find((c) => c.instanceId === sourceId)!;
    visibleSource.controller = "runner";
    expect(
      currentDefenseIceRezPayment(wrongController, action),
    ).toBeUndefined();
    const missing = structuredClone(action.corpIceRezPaymentQuote!);
    delete (missing.sources[0] as Partial<(typeof missing.sources)[number]>)!
      .availability;
    expect(validateCorpIceRezPaymentFacts(missing)).toBeUndefined();
    for (
      let step = 0;
      step < 2 && !state.cardInstances[f.ice]!.rezzed;
      step++
    ) {
      const actor = nativeInput(state, "corp");
      const decision = chooseAiAction(actor);
      const portfolio = residentPlanPortfolioSnapshot(actor)!;
      expect(
        portfolio.instances.find(
          (i) => i.instanceId === portfolio.executorInstanceId,
        )!.moduleId,
      ).toBe("corp.defend_servers");
      expect(decision.fallbackUsed).toBe(false);
      if (!decision.actionId) throw Error("Expected a bound rez action");
      const plan = decision.decisionDebug!.planFirstDecision!;
      expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
      expect(plan.route).toMatchObject({
        actionId: decision.actionId,
        stateVersion: state.stateVersion,
        planInstanceId: plan.leafExecutorInstanceId,
      });
      expect(plan.selectedStep?.planInstanceId).toBe(
        plan.leafExecutorInstanceId,
      );
      if (state.pendingChoice) {
        expect(decision.selectedChoices?.choiceId).toBe(
          state.pendingChoice.choiceId,
        );
        expect(
          actor.playerView.pendingChoice!.options[0]!.metadata
            ?.corpIceRezPaymentSource?.availability,
        ).toBe(availability);
      }
      const result = applyAction(state, {
        matchId: state.matchId,
        side: "corp",
        actionId: decision.actionId,
        clientKnownStateVersion: state.stateVersion,
        ...(decision.selectedChoices
          ? { selectedChoices: decision.selectedChoices }
          : {}),
      });
      expect(result.ok).toBe(true);
      if (!result.ok) throw Error(result.error.message);
      state = result.state;
    }
    expect(state.cardInstances[f.ice]!.rezzed).toBe(true);
    expect(state.corp.credits).toBe(0);
    expect(state.cardInstances[sourceId]!.counters?.bit ?? 0).toBe(0);
    expect(state.corp.archives.includes(sourceId)).toBe(
      onEmpty === "trash_source",
    );
    expect(
      scored
        ? state.corp.scoreArea.includes(sourceId)
        : state.corp.servers.some((s) => s.root.includes(sourceId)),
    ).toBe(onEmpty === "retain");
    const replay = replayEvents(
      before,
      state.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  },
);

it("spends an exposed optional root reserve before scored credits independently of either empty consequence", () => {
  const f = reserveFixture({ agendas: 1, station: true, cash: 0 });
  expect(f.state.cardInstances[f.station!]!.counters?.bit).toBe(3);
  const original = registry.cardImplementationForDefinitionId;
  vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
    (id) => {
      const profile = original(id);
      if (id !== 656 && id !== 657) return profile;
      const source = profile?.restrictedHostedCreditSource;
      if (
        !source ||
        (source.availability !== "corp_scored" &&
          source.availability !== "corp_rezzed_root")
      )
        throw Error("Expected a Corp reserve profile");
      const { spendPolicy, ...optionalSource } = source;
      void spendPolicy;
      return {
        ...profile!,
        restrictedHostedCreditSource: {
          ...optionalSource,
          availability: id === 656 ? "corp_scored" : "corp_rezzed_root",
          onEmpty: id === 656 ? "trash_source" : "retain",
        },
      };
    },
  );
  const input = nativeInput(f.state, "corp");
  const rez = input.legalActions.find((a) => a.type === "rez_ice")!;
  expect(currentDefenseIceRezPayment(input, rez)?.selection).toEqual([
    { sourceCardInstanceId: f.station, amount: 3 },
  ]);
  let state = f.state;
  for (let step = 0; step < 2; step++) {
    const decision = chooseAiAction(nativeInput(state, "corp"));
    expect(decision.fallbackUsed).toBe(false);
    if (!decision.actionId) throw Error("Expected a bound rez action");
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: decision.actionId,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    if (!result.ok) throw Error(result.error.message);
    state = result.state;
  }
  expect(state.cardInstances[f.ice]!.rezzed).toBe(true);
  // This variant keeps the empty source installed, unlike the printed card.
  expect(state.cardInstances[f.station!]!.counters?.bit ?? 0).toBe(0);
  expect(state.corp.servers.some((s) => s.root.includes(f.station!))).toBe(
    true,
  );
  expect(state.cardInstances[f.agendas[0]!]!.counters?.bit).toBe(5);
});
