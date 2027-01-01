import { canonicalCapabilityId, capabilityKey } from "@netgrid/cards";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  quoteCorpPunishRoute,
  replayEvents,
} from "@netgrid/engine";
import {
  DEMO_DECKS,
  type AiDecision,
  type CardDefinitionId,
  type CardInstanceId,
  type DeckDefinition,
  type GameState,
  type LegalAction,
} from "@netgrid/shared";
import { describe, expect, it, vi } from "vitest";
import type { AiDeckStrategyDeckSnapshot } from "../deck-strategy-snapshot";
import { chooseCorpAction } from "../index";
import { buildAiDecisionInput } from "./ai-decision-input";
import { publicInstallationOf } from "../../../engine/src/game/state/public-installation";
import { residentPlanPortfolioSnapshot } from "../plans/resident-plan-portfolio-memory";
import { resolveCorpHardwareTrashWindow } from "./corp-hardware-trash-choice";
import {
  buildBoundedCorpPunishRouteRequests,
  withDecisionLocalCorpPunishRouteQuotes,
} from "../corp/punish/punish-route-quote-input";

const POWER_GRID = 511;
const CLOSED_ACCOUNTS = 497;
const POWER_GRID_CAPABILITY_ID = canonicalCapabilityId(
  POWER_GRID,
  capabilityKey("corp_utility_installed_hardware_trash_by_counter"),
);
const RD_INTERFACE = 351;
const SIMPLE_HARDWARE = 602;
const CYBERNETICS = 339;
const UMBRELLA_POLICY = 398;

const CORP_DECK = withCards(DEMO_DECKS.demo_corp_001, "power-grid-quote-corp", [
  POWER_GRID,
  CLOSED_ACCOUNTS,
]);
const RUNNER_DECK = withCards(
  DEMO_DECKS.demo_runner_001,
  "power-grid-quote-runner",
  [RD_INTERFACE, SIMPLE_HARDWARE, CYBERNETICS, UMBRELLA_POLICY],
);

