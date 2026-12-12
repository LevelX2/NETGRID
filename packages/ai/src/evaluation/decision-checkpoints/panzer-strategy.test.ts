import { afterEach, expect, it } from "vitest";
import {
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { standardDeckCatalogData } from "@netgrid/runtime-data/standard-decks";
import type { GameState } from "@netgrid/shared";
import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { expectCurrentPlanBinding } from "../../test-fixtures/current-plan-binding.test-support";
import { nativeStep } from "./terminal-score-horizon.native.test-support";
import { corpVisibleBoardCompanion } from "./corp-visible-board-companion.test-support";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { buildCorpDeckPlaybook, termBudget } from "../../corp-deck-playbook";
import { buildDeckStrategyProfile } from "../../deck-doctrine-strategy";

afterEach(() => resetResidentPlanPortfolioMemory());
function position(index: number) {
  const replay = readCompactReplay(
    new URL(`./fixtures/panzer/d${index}.json`, import.meta.url),
  );
  expect(replay.input.matchId).toBe("match_3ef636dd45895f6c");
  expect(replay.input.playerView.opponent).not.toHaveProperty("gripOrHq");
  return replay;
}
const defend = "corp.defend_servers",
  score = "corp.score_agenda",
  earn = "corp.economy";
const install = (serverId: string, placement = "ice") => ({
  type: "install_card",
  payload: { serverId, placement },
});
const invest = { type: "advance_card", source: "c3gf" };
const credit = { type: "gain_credit" };

// Each row starts at its own persisted decision. The automatic control
// holds the hand, public state and planner memory fixed, varying only the list binding.
it.each([
  [3, install("new_remote"), defend, install("new_remote"), defend],
  [16, install("r1"), defend, install("hq"), defend],
  [21, invest, score, { type: "draw_card" }, defend],
  [33, credit, earn, credit, earn],
  [45, invest, score, credit, earn],
  [67, credit, earn, credit, earn],
  [91, install("r1", "root"), score, credit, earn],
] as const)(
  "compares reviewed and automatic strategy in decision %i",
  (i, reviewed, owner, automatic, automaticOwner) => {
    for (const usePreferences of [true, false]) {
      const { input, runtime } = position(i);
      const deck = input.ownDeckSnapshot!;
      if (!usePreferences)
        input.ownDeckSnapshot = { ...deck, sourceDeckId: "private-copy" };
      resetResidentPlanPortfolioMemory();
      restoreAiRuntimeCheckpoint(input, deck.deckSnapshotId, runtime);
      const choice = chooseAiAction(input);
      const action = input.legalActions.find(
        (a) => a.actionId === choice.actionId,
      )!;
      expect(action).toMatchObject(usePreferences ? reviewed : automatic);
      const executor = usePreferences ? owner : automaticOwner;
      const root = executor === earn && i !== 67 ? score : executor;
      expectCurrentPlanBinding(input, choice, { root, executor });
      if (i === 3 || (i === 16 && usePreferences))
        expect(
          choice.decisionDebug?.planFirstDecision?.selectedPlan
            ?.evidenceCodes?.[0],
        ).toContain(
          `corp_financed_score_ice:${usePreferences ? "curated" : "automatic"}:`,
        );
    }
  },
);

it("chooses continuing income ahead of a purge without virus pressure", () => {
  const { before, read } = model(21, (state) => {
    const source =
      state.cardInstances[
        state.corp.servers.find((s) => s.id === "r1")!.root[0]!
      ]!;
    source.advancementCounters = 2;
    const alternative = state.corp.rd.find(
      (id) => state.cardInstances[id]!.definitionId === 6,
    )!;
    state.corp.rd = state.corp.rd.filter((id) => id !== alternative);
    state.corp.hq.push(alternative);
    state.cardInstances[alternative]!.zone = { side: "corp", zone: "hq" };
  });
  const input = read(before),
    choice = chooseAiAction(input);
  const action = input.legalActions.find(
    (a) => a.actionId === choice.actionId,
  )!;
  expect(action.type).toBe("install_card");
  expect(before.cardInstances[action.source]!.definitionId).toBe(418);
});
it("keeps a second contract off a contested central when four credits a turn would be due", () => {
  const { input } = position(45);
  expect(
    input.legalActions.some(
      (a) =>
        a.type === "play_operation" &&
        a.payload?.targetCardId ===
          input.playerView.servers.find((s) => s.id === "rd")!.ice[0]!
            .instanceId,
    ),
  ).toBe(true);
  expect(
    termBudget(input, input.playerView.own.credits, 17).due,
  ).toBeGreaterThan(input.playerView.own.corpFutureFlexibleClicks![0]!);
});

function model(index: number, modify?: (state: GameState) => void) {
  const { input } = position(index);
  const { state: before } = corpVisibleBoardCompanion(
    input,
    modify ? { modify } : {},
  );
  const read = (state: GameState) =>
    buildAiDecisionInput(state, "corp", {
      difficulty: input.difficulty,
      ownDeckSnapshot: input.ownDeckSnapshot!,
    });
  return { before, read };
}

// Controlled continuations, with a freshly authored draw order and no
// intervention. Every Corp click and choice is made by the production AI.
it.each([3, 16, 21, 45])("scores after a passing runner from board %i", (i) => {
  const { before, read } = model(i);
  let state = before;
  const line: string[] = [];
  let passes = 0;
  for (let n = 0; n < 16 && state.corp.scoreArea.length < 1; n++) {
    if (state.activeSide === "runner") {
      const end = getLegalActions(state, "runner").find(
        (a) => a.type === "end_turn",
      )!;
      expect(++passes).toBe(1);
      state = nativeStep(state, end);
      continue;
    }
    const input = read(state);
    const choice = chooseAiAction(input);
    expect(choice).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
    const a = input.legalActions.find((a) => a.actionId === choice.actionId)!;
    if (a.type === "end_turn") {
      const fort = state.corp.servers.find((s) => s.id === "r1")!;
      const root = state.cardInstances[fort.root[0]!]!;
      if (i === 3 || i === 16) {
        expect(root.definitionId).toBe(418);
        expect(state.cardInstances[fort.ice[0]!]!).toMatchObject({
          definitionId: 73,
          rezzed: true,
          counters: { term: 17 },
        });
      } else
        expect(root).toMatchObject({
          definitionId: 559,
          advancementCounters: 2,
        });
    }
    line.push(a.type);
    state = nativeStep(state, a, choice.selectedChoices);
  }
  expect(passes).toBe(1);
  expect(line.slice(0, 3)).toEqual(
    i === 3 || i === 16
      ? ["install_card", "play_operation", "install_card"]
      : ["advance_card", "advance_card", "gain_credit"],
  );
  if (i === 21 || i === 45)
    expect(line.slice(-6)).toEqual([
      "install_card",
      "rez_card",
      "activated_card_ability",
      "resolve_choice",
      "advance_card",
      "score_agenda",
    ]);
  expect(state.cardInstances[state.corp.scoreArea[0]!]!.definitionId).toBe(
    i === 45 ? 406 : 418,
  );
  expect(getPlayerView(state, "corp").own.agendaPoints).toBe(2);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  expect(
    replayEvents(before, state.eventLog.slice(before.eventLog.length)),
  ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
});

it.each([0, 1])(
  "requires the final ordinary advance with %i credit(s)",
  (credits) => {
    const { before, read } = model(21, (s) => {
      s.cardInstances[
        s.corp.servers.find((s) => s.id === "r1")!.root[0]!
      ]!.advancementCounters = 2;
      s.corp.credits = credits;
    });
    const input = read(before),
      choice = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === choice.actionId,
    )!;
    if (credits === 0) expect(action.type).not.toBe("install_card");
    else expect(action).toMatchObject(install("new_remote", "root"));
  },
);
it("budgets all active contracts before proposing new commitments", () => {
  expect(termBudget(position(3).input, 5, 17)).toMatchObject({
    due: 2,
    creditsAfter: 3,
    covered: true,
  });
  expect(termBudget(position(45).input, 5, 17)).toMatchObject({
    due: 4,
    creditsAfter: 1,
    covered: true,
  });
  expect(termBudget(position(67).input, 3)).toMatchObject({
    due: 4,
    creditsAfter: 1,
    covered: false,
  });
});
it("does not claim a lock when a public breaker can pass the ICE", () => {
  const { before, read } = model(3, (state) => {
    // A public Bartmoss with enough credits to break the entire encounter.
    const id = state.runner.stack.shift()!;
    state.cardInstances[id] = {
      ...state.cardInstances[id]!,
      definitionId: 217,
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
    };
    state.runner.rig.programs.push(id);
    state.runner.credits = 40;
  });
  const input = read(before),
    choice = chooseAiAction(input);
  expect(choice).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(
    input.playerView.opponent.rig?.some((c) => c.definitionId === 217),
  ).toBe(true);
  expect(
    choice.decisionDebug?.planFirstDecision?.portfolio
      .flatMap((p) => p.evidenceCodes ?? [])
      .some((e) => e.startsWith("corp_financed_score_ice:")),
  ).toBe(false);
});

it("does not risk a winning steal to rescue an unfunded agenda", () => {
  const { before, read } = model(91, (state) => {
    state.agendaPointsToWin = 4;
  });
  const input = read(before);
  expect(input.playerView.opponent.agendaPoints).toBe(2);
  expect(input.playerView.agendaPointsToWin).toBe(4);
  const decision = chooseAiAction(input);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.evidenceCodes?.some(
      (e) => e.startsWith("corp_forced_agenda_discard_score_attempt"),
    ),
  ).toBe(false);
});

