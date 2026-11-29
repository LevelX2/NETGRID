import { beforeEach, describe, expect, it } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayGameEvents,
  validateGameState,
} from "@netgrid/engine";
import type {
  AiDecisionInput,
  CorpRootRezIceInstallCostQuote,
  GameState,
  LegalAction,
} from "@netgrid/shared";
import catalog from "../../../../data/decks/standard-deck-catalog-1.0.0.json";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInputDto } from "../input-dto";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import { buildPlanningStateIdentity } from "../plans/turn-planning-contracts";
import { buildAiDecisionInput } from "./ai-decision-input";

const ROOT = 564;
const ICE = 445;
const decks = Object.fromEntries(
  (["corp", "runner"] as const).map((side) => {
    const id =
      side === "corp"
        ? "standard_corp_cheap_bag_tricks"
        : "standard_runner_last_call_at_rd";
    const entry = catalog.decks.find((d) => d.standardDeckId === id)!;
    return [
      side,
      {
        id: `meta434-native-${id}`,
        name: entry.name,
        side,
        identity: entry.identityCardId,
        cards: [
          ...entry.cards.map((c) => ({ id: c.cardId, quantity: c.quantity })),
          ...(side === "corp" ? [{ id: ROOT, quantity: 1 }] : []),
        ],
      },
    ];
  }),
);

function apply(state: GameState, action: LegalAction): GameState {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.state;
}

function fixture(credits = 10, rootServer: "hq" | "rd" = "hq") {
  let state = createGameAfterSetup({
    seed: "meta434-native-root-install-support",
    corpDeck: decks.corp!,
    runnerDeck: decks.runner!,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "gain_credit")!,
  );
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(credits)
    .withRunnerCredits(6)
    .withRunnerProgramInstalled(257)
    .withRunnerProgramInstalled(266)
    .withRunnerProgramInstalled(286)
    .withCorpIceOnServer("hq", 449)
    .withRezzedCorpIceOnServer("rd", 483)
    .withCorpIceOnServer("rd", 482)
    .withRezzedCorpIceOnServer("r1", 461)
    .withCorpRemoteRoot(rootServer, ROOT);
  for (const id of [411, 518, 419, ICE, 575]) builder.withCorpCardInHq(id);
  state.turnSerial = 10;
  state.runner.memoryUsed = 4;
  expect(validateGameState(state)).toMatchObject({ ok: true });
  return state;
}

function inputFor(state: GameState) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: decks.corp!.id,
      side: "corp",
      cards: decks.corp!.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  Object.assign(input, buildAiDecisionInputDto(input));
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  return input;
}

function rootAction(input: AiDecisionInput): LegalAction {
  const root = input.playerView.servers
    .flatMap((server) => server.root)
    .find((card) => card.definitionId === ROOT)!;
  const action = input.legalActions.find(
    (a) => a.type === "rez_card" && a.source === root.instanceId,
  )!;
  expect(action).toBeDefined();
  return action;
}

function changeRootQuote(
  input: ReturnType<typeof inputFor>,
  change: (quote: CorpRootRezIceInstallCostQuote) => void,
) {
  const action = rootAction(input);
  const quote = JSON.parse(
    String(action.payload?.rootRezIceInstallCostQuoteJson),
  ) as CorpRootRezIceInstallCostQuote;
  change(quote);
  for (const copy of new Set([
    ...input.legalActions,
    ...input.playerView.legalActions,
  ])) {
    if (copy.actionId === action.actionId)
      copy.payload!.rootRezIceInstallCostQuoteJson = JSON.stringify(quote);
  }
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  return quote;
}

function withoutRootQuote(input: ReturnType<typeof inputFor>) {
  const actionId = rootAction(input).actionId;
  for (const copy of new Set([
    ...input.legalActions,
    ...input.playerView.legalActions,
  ])) {
    if (copy.actionId === actionId)
      delete copy.payload!.rootRezIceInstallCostQuoteJson;
  }
  input.planningStateIdentity = buildPlanningStateIdentity(input);
  return input;
}

beforeEach(resetResidentPlanPortfolioMemory);