describe("Power Grid decision-local real-Engine punish quote", () => {
  it("executes the exact X=1 LegalAction and resolves a real X<N target choice deterministically", () => {
    let state = powerGridState("power-grid-execute", 1, {
      hardware: [RD_INTERFACE, SIMPLE_HARDWARE, CYBERNETICS],
    });
    const input = decisionInput(state);
    const actions = powerGridActions(input.legalActions);
    expect(
      actions.map((action) => action.payload?.hardwareTrashByCounterTrashCount),
    ).toEqual([0, 1]);
    const [request] = buildBoundedCorpPunishRouteRequests(input);
    if (!request) throw new Error("Missing executable Power Grid request.");
    expect(request.steps[0]?.currentLegalActionId).toBe(actions[1]!.actionId);
    const rawQuote = quoteCorpPunishRoute(state, request);
    if (rawQuote.ok && !rawQuote.quote.complete) {
      throw new Error(
        `Unexpected incomplete quote: ${rawQuote.quote.incompleteReasons.join(",")}`,
      );
    }
    expect(rawQuote).toMatchObject({
      ok: true,
      quote: {
        complete: true,
        steps: [
          {
            currentLegalAction: { actionId: actions[1]!.actionId },
          },
        ],
      },
    });
    const quoted = withDecisionLocalCorpPunishRouteQuotes(input, (request) =>
      quoteCorpPunishRoute(state, request),
    );
    const route = powerGridRoute(quoted);
    expect(route).toMatchObject({
      complete: true,
      totalClicks: 1,
      totalActionCredits: 1,
      guarantee: "guaranteed",
      responseKnowledge: "public_exact",
      steps: [
        {
          kind: "hardware_trash",
          sourceCapabilityId: POWER_GRID_CAPABILITY_ID,
          credits: 1,
          currentLegalAction: { actionId: actions[1]!.actionId },
          hardwareTrashProjection: {
            kind: "installed_runner_hardware",
            targetKnowledge: "public_exact",
            eligibleTargetCount: 2,
            excludedSubtype: "cybernetics",
            minimumX: 0,
            selectedX: 1,
            legalMaximumX: 1,
            creditsPerX: 1,
            preventionKnowledge: "none_visible",
          },
        },
      ],
    });
    const eligible = state.runner.rig.hardware.filter((id) =>
      [RD_INTERFACE, SIMPLE_HARDWARE].includes(state.cardInstances[id]!.definitionId),
    );
    expect(eligible).toHaveLength(2);
    const eligibleRefs = eligible.map((id) => publicInstallationOf(state, id));
    expect(new Set(eligibleRefs).size).toBe(2);
    expect(eligibleRefs.every((ref) => !eligible.includes(ref))).toBe(true);
    expect(route?.steps[0]?.hardwareTrashProjection?.eligibleTargetInstanceIds?.slice().sort())
      .toEqual(eligibleRefs.slice().sort());
    if (!rawQuote.ok) throw new Error("Missing raw native quote.");
    expect(rawQuote.quote.steps[0]?.hardwareTrashProjection?.eligibleTargetInstanceIds?.slice().sort())
      .toEqual(eligibleRefs.slice().sort());

    const quote = (request: Parameters<typeof quoteCorpPunishRoute>[1]) =>
      quoteCorpPunishRoute(state, request);
    const preview = chooseCorpAction(input, {
      quoteCorpPunishRoute: quote,
      persistTacticalPlanMemory: false,
    });
    expect(preview.actionId).toBe(actions[1]!.actionId);
    const unbound = decisionInput(applyDecision(state, preview));
    expect(() =>
      chooseCorpAction(unbound, { persistTacticalPlanMemory: false }),
    ).toThrow("window_origin_missing");
    const playDecision = chooseCorpAction(input, {
      quoteCorpPunishRoute: quote,
    });
    expect(playDecision.actionId).toBe(actions[1]!.actionId);
    expect(
      playDecision.decisionDebug?.planFirstDecision?.selectionAuthority,
    ).toBe("turn_plan_commitment");
    expect(playDecision.fallbackUsed).toBe(false);
    state = applyDecision(state, playDecision);

    const choice = state.pendingChoice;
    expect(choice).toMatchObject({
      side: "corp",
      kind: "select_cards",
      minSelections: 1,
      maxSelections: 1,
      visibility: "public",
    });
    expect(choice?.options).toHaveLength(2);
    if (!choice) throw new Error("Missing hardware choice option.");
    const publicOptions = choice.options.map((option) => {
      if (typeof option.value !== "string" || !eligible.includes(option.value))
        throw new Error("Unexpected native hardware choice option.");
      expect(option.id).toBe(`target_${option.value}`);
      return { nativeId: option.value, id: `target_${publicInstallationOf(state, option.value)}` };
    }).sort((left, right) => left.id.localeCompare(right.id));
    expect(new Set(publicOptions.map((option) => option.id)).size).toBe(2);
    const target = publicOptions.find(
      (option) => state.cardInstances[option.nativeId]!.definitionId === RD_INTERFACE,
    )!;
    const expectedOptionId = target.id;
    const choiceInput = decisionInput(state);
    expect(choiceInput.playerView.pendingChoice?.selectionOrdering).toBe(
      "ordered",
    );
    const choiceAction = choiceInput.legalActions.find(
      (action) => action.type === "resolve_choice",
    );
    if (!choice || !choiceAction) throw new Error("Missing hardware choice.");
    const portfolio = residentPlanPortfolioSnapshot(choiceInput)!;
    const window = resolveCorpHardwareTrashWindow(choiceInput, portfolio)!;
    expect(window.actionId).toBe(choiceAction.actionId);
    expect(window.boundChoices?.selectedOptionIds).toEqual([expectedOptionId]);
    const permuted = structuredClone(choiceInput);
    permuted.playerView.pendingChoice!.options.reverse();
    permuted.legalActions[0]!.choiceRequirements![0]!.optionIds.reverse();
    expect(resolveCorpHardwareTrashWindow(permuted, portfolio)).toEqual(window);
    for (const invalid of [
      "source",
      "locked",
      "replaced",
      "count",
      "version",
      "order",
      "action",
      "need",
      "lease",
    ] as const) {
      const altered = structuredClone(choiceInput);
      const old = structuredClone(portfolio);
      const current = altered.playerView.pendingChoice!;
      const requirement = altered.legalActions.find(
        (a) => a.type === "resolve_choice",
      )!.choiceRequirements![0]!;
      if (invalid === "source") current.sourceCardInstanceId = "other-copy";
      if (invalid === "locked")
        current.options.find((o) => o.id === expectedOptionId)!.selectable =
          false;
      if (invalid === "replaced") {
        const other = current.options.find((o) => o.id !== expectedOptionId)!;
        requirement.optionIds[requirement.optionIds.indexOf(other.id)] =
          "target_other";
        other.id = "target_other";
        other.value = "other";
      }
      if (invalid === "count")
        current.minSelections =
          current.maxSelections =
          requirement.minSelections =
          requirement.maxSelections =
            2;
      if (invalid === "version") old.stateVersion--;
      if (invalid === "order") delete current.selectionOrdering;
      if (invalid === "action") requirement.choiceId = "different";
      if (invalid === "need")
        old.instances.find(
          (p) => p.instanceId === old.rootForegroundInstanceId,
        )!.openNeedIds = [];
      if (invalid === "lease")
        old.turnPlanExecutionLease!.currentBinding.actionId = "different";
      expect(
        () => resolveCorpHardwareTrashWindow(altered, old),
        invalid,
      ).toThrow("window_origin_missing");
    }

    const choiceDecision = chooseCorpAction(decisionInput(state), {
      persistTacticalPlanMemory: false,
    });
    const head = playDecision.decisionDebug!.planFirstDecision!;
    expect(choiceDecision.decisionDebug!.planFirstDecision!).toMatchObject({
      rootPlanInstanceId: head.rootPlanInstanceId,
      leafExecutorInstanceId: head.leafExecutorInstanceId,
      engineWindowAction: {
        actionId: choiceAction.actionId,
        reasonCode: "corp_punish_hardware_trash_continuation",
      },
    });
    expect(decisionActionType(state, choiceDecision)).toBe("resolve_choice");
    expect(choiceDecision.selectedChoices).toEqual({
      choiceId: choice?.choiceId,
      selectedOptionIds: [expectedOptionId],
    });
    const hardwareBefore = state.runner.rig.hardware.length;
    state = applyDecision(state, choiceDecision);
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.rig.hardware).toHaveLength(hardwareBefore - 1);
    expect(state.runner.rig.hardware).not.toContain(target.nativeId);
    expect(state.runner.heap).toContain(target.nativeId);
    expect(state.runner.rig.hardware).toContain(
      publicOptions.find((option) => option !== target)!.nativeId,
    );
  });

  it.each([
    { runnerCredits: 1, expectedSource: POWER_GRID },
    { runnerCredits: 18, expectedSource: CLOSED_ACCOUNTS },
  ])(
    "compares the real payoff of hardware trash and $runnerCredits lost credits",
    ({ runnerCredits, expectedSource }) => {
      const before = powerGridState("power-grid-and-closed-accounts", 3, {
        hardware: [RD_INTERFACE, SIMPLE_HARDWARE, CYBERNETICS],
      });
      before.runner.credits = runnerCredits;
      moveCorpCardToHq(before, CLOSED_ACCOUNTS);
      const input = decisionInput(before);
      const provider = vi.fn(
        (request: Parameters<typeof quoteCorpPunishRoute>[1]) =>
          quoteCorpPunishRoute(before, request),
      );
      const decision = chooseCorpAction(input, {
        quoteCorpPunishRoute: provider,
      });
      const requestedHeads = new Set(
        provider.mock.calls.map(
          ([request]) => request.steps[0]?.currentLegalActionId,
        ),
      );
      const hardwareOffers = powerGridActions(input.legalActions).slice(1);
      expect(hardwareOffers).toHaveLength(2);
      expect(
        hardwareOffers.every((offer) => requestedHeads.has(offer.actionId)),
      ).toBe(true);
      const offer = input.legalActions.find(
        (action) => action.actionId === decision.actionId,
      )!;
      expect(before.cardInstances[offer.source]?.definitionId).toBe(
        expectedSource,
      );
      expect(
        decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
      ).toBe("corp.execute_punish_sequence");
      let after = applyDecision(before, decision);
      if (expectedSource === POWER_GRID) {
        expect(offer.payload?.hardwareTrashByCounterTrashCount).toBe(2);
        expect(after.pendingChoice?.minSelections).toBe(2);
        const targets = chooseCorpAction(decisionInput(after));
        const ordered = [RD_INTERFACE, SIMPLE_HARDWARE].map((definition) => {
          const id = before.runner.rig.hardware.find(
            (k) => before.cardInstances[k]!.definitionId === definition,
          )!;
          return `target_${publicInstallationOf(before, id)}`;
        });
        expect(targets.selectedChoices?.selectedOptionIds).toEqual(ordered);
        after = applyDecision(after, targets);
        expect(
          after.runner.rig.hardware.map(
            (id) => after.cardInstances[id]?.definitionId,
          ),
        ).toEqual([CYBERNETICS]);
        expect(after.corp.credits).toBe(before.corp.credits - 2);
      } else {
        expect(after.runner.credits).toBe(0);
        expect(after.runner.rig.hardware).toEqual(before.runner.rig.hardware);
        expect(after.corp.credits).toBe(before.corp.credits - 1);
      }
      const replay = replayEvents(
        before,
        after.eventLog.slice(before.eventLog.length),
      );
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(after));
    },
  );

  it("funds an exact one-credit gap under the punish parent, then re-quotes, plays and resolves the choice", () => {
    let state = powerGridState("power-grid-funding", 0, {
      hardware: [RD_INTERFACE, SIMPLE_HARDWARE],
    });
    const initialInput = decisionInput(state);
    expect(
      powerGridActions(initialInput.legalActions).map(
        (action) => action.payload?.hardwareTrashByCounterTrashCount,
      ),
    ).toEqual([0]);

    const initialQuoted = withDecisionLocalCorpPunishRouteQuotes(
      initialInput,
      (request) => quoteCorpPunishRoute(state, request),
    );
    const fundingRoute = powerGridRoute(initialQuoted);
    expect(fundingRoute).toMatchObject({
      complete: true,
      totalActionCredits: 1,
      responsePaymentEnvelope: {
        corpCreditsAvailable: 0,
        totalCorpCredits: { minimum: 1, maximum: 1 },
      },
      steps: [
        {
          kind: "hardware_trash",
          credits: 1,
          hardwareTrashProjection: {
            selectedX: 1,
            legalMaximumX: 1,
            eligibleTargetCount: 2,
          },
        },
      ],
    });
    expect(fundingRoute?.steps[0]).not.toHaveProperty("currentLegalAction");
    expect(
      fundingRoute?.requestEcho.steps[0]?.currentLegalActionId,
    ).toBeUndefined();

    const fundingDecision = chooseCorpAction(initialInput, {
      quoteCorpPunishRoute: (request) => quoteCorpPunishRoute(state, request),
      persistTacticalPlanMemory: false,
    });
    expect(decisionActionType(state, fundingDecision)).toBe("gain_credit");
    const plan = fundingDecision.decisionDebug!.planFirstDecision!;
    expect(fundingDecision.evidence).toContain(
      `plan_priority_delegated_from:${plan.rootPlanInstanceId}`,
    );
    expect(
      plan.portfolio.find((instance) => instance.instanceId === plan.rootPlanInstanceId),
    ).toMatchObject({ moduleId: "corp.punish_campaign", phase: "fund" });
    state = applyDecision(state, fundingDecision);

    const fundedInput = decisionInput(state);
    const fundedActions = powerGridActions(fundedInput.legalActions);
    expect(
      fundedActions.map(
        (action) => action.payload?.hardwareTrashByCounterTrashCount,
      ),
    ).toEqual([0, 1]);
    const playDecision = chooseCorpAction(fundedInput, {
      quoteCorpPunishRoute: (request) => quoteCorpPunishRoute(state, request),
    });
    expect(playDecision.actionId).toBe(fundedActions[1]!.actionId);
    state = applyDecision(state, playDecision);
    const choiceDecision = chooseCorpAction(decisionInput(state), {
      persistTacticalPlanMemory: false,
    });
    expect(decisionActionType(state, choiceDecision)).toBe("resolve_choice");
    expect(choiceDecision.selectedChoices?.selectedOptionIds).toHaveLength(1);
    state = applyDecision(state, choiceDecision);
    expect(state.pendingChoice).toBeUndefined();
  });

  it("fails closed for no tag, no eligible target, stale state and visible trash prevention", () => {
    const untagged = powerGridState("power-grid-no-tag", 1, {
      hardware: [RD_INTERFACE],
      runnerTags: 0,
    });
    const untaggedCallback = vi.fn((request) =>
      quoteCorpPunishRoute(untagged, request),
    );
    expect(
      withDecisionLocalCorpPunishRouteQuotes(
        decisionInput(untagged),
        untaggedCallback,
      ).playerView.corpPunishRouteQuoteSet,
    ).toBeUndefined();
    expect(untaggedCallback).not.toHaveBeenCalled();

    const noTarget = powerGridState("power-grid-no-target", 1, {
      hardware: [CYBERNETICS],
    });
    const noTargetQuoted = withDecisionLocalCorpPunishRouteQuotes(
      decisionInput(noTarget),
      (request) => quoteCorpPunishRoute(noTarget, request),
    );
    expect(noTargetQuoted.playerView.corpPunishRouteQuoteSet).toMatchObject({
      complete: false,
      incompleteReasons: ["source_condition_unsatisfied"],
      routes: [],
    });

    const current = powerGridState("power-grid-stale", 1, {
      hardware: [RD_INTERFACE],
    });
    const [request] = buildBoundedCorpPunishRouteRequests(
      decisionInput(current),
    );
    if (!request) throw new Error("Missing Power Grid quote request.");
    expect(
      quoteCorpPunishRoute(current, {
        ...request,
        stateVersion: request.stateVersion - 1,
      }),
    ).toMatchObject({ ok: false, error: { code: "ERR_STALE_STATE" } });

    const prevented = powerGridState("power-grid-prevention", 1, {
      hardware: [RD_INTERFACE],
      resources: [UMBRELLA_POLICY],
    });
    const preventedQuoted = withDecisionLocalCorpPunishRouteQuotes(
      decisionInput(prevented),
      (quoteRequest) => quoteCorpPunishRoute(prevented, quoteRequest),
    );
    expect(preventedQuoted.playerView.corpPunishRouteQuoteSet).toMatchObject({
      complete: false,
      incompleteReasons: ["trash_prevention_quote_incomplete"],
      routes: [],
    });

    const corrupted = powerGridState("power-grid-corrupt-target", 1, {
      hardware: [RD_INTERFACE],
    });
    const [corruptRequest] = buildBoundedCorpPunishRouteRequests(
      decisionInput(corrupted),
    );
    if (!corruptRequest) throw new Error("Missing corruption probe request.");
    corrupted.runner.rig.hardware.push(
      "missing-hardware-instance" as CardInstanceId,
    );
    expect(quoteCorpPunishRoute(corrupted, corruptRequest)).toMatchObject({
      ok: true,
      quote: {
        complete: false,
        incompleteReasons: ["target_quote_incomplete"],
      },
    });
  });

  it.each([
    "current action drift",
    "capability drift",
    "target envelope drift",
  ] as const)("diagnoses %s at the actor-private DTO boundary", (drift) => {
    const state = powerGridState(`power-grid-dto-${drift}`, 3, {
      hardware: [RD_INTERFACE, SIMPLE_HARDWARE],
    });
    const input = decisionInput(state);
    const actions = powerGridActions(input.legalActions);
    expect(() =>
      withDecisionLocalCorpPunishRouteQuotes(input, (request) => {
        const result = quoteCorpPunishRoute(state, request);
        if (!result.ok || !result.quote.complete) return result;
        const forged = structuredClone(result);
        const head = forged.quote.steps[0]!;
        if (drift === "current action drift") {
          head.currentLegalAction!.actionId = actions[0]!.actionId;
        } else if (drift === "capability drift") {
          head.sourceCapabilityId = Number.MAX_SAFE_INTEGER;
        } else {
          head.hardwareTrashProjection!.eligibleTargetCount += 1;
        }
        return forged;
      }),
    ).toThrow(
      expect.objectContaining({
        code: "engine_quote_contract_failed",
        context: expect.objectContaining({
          removalCondition: expect.stringContaining(
            "corp_punish_quote:invalid_response_schema",
          ),
        }),
      }),
    );
    expect(input.playerView.corpPunishRouteQuoteSet).toBeUndefined();
  });
});