it("never promises a score fort without a funded next turn", () => {
  const { before, read } = model(3, (s) => {
    s.corp.credits = 4;
  });
  const input = read(before);
  const decision = chooseAiAction(input);
  expect(
    input.legalActions.find((a) => a.actionId === decision.actionId)?.payload
      ?.serverId,
  ).not.toBe("new_remote");
});
it("binds overrides to the actual list and strategy, independent of card order", () => {
  const { input } = position(3);
  const deck = input.ownDeckSnapshot!,
    profile = input.ownDeckStrategyProfile!;
  expect(
    buildCorpDeckPlaybook(
      { ...deck, cards: [...deck.cards].reverse() },
      profile,
    ),
  ).toMatchObject({
    source: "curated",
    financed: true,
    banking: true,
    exposedBankLimit: 2,
  });
  const changed = deck.cards.map((c, i) => ({
    ...c,
    quantity: c.quantity + (i === 0 ? 1 : i === 1 ? -1 : 0),
  }));
  expect(
    buildCorpDeckPlaybook({ ...deck, cards: changed }, profile),
  ).toMatchObject({
    source: "automatic",
    exposedBankLimit: 0,
    opening: "balanced",
  });
  expect(
    buildCorpDeckPlaybook(deck, {
      primaryStrategies: [],
      secondaryStrategies: [],
    }),
  ).toMatchObject({ financed: false, exposedBankLimit: 0 });
});
it.each([
  "standard_corp_trq08_a5_1",
  "standard_proteus_corp_variable_ice_gauntlet_2026_05_25",
])("keeps other installment decks automatic for %s", (sourceDeckId) => {
  const listed = standardDeckCatalogData.decks.find(
    (d) => d.standardDeckId === sourceDeckId,
  )!;
  const deck = {
    sourceDeckId,
    deckSnapshotId: sourceDeckId,
    side: "corp" as const,
    cards: listed.cards,
  };
  const book = buildCorpDeckPlaybook(deck, buildDeckStrategyProfile(deck));
  expect(book).toMatchObject({
    source: "automatic",
    opening: "balanced",
    economyAgendaFirst: false,
    exposedBankLimit: 0,
    avoidUnfundedDiscard: false,
  });
  expect(book.counts.installments).toBeGreaterThan(0);
});