describe("meta 434 native root rez before selected ICE installation", () => {
  for (const credits of [8, 10])
    it(`prepares the same native defense allocation with ${credits} credits`, () => {
      const state = fixture(credits);
      const baseline = directInstallation(state);
      const hash = hashState(state);
      const input = inputFor(state);
      const serialized = JSON.stringify(input);
      const root = rootAction(input);
      const quote = readQuote(root);
      const entry = quote.installs.find(
        (entry) =>
          entry.cardInstanceId === baseline.install.source &&
          entry.targetServerId === baseline.install.payload!.serverId,
      );
      expect(entry).toMatchObject({ beforeCredits: 1, afterCredits: 0 });
      for (const actions of [input.legalActions, input.playerView.legalActions])
        expect(
          readQuote(
            actions.find((action) => action.actionId === root.actionId)!,
          ),
        ).toEqual(quote);
      expect(quote).toMatchObject({
        schemaVersion: "corp-root-rez-ice-install-cost-quote-v2",
        actionId: root.actionId,
        sourceCardInstanceId: root.source,
        sourceServerId: "hq",
        stateVersion: state.stateVersion,
      });
      const decision = independentDecision(input);
      expect(decision.actionId).toBe(root.actionId);
      sameAllocation(baseline.decision, decision, input);
      expect(JSON.stringify(input)).toBe(serialized);
      expect(hashState(state)).toBe(hash);
    });

  it("preserves the selected ICE, fort and Defense parent through real rez, fresh install and replay", () => {
    const initial = fixture();
    const baseline = directInstallation(initial);
    const input = inputFor(initial);
    const decision = independentDecision(input);
    const root = rootAction(input);
    expect(decision.actionId).toBe(root.actionId);
    sameAllocation(baseline.decision, decision, input);
    const entry = readQuote(root).installs.find(
      (entry) =>
        entry.cardInstanceId === baseline.install.source &&
        entry.targetServerId === baseline.install.payload!.serverId,
    )!;
    // Both branches are legal Engine transitions from the same real state.
    // The quote is never rebuilt from scalar prices or pasted into a later view.
    const direct = apply(initial, baseline.install);
    const rezzed = apply(initial, root);
    expect(rezzed.cardInstances[root.source!]!.rezzed).toBe(true);
    expect(rezzed.corp.credits).toBe(initial.corp.credits);
    expect(rezzed.corp.clicks).toBe(initial.corp.clicks);
    expect(initial.corp.credits - direct.corp.credits).toBe(
      entry.beforeCredits,
    );

    const afterInput = inputFor(rezzed);
    const next = chooseAiAction(afterInput);
    const install = getLegalActions(rezzed, "corp").find(
      (action) => action.actionId === next.actionId,
    )!;
    expect(install).toMatchObject({
      type: "install_card",
      source: baseline.install.source,
      expiresAtStateVersion: rezzed.stateVersion,
      payload: {
        serverId: baseline.install.payload!.serverId,
        placement: "ice",
      },
    });
    const nextPlan = defensePlan(next, afterInput);
    const parent = defensePlan(decision, input);
    expect(nextPlan.rootPlanInstanceId).toBe(parent.rootPlanInstanceId);
    expect(nextPlan.leafExecutorInstanceId).toBe(parent.leafExecutorInstanceId);
    expect(nextPlan.priority).toEqual(parent.priority);
    const installed = apply(rezzed, install);
    expect(rezzed.corp.credits - installed.corp.credits).toBe(
      entry.afterCredits,
    );
    expect(installed.corp.credits - direct.corp.credits).toBe(
      entry.beforeCredits - entry.afterCredits,
    );
    expect(installed.corp.clicks).toBe(direct.corp.clicks);
    expect(installed.cardInstances[install.source!]!.zone).toEqual({
      side: "corp",
      zone: "serverIce",
      serverId: "hq",
    });
    expect(validateGameState(direct)).toMatchObject({ ok: true });
    expect(validateGameState(installed)).toMatchObject({ ok: true });
    expect(JSON.stringify(getPlayerView(initial, "runner"))).not.toContain(
      "rootRezIceInstallCostQuoteJson",
    );
    const events = installed.eventLog.slice(initial.eventLog.length);
    expect(
      JSON.stringify(events.map((event) => event.publicPayload)),
    ).not.toContain("rootRezIceInstallCostQuoteJson");
    const replay = replayGameEvents(initial, events);
    expect(replay.errors).toEqual([]);
    expect(hashState(replay.state)).toBe(hashState(installed));
  });

  const invalidQuotes: Array<{
    name: string;
    mutate: (
      quote: CorpRootRezIceInstallCostQuote,
      selected: LegalAction,
    ) => void;
  }> = [
    {
      name: "another installation destination",
      mutate: (quote, selected) => {
        quote.installs.find(
          (entry) =>
            entry.cardInstanceId === selected.source &&
            entry.targetServerId === "hq",
        )!.targetServerId = "rd";
      },
    },
    {
      name: "an ambiguous destination entry",
      mutate: (quote, selected) => {
        const entry = quote.installs.find(
          (entry) =>
            entry.cardInstanceId === selected.source &&
            entry.targetServerId === "hq",
        )!;
        quote.installs.push({ ...entry, afterCredits: entry.beforeCredits });
      },
    },
    {
      name: "a stale state",
      mutate: (quote) => {
        quote.stateVersion--;
      },
    },
    {
      name: "another source fort",
      mutate: (quote) => {
        quote.sourceServerId = "rd";
      },
    },
    {
      name: "another source card",
      mutate: (quote) => {
        quote.sourceCardInstanceId += "-other";
      },
    },
    {
      name: "a duplicate exact installation",
      mutate: (quote, selected) => {
        quote.installs.push({
          ...quote.installs.find(
            (entry) =>
              entry.cardInstanceId === selected.source &&
              entry.targetServerId === "hq",
          )!,
        });
      },
    },
    {
      name: "another action",
      mutate: (quote) => {
        quote.actionId += "-stale";
      },
    },
    {
      name: "no saving",
      mutate: (quote) => {
        quote.installs.forEach((entry) => {
          entry.afterCredits = entry.beforeCredits;
        });
      },
    },
    {
      name: "the wrong original cost",
      mutate: (quote) => {
        quote.installs.forEach((entry) => {
          entry.beforeCredits++;
        });
      },
    },
    {
      name: "no bound ICE",
      mutate: (quote) => {
        quote.installs = [];
      },
    },
  ];

  for (const { name, mutate } of invalidQuotes)
    it(`does not authorize preparation with ${name}`, () => {
      const state = fixture();
      const baseline = directInstallation(state);
      const input = inputFor(state);
      const hash = hashState(state);
      // Negative input-contract probe: change only this current Engine quote.
      changeRootQuote(input, (quote) => mutate(quote, baseline.install));
      const decision = independentDecision(input);
      expect(decision.actionId).toBe(baseline.install.actionId);
      sameAllocation(baseline.decision, decision, input);
      expect(hashState(state)).toBe(hash);
    });

  it("does not authorize preparation without the current cost quote", () => {
    const state = fixture();
    const baseline = directInstallation(state);
    const input = withoutRootQuote(inputFor(state));
    const decision = independentDecision(input);
    expect(decision.actionId).toBe(baseline.install.actionId);
    sameAllocation(baseline.decision, decision, input);
  });

  it("rejects malformed quote JSON at its rules-contract boundary", () => {
    const input = inputFor(fixture());
    const root = rootAction(input);
    for (const copy of new Set([
      ...input.legalActions,
      ...input.playerView.legalActions,
    ]))
      if (copy.actionId === root.actionId)
        copy.payload!.rootRezIceInstallCostQuoteJson = "{";
    input.planningStateIdentity = buildPlanningStateIdentity(input);
    expect(() => independentDecision(input)).toThrow(
      "missing_action_semantics",
    );
  });

  it("does not replace the selected ICE with a different natively quoted installation", () => {
    const state = fixture();
    // Supply a second actual ICE before obtaining any view or cost quote. The
    // remaining offer must be real, rather than an invented positive entry.
    RealEngineFixtureBuilder.forState(state).withCorpCardInHq(450);
    const baseline = directInstallation(state);
    const input = inputFor(state);
    const quote = changeRootQuote(input, (quote) => {
      quote.installs = quote.installs.filter(
        (entry) => entry.cardInstanceId !== baseline.install.source,
      );
    });
    expect(quote.installs.length).toBeGreaterThan(0);
    expect(
      input.legalActions.some(
        (action) =>
          action.type === "install_card" &&
          quote.installs.some(
            (entry) =>
              entry.cardInstanceId === action.source &&
              entry.targetServerId === action.payload?.serverId,
          ),
      ),
    ).toBe(true);
    const decision = independentDecision(input);
    expect(decision.actionId).toBe(baseline.install.actionId);
    sameAllocation(baseline.decision, decision, input);
  });

  it("does not use a costed offer as free preparation", () => {
    const state = fixture();
    const baseline = directInstallation(state);
    const input = inputFor(state);
    const root = rootAction(input);
    // Deliberate input-contract corruption of the offered cost only. A paid
    // quote cannot authorize this route even when its installation saving is real.
    for (const copy of new Set([
      ...input.legalActions,
      ...input.playerView.legalActions,
    ]))
      if (copy.actionId === root.actionId) copy.costs = [{ credits: 1 }];
    input.planningStateIdentity = buildPlanningStateIdentity(input);
    const decision = independentDecision(input);
    expect(decision.actionId).toBe(baseline.install.actionId);
    sameAllocation(baseline.decision, decision, input);
  });

  it("keeps the chosen HQ installation when the real local discount is installed on another fort", () => {
    // This is a state variant, so place the source before all Engine projection.
    const state = fixture(10, "rd");
    const baseline = directInstallation(state);
    const input = inputFor(state);
    const quote = readQuote(rootAction(input));
    expect(quote.sourceServerId).toBe("rd");
    expect(quote.installs.length).toBeGreaterThan(0);
    expect(quote.installs.every((entry) => entry.targetServerId === "rd")).toBe(
      true,
    );
    const decision = independentDecision(input);
    expect(decision.actionId).toBe(baseline.install.actionId);
    sameAllocation(baseline.decision, decision, input);
  });
});