function powerGridState(
  seed: string,
  corpCredits: number,
  options: {
    hardware: readonly CardDefinitionId[];
    resources?: readonly CardDefinitionId[];
    runnerTags?: number;
  },
): GameState {
  const setup = createGameAfterSetup({
    seed,
    agendaPointsToWin: 7,
    corpDeck: CORP_DECK,
    runnerDeck: RUNNER_DECK,
  });
  const state = applyLegal(
    setup,
    getLegalActions(setup, "corp").find(
      (action) => action.type === "mandatory_draw",
    ),
  );
  state.corp.hq.slice().forEach((cardId) => moveCorpCardToRd(state, cardId));
  moveCorpCardToHq(state, POWER_GRID);
  options.hardware.forEach((definitionId) =>
    installRunnerCard(state, definitionId, "hardware"),
  );
  options.resources?.forEach((definitionId) =>
    installRunnerCard(state, definitionId, "resource"),
  );
  state.corp.credits = corpCredits;
  state.runner.tags = options.runnerTags ?? 1;
  return state;
}

function decisionInput(state: GameState) {
  return buildAiDecisionInput(state, "corp", {
    decisionId: `power-grid-quote:${state.matchId}:${state.stateVersion}`,
    profileId: "power-grid-quote-corp",
    ownDeckSnapshot: snapshot(CORP_DECK),
  });
}

function powerGridRoute(input: ReturnType<typeof decisionInput>) {
  return input.playerView.corpPunishRouteQuoteSet?.routes.find(
    (route) => route.steps[0]?.sourceCapabilityId === POWER_GRID_CAPABILITY_ID,
  );
}

function powerGridActions(actions: readonly LegalAction[]): LegalAction[] {
  return actions
    .filter(
      (action) =>
        action.type === "play_operation" &&
        Number.isSafeInteger(action.payload?.hardwareTrashByCounterTrashCount),
    )
    .sort(
      (left, right) =>
        Number(left.payload?.hardwareTrashByCounterTrashCount) -
        Number(right.payload?.hardwareTrashByCounterTrashCount),
    );
}

function applyDecision(state: GameState, decision: AiDecision): GameState {
  if (typeof decision.actionId !== "string") {
    throw new Error("Expected a direct LegalAction decision.");
  }
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: decision.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `corp:${state.stateVersion}:${decision.actionId}`,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function decisionActionType(
  state: GameState,
  decision: AiDecision,
): LegalAction["type"] | undefined {
  return getLegalActions(state, "corp").find(
    (action) => action.actionId === decision.actionId,
  )?.type;
}

function applyLegal(
  state: GameState,
  action: LegalAction | undefined,
): GameState {
  if (!action) throw new Error("Missing legal action.");
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `corp:${state.stateVersion}:${action.actionId}`,
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function installRunnerCard(
  state: GameState,
  definitionId: number,
  zone: "hardware" | "resource",
): CardInstanceId {
  const entry = Object.entries(state.cardInstances).find(
    ([, instance]) => instance.definitionId === definitionId,
  );
  if (!entry) throw new Error(`Missing Runner card ${definitionId}.`);
  const cardId = entry[0] as CardInstanceId;
  removeCardEverywhere(state, cardId);
  const target =
    zone === "hardware"
      ? state.runner.rig.hardware
      : state.runner.rig.resources;
  target.push(cardId);
  state.cardInstances[cardId] = {
    ...state.cardInstances[cardId]!,
    zone: { side: "runner", zone: "rig" },
    faceup: true,
    rezzed: true,
  };
  return cardId;
}

function moveCorpCardToHq(state: GameState, definitionId: number): void {
  const entry = Object.entries(state.cardInstances).find(
    ([, instance]) => instance.definitionId === definitionId,
  );
  if (!entry) throw new Error(`Missing Corp card ${definitionId}.`);
  const cardId = entry[0] as CardInstanceId;
  removeCardEverywhere(state, cardId);
  state.corp.hq.push(cardId);
  state.cardInstances[cardId] = {
    ...state.cardInstances[cardId]!,
    zone: { side: "corp", zone: "hq" },
    faceup: false,
    rezzed: false,
  };
}

function moveCorpCardToRd(state: GameState, cardId: CardInstanceId): void {
  removeCardEverywhere(state, cardId);
  state.corp.rd.push(cardId);
  state.cardInstances[cardId] = {
    ...state.cardInstances[cardId]!,
    zone: { side: "corp", zone: "rd" },
    faceup: false,
    rezzed: false,
  };
}

function removeCardEverywhere(state: GameState, cardId: CardInstanceId): void {
  state.corp.hq = state.corp.hq.filter((id) => id !== cardId);
  state.corp.rd = state.corp.rd.filter((id) => id !== cardId);
  state.corp.archives = state.corp.archives.filter((id) => id !== cardId);
  state.runner.grip = state.runner.grip.filter((id) => id !== cardId);
  state.runner.stack = state.runner.stack.filter((id) => id !== cardId);
  state.runner.heap = state.runner.heap.filter((id) => id !== cardId);
  state.runner.rig.programs = state.runner.rig.programs.filter(
    (id) => id !== cardId,
  );
  state.runner.rig.hardware = state.runner.rig.hardware.filter(
    (id) => id !== cardId,
  );
  state.runner.rig.resources = state.runner.rig.resources.filter(
    (id) => id !== cardId,
  );
}

function withCards(
  base: DeckDefinition,
  id: string,
  additions: readonly CardDefinitionId[],
): DeckDefinition {
  return {
    ...base,
    id,
    name: id,
    cards: [
      ...base.cards,
      ...additions.map((cardId) => ({ id: cardId, quantity: 1 })),
    ],
  };
}

function snapshot(deckDefinition: DeckDefinition): AiDeckStrategyDeckSnapshot {
  return {
    deckSnapshotId: `${deckDefinition.id}-snapshot`,
    side: deckDefinition.side,
    cards: deckDefinition.cards.map((card) => ({
      cardId: card.id,
      quantity: card.quantity,
    })),
  };
}