function readQuote(action: LegalAction): CorpRootRezIceInstallCostQuote {
  expect(action.payload?.rootRezIceInstallCostQuoteJson).toBeTypeOf("string");
  return JSON.parse(String(action.payload!.rootRezIceInstallCostQuoteJson));
}

function independentDecision(input: ReturnType<typeof inputFor>) {
  resetResidentPlanPortfolioMemory();
  return chooseAiAction(input);
}

function directInstallation(state: GameState) {
  const input = withoutRootQuote(inputFor(state));
  const decision = independentDecision(input);
  const install = input.legalActions.find(
    (action) => action.actionId === decision.actionId,
  )!;
  expect(install).toMatchObject({
    type: "install_card",
    payload: { serverId: "hq", placement: "ice" },
  });
  defensePlan(decision, input);
  return { input, decision, install };
}

function defensePlan(
  decision: ReturnType<typeof chooseAiAction>,
  input: AiDecisionInput,
) {
  expect(decision.reasonCode).toBe("plan_first.corp.defend_servers");
  expect(decision.fallbackUsed).toBe(false);
  expect(decision.timeoutUsed).toBe(false);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan).toBeDefined();
  expect(
    plan.portfolio.find((entry) => entry.instanceId === plan.rootPlanInstanceId)
      ?.moduleId,
  ).toBe("corp.defend_servers");
  expect(plan.selectedPlan?.moduleId).toBe("corp.defend_servers");
  expect(plan.leafExecutorInstanceId).toBe(plan.rootPlanInstanceId);
  expect(plan.route).toMatchObject({
    actionId: decision.actionId,
    stateVersion: input.playerView.stateVersion,
  });
  return plan;
}

function sameAllocation(
  baseline: ReturnType<typeof chooseAiAction>,
  decision: ReturnType<typeof chooseAiAction>,
  input: AiDecisionInput,
) {
  const plan = defensePlan(decision, input);
  const before = baseline.decisionDebug!.planFirstDecision!;
  expect(plan.rootPlanInstanceId).toBe(before.rootPlanInstanceId);
  expect(plan.leafExecutorInstanceId).toBe(before.leafExecutorInstanceId);
  expect(plan.selectedStep).toEqual(before.selectedStep);
  expect(plan.priority).toEqual(before.priority);
}
